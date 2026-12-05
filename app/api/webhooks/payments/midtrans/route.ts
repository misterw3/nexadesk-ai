import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { verifyMidtransSignature } from "@/lib/payments/webhook-security";
import { getServerEnv } from "@/lib/env";

export async function POST(request: Request) {
  const env = getServerEnv();
  if (!env.MIDTRANS_SERVER_KEY) {
    return NextResponse.json(
      { error: "Midtrans payment integration is not configured" },
      { status: 503 }
    );
  }

  let payload: Record<string, unknown>;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const orderId = String(payload.order_id || "");
  const statusCode = String(payload.status_code || "");
  const grossAmount = String(payload.gross_amount || "");
  const signatureKey = String(payload.signature_key || "");
  const transactionStatus = String(payload.transaction_status || "");
  const fraudStatus = String(payload.fraud_status || "accept");

  const valid = verifyMidtransSignature({
    orderId,
    statusCode,
    grossAmount,
    signatureKey,
    serverKey: env.MIDTRANS_SERVER_KEY,
  });

  if (!valid) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const admin = createAdminClient();
  const eventId = `${orderId}:${transactionStatus}:${statusCode}`;

  const { error: dedupErr } = await admin.from("payment_webhook_events").insert({
    provider: "midtrans",
    external_event_id: eventId,
    event_type: transactionStatus || "notification",
    payload,
  });

  if (dedupErr?.code === "23505") {
    return NextResponse.json({ ok: true, status: "duplicate_ignored" });
  }

  // Look up the payment order
  const { data: order } = await admin
    .from("payment_orders")
    .select("*")
    .eq("order_id", orderId)
    .maybeSingle();

  if (!order) {
    return NextResponse.json({ ok: true, status: "order_not_found_recorded" });
  }

  const isPaid =
    transactionStatus === "settlement" ||
    (transactionStatus === "capture" && fraudStatus === "accept");

  const isFailed =
    transactionStatus === "deny" ||
    transactionStatus === "cancel" ||
    transactionStatus === "expire";

  if (isPaid) {
    const now = new Date();
    const periodEnd = new Date(now);
    periodEnd.setUTCDate(periodEnd.getUTCDate() + 30);

    await admin
      .from("payment_orders")
      .update({ status: "paid", paid_at: now.toISOString() })
      .eq("id", order.id);

    await admin.from("subscriptions").upsert(
      {
        organization_id: order.organization_id,
        plan_id: order.plan_id,
        status: "active",
        payment_provider: "midtrans",
        external_subscription_id: orderId,
        current_period_start: now.toISOString(),
        current_period_end: periodEnd.toISOString(),
      },
      { onConflict: "organization_id" }
    );

    await admin.from("audit_logs").insert({
      organization_id: order.organization_id,
      action: "subscription.upgraded_via_midtrans",
      resource_type: "subscription",
      resource_id: orderId,
      details: { planId: order.plan_id, amountIdr: order.amount_idr },
    });

    return NextResponse.json({ ok: true, status: "subscription_activated" });
  }

  if (isFailed) {
    await admin
      .from("payment_orders")
      .update({
        status: transactionStatus === "expire" ? "expired" : "failed",
      })
      .eq("id", order.id);
    return NextResponse.json({ ok: true, status: "order_marked_failed" });
  }

  return NextResponse.json({ ok: true, status: "recorded" });
}
