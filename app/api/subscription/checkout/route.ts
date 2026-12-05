import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import {
  AuthError,
  recordAuditLog,
  requireOrgAccess,
} from "@/lib/security/auth-context";
import { createMidtransSnapTransaction } from "@/lib/payments/midtrans";
import { getServerEnv } from "@/lib/env";
import { getClientIp } from "@/lib/security/rate-limit";

const checkoutSchema = z.object({
  planId: z.string().uuid(),
});

export async function POST(request: Request) {
  try {
    const ctx = await requireOrgAccess({ allowedRoles: ["owner", "admin"] });
    const body = await request.json();
    const parsed = checkoutSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "planId tidak valid" },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: plan, error: planErr } = await admin
      .from("subscription_plans")
      .select("*")
      .eq("id", parsed.data.planId)
      .eq("is_active", true)
      .single();

    if (planErr || !plan) {
      return NextResponse.json(
        { error: "Paket langganan tidak ditemukan" },
        { status: 404 }
      );
    }

    if (plan.price_monthly_idr <= 0) {
      return NextResponse.json(
        { error: "Paket ini tidak memerlukan pembayaran." },
        { status: 400 }
      );
    }

    const env = getServerEnv();
    const appBase = (env.APP_URL || "http://localhost:3005").replace(/\/+$/, "");
    const shortOrg = ctx.activeOrganization.id.slice(0, 8);
    const orderId = `NXD-${shortOrg}-${Date.now()}`;

    const snap = await createMidtransSnapTransaction({
      orderId,
      grossAmountIdr: plan.price_monthly_idr,
      planName: plan.name,
      customerName: ctx.profile.full_name || ctx.activeOrganization.name,
      customerEmail: ctx.user.email,
      finishRedirectUrl: `${appBase}/subscription?order_id=${orderId}`,
    });

    let savedOrder: Record<string, unknown> | null = null;
    let orderWarning: string | null = null;

    const { data: order, error: orderErr } = await admin
      .from("payment_orders")
      .insert({
        order_id: orderId,
        organization_id: ctx.activeOrganization.id,
        plan_id: plan.id,
        created_by: ctx.user.id,
        provider: "midtrans",
        amount_idr: plan.price_monthly_idr,
        status: "pending",
        snap_token: snap.token,
        redirect_url: snap.redirect_url,
        metadata: { plan_code: plan.code, plan_name: plan.name },
      })
      .select("*")
      .single();

    if (orderErr) {
      orderWarning =
        "Transaksi Midtrans berhasil dibuat, tetapi riwayat order belum tersimpan karena migrasi SQL 20261205000001_org_byok_and_midtrans.sql belum dijalankan di Supabase.";
    } else {
      savedOrder = order;
      await recordAuditLog({
        organizationId: ctx.activeOrganization.id,
        actorUserId: ctx.user.id,
        action: "subscription.checkout_created",
        resourceType: "payment_order",
        resourceId: order.id,
        details: { orderId, planCode: plan.code, amountIdr: plan.price_monthly_idr },
        ipAddress: getClientIp(request.headers),
      });
    }

    return NextResponse.json({
      orderId,
      snapToken: snap.token,
      redirectUrl: snap.redirect_url,
      order: savedOrder,
      warning: orderWarning,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal membuat transaksi Midtrans",
      },
      { status: 400 }
    );
  }
}
