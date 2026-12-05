"use client";

import { useEffect, useState } from "react";
import {
  Bot,
  Loader2,
  Plus,
  Save,
  Send,
  Sparkles,
} from "lucide-react";
import type { Chatbot, ChatbotSettings } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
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

interface ChatbotWithSettings extends Omit<Chatbot, "chatbot_settings"> {
  chatbot_settings?: ChatbotSettings | ChatbotSettings[] | null;
}

function unwrapSettings(bot: ChatbotWithSettings): ChatbotSettings | null {
  if (!bot.chatbot_settings) return null;
  return Array.isArray(bot.chatbot_settings)
    ? bot.chatbot_settings[0] ?? null
    : bot.chatbot_settings;
}

export default function ChatbotsPage() {
  const [chatbots, setChatbots] = useState<ChatbotWithSettings[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [role, setRole] = useState<string>("member");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Settings form state
  const [name, setName] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [systemPrompt, setSystemPrompt] = useState("");
  const [tone, setTone] = useState<"professional" | "friendly" | "formal" | "concise">("professional");
  const [welcomeMessage, setWelcomeMessage] = useState("");
  const [fallbackMessage, setFallbackMessage] = useState("");
  const [model, setModel] = useState("gpt-4o-mini");
  const [temperature, setTemperature] = useState(0.3);
  const [maxTokens, setMaxTokens] = useState(800);
  const [enableRag, setEnableRag] = useState(true);
  const [enableLeadCapture, setEnableLeadCapture] = useState(true);
  const [enableHumanHandoff, setEnableHumanHandoff] = useState(true);

  // Test Playground state
  const [testInput, setTestInput] = useState("");
  const [testing, setTesting] = useState(false);
  const [messages, setMessages] = useState<
    Array<{
      role: "user" | "assistant";
      content: string;
      meta?: string;
    }>
  >([]);

  function hydrateForm(bot: ChatbotWithSettings) {
    const s = unwrapSettings(bot);
    setName(bot.name);
    setIsActive(bot.is_active);
    setSystemPrompt(s?.system_prompt || "");
    setTone(s?.tone || "professional");
    setWelcomeMessage(s?.welcome_message || "");
    setFallbackMessage(s?.fallback_message || "");
    setModel(s?.model || "gpt-4o-mini");
    setTemperature(Number(s?.temperature ?? 0.3));
    setMaxTokens(Number(s?.max_tokens ?? 800));
    setEnableRag(s?.enable_rag ?? true);
    setEnableLeadCapture(s?.enable_lead_capture ?? true);
    setEnableHumanHandoff(s?.enable_human_handoff ?? true);
  }

  async function loadChatbots() {
    try {
      const res = await fetch("/api/chatbots");
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to load chatbots.");
      } else {
        const list: ChatbotWithSettings[] = json.chatbots || [];
        setChatbots(list);
        setRole(json.role || "member");
        if (list.length > 0) {
          const target = list.find((c) => c.id === selectedId) ?? list[0];
          setSelectedId(target.id);
          hydrateForm(target);
        }
      }
    } catch {
      setError("Network error while loading chatbots.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    fetch("/api/chatbots")
      .then((r) => r.json().then((json) => ({ ok: r.ok, json })))
      .then(({ ok, json }) => {
        if (!active) return;
        if (!ok) {
          setError(json.error || "Failed to load chatbots.");
        } else {
          const list: ChatbotWithSettings[] = json.chatbots || [];
          setChatbots(list);
          setRole(json.role || "member");
          if (list.length > 0) {
            setSelectedId(list[0].id);
            hydrateForm(list[0]);
          }
        }
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError("Network error while loading chatbots.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId) return;
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`/api/chatbots/${selectedId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          is_active: isActive,
          system_prompt: systemPrompt,
          tone,
          welcome_message: welcomeMessage,
          fallback_message: fallbackMessage,
          supported_languages: ["id", "en"],
          model,
          temperature: Number(temperature),
          max_tokens: Number(maxTokens),
          enable_rag: enableRag,
          enable_lead_capture: enableLeadCapture,
          enable_human_handoff: enableHumanHandoff,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save chatbot settings.");
      } else {
        setSuccess("Chatbot configuration updated.");
        await loadChatbots();
      }
    } catch {
      setError("Failed to save settings.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateNew() {
    setCreating(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/chatbots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: `Assistant ${chatbots.length + 1}`,
          primary_channel: "both",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Unable to create chatbot.");
      } else {
        setSuccess("New AI assistant created.");
        setSelectedId(json.chatbot.id);
        await loadChatbots();
      }
    } catch {
      setError("Network error.");
    } finally {
      setCreating(false);
    }
  }

  async function handleSendTest(e: React.FormEvent) {
    e.preventDefault();
    if (!testInput.trim() || !selectedId || testing) return;
    const userMsg = testInput.trim();
    setTestInput("");
    const nextHistory = [...messages, { role: "user" as const, content: userMsg }];
    setMessages(nextHistory);
    setTesting(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chatbotId: selectedId,
          message: userMsg,
          history: messages.map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setMessages([
          ...nextHistory,
          { role: "assistant", content: `Error: ${json.error || "Request failed"}` },
        ]);
      } else {
        const meta = `${json.responseTimeMs ?? 0}ms · ${json.tokensUsed ?? 0} tokens · ${json.ragChunksUsed ?? 0} RAG chunks`;
        setMessages([
          ...nextHistory,
          { role: "assistant", content: json.reply, meta },
        ]);
      }
    } catch {
      setMessages([
        ...nextHistory,
        { role: "assistant", content: "Network error reaching AI engine." },
      ]);
    } finally {
      setTesting(false);
    }
  }

  const canEdit = role === "owner" || role === "admin";
  const activeBot = chatbots.find((c) => c.id === selectedId);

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
          <h1 className="text-2xl font-semibold tracking-tight">AI Chatbot</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Configure instructions, RAG retrieval, lead capture, and test live
            responses.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {chatbots.length > 1 && (
            <Select
              value={selectedId}
              onChange={(e) => {
                setSelectedId(e.target.value);
                const found = chatbots.find((c) => c.id === e.target.value);
                if (found) hydrateForm(found);
                setMessages([]);
              }}
              className="w-48"
            >
              {chatbots.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
          )}
          {canEdit && (
            <Button variant="outline" onClick={handleCreateNew} disabled={creating}>
              {creating ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Plus className="mr-1.5 h-4 w-4" />
              )}
              New Chatbot
            </Button>
          )}
        </div>
      </div>

      {error && <StatusBanner variant="error" message={error} />}
      {success && <StatusBanner variant="success" message={success} />}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Config Form */}
        <Card className="lg:col-span-3 border-zinc-800 bg-zinc-900/60">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Assistant Configuration</CardTitle>
              <CardDescription>
                Public ID:{" "}
                <code className="text-violet-300">
                  {activeBot?.public_id || "—"}
                </code>
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Label htmlFor="botActive" className="text-xs text-zinc-400">
                Active
              </Label>
              <Switch
                id="botActive"
                checked={isActive}
                onCheckedChange={setIsActive}
                disabled={!canEdit}
              />
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="botName">Assistant Name</Label>
                  <Input
                    id="botName"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={!canEdit}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tone">Tone</Label>
                  <Select
                    id="tone"
                    value={tone}
                    onChange={(e) =>
                      setTone(
                        e.target.value as
                          | "professional"
                          | "friendly"
                          | "formal"
                          | "concise"
                      )
                    }
                    disabled={!canEdit}
                  >
                    <option value="professional">Professional</option>
                    <option value="friendly">Friendly</option>
                    <option value="formal">Formal</option>
                    <option value="concise">Concise</option>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="systemPrompt">Custom System Instructions</Label>
                <Textarea
                  id="systemPrompt"
                  rows={5}
                  value={systemPrompt}
                  onChange={(e) => setSystemPrompt(e.target.value)}
                  disabled={!canEdit}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="welcome">Welcome Message</Label>
                  <Input
                    id="welcome"
                    value={welcomeMessage}
                    onChange={(e) => setWelcomeMessage(e.target.value)}
                    disabled={!canEdit}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="fallback">Fallback Message</Label>
                  <Input
                    id="fallback"
                    value={fallbackMessage}
                    onChange={(e) => setFallbackMessage(e.target.value)}
                    disabled={!canEdit}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="model">Model AI</Label>
                  <Select
                    id="model"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    disabled={!canEdit}
                  >
                    <optgroup label="Google Gemini">
                      <option value="gemini-3.5-flash-lite">
                        gemini-3.5-flash-lite (Gratis &amp; Cepat)
                      </option>
                      <option value="gemini-2.5-pro">
                        gemini-2.5-pro (Reasoning Tinggi)
                      </option>
                    </optgroup>
                    <optgroup label="OpenAI">
                      <option value="gpt-4o-mini">
                        gpt-4o-mini (Cepat &amp; Hemat)
                      </option>
                      <option value="gpt-4o">gpt-4o (Reasoning Tinggi)</option>
                      <option value="gpt-4.1-mini">gpt-4.1-mini</option>
                    </optgroup>
                    <optgroup label="Groq">
                      <option value="llama-3.3-70b-versatile">
                        llama-3.3-70b-versatile (Super Cepat)
                      </option>
                      <option value="llama-3.1-8b-instant">
                        llama-3.1-8b-instant (Ultra Cepat)
                      </option>
                    </optgroup>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="temp">Temperature ({temperature})</Label>
                  <Input
                    id="temp"
                    type="number"
                    step="0.1"
                    min="0"
                    max="1"
                    value={temperature}
                    onChange={(e) => setTemperature(Number(e.target.value))}
                    disabled={!canEdit}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="maxTokens">Max Tokens</Label>
                  <Input
                    id="maxTokens"
                    type="number"
                    min="100"
                    max="4096"
                    value={maxTokens}
                    onChange={(e) => setMaxTokens(Number(e.target.value))}
                    disabled={!canEdit}
                  />
                </div>
              </div>

              <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3.5 space-y-3">
                {[
                  {
                    id: "rag",
                    label: "Knowledge Base RAG Retrieval",
                    desc: "Ground answers in uploaded business documents",
                    checked: enableRag,
                    onChange: setEnableRag,
                  },
                  {
                    id: "leads",
                    label: "Automatic Lead Capture",
                    desc: "Allow AI to record interested prospects to CRM",
                    checked: enableLeadCapture,
                    onChange: setEnableLeadCapture,
                  },
                  {
                    id: "handoff",
                    label: "Human Handoff Tool",
                    desc: "Escalate to human agents and pause AI when requested",
                    checked: enableHumanHandoff,
                    onChange: setEnableHumanHandoff,
                  },
                ].map((toggle) => (
                  <div
                    key={toggle.id}
                    className="flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-zinc-200">
                        {toggle.label}
                      </p>
                      <p className="text-xs text-zinc-500">{toggle.desc}</p>
                    </div>
                    <Switch
                      checked={toggle.checked}
                      onCheckedChange={toggle.onChange}
                      disabled={!canEdit}
                    />
                  </div>
                ))}
              </div>

              {canEdit && (
                <Button type="submit" disabled={saving}>
                  {saving ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="mr-2 h-4 w-4" />
                  )}
                  Save Configuration
                </Button>
              )}
            </form>
          </CardContent>
        </Card>

        {/* Test Playground */}
        <Card className="lg:col-span-2 border-zinc-800 bg-zinc-900/60 flex flex-col h-[640px]">
          <CardHeader className="border-b border-zinc-800/80 pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-violet-400" />
              Live Test Playground
            </CardTitle>
            <CardDescription>
              Test Indonesian &amp; English queries against your RAG knowledge.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-zinc-500 space-y-2 px-4">
                <Bot className="h-8 w-8 text-zinc-600" />
                <p className="text-sm text-zinc-400">
                  Send a test message to verify your assistant&apos;s tone and
                  knowledge retrieval.
                </p>
              </div>
            ) : (
              messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex flex-col ${
                    m.role === "user" ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-sm whitespace-pre-wrap ${
                      m.role === "user"
                        ? "bg-violet-600 text-white"
                        : "bg-zinc-800 text-zinc-100"
                    }`}
                  >
                    {m.content}
                  </div>
                  {m.meta && (
                    <Badge
                      variant="outline"
                      className="mt-1 text-[10px] text-zinc-400 border-zinc-800"
                    >
                      {m.meta}
                    </Badge>
                  )}
                </div>
              ))
            )}
            {testing && (
              <div className="flex items-center gap-2 text-xs text-zinc-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Thinking...
              </div>
            )}
          </CardContent>
          <form
            onSubmit={handleSendTest}
            className="p-3 border-t border-zinc-800 flex gap-2"
          >
            <Input
              placeholder="Ask about pricing, products, or hours..."
              value={testInput}
              onChange={(e) => setTestInput(e.target.value)}
              disabled={testing || !selectedId}
            />
            <Button
              type="submit"
              size="icon"
              disabled={testing || !testInput.trim() || !selectedId}
            >
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
