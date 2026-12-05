"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

const FAQS = [
  {
    q: "Bagaimana keamanan dan isolasi data antar bisnis (multi-tenant)?",
    a: "Setiap bisnis beroperasi di workspace terisolasi penuh yang dijaga oleh PostgreSQL Row Level Security (RLS), bucket Supabase Storage privat per organisasi, dan query vector pgvector yang dikunci ke organization_id. Bisnis A tidak akan pernah bisa mengakses dokumen, prospek, percakapan, atau bot milik Bisnis B.",
  },
  {
    q: "Bagaimana cara menghubungkan Bot Telegram milik bisnis saya sendiri?",
    a: "Cukup buat bot lewat @BotFather di Telegram, salin token API-nya ke menu Integrasi Telegram di dashboard. Backend kami langsung memvalidasi token via API resmi getMe, mengenkripsi token dengan AES-256-GCM, lalu mendaftarkan webhook HTTPS ber-secret token secara otomatis.",
  },
  {
    q: "Apakah AI bisa mengarang harga atau kebijakan yang tidak ada?",
    a: "Tidak. Mesin AI kami hanya menjawab berdasarkan dokumen bisnis dan profil organisasi terverifikasi Anda, memisahkan konten hasil RAG sebagai data tidak tepercaya untuk mencegah prompt injection, dan akan menyampaikan dengan jujur jika informasi belum tersedia.",
  },
  {
    q: "Bisakah admin manusia mengambil alih chat dari AI kapan saja?",
    a: "Ya. Di kotak masuk Percakapan terpadu, tim Anda bisa klik Ambil Alih (Manusia). Saat aktif, balasan AI otomatis berhenti dan balasan agen manusia terkirim langsung ke pelanggan (termasuk ke Telegram) sampai Anda klik Aktifkan AI Kembali.",
  },
  {
    q: "Format dokumen apa saja yang didukung di Basis Pengetahuan?",
    a: "Anda bisa mengunggah file PDF, DOCX, TXT, CSV, dan Markdown (hingga 10 MB per file) atau langsung menempelkan teks FAQ. Sistem otomatis mengekstrak teks, memecah menjadi chunk, membuat embedding OpenAI, dan mengindeksnya ke pgvector.",
  },
  {
    q: "Apakah mendukung Bahasa Indonesia dan Bahasa Inggris?",
    a: "Ya. Asisten AI otomatis mendeteksi bahasa pelanggan dan merespons secara natural dalam Bahasa Indonesia maupun Bahasa Inggris sesuai gaya komunikasi bisnis Anda.",
  },
];

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faq" className="py-28 sm:py-36 px-4 sm:px-6 border-t border-white/[0.06]">
      <div className="max-w-3xl mx-auto space-y-14">
        <div className="text-center space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#26A5E4]">
            Tanya Jawab
          </p>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
            Pertanyaan yang sering diajukan
          </h2>
          <p className="text-sm text-slate-400">
            Semua yang perlu Anda ketahui tentang keamanan enterprise, integrasi
            Telegram, dan otomatisasi AI.
          </p>
        </div>

        <div className="space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={item.q}
                className="rounded-2xl border border-white/[0.08] bg-[#0c0e17]/85 overflow-hidden transition-colors hover:border-white/[0.15]"
              >
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="w-full px-6 py-5 text-left flex items-center justify-between gap-4"
                >
                  <span className="text-[15px] font-medium text-white">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                      isOpen ? "rotate-180 text-[#26A5E4]" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-sm text-slate-400 leading-relaxed border-t border-white/[0.05] pt-4">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
