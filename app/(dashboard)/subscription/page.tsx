"use client";

import { useEffect, useState } from "react";
import {
  Check,
  CreditCard,
  ExternalLink,
  KeyRound,
  Loader2,
  Lock,
  Receipt,
  Webhook,
} from "lucide-react";
import type { Subscription, SubscriptionPlan } from "@/types/database";
import type { LimitCheckResult } from "@/services/subscription.service";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatusBanner } from "@/components/ui/status-banner";
import { Skeleton } from "@/components/ui/skeleton";

declare global {
  interface Window {
    snap?: {
      pay: (
        token: string,
        callbacks?: {
          onSuccess?: () => void;
          onPending?: () => void;
          onError?: () => void;
          onClose?: () => void;
        }
      ) => void;
    };
  }
}

interface PaymentOrder {
  id: string;
  order_id: string;
  amount_idr: number;
  status: string;
  redirect_url: string | null;
  created_at: string;
  paid_at: string | null;
  metadata?: { plan_name?: string };
}

interface SubscriptionPayload {
  subscription: Subscription | null;
  currentPlan: SubscriptionPlan;
  plans: SubscriptionPlan[];
  orders: PaymentOrder[];
  ordersTableReady?: boolean;
  role: string;
  midtransWebhookUrl: string;
  usage: {
    chatbots: LimitCheckResult;
    documents: LimitCheckResult;
    teamMembers: LimitCheckResult;
    conversations: LimitCheckResult;
    aiTokens: LimitCheckResult;
    telegram: LimitCheckResult;
    whatsapp?: LimitCheckResult;
  };
  paymentGateways: {
    midtransConfigured: boolean;
    midtransServerKeyConfigured: boolean;
    midtransClientKeyConfigured: boolean;
    midtransClientKey: string;
    midtransIsProduction: boolean;
    midtransSnapJsUrl: string;
    xenditConfigured: boolean;
  };
}

