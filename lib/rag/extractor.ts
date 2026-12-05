import mammoth from "mammoth";
import { extractText as extractPdfText } from "unpdf";

export const MAX_KNOWLEDGE_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export const SUPPORTED_EXTENSIONS = [".pdf", ".docx", ".txt", ".csv", ".md", ".markdown"] as const;

export const SUPPORTED_MIME_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "text/csv",
  "text/markdown",
  "application/octet-stream", // fallback when browser omits mime for .md/.csv
]);

export interface FileValidationResult {
  valid: boolean;
  extension: string;
  error?: string;
}

export function getFileExtension(fileName: string): string {
  const idx = fileName.lastIndexOf(".");
  if (idx === -1) return "";
  return fileName.slice(idx).toLowerCase();
}

export function validateKnowledgeFile(
  fileName: string,
  mimeType: string,
  sizeBytes: number
): FileValidationResult {
  const extension = getFileExtension(fileName);

  if (
    !SUPPORTED_EXTENSIONS.includes(
      extension as (typeof SUPPORTED_EXTENSIONS)[number]
    )
  ) {
    return {
      valid: false,
      extension,
      error: `Unsupported file format "${extension || "unknown"}". Supported formats: PDF, DOCX, TXT, CSV, Markdown.`,
    };
  }

  if (sizeBytes <= 0) {
    return { valid: false, extension, error: "File is empty." };
  }

  if (sizeBytes > MAX_KNOWLEDGE_FILE_BYTES) {
    return {
      valid: false,
      extension,
      error: `File exceeds the 10 MB size limit (${(sizeBytes / 1024 / 1024).toFixed(2)} MB).`,
    };
  }

  if (mimeType && !SUPPORTED_MIME_TYPES.has(mimeType)) {
    // Allow text/* variants like text/x-markdown
    if (!mimeType.startsWith("text/")) {
      return {
        valid: false,
        extension,
        error: `Unsupported MIME type "${mimeType}".`,
      };
    }
  }

  return { valid: true, extension };
}

export function cleanExtractedText(raw: string): string {
  return raw
    .replace(/\u0000/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Extracts plain text from PDF, DOCX, TXT, CSV, or Markdown buffers.
 */
export async function extractDocumentText(
  buffer: Buffer,
  fileName: string
): Promise<string> {
  const ext = getFileExtension(fileName);

  try {
    if (ext === ".txt" || ext === ".md" || ext === ".markdown" || ext === ".csv") {
      return cleanExtractedText(buffer.toString("utf8"));
    }

    if (ext === ".docx") {
      const result = await mammoth.extractRawText({ buffer });
      return cleanExtractedText(result.value || "");
    }

    if (ext === ".pdf") {
      const uint8 = new Uint8Array(buffer);
      const result = await extractPdfText(uint8, { mergePages: true });
      const text = Array.isArray(result.text)
        ? result.text.join("\n\n")
        : String(result.text || "");
      return cleanExtractedText(text);
    }

    throw new Error(`Unsupported file extension: ${ext}`);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unknown extraction error";
    throw new Error(`Failed to extract text from ${fileName}: ${message}`);
  }
}
