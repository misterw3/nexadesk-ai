"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Database,
  Loader2,
  Lock,
  MessageCircle,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  Webhook,
} from "lucide-react";
import type { WhatsAppConnection } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { StatusBanner } from "@/components/ui/status-banner";
import { Skeleton } from "@/components/ui/skeleton";
import {
  OpenAIOfficialLogo,
  WhatsAppOfficialLogo,
} from "@/components/brand/official-logos";

interface BotSummary {
  id: string;
  name: string;
  is_active: boolean;
}

export default function WhatsAppPage() {
  const [connections, setConnections] = useState<WhatsAppConnection[]>([]);
  const [chatbots, setChatbots] = useState<BotSummary[]>([]);
  const [role, setRole] = useState("member");
  const [aiEngineConfigured, setAiEngineConfigured] = useState(false);
  const [indexedDocsCount, setIndexedDocsCount] = useState(0);
  const [lastSuccessfulMessageAt, setLastSuccessfulMessageAt] = useState<
    string | null
  >(null);
  const [migrationRequired, setMigrationRequired] = useState(false);
  const [serverReady, setServerReady] = useState(true);
  const [missingReqs, setMissingReqs] = useState<string[]>([]);
  const [planLocked, setPlanLocked] = useState(false);
  const [planName, setPlanName] = useState("Starter");
  const [planLockReason, setPlanLockReason] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [selectedBotId, setSelectedBotId] = useState("");
  const [phoneNumberId, setPhoneNumberId] = useState("");
  const [wabaId, setWabaId] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [appSecret, setAppSecret] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [disconnectingId, setDisconnectingId] = useState<string | null>(null);
  const [newVerifyToken, setNewVerifyToken] = useState<string | null>(null);
  const [newWebhookUrl, setNewWebhookUrl] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function refreshState() {
    const res = await fetch("/api/whatsapp");
    const json = await res.json();
    if (res.ok) {
      setConnections(json.connections || []);
      setMigrationRequired(Boolean(json.migrationRequired));
      setChatbots(json.chatbots || []);
      setRole(json.role || "member");
      setAiEngineConfigured(Boolean(json.aiEngineConfigured));
      setIndexedDocsCount(Number(json.indexedDocumentsCount || 0));
      setLastSuccessfulMessageAt(json.lastSuccessfulMessageAt || null);
      setServerReady(Boolean(json.serverReady));
      setMissingReqs(json.missingRequirements || []);
      if (json.planEntitlement) {
        setPlanName(json.planEntitlement.planName || "Starter");
        const locked = !json.planEntitlement.allowWhatsAppCloud;
        setPlanLocked(locked);
        setPlanLockReason(
          locked ? json.planEntitlement.limit?.reason || null : null
        );
      }
    }
  }

  useEffect(() => {
    let active = true;
    fetch("/api/whatsapp")
      .then((r) => r.json().then((json) => ({ ok: r.ok, json })))
      .then(({ ok, json }) => {
        if (!active) return;
        if (!ok) {
          setError(json.error || "Gagal memuat integrasi WhatsApp Cloud API.");
        } else {
          setConnections(json.connections || []);
          setMigrationRequired(Boolean(json.migrationRequired));
          const bots: BotSummary[] = json.chatbots || [];
          setChatbots(bots);
          setRole(json.role || "member");
          setAiEngineConfigured(Boolean(json.aiEngineConfigured));
          setIndexedDocsCount(Number(json.indexedDocumentsCount || 0));
          setLastSuccessfulMessageAt(json.lastSuccessfulMessageAt || null);
          setServerReady(Boolean(json.serverReady));
          setMissingReqs(json.missingRequirements || []);
          if (json.planEntitlement) {
            setPlanName(json.planEntitlement.planName || "Starter");
            const locked = !json.planEntitlement.allowWhatsAppCloud;
            setPlanLocked(locked);
            setPlanLockReason(
              locked ? json.planEntitlement.limit?.reason || null : null
            );
          }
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
    if (!selectedBotId || !phoneNumberId.trim() || !accessToken.trim()) return;
    setConnecting(true);
    setError(null);
    setSuccess(null);
    setNewVerifyToken(null);
    try {
      const res = await fetch("/api/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chatbotId: selectedBotId,
          phoneNumberId: phoneNumberId.trim(),
          wabaId: wabaId.trim() || undefined,
          accessToken: accessToken.trim(),
          appSecret: appSecret.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal menghubungkan WhatsApp Cloud API.");
      } else {
        setSuccess(
          `WhatsApp Cloud API terhubung (${json.connection.display_phone_number || json.connection.phone_number_id})! Pasang Webhook URL & Verify Token di bawah ke Meta Developer Dashboard.`
        );
        setNewVerifyToken(json.verifyToken || null);
        setNewWebhookUrl(json.connection.webhook_url || null);
        setAccessToken("");
        setAppSecret("");
        await refreshState();
      }
    } catch {
      setError("Terjadi kesalahan jaringan.");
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
        `/api/whatsapp?connectionId=${encodeURIComponent(connectionId)}`,
        { method: "DELETE" }
      );
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal memutus koneksi WhatsApp.");
      } else {
        setSuccess("Koneksi WhatsApp Cloud API berhasil diputus.");
        setNewVerifyToken(null);
        await refreshState();
      }
    } finally {
      setDisconnectingId(null);
    }
  }

  function copyValue(key: string, value: string) {
    navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  const canManage = role === "owner" || role === "admin";
  const primaryConn =
    connections.find((c) => c.status === "connected") ?? connections[0] ?? null;
  const isConnected = primaryConn?.status === "connected";

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64 rounded-xl" />
        <Skeleton className="h-56 w-full rounded-2xl" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-400">
          Integrasi Kanal Resmi Meta
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
          WhatsApp Cloud API + AI Engine
        </h1>
        <p className="text-sm text-slate-400">
          Hubungkan nomor WhatsApp Business Anda via Meta Cloud API resmi.
          Access Token &amp; App Secret dienkripsi AES-256-GCM di server.
        </p>
      </div>

      {migrationRequired && (
        <StatusBanner
          variant="warning"
          title="Migrasi SQL WhatsApp Cloud API diperlukan"
          message="Jalankan file supabase/migrations/20261205000002_whatsapp_cloud_api.sql di Supabase SQL Editor sebelum menghubungkan nomor WhatsApp."
        />
      )}

      {!serverReady && (
        <StatusBanner
          variant="warning"
          title="Konfigurasi HTTPS / Enkripsi belum siap"
          message={`Pastikan variabel berikut aktif: ${missingReqs.join(", ")}.`}
        />
      )}

      {error && <StatusBanner variant="error" message={error} />}
      {success && <StatusBanner variant="success" message={success} />}

      {planLocked && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/[0.07] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
              <Lock className="h-5 w-5 text-amber-300" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-white">
                WhatsApp Cloud API Terkunci di Paket {planName}
              </p>
              <p className="text-xs text-slate-300 leading-relaxed">
                {planLockReason ||
                  "Upgrade ke paket Professional (hingga 3 nomor) atau Enterprise (hingga 25 nomor) untuk mengaktifkan integrasi WhatsApp Cloud API resmi."}
              </p>
            </div>
          </div>
          <Link
            href="/subscription"
            className="btn-brand-gradient inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shrink-0"
          >
            Upgrade Paket
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* ONE-TIME WEBHOOK CREDENTIALS BOX AFTER CONNECT */}
      {newVerifyToken && newWebhookUrl && (
        <div className="glass-panel rounded-2xl p-6 border-emerald-500/35 space-y-4">
          <div className="flex items-center gap-2 text-emerald-300 font-semibold text-sm">
            <CheckCircle2 className="h-4 w-4" />
            Salin ke Meta for Developers → WhatsApp → Configuration → Webhook
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-white/[0.08] bg-[#07080f] p-3.5 space-y-1.5">
              <p className="text-[11px] text-slate-400">Callback URL</p>
              <div className="flex items-center justify-between gap-2">
                <code className="text-xs text-emerald-300 truncate">
                  {newWebhookUrl}
                </code>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => copyValue("url", newWebhookUrl)}
                >
                  {copiedKey === "url" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </Button>
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-[#07080f] p-3.5 space-y-1.5">
              <p className="text-[11px] text-slate-400">
                Verify Token (tampil sekali — simpan sekarang!)
              </p>
              <div className="flex items-center justify-between gap-2">
                <code className="text-xs text-[#5bc0f0] truncate">
                  {newVerifyToken}
                </code>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => copyValue("token", newVerifyToken)}
                >
                  {copiedKey === "token" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </Button>
              </div>
            </div>
          </div>
          <p className="text-xs text-slate-400">
            Setelah klik <strong>Verify and Save</strong> di Meta, pastikan klik{" "}
            <strong>Subscribe</strong> pada field <code>messages</code>.
          </p>
        </div>
      )}

      {/* PREMIUM HERO CARD: WhatsApp Official Logo + OpenAI Official Logo */}
      <div className="glass-panel rounded-2xl p-6 sm:p-7 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 border-b border-white/[0.07] pb-6">
          <div className="flex flex-wrap items-center gap-4">
            <div className="h-14 w-14 rounded-2xl bg-emerald-500/12 border border-emerald-500/35 flex items-center justify-center shadow-[0_0_25px_-8px_rgba(37,211,102,0.5)]">
              <WhatsAppOfficialLogo className="h-9 w-9" />
            </div>

            <div className="flex items-center">
              <svg width="36" height="12" viewBox="0 0 36 12" fill="none">
                <line
                  x1="0"
                  y1="6"
                  x2="30"
                  y2="6"
                  stroke="#25D366"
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
                  WhatsApp Cloud API × AI Engine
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
                Meta Graph API v21.0 · Enkripsi AES-256-GCM · Verifikasi
                X-Hub-Signature-256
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
                href="#connect-whatsapp-form"
                className="btn-brand-gradient inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
              >
                <MessageCircle className="h-4 w-4" />
                Hubungkan WhatsApp Cloud
              </a>
            )}
          </div>
        </div>

        {/* Status Aktual Backend */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="rounded-xl border border-white/[0.07] bg-[#07080f] p-4 space-y-1">
            <p className="text-[11px] text-slate-500">Status WhatsApp</p>
            <p
              className={`text-sm font-semibold ${
                isConnected ? "text-emerald-300" : "text-slate-300"
              }`}
            >
              {isConnected ? "Terhubung" : "Belum Terhubung"}
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.07] bg-[#07080f] p-4 space-y-1">
            <p className="text-[11px] text-slate-500">Nomor Bisnis</p>
            <p className="text-sm font-semibold text-white truncate">
              {primaryConn?.display_phone_number ||
                primaryConn?.phone_number_id ||
                "—"}
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.07] bg-[#07080f] p-4 space-y-1">
            <p className="text-[11px] text-slate-500">Status AI Engine</p>
            <p
              className={`text-sm font-semibold ${
                aiEngineConfigured ? "text-violet-300" : "text-amber-300"
              }`}
            >
              {aiEngineConfigured ? "AI Engine Aktif" : "API Key Kosong"}
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.07] bg-[#07080f] p-4 space-y-1">
            <p className="text-[11px] text-slate-500 flex items-center gap-1">
              <Webhook className="h-3 w-3" /> Webhook URL
            </p>
            <p
              className={`text-sm font-semibold ${
                primaryConn?.webhook_url ? "text-emerald-300" : "text-slate-400"
              }`}
            >
              {primaryConn?.webhook_url ? "Siap (HTTPS)" : "Belum Dibuat"}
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

        {/* Visual Flow */}
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-300">
              Alur Pemrosesan Chat WhatsApp Otomatis
            </span>
            <span className="text-slate-500">
              {indexedDocsCount} dokumen RAG terindeks
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-center">
            {[
              {
                title: "Pelanggan",
                sub: "Kirim chat WA",
                icon: User,
                active: isConnected,
              },
              {
                title: "WhatsApp Cloud",
                sub: "Meta Graph API",
                icon: MessageSquare,
                active: isConnected,
              },
              {
                title: "AI Engine",
                sub: aiEngineConfigured ? "Aktif (BYOK/Server)" : "Belum diatur",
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
                sub: "Terkirim ke WA",
                icon: Bot,
                active: isConnected && aiEngineConfigured,
              },
            ].map((node, idx) => {
              const Icon = node.icon;
              return (
                <div
                  key={node.title}
                  className={`relative rounded-xl border p-3.5 text-center space-y-1.5 ${
                    node.active
                      ? "border-emerald-500/35 bg-[#081711]"
                      : "border-white/[0.07] bg-[#07080f]"
                  }`}
                >
                  <div
                    className={`mx-auto h-9 w-9 rounded-lg border flex items-center justify-center ${
                      node.active
                        ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-300"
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
                          stroke={node.active ? "#25D366" : "#334155"}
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

      {/* FORM KONEKSI + PANDUAN META */}
      <div
        id="connect-whatsapp-form"
        className="grid grid-cols-1 lg:grid-cols-2 gap-6"
      >
        <div className="rounded-2xl border border-white/[0.08] bg-[#0c0e17]/85 p-6 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-white">
              Cara Setup Meta WhatsApp Cloud API
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Menggunakan Official Meta WhatsApp Cloud API (aman dari banned).
            </p>
          </div>
          <ol className="list-decimal list-inside space-y-2.5 text-xs text-slate-300 leading-relaxed">
            <li>
              Buka <strong className="text-white">developers.facebook.com</strong>{" "}
              → buat App tipe <strong>Business</strong> → tambahkan produk{" "}
              <strong className="text-emerald-300">WhatsApp</strong>.
            </li>
            <li>
              Di menu <strong>WhatsApp → API Setup</strong>, salin{" "}
              <code className="text-emerald-300">Phone Number ID</code>,{" "}
              <code className="text-emerald-300">WhatsApp Business Account ID</code>,
              dan <strong>Access Token</strong> (gunakan System User Permanent
              Token untuk produksi).
            </li>
            <li>
              Masukkan kredensial tersebut di formulir sebelah kanan lalu klik{" "}
              <strong className="text-white">Validasi &amp; Hubungkan</strong>.
            </li>
            <li>
              Salin <strong>Callback URL</strong> dan <strong>Verify Token</strong>{" "}
              yang muncul ke <strong>WhatsApp → Configuration → Webhook</strong>{" "}
              di Meta, lalu klik <strong>Subscribe</strong> pada field{" "}
              <code>messages</code>.
            </li>
          </ol>
          <div className="rounded-xl border border-white/[0.07] bg-[#07080f] p-3.5 flex items-start gap-2.5 text-xs text-slate-400">
            <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              Access Token &amp; App Secret dienkripsi AES-256-GCM di server dan
              tidak pernah dikembalikan ke browser.
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#0c0e17]/85 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <MessageCircle className="h-4 w-4 text-emerald-400" />
            <h3 className="text-base font-semibold text-white">
              Hubungkan WhatsApp Cloud API
            </h3>
          </div>
          <form onSubmit={handleConnect} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="waChatbot">AI Chatbot Tujuan</Label>
              <Select
                id="waChatbot"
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="waPhoneId">Phone Number ID (Wajib)</Label>
                <Input
                  id="waPhoneId"
                  placeholder="Contoh: 109283746512345"
                  value={phoneNumberId}
                  onChange={(e) => setPhoneNumberId(e.target.value)}
                  disabled={!canManage || connecting}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="waWabaId">WABA ID (Opsional)</Label>
                <Input
                  id="waWabaId"
                  placeholder="WhatsApp Business Account ID"
                  value={wabaId}
                  onChange={(e) => setWabaId(e.target.value)}
                  disabled={!canManage || connecting}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="waToken">Meta Access Token (Wajib)</Label>
              <Input
                id="waToken"
                type="password"
                placeholder="EAAG..."
                value={accessToken}
                onChange={(e) => setAccessToken(e.target.value)}
                disabled={!canManage || connecting}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="waSecret">
                Meta App Secret (Opsional — untuk verifikasi signature)
              </Label>
              <Input
                id="waSecret"
                type="password"
                placeholder="Dari App Settings -> Basic -> App Secret"
                value={appSecret}
                onChange={(e) => setAppSecret(e.target.value)}
                disabled={!canManage || connecting}
              />
            </div>
            <Button
              type="submit"
              disabled={
                !canManage ||
                planLocked ||
                connecting ||
                !phoneNumberId.trim() ||
                !accessToken.trim()
              }
              className="btn-brand-gradient w-full text-white border-0"
            >
              {connecting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : planLocked ? (
                <Lock className="mr-2 h-4 w-4" />
              ) : (
                <ArrowRight className="mr-2 h-4 w-4" />
              )}
              {planLocked
                ? `Terkunci di Paket ${planName} — Upgrade untuk Aktifkan`
                : "Validasi & Hubungkan WhatsApp Cloud"}
            </Button>
          </form>
        </div>
      </div>

      {/* CONNECTED LIST */}
      {connections.length > 0 && (
        <div className="rounded-2xl border border-white/[0.08] bg-[#0c0e17]/85 p-6 space-y-4">
          <h3 className="text-base font-semibold text-white">
            Nomor WhatsApp Terhubung ({connections.length})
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
                      {conn.verified_name || "WhatsApp Business"}
                    </span>
                    <span className="text-xs text-emerald-300 font-mono">
                      {conn.display_phone_number || conn.phone_number_id}
                    </span>
                    <Badge
                      variant="outline"
                      className="border-emerald-500/40 bg-emerald-500/10 text-emerald-300 text-[11px] capitalize"
                    >
                      {conn.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500 truncate">
                    Webhook URL: <code>{conn.webhook_url || "—"}</code>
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
