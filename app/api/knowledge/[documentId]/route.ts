import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  AuthError,
  recordAuditLog,
  requireOrgAccess,
} from "@/lib/security/auth-context";
import {
  deleteKnowledgeDocument,
  reprocessKnowledgeDocument,
} from "@/services/knowledge.service";
import { getClientIp } from "@/lib/security/rate-limit";

export async function GET(
  _request: Request,
  context: { params: Promise<{ documentId: string }> }
) {
  try {
    const ctx = await requireOrgAccess();
    const { documentId } = await context.params;
    const supabase = await createClient();

    const [{ data: document }, { data: chunks }] = await Promise.all([
      supabase
        .from("knowledge_documents")
        .select("*")
        .eq("id", documentId)
        .eq("organization_id", ctx.activeOrganization.id)
        .single(),
      supabase
        .from("knowledge_chunks")
        .select("id, chunk_index, content, token_count, created_at")
        .eq("document_id", documentId)
        .eq("organization_id", ctx.activeOrganization.id)
        .order("chunk_index", { ascending: true })
        .limit(30),
    ]);

    if (!document) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    return NextResponse.json({ document, chunks: chunks ?? [] });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ documentId: string }> }
) {
  try {
    const ctx = await requireOrgAccess({ allowedRoles: ["owner", "admin"] });
    const { documentId } = await context.params;
    const document = await reprocessKnowledgeDocument(
      ctx.activeOrganization.id,
      documentId
    );

    await recordAuditLog({
      organizationId: ctx.activeOrganization.id,
      actorUserId: ctx.user.id,
      action: "knowledge.reprocessed",
      resourceType: "knowledge_document",
      resourceId: documentId,
      details: { status: document.status, chunks: document.chunk_count },
      ipAddress: getClientIp(request.headers),
    });

    return NextResponse.json({ document });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Reprocess failed" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ documentId: string }> }
) {
  try {
    const ctx = await requireOrgAccess({ allowedRoles: ["owner", "admin"] });
    const { documentId } = await context.params;
    await deleteKnowledgeDocument(ctx.activeOrganization.id, documentId);

    await recordAuditLog({
      organizationId: ctx.activeOrganization.id,
      actorUserId: ctx.user.id,
      action: "knowledge.deleted",
      resourceType: "knowledge_document",
      resourceId: documentId,
      ipAddress: getClientIp(request.headers),
    });

    return NextResponse.json({ deleted: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Delete failed" },
      { status: 500 }
    );
  }
}
