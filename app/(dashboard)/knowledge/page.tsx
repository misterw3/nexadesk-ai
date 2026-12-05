"use client";

import { useEffect, useState } from "react";
import {
  BookOpen,
  FileText,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import type { KnowledgeDocument } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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

export default function KnowledgePage() {
  const [documents, setDocuments] = useState<KnowledgeDocument[]>([]);
  const [role, setRole] = useState("member");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [reprocessingId, setReprocessingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // File upload state
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);

  // Quick note state
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");

  // Semantic search test
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<
    Array<{ id: string; document_title: string; content: string; similarity: number }>
  >([]);

  async function loadDocuments() {
    try {
      const res = await fetch("/api/knowledge");
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to load knowledge documents.");
      } else {
        setDocuments(json.documents || []);
        setRole(json.role || "member");
      }
    } catch {
      setError("Network error while loading knowledge base.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    fetch("/api/knowledge")
      .then((r) => r.json().then((json) => ({ ok: r.ok, json })))
      .then(({ ok, json }) => {
        if (!active) return;
        if (!ok) {
          setError(json.error || "Failed to load knowledge documents.");
        } else {
          setDocuments(json.documents || []);
          setRole(json.role || "member");
        }
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError("Network error while loading knowledge base.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleFileUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setError(null);
    setSuccess(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("title", title.trim() || file.name);
      const res = await fetch("/api/knowledge", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Upload failed");
      } else {
        setSuccess(
          `Uploaded "${json.document.title}" (${json.document.chunk_count} chunks, status: ${json.document.status}).`
        );
        setTitle("");
        setFile(null);
        await loadDocuments();
      }
    } catch {
      setError("Network error during upload.");
    } finally {
      setUploading(false);
    }
  }

  async function handleQuickNote(e: React.FormEvent) {
    e.preventDefault();
    if (!noteTitle.trim() || noteContent.trim().length < 10) return;
    setUploading(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/knowledge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: noteTitle, content: noteContent }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save knowledge note");
      } else {
        setSuccess(
          `Saved "${json.document.title}" (${json.document.chunk_count} chunks).`
        );
        setNoteTitle("");
        setNoteContent("");
        await loadDocuments();
      }
    } catch {
      setError("Network error.");
    } finally {
      setUploading(false);
    }
  }

  async function handleReprocess(id: string) {
    setReprocessingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/knowledge/${id}`, { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Reprocessing failed");
      } else {
        setSuccess(`Reprocessed "${json.document.title}".`);
        await loadDocuments();
      }
    } finally {
      setReprocessingId(null);
    }
  }

  async function handleDelete(id: string) {
    setError(null);
    const res = await fetch(`/api/knowledge/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const json = await res.json();
      setError(json.error || "Delete failed");
    } else {
      setSuccess("Document deleted.");
      await loadDocuments();
    }
  }

  async function handleSemanticSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/knowledge?mode=semantic&q=${encodeURIComponent(searchQuery.trim())}`
      );
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Search failed");
      } else {
        setSearchResults(json.chunks || []);
      }
    } finally {
      setSearching(false);
    }
  }

  const canManage = role === "owner" || role === "admin";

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
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Knowledge Base</h1>
        <p className="text-sm text-zinc-400 mt-1">
          Upload PDF, DOCX, TXT, CSV, or Markdown documents. Files are stored
          privately, chunked, and indexed with pgvector strictly for your
          organization.
        </p>
      </div>

      {error && <StatusBanner variant="error" message={error} />}
      {success && <StatusBanner variant="success" message={success} />}

      {canManage && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="border-zinc-800 bg-zinc-900/60">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Upload className="h-4 w-4 text-violet-400" />
                Upload Document
              </CardTitle>
              <CardDescription>
                Supported: .pdf, .docx, .txt, .csv, .md (max 10 MB)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleFileUpload} className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="docTitle">Document Title</Label>
                  <Input
                    id="docTitle"
                    placeholder="e.g., 2026 Product Catalog & Pricing"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="docFile">File</Label>
                  <Input
                    id="docFile"
                    type="file"
                    accept=".pdf,.docx,.txt,.csv,.md,.markdown"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    required
                  />
                </div>
                <Button type="submit" disabled={uploading || !file}>
                  {uploading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Upload &amp; Index
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="border-zinc-800 bg-zinc-900/60">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="h-4 w-4 text-indigo-400" />
                Quick Add FAQ / Text
              </CardTitle>
              <CardDescription>
                Paste policies, pricing tables, or FAQs directly as Markdown.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleQuickNote} className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="noteTitle">Title</Label>
                  <Input
                    id="noteTitle"
                    placeholder="e.g., Shipping & Refund Policy"
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="noteContent">Content</Label>
                  <Textarea
                    id="noteContent"
                    rows={3}
                    placeholder="Paste verified business details..."
                    value={noteContent}
                    onChange={(e) => setNoteContent(e.target.value)}
                    required
                  />
                </div>
                <Button
                  type="submit"
                  variant="secondary"
                  disabled={uploading || !noteTitle.trim() || noteContent.trim().length < 10}
                >
                  Save &amp; Index
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Semantic Retrieval Test */}
      <Card className="border-zinc-800 bg-zinc-900/60">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Search className="h-4 w-4 text-violet-400" />
            Test Knowledge Search (RAG)
          </CardTitle>
          <CardDescription>
            Verify which chunks your AI retrieves for a customer question.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSemanticSearch} className="flex gap-2">
            <Input
              placeholder="e.g., Berapa harga paket premium? / What is the refund policy?"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <Button type="submit" disabled={searching || !searchQuery.trim()}>
              {searching ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Search"
              )}
            </Button>
          </form>

          {searchResults.length > 0 && (
            <div className="space-y-2.5">
              {searchResults.map((chunk) => (
                <div
                  key={chunk.id}
                  className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3 space-y-1"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-violet-300">
                      {chunk.document_title}
                    </span>
                    <Badge variant="outline" className="text-[10px]">
                      {(chunk.similarity * 100).toFixed(0)}% match
                    </Badge>
                  </div>
                  <p className="text-xs text-zinc-300 whitespace-pre-wrap">
                    {chunk.content}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Documents List */}
      <Card className="border-zinc-800 bg-zinc-900/60">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-violet-400" />
            Uploaded Documents ({documents.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {documents.length === 0 ? (
            <div className="rounded-lg border border-dashed border-zinc-800 py-10 text-center space-y-2">
              <BookOpen className="h-8 w-8 text-zinc-600 mx-auto" />
              <p className="text-sm font-medium text-zinc-300">
                No documents uploaded yet
              </p>
              <p className="text-xs text-zinc-500">
                Upload your first business document above to ground AI answers.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-zinc-800">
              {documents.map((doc) => (
                <div
                  key={doc.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-zinc-100">
                        {doc.title}
                      </span>
                      <Badge
                        variant="outline"
                        className={
                          doc.status === "indexed"
                            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300 text-[11px]"
                            : doc.status === "failed"
                              ? "border-red-500/40 bg-red-500/10 text-red-300 text-[11px]"
                              : "border-amber-500/40 bg-amber-500/10 text-amber-300 text-[11px]"
                        }
                      >
                        {doc.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-zinc-500">
                      {doc.file_name} · {(doc.file_size / 1024).toFixed(1)} KB ·{" "}
                      {doc.chunk_count} chunks
                    </p>
                    {doc.error_message && (
                      <p className="text-xs text-amber-400">{doc.error_message}</p>
                    )}
                  </div>
                  {canManage && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleReprocess(doc.id)}
                        disabled={reprocessingId === doc.id}
                      >
                        {reprocessingId === doc.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="h-3.5 w-3.5" />
                        )}
                        <span className="ml-1.5">Reprocess</span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(doc.id)}
                        title="Delete document"
                      >
                        <Trash2 className="h-4 w-4 text-red-400" />
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
