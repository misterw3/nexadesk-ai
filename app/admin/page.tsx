"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Building2, Shield, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatusBanner } from "@/components/ui/status-banner";
import { Skeleton } from "@/components/ui/skeleton";

interface AdminOverview {
  organizations: Array<{ id: string; name: string; slug: string; category: string; created_at: string }>;
  users: Array<{ id: string; email: string; full_name: string | null; is_super_admin: boolean; created_at: string }>;
  subscriptions: Array<{
    id: string;
    status: string;
    organizations?: { name: string } | null;
    subscription_plans?: { name: string; code: string } | null;
  }>;
  auditLogs: Array<{
    id: string;
    action: string;
    resource_type: string;
    created_at: string;
    ip_address: string | null;
  }>;
  platformUsage: {
    totalOrganizations: number;
    totalUsers: number;
    totalAiTokens: number;
    totalUsageEvents: number;
  };
  health: Record<string, boolean>;
}

export default function AdminPage() {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/admin/overview");
        const json = await res.json();
        if (!res.ok) {
          setError(
            json.error || "Forbidden: Super-admin privileges required."
          );
        } else {
          setData(json);
        }
      } catch {
        setError("Network error loading admin panel.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-6 lg:p-10">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                Super-Admin Control Panel
              </h1>
              <p className="text-sm text-zinc-400">
                Server-verified platform governance, organizations, health, and
                audit logs.
              </p>
            </div>
          </div>
          <Link href="/dashboard">
            <Button variant="outline" size="sm">
              <ArrowLeft className="mr-1.5 h-4 w-4" />
              Back to Workspace
            </Button>
          </Link>
        </div>

        {loading && (
          <div className="space-y-4">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-80 w-full" />
          </div>
        )}

        {error && <StatusBanner variant="error" title="Access Denied" message={error} />}

        {data && (
          <>
            {/* Platform KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="border-zinc-800 bg-zinc-900/60">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs text-zinc-400">
                    Organizations
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-2xl font-semibold">
                  {data.platformUsage.totalOrganizations}
                </CardContent>
              </Card>
              <Card className="border-zinc-800 bg-zinc-900/60">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs text-zinc-400">Users</CardTitle>
                </CardHeader>
                <CardContent className="text-2xl font-semibold">
                  {data.platformUsage.totalUsers}
                </CardContent>
              </Card>
              <Card className="border-zinc-800 bg-zinc-900/60">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs text-zinc-400">
                    Platform AI Tokens
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-2xl font-semibold">
                  {data.platformUsage.totalAiTokens.toLocaleString()}
                </CardContent>
              </Card>
              <Card className="border-zinc-800 bg-zinc-900/60">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs text-zinc-400">
                    Usage Events
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-2xl font-semibold">
                  {data.platformUsage.totalUsageEvents.toLocaleString()}
                </CardContent>
              </Card>
            </div>

            {/* System Health */}
            <Card className="border-zinc-800 bg-zinc-900/60">
              <CardHeader>
                <CardTitle className="text-base">System Health</CardTitle>
                <CardDescription>
                  Server integration readiness flags
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {Object.entries(data.health).map(([key, ok]) => (
                  <Badge
                    key={key}
                    variant="outline"
                    className={
                      ok
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                        : "border-zinc-700 text-zinc-400"
                    }
                  >
                    {key}: {ok ? "Ready" : "Not configured"}
                  </Badge>
                ))}
              </CardContent>
            </Card>

            {/* Organizations & Users */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="border-zinc-800 bg-zinc-900/60">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-violet-400" />
                    Organizations ({data.organizations.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="divide-y divide-zinc-800 max-h-80 overflow-y-auto">
                  {data.organizations.map((org) => (
                    <div
                      key={org.id}
                      className="py-2.5 flex items-center justify-between text-sm"
                    >
                      <div>
                        <p className="font-medium text-zinc-100">{org.name}</p>
                        <p className="text-xs text-zinc-500">{org.slug}</p>
                      </div>
                      <Badge variant="secondary" className="text-[11px] capitalize">
                        {org.category.replace(/_/g, " ")}
                      </Badge>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card className="border-zinc-800 bg-zinc-900/60">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Users className="h-4 w-4 text-indigo-400" />
                    Users ({data.users.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="divide-y divide-zinc-800 max-h-80 overflow-y-auto">
                  {data.users.map((u) => (
                    <div
                      key={u.id}
                      className="py-2.5 flex items-center justify-between text-sm"
                    >
                      <div>
                        <p className="font-medium text-zinc-100">
                          {u.full_name || u.email}
                        </p>
                        <p className="text-xs text-zinc-500">{u.email}</p>
                      </div>
                      {u.is_super_admin && (
                        <Badge className="bg-amber-500/20 text-amber-300 border-amber-500/30">
                          Super Admin
                        </Badge>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            {/* Audit Logs */}
            <Card className="border-zinc-800 bg-zinc-900/60">
              <CardHeader>
                <CardTitle className="text-base">Recent Audit Logs</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                {data.auditLogs.length === 0 ? (
                  <p className="text-sm text-zinc-500 py-6 text-center">
                    No audit events recorded yet.
                  </p>
                ) : (
                  <table className="w-full text-xs">
                    <thead className="border-b border-zinc-800 text-zinc-400">
                      <tr>
                        <th className="py-2 text-left">Action</th>
                        <th className="py-2 text-left">Resource</th>
                        <th className="py-2 text-left">IP</th>
                        <th className="py-2 text-left">Timestamp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/80">
                      {data.auditLogs.map((log) => (
                        <tr key={log.id}>
                          <td className="py-2 font-mono text-violet-300">
                            {log.action}
                          </td>
                          <td className="py-2 text-zinc-300">
                            {log.resource_type}
                          </td>
                          <td className="py-2 text-zinc-500">
                            {log.ip_address || "—"}
                          </td>
                          <td className="py-2 text-zinc-500">
                            {new Date(log.created_at).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
