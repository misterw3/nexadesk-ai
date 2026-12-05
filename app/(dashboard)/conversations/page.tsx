"use client";

import { useEffect, useState } from "react";
import {
  Bot,
  Globe,
  Loader2,
  MessageSquare,
  Search,
  Send,
  User,
  UserCheck,
} from "lucide-react";
import type { Conversation, Message } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { StatusBanner } from "@/components/ui/status-banner";
import { Skeleton } from "@/components/ui/skeleton";

export default function ConversationsPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedConv, setSelectedConv] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string>("");

  const [channelFilter, setChannelFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");

  const [loadingList, setLoadingList] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadList() {
    setLoadingList(true);
    try {
      const params = new URLSearchParams();
      if (channelFilter) params.set("channel", channelFilter);
      if (statusFilter) params.set("status", statusFilter);
      if (search.trim()) params.set("q", search.trim());

      const res = await fetch(`/api/conversations?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Unable to load conversations");
      } else {
        const list: Conversation[] = json.conversations || [];
        setConversations(list);
        setCurrentUserId(json.currentUserId || "");
        if (!selectedId && list.length > 0) {
          setSelectedId(list[0].id);
        }
      }
    } catch {
      setError("Network error loading conversations.");
    } finally {
      setLoadingList(false);
    }
  }

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (channelFilter) params.set("channel", channelFilter);
    if (statusFilter) params.set("status", statusFilter);
    fetch(`/api/conversations?${params.toString()}`)
      .then((r) => r.json().then((json) => ({ ok: r.ok, json })))
      .then(({ ok, json }) => {
        if (!active) return;
        if (!ok) {
          setError(json.error || "Unable to load conversations");
        } else {
          const list: Conversation[] = json.conversations || [];
          setConversations(list);
          setCurrentUserId(json.currentUserId || "");
          setSelectedId((prev) => prev || (list[0]?.id ?? null));
        }
        setLoadingList(false);
      })
      .catch(() => {
        if (!active) return;
        setError("Network error loading conversations.");
        setLoadingList(false);
      });
    return () => {
      active = false;
    };
  }, [channelFilter, statusFilter]);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    fetch(`/api/conversations/${selectedId}`)
      .then((r) => r.json().then((json) => ({ ok: r.ok, json })))
      .then(({ ok, json }) => {
        if (!active) return;
        if (ok) {
          setSelectedConv(json.conversation);
          setMessages(json.messages || []);
        }
        setLoadingThread(false);
      })
      .catch(() => {
        if (active) setLoadingThread(false);
      });
    return () => {
      active = false;
    };
  }, [selectedId]);

  async function handleUpdateConv(patch: Record<string, unknown>) {
    if (!selectedId) return;
    setUpdating(true);
    setError(null);
    try {
      const res = await fetch(`/api/conversations/${selectedId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to update conversation");
      } else {
        setSelectedConv((prev) => (prev ? { ...prev, ...json.conversation } : prev));
        setConversations((prev) =>
          prev.map((c) => (c.id === selectedId ? { ...c, ...json.conversation } : c))
        );
      }
    } finally {
      setUpdating(false);
    }
  }

  async function handleSendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId || !replyText.trim() || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/conversations/${selectedId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: replyText.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to send reply");
      } else {
        setReplyText("");
        setMessages((prev) => [...prev, json.message]);
        setSelectedConv((prev) =>
          prev ? { ...prev, human_handoff_active: true, assigned_to: currentUserId } : prev
        );
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Conversations</h1>
        <p className="text-sm text-zinc-400 mt-1">
          Unified inbox for Website and Telegram conversations with human
          takeover and AI resume controls.
        </p>
      </div>

      {error && <StatusBanner variant="error" message={error} />}

      {/* Filters */}
      <div className="flex flex-wrap gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
          <Input
            placeholder="Search messages..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") loadList();
            }}
          />
        </div>
        <Select
          value={channelFilter}
          onChange={(e) => setChannelFilter(e.target.value)}
          className="w-36"
        >
          <option value="">All Channels</option>
          <option value="website">Website</option>
          <option value="telegram">Telegram</option>
          <option value="whatsapp">WhatsApp</option>
        </Select>
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-36"
        >
          <option value="">All Statuses</option>
          <option value="open">Open</option>
          <option value="waiting">Waiting</option>
          <option value="resolved">Resolved</option>
        </Select>
        <Button variant="outline" onClick={loadList}>
          Refresh
        </Button>
      </div>

      {/* Split Pane */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[580px]">
        {/* Left: Conversation List */}
        <div className="lg:col-span-4 rounded-xl border border-zinc-800 bg-zinc-900/60 overflow-hidden flex flex-col">
          <div className="p-3 border-b border-zinc-800 text-xs font-medium text-zinc-400">
            Inbox ({conversations.length})
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-zinc-800/80 max-h-[560px]">
            {loadingList ? (
              <div className="p-4 space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : conversations.length === 0 ? (
              <div className="p-8 text-center text-zinc-500 space-y-2">
                <MessageSquare className="h-8 w-8 mx-auto text-zinc-600" />
                <p className="text-sm text-zinc-400">No conversations match</p>
              </div>
            ) : (
              conversations.map((conv) => {
                const label =
                  conv.contacts?.full_name ||
                  (conv.contacts?.telegram_username
                    ? `@${conv.contacts.telegram_username}`
                    : "Website Visitor");
                const isSelected = conv.id === selectedId;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => setSelectedId(conv.id)}
                    className={`w-full text-left p-3.5 transition ${
                      isSelected ? "bg-violet-600/15" : "hover:bg-zinc-800/50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-zinc-100 truncate">
                        {label}
                      </span>
                      <Badge variant="secondary" className="text-[10px] capitalize shrink-0">
                        {conv.channel === "telegram" ? (
                          <Send className="mr-1 h-2.5 w-2.5" />
                        ) : (
                          <Globe className="mr-1 h-2.5 w-2.5" />
                        )}
                        {conv.channel}
                      </Badge>
                    </div>
                    <p className="text-xs text-zinc-400 truncate mt-1">
                      {conv.last_message_preview || "No messages"}
                    </p>
                    <div className="flex items-center gap-2 mt-2">
                      <Badge variant="outline" className="text-[10px] capitalize">
                        {conv.status}
                      </Badge>
                      {conv.human_handoff_active && (
                        <Badge className="text-[10px] bg-amber-500/20 text-amber-300 border-amber-500/30">
                          Human Active
                        </Badge>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Active Thread */}
        <div className="lg:col-span-8 rounded-xl border border-zinc-800 bg-zinc-900/60 flex flex-col overflow-hidden">
          {!selectedConv ? (
            <div className="flex-1 flex flex-col items-center justify-center text-zinc-500 p-8">
              <MessageSquare className="h-10 w-10 text-zinc-700 mb-2" />
              <p className="text-sm">Select a conversation to view history</p>
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="p-4 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-medium text-zinc-100">
                      {selectedConv.contacts?.full_name ||
                        (selectedConv.contacts?.telegram_username
                          ? `@${selectedConv.contacts.telegram_username}`
                          : "Website Visitor")}
                    </h2>
                    <Badge variant="secondary" className="text-xs capitalize">
                      {selectedConv.channel}
                    </Badge>
                  </div>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    {selectedConv.contacts?.email ||
                      selectedConv.contacts?.phone ||
                      selectedConv.external_chat_id ||
                      "No contact info yet"}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Select
                    value={selectedConv.status}
                    onChange={(e) =>
                      handleUpdateConv({ status: e.target.value })
                    }
                    disabled={updating}
                    className="w-28 h-8 text-xs"
                  >
                    <option value="open">Open</option>
                    <option value="waiting">Waiting</option>
                    <option value="resolved">Resolved</option>
                  </Select>

                  {selectedConv.human_handoff_active ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        handleUpdateConv({ human_handoff_active: false })
                      }
                      disabled={updating}
                      className="border-emerald-500/40 text-emerald-300"
                    >
                      <Bot className="mr-1.5 h-3.5 w-3.5" />
                      Resume AI
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        handleUpdateConv({
                          human_handoff_active: true,
                          assigned_to: currentUserId || null,
                        })
                      }
                      disabled={updating}
                      className="border-amber-500/40 text-amber-300"
                    >
                      <UserCheck className="mr-1.5 h-3.5 w-3.5" />
                      Take Over (Human)
                    </Button>
                  )}
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[420px]">
                {loadingThread ? (
                  <Skeleton className="h-32 w-full" />
                ) : (
                  messages.map((m) => {
                    const isCustomer = m.sender_type === "customer";
                    const isHuman = m.sender_type === "human_agent";
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${
                          isCustomer ? "items-start" : "items-end"
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 mb-1">
                          {isCustomer ? (
                            <User className="h-3 w-3" />
                          ) : isHuman ? (
                            <UserCheck className="h-3 w-3 text-amber-400" />
                          ) : (
                            <Bot className="h-3 w-3 text-violet-400" />
                          )}
                          <span className="capitalize">
                            {m.sender_type.replace("_", " ")}
                          </span>
                        </div>
                        <div
                          className={`max-w-[82%] rounded-xl px-3.5 py-2.5 text-sm whitespace-pre-wrap ${
                            isCustomer
                              ? "bg-zinc-800 text-zinc-100"
                              : isHuman
                                ? "bg-amber-600/20 border border-amber-500/30 text-amber-100"
                                : "bg-violet-600 text-white"
                          }`}
                        >
                          {m.content}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Human Reply Composer */}
              <form
                onSubmit={handleSendReply}
                className="p-3 border-t border-zinc-800 flex gap-2 bg-zinc-950/50"
              >
                <Input
                  placeholder={
                    selectedConv.channel === "telegram"
                      ? "Reply as human agent (delivered directly to Telegram)..."
                      : "Reply as human agent (pauses AI automatically)..."
                  }
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  disabled={sending}
                />
                <Button type="submit" disabled={sending || !replyText.trim()}>
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
