export const MAX_IP_GENERATIONS_PER_HOUR = 5;
export const IP_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 hour

const MAX_TRACKED_IPS = 10_000;

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

export interface SlidingWindowLimiter {
  consume: (key: string, now?: number) => RateLimitResult;
  peek: (key: string, now?: number) => RateLimitResult;
  clear: () => void;
}

export function createSlidingWindowLimiter(options?: {
  limit?: number;
  windowMs?: number;
  maxKeys?: number;
}): SlidingWindowLimiter {
  const limit = options?.limit ?? MAX_IP_GENERATIONS_PER_HOUR;
  const windowMs = options?.windowMs ?? IP_RATE_LIMIT_WINDOW_MS;
  const maxKeys = options?.maxKeys ?? MAX_TRACKED_IPS;
  const hitsByKey = new Map<string, number[]>();

  function pruneExpired(now: number) {
    const cutoff = now - windowMs;
    for (const [k, timestamps] of hitsByKey.entries()) {
      const fresh = timestamps.filter((t) => t > cutoff);
      if (fresh.length === 0) {
        hitsByKey.delete(k);
      } else if (fresh.length !== timestamps.length) {
        hitsByKey.set(k, fresh);
      }
    }
    if (hitsByKey.size > maxKeys) {
      const excess = hitsByKey.size - maxKeys;
      let removed = 0;
      for (const k of hitsByKey.keys()) {
        hitsByKey.delete(k);
        removed += 1;
        if (removed >= excess) break;
      }
    }
  }

  function getFreshTimestamps(key: string, now: number): number[] {
    const cutoff = now - windowMs;
    const existing = hitsByKey.get(key);
    if (!existing) return [];
    const fresh = existing.filter((t) => t > cutoff);
    if (fresh.length === 0) {
      hitsByKey.delete(key);
    } else if (fresh.length !== existing.length) {
      hitsByKey.set(key, fresh);
    }
    return fresh;
  }

  function consume(key: string, now = Date.now()): RateLimitResult {
    if (hitsByKey.size > maxKeys / 2) {
      pruneExpired(now);
    }

    const normalizedKey = key.trim() || "unknown";
    const fresh = getFreshTimestamps(normalizedKey, now);

    if (fresh.length >= limit) {
      const oldestInWindow = fresh[0] ?? now;
      const resetAt = oldestInWindow + windowMs;
      const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - now) / 1000));
      return {
        allowed: false,
        limit,
        remaining: 0,
        resetAt,
        retryAfterSeconds,
      };
    }

    const updated = [...fresh, now];
    hitsByKey.set(normalizedKey, updated);

    const oldest = updated[0] ?? now;
    return {
      allowed: true,
      limit,
      remaining: Math.max(0, limit - updated.length),
      resetAt: oldest + windowMs,
      retryAfterSeconds: 0,
    };
  }

  function peek(key: string, now = Date.now()): RateLimitResult {
    const normalizedKey = key.trim() || "unknown";
    const fresh = getFreshTimestamps(normalizedKey, now);
    if (fresh.length >= limit) {
      const resetAt = (fresh[0] ?? now) + windowMs;
      return {
        allowed: false,
        limit,
        remaining: 0,
        resetAt,
        retryAfterSeconds: Math.max(1, Math.ceil((resetAt - now) / 1000)),
      };
    }
    return {
      allowed: true,
      limit,
      remaining: Math.max(0, limit - fresh.length),
      resetAt: (fresh[0] ?? now) + windowMs,
      retryAfterSeconds: 0,
    };
  }

  function clear() {
    hitsByKey.clear();
  }

  return { consume, peek, clear };
}

const globalForRateLimit = globalThis as typeof globalThis & {
  __sheetifyIpLimiter?: SlidingWindowLimiter;
};

export const ipGenerationLimiter =
  globalForRateLimit.__sheetifyIpLimiter ??
  (globalForRateLimit.__sheetifyIpLimiter = createSlidingWindowLimiter());

/**
 * Extracts the client IP address from standard Vercel / reverse-proxy headers.
 */
export function getClientIp(request: Request): string {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const vercelIp = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  if (vercelIp) return vercelIp;

  const forwardedFor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwardedFor) return forwardedFor;

  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  return "local-client";
}

export function formatRetryAfterMessage(retryAfterSeconds: number): string {
  if (retryAfterSeconds < 60) {
    return "Rate limit reached: you can generate up to 5 study sheets per hour from your IP address. Please wait a few seconds and try again.";
  }
  const minutes = Math.ceil(retryAfterSeconds / 60);
  return `Rate limit reached: you can generate up to 5 study sheets per hour from your IP address. Please try again in about ${minutes} minute${minutes === 1 ? "" : "s"}.`;
}
