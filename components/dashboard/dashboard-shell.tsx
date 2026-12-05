"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  Bot,
  CreditCard,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  MessageSquare,
  Plus,
  Send,
  Settings,
  Shield,
  User,
  Users,
  UserCheck,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Organization, OrganizationRole, Profile } from "@/types/database";
import { signOutAction, switchOrganizationAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BrandMark } from "@/components/brand/official-logos";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Ringkasan", icon: LayoutDashboard },
  { href: "/chatbots", label: "AI Chatbot", icon: Bot },
  { href: "/conversations", label: "Percakapan", icon: MessageSquare },
  { href: "/knowledge", label: "Basis Pengetahuan", icon: BookOpen },
  { href: "/widget", label: "Widget Website", icon: Globe },
  { href: "/telegram", label: "Integrasi Telegram", icon: Send },
  { href: "/whatsapp", label: "WhatsApp Cloud", icon: MessageCircle },
  { href: "/contacts", label: "Kontak & Prospek", icon: UserCheck },
  { href: "/analytics", label: "Analitik", icon: BarChart3 },
  { href: "/team", label: "Tim", icon: Users },
  { href: "/subscription", label: "Langganan", icon: CreditCard },
  { href: "/settings", label: "Pengaturan", icon: Settings },
  { href: "/profile", label: "Profil", icon: User },
];

interface DashboardShellProps {
  children: React.ReactNode;
  profile: Profile | null;
  organizations: Array<{ organization: Organization; role: OrganizationRole }>;
  activeOrganization: Organization | null;
  activeRole: OrganizationRole | null;
  isConfigured: boolean;
}

export function DashboardShell({
  children,
  profile,
  organizations,
  activeOrganization,
  activeRole,
  isConfigured,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleOrgChange(orgId: string) {
    if (orgId === "__new__") {
      router.push("/onboarding");
      return;
    }
    await switchOrganizationAction(orgId);
    router.refresh();
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#07080f] border-r border-white/[0.07]">
      <div className="flex h-16 items-center justify-between px-4 border-b border-white/[0.06]">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <BrandMark className="h-9 w-9" />
          <span className="font-bold tracking-tight text-white">
            NexaDesk{" "}
            <span className="bg-gradient-to-r from-[#a855f7] to-[#38bdf8] bg-clip-text text-transparent">
              AI
            </span>
          </span>
        </Link>
        <button
          type="button"
          className="lg:hidden text-slate-400 hover:text-white p-1"
          onClick={() => setMobileOpen(false)}
          aria-label="Tutup menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="p-3.5 border-b border-white/[0.06]">
        <label className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500 block mb-2">
          Workspace Bisnis
        </label>
        {organizations.length > 0 ? (
          <select
            aria-label="Organisasi Aktif"
            value={activeOrganization?.id ?? ""}
            onChange={(e) => handleOrgChange(e.target.value)}
            className="w-full rounded-xl border border-white/[0.09] bg-[#0e101c] px-3 py-2 text-sm text-slate-100 focus:border-violet-500 focus:outline-none transition-colors"
          >
            {organizations.map((item) => (
              <option key={item.organization.id} value={item.organization.id}>
                {item.organization.name} ({item.role})
              </option>
            ))}
            <option value="__new__">+ Buat Organisasi Baru</option>
          </select>
        ) : (
          <Link href="/onboarding">
            <Button
              size="sm"
              variant="outline"
              className="w-full justify-start border-white/10 bg-white/[0.03]"
            >
              <Plus className="mr-1.5 h-3.5 w-3.5 text-[#26A5E4]" />
              Buat Organisasi
            </Button>
          </Link>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-3.5 py-5 space-y-1.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-all",
                active
                  ? "bg-gradient-to-r from-[#26A5E4]/18 via-indigo-500/18 to-violet-500/15 text-white border border-violet-400/35 shadow-[0_0_24px_-10px_rgba(168,85,247,0.65)]"
                  : "text-slate-400 border border-transparent hover:bg-white/[0.04] hover:text-slate-100"
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0",
                  active ? "text-[#5bc0f0]" : "text-slate-500"
                )}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}

        {profile?.is_super_admin && (
          <Link
            href="/admin"
            onClick={() => setMobileOpen(false)}
            className={cn(
              "mt-4 flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-all border",
              pathname.startsWith("/admin")
                ? "bg-amber-500/15 text-amber-200 border-amber-500/35"
                : "text-amber-400/80 border-transparent hover:bg-white/[0.04] hover:text-amber-300"
            )}
          >
            <Shield className="h-4 w-4 shrink-0" />
            <span>Super Admin</span>
          </Link>
        )}
      </nav>

      <div className="border-t border-white/[0.06] p-3.5 flex items-center justify-between gap-2 bg-[#06070d]">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-slate-100">
            {profile?.full_name || profile?.email || "Belum masuk"}
          </p>
          <p className="truncate text-[11px] text-slate-500 capitalize">
            {activeRole ? `Peran: ${activeRole}` : "Setup environment"}
          </p>
        </div>
        {profile && (
          <form action={signOutAction}>
            <Button
              type="submit"
              variant="ghost"
              size="icon"
              title="Keluar"
              aria-label="Keluar"
              className="hover:bg-white/[0.06]"
            >
              <LogOut className="h-4 w-4 text-slate-400" />
            </Button>
          </form>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#05060c] text-slate-100 flex">
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full">{sidebarContent}</div>
          <div
            className="flex-1 bg-black/75 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0 relative">
        <div className="pointer-events-none fixed inset-0 lg:left-64 bg-enterprise-grid opacity-40" />

        <header className="sticky top-0 z-30 h-16 border-b border-white/[0.07] bg-[#05060c]/85 backdrop-blur-xl flex items-center justify-between px-4 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="lg:hidden text-slate-400 hover:text-white p-1"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2.5">
              <span className="text-sm font-semibold text-white">
                {activeOrganization?.name || "Setup Workspace"}
              </span>
              {activeOrganization && (
                <Badge
                  variant="outline"
                  className="border-white/10 bg-white/[0.04] text-slate-300 text-[11px] capitalize"
                >
                  {activeOrganization.category.replace(/_/g, " ")}
                </Badge>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {!isConfigured && (
              <Badge
                variant="outline"
                className="border-amber-500/40 bg-amber-500/10 text-amber-300 text-xs"
              >
                Env belum diatur
              </Badge>
            )}
            <Link
              href="/chatbots"
              className="btn-brand-gradient hidden sm:inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold text-white"
            >
              <Bot className="h-3.5 w-3.5" />
              Uji AI
            </Link>
          </div>
        </header>

        <main className="relative z-10 flex-1 p-6 sm:p-8 lg:p-10 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
