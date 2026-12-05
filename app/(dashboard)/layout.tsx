import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/security/auth-context";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBanner } from "@/components/ui/status-banner";

function DashboardShellFallback() {
  return (
    <div className="min-h-screen bg-[#05060c] flex">
      <div className="hidden lg:block w-64 border-r border-white/[0.07] p-4 space-y-4">
        <Skeleton className="h-8 w-36" />
        <Skeleton className="h-10 w-full" />
        <div className="space-y-2 pt-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))}
        </div>
      </div>
      <div className="flex-1 p-8 space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}

async function AuthenticatedDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const configured = isSupabaseConfigured();
  if (!configured) {
    return (
      <DashboardShell
        profile={null}
        organizations={[]}
        activeOrganization={null}
        activeRole={null}
        isConfigured={false}
      >
        {children}
      </DashboardShell>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const ctx = await getAuthContext();
  if (!ctx) {
    // User is authenticated, but database schema/profile is not initialized yet.
    // Render clear setup guidance instead of redirecting to /login (prevents redirect loop).
    return (
      <DashboardShell
        profile={null}
        organizations={[]}
        activeOrganization={null}
        activeRole={null}
        isConfigured={true}
      >
        <div className="max-w-2xl space-y-5 py-6">
          <h1 className="text-2xl font-semibold text-white">
            Database Supabase Belum Dimigrasi
          </h1>
          <StatusBanner
            variant="warning"
            title="Tabel public.profiles belum ditemukan di Supabase"
            message="Akun kamu sudah berhasil login, tetapi skema database belum dijalankan (atau SUPABASE_SECRET_KEY di .env.local belum valid)."
          />
          <div className="glass-panel rounded-2xl p-6 space-y-3 text-sm text-slate-300">
            <p className="font-semibold text-white">
              Langkah cepat menyelesaikan setup:
            </p>
            <ol className="list-decimal list-inside space-y-2 text-xs text-slate-400 leading-relaxed">
              <li>
                Buka <strong>Supabase Dashboard → SQL Editor</strong>.
              </li>
              <li>
                Salin dan jalankan seluruh isi file{" "}
                <code className="text-[#5bc0f0]">
                  supabase/migrations/20261204000001_initial_schema.sql
                </code>
                .
              </li>
              <li>
                Jalankan seluruh isi file{" "}
                <code className="text-[#5bc0f0]">supabase/seed.sql</code>.
              </li>
              <li>
                Pastikan <code className="text-[#5bc0f0]">SUPABASE_SECRET_KEY</code>{" "}
                di <code className="text-slate-200">.env.local</code> berisi{" "}
                <strong>Secret / Service Role Key</strong> asli dari Supabase
                Project Settings → API Keys.
              </li>
              <li>Refresh halaman ini untuk langsung masuk Onboarding &amp; Dashboard.</li>
            </ol>
          </div>
        </div>
      </DashboardShell>
    );
  }

  if (ctx.organizations.length === 0) {
    redirect("/onboarding");
  }

  return (
    <DashboardShell
      profile={ctx.profile}
      organizations={ctx.organizations}
      activeOrganization={ctx.activeOrganization}
      activeRole={ctx.activeRole}
      isConfigured={true}
    >
      {children}
    </DashboardShell>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<DashboardShellFallback />}>
      <AuthenticatedDashboardLayout>{children}</AuthenticatedDashboardLayout>
    </Suspense>
  );
}
