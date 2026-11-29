import type { PlanRequest } from "./schemas";
import type { CityTelemetry, HourlyTelemetryPoint } from "./telemetry";
import { round1 } from "./cpcbConstants";
import {
  CO2E_KITCHEN_LID_KG_WK,
  CO2E_WALK_SHIFT_KG_WK,
  CO2E_ZERO_BURN_KG_WK,
  COMMUTE_EXPOSURE_MULTIPLIER,
  COMMUTE_HOURS,
  COMMUTE_VENTILATION_M3_PER_HR,
  COOKING_SPIKE_UG_M3,
  DEFAULT_ACTIVE_LEVERS,
  getImpactLevers,
  getIndoorIoRatio,
  INCENSE_PENALTY_UG_M3,
  INDOOR_HOURS_COMMUTE,
  INDOOR_HOURS_WFH,
  INDOOR_VENT_M3_PER_HR,
  INHALED_UG_PER_CIGARETTE,
  KITCHEN_HOURS,
  KITCHEN_TADKA_REDUCTION,
  KITCHEN_VENT_M3_PER_HR,
  N95_OUTDOOR_FACTOR,
  OUTDOOR_WALK_HOURS,
  OUTDOOR_WALK_VENT_M3_PER_HR,
  PROTECTED_COMMUTE_CAP,
  WEEKLY_COMMUTE_CO2E_SAVED_KG,
  type ActiveLevers,
  type LeverKey,
} from "./impactConstants";
import {
  computeActiveZoneExposure,
  type ActiveZoneExposure,
} from "./zoneExposure";

export {
  computeActiveZoneExposure,
  DEFAULT_ACTIVE_LEVERS,
  getImpactLevers,
  type ActiveLevers,
  type ActiveZoneExposure,
  type LeverKey,
};

export interface MicroenvironmentBreakdown {
  name: string;
  hours: number;
  baselineUg: number;
  protectedUg: number;
}

export interface ImpactSummary {
  baselineDailyInhaledUg: number;
  protectedDailyInhaledUg: number;
  dailyDoseSavedUg: number;
  doseReductionPct: number;
  baselineCigarettesPerDay: number;
  protectedCigarettesPerDay: number;
  cigarettesSavedPerDay: number;
  weeklyCo2eSavedKg: number;
  microenvironments: MicroenvironmentBreakdown[];
}

export interface HourlyDosePoint {
  hourLabel: string;
  hourOfDay: number;
  ambientPm25: number;
  baselineExposureUgM3: number;
  protectedExposureUgM3: number;
  inSafeWindow: boolean;
}

function computeWeeklyCo2eSavings(
  request: PlanRequest,
  levers: ActiveLevers
): number {
  let saved = 0;
  if (levers.commuteShield) {
    saved += WEEKLY_COMMUTE_CO2E_SAVED_KG[request.commuteMode];
  }
  if (levers.wetSealZeroBurn && request.usesIncenseOrCoils) {
    saved += CO2E_ZERO_BURN_KG_WK;
  }
  if (levers.kitchenTadkaProtocol && request.cookingFuel !== "electric_induction") {
    saved += CO2E_KITCHEN_LID_KG_WK;
  }
  if (levers.shiftWalkWindow) {
    saved += CO2E_WALK_SHIFT_KG_WK;
  }
  return round1(saved);
}

