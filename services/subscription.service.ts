import { createAdminClient } from "@/lib/supabase/server";
import type { Subscription, SubscriptionPlan } from "@/types/database";

export interface LimitCheckResult {
  allowed: boolean;
  current: number;
  limit: number;
  planName: string;
  reason?: string;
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
