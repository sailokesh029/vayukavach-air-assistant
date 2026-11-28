import { describe, expect, it } from "vitest";
import {
  computeActiveZoneExposure,
  computeHourlyDoseComparison,
  computeImpactSummary,
  DEFAULT_ACTIVE_LEVERS,
  getImpactLevers,
} from "@/lib/impactModel";
import {
  HOUSEHOLD_PRESETS,
  containsForbiddenEquipmentTerm,
} from "@/lib/schemas";
import { buildCalibratedFallbackTelemetry } from "@/lib/telemetry";

describe("Impact Math Engine (4-Microenvironment Dose, Berkeley Earth & CO2e)", () => {
  it("computes lower inhaled dose, fewer cigarette equivalents, and positive CO2e savings when levers are active", () => {
    const delhiPreset = HOUSEHOLD_PRESETS[0].payload;
    const telemetry = buildCalibratedFallbackTelemetry("Delhi", "unit-test");

    const allOff = computeImpactSummary(telemetry, delhiPreset, {
      shiftWalkWindow: false,
      commuteShield: false,
      wetSealZeroBurn: false,
      kitchenTadkaProtocol: false,
    });

    const allOn = computeImpactSummary(
      telemetry,
      delhiPreset,
      DEFAULT_ACTIVE_LEVERS
    );

    expect(allOn.protectedDailyInhaledUg).toBeLessThan(
      allOff.baselineDailyInhaledUg
    );
    expect(allOn.doseReductionPct).toBeGreaterThan(30);
    expect(allOn.cigarettesSavedPerDay).toBeGreaterThan(1.5);
    expect(allOn.weeklyCo2eSavedKg).toBeGreaterThan(5);
    expect(allOn.microenvironments).toHaveLength(4);
  });

  it("strictly forbids HEPA, MERV, and purifier terms in impact levers when hasPurifier === false", () => {
    const noPurifierLevers = getImpactLevers(false);
    expect(noPurifierLevers).toHaveLength(4);

    for (const lever of noPurifierLevers) {
      expect(containsForbiddenEquipmentTerm(lever.title)).toBe(false);
      expect(containsForbiddenEquipmentTerm(lever.description)).toBe(false);
    }
  });

  it("produces 24h dose comparison series highlighting the safe 2h window", () => {
    const hyderabadPreset = HOUSEHOLD_PRESETS[1].payload;
    const telemetry = buildCalibratedFallbackTelemetry("Hyderabad", "unit-test");

    const series = computeHourlyDoseComparison(
      telemetry,
      hyderabadPreset,
      DEFAULT_ACTIVE_LEVERS
    );

    expect(series).toHaveLength(24);
    expect(series.filter((p) => p.inSafeWindow)).toHaveLength(2);
  });

  it("adapts commute lever copy and CO2e savings cleanly when commuteMode is wfh", () => {
    const wfhLevers = getImpactLevers(false, "wfh");
    const commuteLever = wfhLevers.find((l) => l.key === "commuteShield");
    expect(commuteLever?.title).toContain("N95");
    expect(commuteLever?.description).not.toContain("Metro");

    const telemetry = buildCalibratedFallbackTelemetry("Bengaluru", "unit-test");
    const wfhImpact = computeImpactSummary(
      telemetry,
      {
        ...HOUSEHOLD_PRESETS[2].payload,
        commuteMode: "wfh",
        cookingFuel: "electric_induction",
        usesIncenseOrCoils: false,
      },
      {
        shiftWalkWindow: false,
        commuteShield: true,
        wetSealZeroBurn: false,
        kitchenTadkaProtocol: false,
      }
    );
    expect(wfhImpact.weeklyCo2eSavedKg).toBe(0);
  });

  it("updates active zone exposure and AQI across commute modes, induction, agarbatti, and purifier", () => {
    const telemetry = buildCalibratedFallbackTelemetry("Delhi", "unit-test");
    const base = HOUSEHOLD_PRESETS[0].payload;

    const twoWheelerZone = computeActiveZoneExposure(
      telemetry,
      base,
      DEFAULT_ACTIVE_LEVERS
    );
    const acCarZone = computeActiveZoneExposure(
      telemetry,
      { ...base, commuteMode: "car_recirculate" },
      DEFAULT_ACTIVE_LEVERS
    );
    const wfhLpgZone = computeActiveZoneExposure(
      telemetry,
      { ...base, commuteMode: "wfh" },
      DEFAULT_ACTIVE_LEVERS
    );
    const wfhCleanZone = computeActiveZoneExposure(
      telemetry,
      {
        ...base,
        commuteMode: "wfh",
        cookingFuel: "electric_induction",
        usesIncenseOrCoils: false,
        hasPurifier: true,
        householdMembers: {
          elderOrRespiratory: true,
          schoolChild: true,
          adultCommuter: false,
        },
      },
      DEFAULT_ACTIVE_LEVERS
    );

    expect(twoWheelerZone.zonePm25).toBeGreaterThan(acCarZone.zonePm25);
    expect(twoWheelerZone.zoneNaqi).toBeGreaterThan(wfhLpgZone.zoneNaqi);
    expect(wfhCleanZone.indoorPm25).toBeLessThan(wfhLpgZone.indoorPm25);
    expect(wfhCleanZone.zoneNaqi).toBeLessThan(wfhLpgZone.zoneNaqi);
    expect(wfhCleanZone.memberCount).toBe(2);
  });
});
