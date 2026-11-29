import { describe, expect, it } from "vitest";
import {
  HOUSEHOLD_PRESETS,
  PlanRequestSchema,
  FollowUpRequestSchema,
  isDelhiNcrCity,
  containsForbiddenEquipmentTerm,
} from "@/lib/schemas";

describe("Phase 1 Schemas & Locked Domain Invariants", () => {
  it("provides exactly the 4 locked presets: Delhi-NCR, Hyderabad, Bengaluru, Mumbai", () => {
    expect(HOUSEHOLD_PRESETS.map((p) => p.label)).toEqual([
      "Delhi-NCR",
      "Hyderabad",
      "Bengaluru",
      "Mumbai",
    ]);

    for (const preset of HOUSEHOLD_PRESETS) {
      const parsed = PlanRequestSchema.safeParse(preset.payload);
      expect(parsed.success).toBe(true);
    }
  });

  it("rejects invalid PlanRequest payloads with clear validation errors", () => {
    expect(
      PlanRequestSchema.safeParse({
        city: "A",
        hasPurifier: false,
        commuteMode: "two_wheeler_auto",
        cookingFuel: "lpg_no_exhaust",
        usesIncenseOrCoils: false,
        householdMembers: {
          elderOrRespiratory: false,
          schoolChild: false,
          adultCommuter: false,
        },
      }).success
    ).toBe(false);

    expect(
      PlanRequestSchema.safeParse({
        city: "Delhi<script>",
        hasPurifier: false,
        commuteMode: "two_wheeler_auto",
        cookingFuel: "lpg_no_exhaust",
        usesIncenseOrCoils: false,
        householdMembers: {
          elderOrRespiratory: true,
          schoolChild: false,
          adultCommuter: false,
        },
      }).success
    ).toBe(false);
  });

  it("validates FollowUpRequest payloads cleanly", () => {
    const valid = FollowUpRequestSchema.safeParse({
      ...HOUSEHOLD_PRESETS[0].payload,
      question: "Can my father go for a 4 PM walk instead?",
    });
    expect(valid.success).toBe(true);

    const tooShort = FollowUpRequestSchema.safeParse({
      ...HOUSEHOLD_PRESETS[0].payload,
      question: "hi",
    });
    expect(tooShort.success).toBe(false);

    const controlChars = FollowUpRequestSchema.safeParse({
      ...HOUSEHOLD_PRESETS[0].payload,
      question: "Safe\u0000\n\twalk\u0007time?",
    });
    expect(controlChars.success).toBe(true);
    if (controlChars.success) {
      expect(controlChars.data.question).toBe("Safe walk time?");
    }
  });

  it("scopes GRAP stages strictly to Delhi-NCR cities", () => {
    for (const ncr of [
      "Delhi",
      "New Delhi",
      "Noida",
      "Gurugram",
      "Ghaziabad",
      "Faridabad",
      "Delhi, India",
    ]) {
      expect(isDelhiNcrCity(ncr)).toBe(true);
    }

    for (const nonNcr of ["Hyderabad", "Bengaluru", "Mumbai", "Patna", "Pune"]) {
      expect(isDelhiNcrCity(nonNcr)).toBe(false);
    }
  });

  it("detects forbidden equipment mentions when enforcing hasPurifier === false", () => {
    expect(containsForbiddenEquipmentTerm("Buy a HEPA purifier for the bedroom")).toBe(
      true
    );
    expect(containsForbiddenEquipmentTerm("Build a DIY box-fan filter with MERV 13")).toBe(
      true
    );
    expect(containsForbiddenEquipmentTerm("Assemble a Corsi-Rosenthal cube")).toBe(
      true
    );
    expect(
      containsForbiddenEquipmentTerm(
        "Use damp-cloth door gap sealing and wet pocha mopping instead of dry jhadu."
      )
    ).toBe(false);
  });
});
