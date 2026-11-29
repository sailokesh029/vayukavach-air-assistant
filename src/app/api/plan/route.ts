import { NextResponse } from "next/server";
import { parseJsonBody } from "@/lib/apiValidation";
import { generateAirQualityPlan } from "@/lib/gemini";
import {
  computeImpactSummary,
  DEFAULT_ACTIVE_LEVERS,
} from "@/lib/impactModel";
import { enforceRouteRateLimit } from "@/lib/rateLimit";
import { PlanRequestSchema } from "@/lib/schemas";
import { getCityTelemetry } from "@/lib/telemetry";

export const maxDuration = 30;

/**
 * Generates live telemetry, 4-zone dose calculations, and Gemini AI advisory
 * for a validated Indian household profile.
 */
export async function POST(request: Request) {
  const limited = enforceRouteRateLimit(request, "plan", 40);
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
    const { plan, audit } = await generateAirQualityPlan(
      telemetry,
      payload,
      impact
    );

    return NextResponse.json({ telemetry, impact, plan, audit });
  } catch (err) {
    console.error("[api/plan]", err instanceof Error ? err.name : "UnknownError");
    return NextResponse.json(
      { error: "Unable to generate air quality plan right now." },
      { status: 500 }
    );
  }
}
