"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Building2,
  Check,
  FileText,
  Globe,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
} from "lucide-react";
import { BUSINESS_CATEGORIES, type BusinessCategory } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatusBanner } from "@/components/ui/status-banner";

const STEPS = [
  { id: 1, title: "Business Name", icon: Building2 },
  { id: 2, title: "Category", icon: Sparkles },
  { id: 3, title: "Description", icon: FileText },
  { id: 4, title: "AI Assistant", icon: Bot },
  { id: 5, title: "Knowledge", icon: FileText },
  { id: 6, title: "Channel", icon: MessageSquare },
  { id: 7, title: "Launch", icon: Check },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [businessName, setBusinessName] = useState("");
  const [category, setCategory] = useState<BusinessCategory>("ecommerce");
  const [description, setDescription] = useState("");
  const [assistantName, setAssistantName] = useState("Nexa Assistant");
  const [initialKnowledgeTitle, setInitialKnowledgeTitle] = useState(
    "Company FAQ & Products"
  );
  const [initialKnowledgeText, setInitialKnowledgeText] = useState("");
  const [primaryChannel, setPrimaryChannel] = useState<
    "website" | "telegram" | "both"
  >("both");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function canProceed(): boolean {
    if (step === 1) return businessName.trim().length >= 2;
    if (step === 3) return description.trim().length >= 10;
    if (step === 4) return assistantName.trim().length >= 2;
    return true;
  }

  async function handleFinish() {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/organizations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName: businessName.trim(),
          category,
          description: description.trim(),
          assistantName: assistantName.trim(),
          primaryChannel,
          initialKnowledgeTitle: initialKnowledgeTitle.trim() || undefined,
          initialKnowledgeText: initialKnowledgeText.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to complete onboarding.");
        setSubmitting(false);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error.");
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-2xl space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-300">
            Step {step} of {STEPS.length}
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-100">
            Set up your AI Business Workspace
          </h1>
          <p className="text-sm text-zinc-400">
            Configure your isolated organization, AI assistant, knowledge base,
            and customer channels.
          </p>
        </div>

        {/* Progress indicator */}
        <div className="grid grid-cols-7 gap-1.5">
          {STEPS.map((s) => (
            <div
              key={s.id}
              className={`h-1.5 rounded-full transition-colors ${
                s.id <= step ? "bg-violet-500" : "bg-zinc-800"
              }`}
            />
          ))}
        </div>

        <Card className="border-zinc-800 bg-zinc-900/90">
          <CardHeader>
            <CardTitle>{STEPS[step - 1].title}</CardTitle>
            <CardDescription>
              {step === 1 && "What is the name of your business or brand?"}
              {step === 2 && "Select the industry that best matches your business."}
              {step === 3 &&
                "Briefly describe your products, services, and target customers."}
              {step === 4 &&
                "Give your AI assistant a name customers will recognize."}
              {step === 5 &&
                "Optionally paste initial FAQs, product info, or policies. You can also upload PDF/DOCX/TXT/CSV/MD files in Knowledge Base."}
              {step === 6 &&
                "Choose where your customers will talk to your AI assistant."}
              {step === 7 && "Review your setup and launch your workspace."}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {error && <StatusBanner variant="error" message={error} />}

            {step === 1 && (
              <div className="space-y-2">
                <Label htmlFor="businessName">Business Name</Label>
                <Input
                  id="businessName"
                  placeholder="e.g., Nusantara Property Group"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  autoFocus
                />
              </div>
            )}

            {step === 2 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-80 overflow-y-auto pr-1">
                {BUSINESS_CATEGORIES.map((cat) => (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => setCategory(cat.value)}
                    className={`text-left rounded-lg border p-3 transition ${
                      category === cat.value
                        ? "border-violet-500 bg-violet-500/10 text-zinc-100"
                        : "border-zinc-800 bg-zinc-950/50 text-zinc-300 hover:border-zinc-700"
                    }`}
                  >
                    <div className="text-sm font-medium">{cat.label}</div>
                    <div className="text-xs text-zinc-400 mt-0.5">
                      {cat.description}
                    </div>
                  </button>
                ))}
              </div>
            )}

            {step === 3 && (
              <div className="space-y-2">
                <Label htmlFor="description">Business Description</Label>
                <Textarea
                  id="description"
                  rows={5}
                  placeholder="Describe what your business offers, key service areas, and how the AI should assist visitors..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
                <p className="text-xs text-zinc-500">
                  Minimum 10 characters ({description.trim().length} entered)
                </p>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-2">
                <Label htmlFor="assistantName">AI Assistant Name</Label>
                <Input
                  id="assistantName"
                  placeholder="e.g., Maya AI, Sales Assistant"
                  value={assistantName}
                  onChange={(e) => setAssistantName(e.target.value)}
                />
              </div>
            )}

            {step === 5 && (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="kbTitle">Document Title (Optional)</Label>
                  <Input
                    id="kbTitle"
                    value={initialKnowledgeTitle}
                    onChange={(e) => setInitialKnowledgeTitle(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="kbText">
                    Initial Business Knowledge / FAQ (Optional)
                  </Label>
                  <Textarea
                    id="kbText"
                    rows={6}
                    placeholder="Paste pricing rules, opening hours, delivery policies, or product details. Leave blank to upload PDF/DOCX/TXT/CSV/MD files later."
                    value={initialKnowledgeText}
                    onChange={(e) => setInitialKnowledgeText(e.target.value)}
                  />
                </div>
              </div>
            )}

            {step === 6 && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  {
                    value: "website" as const,
                    label: "Website Widget",
                    desc: "Embeddable chat widget on your site",
                    icon: Globe,
                  },
                  {
                    value: "telegram" as const,
                    label: "Telegram Bot",
                    desc: "Official Telegram Bot API webhook",
                    icon: Send,
                  },
                  {
                    value: "both" as const,
                    label: "Both Channels",
                    desc: "Website + Telegram unified inbox",
                    icon: MessageSquare,
                  },
                ].map((opt) => {
                  const Icon = opt.icon;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setPrimaryChannel(opt.value)}
                      className={`text-left rounded-lg border p-4 transition space-y-2 ${
                        primaryChannel === opt.value
                          ? "border-violet-500 bg-violet-500/10"
                          : "border-zinc-800 bg-zinc-950/50 hover:border-zinc-700"
                      }`}
                    >
                      <Icon className="h-5 w-5 text-violet-400" />
                      <div className="text-sm font-medium text-zinc-100">
                        {opt.label}
                      </div>
                      <div className="text-xs text-zinc-400">{opt.desc}</div>
                    </button>
                  );
                })}
              </div>
            )}

            {step === 7 && (
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-4 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-zinc-400">Business Name</span>
                  <span className="font-medium text-zinc-100">
                    {businessName}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Category</span>
                  <span className="font-medium text-zinc-100">
                    {
                      BUSINESS_CATEGORIES.find((c) => c.value === category)
                        ?.label
                    }
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">AI Assistant</span>
                  <span className="font-medium text-zinc-100">
                    {assistantName}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Channels</span>
                  <span className="font-medium text-zinc-100 capitalize">
                    {primaryChannel}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Initial Knowledge</span>
                  <span className="font-medium text-zinc-100">
                    {initialKnowledgeText.trim().length > 20
                      ? initialKnowledgeTitle
                      : "Upload in dashboard"}
                  </span>
                </div>
              </div>
            )}
          </CardContent>

          <CardFooter className="flex justify-between border-t border-zinc-800 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              disabled={step === 1 || submitting}
            >
              <ArrowLeft className="mr-1.5 h-4 w-4" />
              Back
            </Button>

            {step < 7 ? (
              <Button
                type="button"
                onClick={() => setStep((s) => Math.min(7, s + 1))}
                disabled={!canProceed()}
              >
                Continue
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            ) : (
              <Button
                type="button"
                onClick={handleFinish}
                disabled={submitting}
              >
                {submitting && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Enter Dashboard
              </Button>
            )}
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
