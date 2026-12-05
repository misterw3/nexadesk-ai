import { createAdminClient } from "@/lib/supabase/server";
import type { Subscription, SubscriptionPlan } from "@/types/database";

export interface LimitCheckResult {
  allowed: boolean;
  current: number;
  limit: number;
  planName: string;
  reason?: string;
}

export interface FeatureAccessResult {
  allowed: boolean;
  planCode: string;
  planName: string;
  requiredPlan?: string;
  reason?: string;
}

export interface PlanEntitlements {
  planCode: string;
  planName: string;
  maxChatbots: number;
  maxDocuments: number;
  maxTeamMembers: number;
  maxMonthlyConversations: number;
  maxMonthlyAiTokens: number;
  maxTelegramConnections: number;
  maxWhatsAppConnections: number;
  allowWhatsAppCloud: boolean;
  allowWidgetCustomization: boolean;
  allowByokAiKey: boolean;
  allowPrioritySupport: boolean;
}

const DEFAULT_FALLBACK_PLAN: Omit<SubscriptionPlan, "id" | "created_at" | "updated_at"> = {
  code: "starter",
  name: "Starter",
  description: "Default starter limits",
  price_monthly_idr: 299000,
  price_monthly_usd: 19,
  max_chatbots: 1,
  max_documents: 15,
  max_team_members: 3,
  max_monthly_conversations: 1000,
  max_monthly_ai_tokens: 750000,
  max_telegram_connections: 1,
  allow_widget_customization: false,
  is_active: true,
};

/**
 * Pure entitlement resolver mapping each subscription plan to its locked/unlocked features.
 */
export function getPlanEntitlements(
  plan: Pick<
    SubscriptionPlan,
    | "code"
    | "name"
    | "max_chatbots"
    | "max_documents"
    | "max_team_members"
    | "max_monthly_conversations"
    | "max_monthly_ai_tokens"
    | "max_telegram_connections"
    | "allow_widget_customization"
  >
): PlanEntitlements {
  const code = (plan.code || "starter").toLowerCase();
  const isEnterprise = code === "enterprise";
  const isProOrHigher = code === "professional" || isEnterprise;

  return {
    planCode: code,
    planName: plan.name,
    maxChatbots: plan.max_chatbots,
    maxDocuments: plan.max_documents,
    maxTeamMembers: plan.max_team_members,
    maxMonthlyConversations: plan.max_monthly_conversations,
    maxMonthlyAiTokens: plan.max_monthly_ai_tokens,
    maxTelegramConnections: plan.max_telegram_connections,
    maxWhatsAppConnections: isEnterprise ? 25 : isProOrHigher ? 3 : 0,
    allowWhatsAppCloud: isProOrHigher,
    allowWidgetCustomization: Boolean(plan.allow_widget_customization) || isProOrHigher,
    allowByokAiKey: isProOrHigher,
    allowPrioritySupport: isEnterprise,
  };
}

/**
 * Pure limit evaluator used by both server enforcement and unit tests.
 */
export function evaluateLimit(
  current: number,
  limit: number,
  resourceLabel: string,
  planName: string
): LimitCheckResult {
  if (current >= limit) {
    return {
      allowed: false,
      current,
      limit,
      planName,
      reason: `${planName} plan limit reached (${current}/${limit} ${resourceLabel}). Please upgrade your subscription.`,
    };
  }
  return { allowed: true, current, limit, planName };
}

export async function getOrganizationPlan(organizationId: string): Promise<{
  subscription: Subscription | null;
  plan: Omit<SubscriptionPlan, "id" | "created_at" | "updated_at"> & { id?: string };
}> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("subscriptions")
    .select("*, subscription_plans(*)")
    .eq("organization_id", organizationId)
    .maybeSingle();

  const plan =
    (data as unknown as { subscription_plans?: SubscriptionPlan | null } | null)
      ?.subscription_plans ?? DEFAULT_FALLBACK_PLAN;

  return {
    subscription: (data as Subscription | null) ?? null,
    plan,
  };
}

export async function enforceChatbotLimit(
  organizationId: string
): Promise<LimitCheckResult> {
  const { plan } = await getOrganizationPlan(organizationId);
  const admin = createAdminClient();
  const { count } = await admin
    .from("chatbots")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", organizationId);

  return evaluateLimit(count ?? 0, plan.max_chatbots, "chatbots", plan.name);
}

export async function enforceDocumentLimit(
  organizationId: string
): Promise<LimitCheckResult> {
  const { plan } = await getOrganizationPlan(organizationId);
  const admin = createAdminClient();
  const { count } = await admin
    .from("knowledge_documents")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", organizationId);

  return evaluateLimit(
    count ?? 0,
    plan.max_documents,
    "knowledge documents",
    plan.name
  );
}

export async function enforceTeamMemberLimit(
  organizationId: string
): Promise<LimitCheckResult> {
  const { plan } = await getOrganizationPlan(organizationId);
  const admin = createAdminClient();
  const { count } = await admin
    .from("organization_members")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", organizationId);

  return evaluateLimit(
    count ?? 0,
    plan.max_team_members,
    "team members",
    plan.name
  );
}

