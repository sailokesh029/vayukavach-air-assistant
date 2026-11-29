import { NextResponse } from "next/server";

interface BucketEntry {
  count: number;
  resetAtMs: number;
}

const MAX_TRACKED_BUCKETS = 1000;
const buckets = new Map<string, BucketEntry>();

function resolveClientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const firstHop = forwarded.split(",")[0]?.trim();
    if (firstHop) return firstHop;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "local-client";
}

function pruneExpiredBuckets(now: number): void {
  if (buckets.size < MAX_TRACKED_BUCKETS) return;
  for (const [key, entry] of buckets) {
    if (now >= entry.resetAtMs) {
      buckets.delete(key);
    }
  }
  while (buckets.size >= MAX_TRACKED_BUCKETS) {
    const oldest = buckets.keys().next().value;
    if (oldest === undefined) break;
    buckets.delete(oldest);
  }
}

/**
 * Clears internal rate-limit buckets (intended strictly for deterministic unit tests).
 */
export function resetRateLimitStore(): void {
  buckets.clear();
}

/**
 * Enforces a bounded per-IP fixed-window rate limit on API endpoints, returning
 * an HTTP `429 Too Many Requests` response with `Retry-After` headers when
 * the request budget is exceeded.
 */
export function enforceRouteRateLimit(
  request: Request,
  scope: string,
  maxRequests = 45,
  windowMs = 60_000
): NextResponse | null {
  const now = Date.now();
  pruneExpiredBuckets(now);

  const clientKey = `${scope}:${resolveClientKey(request)}`;
  const existing = buckets.get(clientKey);

  if (!existing || now >= existing.resetAtMs) {
    buckets.set(clientKey, { count: 1, resetAtMs: now + windowMs });
    return null;
  }

  if (existing.count >= maxRequests) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((existing.resetAtMs - now) / 1000)
    );
    return NextResponse.json(
      { error: "Too many requests; please wait briefly and retry." },
      {
        status: 429,
        headers: {
          "Retry-After": String(retryAfterSec),
          "X-RateLimit-Limit": String(maxRequests),
          "X-RateLimit-Remaining": "0",
        },
      }
    );
  }

  existing.count += 1;
  return null;
}
