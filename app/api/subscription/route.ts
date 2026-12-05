import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { AuthError, requireOrgAccess } from "@/lib/security/auth-context";
import {
  enforceChatbotLimit,
  enforceDocumentLimit,
  enforceMonthlyConversationLimit,
  enforceMonthlyTokenLimit,
  enforceTeamMemberLimit,
  enforceTelegramConnectionLimit,
  enforceWhatsAppConnectionLimit,
  getOrganizationPlan,
  getPlanEntitlements,
} from "@/services/subscription.service";
import { getIntegrationStatus } from "@/lib/env";

export async function GET() {
  try {
    const ctx = await requireOrgAccess();
    const orgId = ctx.activeOrganization.id;
    const admin = createAdminClient();

    const [
      planInfo,
      plansRes,
      ordersRes,
      chatbots,
      documents,
      teamMembers,
      conversations,
      aiTokens,
      telegram,
      whatsapp,
    ] = await Promise.all([
      getOrganizationPlan(orgId),
      admin
        .from("subscription_plans")
        .select("*")
        .eq("is_active", true)
        .order("price_monthly_idr", { ascending: true }),
      admin
        .from("payment_orders")
        .select("*")
        .eq("organization_id", orgId)
        .order("created_at", { ascending: false })
        .limit(15),
      enforceChatbotLimit(orgId),
      enforceDocumentLimit(orgId),
      enforceTeamMemberLimit(orgId),
      enforceMonthlyConversationLimit(orgId),
      enforceMonthlyTokenLimit(orgId),
      enforceTelegramConnectionLimit(orgId),
      enforceWhatsAppConnectionLimit(orgId),
    ]);

    const entitlements = getPlanEntitlements(planInfo.plan);

    const envStatus = getIntegrationStatus();
    const appBase = (
      process.env.APP_URL || "http://localhost:3005"
    ).replace(/\/+$/, "");
    const midtransIsProduction = process.env.MIDTRANS_IS_PRODUCTION === "true";
    const midtransClientKey = process.env.MIDTRANS_CLIENT_KEY || "";

    return NextResponse.json({
      subscription: planInfo.subscription,
      currentPlan: planInfo.plan,
      entitlements,
      plans: plansRes.data ?? [],
      orders: ordersRes.error ? [] : (ordersRes.data ?? []),
      ordersTableReady: !ordersRes.error,
      role: ctx.activeRole,
      midtransWebhookUrl: `${appBase}/api/webhooks/payments/midtrans`,
      usage: {
        chatbots,
        documents,
        teamMembers,
        conversations,
        aiTokens,
        telegram,
        whatsapp,
      },
      paymentGateways: {
        midtransConfigured: envStatus.midtrans && Boolean(midtransClientKey),
        midtransServerKeyConfigured: envStatus.midtrans,
        midtransClientKeyConfigured: Boolean(midtransClientKey),
        midtransClientKey,
        midtransIsProduction,
        midtransSnapJsUrl: midtransIsProduction
          ? "https://app.midtrans.com/snap/snap.js"
          : "https://app.sandbox.midtrans.com/snap/snap.js",
        xenditConfigured: envStatus.xendit,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
