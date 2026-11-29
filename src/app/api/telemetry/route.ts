import { executeHouseholdPostRoute } from "@/lib/apiValidation";
import { buildInstantPreviewPlan } from "@/lib/previewPlan";
import { PlanRequestSchema } from "@/lib/schemas";

export const maxDuration = 15;

/**
 * Serves fast live Open-Meteo telemetry paired with deterministic preview rules
 * for instant UI updates while full Gemini synthesis runs in parallel.
 */
export async function POST(request: Request) {
  return executeHouseholdPostRoute(request, {
    scope: "telemetry",
    rateLimit: 60,
    schema: PlanRequestSchema,
    validationError: "Invalid household or city parameters.",
    serverError: "Unable to load live city telemetry right now.",
    resolveResponse: ({ payload, telemetry, impact }) => {
      const { plan, audit } = buildInstantPreviewPlan(
        telemetry,
        payload,
        impact
      );
      return { telemetry, impact, plan, audit };
    },
  });
}
