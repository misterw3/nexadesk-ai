"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";
import { BrandMark } from "@/components/brand/official-logos";

const LINKS = [
  { href: "#beranda", label: "Beranda", active: true },
  { href: "#fitur", label: "Fitur", active: false },
  { href: "#telegram", label: "Telegram", active: false },
  { href: "#widget", label: "Widget", active: false },
  { href: "#harga", label: "Harga", active: false },
  { href: "#faq", label: "FAQ", active: false },
];

export function LandingNavbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 px-4 pt-5">
      <div className="max-w-5xl mx-auto">
        <div className="nav-pill-glass rounded-2xl px-4 sm:px-5 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 group">
            <BrandMark className="h-9 w-9 transition-transform group-hover:scale-105" />
            <span className="font-bold tracking-tight text-[16px] text-white">
              NexaDesk{" "}
              <span className="bg-gradient-to-r from-[#a855f7] to-[#38bdf8] bg-clip-text text-transparent">
                AI
              </span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className={`relative px-3.5 py-1.5 rounded-lg text-[13px] font-medium transition-colors ${
                  link.active
                    ? "text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {link.active && (
                  <span className="pointer-events-none absolute inset-0 rounded-lg bg-gradient-to-r from-[#26A5E4]/20 via-violet-500/25 to-fuchsia-500/20 blur-md" />
                )}
                <span className="relative z-10">{link.label}</span>
              </a>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <Link
              href="/login"
              className="text-[13px] font-medium text-slate-300 hover:text-white px-3 py-1.5 transition-colors"
            >
              Masuk
            </Link>
            <Link
              href="/register"
              className="btn-brand-gradient inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-[13px] font-semibold text-white"
            >
              Mulai Gratis
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="md:hidden p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5"
            aria-label="Buka menu navigasi"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {open && (
          <div className="md:hidden mt-2 nav-pill-glass rounded-2xl p-4 space-y-2">
            {LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="block px-3 py-2 rounded-lg text-sm text-slate-300 hover:text-white hover:bg-white/5"
              >
                {link.label}
              </a>
            ))}
            <div className="pt-2 border-t border-white/10 flex flex-col gap-2">
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="w-full text-center rounded-xl border border-white/10 py-2 text-sm text-slate-200"
              >
                Masuk
              </Link>
              <Link
                href="/register"
                onClick={() => setOpen(false)}
                className="btn-brand-gradient w-full text-center rounded-xl py-2 text-sm font-semibold text-white"
              >
                Mulai Gratis
              </Link>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
