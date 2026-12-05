import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Bot,
  Check,
  Globe,
  Layers,
  Lock,
  MessageSquare,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import { LandingNavbar } from "@/components/landing/navbar";
import { LandingShowcases } from "@/components/landing/showcases";
import { FaqSection } from "@/components/landing/faq-section";
import {
  BrandMark,
  OpenAIOfficialLogo,
  TelegramOfficialLogo,
} from "@/components/brand/official-logos";

const PLANS = [
  {
    name: "Starter",
    priceIdr: "Rp 299.000",
    priceUsd: "$19/bln",
    desc: "Cocok untuk UMKM dan bisnis berkembang yang ingin layanan AI 24/7 di Website & Telegram.",
    featured: false,
    features: [
      "1 Chatbot AI aktif",
      "15 dokumen Basis Pengetahuan",
      "Hingga 3 anggota tim",
      "1.000 percakapan per bulan",
      "750.000 token AI per bulan",
      "1 koneksi Bot Telegram resmi",
    ],
  },
  {
    name: "Professional",
    priceIdr: "Rp 799.000",
    priceUsd: "$49/bln",
    desc: "Untuk tim yang butuh multi-chatbot, basis pengetahuan lebih besar, CRM, dan kustomisasi penuh.",
    featured: true,
    features: [
      "5 Chatbot AI aktif",
      "100 dokumen Basis Pengetahuan",
      "Hingga 15 anggota tim",
      "10.000 percakapan per bulan",
      "5.000.000 token AI per bulan",
      "5 koneksi Bot Telegram resmi",
      "3 koneksi WhatsApp Cloud API resmi",
      "Kustomisasi branding Website Widget",
      "Custom AI API Key (BYOK: OpenAI, Gemini, Groq)",
    ],
  },
  {
    name: "Enterprise",
    priceIdr: "Rp 2.499.000",
    priceUsd: "$149/bln",
    desc: "Skala volume tinggi dengan batas kuota besar, prioritas dukungan, dan integrasi kustom.",
    featured: false,
    features: [
      "25 Chatbot AI aktif",
      "1.000 dokumen Basis Pengetahuan",
      "Hingga 100 anggota tim",
      "100.000 percakapan per bulan",
      "30.000.000 token AI per bulan",
      "25 koneksi Telegram & 25 WhatsApp Cloud API",
      "Kustomisasi Widget + BYOK + Dukungan prioritas",
    ],
  },
];

