import { NextResponse } from "next/server";
import { FollowUpRequestSchema } from "@/lib/schemas";
import { getCityTelemetry } from "@/lib/telemetry";
import {
  computeImpactSummary,
  DEFAULT_ACTIVE_LEVERS,
} from "@/lib/impactModel";
import { generateFollowUpAnswer } from "@/lib/gemini";

export const maxDuration = 30;

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Malformed JSON request body." },
      { status: 400 }
    );
  }

  const parsed = FollowUpRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid follow-up request parameters.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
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
  } catch {
    return NextResponse.json(
      { error: "Unable to answer follow-up question right now." },
      { status: 500 }
    );
  }
}
