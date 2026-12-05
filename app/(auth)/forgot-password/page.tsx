"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, KeyRound, Loader2, MailCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { forgotPasswordSchema } from "@/lib/validation/schemas";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatusBanner } from "@/components/ui/status-banner";

type ForgotValues = z.infer<typeof forgotPasswordSchema>;

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<"request" | "verify">("request");
  const [targetEmail, setTargetEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotValues>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  async function onSendOtp(values: ForgotValues) {
    setError(null);
    setSuccess(null);
    try {
      const supabase = createClient();
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        values.email,
        {
          redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
        }
      );

      if (resetError) {
        setError(resetError.message);
        return;
      }

      setTargetEmail(values.email);
      setStep("verify");
      setSuccess(
        `Kode OTP reset kata sandi telah dikirim ke ${values.email}. Cek kotak masuk atau folder Spam.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal mengirim kode OTP reset."
      );
    }
  }

  async function handleResend() {
    if (!targetEmail || resending) return;
    setResending(true);
    setError(null);
    setSuccess(null);
    try {
      const supabase = createClient();
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        targetEmail,
        {
          redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
        }
      );
      if (resetError) {
        setError(resetError.message);
      } else {
        setSuccess(`Kode OTP baru telah dikirim ulang ke ${targetEmail}.`);
      }
    } finally {
      setResending(false);
    }
  }

  async function handleVerifyAndReset(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const cleanedOtp = otpCode.trim();
    if (cleanedOtp.length < 6) {
      setError("Masukkan kode OTP 6 digit dari email Anda.");
      return;
    }
    if (newPassword.length < 8) {
      setError("Kata sandi baru minimal 8 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Konfirmasi kata sandi tidak cocok.");
      return;
    }

    setVerifying(true);
    try {
      const supabase = createClient();
      const { error: verifyErr } = await supabase.auth.verifyOtp({
        email: targetEmail,
        token: cleanedOtp,
        type: "recovery",
      });

      if (verifyErr) {
        setError(
          `Kode OTP tidak valid atau sudah kedaluwarsa (${verifyErr.message}).`
        );
        setVerifying(false);
        return;
      }

      const { error: updateErr } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateErr) {
        setError(updateErr.message);
        setVerifying(false);
        return;
      }

      setSuccess("Kata sandi berhasil diperbarui! Mengarahkan ke Dashboard...");
      setTimeout(() => {
        router.push("/dashboard");
        router.refresh();
      }, 1200);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memverifikasi kode OTP."
      );
      setVerifying(false);
    }
  }

  return (
    <Card className="glass-panel rounded-2xl border-white/[0.09]">
      <CardHeader>
        <CardTitle className="text-xl text-white flex items-center gap-2">
          {step === "request" ? (
            <>
              <KeyRound className="h-5 w-5 text-[#26A5E4]" />
              Reset Kata Sandi
            </>
          ) : (
            <>
              <MailCheck className="h-5 w-5 text-emerald-400" />
              Verifikasi Kode OTP
            </>
          )}
        </CardTitle>
        <CardDescription className="text-slate-400">
          {step === "request"
            ? "Masukkan email akun Anda. Kami akan mengirimkan kode OTP 6 digit ke email tersebut."
            : `Masukkan kode OTP 6 digit yang dikirim ke ${targetEmail} beserta kata sandi baru Anda.`}
        </CardDescription>
      </CardHeader>

      {step === "request" ? (
        <form onSubmit={handleSubmit(onSendOtp)}>
          <CardContent className="space-y-4">
            {error && <StatusBanner variant="error" message={error} />}
            {success && <StatusBanner variant="success" message={success} />}
            <div className="space-y-2">
              <Label htmlFor="email">Email Akun</Label>
              <Input
                id="email"
                type="email"
                placeholder="nama@perusahaan.com"
                autoComplete="email"
                {...register("email")}
              />
              {errors.email && (
                <p className="text-xs text-red-400">{errors.email.message}</p>
              )}
            </div>
          </CardContent>
          <CardFooter className="flex flex-col gap-3 pt-4">
            <Button
              type="submit"
              className="btn-brand-gradient w-full text-white border-0"
              disabled={isSubmitting}
            >
              {isSubmitting && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Kirim Kode OTP ke Email
            </Button>
            <Link
              href="/login"
              className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke halaman Masuk
            </Link>
          </CardFooter>
        </form>
      ) : (
        <form onSubmit={handleVerifyAndReset}>
          <CardContent className="space-y-4">
            {error && <StatusBanner variant="error" message={error} />}
            {success && <StatusBanner variant="success" message={success} />}
            <div className="space-y-2">
              <Label htmlFor="otp">Kode OTP (6 Digit)</Label>
              <Input
                id="otp"
                inputMode="numeric"
                maxLength={8}
                placeholder="123456"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                className="text-center text-lg tracking-[0.35em] font-mono"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="newPassword">Kata Sandi Baru</Label>
              <Input
                id="newPassword"
                type="password"
                placeholder="Minimal 8 karakter"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Konfirmasi Kata Sandi Baru</Label>
              <Input
                id="confirmPassword"
                type="password"
                placeholder="Ulangi kata sandi baru"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>
          </CardContent>
          <CardFooter className="flex flex-col gap-3 pt-4">
            <Button
              type="submit"
              className="btn-brand-gradient w-full text-white border-0"
              disabled={verifying}
            >
              {verifying && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Verifikasi OTP &amp; Simpan Kata Sandi
            </Button>
            <div className="flex items-center justify-between w-full text-xs">
              <button
                type="button"
                onClick={() => {
                  setStep("request");
                  setError(null);
                  setSuccess(null);
                }}
                className="text-slate-400 hover:text-white"
              >
                Ganti email
              </button>
              <button
                type="button"
                onClick={handleResend}
                disabled={resending}
                className="text-[#5bc0f0] hover:underline disabled:opacity-50"
              >
                {resending ? "Mengirim..." : "Kirim ulang kode OTP"}
              </button>
            </div>
          </CardFooter>
        </form>
      )}
    </Card>
  );
}