export default function LandingPage() {
  return (
    <div
      id="beranda"
      className="min-h-screen bg-[#05060c] text-slate-100 flex flex-col relative overflow-x-hidden"
    >
      {/* Background Architectural Grid + Cosmic Starfield */}
      <div className="pointer-events-none fixed inset-0 bg-enterprise-grid opacity-75 animate-grid-float" />
      <div className="pointer-events-none fixed inset-0 bg-starfield opacity-70 animate-star-twinkle" />

      {/* SynApse-Style Animated Atmospheric Edge Aurora Glows */}
      <div className="pointer-events-none absolute -top-20 -left-32 h-[640px] w-[520px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(124,58,237,0.32)_0%,rgba(99,102,241,0.14)_45%,transparent_75%)] blur-3xl animate-aurora-slow" />
      <div className="pointer-events-none absolute top-40 -right-32 h-[680px] w-[520px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(38,165,228,0.26)_0%,rgba(168,85,247,0.22)_45%,rgba(244,114,182,0.14)_65%,transparent_80%)] blur-3xl animate-aurora-alt" />

      {/* 1. PREMIUM FLOATING PILL NAVBAR */}
      <LandingNavbar />

      <main className="relative z-10 flex-1">
        {/* 2. HERO SECTION */}
        <section className="pt-20 sm:pt-28 pb-20 sm:pb-24 px-4 sm:px-6">
          <div className="max-w-4xl mx-auto text-center space-y-9 sm:space-y-10">
            <div className="inline-flex items-center gap-2 rounded-xl border border-white/[0.12] bg-[#0e101c]/90 px-3.5 py-1.5 text-xs font-medium text-slate-200 shadow-lg">
              <Sparkles className="h-3.5 w-3.5 text-[#a855f7]" />
              <span>Kecerdasan AI untuk Bisnis Modern</span>
            </div>

            <h1 className="text-4xl sm:text-6xl lg:text-[66px] font-bold tracking-[-0.035em] text-white leading-[1.05]">
              Bisnis Anda.
              <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-white via-[#bae6fd] to-[#d8b4fe]">
                Didukung Kecerdasan AI.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-400 max-w-2xl mx-auto leading-relaxed">
              Otomatiskan percakapan pelanggan, tangkap prospek, dan hadirkan
              layanan pelanggan cerdas 24/7 melalui satu platform AI terpadu.
            </p>

            {/* Logo Resmi Telegram + OpenAI Berdampingan */}
            <div className="pt-1 flex flex-col items-center gap-3.5">
              <div className="flex flex-wrap items-center justify-center gap-3.5 sm:gap-5">
                <div className="glass-panel rounded-2xl px-4 py-3 flex items-center gap-3 border-[#26A5E4]/30 hover:border-[#26A5E4]/60 transition-colors">
                  <div className="h-10 w-10 rounded-xl bg-[#26A5E4]/12 border border-[#26A5E4]/30 flex items-center justify-center shrink-0">
                    <TelegramOfficialLogo className="h-6 w-6" />
                  </div>
                  <div className="text-left">
                    <p className="text-sm font-semibold text-white leading-tight">
                      Telegram
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Bot API Resmi
                    </p>
                  </div>
                </div>

                <div className="hidden sm:flex items-center">
                  <svg width="44" height="12" viewBox="0 0 44 12" fill="none">
                    <line
                      x1="0"
                      y1="6"
                      x2="38"
                      y2="6"
                      stroke="url(#hero-grad-id)"
                      strokeWidth="1.75"
                      className="animate-flow-dash"
                    />
                    <path
                      d="M36 2.5L41 6L36 9.5"
                      stroke="#a855f7"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <defs>
                      <linearGradient id="hero-grad-id" x1="0" y1="0" x2="44" y2="0">
                        <stop offset="0%" stopColor="#26A5E4" />
                        <stop offset="100%" stopColor="#a855f7" />
                      </linearGradient>
                    </defs>
                  </svg>
                </div>

                <div className="glass-panel rounded-2xl px-4 py-3 flex items-center gap-3 border-violet-500/30 hover:border-violet-400/60 transition-colors">
                  <div className="h-10 w-10 rounded-xl bg-white/[0.06] border border-white/[0.14] flex items-center justify-center text-white shrink-0">
                    <OpenAIOfficialLogo className="h-6 w-6" />
                  </div>
                  <div className="text-left">
                    <p className="text-sm font-semibold text-white leading-tight">
                      OpenAI
                    </p>
                    <p className="text-[11px] text-slate-400">
                      AI Engine &amp; RAG
                    </p>
                  </div>
                </div>
              </div>

              <div className="inline-flex flex-wrap items-center justify-center gap-2 text-xs text-slate-400">
                <span className="text-[#5bc0f0] font-medium">Telegram</span>
                <ArrowRight className="h-3 w-3 text-slate-600" />
                <span className="text-violet-300 font-medium">AI Engine</span>
                <ArrowRight className="h-3 w-3 text-slate-600" />
                <span className="text-white font-medium">
                  Asisten Bisnis Cerdas
                </span>
              </div>
            </div>

            {/* CTA Buttons persis gaya SynApse */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <Link
                href="/register"
                className="btn-brand-gradient inline-flex items-center gap-2 rounded-xl px-7 py-3.5 text-sm font-semibold text-white"
              >
                Mulai Gratis
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#preview"
                className="inline-flex items-center gap-2 rounded-xl border border-white/[0.12] bg-[#131624]/80 hover:bg-[#1a1e30] px-7 py-3.5 text-sm font-medium text-slate-200 transition-colors"
              >
                Jelajahi Platform
              </a>
            </div>

            <p className="text-xs text-slate-500">
              Tanpa ribet. Tanpa koding. Langsung aktif 24/7 di Telegram &amp;
              Website Anda.
            </p>
          </div>
        </section>

        {/* 3. PRODUCT DASHBOARD PREVIEW (Device Bezel gaya SynApse) */}
        <section id="preview" className="px-4 sm:px-6 pb-28 sm:pb-36">
          <div className="max-w-5xl mx-auto">
            <div className="dashboard-bezel rounded-[28px] p-2.5 sm:p-3.5">
              <div className="rounded-[20px] bg-[#090a12] border border-white/[0.08] overflow-hidden">
                {/* Mockup Topbar */}
                <div className="h-13 border-b border-white/[0.07] px-5 flex items-center justify-between bg-[#0c0e18]">
                  <div className="flex items-center gap-3">
                    <BrandMark className="h-6 w-6" />
                    <span className="text-xs font-semibold text-white">
                      NexaDesk AI
                    </span>
                    <span className="hidden sm:inline-block h-3.5 w-px bg-white/10" />
                    <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-slate-400">
                      <span className="h-2 w-2 rounded-full bg-gradient-to-r from-[#26A5E4] to-[#a855f7]" />
                      Selamat datang di Dashboard NexaDesk
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-slate-300">
                      + Unggah Dokumen
                    </span>
                    <Link
                      href="/dashboard"
                      className="btn-brand-gradient rounded-lg px-3 py-1 text-[11px] font-semibold text-white"
                    >
                      Buka Dashboard
                    </Link>
                  </div>
                </div>

                {/* Mockup Body */}
                <div className="grid grid-cols-1 md:grid-cols-12">
                  {/* Left Sidebar */}
                  <div className="hidden md:block md:col-span-3 border-r border-white/[0.06] p-4 space-y-1.5 bg-[#07080f]">
                    <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Utama
                    </p>
                    {[
                      { label: "Ringkasan", active: true },
                      { label: "AI Chatbot", active: false },
                      { label: "Percakapan", active: false },
                      { label: "Basis Pengetahuan", active: false },
                      { label: "Integrasi Telegram", active: false },
                      { label: "Widget Website", active: false },
                      { label: "Kontak & Prospek", active: false },
                      { label: "Pengaturan", active: false },
                    ].map((nav) => (
                      <div
                        key={nav.label}
                        className={`px-3 py-2 rounded-xl text-xs font-medium transition ${
                          nav.active
                            ? "bg-gradient-to-r from-[#26A5E4]/20 via-indigo-500/20 to-violet-500/15 text-white border border-violet-400/30 shadow-[0_0_20px_-8px_rgba(168,85,247,0.6)]"
                            : "text-slate-500"
                        }`}
                      >
                        {nav.label}
                      </div>
                    ))}
                  </div>

                  {/* Right Workspace Area */}
                  <div className="md:col-span-9 p-6 space-y-6 bg-[#0a0b14]">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="text-base font-semibold text-white">
                          Ringkasan Kecerdasan Bisnis
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Multi-tenant terisolasi untuk Telegram Bot &amp;
                          Widget Chat Website secara real-time.
                        </p>
                      </div>
                      <span className="text-[11px] text-slate-500 shrink-0">
                        Realtime · Multi-Tenant
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                      {[
                        { label: "Kanal Aktif", value: "2" },
                        { label: "Tools AI", value: "8" },
                        { label: "Format RAG", value: "5" },
                        { label: "Layanan 24/7", value: "ON" },
                      ].map((stat) => (
                        <div
                          key={stat.label}
                          className="rounded-xl border border-white/[0.08] bg-[#10121f] p-4 space-y-2"
                        >
                          <p className="text-[11px] text-slate-400">
                            {stat.label}
                          </p>
                          <p className="text-3xl font-bold text-white tracking-tight text-center py-1">
                            {stat.value}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <Link
                        href="/register"
                        className="btn-brand-gradient rounded-xl px-4 py-2 text-xs font-semibold text-white"
                      >
                        Buat Workspace Bisnis
                      </Link>
                      <Link
                        href="/telegram"
                        className="rounded-xl border border-white/[0.1] bg-white/[0.03] hover:bg-white/[0.06] px-4 py-2 text-xs font-medium text-slate-300 transition-colors"
                      >
                        Hubungkan Bot Telegram
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. FEATURES & CAPABILITIES */}
        <section
          id="fitur"
          className="py-28 sm:py-36 px-4 sm:px-6 border-t border-white/[0.06]"
        >
          <div className="max-w-6xl mx-auto space-y-16 sm:space-y-20">
            <div className="text-center max-w-2xl mx-auto space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#26A5E4]">
                Fitur Unggulan
              </p>
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
                Dirancang untuk operasional bisnis profesional.
              </h2>
              <p className="text-sm text-slate-400">
                Setiap fitur dibangun dengan standar keamanan enterprise,
                akurasi jawaban berbasis data, dan kolaborasi tim manusia.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
              {[
                {
                  icon: Send,
                  title: "Integrasi Telegram Resmi",
                  desc: "Hubungkan bot BotFather milik bisnis Anda dengan enkripsi AES-256-GCM dan verifikasi webhook secret token.",
                },
                {
                  icon: Globe,
                  title: "Widget Chat Website",
                  desc: "Widget Shadow DOM yang bisa dikustomisasi warna, logo, pesan sambutan, dan proteksi domain whitelist.",
                },
                {
                  icon: BookOpen,
                  title: "Basis Pengetahuan RAG",
                  desc: "Unggah PDF, DOCX, TXT, CSV, atau Markdown agar AI hanya menjawab fakta bisnis tanpa mengarang harga.",
                },
                {
                  icon: MessageSquare,
                  title: "Inbox Terpadu & Handover",
                  desc: "Kelola chat Website & Telegram dalam satu layar. Ambil alih ke admin manusia kapan pun dibutuhkan.",
                },
                {
                  icon: Users,
                  title: "CRM Prospek Otomatis",
                  desc: "AI otomatis mencatat nama, kontak, dan minat pelanggan ke pipeline prospek tanpa perlu input manual.",
                },
                {
                  icon: ShieldCheck,
                  title: "Keamanan Multi-Tenant RLS",
                  desc: "Row Level Security PostgreSQL, kontrol peran Owner/Admin/Member, rate limiting, dan audit log lengkap.",
                },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="group rounded-2xl border border-white/[0.08] bg-[#0c0e17]/80 p-6 space-y-4 hover:border-violet-400/35 transition-all"
                  >
                    <div className="h-10 w-10 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-[#26A5E4] group-hover:bg-[#26A5E4]/10 group-hover:border-[#26A5E4]/30 transition-colors">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-base font-semibold text-white">
                      {feat.title}
                    </h3>
                    <p className="text-sm text-slate-400 leading-relaxed">
                      {feat.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 5. HOW IT WORKS */}
        <section
          id="cara-kerja"
          className="py-28 sm:py-36 px-4 sm:px-6 border-t border-white/[0.06] bg-[#07080f]/80"
        >
          <div className="max-w-6xl mx-auto space-y-16 sm:space-y-20">
            <div className="text-center max-w-2xl mx-auto space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-400">
                Cara Kerja
              </p>
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
                Dari daftar sampai AI aktif hanya dalam hitungan menit.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 lg:gap-7">
              {[
                {
                  step: "01",
                  title: "Buat Workspace",
                  desc: "Daftar akun, pilih kategori bisnis Anda, dan atur identitas asisten AI secara terisolasi.",
                  icon: Layers,
                },
                {
                  step: "02",
                  title: "Unggah Pengetahuan",
                  desc: "Masukkan katalog PDF, harga CSV, atau SOP. Sistem otomatis mengindeks ke pgvector.",
                  icon: BookOpen,
                },
                {
                  step: "03",
                  title: "Hubungkan Kanal",
                  desc: "Tempel token BotFather Telegram dan pasang 1 baris script Widget di website Anda.",
                  icon: Zap,
                },
                {
                  step: "04",
                  title: "Pantau & Konversi",
                  desc: "Lihat analitik real-time, kelola prospek masuk, dan ambil alih chat kapan pun perlu.",
                  icon: BarChart3,
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.step}
                    className="rounded-2xl border border-white/[0.08] bg-[#0c0e17]/85 p-6 space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-semibold text-[#26A5E4]">
                        LANGKAH {item.step}
                      </span>
                      <Icon className="h-4 w-4 text-slate-500" />
                    </div>
                    <h3 className="text-base font-semibold text-white">
                      {item.title}
                    </h3>
                    <p className="text-sm text-slate-400 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* SECTIONS 6, 7, 8, 9: SHOWCASES */}
        <LandingShowcases />

        {/* 10. SUBSCRIPTION PLANS */}
        <section
          id="harga"
          className="py-28 sm:py-36 px-4 sm:px-6 border-t border-white/[0.06] bg-[#07080f]/80"
        >
          <div className="max-w-6xl mx-auto space-y-16 sm:space-y-20">
            <div className="text-center max-w-2xl mx-auto space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#26A5E4]">
                Paket Langganan
              </p>
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
                Harga transparan sesuai skala bisnis Anda.
              </h2>
              <p className="text-sm text-slate-400">
                Kuota ditegakkan di sisi server dengan arsitektur webhook
                Midtrans &amp; Xendit siap pakai.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-7 lg:gap-8">
              {PLANS.map((plan) => (
                <div
                  key={plan.name}
                  className={`rounded-2xl p-7 flex flex-col justify-between space-y-6 border transition-all ${
                    plan.featured
                      ? "bg-gradient-to-b from-[#13162b] to-[#0a0c17] border-violet-400/50 shadow-[0_24px_70px_-24px_rgba(124,58,237,0.45)]"
                      : "bg-[#0c0e17]/85 border-white/[0.08]"
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-semibold text-white">
                        {plan.name}
                      </h3>
                      {plan.featured && (
                        <span className="rounded-full bg-violet-500/15 border border-violet-400/35 px-2.5 py-0.5 text-[11px] font-medium text-violet-200">
                          Paling Populer
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      {plan.desc}
                    </p>
                    <div className="pt-2">
                      <span className="text-3xl font-semibold text-white">
                        {plan.priceIdr}
                      </span>
                      <span className="text-xs text-slate-400">
                        {" "}
                        / bulan ({plan.priceUsd})
                      </span>
                    </div>
                    <ul className="space-y-2.5 pt-2 text-sm text-slate-300">
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-center gap-2.5">
                          <Check className="h-4 w-4 text-[#26A5E4] shrink-0" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    href="/register"
                    className={`w-full text-center rounded-xl py-2.5 text-sm font-semibold transition-all ${
                      plan.featured
                        ? "btn-brand-gradient text-white"
                        : "border border-white/[0.12] bg-white/[0.03] hover:bg-white/[0.07] text-white"
                    }`}
                  >
                    Pilih Paket {plan.name}
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 11. FAQ */}
        <FaqSection />
      </main>

      {/* 12. PREMIUM FOOTER */}
      <footer className="relative z-10 border-t border-white/[0.07] bg-[#04050a] py-14 px-4">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-10 pb-10 border-b border-white/[0.06]">
          <div className="md:col-span-2 space-y-4">
            <Link href="/" className="flex items-center gap-2.5">
              <BrandMark className="h-9 w-9" />
              <span className="font-bold text-base text-white">
                NexaDesk{" "}
                <span className="bg-gradient-to-r from-[#a855f7] to-[#38bdf8] bg-clip-text text-transparent">
                  AI
                </span>
              </span>
            </Link>
            <p className="text-sm text-slate-400 max-w-sm leading-relaxed">
              Platform SaaS Asisten Bisnis AI multi-tenant yang ditenagai OpenAI
              dan terintegrasi resmi dengan Telegram Bot API serta Widget Chat
              Website.
            </p>
            <div className="flex items-center gap-3 pt-1">
              <div className="h-8 w-8 rounded-lg bg-white/[0.04] border border-white/[0.08] flex items-center justify-center">
                <TelegramOfficialLogo className="h-4 w-4" />
              </div>
              <div className="h-8 w-8 rounded-lg bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-white">
                <OpenAIOfficialLogo className="h-4 w-4" />
              </div>
            </div>
          </div>

          <div className="space-y-3 text-sm">
            <p className="font-semibold text-white">Platform</p>
            <ul className="space-y-2 text-slate-400">
              <li>
                <a href="#fitur" className="hover:text-white transition-colors">
                  Fitur Unggulan
                </a>
              </li>
              <li>
                <a href="#telegram" className="hover:text-white transition-colors">
                  Integrasi Telegram
                </a>
              </li>
              <li>
                <a href="#widget" className="hover:text-white transition-colors">
                  Widget Website
                </a>
              </li>
              <li>
                <a href="#harga" className="hover:text-white transition-colors">
                  Paket Harga
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-3 text-sm">
            <p className="font-semibold text-white">Workspace</p>
            <ul className="space-y-2 text-slate-400">
              <li>
                <Link href="/register" className="hover:text-white transition-colors">
                  Daftar Gratis
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-white transition-colors">
                  Masuk
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-white transition-colors">
                  Dashboard
                </Link>
              </li>
              <li>
                <a href="#faq" className="hover:text-white transition-colors">
                  Tanya Jawab
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="max-w-6xl mx-auto pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <Lock className="h-3.5 w-3.5 text-[#26A5E4]" />
            <span>© 2026 NexaDesk AI. Platform SaaS Enterprise Multi-Tenant.</span>
          </div>
          <div className="flex items-center gap-2">
            <Bot className="h-3.5 w-3.5 text-violet-400" />
            <span>Mendukung Bahasa Indonesia &amp; Inggris · OpenAI &amp; Telegram</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
