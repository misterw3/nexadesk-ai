"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Copy, Globe, Loader2, Lock, MessageSquare, Save } from "lucide-react";
import type { WidgetConfiguration } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatusBanner } from "@/components/ui/status-banner";
import { Skeleton } from "@/components/ui/skeleton";

interface BotSummary {
  id: string;
  name: string;
  public_id: string;
  is_active: boolean;
}

export default function WidgetPage() {
  const [chatbots, setChatbots] = useState<BotSummary[]>([]);
  const [configs, setConfigs] = useState<WidgetConfiguration[]>([]);
  const [selectedBotId, setSelectedBotId] = useState("");
  const [role, setRole] = useState("member");
  const [allowCustomization, setAllowCustomization] = useState(true);
  const [planName, setPlanName] = useState("Starter");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [enabled, setEnabled] = useState(true);
  const [title, setTitle] = useState("AI Assistant");
  const [subtitle, setSubtitle] = useState("Usually replies instantly");
  const [welcomeMessage, setWelcomeMessage] = useState("Hi! How can we help you today?");
  const [primaryColor, setPrimaryColor] = useState("#7c3aed");
  const [position, setPosition] = useState<"bottom-right" | "bottom-left">("bottom-right");
  const [logoUrl, setLogoUrl] = useState("");
  const [placeholderText, setPlaceholderText] = useState("Type your message...");
  const [allowedDomainsText, setAllowedDomainsText] = useState("");

  function hydrate(botId: string, allConfigs: WidgetConfiguration[], allBots: BotSummary[]) {
    const cfg = allConfigs.find((c) => c.chatbot_id === botId);
    const bot = allBots.find((b) => b.id === botId);
    setEnabled(cfg?.enabled ?? true);
    setTitle(cfg?.title || bot?.name || "AI Assistant");
    setSubtitle(cfg?.subtitle || "Usually replies instantly");
    setWelcomeMessage(cfg?.welcome_message || "Hi! How can we help you today?");
    setPrimaryColor(cfg?.primary_color || "#7c3aed");
    setPosition(cfg?.position || "bottom-right");
    setLogoUrl(cfg?.logo_url || "");
    setPlaceholderText(cfg?.placeholder_text || "Type your message...");
    setAllowedDomainsText((cfg?.allowed_domains || []).join("\n"));
  }

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/widget/settings");
        const json = await res.json();
        if (!res.ok) {
          setError(json.error || "Unable to load widget settings");
        } else {
          const bots: BotSummary[] = json.chatbots || [];
          const cfgs: WidgetConfiguration[] = json.configurations || [];
          setChatbots(bots);
          setConfigs(cfgs);
          setRole(json.role || "member");
          setAllowCustomization(json.allowWidgetCustomization !== false);
          setPlanName(json.planName || "Starter");
          if (bots.length > 0) {
            setSelectedBotId(bots[0].id);
            hydrate(bots[0].id, cfgs, bots);
          }
        }
      } catch {
        setError("Network error loading widget configuration.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedBotId) return;
    setSaving(true);
    setError(null);
    setSuccess(null);

    const allowedDomains = allowedDomainsText
      .split(/\r?\n/)
      .map((d) => d.trim())
      .filter(Boolean);

    try {
      const res = await fetch("/api/widget/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chatbot_id: selectedBotId,
          enabled,
          title,
          subtitle,
          welcome_message: welcomeMessage,
          primary_color: primaryColor,
          position,
          logo_url: logoUrl,
          allowed_domains: allowedDomains,
          placeholder_text: placeholderText,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save widget configuration");
      } else {
        setSuccess("Website widget configuration saved.");
        setConfigs((prev) => {
          const filtered = prev.filter((c) => c.chatbot_id !== selectedBotId);
          return [...filtered, json.configuration];
        });
      }
    } catch {
      setError("Network error.");
    } finally {
      setSaving(false);
    }
  }

  const activeBot = chatbots.find((b) => b.id === selectedBotId);
  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://YOUR_DOMAIN.com";
  const embedCode = `<script\n  src="${origin}/widget.js"\n  data-chatbot-id="${activeBot?.public_id || "PUBLIC_CHATBOT_ID"}">\n</script>`;

  function handleCopy() {
    navigator.clipboard.writeText(embedCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  const canEdit = role === "owner" || role === "admin";

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-52" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Website Chat Widget
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Customize appearance, restrict allowed domains, and embed on any
            website with a single script tag.
          </p>
        </div>
        {chatbots.length > 1 && (
          <Select
            value={selectedBotId}
            onChange={(e) => {
              setSelectedBotId(e.target.value);
              hydrate(e.target.value, configs, chatbots);
            }}
            className="w-52"
          >
            {chatbots.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
        )}
      </div>

      {error && <StatusBanner variant="error" message={error} />}
      {success && <StatusBanner variant="success" message={success} />}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <Card className="lg:col-span-3 border-zinc-800 bg-zinc-900/60">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Appearance &amp; Security</CardTitle>
              <CardDescription>
                Uses public chatbot ID only — never exposes secret API keys.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Label htmlFor="widgetEnabled" className="text-xs text-zinc-400">
                Enabled
              </Label>
              <Switch
                id="widgetEnabled"
                checked={enabled}
                onCheckedChange={setEnabled}
                disabled={!canEdit}
              />
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="wTitle">Widget Title</Label>
                  <Input
                    id="wTitle"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    disabled={!canEdit}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="wSub">Subtitle</Label>
                  <Input
                    id="wSub"
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    disabled={!canEdit}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="wWelcome">Welcome Message</Label>
                <Input
                  id="wWelcome"
                  value={welcomeMessage}
                  onChange={(e) => setWelcomeMessage(e.target.value)}
                  disabled={!canEdit}
                  required
                />
              </div>

              {!allowCustomization && (
                <div className="rounded-xl border border-amber-500/35 bg-amber-500/[0.07] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <Lock className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-white">
                        Kustomisasi Branding Terkunci di Paket {planName}
                      </p>
                      <p className="text-[11px] text-slate-300">
                        Warna aksen, posisi, logo kustom, dan whitelist domain hanya tersedia di paket Professional &amp; Enterprise.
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

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="wColor">Accent Color</Label>
                  <div className="flex items-center gap-2">
                    <input
                      id="wColor"
                      type="color"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      disabled={!canEdit || !allowCustomization}
                      className="h-9 w-11 rounded border border-zinc-700 bg-zinc-900 cursor-pointer disabled:opacity-50"
                    />
                    <Input
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      disabled={!canEdit || !allowCustomization}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="wPos">Position</Label>
                  <Select
                    id="wPos"
                    value={position}
                    onChange={(e) =>
                      setPosition(e.target.value as "bottom-right" | "bottom-left")
                    }
                    disabled={!canEdit || !allowCustomization}
                  >
                    <option value="bottom-right">Bottom Right</option>
                    <option value="bottom-left">Bottom Left</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="wPlaceholder">Input Placeholder</Label>
                  <Input
                    id="wPlaceholder"
                    value={placeholderText}
                    onChange={(e) => setPlaceholderText(e.target.value)}
                    disabled={!canEdit}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="wLogo">Logo URL (Optional)</Label>
                <Input
                  id="wLogo"
                  placeholder="https://yourdomain.com/logo.png"
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  disabled={!canEdit || !allowCustomization}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="wDomains">
                  Allowed Website Domains (one per line)
                </Label>
                <Textarea
                  id="wDomains"
                  rows={3}
                  disabled={!canEdit || !allowCustomization}
                  placeholder={"example.com\n*.example.com\nlocalhost"}
                  value={allowedDomainsText}
                  onChange={(e) => setAllowedDomainsText(e.target.value)}
                />
                <p className="text-xs text-zinc-500">
                  Leave empty to allow any domain during testing. In production,
                  add your exact domain(s) to prevent unauthorized embedding.
                </p>
              </div>

              {canEdit && (
                <Button type="submit" disabled={saving}>
                  {saving ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="mr-2 h-4 w-4" />
                  )}
                  Save Widget Settings
                </Button>
              )}
            </form>
          </CardContent>
        </Card>

        {/* Embed Code + Live Preview */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="border-zinc-800 bg-zinc-900/60">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Globe className="h-4 w-4 text-violet-400" />
                Install Embed Code
              </CardTitle>
              <CardDescription>
                Paste before the closing &lt;/body&gt; tag on your website.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <pre className="rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-xs text-violet-300 overflow-x-auto">
                <code>{embedCode}</code>
              </pre>
              <Button variant="outline" size="sm" onClick={handleCopy}>
                {copied ? (
                  <>
                    <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-400" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="mr-1.5 h-3.5 w-3.5" />
                    Copy Embed Code
                  </>
                )}
              </Button>
            </CardContent>
          </Card>

          <Card className="border-zinc-800 bg-zinc-900/60">
            <CardHeader>
              <CardTitle className="text-base">Live Preview</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="rounded-xl border border-zinc-800 bg-zinc-950 overflow-hidden shadow-lg">
                <div
                  className="px-4 py-3 text-white flex items-center gap-2.5"
                  style={{ backgroundColor: primaryColor }}
                >
                  {logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={logoUrl}
                      alt=""
                      className="h-8 w-8 rounded-full object-cover bg-white/20"
                    />
                  ) : (
                    <div className="h-8 w-8 rounded-full bg-white/20 flex items-center justify-center">
                      <MessageSquare className="h-4 w-4" />
                    </div>
                  )}
                  <div>
                    <div className="text-sm font-semibold leading-tight">
                      {title}
                    </div>
                    <div className="text-[11px] opacity-85">{subtitle}</div>
                  </div>
                </div>
                <div className="p-4 space-y-2.5 min-h-[150px]">
                  <div className="inline-block max-w-[85%] rounded-xl rounded-bl-xs bg-zinc-800 px-3 py-2 text-xs text-zinc-100">
                    {welcomeMessage}
                  </div>
                  <div className="flex justify-end">
                    <div
                      className="inline-block max-w-[85%] rounded-xl rounded-br-xs px-3 py-2 text-xs text-white"
                      style={{ backgroundColor: primaryColor }}
                    >
                      Hello! Can you tell me about your services?
                    </div>
                  </div>
                </div>
                <div className="border-t border-zinc-800 p-2.5 flex gap-2">
                  <div className="flex-1 rounded-lg bg-zinc-900 border border-zinc-800 px-3 py-1.5 text-xs text-zinc-500">
                    {placeholderText}
                  </div>
                  <div
                    className="rounded-lg px-3 py-1.5 text-xs font-medium text-white"
                    style={{ backgroundColor: primaryColor }}
                  >
                    Send
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
