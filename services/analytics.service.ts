import { createAdminClient } from "@/lib/supabase/server";

export interface AnalyticsSummary {
  range: { from: string; to: string };
  totalConversations: number;
  totalMessages: number;
  newLeads: number;
  resolvedConversations: number;
  aiResponseVolume: number;
  websiteConversations: number;
  telegramConversations: number;
  avgResponseTimeMs: number | null;
  totalAiTokens: number;
  knowledgeRetrievalCount: number;
  dailySeries: Array<{
    date: string;
    conversations: number;
    messages: number;
  }>;
}

export function resolveDateRange(params: {
  preset?: string | null;
  from?: string | null;
  to?: string | null;
}): { from: Date; to: Date } {
  const now = new Date();
  const to = params.to ? new Date(params.to) : now;
  const safeTo = Number.isNaN(to.getTime()) ? now : to;

  if (params.from) {
    const parsedFrom = new Date(params.from);
    if (!Number.isNaN(parsedFrom.getTime())) {
      return { from: parsedFrom, to: safeTo };
    }
  }

  const from = new Date(safeTo);
  if (params.preset === "today") {
    from.setUTCHours(0, 0, 0, 0);
  } else if (params.preset === "7d") {
    from.setUTCDate(from.getUTCDate() - 7);
  } else {
    from.setUTCDate(from.getUTCDate() - 30);
  }
  return { from, to: safeTo };
}

export async function getOrganizationAnalytics(
  organizationId: string,
  from: Date,
  to: Date
): Promise<AnalyticsSummary> {
  const admin = createAdminClient();
  const fromIso = from.toISOString();
  const toIso = to.toISOString();

  const [convRes, msgRes, leadRes, usageRes] = await Promise.all([
    admin
      .from("conversations")
      .select("id, channel, status, created_at")
      .eq("organization_id", organizationId)
      .gte("created_at", fromIso)
      .lte("created_at", toIso),
    admin
      .from("messages")
      .select("id, sender_type, response_time_ms, rag_chunks_used, created_at")
      .eq("organization_id", organizationId)
      .gte("created_at", fromIso)
      .lte("created_at", toIso),
    admin
      .from("leads")
      .select("id, status, created_at")
      .eq("organization_id", organizationId)
      .gte("created_at", fromIso)
      .lte("created_at", toIso),
    admin
      .from("usage_records")
      .select("event_type, total_tokens, created_at")
      .eq("organization_id", organizationId)
      .gte("created_at", fromIso)
      .lte("created_at", toIso),
  ]);

  const conversations = convRes.data ?? [];
  const messages = msgRes.data ?? [];
  const leads = leadRes.data ?? [];
  const usage = usageRes.data ?? [];

  const websiteConversations = conversations.filter(
    (c) => c.channel === "website"
  ).length;
  const telegramConversations = conversations.filter(
    (c) => c.channel === "telegram"
  ).length;
  const resolvedConversations = conversations.filter(
    (c) => c.status === "resolved"
  ).length;

  const aiMessages = messages.filter((m) => m.sender_type === "assistant");
  const timedResponses = aiMessages
    .map((m) => m.response_time_ms)
    .filter((v): v is number => typeof v === "number" && v > 0);
  const avgResponseTimeMs =
    timedResponses.length > 0
      ? Math.round(
          timedResponses.reduce((a, b) => a + b, 0) / timedResponses.length
        )
      : null;

  const totalAiTokens = usage.reduce((sum, u) => sum + (u.total_tokens || 0), 0);
  const knowledgeRetrievalCount = usage.filter(
    (u) => u.event_type === "rag_retrieval"
  ).length;

  // Build daily activity series
  const dailyMap = new Map<string, { conversations: number; messages: number }>();
  for (const c of conversations) {
    const day = c.created_at.slice(0, 10);
    const entry = dailyMap.get(day) ?? { conversations: 0, messages: 0 };
    entry.conversations += 1;
    dailyMap.set(day, entry);
  }
  for (const m of messages) {
    const day = m.created_at.slice(0, 10);
    const entry = dailyMap.get(day) ?? { conversations: 0, messages: 0 };
    entry.messages += 1;
    dailyMap.set(day, entry);
  }

  const dailySeries = Array.from(dailyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, counts]) => ({ date, ...counts }));

  return {
    range: { from: fromIso, to: toIso },
    totalConversations: conversations.length,
    totalMessages: messages.length,
    newLeads: leads.length,
    resolvedConversations,
    aiResponseVolume: aiMessages.length,
    websiteConversations,
    telegramConversations,
    avgResponseTimeMs,
    totalAiTokens,
    knowledgeRetrievalCount,
    dailySeries,
  };
}