export default function SubscriptionPage() {
  const [data, setData] = useState<SubscriptionPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkingOutPlanId, setCheckingOutPlanId] = useState<string | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function refreshSubscription() {
    const res = await fetch("/api/subscription");
    if (res.ok) {
      setData(await res.json());
    }
  }

  useEffect(() => {
    let active = true;
    fetch("/api/subscription")
      .then((r) => r.json().then((json) => ({ ok: r.ok, json })))
      .then(({ ok, json }) => {
        if (!active) return;
        if (!ok) {
          setError(json.error || "Gagal memuat data langganan.");
        } else {
          setData(json);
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

  // Load official Midtrans Snap.js using MIDTRANS_CLIENT_KEY from Access Keys
  useEffect(() => {
    const gw = data?.paymentGateways;
    if (!gw?.midtransClientKeyConfigured || !gw.midtransClientKey) return;
    if (document.getElementById("midtrans-snap-script")) return;

    const script = document.createElement("script");
    script.id = "midtrans-snap-script";
    script.src = gw.midtransSnapJsUrl;
    script.setAttribute("data-client-key", gw.midtransClientKey);
    script.async = true;
    document.body.appendChild(script);
  }, [data]);

  async function handleMidtransCheckout(planId: string) {
    setCheckingOutPlanId(planId);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/subscription/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal membuat pembayaran Midtrans.");
        setCheckingOutPlanId(null);
        return;
      }

      if (json.warning) {
        setNotice(json.warning);
      }

      if (window.snap && json.snapToken) {
        window.snap.pay(json.snapToken, {
          onSuccess: () => {
            setNotice(
              "Pembayaran berhasil! Paket langganan akan aktif otomatis begitu webhook Midtrans diterima."
            );
            refreshSubscription();
          },
          onPending: () => {
            setNotice(
              "Transaksi menunggu pembayaran. Selesaikan pembayaran untuk mengaktifkan paket."
            );
            refreshSubscription();
          },
          onError: () => {
            setError("Pembayaran gagal diproses oleh Midtrans.");
          },
          onClose: () => {
            refreshSubscription();
          },
        });
      } else if (json.redirectUrl) {
        window.open(json.redirectUrl, "_blank", "noopener,noreferrer");
        await refreshSubscription();
      }
    } catch {
      setError("Terjadi kesalahan jaringan saat menghubungi Midtrans.");
    } finally {
      setCheckingOutPlanId(null);
    }
  }

  const canPay = data?.role === "owner" || data?.role === "admin";

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#26A5E4]">
          Billing &amp; Kuota
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
          Langganan &amp; Pembayaran Midtrans
        </h1>
        <p className="text-sm text-slate-400">
          Terhubung langsung ke Midtrans Access Keys (Server Key &amp; Client
          Key) dengan Snap Popup dan verifikasi webhook SHA-512.
        </p>
      </div>

      {error && <StatusBanner variant="error" message={error} />}
      {notice && <StatusBanner variant="info" message={notice} />}

      {data && (
        <>
          {/* Status Koneksi Midtrans Access Keys */}
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <CardTitle className="text-base flex items-center gap-2 text-white">
                  <KeyRound className="h-4 w-4 text-[#26A5E4]" />
                  Status Midtrans Access Keys
                </CardTitle>
                <CardDescription>
                  Mode:{" "}
                  <strong className="text-slate-200">
                    {data.paymentGateways.midtransIsProduction
                      ? "Production"
                      : "Sandbox"}
                  </strong>
                </CardDescription>
              </div>
              <Badge
                variant="outline"
                className={
                  data.paymentGateways.midtransConfigured
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                    : "border-amber-500/40 bg-amber-500/10 text-amber-300"
                }
              >
                {data.paymentGateways.midtransConfigured
                  ? "Access Keys Terhubung"
                  : "Belum Lengkap"}
              </Badge>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-xl border border-white/[0.07] bg-[#07080f] p-4 space-y-1">
                <p className="text-[11px] text-slate-500">Server Key</p>
                <p
                  className={`text-sm font-semibold ${
                    data.paymentGateways.midtransServerKeyConfigured
                      ? "text-emerald-300"
                      : "text-amber-300"
                  }`}
                >
                  {data.paymentGateways.midtransServerKeyConfigured
                    ? "Terhubung (Server-Only)"
                    : "Belum diisi"}
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-[#07080f] p-4 space-y-1">
                <p className="text-[11px] text-slate-500">Client Key (Snap.js)</p>
                <p
                  className={`text-sm font-semibold ${
                    data.paymentGateways.midtransClientKeyConfigured
                      ? "text-emerald-300"
                      : "text-amber-300"
                  }`}
                >
                  {data.paymentGateways.midtransClientKeyConfigured
                    ? "Terhubung (Popup Siap)"
                    : "Belum diisi"}
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-[#07080f] p-4 space-y-1">
                <p className="text-[11px] text-slate-500 flex items-center gap-1">
                  <Webhook className="h-3 w-3" /> Notification URL
                </p>
                <p className="text-xs font-mono text-[#5bc0f0] truncate">
                  {data.midtransWebhookUrl}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Kuota Pemakaian */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div className="space-y-1">
                <CardTitle className="text-base flex items-center gap-2 text-white">
                  <CreditCard className="h-4 w-4 text-[#26A5E4]" />
                  Paket Aktif: {data.currentPlan.name}
                </CardTitle>
                <CardDescription>
                  Status:{" "}
                  <span className="capitalize text-slate-200">
                    {data.subscription?.status || "trialing"}
                  </span>
                </CardDescription>
              </div>
              <Badge
                variant="outline"
                className="border-[#26A5E4]/40 bg-[#26A5E4]/10 text-[#5bc0f0]"
              >
                Rp {data.currentPlan.price_monthly_idr.toLocaleString("id-ID")}
                /bln
              </Badge>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {[
                { label: "AI Chatbot", metric: data.usage.chatbots },
                { label: "Dokumen Pengetahuan", metric: data.usage.documents },
                { label: "Anggota Tim", metric: data.usage.teamMembers },
                {
                  label: "Percakapan Bulanan",
                  metric: data.usage.conversations,
                },
                { label: "Token AI Bulanan", metric: data.usage.aiTokens },
                { label: "Koneksi Telegram", metric: data.usage.telegram },
                ...(data.usage.whatsapp
                  ? [
                      {
                        label: "Koneksi WhatsApp Cloud",
                        metric: data.usage.whatsapp,
                      },
                    ]
                  : []),
              ].map((item) => {
                const isLockedFeature = item.metric.limit === 0;
                const pct = isLockedFeature
                  ? 100
                  : Math.min(
                      100,
                      Math.round(
                        (item.metric.current / Math.max(1, item.metric.limit)) * 100
                      )
                    );
                return (
                  <div
                    key={item.label}
                    className="rounded-xl border border-white/[0.07] bg-[#07080f] p-4 space-y-2.5"
                  >
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-400">{item.label}</span>
                      {isLockedFeature ? (
                        <span className="inline-flex items-center gap-1 font-medium text-amber-300">
                          <Lock className="h-3 w-3" />
                          Terkunci
                        </span>
                      ) : (
                        <span className="font-medium text-slate-100">
                          {item.metric.current.toLocaleString("id-ID")} /{" "}
                          {item.metric.limit.toLocaleString("id-ID")}
                        </span>
                      )}
                    </div>
                    <div className="h-2 rounded-full bg-white/[0.08] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          isLockedFeature
                            ? "bg-amber-500/40"
                            : pct >= 90
                              ? "bg-red-500"
                              : "bg-gradient-to-r from-[#26A5E4] to-[#a855f7]"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {/* Pilihan Paket + Checkout Midtrans Snap */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {data.plans.map((plan) => {
              const isCurrent =
                plan.code === data.currentPlan.code &&
                data.subscription?.status === "active";
              const isBusy = checkingOutPlanId === plan.id;

              return (
                <Card
                  key={plan.id}
                  className={
                    isCurrent
                      ? "border-[#26A5E4]/50 bg-[#0d1326]"
                      : undefined
                  }
                >
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-lg text-white">
                        {plan.name}
                      </CardTitle>
                      {isCurrent && (
                        <Badge className="bg-emerald-500/15 text-emerald-300 border-emerald-500/35">
                          Aktif
                        </Badge>
                      )}
                    </div>
                    <CardDescription>{plan.description}</CardDescription>
                    <div className="pt-3">
                      <span className="text-2xl font-bold text-white">
                        Rp {plan.price_monthly_idr.toLocaleString("id-ID")}
                      </span>
                      <span className="text-xs text-slate-400">
                        {" "}
                        / bulan (${plan.price_monthly_usd})
                      </span>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    <div className="space-y-2.5 text-xs text-slate-300">
                      {(() => {
                        const code = (plan.code || "").toLowerCase();
                        const isEnterprise = code === "enterprise";
                        const isProOrHigher = code === "professional" || isEnterprise;
                        const rows: Array<{ label: string; unlocked: boolean }> = [
                          { label: `Hingga ${plan.max_chatbots} AI chatbot`, unlocked: true },
                          { label: `Hingga ${plan.max_documents} dokumen pengetahuan`, unlocked: true },
                          { label: `Hingga ${plan.max_team_members} anggota tim`, unlocked: true },
                          {
                            label: `${plan.max_monthly_conversations.toLocaleString("id-ID")} percakapan/bulan`,
                            unlocked: true,
                          },
                          {
                            label: `${plan.max_monthly_ai_tokens.toLocaleString("id-ID")} token AI/bulan`,
                            unlocked: true,
                          },
                          {
                            label: `${plan.max_telegram_connections} koneksi Bot Telegram`,
                            unlocked: true,
                          },
                          {
                            label: isEnterprise
                              ? "25 koneksi WhatsApp Cloud API"
                              : isProOrHigher
                                ? "3 koneksi WhatsApp Cloud API"
                                : "WhatsApp Cloud API (Terkunci)",
                            unlocked: isProOrHigher,
                          },
                          {
                            label:
                              plan.allow_widget_customization || isProOrHigher
                                ? "Kustomisasi branding widget penuh"
                                : "Kustomisasi branding widget (Terkunci)",
                            unlocked: Boolean(plan.allow_widget_customization) || isProOrHigher,
                          },
                          {
                            label: isProOrHigher
                              ? "Custom AI API Key (BYOK: OpenAI, Gemini, Groq)"
                              : "Custom AI API Key / BYOK (Terkunci)",
                            unlocked: isProOrHigher,
                          },
                        ];
                        return rows.map((feat) => (
                          <div
                            key={feat.label}
                            className={`flex items-center gap-2 ${
                              feat.unlocked ? "text-slate-200" : "text-slate-500"
                            }`}
                          >
                            {feat.unlocked ? (
                              <Check className="h-3.5 w-3.5 text-[#26A5E4] shrink-0" />
                            ) : (
                              <Lock className="h-3.5 w-3.5 text-amber-400/70 shrink-0" />
                            )}
                            <span>{feat.label}</span>
                          </div>
                        ));
                      })()}
                    </div>

                    <Button
                      type="button"
                      disabled={
                        !data.paymentGateways.midtransServerKeyConfigured ||
                        !canPay ||
                        isBusy
                      }
                      onClick={() => handleMidtransCheckout(plan.id)}
                      className="btn-brand-gradient w-full text-white border-0 py-5"
                    >
                      {isBusy ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <ExternalLink className="mr-2 h-4 w-4" />
                      )}
                      {isCurrent
                        ? "Perpanjang via Midtrans"
                        : `Bayar & Upgrade (${plan.name})`}
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Riwayat Pembayaran */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2 text-white">
                <Receipt className="h-4 w-4 text-[#26A5E4]" />
                Riwayat Transaksi Midtrans ({data.orders.length})
              </CardTitle>
              <CardDescription>
                {data.ordersTableReady
                  ? "Riwayat transaksi tercatat otomatis dari checkout & webhook Midtrans."
                  : "Jalankan migrasi SQL 20261205000001_org_byok_and_midtrans.sql di Supabase untuk mencatat riwayat transaksi."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {data.orders.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">
                  Belum ada transaksi pembayaran.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="border-b border-white/[0.08] text-slate-400">
                      <tr>
                        <th className="py-3 text-left">Order ID</th>
                        <th className="py-3 text-left">Paket</th>
                        <th className="py-3 text-left">Nominal</th>
                        <th className="py-3 text-left">Status</th>
                        <th className="py-3 text-left">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {data.orders.map((ord) => (
                        <tr key={ord.id}>
                          <td className="py-3.5 font-mono text-slate-200">
                            {ord.order_id}
                          </td>
                          <td className="py-3.5 text-slate-300">
                            {ord.metadata?.plan_name || "Paket"}
                          </td>
                          <td className="py-3.5 text-slate-200">
                            Rp {ord.amount_idr.toLocaleString("id-ID")}
                          </td>
                          <td className="py-3.5">
                            <Badge
                              variant="outline"
                              className={
                                ord.status === "paid"
                                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300 capitalize"
                                  : ord.status === "pending"
                                    ? "border-amber-500/40 bg-amber-500/10 text-amber-300 capitalize"
                                    : "border-red-500/40 bg-red-500/10 text-red-300 capitalize"
                              }
                            >
                              {ord.status}
                            </Badge>
                          </td>
                          <td className="py-3.5">
                            {ord.status === "pending" && ord.redirect_url ? (
                              <a
                                href={ord.redirect_url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[#5bc0f0] hover:underline inline-flex items-center gap-1"
                              >
                                Lanjutkan Bayar
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            ) : (
                              <span className="text-slate-500">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
