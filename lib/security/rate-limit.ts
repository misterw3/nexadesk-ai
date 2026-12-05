export interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
  limit: number;
}

interface BucketEntry {
  timestamps: number[];
}

const store = new Map<string, BucketEntry>();

// Periodic cleanup to prevent unbounded memory growth
const MAX_KEYS = 10000;

export function checkRateLimit(
  key: string,
  config: RateLimitConfig
): RateLimitResult {
  const now = Date.now();
  const windowStart = now - config.windowMs;

  if (store.size > MAX_KEYS) {
    for (const [k, entry] of store.entries()) {
      const valid = entry.timestamps.filter((t) => t > windowStart);
      if (valid.length === 0) {
        store.delete(k);
      } else {
        entry.timestamps = valid;
      }
    }
  }

  const entry = store.get(key) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((t) => t > windowStart);

  if (entry.timestamps.length >= config.maxRequests) {
    const oldest = entry.timestamps[0] ?? now;
    store.set(key, entry);
    return {
      allowed: false,
      remaining: 0,
      resetAt: oldest + config.windowMs,
      limit: config.maxRequests,
    };
  }

  entry.timestamps.push(now);
  store.set(key, entry);

  return {
    allowed: true,
    remaining: Math.max(0, config.maxRequests - entry.timestamps.length),
    resetAt: now + config.windowMs,
    limit: config.maxRequests,
  };
}

export function resetRateLimitStore(): void {
  store.clear();
}

export function getClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return headers.get("x-real-ip") || "unknown";
}
