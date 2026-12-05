"use client";

import { useEffect, useState } from "react";
import {
  BarChart3,
  BookOpen,
  Bot,
  CheckCircle2,
  Clock,
  Globe,
  MessageSquare,
  Send,
  Sparkles,
  UserCheck,
} from "lucide-react";
import type { AnalyticsSummary } from "@/services/analytics.service";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatusBanner } from "@/components/ui/status-banner";
import { Skeleton } from "@/components/ui/skeleton";

export default function AnalyticsPage() {
  const [preset, setPreset] = useState<"today" | "7d" | "30d" | "custom">("30d");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadAnalytics(p = preset) {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (p === "custom" && customFrom) {
        params.set("from", new Date(customFrom).toISOString());
        if (customTo) params.set("to", new Date(customTo).toISOString());
      } else {
        params.set("preset", p === "custom" ? "30d" : p);
      }

      const res = await fetch(`/api/analytics?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to load analytics");
      } else {
        setData(json);
      }
    } catch {
      setError("Network error fetching analytics.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (preset === "custom") return;
    let active = true;
    const params = new URLSearchParams({ preset });
    fetch(`/api/analytics?${params.toString()}`)
      .then((r) => r.json().then((json) => ({ ok: r.ok, json })))
      .then(({ ok, json }) => {
        if (!active) return;
        if (!ok) {
          setError(json.error || "Failed to load analytics");
        } else {
          setData(json);
          setError(null);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError("Network error fetching analytics.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [preset]);

  const maxDailyMessages = Math.max(
    1,
    ...(data?.dailySeries.map((d) => d.messages) ?? [1])
  );
  const totalChannelConvs =
    (data?.websiteConversations ?? 0) + (data?.telegramConversations ?? 0);
  const websitePct =
    totalChannelConvs > 0
      ? Math.round(((data?.websiteConversations ?? 0) / totalChannelConvs) * 100)
      : 0;
  const telegramPct = totalChannelConvs > 0 ? 100 - websitePct : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Analytics</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Real-time metrics computed directly from your organization&apos;s
            conversations, messages, leads, and AI usage records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(["today", "7d", "30d", "custom"] as const).map((p) => (
            <Button
              key={p}
              size="sm"
              variant={preset === p ? "default" : "outline"}
              onClick={() => setPreset(p)}
            >
              {p === "today"
                ? "Today"
                : p === "7d"
                  ? "Last 7 Days"
                  : p === "30d"
                    ? "Last 30 Days"
                    : "Custom"}
            </Button>
          ))}
        </div>
      </div>

      {preset === "custom" && (
        <div className="flex flex-wrap items-end gap-3 rounded-lg border border-zinc-800 bg-zinc-900/50 p-3">
          <div>
            <label className="text-xs text-zinc-400 block mb-1">From</label>
            <Input
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
            />
          </div>
          <div>
            <label className="text-xs text-zinc-400 block mb-1">To</label>
            <Input
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
            />
          </div>
          <Button size="sm" onClick={() => loadAnalytics("custom")}>
            Apply Range
          </Button>
        </div>
      )}

      {error && <StatusBanner variant="error" message={error} />}

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : data ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                label: "Total Conversations",
                value: data.totalConversations.toLocaleString(),
                icon: MessageSquare,
                color: "text-violet-400",
              },
              {
                label: "Total Messages",
                value: data.totalMessages.toLocaleString(),
                icon: BarChart3,
                color: "text-indigo-400",
              },
              {
                label: "New Leads",
                value: data.newLeads.toLocaleString(),
                icon: UserCheck,
                color: "text-emerald-400",
              },
              {
                label: "Resolved Conversations",
                value: data.resolvedConversations.toLocaleString(),
                icon: CheckCircle2,
                color: "text-teal-400",
              },
              {
                label: "AI Responses",
                value: data.aiResponseVolume.toLocaleString(),
                icon: Bot,
                color: "text-violet-400",
              },
              {
                label: "Avg Response Time",
                value:
                  data.avgResponseTimeMs !== null
                    ? `${(data.avgResponseTimeMs / 1000).toFixed(2)}s`
                    : "—",
                icon: Clock,
                color: "text-amber-400",
              },
              {
                label: "AI Tokens Used",
                value: data.totalAiTokens.toLocaleString(),
                icon: Sparkles,
                color: "text-pink-400",
              },
              {
                label: "Knowledge Retrievals",
                value: data.knowledgeRetrievalCount.toLocaleString(),
                icon: BookOpen,
                color: "text-sky-400",
              },
            ].map((kpi) => {
              const Icon = kpi.icon;
              return (
                <Card key={kpi.label} className="border-zinc-800 bg-zinc-900/60">
                  <CardHeader className="pb-2 flex flex-row items-center justify-between">
                    <CardTitle className="text-xs font-medium text-zinc-400">
                      {kpi.label}
                    </CardTitle>
                    <Icon className={`h-4 w-4 ${kpi.color}`} />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-semibold">{kpi.value}</div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Daily Message Volume Bar Chart */}
            <Card className="lg:col-span-2 border-zinc-800 bg-zinc-900/60">
              <CardHeader>
                <CardTitle className="text-base">Daily Activity</CardTitle>
                <CardDescription>
                  Messages per day in the selected period
                </CardDescription>
              </CardHeader>
              <CardContent>
                {data.dailySeries.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-zinc-800 py-14 text-center text-sm text-zinc-500">
                    No conversation or message activity recorded in this date
                    range.
                  </div>
                ) : (
                  <div className="flex items-end gap-2 h-52 pt-4 overflow-x-auto">
                    {data.dailySeries.map((point) => {
                      const heightPct = Math.max(
                        8,
                        Math.round((point.messages / maxDailyMessages) * 100)
                      );
                      return (
                        <div
                          key={point.date}
                          className="flex-1 min-w-[28px] flex flex-col items-center gap-1.5 h-full justify-end"
                        >
                          <span className="text-[10px] text-zinc-400">
                            {point.messages}
                          </span>
                          <div
                            className="w-full max-w-[36px] rounded-t-md bg-violet-600/80 hover:bg-violet-500 transition"
                            style={{ height: `${heightPct}%` }}
                            title={`${point.date}: ${point.messages} messages, ${point.conversations} conversations`}
                          />
                          <span className="text-[10px] text-zinc-500">
                            {point.date.slice(5)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Channel Breakdown */}
            <Card className="border-zinc-800 bg-zinc-900/60">
              <CardHeader>
                <CardTitle className="text-base">Channel Breakdown</CardTitle>
                <CardDescription>Website vs. Telegram share</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {totalChannelConvs === 0 ? (
                  <div className="rounded-lg border border-dashed border-zinc-800 py-14 text-center text-sm text-zinc-500">
                    No channel activity yet.
                  </div>
                ) : (
                  <>
                    <div className="h-3 w-full rounded-full overflow-hidden bg-zinc-800 flex">
                      <div
                        className="bg-violet-500 h-full"
                        style={{ width: `${websitePct}%` }}
                      />
                      <div
                        className="bg-sky-500 h-full"
                        style={{ width: `${telegramPct}%` }}
                      />
                    </div>
                    <div className="space-y-2.5 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-2 text-zinc-300">
                          <Globe className="h-4 w-4 text-violet-400" />
                          Website Widget
                        </span>
                        <span className="font-medium">
                          {data.websiteConversations} ({websitePct}%)
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-2 text-zinc-300">
                          <Send className="h-4 w-4 text-sky-400" />
                          Telegram Bot
                        </span>
                        <span className="font-medium">
                          {data.telegramConversations} ({telegramPct}%)
                        </span>
                      </div>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