export async function enforceTelegramConnectionLimit(
  organizationId: string
): Promise<LimitCheckResult> {
  const { plan } = await getOrganizationPlan(organizationId);
  const admin = createAdminClient();
  const { count } = await admin
    .from("telegram_connections")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", organizationId)
    .eq("status", "connected");

  return evaluateLimit(
    count ?? 0,
    plan.max_telegram_connections,
    "Telegram connections",
    plan.name
  );
}

export async function enforceMonthlyConversationLimit(
  organizationId: string
): Promise<LimitCheckResult> {
  const { plan } = await getOrganizationPlan(organizationId);
  const admin = createAdminClient();
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);

  const { count } = await admin
    .from("conversations")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", organizationId)
    .gte("created_at", monthStart.toISOString());

  return evaluateLimit(
    count ?? 0,
    plan.max_monthly_conversations,
    "monthly conversations",
    plan.name
  );
}

export async function enforceMonthlyTokenLimit(
  organizationId: string
): Promise<LimitCheckResult> {
  const { plan } = await getOrganizationPlan(organizationId);
  const admin = createAdminClient();
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);

  const { data } = await admin
    .from("usage_records")
    .select("total_tokens")
    .eq("organization_id", organizationId)
    .gte("created_at", monthStart.toISOString());

  const totalTokens = (data ?? []).reduce(
    (sum, row) => sum + (row.total_tokens || 0),
    0
  );

  return evaluateLimit(
    totalTokens,
    plan.max_monthly_ai_tokens,
    "monthly AI tokens",
    plan.name
  );
}

export async function enforceSubscriptionActive(
  organizationId: string
): Promise<FeatureAccessResult> {
  const { subscription, plan } = await getOrganizationPlan(organizationId);
  if (subscription) {
    if (subscription.status === "canceled" || subscription.status === "past_due") {
      return {
        allowed: false,
        planCode: plan.code,
        planName: plan.name,
        reason: `Status langganan paket ${plan.name} saat ini ${subscription.status === "past_due" ? "menunggak pembayaran" : "tidak aktif"}. Silakan perpanjang langganan di menu Langganan untuk mengaktifkan kembali AI.`,
      };
    }

    if (subscription.current_period_end) {
      const periodEnd = new Date(subscription.current_period_end).getTime();
      if (!Number.isNaN(periodEnd) && periodEnd < Date.now()) {
        return {
          allowed: false,
          planCode: plan.code,
          planName: plan.name,
          reason: `Masa aktif paket ${plan.name} telah berakhir. Silakan perpanjang atau upgrade paket di menu Langganan.`,
        };
      }
    }
  }

  return {
    allowed: true,
    planCode: plan.code,
    planName: plan.name,
  };
}

export async function enforceWhatsAppConnectionLimit(
  organizationId: string
): Promise<LimitCheckResult> {
  const { plan } = await getOrganizationPlan(organizationId);
  const entitlements = getPlanEntitlements(plan);

  if (!entitlements.allowWhatsAppCloud || entitlements.maxWhatsAppConnections <= 0) {
    return {
      allowed: false,
      current: 0,
      limit: 0,
      planName: plan.name,
      reason: `Integrasi WhatsApp Cloud API terkunci di paket ${plan.name}. Upgrade ke paket Professional atau Enterprise untuk mengaktifkan WhatsApp.`,
    };
  }

  const admin = createAdminClient();
  const { count, error } = await admin
    .from("whatsapp_connections")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", organizationId)
    .eq("status", "connected");

  const current = error ? 0 : (count ?? 0);
  return evaluateLimit(
    current,
    entitlements.maxWhatsAppConnections,
    "WhatsApp Cloud connections",
    plan.name
  );
}

export async function enforceWidgetCustomizationAllowed(
  organizationId: string
): Promise<FeatureAccessResult> {
  const { plan } = await getOrganizationPlan(organizationId);
  const entitlements = getPlanEntitlements(plan);

  if (!entitlements.allowWidgetCustomization) {
    return {
      allowed: false,
      planCode: entitlements.planCode,
      planName: entitlements.planName,
      requiredPlan: "Professional",
      reason: `Kustomisasi branding Website Widget (warna, logo, posisi, & whitelist domain) terkunci di paket ${plan.name}. Upgrade ke paket Professional atau Enterprise untuk membukanya.`,
    };
  }

  return {
    allowed: true,
    planCode: entitlements.planCode,
    planName: entitlements.planName,
  };
}

export async function enforceByokAllowed(
  organizationId: string
): Promise<FeatureAccessResult> {
  const { plan } = await getOrganizationPlan(organizationId);
  const entitlements = getPlanEntitlements(plan);

  if (!entitlements.allowByokAiKey) {
    return {
      allowed: false,
      planCode: entitlements.planCode,
      planName: entitlements.planName,
      requiredPlan: "Professional",
      reason: `Koneksi Custom AI API Key (BYOK: OpenAI, Gemini, Groq) terkunci di paket ${plan.name}. Upgrade ke paket Professional atau Enterprise untuk menggunakan API key sendiri.`,
    };
  }

  return {
    allowed: true,
    planCode: entitlements.planCode,
    planName: entitlements.planName,
  };
}
