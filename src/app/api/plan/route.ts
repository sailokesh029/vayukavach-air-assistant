import { executeHouseholdPostRoute } from "@/lib/apiValidation";
import { generateAirQualityPlan } from "@/lib/gemini";
import { PlanRequestSchema } from "@/lib/schemas";

export const maxDuration = 30;

/**
 * Generates live telemetry, 4-zone dose calculations, and Gemini AI advisory
 * for a validated Indian household profile.
 */
export async function POST(request: Request) {
  return executeHouseholdPostRoute(request, {
    scope: "plan",
    rateLimit: 40,
    schema: PlanRequestSchema,
    validationError: "Invalid household or city parameters.",
    serverError: "Unable to generate air quality plan right now.",
    resolveResponse: async ({ payload, telemetry, impact }) => {
      const { plan, audit } = await generateAirQualityPlan(
        telemetry,
        payload,
        impact
      );
      return { telemetry, impact, plan, audit };
    },
  });
}
