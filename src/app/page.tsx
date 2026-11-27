import { HOUSEHOLD_PRESETS } from "@/lib/schemas";
import { buildCalibratedFallbackTelemetry } from "@/lib/telemetry";
import {
  computeImpactSummary,
  DEFAULT_ACTIVE_LEVERS,
} from "@/lib/impactModel";
import { buildInstantPreviewPlan } from "@/lib/gemini";
import {
  VayuKavachDashboard,
  type PlanApiResponse,
} from "@/components/VayuKavachDashboard";

export default function HomePage() {
  const defaultPreset = HOUSEHOLD_PRESETS[0];
  const telemetry = buildCalibratedFallbackTelemetry(
    defaultPreset.payload.city,
    "Initial server snapshot; syncing live telemetry.",
    "2026-11-27T08:00:00.000Z"
  );
  const impact = computeImpactSummary(
    telemetry,
    defaultPreset.payload,
    DEFAULT_ACTIVE_LEVERS
  );
  const { plan, audit } = buildInstantPreviewPlan(
    telemetry,
    defaultPreset.payload,
    impact
  );

  const initialData: PlanApiResponse = {
    telemetry,
    impact,
    plan,
    audit,
  };

  return <VayuKavachDashboard initialData={initialData} />;
}
