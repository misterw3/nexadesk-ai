"use client";

import { useEffect, useState } from "react";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Clock,
  Database,
  ExternalLink,
  Loader2,
  MessageSquare,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  Webhook,
} from "lucide-react";
import type { TelegramConnection } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { StatusBanner } from "@/components/ui/status-banner";
import { Skeleton } from "@/components/ui/skeleton";
import {
  OpenAIOfficialLogo,
  TelegramOfficialLogo,
} from "@/components/brand/official-logos";

interface BotSummary {
  id: string;
  name: string;
  is_active: boolean;
}

export default function TelegramPage() {
  const [connections, setConnections] = useState<TelegramConnection[]>([]);
  const [chatbots, setChatbots] = useState<BotSummary[]>([]);
  const [role, setRole] = useState("member");
  const [aiEngineConfigured, setAiEngineConfigured] = useState(false);
  const [indexedDocsCount, setIndexedDocsCount] = useState(0);
  const [lastSuccessfulMessageAt, setLastSuccessfulMessageAt] = useState<
    string | null
  >(null);
  const [serverReady, setServerReady] = useState(true);
  const [missingReqs, setMissingReqs] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedBotId, setSelectedBotId] = useState("");
  const [botToken, setBotToken] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [disconnectingId, setDisconnectingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function refreshState() {
    try {
      const res = await fetch("/api/telegram");
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal memuat integrasi Telegram.");
      } else {
        setConnections(json.connections || []);
        const bots: BotSummary[] = json.chatbots || [];
        setChatbots(bots);
        setRole(json.role || "member");
        setAiEngineConfigured(Boolean(json.aiEngineConfigured));
        setIndexedDocsCount(Number(json.indexedDocumentsCount || 0));
        setLastSuccessfulMessageAt(json.lastSuccessfulMessageAt || null);
        setServerReady(Boolean(json.serverReady));
        setMissingReqs(json.missingRequirements || []);
        if (bots.length > 0 && !selectedBotId) {
          setSelectedBotId(bots[0].id);
        }
      }
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    fetch("/api/telegram")
      .then((r) => r.json().then((json) => ({ ok: r.ok, json })))
      .then(({ ok, json }) => {
        if (!active) return;
        if (!ok) {
          setError(json.error || "Gagal memuat integrasi Telegram.");
        } else {
          setConnections(json.connections || []);
          const bots: BotSummary[] = json.chatbots || [];
          setChatbots(bots);
          setRole(json.role || "member");
          setAiEngineConfigured(Boolean(json.aiEngineConfigured));
          setIndexedDocsCount(Number(json.indexedDocumentsCount || 0));
          setLastSuccessfulMessageAt(json.lastSuccessfulMessageAt || null);
          setServerReady(Boolean(json.serverReady));
          setMissingReqs(json.missingRequirements || []);
          if (bots.length > 0) {
            setSelectedBotId((prev) => prev || bots[0].id);
          }
        }
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError("Gagal terhubung ke server.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleConnect(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedBotId || !botToken.trim()) return;
    setConnecting(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chatbotId: selectedBotId,
          botToken: botToken.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal menghubungkan bot Telegram.");
      } else {
        setSuccess(
          `Berhasil terhubung ke @${json.connection.bot_username} dan mendaftarkan webhook.`
        );
        setBotToken("");
        await refreshState();
      }
    } catch {
      setError("Terjadi kesalahan jaringan saat menghubungkan bot.");
    } finally {
      setConnecting(false);
    }
  }

  async function handleDisconnect(connectionId: string) {
    setDisconnectingId(connectionId);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(
        `/api/telegram?connectionId=${encodeURIComponent(connectionId)}`,
        { method: "DELETE" }
      );
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal memutus koneksi bot.");
      } else {
        setSuccess("Koneksi Bot Telegram diputus dan webhook telah dihapus.");
        await refreshState();
      }
    } finally {
      setDisconnectingId(null);
    }
  }

  const canManage = role === "owner" || role === "admin";
  const primaryConn =
    connections.find((c) => c.status === "connected") ?? connections[0] ?? null;
  const isConnected = primaryConn?.status === "connected";

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-10 w-64 rounded-xl" />
        <Skeleton className="h-56 w-full rounded-2xl" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#26A5E4]">
          Integrasi Kanal
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white mt-1">
          Integrasi Telegram + OpenAI
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Hubungkan Bot Telegram resmi organisasi Anda melalui BotFather. Semua
          status di bawah diambil langsung dari data backend aktual.
        </p>
      </div>

      {!serverReady && (
        <StatusBanner
          variant="warning"
          title="Environment webhook Telegram belum dikonfigurasi"
          message={`Atur variabel server berikut sebelum menghubungkan bot live: ${missingReqs.join(", ")}. Lihat docs/TELEGRAM_SETUP.md.`}
        />
      )}

      {error && <StatusBanner variant="error" message={error} />}
      {success && <StatusBanner variant="success" message={success} />}

      {/* KARTU INTEGRASI PREMIUM: Telegram Official Logo + OpenAI Official Logo */}
      <div className="glass-panel rounded-2xl p-6 sm:p-7 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 border-b border-white/[0.07] pb-6">
          <div className="flex flex-wrap items-center gap-4">
            <div className="h-14 w-14 rounded-2xl bg-[#26A5E4]/12 border border-[#26A5E4]/35 flex items-center justify-center shadow-[0_0_25px_-8px_rgba(38,165,228,0.55)]">
              <TelegramOfficialLogo className="h-9 w-9" />
            </div>

            <div className="flex items-center">
              <svg width="36" height="12" viewBox="0 0 36 12" fill="none">
                <line
                  x1="0"
                  y1="6"
                  x2="30"
                  y2="6"
                  stroke="#26A5E4"
                  strokeWidth="1.75"
                  className="animate-flow-dash"
                />
                <path
                  d="M28 2.5L33 6L28 9.5"
                  stroke="#a855f7"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <div className="h-14 w-14 rounded-2xl bg-white/[0.05] border border-violet-500/35 flex items-center justify-center text-white shadow-[0_0_25px_-8px_rgba(168,85,247,0.5)]">
              <OpenAIOfficialLogo className="h-8 w-8" />
            </div>

            <div className="pl-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-lg font-semibold text-white">
                  Telegram Bot × OpenAI Engine
                </h2>
                <Badge
                  variant="outline"
                  className={
                    isConnected
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                      : "border-white/15 bg-white/[0.04] text-slate-400"
                  }
                >
                  {isConnected ? "Terhubung" : "Belum Terhubung"}
                </Badge>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Token terenkripsi AES-256-GCM · Webhook HTTPS terverifikasi ·
                Anti duplikasi update
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {isConnected && primaryConn && canManage ? (
              <Button
                variant="outline"
                onClick={() => handleDisconnect(primaryConn.id)}
                disabled={disconnectingId === primaryConn.id}
                className="border-red-500/35 bg-red-500/10 text-red-300 hover:bg-red-500/20"
              >
                {disconnectingId === primaryConn.id ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="mr-2 h-4 w-4" />
                )}
                Putuskan Koneksi
              </Button>
            ) : (
              <a
                href="#connect-telegram-form"
                className="btn-brand-gradient inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
              >
                <Send className="h-4 w-4" />
                Hubungkan Bot Telegram
              </a>
            )}
          </div>
        </div>

        {/* Status Aktual Backend */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          <div className="rounded-xl border border-white/[0.07] bg-[#07080f] p-4 space-y-1">
            <p className="text-[11px] text-slate-500">Status Telegram</p>
            <p
              className={`text-sm font-semibold ${
                isConnected ? "text-emerald-300" : "text-slate-300"
              }`}
            >
              {isConnected ? "Terhubung" : "Belum Terhubung"}
            </p>
          </div>

          <div className="rounded-xl border border-white/[0.07] bg-[#07080f] p-4 space-y-1">
            <p className="text-[11px] text-slate-500">Username Bot</p>
            {primaryConn ? (
              <a
                href={`https://t.me/${primaryConn.bot_username}`}
                target="_blank"
                rel="noreferrer"
                className="text-sm font-semibold text-[#5bc0f0] hover:underline inline-flex items-center gap-1"
              >
                @{primaryConn.bot_username}
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : (
              <p className="text-sm font-semibold text-slate-500">—</p>
            )}
          </div>

          <div className="rounded-xl border border-white/[0.07] bg-[#07080f] p-4 space-y-1">
            <p className="text-[11px] text-slate-500">Status AI Engine</p>
            <p
              className={`text-sm font-semibold ${
                aiEngineConfigured ? "text-violet-300" : "text-amber-300"
              }`}
            >
              {aiEngineConfigured ? "OpenAI Aktif" : "API Key Kosong"}
            </p>
          </div>

          <div className="rounded-xl border border-white/[0.07] bg-[#07080f] p-4 space-y-1">
            <p className="text-[11px] text-slate-500 flex items-center gap-1">
              <Webhook className="h-3 w-3" /> Status Webhook
            </p>
            <p
              className={`text-sm font-semibold ${
                primaryConn?.webhook_url ? "text-emerald-300" : "text-slate-400"
              }`}
            >
              {primaryConn?.webhook_url ? "Terdaftar (HTTPS)" : "Belum Terdaftar"}
            </p>
          </div>

          <div className="rounded-xl border border-white/[0.07] bg-[#07080f] p-4 space-y-1">
            <p className="text-[11px] text-slate-500 flex items-center gap-1">
              <Clock className="h-3 w-3" /> Pesan Sukses Terakhir
            </p>
            <p className="text-xs font-medium text-slate-200">
              {lastSuccessfulMessageAt
                ? new Date(lastSuccessfulMessageAt).toLocaleString("id-ID")
                : "Belum ada pesan"}
            </p>
          </div>
        </div>

        {/* Alur Visual Animasi */}
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-300">
              Alur Pemrosesan Pesan Otomatis
            </span>
            <span className="text-slate-500">
              {indexedDocsCount} dokumen pengetahuan terindeks
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-center">
            {[
              {
                title: "Pelanggan",
                sub: "Kirim pesan Telegram",
                icon: User,
                active: isConnected,
              },
              {
                title: "Bot Telegram",
                sub: primaryConn ? `@${primaryConn.bot_username}` : "BotFather API",
                icon: MessageSquare,
                active: isConnected,
              },
              {
                title: "AI Engine",
                sub: aiEngineConfigured ? "OpenAI Responses" : "Belum diatur",
                icon: Sparkles,
                active: aiEngineConfigured,
              },
              {
                title: "Basis Pengetahuan",
                sub: `${indexedDocsCount} dokumen RAG`,
                icon: Database,
                active: indexedDocsCount > 0,
              },
              {
                title: "Balasan AI",
                sub: "Terkirim ke chat",
                icon: Bot,
                active: isConnected && aiEngineConfigured,
              },
            ].map((node, idx) => {
              const Icon = node.icon;
              return (
                <div
                  key={node.title}
                  className={`relative rounded-xl border p-3.5 text-center space-y-1.5 transition-colors ${
                    node.active
                      ? "border-[#26A5E4]/35 bg-[#0a1122]"
                      : "border-white/[0.07] bg-[#07080f]"
                  }`}
                >
                  <div
                    className={`mx-auto h-9 w-9 rounded-lg border flex items-center justify-center ${
                      node.active
                        ? "bg-[#26A5E4]/15 border-[#26A5E4]/35 text-[#5bc0f0]"
                        : "bg-white/[0.03] border-white/[0.08] text-slate-500"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <p className="text-xs font-semibold text-white">
                    {node.title}
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                    {node.sub}
                  </p>

                  {idx < 4 && (
                    <div className="hidden md:flex items-center justify-center absolute -right-3.5 top-1/2 -translate-y-1/2 z-10">
                      <svg width="18" height="10" viewBox="0 0 18 10">
                        <line
                          x1="0"
                          y1="5"
                          x2="14"
                          y2="5"
                          stroke={node.active ? "#26A5E4" : "#334155"}
                          strokeWidth="1.5"
                          className={node.active ? "animate-flow-dash" : ""}
                        />
                        <path
                          d="M12 2L16 5L12 8"
                          stroke={node.active ? "#a855f7" : "#334155"}
                          strokeWidth="1.25"
                          fill="none"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* FORM KONEKSI & PANDUAN BOTFATHER */}
      <div
        id="connect-telegram-form"
        className="grid grid-cols-1 lg:grid-cols-2 gap-6"
      >
        <div className="rounded-2xl border border-white/[0.08] bg-[#0c0e17]/85 p-6 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-white">
              Cara Membuat Bot di @BotFather
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Hanya menggunakan Telegram Bot API resmi.
            </p>
          </div>
          <ol className="list-decimal list-inside space-y-2.5 text-xs text-slate-300 leading-relaxed">
            <li>
              Buka Telegram dan cari <strong className="text-white">@BotFather</strong>.
            </li>
            <li>
              Kirim perintah <code className="text-[#5bc0f0]">/newbot</code>,
              lalu isi nama tampilan dan username berakhiran{" "}
              <code className="text-[#5bc0f0]">bot</code>.
            </li>
            <li>
              Salin HTTP API Token yang diberikan (format:{" "}
              <code className="text-slate-200">123456789:AAH...</code>).
            </li>
            <li>
              Tempel token di formulir samping lalu klik{" "}
              <strong className="text-white">Validasi &amp; Hubungkan Bot</strong>.
            </li>
          </ol>
          <div className="rounded-xl border border-white/[0.07] bg-[#07080f] p-3.5 flex items-start gap-2.5 text-xs text-slate-400">
            <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              Token bot dienkripsi AES-256-GCM di server dan tidak pernah
              dikembalikan ke browser atau dicatat di log.
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#0c0e17]/85 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Send className="h-4 w-4 text-[#26A5E4]" />
            <h3 className="text-base font-semibold text-white">
              Hubungkan Bot Telegram
            </h3>
          </div>
          <form onSubmit={handleConnect} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="tgChatbot">Pilih AI Chatbot Tujuan</Label>
              <Select
                id="tgChatbot"
                value={selectedBotId}
                onChange={(e) => setSelectedBotId(e.target.value)}
                disabled={!canManage}
              >
                {chatbots.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tgToken">Token Bot Telegram</Label>
              <Input
                id="tgToken"
                type="password"
                placeholder="123456789:AAH..."
                value={botToken}
                onChange={(e) => setBotToken(e.target.value)}
                disabled={!canManage || connecting}
                required
              />
            </div>
            <Button
              type="submit"
              disabled={!canManage || connecting || !botToken.trim()}
              className="btn-brand-gradient w-full text-white border-0"
            >
              {connecting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <ArrowRight className="mr-2 h-4 w-4" />
              )}
              Validasi &amp; Hubungkan Bot
            </Button>
          </form>
        </div>
      </div>

      {connections.length > 0 && (
        <div className="rounded-2xl border border-white/[0.08] bg-[#0c0e17]/85 p-6 space-y-4">
          <h3 className="text-base font-semibold text-white">
            Bot Terhubung ({connections.length})
          </h3>
          <div className="divide-y divide-white/[0.06]">
            {connections.map((conn) => (
              <div
                key={conn.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    <span className="font-medium text-white">
                      {conn.bot_display_name}
                    </span>
                    <a
                      href={`https://t.me/${conn.bot_username}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-[#5bc0f0] hover:underline inline-flex items-center gap-1"
                    >
                      @{conn.bot_username}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <Badge
                      variant="outline"
                      className="border-emerald-500/40 bg-emerald-500/10 text-emerald-300 text-[11px] capitalize"
                    >
                      {conn.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500 truncate">
                    Webhook: <code>{conn.webhook_url || "Belum terdaftar"}</code>
                  </p>
                  {conn.last_error && (
                    <p className="text-xs text-red-400">
                      Error terakhir: {conn.last_error}
                    </p>
                  )}
                </div>
                {canManage && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDisconnect(conn.id)}
                    disabled={disconnectingId === conn.id}
                    className="border-red-500/35 text-red-300 hover:bg-red-500/15"
                  >
                    {disconnectingId === conn.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                    <span className="ml-1.5">Putuskan</span>
                  </Button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
