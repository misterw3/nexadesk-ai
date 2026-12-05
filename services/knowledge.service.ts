import { createAdminClient } from "@/lib/supabase/server";
import { createEmbeddings, resolveOrgAIConfig } from "@/lib/ai/openai-client";
import { chunkText } from "@/lib/rag/chunker";
import {
  extractDocumentText,
  validateKnowledgeFile,
} from "@/lib/rag/extractor";
import { isOpenAIConfigured } from "@/lib/env";
import type { RetrievedChunk } from "@/lib/ai/prompt-builder";
import type { KnowledgeDocument } from "@/types/database";

const BUCKET_NAME = "knowledge-documents";

export async function listKnowledgeDocuments(
  organizationId: string,
  search?: string
): Promise<KnowledgeDocument[]> {
  const admin = createAdminClient();
  let query = admin
    .from("knowledge_documents")
    .select("*")
    .eq("organization_id", organizationId)
    .order("created_at", { ascending: false });

  if (search && search.trim()) {
    query = query.or(
      `title.ilike.%${search.trim()}%,file_name.ilike.%${search.trim()}%`
    );
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }
  return (data ?? []) as KnowledgeDocument[];
}

export async function uploadAndIndexDocument(params: {
  organizationId: string;
  chatbotId?: string | null;
  uploadedBy: string;
  title: string;
  fileName: string;
  mimeType: string;
  buffer: Buffer;
}): Promise<KnowledgeDocument> {
  const validation = validateKnowledgeFile(
    params.fileName,
    params.mimeType,
    params.buffer.byteLength
  );
  if (!validation.valid) {
    throw new Error(validation.error || "Invalid file");
  }

  const admin = createAdminClient();
  const safeFileName = params.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const tempId = crypto.randomUUID();
  const storagePath = `${params.organizationId}/${tempId}/${safeFileName}`;

  // 1. Store original file privately in Supabase Storage
  const { error: uploadError } = await admin.storage
    .from(BUCKET_NAME)
    .upload(storagePath, params.buffer, {
      contentType: params.mimeType || "application/octet-stream",
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Storage upload failed: ${uploadError.message}`);
  }

  // 2. Create knowledge_documents row
  const { data: doc, error: insertError } = await admin
    .from("knowledge_documents")
    .insert({
      id: tempId,
      organization_id: params.organizationId,
      chatbot_id: params.chatbotId ?? null,
      title: params.title.trim() || params.fileName,
      file_name: params.fileName,
      file_type: params.mimeType || validation.extension,
      file_size: params.buffer.byteLength,
      storage_path: storagePath,
      status: "processing",
      uploaded_by: params.uploadedBy,
    })
    .select("*")
    .single();

  if (insertError || !doc) {
    throw new Error(insertError?.message || "Failed to save document metadata");
  }

  // 3. Extract -> Chunk -> Embed -> Save
  return processDocumentBuffer(doc as KnowledgeDocument, params.buffer);
}

export async function processDocumentBuffer(
  doc: KnowledgeDocument,
  buffer: Buffer
): Promise<KnowledgeDocument> {
  const admin = createAdminClient();

  try {
    await admin
      .from("knowledge_documents")
      .update({ status: "processing", error_message: null })
      .eq("id", doc.id)
      .eq("organization_id", doc.organization_id);

    const extracted = await extractDocumentText(buffer, doc.file_name);
    if (!extracted || extracted.length < 5) {
      throw new Error("No readable text could be extracted from this file.");
    }

    const chunks = chunkText(extracted);
    if (chunks.length === 0) {
      throw new Error("Document produced zero indexable chunks.");
    }

    // Remove previous chunks before inserting new ones (for reprocessing)
    await admin
      .from("knowledge_chunks")
      .delete()
      .eq("document_id", doc.id)
      .eq("organization_id", doc.organization_id);

    let embeddings: (number[] | null)[] = chunks.map(() => null);
    let totalEmbeddingTokens = 0;
    let embeddingModel = "none";
    let embeddingWarning: string | null = null;

    const orgAiConfig = await resolveOrgAIConfig(doc.organization_id);

    if (orgAiConfig) {
      try {
        // Batch embeddings in groups of 50
        const allEmbeddings: number[][] = [];
        for (let i = 0; i < chunks.length; i += 50) {
          const batch = chunks.slice(i, i + 50).map((c) => c.content);
          const res = await createEmbeddings(batch, orgAiConfig);
          allEmbeddings.push(...res.embeddings);
          totalEmbeddingTokens += res.totalTokens;
          embeddingModel = res.model;
        }
        embeddings = allEmbeddings;
      } catch (embedErr) {
        // Graceful fallback for providers without embeddings endpoint (e.g. Groq) —
        // chunks are still indexed and searchable via tenant-scoped lexical search!
        embeddingWarning =
          embedErr instanceof Error
            ? `Vector embeddings skipped (${embedErr.message}); using lexical RAG search.`
            : "Vector embeddings skipped; using lexical RAG search.";
      }
    }

    const rows = chunks.map((chunk, idx) => ({
      organization_id: doc.organization_id,
      document_id: doc.id,
      chunk_index: chunk.index,
      content: chunk.content,
      token_count: chunk.tokenCount,
      embedding: embeddings[idx] ? JSON.stringify(embeddings[idx]) : null,
      metadata: {
        title: doc.title,
        file_name: doc.file_name,
        chunk_index: chunk.index,
      },
    }));

    const { error: chunkInsertError } = await admin
      .from("knowledge_chunks")
      .insert(rows);

    if (chunkInsertError) {
      throw new Error(`Failed to store chunks: ${chunkInsertError.message}`);
    }

    if (totalEmbeddingTokens > 0) {
      await admin.from("usage_records").insert({
        organization_id: doc.organization_id,
        chatbot_id: doc.chatbot_id,
        event_type: "embedding",
        model: embeddingModel,
        input_tokens: totalEmbeddingTokens,
        output_tokens: 0,
        total_tokens: totalEmbeddingTokens,
        metadata: { document_id: doc.id, chunk_count: chunks.length },
      });
    }

    const hasAi = Boolean(orgAiConfig || isOpenAIConfigured());
    const { data: updated, error: updateError } = await admin
      .from("knowledge_documents")
      .update({
        status: hasAi ? "indexed" : "pending",
        chunk_count: chunks.length,
        indexed_at: hasAi ? new Date().toISOString() : null,
        error_message: hasAi
          ? embeddingWarning
          : "Text extracted and chunked, but AI API key is not configured.",
      })
      .eq("id", doc.id)
      .eq("organization_id", doc.organization_id)
      .select("*")
      .single();

    if (updateError || !updated) {
      throw new Error(updateError?.message || "Failed to update document status");
    }

    return updated as KnowledgeDocument;
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Document processing failed";
    const { data: failedDoc } = await admin
      .from("knowledge_documents")
      .update({
        status: "failed",
        error_message: message,
      })
      .eq("id", doc.id)
      .eq("organization_id", doc.organization_id)
      .select("*")
      .single();

    if (failedDoc) {
      return failedDoc as KnowledgeDocument;
    }
    throw err;
  }
}

export async function reprocessKnowledgeDocument(
  organizationId: string,
  documentId: string
): Promise<KnowledgeDocument> {
  const admin = createAdminClient();
  const { data: doc, error } = await admin
    .from("knowledge_documents")
    .select("*")
    .eq("id", documentId)
    .eq("organization_id", organizationId)
    .single();

  if (error || !doc) {
    throw new Error("Knowledge document not found in this organization.");
  }

  const { data: blob, error: downloadError } = await admin.storage
    .from(BUCKET_NAME)
    .download(doc.storage_path);

  if (downloadError || !blob) {
    throw new Error(
      `Could not download source file from storage: ${downloadError?.message || "missing file"}`
    );
  }

  const arrayBuffer = await blob.arrayBuffer();
  return processDocumentBuffer(doc as KnowledgeDocument, Buffer.from(arrayBuffer));
}

export async function deleteKnowledgeDocument(
  organizationId: string,
  documentId: string
): Promise<void> {
  const admin = createAdminClient();
  const { data: doc, error } = await admin
    .from("knowledge_documents")
    .select("id, storage_path")
    .eq("id", documentId)
    .eq("organization_id", organizationId)
    .single();

  if (error || !doc) {
    throw new Error("Document not found in this organization.");
  }

  if (doc.storage_path && !doc.storage_path.includes("/inline/")) {
    await admin.storage.from(BUCKET_NAME).remove([doc.storage_path]);
  }

  await admin
    .from("knowledge_documents")
    .delete()
    .eq("id", documentId)
    .eq("organization_id", organizationId);
}

/**
 * Tenant-scoped vector similarity search using pgvector RPC `match_knowledge_chunks`.
 * ALWAYS requires organizationId — prevents cross-tenant leakage.
 */
export async function searchOrganizationKnowledge(params: {
  organizationId: string;
  query: string;
  chatbotId?: string | null;
  limit?: number;
  threshold?: number;
}): Promise<RetrievedChunk[]> {
  if (!params.query.trim()) {
    return [];
  }

  const admin = createAdminClient();

  const orgAiConfig = await resolveOrgAIConfig(params.organizationId);
  if (orgAiConfig) {
    try {
      const { embeddings, totalTokens, model } = await createEmbeddings(
        [params.query.trim()],
        orgAiConfig
      );
      const queryEmbedding = embeddings[0];

      if (queryEmbedding) {
        const { data, error } = await admin.rpc("match_knowledge_chunks", {
          p_organization_id: params.organizationId,
          p_query_embedding: JSON.stringify(queryEmbedding),
          p_match_threshold: params.threshold ?? 0.45,
          p_match_count: params.limit ?? 6,
          p_chatbot_id: params.chatbotId ?? null,
        });

        await admin.from("usage_records").insert({
          organization_id: params.organizationId,
          chatbot_id: params.chatbotId ?? null,
          event_type: "rag_retrieval",
          model,
          input_tokens: totalTokens,
          output_tokens: 0,
          total_tokens: totalTokens,
          metadata: {
            results_count: Array.isArray(data) ? data.length : 0,
          },
        });

        if (!error && Array.isArray(data) && data.length > 0) {
          return data as RetrievedChunk[];
        }
      }
    } catch {
      // Fall through to tenant-scoped lexical search
    }
  }

  // Fallback lexical search strictly scoped to organization_id when embeddings aren't configured
  const terms = params.query
    .trim()
    .split(/\s+/)
    .filter((t) => t.length > 2)
    .slice(0, 4);

  if (terms.length === 0) return [];

  const { data } = await admin
    .from("knowledge_chunks")
    .select("id, document_id, content, knowledge_documents!inner(title, organization_id)")
    .eq("organization_id", params.organizationId)
    .ilike("content", `%${terms[0]}%`)
    .limit(params.limit ?? 5);

  return (data ?? []).map((row) => ({
    id: row.id,
    document_id: row.document_id,
    document_title:
      (row.knowledge_documents as unknown as { title?: string })?.title ||
      "Business Document",
    content: row.content,
    similarity: 0.6,
  }));
}
