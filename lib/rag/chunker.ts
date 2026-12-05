export interface TextChunk {
  index: number;
  content: string;
  tokenCount: number;
}

export interface ChunkOptions {
  maxChars?: number;
  overlapChars?: number;
}

/**
 * Rough token estimation (~4 chars per token for English/Indonesian mixed text).
 */
export function estimateTokenCount(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

/**
 * Splits cleaned business document text into overlapping chunks
 * while preferring paragraph and sentence boundaries.
 */
export function chunkText(
  text: string,
  options: ChunkOptions = {}
): TextChunk[] {
  const maxChars = options.maxChars ?? 900;
  const overlapChars = Math.min(options.overlapChars ?? 150, Math.floor(maxChars / 2));

  const normalized = text
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (!normalized) {
    return [];
  }

  const paragraphs = normalized.split(/\n\n+/);
  const chunks: TextChunk[] = [];
  let buffer = "";

  const pushChunk = (content: string) => {
    const trimmed = content.trim();
    if (!trimmed) return;
    chunks.push({
      index: chunks.length,
      content: trimmed,
      tokenCount: estimateTokenCount(trimmed),
    });
  };

  for (const para of paragraphs) {
    const p = para.trim();
    if (!p) continue;

    if (buffer.length + p.length + 2 <= maxChars) {
      buffer = buffer ? `${buffer}\n\n${p}` : p;
      continue;
    }

    if (buffer) {
      pushChunk(buffer);
      const tail = buffer.slice(Math.max(0, buffer.length - overlapChars));
      buffer = tail ? `${tail}\n\n${p}` : p;
    } else {
      buffer = p;
    }

    // If a single paragraph is larger than maxChars, slice it cleanly
    while (buffer.length > maxChars) {
      let splitAt = buffer.lastIndexOf(". ", maxChars);
      if (splitAt < maxChars * 0.5) {
        splitAt = buffer.lastIndexOf(" ", maxChars);
      }
      if (splitAt < maxChars * 0.3) {
        splitAt = maxChars;
      } else {
        splitAt += 1;
      }

      const piece = buffer.slice(0, splitAt).trim();
      pushChunk(piece);
      const nextStart = Math.max(0, splitAt - overlapChars);
      buffer = buffer.slice(nextStart).trim();
    }
  }

  if (buffer.trim()) {
    pushChunk(buffer);
  }

  return chunks;
}
