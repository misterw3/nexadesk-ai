"use client";

import { useEffect, useState } from "react";
import { Loader2, Trash2, UserPlus, Users } from "lucide-react";
import type { OrganizationMember } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatusBanner } from "@/components/ui/status-banner";
import { Skeleton } from "@/components/ui/skeleton";

export default function TeamPage() {
  const [members, setMembers] = useState<OrganizationMember[]>([]);
  const [currentRole, setCurrentRole] = useState<string>("member");
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"admin" | "member">("member");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function loadMembers() {
    try {
      const res = await fetch("/api/organizations/members");
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Unable to load team members.");
      } else {
        setMembers(json.members || []);
        setCurrentRole(json.currentRole || "member");
      }
    } catch {
      setError("Failed to fetch team members.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    fetch("/api/organizations/members")
      .then((r) => r.json().then((json) => ({ ok: r.ok, json })))
      .then(({ ok, json }) => {
        if (!active) return;
        if (!ok) {
          setError(json.error || "Unable to load team members.");
        } else {
          setMembers(json.members || []);
          setCurrentRole(json.currentRole || "member");
        }
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError("Failed to fetch team members.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setAdding(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/organizations/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, role }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to add team member.");
      } else {
        setSuccess(`Added ${email} as ${role}.`);
        setEmail("");
        await loadMembers();
      }
    } catch {
      setError("Network error.");
    } finally {
      setAdding(false);
    }
  }

  async function handleRemove(memberId: string) {
    setError(null);
    const res = await fetch(`/api/organizations/members?memberId=${memberId}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "Failed to remove member");
    } else {
      setSuccess("Team member removed.");
      await loadMembers();
    }
  }

  const canManage = currentRole === "owner" || currentRole === "admin";

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Team &amp; Roles</h1>
        <p className="text-sm text-zinc-400 mt-1">
          Manage organization access with Role-Based Access Control (Owner,
          Admin, Member).
        </p>
      </div>

      {error && <StatusBanner variant="error" message={error} />}
      {success && <StatusBanner variant="success" message={success} />}

      {canManage && (
        <Card className="border-zinc-800 bg-zinc-900/60">
          <CardHeader>
            <CardTitle className="text-base">Add Team Member</CardTitle>
            <CardDescription>
              Add an existing registered user to this organization workspace.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleAdd}
              className="flex flex-col sm:flex-row gap-3 items-end"
            >
              <div className="flex-1 w-full space-y-1.5">
                <Label htmlFor="memberEmail">User Email</Label>
                <Input
                  id="memberEmail"
                  type="email"
                  placeholder="teammate@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="w-full sm:w-40 space-y-1.5">
                <Label htmlFor="memberRole">Role</Label>
                <Select
                  id="memberRole"
                  value={role}
                  onChange={(e) =>
                    setRole(e.target.value as "admin" | "member")
                  }
                >
                  <option value="member">Member</option>
                  <option value="admin">Admin</option>
                </Select>
              </div>
              <Button type="submit" disabled={adding}>
                {adding ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <UserPlus className="mr-2 h-4 w-4" />
                )}
                Add Member
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card className="border-zinc-800 bg-zinc-900/60">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Users className="h-4 w-4 text-violet-400" />
            Members ({members.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {members.length === 0 ? (
            <p className="text-sm text-zinc-500 py-6 text-center">
              No team members found.
            </p>
          ) : (
            <div className="divide-y divide-zinc-800">
              {members.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between py-3 gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-zinc-100 truncate">
                      {m.profiles?.full_name || m.profiles?.email || m.user_id}
                    </p>
                    <p className="text-xs text-zinc-400 truncate">
                      {m.profiles?.email}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="capitalize">
                      {m.role}
                    </Badge>
                    {canManage && m.role !== "owner" && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemove(m.id)}
                        title="Remove member"
                      >
                        <Trash2 className="h-4 w-4 text-red-400" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
