import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Bot,
  Building2,
  Globe,
  MessageSquare,
  Send,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { getAuthContext } from "@/lib/security/auth-context";
import { getIntegrationStatus } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBanner } from "@/components/ui/status-banner";
import {
  OpenAIOfficialLogo,
  TelegramOfficialLogo,
} from "@/components/brand/official-logos";

async function DashboardOverviewContent() {
  const status = getIntegrationStatus();

  if (!status.supabase) {
    return (
      <div className="space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#26A5E4]">
            Pusat Kendali
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white mt-1">
            Ringkasan Workspace
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Hubungkan kredensial Supabase &amp; OpenAI di file .env.local untuk
            mengaktifkan data bisnis real-time.
          </p>
        </div>

        <StatusBanner
          variant="warning"
          title="Environment belum dikonfigurasi"
          message="Salin .env.example menjadi .env.local lalu isi NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, OPENAI_API_KEY, dan ENCRYPTION_KEY. Jalankan migrasi SQL di supabase/migrations/ dan supabase/seed.sql."
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { label: "Supabase Database & Auth", ok: status.supabase },
            { label: "OpenAI AI Engine", ok: status.openai },
            { label: "Enkripsi Token Telegram", ok: status.encryption },
          ].map((item) => (
            <div
              key={item.label}
              className="glass-panel rounded-2xl p-5 space-y-2.5"
            >
              <p className="text-xs font-medium text-slate-400">{item.label}</p>
              <Badge
                variant="outline"
                className={
                  item.ok
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                    : "border-white/10 bg-white/[0.04] text-slate-400"
                }
              >
                {item.ok ? "Terhubung" : "Belum Terhubung"}
              </Badge>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const ctx = await getAuthContext();
  if (!ctx?.activeOrganization) {
    return null;
  }

  const org = ctx.activeOrganization;
  const supabase = await createClient();

  const [
    chatbotsRes,
    conversationsRes,
    leadsRes,
    docsRes,
    usageRes,
    telegramRes,
    widgetRes,
    recentConvRes,
  ] = await Promise.all([
    supabase
      .from("chatbots")
      .select("id, name, is_active, public_id")
      .eq("organization_id", org.id),
    supabase
      .from("conversations")
      .select("id, channel, status")
      .eq("organization_id", org.id),
    supabase
      .from("leads")
      .select("id, status")
      .eq("organization_id", org.id),
    supabase
      .from("knowledge_documents")
      .select("id, status")
      .eq("organization_id", org.id),
    supabase
      .from("usage_records")
      .select("total_tokens")
      .eq("organization_id", org.id),
    supabase
      .from("telegram_connections")
      .select("id, bot_username, status")
      .eq("organization_id", org.id),
    supabase
      .from("widget_configurations")
      .select("id, enabled")
      .eq("organization_id", org.id),
    supabase
      .from("conversations")
      .select(
        "id, channel, status, human_handoff_active, last_message_preview, last_message_at, contacts(full_name, telegram_username)"
      )
      .eq("organization_id", org.id)
      .order("last_message_at", { ascending: false })
      .limit(6),
  ]);

  const chatbots = chatbotsRes.data ?? [];
  const activeChatbot = chatbots.find((c) => c.is_active) ?? chatbots[0];
  const conversations = conversationsRes.data ?? [];
  const websiteCount = conversations.filter(
    (c) => c.channel === "website"
  ).length;
  const telegramCount = conversations.filter(
    (c) => c.channel === "telegram"
  ).length;
  const newLeads = (leadsRes.data ?? []).filter(
    (l) => l.status === "new"
  ).length;
  const totalLeads = (leadsRes.data ?? []).length;
  const indexedDocs = (docsRes.data ?? []).filter(
    (d) => d.status === "indexed"
  ).length;
  const totalTokens = (usageRes.data ?? []).reduce(
    (sum, r) => sum + (r.total_tokens || 0),
    0
  );
  const connectedTelegram = (telegramRes.data ?? []).find(
    (t) => t.status === "connected"
  );
  const enabledWidget = (widgetRes.data ?? []).some((w) => w.enabled);
  const recentConversations = recentConvRes.data ?? [];

  return (
    <div className="space-y-8">
      <div className="glass-panel rounded-2xl p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Building2 className="h-3.5 w-3.5 text-[#26A5E4]" />
            <span className="font-medium text-slate-200">{org.name}</span>
            <span>·</span>
            <span className="capitalize">
              {org.category.replace(/_/g, " ")}
            </span>
            <span>·</span>
            <span>{indexedDocs} dokumen terindeks</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Selamat datang, {ctx.profile.full_name || ctx.user.email}
          </h1>
          <p className="text-sm text-slate-400">
            Pantau status asisten AI, Bot Telegram, Widget Website, dan prospek
            pelanggan secara real-time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="rounded-xl border border-white/[0.08] bg-[#07080f] px-3.5 py-2 flex items-center gap-2.5">
            <OpenAIOfficialLogo className="h-4 w-4 text-white" />
            <div className="text-xs">
              <p className="text-slate-400">Asisten AI</p>
              <p className="font-medium text-white">
                {activeChatbot
                  ? `${activeChatbot.name} · ${activeChatbot.is_active ? "Aktif" : "Dijeda"}`
                  : "Belum dibuat"}
              </p>
            </div>
          </div>
          <Link
            href="/telegram"
            className="rounded-xl border border-[#26A5E4]/30 bg-[#26A5E4]/10 hover:bg-[#26A5E4]/15 px-3.5 py-2 flex items-center gap-2.5 transition-colors"
          >
            <TelegramOfficialLogo className="h-5 w-5" />
            <div className="text-xs">
              <p className="text-[#5bc0f0]">Bot Telegram</p>
              <p className="font-medium text-white">
                {connectedTelegram
                  ? `@${connectedTelegram.bot_username}`
                  : "Belum terhubung"}
              </p>
            </div>
          </Link>
        </div>
      </div>

      {!status.openai && (
        <StatusBanner
          variant="warning"
          title="OPENAI_API_KEY belum diatur"
          message="Tambahkan OPENAI_API_KEY di .env.local untuk mengaktifkan balasan AI dan embedding pengetahuan."
        />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
        {[
          {
            label: "Total Percakapan",
            value: conversations.length.toLocaleString("id-ID"),
            sub: "Semua kanal aktif",
            icon: MessageSquare,
            accent: "text-[#26A5E4]",
          },
          {
            label: "Prospek Baru",
            value: newLeads.toLocaleString("id-ID"),
            sub: `${totalLeads} total prospek`,
            icon: UserCheck,
            accent: "text-emerald-400",
          },
          {
            label: "Penggunaan AI",
            value: totalTokens.toLocaleString("id-ID"),
            sub: "Total token terpakai",
            icon: Sparkles,
            accent: "text-violet-400",
          },
          {
            label: "Aktivitas Telegram",
            value: telegramCount.toLocaleString("id-ID"),
            sub: connectedTelegram ? "Bot terhubung" : "Belum terhubung",
            icon: Send,
            accent: "text-[#26A5E4]",
          },
          {
            label: "Widget Website",
            value: websiteCount.toLocaleString("id-ID"),
            sub: enabledWidget ? "Widget aktif" : "Widget nonaktif",
            icon: Globe,
            accent: "text-indigo-400",
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-2xl border border-white/[0.08] bg-[#0c0e17]/85 p-5 space-y-3 hover:border-violet-400/30 transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">
                  {kpi.label}
                </span>
                <Icon className={`h-4 w-4 ${kpi.accent}`} />
              </div>
              <div className="text-2xl font-bold text-white">{kpi.value}</div>
              <p className="text-[11px] text-slate-500">{kpi.sub}</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-7">
        <div className="lg:col-span-2 rounded-2xl border border-white/[0.08] bg-[#0c0e17]/85 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">
                Percakapan Terbaru
              </h2>
              <p className="text-xs text-slate-400">
                Aktivitas chat pelanggan terbaru dari Telegram &amp; Website
              </p>
            </div>
            <Link href="/conversations">
              <Button variant="ghost" size="sm" className="text-slate-300">
                Lihat semua
                <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>

          {recentConversations.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/[0.1] bg-[#07080f]/70 py-12 text-center space-y-2">
              <MessageSquare className="h-8 w-8 text-slate-600 mx-auto" />
              <p className="text-sm font-medium text-slate-200">
                Belum ada percakapan
              </p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Hubungkan Bot Telegram atau pasang Widget Website untuk mulai
                menerima chat pelanggan secara otomatis.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {recentConversations.map((conv) => {
                const contact = conv.contacts as unknown as {
                  full_name?: string | null;
                  telegram_username?: string | null;
                } | null;
                const label =
                  contact?.full_name ||
                  (contact?.telegram_username
                    ? `@${contact.telegram_username}`
                    : "Pengunjung Website");
                return (
                  <Link
                    key={conv.id}
                    href={`/conversations?id=${conv.id}`}
                    className="flex items-center justify-between py-3.5 px-2.5 rounded-xl hover:bg-white/[0.03] transition-colors"
                  >
                    <div className="min-w-0 pr-3">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-white truncate">
                          {label}
                        </span>
                        <Badge
                          variant="outline"
                          className="border-white/10 bg-white/[0.04] text-[10px] capitalize text-slate-300"
                        >
                          {conv.channel}
                        </Badge>
                        {conv.human_handoff_active && (
                          <Badge className="text-[10px] bg-amber-500/15 text-amber-300 border-amber-500/30">
                            Ditangani Admin
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 truncate mt-0.5">
                        {conv.last_message_preview || "Percakapan dimulai"}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className="border-white/10 text-[11px] capitalize text-slate-300 shrink-0"
                    >
                      {conv.status}
                    </Badge>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#0c0e17]/85 p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-white">Aksi Cepat</h2>
            <p className="text-xs text-slate-400">
              Atur kanal komunikasi &amp; pengetahuan AI Anda
            </p>
          </div>
          <div className="space-y-2.5">
            {[
              {
                href: "/telegram",
                label: "Hubungkan Bot Telegram",
                desc: "Token BotFather & webhook otomatis",
                icon: Send,
              },
              {
                href: "/knowledge",
                label: "Unggah Pengetahuan",
                desc: "PDF, DOCX, TXT, CSV, Markdown",
                icon: BookOpen,
              },
              {
                href: "/widget",
                label: "Pasang Widget Website",
                desc: "Salin script embed & whitelist domain",
                icon: Globe,
              },
              {
                href: "/chatbots",
                label: "Atur & Uji AI Chatbot",
                desc: "Instruksi sistem & playground live",
                icon: Bot,
              },
            ].map((action) => {
              const Icon = action.icon;
              return (
                <Link
                  key={action.href}
                  href={action.href}
                  className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-[#07080f] p-3.5 hover:border-[#26A5E4]/40 transition-colors"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#26A5E4]/10 border border-[#26A5E4]/25 text-[#26A5E4]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white">
                      {action.label}
                    </div>
                    <div className="text-xs text-slate-500">{action.desc}</div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-28 w-full rounded-2xl" />
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-28 w-full rounded-2xl" />
            ))}
          </div>
        </div>
      }
    >
      <DashboardOverviewContent />
    </Suspense>
  );
}
