"use client";

import { useEffect, useState } from "react";
import { Loader2, Plus, UserCheck, Users } from "lucide-react";
import type { Contact, Lead, LeadStatus } from "@/types/database";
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

const LEAD_STATUSES: LeadStatus[] = [
  "new",
  "contacted",
  "qualified",
  "converted",
  "lost",
];

export default function ContactsLeadsPage() {
  const [tab, setTab] = useState<"leads" | "contacts">("leads");
  const [leads, setLeads] = useState<Lead[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Add lead form
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [interest, setInterest] = useState("");
  const [creating, setCreating] = useState(false);

  async function loadAll() {
    setLoading(true);
    try {
      const leadUrl = statusFilter
        ? `/api/leads?status=${statusFilter}`
        : "/api/leads";
      const [leadsRes, contactsRes] = await Promise.all([
        fetch(leadUrl),
        fetch("/api/contacts"),
      ]);
      const leadsJson = await leadsRes.json();
      const contactsJson = await contactsRes.json();
      if (!leadsRes.ok) {
        setError(leadsJson.error || "Unable to load leads");
      } else {
        setLeads(leadsJson.leads || []);
      }
      if (contactsRes.ok) {
        setContacts(contactsJson.contacts || []);
      }
    } catch {
      setError("Network error loading CRM data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    const leadUrl = statusFilter
      ? `/api/leads?status=${statusFilter}`
      : "/api/leads";
    Promise.all([fetch(leadUrl), fetch("/api/contacts")])
      .then(async ([leadsRes, contactsRes]) => {
        const leadsJson = await leadsRes.json();
        const contactsJson = await contactsRes.json();
        if (!active) return;
        if (!leadsRes.ok) {
          setError(leadsJson.error || "Unable to load leads");
        } else {
          setLeads(leadsJson.leads || []);
        }
        if (contactsRes.ok) {
          setContacts(contactsJson.contacts || []);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError("Network error loading CRM data.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter]);

  async function handleCreateLead(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name || null,
          email: email || null,
          phone: phone || null,
          interest: interest || null,
          status: "new",
          source_channel: "website",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to create lead");
      } else {
        setSuccess("Lead added.");
        setName("");
        setEmail("");
        setPhone("");
        setInterest("");
        await loadAll();
      }
    } finally {
      setCreating(false);
    }
  }

  async function handleStatusChange(leadId: string, nextStatus: LeadStatus) {
    const res = await fetch(`/api/leads/${leadId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      setLeads((prev) =>
        prev.map((l) => (l.id === leadId ? { ...l, status: nextStatus } : l))
      );
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-52" />
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Contacts &amp; Leads
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            CRM-lite tracking prospects captured automatically by your AI
            assistant across Website and Telegram.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant={tab === "leads" ? "default" : "outline"}
            size="sm"
            onClick={() => setTab("leads")}
          >
            <UserCheck className="mr-1.5 h-4 w-4" />
            Leads ({leads.length})
          </Button>
          <Button
            variant={tab === "contacts" ? "default" : "outline"}
            size="sm"
            onClick={() => setTab("contacts")}
          >
            <Users className="mr-1.5 h-4 w-4" />
            Contacts ({contacts.length})
          </Button>
        </div>
      </div>

      {error && <StatusBanner variant="error" message={error} />}
      {success && <StatusBanner variant="success" message={success} />}

      {tab === "leads" ? (
        <div className="space-y-6">
          <Card className="border-zinc-800 bg-zinc-900/60">
            <CardHeader>
              <CardTitle className="text-base">Add Lead Manually</CardTitle>
              <CardDescription>
                AI also creates leads automatically when visitors share buying
                interest.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handleCreateLead}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
              >
                <div className="space-y-1">
                  <Label htmlFor="lName">Name</Label>
                  <Input
                    id="lName"
                    placeholder="Customer name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="lEmail">Email</Label>
                  <Input
                    id="lEmail"
                    type="email"
                    placeholder="email@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="lPhone">Phone</Label>
                  <Input
                    id="lPhone"
                    placeholder="+62..."
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="lInterest">Interest / Product</Label>
                  <Input
                    id="lInterest"
                    placeholder="e.g., 3BR Unit / Enterprise Plan"
                    value={interest}
                    onChange={(e) => setInterest(e.target.value)}
                  />
                </div>
                <Button type="submit" disabled={creating}>
                  {creating ? (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="mr-1.5 h-4 w-4" />
                  )}
                  Add Lead
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="border-zinc-800 bg-zinc-900/60">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-base">Lead Pipeline</CardTitle>
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-40"
              >
                <option value="">All Statuses</option>
                {LEAD_STATUSES.map((s) => (
                  <option key={s} value={s} className="capitalize">
                    {s}
                  </option>
                ))}
              </Select>
            </CardHeader>
            <CardContent>
              {leads.length === 0 ? (
                <div className="rounded-lg border border-dashed border-zinc-800 py-10 text-center text-sm text-zinc-500">
                  No leads captured yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="border-b border-zinc-800 text-xs text-zinc-400">
                      <tr>
                        <th className="py-2.5 text-left font-medium">Customer</th>
                        <th className="py-2.5 text-left font-medium">Contact</th>
                        <th className="py-2.5 text-left font-medium">Interest</th>
                        <th className="py-2.5 text-left font-medium">Channel</th>
                        <th className="py-2.5 text-left font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/80">
                      {leads.map((lead) => (
                        <tr key={lead.id}>
                          <td className="py-3 font-medium text-zinc-100">
                            {lead.name || "Unnamed Lead"}
                          </td>
                          <td className="py-3 text-xs text-zinc-400">
                            <div>{lead.email || "—"}</div>
                            <div>{lead.phone || ""}</div>
                          </td>
                          <td className="py-3 text-xs text-zinc-300 max-w-xs truncate">
                            {lead.interest || "—"}
                          </td>
                          <td className="py-3">
                            <Badge variant="secondary" className="text-[11px] capitalize">
                              {lead.source_channel}
                            </Badge>
                          </td>
                          <td className="py-3">
                            <Select
                              value={lead.status}
                              onChange={(e) =>
                                handleStatusChange(
                                  lead.id,
                                  e.target.value as LeadStatus
                                )
                              }
                              className="h-8 w-32 text-xs capitalize"
                            >
                              {LEAD_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </Select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card className="border-zinc-800 bg-zinc-900/60">
          <CardHeader>
            <CardTitle className="text-base">Customer Contacts</CardTitle>
          </CardHeader>
          <CardContent>
            {contacts.length === 0 ? (
              <div className="rounded-lg border border-dashed border-zinc-800 py-10 text-center text-sm text-zinc-500">
                No contacts yet. Contacts are created automatically when visitors
                message your Website widget or Telegram bot.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-zinc-800 text-xs text-zinc-400">
                    <tr>
                      <th className="py-2.5 text-left font-medium">Name</th>
                      <th className="py-2.5 text-left font-medium">Email / Phone</th>
                      <th className="py-2.5 text-left font-medium">Telegram</th>
                      <th className="py-2.5 text-left font-medium">Channel</th>
                      <th className="py-2.5 text-left font-medium">Created</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/80">
                    {contacts.map((c) => (
                      <tr key={c.id}>
                        <td className="py-3 font-medium text-zinc-100">
                          {c.full_name || "Visitor"}
                        </td>
                        <td className="py-3 text-xs text-zinc-400">
                          <div>{c.email || "—"}</div>
                          <div>{c.phone || ""}</div>
                        </td>
                        <td className="py-3 text-xs text-sky-400">
                          {c.telegram_username
                            ? `@${c.telegram_username}`
                            : c.telegram_user_id || "—"}
                        </td>
                        <td className="py-3">
                          <Badge variant="secondary" className="text-[11px] capitalize">
                            {c.source_channel}
                          </Badge>
                        </td>
                        <td className="py-3 text-xs text-zinc-500">
                          {new Date(c.created_at).toLocaleDateString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
