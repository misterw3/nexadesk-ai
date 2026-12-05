import Link from "next/link";
import { BrandMark } from "@/components/brand/official-logos";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col justify-center items-center bg-[#05060c] px-4 py-12 relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-enterprise-grid opacity-70" />
      <div className="pointer-events-none absolute inset-0 bg-starfield opacity-60" />
      <div className="pointer-events-none absolute -top-20 -left-32 h-[480px] w-[420px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(124,58,237,0.22)_0%,transparent_70%)] blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 -right-24 h-[480px] w-[420px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(38,165,228,0.18)_0%,rgba(168,85,247,0.12)_50%,transparent_75%)] blur-3xl" />

      <div className="relative z-10 w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-2.5">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 text-white hover:opacity-90 transition"
          >
            <BrandMark className="h-11 w-11" />
            <span className="text-2xl font-bold tracking-tight">
              NexaDesk{" "}
              <span className="bg-gradient-to-r from-[#a855f7] to-[#38bdf8] bg-clip-text text-transparent">
                AI
              </span>
            </span>
          </Link>
          <p className="text-sm text-slate-400">
            Platform Asisten Bisnis AI untuk Telegram &amp; Website
          </p>
        </div>
        {children}
      </div>
    </div>
  );
}
