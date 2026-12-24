/**
 * Lightweight Sliding-Window Rate Limiter for Next.js API Routes.
 * Protects AI drafting and readiness endpoints from accidental loops or abuse.
 * Note: For multi-instance production deployments, back this with Redis/Upstash.
 */

interface RateLimitBucket {
  timestamps: number[];
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  limit: number;
  retryAfterSeconds: number;
}

const DEFAULT_WINDOW_MS = 60_000;
const DEFAULT_MAX_REQUESTS = 20;

const globalLimiterRef = globalThis as unknown as {
  __accredisaasRateBuckets?: Map<string, RateLimitBucket>;
};

function getBuckets(): Map<string, RateLimitBucket> {
  if (!globalLimiterRef.__accredisaasRateBuckets) {
    globalLimiterRef.__accredisaasRateBuckets = new Map();
  }
  return globalLimiterRef.__accredisaasRateBuckets;
}

export function checkRateLimit(
  key: string,
  options?: { windowMs?: number; maxRequests?: number }
): RateLimitResult {
  const windowMs = options?.windowMs ?? DEFAULT_WINDOW_MS;
  const maxRequests = options?.maxRequests ?? DEFAULT_MAX_REQUESTS;
  const now = Date.now();
  const cutoff = now - windowMs;
  const buckets = getBuckets();

  const bucket = buckets.get(key) || { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

  if (bucket.timestamps.length >= maxRequests) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    buckets.set(key, bucket);
    return {
      allowed: false,
      remaining: 0,
      limit: maxRequests,
      retryAfterSeconds,
    };
  }

  bucket.timestamps.push(now);
  buckets.set(key, bucket);

  // Periodic cleanup to keep memory bounded
  if (buckets.size > 1000) {
    buckets.forEach((b, k) => {
      if (b.timestamps.every((t) => t <= cutoff)) {
        buckets.delete(k);
      }
    });
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - bucket.timestamps.length),
    limit: maxRequests,
    retryAfterSeconds: 0,
  };
}

export function resetRateLimitBuckets(): void {
  getBuckets().clear();
}
