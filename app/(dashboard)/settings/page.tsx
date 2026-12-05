"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, KeyRound, Loader2, Lock, Save, ShieldCheck } from "lucide-react";
import { BUSINESS_CATEGORIES, type Organization } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatusBanner } from "@/components/ui/status-banner";
import { Skeleton } from "@/components/ui/skeleton";

type ProviderOption = "platform" | "openai" | "gemini" | "groq" | "custom";

const PROVIDER_DEFAULTS: Record<
  ProviderOption,
  { baseUrl: string; model: string; embedModel: string }
> = {
  platform: { baseUrl: "", model: "", embedModel: "" },
  openai: {
    baseUrl: "",
    model: "gpt-4o-mini",
    embedModel: "text-embedding-3-small",
  },
  gemini: {
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai/",
    model: "gemini-3.5-flash-lite",
    embedModel: "gemini-embedding-001",
  },
  groq: {
    baseUrl: "https://api.groq.com/openai/v1",
    model: "llama-3.3-70b-versatile",
    embedModel: "text-embedding-3-small",
  },
  custom: { baseUrl: "", model: "", embedModel: "" },
};

export default function SettingsPage() {
  const [org, setOrg] = useState<Organization | null>(null);
  const [role, setRole] = useState<string>("member");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Organization profile state
  const [name, setName] = useState("");
  const [category, setCategory] = useState("other");
  const [description, setDescription] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [defaultLanguage, setDefaultLanguage] = useState<"id" | "en" | "auto">("auto");
  const [hoursWeekday, setHoursWeekday] = useState("09:00 - 17:00");
  const [hoursWeekend, setHoursWeekend] = useState("Tutup");

  // BYOK AI API Key state
  const [aiProvider, setAiProvider] = useState<ProviderOption>("platform");
  const [aiApiKey, setAiApiKey] = useState("");
  const [aiBaseUrl, setAiBaseUrl] = useState("");
  const [aiModel, setAiModel] = useState("");
  const [aiEmbedModel, setAiEmbedModel] = useState("");
  const [hasCustomApiKey, setHasCustomApiKey] = useState(false);
  const [aiMigrationRequired, setAiMigrationRequired] = useState(false);
  const [allowByok, setAllowByok] = useState(true);
  const [planName, setPlanName] = useState("Starter");
  const [savingAi, setSavingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSuccess, setAiSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/organizations/current"),
      fetch("/api/organizations/ai-key"),
    ])
      .then(async ([orgRes, aiRes]) => {
        const orgJson = await orgRes.json();
        const aiJson = await aiRes.json();
        if (!active) return;

        if (!orgRes.ok) {
          setError(orgJson.error || "Gagal memuat pengaturan bisnis.");
        } else {
          const o: Organization = orgJson.organization;
          setOrg(o);
          setRole(orgJson.role || "member");
          setName(o.name || "");
          setCategory(o.category || "other");
          setDescription(o.description || "");
          setWebsiteUrl(o.website_url || "");
          setPhone(o.phone || "");
          setEmail(o.email || "");
          setAddress(o.address || "");
          setDefaultLanguage(o.default_language || "auto");
          setHoursWeekday(o.operating_hours?.weekdays || "09:00 - 17:00");
          setHoursWeekend(o.operating_hours?.weekend || "Tutup");
        }

        if (aiRes.ok) {
          setAiProvider((aiJson.ai_provider as ProviderOption) || "platform");
          setAiBaseUrl(aiJson.ai_base_url || "");
          setAiModel(aiJson.ai_model || "");
          setAiEmbedModel(aiJson.ai_embedding_model || "");
          setHasCustomApiKey(Boolean(aiJson.hasCustomApiKey));
          setAiMigrationRequired(Boolean(aiJson.migrationRequired));
          setAllowByok(aiJson.allowByok !== false);
          setPlanName(aiJson.planName || "Starter");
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

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/organizations/current", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          category,
          description,
          website_url: websiteUrl,
          phone,
          email,
          address,
          default_language: defaultLanguage,
          operating_hours: {
            weekdays: hoursWeekday,
            weekend: hoursWeekend,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal menyimpan pengaturan.");
      } else {
        setOrg(json.organization);
        setSuccess("Pengaturan bisnis berhasil disimpan.");
      }
    } catch {
      setError("Terjadi kesalahan jaringan.");
    } finally {
      setSaving(false);
    }
  }

  function handleProviderChange(next: ProviderOption) {
    setAiProvider(next);
    const preset = PROVIDER_DEFAULTS[next];
    if (next !== "custom") {
      setAiBaseUrl(preset.baseUrl);
      setAiModel(preset.model);
      setAiEmbedModel(preset.embedModel);
    }
  }

  async function handleSaveAiKey(e: React.FormEvent) {
    e.preventDefault();
    setSavingAi(true);
    setAiError(null);
    setAiSuccess(null);
    try {
      const res = await fetch("/api/organizations/ai-key", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ai_provider: aiProvider,
          api_key: aiApiKey.trim() || undefined,
          ai_base_url: aiBaseUrl.trim(),
          ai_model: aiModel.trim(),
          ai_embedding_model: aiEmbedModel.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setAiError(json.error || "Gagal menyimpan API Key AI.");
      } else {
        setHasCustomApiKey(Boolean(json.hasCustomApiKey));
        setAiApiKey("");
        setAiSuccess(
          aiProvider === "platform"
            ? "Berhasil kembali ke AI API Key bawaan platform."
            : `API Key AI perusahaan (${aiProvider}) tersimpan terenkripsi dan langsung aktif!`
        );
      }
    } catch {
      setAiError("Terjadi kesalahan jaringan.");
    } finally {
      setSavingAi(false);
    }
  }

  const canEdit = role === "owner" || role === "admin";

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#26A5E4]">
          Konfigurasi Bisnis
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-white mt-1">
          Pengaturan Bisnis &amp; AI API Key
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Kelola profil perusahaan serta API Key AI milik perusahaan Anda
          sendiri (BYOK — Bring Your Own Key).
        </p>
      </div>

      {error && <StatusBanner variant="error" message={error} />}
      {success && <StatusBanner variant="success" message={success} />}
      {!canEdit && org && (
        <StatusBanner
          variant="info"
          message="Anda memiliki akses baca saja (Member). Hubungi Owner atau Admin untuk mengubah pengaturan."
        />
      )}

      {/* KARTU BYOK AI API KEY PER PERUSAHAAN */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-white">
              <KeyRound className="h-4 w-4 text-[#26A5E4]" />
              AI API Key Perusahaan (BYOK)
            </CardTitle>
            <CardDescription>
              Setiap perusahaan dapat memasukkan API Key OpenAI, Google Gemini,
              atau Groq miliknya sendiri. Disimpan terenkripsi AES-256-GCM.
            </CardDescription>
          </div>
          <Badge
            variant="outline"
            className={
              hasCustomApiKey
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300 shrink-0"
                : "border-white/10 bg-white/[0.04] text-slate-300 shrink-0"
            }
          >
            {hasCustomApiKey ? "Key Kustom Aktif" : "Default Platform"}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          {aiMigrationRequired && (
            <StatusBanner
              variant="warning"
              title="Migrasi SQL BYOK diperlukan"
              message="Jalankan supabase/migrations/20261205000001_org_byok_and_midtrans.sql di Supabase SQL Editor untuk mengaktifkan penyimpanan API Key per organisasi."
            />
          )}
          {!allowByok && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/[0.07] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Lock className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-white">
                    Custom AI API Key (BYOK) Terkunci di Paket {planName}
                  </p>
                  <p className="text-[11px] text-slate-300">
                    Paket {planName} menggunakan AI Engine bawaan platform. Upgrade ke Professional atau Enterprise untuk memakai API Key OpenAI, Gemini, atau Groq milik sendiri.
                  </p>
                </div>
              </div>
              <Link
                href="/subscription"
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25 transition shrink-0"
              >
                Upgrade
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          )}
          {aiError && <StatusBanner variant="error" message={aiError} />}
          {aiSuccess && <StatusBanner variant="success" message={aiSuccess} />}

          <form onSubmit={handleSaveAiKey} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="aiProvider">Provider AI</Label>
                <Select
                  id="aiProvider"
                  value={aiProvider}
                  onChange={(e) =>
                    handleProviderChange(e.target.value as ProviderOption)
                  }
                  disabled={!canEdit || !allowByok}
                >
                  <option value="platform">Default Platform (Bawaan Server)</option>
                  <option value="openai">OpenAI (API Key Sendiri)</option>
                  <option value="gemini">Google Gemini (Gratis / Berbayar)</option>
                  <option value="groq">Groq (Super Cepat)</option>
                  <option value="custom">Custom OpenAI-Compatible</option>
                </Select>
              </div>

              {aiProvider !== "platform" && (
                <div className="space-y-1.5">
                  <Label htmlFor="aiApiKey">
                    API Key{" "}
                    {hasCustomApiKey
                      ? "(Kosongkan jika tidak ingin mengganti)"
                      : "(Wajib)"}
                  </Label>
                  <Input
                    id="aiApiKey"
                    type="password"
                    placeholder={
                      aiProvider === "gemini"
                        ? "AIzaSy..."
                        : aiProvider === "groq"
                          ? "gsk_..."
                          : "sk-..."
                    }
                    value={aiApiKey}
                    onChange={(e) => setAiApiKey(e.target.value)}
                    disabled={!canEdit}
                    required={!hasCustomApiKey}
                  />
                </div>
              )}
            </div>

            {aiProvider !== "platform" && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="aiModel">Model Chat</Label>
                  <Input
                    id="aiModel"
                    placeholder="gemini-2.5-flash"
                    value={aiModel}
                    onChange={(e) => setAiModel(e.target.value)}
                    disabled={!canEdit}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="aiEmbed">Model Embedding</Label>
                  <Input
                    id="aiEmbed"
                    placeholder="gemini-embedding-001"
                    value={aiEmbedModel}
                    onChange={(e) => setAiEmbedModel(e.target.value)}
                    disabled={!canEdit}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="aiBaseUrl">Base URL (Opsional)</Label>
                  <Input
                    id="aiBaseUrl"
                    placeholder="Kosongkan untuk OpenAI resmi"
                    value={aiBaseUrl}
                    onChange={(e) => setAiBaseUrl(e.target.value)}
                    disabled={!canEdit}
                  />
                </div>
              </div>
            )}

            <div className="rounded-xl border border-white/[0.07] bg-[#07080f] p-3 flex items-center gap-2.5 text-xs text-slate-400">
              <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>
                API Key dienkripsi di server dengan AES-256-GCM dan tidak pernah
                dikirim kembali ke browser.
              </span>
            </div>

            {canEdit && (
              <Button
                type="submit"
                disabled={savingAi || (!allowByok && aiProvider !== "platform")}
                className="btn-brand-gradient text-white border-0"
              >
                {savingAi ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Save className="mr-2 h-4 w-4" />
                )}
                Simpan Konfigurasi AI
              </Button>
            )}
          </form>
        </CardContent>
      </Card>

      {/* PROFIL ORGANISASI */}
      <Card>
        <CardHeader>
          <CardTitle className="text-white">Profil Organisasi</CardTitle>
          <CardDescription>
            Slug: <code className="text-slate-300">{org?.slug || "—"}</code>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="name">Nama Bisnis</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={!canEdit}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="category">Kategori Bisnis</Label>
                <Select
                  id="category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  disabled={!canEdit}
                >
                  {BUSINESS_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="description">Deskripsi Bisnis</Label>
              <Textarea
                id="description"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={!canEdit}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="email">Email Bisnis</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={!canEdit}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="phone">Telepon / Kontak</Label>
                <Input
                  id="phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  disabled={!canEdit}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="website">Website URL</Label>
                <Input
                  id="website"
                  placeholder="https://perusahaan.com"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  disabled={!canEdit}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="language">Bahasa Utama</Label>
                <Select
                  id="language"
                  value={defaultLanguage}
                  onChange={(e) =>
                    setDefaultLanguage(e.target.value as "id" | "en" | "auto")
                  }
                  disabled={!canEdit}
                >
                  <option value="auto">Otomatis (Indonesia &amp; Inggris)</option>
                  <option value="id">Bahasa Indonesia</option>
                  <option value="en">English</option>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="address">Alamat</Label>
              <Input
                id="address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                disabled={!canEdit}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="hoursWeekday">Jam Operasional (Sen–Jum)</Label>
                <Input
                  id="hoursWeekday"
                  value={hoursWeekday}
                  onChange={(e) => setHoursWeekday(e.target.value)}
                  disabled={!canEdit}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hoursWeekend">Jam Operasional (Sab–Min)</Label>
                <Input
                  id="hoursWeekend"
                  value={hoursWeekend}
                  onChange={(e) => setHoursWeekend(e.target.value)}
                  disabled={!canEdit}
                />
              </div>
            </div>

            {canEdit && (
              <div className="pt-2">
                <Button type="submit" disabled={saving}>
                  {saving ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="mr-2 h-4 w-4" />
                  )}
                  Simpan Profil Bisnis
                </Button>
              </div>
            )}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
