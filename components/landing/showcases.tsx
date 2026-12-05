import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Bot,
  CheckCircle2,
  Code2,
  Database,
  FileText,
  Globe,
  Lock,
  MessageSquare,
  Send,
  Sparkles,
  UserCheck,
} from "lucide-react";
import {
  OpenAIOfficialLogo,
  TelegramOfficialLogo,
} from "@/components/brand/official-logos";

export function LandingShowcases() {
  return (
    <>
      {/* SECTION 6: TELEGRAM INTEGRATION SHOWCASE */}
      <section
        id="telegram"
        className="py-28 sm:py-36 px-4 sm:px-6 border-t border-white/[0.06] relative overflow-hidden"
      >
        <div className="pointer-events-none absolute -top-24 right-1/4 h-72 w-72 rounded-full bg-[#26A5E4]/12 blur-3xl" />
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-14 lg:gap-16 items-center">
          <div className="lg:col-span-5 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#26A5E4]/30 bg-[#26A5E4]/10 px-3 py-1 text-xs font-medium text-[#5bc0f0]">
              Telegram Bot API Resmi
            </div>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
              Otomatisasi Telegram kelas enterprise, siap pakai.
            </h2>
            <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
              Setiap bisnis menghubungkan bot Telegram miliknya sendiri lewat
              BotFather. Token dienkripsi AES-256-GCM, webhook diverifikasi
              secret token, dan setiap pesan diproses idempoten tanpa duplikasi.
            </p>
            <ul className="space-y-2.5 text-sm text-slate-300">
              {[
                "Validasi token real-time via getMe & pendaftaran webhook otomatis",
                "Anti duplikasi update & penanganan rate-limit Telegram API",
                "Ambil alih percakapan oleh admin manusia langsung dari dashboard",
              ].map((pt) => (
                <li key={pt} className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-[#26A5E4] shrink-0" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-7">
            <div className="glass-panel rounded-2xl p-6 sm:p-8 space-y-6">
              <div className="flex items-center justify-between border-b border-white/[0.07] pb-4">
                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 rounded-xl bg-[#26A5E4]/12 border border-[#26A5E4]/30 flex items-center justify-center">
                    <TelegramOfficialLogo className="h-6 w-6" />
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-500" />
                  <div className="h-11 w-11 rounded-xl bg-violet-500/12 border border-violet-500/30 flex items-center justify-center text-white">
                    <OpenAIOfficialLogo className="h-6 w-6" />
                  </div>
                  <div className="pl-1">
                    <p className="text-sm font-semibold text-white">
                      Alur Telegram + OpenAI
                    </p>
                    <p className="text-xs text-slate-400">
                      Token Terenkripsi · Webhook Terverifikasi
                    </p>
                  </div>
                </div>
                <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Siap Produksi
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-center">
                {[
                  { label: "Pelanggan", sub: "Chat Telegram", icon: Send },
                  { label: "Bot Telegram", sub: "Bot API Resmi", icon: MessageSquare },
                  { label: "AI Engine", sub: "OpenAI API", icon: Sparkles },
                  { label: "Pengetahuan", sub: "RAG pgvector", icon: Database },
                  { label: "Balasan AI", sub: "Respons Cepat", icon: Bot },
                ].map((node, i) => {
                  const Icon = node.icon;
                  return (
                    <div
                      key={node.label}
                      className="relative rounded-xl border border-white/[0.08] bg-[#07080f] p-3 text-center space-y-1.5"
                    >
                      <div className="mx-auto h-8 w-8 rounded-lg bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-[#26A5E4]">
                        <Icon className="h-4 w-4" />
                      </div>
                      <p className="text-xs font-medium text-white">
                        {node.label}
                      </p>
                      <p className="text-[10px] text-slate-500">{node.sub}</p>
                      {i < 4 && (
                        <div className="hidden sm:block absolute -right-3 top-1/2 -translate-y-1/2 z-10">
                          <svg width="16" height="8" viewBox="0 0 16 8">
                            <line
                              x1="0"
                              y1="4"
                              x2="16"
                              y2="4"
                              stroke="#26A5E4"
                              strokeWidth="1.5"
                              className="animate-flow-dash"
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
        </div>
      </section>

      {/* SECTION 7: WEBSITE CHAT WIDGET SHOWCASE */}
      <section id="widget" className="py-28 sm:py-36 px-4 sm:px-6 border-t border-white/[0.06]">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-14 lg:gap-16 items-center">
          <div className="lg:col-span-6 order-2 lg:order-1">
            <div className="glass-panel rounded-2xl p-6 space-y-5">
              <div className="rounded-xl border border-white/[0.1] bg-[#06070d] overflow-hidden shadow-2xl">
                <div className="bg-gradient-to-r from-[#26A5E4] via-[#6366F1] to-[#a855f7] px-4 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="h-8 w-8 rounded-full bg-white/20 flex items-center justify-center text-white">
                      <Bot className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white">
                        Asisten AI Bisnis
                      </p>
                      <p className="text-[11px] text-white/85">
                        Aktif 24/7 · Membalas dalam hitungan detik
                      </p>
                    </div>
                  </div>
                  <Globe className="h-4 w-4 text-white/80" />
                </div>
                <div className="p-4 space-y-3 text-xs">
                  <div className="max-w-[84%] rounded-xl rounded-bl-sm bg-[#121524] border border-white/[0.06] px-3.5 py-2.5 text-slate-200">
                    Halo! Saya asisten AI resmi. Ada yang bisa saya bantu
                    terkait layanan, katalog, atau jadwal demo?
                  </div>
                  <div className="flex justify-end">
                    <div className="max-w-[82%] rounded-xl rounded-br-sm bg-gradient-to-r from-[#26A5E4] to-[#6366F1] px-3.5 py-2.5 text-white">
                      Apakah tersedia paket untuk 15 admin dan integrasi
                      Telegram?
                    </div>
                  </div>
                  <div className="max-w-[86%] rounded-xl rounded-bl-sm bg-[#121524] border border-white/[0.06] px-3.5 py-2.5 text-slate-200">
                    Tersedia! Paket Professional mendukung hingga 15 anggota
                    tim, 5 chatbot AI, dan 5 bot Telegram. Boleh saya catat
                    email Anda untuk aktivasi?
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-white/[0.08] bg-[#05060c] p-3.5">
                <div className="flex items-center gap-2 text-[11px] text-slate-400 mb-2">
                  <Code2 className="h-3.5 w-3.5 text-[#26A5E4]" />
                  <span>Pasang di website cukup 1 baris script</span>
                </div>
                <pre className="text-[11px] text-sky-300 font-mono overflow-x-auto">
                  <code>{`<script src="https://domainanda.com/widget.js" data-chatbot-id="cb_public_id"></script>`}</code>
                </pre>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 order-1 lg:order-2 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-300">
              Widget Chat Website
            </div>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
              Pasang di website Anda dalam 30 detik.
            </h2>
            <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
              Terisolasi dalam Shadow DOM sehingga tidak merusak tampilan CSS
              website Anda. Kustomisasi warna, logo, pesan sambutan, daftar
              domain yang diizinkan, serta proteksi rate-limiting otomatis.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-1">
              {[
                { label: "Shadow DOM Terisolasi", icon: Lock },
                { label: "Whitelist Domain", icon: Globe },
                { label: "Riwayat Chat Tersimpan", icon: MessageSquare },
                { label: "Responsif di Mobile", icon: Sparkles },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className="rounded-xl border border-white/[0.07] bg-[#0c0e17]/80 px-3.5 py-3 flex items-center gap-2.5 text-xs text-slate-300"
                  >
                    <Icon className="h-4 w-4 text-[#26A5E4] shrink-0" />
                    <span>{item.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 8: AI KNOWLEDGE BASE SHOWCASE */}
      <section className="py-28 sm:py-36 px-4 sm:px-6 border-t border-white/[0.06] bg-[#07080f]/80">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-14 lg:gap-16 items-center">
          <div className="lg:col-span-5 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
              Basis Pengetahuan RAG
            </div>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
              Jawaban 100% berdasar data bisnis Anda.
            </h2>
            <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
              Unggah katalog produk, daftar harga, SOP, atau FAQ dalam format
              PDF, DOCX, TXT, CSV, dan Markdown. Sistem memproses dan mencari
              konteks relevan secara terisolasi melalui pgvector.
            </p>
          </div>

          <div className="lg:col-span-7">
            <div className="glass-panel rounded-2xl p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  {
                    name: "Katalog_Produk_2026.pdf",
                    meta: "PDF · 42 chunk",
                    status: "Terindeks",
                  },
                  {
                    name: "Daftar_Harga_Resmi.csv",
                    meta: "CSV · 18 chunk",
                    status: "Terindeks",
                  },
                  {
                    name: "Kebijakan_Garansi.docx",
                    meta: "DOCX · 24 chunk",
                    status: "Terindeks",
                  },
                ].map((doc) => (
                  <div
                    key={doc.name}
                    className="rounded-xl border border-white/[0.08] bg-[#06070d] p-4 space-y-2.5"
                  >
                    <FileText className="h-5 w-5 text-[#26A5E4]" />
                    <div>
                      <p className="text-xs font-medium text-white truncate">
                        {doc.name}
                      </p>
                      <p className="text-[11px] text-slate-500">{doc.meta}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 px-2 py-0.5 text-[10px] text-emerald-300">
                      <BookOpen className="h-2.5 w-2.5" />
                      {doc.status}
                    </span>
                  </div>
                ))}
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-[#06070d] p-4 flex items-center justify-between gap-4 text-xs">
                <span className="text-slate-400">
                  Dilengkapi proteksi anti prompt-injection dan isolasi query
                  SQL per organisasi agar data antar bisnis tidak pernah bocor.
                </span>
                <Lock className="h-4 w-4 text-violet-400 shrink-0" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 9: ANALYTICS & LEAD MANAGEMENT */}
      <section className="py-28 sm:py-36 px-4 sm:px-6 border-t border-white/[0.06]">
        <div className="max-w-6xl mx-auto space-y-16">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-400">
              Analitik &amp; CRM Prospek
            </p>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
              Ubah setiap percakapan menjadi penjualan nyata.
            </h2>
            <p className="text-sm text-slate-400">
              Pantau volume chat Website &amp; Telegram, kecepatan respons AI,
              pemakaian token, dan prospek yang ditangkap otomatis oleh AI.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="glass-panel rounded-2xl p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <BarChart3 className="h-5 w-5 text-[#26A5E4]" />
                  <h3 className="font-semibold text-white">
                    Analitik Real-Time
                  </h3>
                </div>
                <span className="text-xs text-slate-500">Data Aktual DB</span>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: "Percakapan", val: "100% Real" },
                  { label: "Kecepatan", val: "< 2 Detik" },
                  { label: "Kanal", val: "Web + TG" },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="rounded-xl border border-white/[0.07] bg-[#06070d] p-3.5"
                  >
                    <p className="text-[11px] text-slate-500">{m.label}</p>
                    <p className="text-sm font-semibold text-white mt-1">
                      {m.val}
                    </p>
                  </div>
                ))}
              </div>
              <div className="flex items-end gap-2 h-24 pt-2">
                {[38, 54, 46, 72, 66, 88, 76, 94, 84, 100].map((h, i) => (
                  <div
                    key={i}
                    className="flex-1 rounded-t-md bg-gradient-to-t from-[#26A5E4]/40 via-[#6366F1]/70 to-[#a855f7]/90"
                    style={{ height: `${h}%` }}
                  />
                ))}
              </div>
            </div>

            <div className="glass-panel rounded-2xl p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <UserCheck className="h-5 w-5 text-violet-400" />
                  <h3 className="font-semibold text-white">
                    Pipeline Prospek Otomatis
                  </h3>
                </div>
                <span className="text-xs text-slate-500">AI Tool Calling</span>
              </div>
              <div className="space-y-2.5">
                {[
                  {
                    name: "PT Nusantara Properti",
                    channel: "Telegram",
                    stage: "Terkualifikasi",
                    color: "text-[#5bc0f0] bg-[#26A5E4]/10 border-[#26A5E4]/30",
                  },
                  {
                    name: "Rina Kartika — Retail",
                    channel: "Website",
                    stage: "Dihubungi",
                    color: "text-violet-300 bg-violet-500/10 border-violet-500/30",
                  },
                  {
                    name: "Budi Santoso — Otomotif",
                    channel: "Telegram",
                    stage: "Konversi",
                    color: "text-emerald-300 bg-emerald-500/10 border-emerald-500/30",
                  },
                ].map((lead) => (
                  <div
                    key={lead.name}
                    className="rounded-xl border border-white/[0.07] bg-[#06070d] px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs font-medium text-white">
                        {lead.name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Sumber: {lead.channel}
                      </p>
                    </div>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${lead.color}`}
                    >
                      {lead.stage}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
