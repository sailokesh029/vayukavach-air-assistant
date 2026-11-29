import type { PlanApiResponse } from "@/hooks/useAirQualityDashboard";
import type { PlanRequest } from "@/lib/schemas";
import type { CityTelemetry } from "@/lib/telemetryTypes";

const MAX_CACHE_ENTRIES = 24;

export function normalizeCityKey(name: string): string {
  return name.trim().toLowerCase();
}

/**
 * Stores a bounded cache entry to avoid unbounded memory growth across many cities.
 */
export function setBoundedCache<T>(
  cache: Map<string, T>,
  key: string,
  value: T
): void {
  if (cache.size >= MAX_CACHE_ENTRIES && !cache.has(key)) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) {
      cache.delete(oldestKey);
    }
  }
  cache.set(key, value);
}

export function recordTelemetryAliases(
  cache: Map<string, CityTelemetry>,
  cityKey: string,
  telemetry: CityTelemetry
): void {
  setBoundedCache(cache, normalizeCityKey(cityKey), telemetry);
  setBoundedCache(cache, normalizeCityKey(telemetry.city), telemetry);
  setBoundedCache(cache, normalizeCityKey(telemetry.resolvedName), telemetry);
}

/**
 * Posts JSON to `/api/telemetry` or `/api/plan` and extracts structured
 * validation errors cleanly.
 */
export async function postJsonApi(
  endpoint: "/api/telemetry" | "/api/plan",
  payload: PlanRequest,
  signal: AbortSignal
): Promise<PlanApiResponse> {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });

  const json = await res.json();
  if (!res.ok) {
    const fieldMessages = json?.fieldErrors
      ? Object.values(json.fieldErrors as Record<string, string[] | undefined>)
          .flat()
          .filter(Boolean)
          .join(" ")
      : "";
    const message = fieldMessages
      ? `${json?.error || "Invalid parameters."} ${fieldMessages}`
      : json?.error || "Unable to fetch air quality plan.";
    throw new Error(message);
  }

  return json as PlanApiResponse;
}

export function extractSafeFetchError(
  err: unknown,
  fallbackMessage: string
): string {
  return err instanceof Error ? err.message : fallbackMessage;
}