function computeZoneBreakdowns(
  telemetry: CityTelemetry,
  request: PlanRequest,
  levers: ActiveLevers
): MicroenvironmentBreakdown[] {
  const meanAmbient =
    telemetry.hourly.reduce((sum, h) => sum + h.pm25, 0) /
    Math.max(1, telemetry.hourly.length);
  const morningHours = telemetry.hourly.filter(
    (h) => h.hourOfDay >= 6 && h.hourOfDay <= 9
  );
  const morningMean =
    morningHours.length > 0
      ? morningHours.reduce((s, h) => s + h.pm25, 0) / morningHours.length
      : meanAmbient;

  const isWfh = request.commuteMode === "wfh";
  const indoorHours = isWfh ? INDOOR_HOURS_WFH : INDOOR_HOURS_COMMUTE;
  const baseIo = getIndoorIoRatio(request.hasPurifier, false);
  const protIo = getIndoorIoRatio(request.hasPurifier, levers.wetSealZeroBurn);

  const baseIncense = request.usesIncenseOrCoils ? INCENSE_PENALTY_UG_M3 : 0;
  const protIncense =
    request.usesIncenseOrCoils && !levers.wetSealZeroBurn ? INCENSE_PENALTY_UG_M3 : 0;

  const baseCooking = COOKING_SPIKE_UG_M3[request.cookingFuel];
  const protCooking = levers.kitchenTadkaProtocol
    ? baseCooking * KITCHEN_TADKA_REDUCTION
    : baseCooking;

  const commuteHours = isWfh ? 0 : COMMUTE_HOURS;
  const commuteVent = COMMUTE_VENTILATION_M3_PER_HR[request.commuteMode];
  const baseCommuteMult = COMMUTE_EXPOSURE_MULTIPLIER[request.commuteMode];
  const protCommuteMult = levers.commuteShield
    ? Math.min(baseCommuteMult, PROTECTED_COMMUTE_CAP)
    : baseCommuteMult;

  const protOutdoorConc = levers.shiftWalkWindow
    ? telemetry.safeWindow.avgPm25
    : morningMean;
  const outdoorMaskFactor = levers.commuteShield ? N95_OUTDOOR_FACTOR : 1.0;

  return [
    {
      name: "Indoor Living & Sleep",
      hours: indoorHours,
      baselineUg: Math.round((meanAmbient * baseIo + baseIncense) * INDOOR_VENT_M3_PER_HR * indoorHours),
      protectedUg: Math.round((meanAmbient * protIo + protIncense) * INDOOR_VENT_M3_PER_HR * indoorHours),
    },
    {
      name: "Kitchen & Tadka",
      hours: KITCHEN_HOURS,
      baselineUg: Math.round((meanAmbient * baseIo + baseCooking) * KITCHEN_VENT_M3_PER_HR * KITCHEN_HOURS),
      protectedUg: Math.round((meanAmbient * protIo + protCooking) * KITCHEN_VENT_M3_PER_HR * KITCHEN_HOURS),
    },
    {
      name: "Daily Commute",
      hours: commuteHours,
      baselineUg: Math.round(meanAmbient * baseCommuteMult * commuteVent * commuteHours),
      protectedUg: Math.round(meanAmbient * protCommuteMult * commuteVent * commuteHours),
    },
    {
      name: "Outdoor Walk / Errands",
      hours: OUTDOOR_WALK_HOURS,
      baselineUg: Math.round(morningMean * OUTDOOR_WALK_VENT_M3_PER_HR * OUTDOOR_WALK_HOURS),
      protectedUg: Math.round(
        protOutdoorConc * outdoorMaskFactor * OUTDOOR_WALK_VENT_M3_PER_HR * OUTDOOR_WALK_HOURS
      ),
    },
  ];
}

/**
 * Computes 24-hour inhaled PM2.5 dose (µg/day) across four household
 * microenvironments (Indoor, Kitchen, Commute, Outdoor Walk), Berkeley Earth
 * cigarette equivalents, and weekly CO2e savings.
 */
export function computeImpactSummary(
  telemetry: CityTelemetry,
  request: PlanRequest,
  levers: ActiveLevers
): ImpactSummary {
  const microenvironments = computeZoneBreakdowns(telemetry, request, levers);
  const baselineDailyInhaledUg = microenvironments.reduce(
    (sum, zone) => sum + zone.baselineUg,
    0
  );
  const protectedDailyInhaledUg = microenvironments.reduce(
    (sum, zone) => sum + zone.protectedUg,
    0
  );
  const dailyDoseSavedUg = Math.max(
    0,
    baselineDailyInhaledUg - protectedDailyInhaledUg
  );
  const doseReductionPct =
    baselineDailyInhaledUg > 0
      ? Math.round((dailyDoseSavedUg / baselineDailyInhaledUg) * 100)
      : 0;

  const baselineCigarettesPerDay = round1(
    baselineDailyInhaledUg / INHALED_UG_PER_CIGARETTE
  );
  const protectedCigarettesPerDay = round1(
    protectedDailyInhaledUg / INHALED_UG_PER_CIGARETTE
  );

  return {
    baselineDailyInhaledUg,
    protectedDailyInhaledUg,
    dailyDoseSavedUg,
    doseReductionPct,
    baselineCigarettesPerDay,
    protectedCigarettesPerDay,
    cigarettesSavedPerDay: round1(
      Math.max(0, baselineCigarettesPerDay - protectedCigarettesPerDay)
    ),
    weeklyCo2eSavedKg: computeWeeklyCo2eSavings(request, levers),
    microenvironments,
  };
}

