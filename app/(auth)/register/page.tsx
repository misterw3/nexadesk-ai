"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { registerSchema } from "@/lib/validation/schemas";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusBanner } from "@/components/ui/status-banner";

type RegisterValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
  });

  async function onSubmit(values: RegisterValues) {
    setError(null);
    setSuccess(null);
    try {
      const supabase = createClient();
      const { data, error: authError } = await supabase.auth.signUp({
        email: values.email,
        password: values.password,
        options: {
          data: { full_name: values.fullName },
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
        },
      });

      if (authError) {
        setError(authError.message);
        return;
      }

      if (data.session) {
        router.push("/onboarding");
        router.refresh();
      } else {
        setSuccess(
          "Akun berhasil dibuat! Silakan cek kotak masuk email Anda untuk konfirmasi sebelum masuk."
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal mendaftar. Pastikan environment Supabase sudah dikonfigurasi."
      );
    }
  }

  return (
    <div className="glass-panel rounded-3xl p-7 sm:p-9 space-y-7 border-white/[0.1]">
      <div className="space-y-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#a855f7]">
          Mulai Gratis
        </p>
        <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-white">
          Buat Akun Bisnis
        </h1>
        <p className="text-sm text-slate-400">
          Aktifkan workspace AI terisolasi untuk Website, Telegram &amp;
          WhatsApp dalam 2 menit.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        {error && <StatusBanner variant="error" message={error} />}
        {success && <StatusBanner variant="success" message={success} />}

        <div className="space-y-2">
          <Label
            htmlFor="fullName"
            className="text-xs font-medium text-slate-300"
          >
            Nama Lengkap
          </Label>
          <div className="relative">
            <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
            <Input
              id="fullName"
              placeholder="Budi Santoso"
              autoComplete="name"
              className="h-11 pl-10 rounded-xl bg-[#07080f] border-white/[0.1] focus-visible:border-[#26A5E4]"
              {...register("fullName")}
            />
          </div>
          {errors.fullName && (
            <p className="text-xs text-red-400">{errors.fullName.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="email" className="text-xs font-medium text-slate-300">
            Email Bisnis
          </Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
            <Input
              id="email"
              type="email"
              placeholder="budi@perusahaan.com"
              autoComplete="email"
              className="h-11 pl-10 rounded-xl bg-[#07080f] border-white/[0.1] focus-visible:border-[#26A5E4]"
              {...register("email")}
            />
          </div>
          {errors.email && (
            <p className="text-xs text-red-400">{errors.email.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label
            htmlFor="password"
            className="text-xs font-medium text-slate-300"
          >
            Kata Sandi
          </Label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="Minimal 8 karakter"
              autoComplete="new-password"
              className="h-11 pl-10 pr-10 rounded-xl bg-[#07080f] border-white/[0.1] focus-visible:border-[#26A5E4]"
              {...register("password")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200 transition-colors"
              aria-label={showPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
          {errors.password && (
            <p className="text-xs text-red-400">{errors.password.message}</p>
          )}
        </div>

        <Button
          type="submit"
          className="btn-brand-gradient h-11 w-full rounded-xl text-sm font-semibold text-white border-0"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <ArrowRight className="mr-2 h-4 w-4" />
          )}
          Buat Akun &amp; Mulai
        </Button>
      </form>

      <div className="pt-4 border-t border-white/[0.07] text-center">
        <p className="text-xs text-slate-400">
          Sudah punya akun?{" "}
          <Link
            href="/login"
            className="text-[#5bc0f0] hover:text-white font-semibold transition-colors"
          >
            Masuk sekarang
          </Link>
        </p>
      </div>
    </div>
  );
}
