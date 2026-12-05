/**
 * Validates whether a request Origin is permitted by a widget's allowed_domains list.
 * - If allowedDomains is empty, any valid origin is allowed (default open embed mode).
 * - Supports exact hostnames ("example.com"), origins ("https://example.com"),
 *   and wildcard subdomains ("*.example.com").
 */
export function isOriginAllowed(
  originHeader: string | null,
  allowedDomains: string[] | null | undefined
): boolean {
  if (!allowedDomains || allowedDomains.length === 0) {
    return true;
  }

  if (!originHeader) {
    return false;
  }

  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(originHeader);
  } catch {
    return false;
  }

  const originHost = parsedOrigin.hostname.toLowerCase();

  for (const raw of allowedDomains) {
    const entry = raw.trim().toLowerCase();
    if (!entry) continue;

    if (entry === "*") {
      return true;
    }

    // Full URL match
    if (entry.startsWith("http://") || entry.startsWith("https://")) {
      try {
        const allowedUrl = new URL(entry);
        if (allowedUrl.origin.toLowerCase() === parsedOrigin.origin.toLowerCase()) {
          return true;
        }
      } catch {
        continue;
      }
      continue;
    }

    // Wildcard subdomain match: *.example.com
    if (entry.startsWith("*.")) {
      const base = entry.slice(2);
      if (originHost === base || originHost.endsWith(`.${base}`)) {
        return true;
      }
      continue;
    }

    // Exact hostname match
    if (originHost === entry) {
      return true;
    }
  }

  return false;
}

export function buildWidgetCorsHeaders(originHeader: string | null): HeadersInit {
  return {
    "Access-Control-Allow-Origin": originHeader || "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin",
  };
}
