import { NextResponse } from "next/server";
import {
  AuthError,
  recordAuditLog,
  requireOrgAccess,
} from "@/lib/security/auth-context";
import {
  listKnowledgeDocuments,
  searchOrganizationKnowledge,
  uploadAndIndexDocument,
} from "@/services/knowledge.service";
import { enforceDocumentLimit } from "@/services/subscription.service";
import { getClientIp } from "@/lib/security/rate-limit";

export async function GET(request: Request) {
  try {
    const ctx = await requireOrgAccess();
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q") || undefined;
    const mode = searchParams.get("mode");

    if (mode === "semantic" && q) {
      const chunks = await searchOrganizationKnowledge({
        organizationId: ctx.activeOrganization.id,
        query: q,
        limit: 8,
      });
      return NextResponse.json({ chunks });
    }

    const documents = await listKnowledgeDocuments(ctx.activeOrganization.id, q);
    return NextResponse.json({ documents, role: ctx.activeRole });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch knowledge" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireOrgAccess({ allowedRoles: ["owner", "admin"] });

    const limitCheck = await enforceDocumentLimit(ctx.activeOrganization.id);
    if (!limitCheck.allowed) {
      return NextResponse.json({ error: limitCheck.reason }, { status: 403 });
    }

    const contentType = request.headers.get("content-type") || "";
    let title = "";
    let fileName = "";
    let mimeType = "text/plain";
    let chatbotId: string | null = null;
    let buffer: Buffer;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      title = String(formData.get("title") || "").trim();
      const botField = formData.get("chatbotId");
      chatbotId = botField ? String(botField) : null;

      if (!(file instanceof File)) {
        return NextResponse.json(
          { error: "File upload is required" },
          { status: 400 }
        );
      }

      fileName = file.name;
      mimeType = file.type || "application/octet-stream";
      const arrayBuffer = await file.arrayBuffer();
      buffer = Buffer.from(arrayBuffer);
    } else {
      const body = await request.json();
      title = String(body.title || "").trim();
      const text = String(body.content || "").trim();
      chatbotId = body.chatbotId ? String(body.chatbotId) : null;

      if (!title || text.length < 10) {
        return NextResponse.json(
          { error: "Title and at least 10 characters of content are required" },
          { status: 400 }
        );
      }

      fileName = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.md`;
      mimeType = "text/markdown";
      buffer = Buffer.from(text, "utf8");
    }

    const doc = await uploadAndIndexDocument({
      organizationId: ctx.activeOrganization.id,
      chatbotId,
      uploadedBy: ctx.user.id,
      title: title || fileName,
      fileName,
      mimeType,
      buffer,
    });

    await recordAuditLog({
      organizationId: ctx.activeOrganization.id,
      actorUserId: ctx.user.id,
      action: "knowledge.uploaded",
      resourceType: "knowledge_document",
      resourceId: doc.id,
      details: { fileName: doc.file_name, status: doc.status, chunks: doc.chunk_count },
      ipAddress: getClientIp(request.headers),
    });

    return NextResponse.json({ document: doc }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed" },
      { status: 400 }
    );
  }
}
