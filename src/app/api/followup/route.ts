import { executeHouseholdPostRoute } from "@/lib/apiValidation";
import { generateFollowUpAnswer } from "@/lib/gemini";
import { FollowUpRequestSchema } from "@/lib/schemas";

export const maxDuration = 30;

/**
 * Answers a contextual follow-up question grounded in current city CPCB
 * telemetry and enforced Zero-Equipment / GRAP guardrails.
 */
export async function POST(request: Request) {
  return executeHouseholdPostRoute(request, {
    scope: "followup",
    rateLimit: 30,
    schema: FollowUpRequestSchema,
    validationError: "Invalid follow-up request parameters.",
    serverError: "Unable to answer follow-up question right now.",
    resolveResponse: async ({ payload, telemetry, impact }) => {
      const { reply, audit } = await generateFollowUpAnswer(
        telemetry,
        payload,
        impact
      );
      return {
        answer: reply.answer,
        actionTip: reply.actionTip,
        audit,
      };
    },
  });
}
