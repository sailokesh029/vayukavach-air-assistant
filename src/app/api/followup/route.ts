import { NextResponse } from "next/server";
import { parseJsonBody } from "@/lib/apiValidation";
import { generateFollowUpAnswer } from "@/lib/gemini";
import {
  computeImpactSummary,
  DEFAULT_ACTIVE_LEVERS,
} from "@/lib/impactModel";
import { enforceRouteRateLimit } from "@/lib/rateLimit";
import { FollowUpRequestSchema } from "@/lib/schemas";
import { getCityTelemetry } from "@/lib/telemetry";

export const maxDuration = 30;

/**
 * Answers a contextual follow-up question grounded in current city CPCB
 * telemetry and enforced Zero-Equipment / GRAP guardrails.
 */
export async function POST(request: Request) {
  const limited = enforceRouteRateLimit(request, "followup", 30);
  if (limited) return limited;

  const parsed = await parseJsonBody(
    request,
    FollowUpRequestSchema,
    "Invalid follow-up request parameters."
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
    const { reply, audit } = await generateFollowUpAnswer(
      telemetry,
      payload,
      impact
    );

    return NextResponse.json({
      answer: reply.answer,
      actionTip: reply.actionTip,
      audit,
    });
  } catch (err) {
    console.error("[api/followup]", err instanceof Error ? err.name : "UnknownError");
    return NextResponse.json(
      { error: "Unable to answer follow-up question right now." },
      { status: 500 }
    );
  }
}