function resolveHourlyMultipliers(
  hourOfDay: number,
  inSafeWindow: boolean,
  baseIo: number,
  protIo: number,
  commuteMode: PlanRequest["commuteMode"],
  levers: ActiveLevers
): { baseMult: number; protMult: number } {
  const n95Factor = levers.commuteShield ? N95_OUTDOOR_FACTOR : 1;

  if (hourOfDay === 7) {
    return {
      baseMult: 1.15,
      protMult: levers.shiftWalkWindow ? protIo : 1.05 * n95Factor,
    };
  }

  if (inSafeWindow && levers.shiftWalkWindow) {
    return {
      baseMult: baseIo,
      protMult: levers.commuteShield ? N95_OUTDOOR_FACTOR : 0.9,
    };
  }

  const isCommuteHour =
    (hourOfDay === 9 || hourOfDay === 19) && commuteMode !== "wfh";
  if (isCommuteHour) {
    const cMult = COMMUTE_EXPOSURE_MULTIPLIER[commuteMode];
    return {
      baseMult: cMult,
      protMult: levers.commuteShield
        ? Math.min(cMult, PROTECTED_COMMUTE_CAP)
        : cMult,
    };
  }

  return { baseMult: baseIo, protMult: protIo };
}

function resolveCookingSpike(
  isCookingHour: boolean,
  cookingFuel: PlanRequest["cookingFuel"],
  reduceTadka: boolean
): { cookingAddBase: number; cookingAddProt: number } {
  if (!isCookingHour) {
    return { cookingAddBase: 0, cookingAddProt: 0 };
  }
  const cookingAddBase = COOKING_SPIKE_UG_M3[cookingFuel];
  const cookingAddProt = reduceTadka
    ? cookingAddBase * KITCHEN_TADKA_REDUCTION
    : cookingAddBase;
  return { cookingAddBase, cookingAddProt };
}

/**
 * Generates an hour-by-hour 24h baseline vs. protected PM2.5 exposure series
 * used by the chart and 3D time scrubber.
 */
export function computeHourlyDoseComparison(
  telemetry: CityTelemetry,
  request: PlanRequest,
  levers: ActiveLevers
): HourlyDosePoint[] {
  const baseIo = getIndoorIoRatio(request.hasPurifier, false);
  const protIo = getIndoorIoRatio(request.hasPurifier, levers.wetSealZeroBurn);
  const { startHour, endHour } = telemetry.safeWindow;

  return telemetry.hourly.map((point: HourlyTelemetryPoint) => {
    const h = point.hourOfDay;
    const inSafeWindow = h >= startHour && h < endHour;
    const { baseMult, protMult } = resolveHourlyMultipliers(
      h,
      inSafeWindow,
      baseIo,
      protIo,
      request.commuteMode,
      levers
    );
    const { cookingAddBase, cookingAddProt } = resolveCookingSpike(
      h === 8 || h === 20,
      request.cookingFuel,
      levers.kitchenTadkaProtocol
    );

    return {
      hourLabel: point.hourLabel,
      hourOfDay: h,
      ambientPm25: point.pm25,
      baselineExposureUgM3: round1(point.pm25 * baseMult + cookingAddBase),
      protectedExposureUgM3: round1(point.pm25 * protMult + cookingAddProt),
      inSafeWindow,
    };
  });
}
