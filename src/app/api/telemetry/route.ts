import { NextResponse } from "next/server";
import { parseJsonBody } from "@/lib/apiValidation";
import {
  computeImpactSummary,
  DEFAULT_ACTIVE_LEVERS,
} from "@/lib/impactModel";
import { buildInstantPreviewPlan } from "@/lib/previewPlan";
import { enforceRouteRateLimit } from "@/lib/rateLimit";
import { PlanRequestSchema } from "@/lib/schemas";
import { getCityTelemetry } from "@/lib/telemetry";

export const maxDuration = 15;

/**
 * Serves fast live Open-Meteo telemetry paired with deterministic preview rules
 * for instant UI updates while full Gemini synthesis runs in parallel.
 */
export async function POST(request: Request) {
  const limited = enforceRouteRateLimit(request, "telemetry", 60);
  if (limited) return limited;

  const parsed = await parseJsonBody(
    request,
    PlanRequestSchema,
    "Invalid household or city parameters."
  );
  if (!parsed.ok) {
    return parsed.response;
  }

  try {
    const payload = parsed.data;
    const telemetry = await getCityTelemetry(payload.city);
    const impact = computeImpactSummary(
      telemetry,
      payload,
      DEFAULT_ACTIVE_LEVERS
    );
    const { plan, audit } = buildInstantPreviewPlan(
      telemetry,
      payload,
      impact
    );

    return NextResponse.json({ telemetry, impact, plan, audit });
  } catch (err) {
    console.error("[api/telemetry]", err instanceof Error ? err.name : "UnknownError");
    return NextResponse.json(
      { error: "Unable to load live city telemetry right now." },
      { status: 500 }
    );
  }
}
