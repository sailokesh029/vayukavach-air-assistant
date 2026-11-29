import { describe, expect, it } from "vitest";
import { computeImpactSummary, DEFAULT_ACTIVE_LEVERS } from "@/lib/impactModel";
import {
  buildDeterministicFallbackPlan,
  buildInstantPreviewPlan,
} from "@/lib/previewPlan";
import {
  containsForbiddenEquipmentTerm,
  HOUSEHOLD_PRESETS,
} from "@/lib/schemas";
import { buildCalibratedFallbackTelemetry } from "@/lib/telemetry";

describe("Deterministic Preview & Fallback Plan Engine", () => {
  it("enforces Zero-Equipment rules when hasPurifier is false across all cooking fuels", () => {
    const telemetry = buildCalibratedFallbackTelemetry("Hyderabad", "test");

    for (const cookingFuel of [
      "lpg_no_exhaust",
      "lpg_with_exhaust",
      "electric_induction",
    ] as const) {
      const request = {
        ...HOUSEHOLD_PRESETS[1].payload,
        hasPurifier: false,
        cookingFuel,
        usesIncenseOrCoils: true,
      };
      const impact = computeImpactSummary(
        telemetry,
        request,
        DEFAULT_ACTIVE_LEVERS
      );
      const result = buildInstantPreviewPlan(telemetry, request, impact);

      expect(result.audit.mode).toBe("deterministic-preview");
      expect(result.audit.sanitizerTriggered).toBe(false);
      expect(containsForbiddenEquipmentTerm(JSON.stringify(result.plan))).toBe(
        false
      );
      expect(result.plan.roomHacks).toHaveLength(4);
      expect(result.plan.routineBlocks).toHaveLength(4);
    }
  });

  it("includes purifier guidance when hasPurifier is true and adapts morning/evening safe windows", () => {
    const baseTelemetry = buildCalibratedFallbackTelemetry("Bengaluru", "test");
    const morningSafeTelemetry = {
      ...baseTelemetry,
      safeWindow: {
        ...baseTelemetry.safeWindow,
        startHour: 7,
        endHour: 9,
        startLabel: "7 AM",
        endLabel: "9 AM",
      },
    };
    const request = HOUSEHOLD_PRESETS[2].payload; // Bengaluru, hasPurifier: true
    const impact = computeImpactSummary(
      morningSafeTelemetry,
      request,
      DEFAULT_ACTIVE_LEVERS
    );
    const plan = buildDeterministicFallbackPlan(
      morningSafeTelemetry,
      request,
      impact
    );

    expect(plan.roomHacks[0].protocol.toLowerCase()).toContain("purifier");
    expect(plan.routineBlocks[0].tag).toBe("shift");
    expect(plan.routineBlocks[0].title).toContain("Morning");
  });
});
