import Link from "next/link";
import { CheckCircle2, ShieldCheck, Sparkles } from "lucide-react";
import {
  BrandMark,
  OpenAIOfficialLogo,
  TelegramOfficialLogo,
  WhatsAppOfficialLogo,
} from "@/components/brand/official-logos";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#05060c] text-slate-100 grid grid-cols-1 lg:grid-cols-12 relative overflow-hidden">
      {/* Subtle Animated Background Grid, Starfield & Right Aurora */}
      <div className="pointer-events-none fixed inset-0 bg-enterprise-grid opacity-55 animate-grid-float" />
      <div className="pointer-events-none fixed inset-0 bg-starfield opacity-65 animate-star-twinkle" />
      <div className="pointer-events-none fixed top-[-12%] right-[-8%] h-[540px] w-[540px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(99,102,241,0.22)_0%,rgba(38,165,228,0.12)_48%,transparent_75%)] blur-3xl animate-aurora-alt" />
      <div className="pointer-events-none fixed bottom-[-16%] right-[12%] h-[460px] w-[460px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(168,85,247,0.18)_0%,rgba(236,72,153,0.08)_50%,transparent_75%)] blur-3xl animate-aurora-slow" />

      {/* LEFT PANEL: Enterprise Brand Showcase (Desktop) */}
      <aside className="hidden lg:flex lg:col-span-6 relative flex-col justify-between p-12 xl:p-16 border-r border-white/[0.07] bg-[#070811]/85 overflow-hidden">
        {/* Animated Atmospheric Aurora Glows & Sweeping Light Beam */}
        <div className="pointer-events-none absolute -top-24 -left-24 h-[540px] w-[480px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(124,58,237,0.34)_0%,transparent_70%)] blur-3xl animate-aurora-slow" />
        <div className="pointer-events-none absolute -bottom-24 -right-24 h-[540px] w-[480px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(38,165,228,0.26)_0%,rgba(168,85,247,0.16)_50%,transparent_75%)] blur-3xl animate-aurora-alt" />
        <div className="pointer-events-none absolute top-1/3 left-0 h-[180px] w-[55%] bg-gradient-to-r from-transparent via-[#38bdf8]/20 to-transparent blur-2xl animate-beam-sweep" />

        {/* Top Logo */}
        <div className="relative z-10">
          <Link
            href="/"
            className="inline-flex items-center gap-3 text-white hover:opacity-90 transition"
          >
            <BrandMark className="h-10 w-10" />
            <div>
              <span className="text-xl font-bold tracking-tight block leading-none">
                NexaDesk{" "}
                <span className="bg-gradient-to-r from-[#a855f7] to-[#38bdf8] bg-clip-text text-transparent">
                  AI
                </span>
              </span>
              <span className="text-[10px] uppercase tracking-[0.22em] text-slate-500">
                AI Business Assistant
              </span>
            </div>
          </Link>
        </div>

        {/* Center Hero Value Prop */}
        <div className="relative z-10 space-y-8 max-w-lg">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.12] bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-slate-200">
            <Sparkles className="h-3.5 w-3.5 text-[#a855f7]" />
            <span>Multi-Tenant Enterprise AI SaaS</span>
          </div>

          <div className="space-y-4">
            <h2 className="text-4xl font-bold tracking-tight text-white leading-[1.12]">
              Otomatiskan layanan pelanggan Anda 24/7.
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              Satu pusat kendali AI terisolasi untuk melayani pelanggan di
              Website, Telegram, dan WhatsApp Cloud — akurat berdasarkan dokumen
              bisnis Anda.
            </p>
          </div>

          {/* Official Technology Strip */}
          <div className="glass-panel rounded-2xl p-5 space-y-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
              Terintegrasi Resmi Dengan
            </p>
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-white/[0.08] bg-[#07080f] p-3 flex items-center gap-2.5">
                <TelegramOfficialLogo className="h-6 w-6 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">
                    Telegram
                  </p>
                  <p className="text-[10px] text-slate-500 truncate">Bot API</p>
                </div>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#07080f] p-3 flex items-center gap-2.5">
                <WhatsAppOfficialLogo className="h-6 w-6 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">
                    WhatsApp
                  </p>
                  <p className="text-[10px] text-slate-500 truncate">
                    Cloud API
                  </p>
                </div>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#07080f] p-3 flex items-center gap-2.5">
                <div className="h-6 w-6 rounded-md bg-white/[0.06] flex items-center justify-center text-white shrink-0">
                  <OpenAIOfficialLogo className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">
                    AI Engine
                  </p>
                  <p className="text-[10px] text-slate-500 truncate">
                    RAG + BYOK
                  </p>
                </div>
              </div>
            </div>
          </div>

          <ul className="space-y-2.5 text-xs text-slate-300">
            {[
              "Isolasi data ketat per organisasi dengan PostgreSQL RLS",
              "Enkripsi token AES-256-GCM & proteksi anti prompt-injection",
              "Handover instan ke tim CS/HRD langsung dari satu inbox",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-[#26A5E4] shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Bottom Trust Line */}
        <div className="relative z-10 flex items-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          <span>© 2026 NexaDesk AI · Keamanan &amp; Privasi Enterprise</span>
        </div>
      </aside>

      {/* RIGHT PANEL: Auth Form */}
      <main className="lg:col-span-6 relative z-10 flex flex-col justify-center items-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-[430px] space-y-6">
          {/* Mobile Brand Header */}
          <div className="flex lg:hidden flex-col items-center text-center space-y-2">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 text-white"
            >
              <BrandMark className="h-10 w-10" />
              <span className="text-xl font-bold tracking-tight">
                NexaDesk{" "}
                <span className="bg-gradient-to-r from-[#a855f7] to-[#38bdf8] bg-clip-text text-transparent">
                  AI
                </span>
              </span>
            </Link>
            <p className="text-xs text-slate-400">
              Platform Asisten Bisnis AI untuk Website, Telegram &amp; WhatsApp
            </p>
          </div>

          {children}
        </div>
      </main>
    </div>
  );
}
