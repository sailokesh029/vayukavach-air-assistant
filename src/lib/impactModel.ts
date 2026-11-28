import type { CommuteMode, CookingFuel, PlanRequest } from "./schemas";
import type { CityTelemetry, HourlyTelemetryPoint } from "./telemetry";
import {
  computeSubIndex,
  getCpcbCategoryMeta,
  type CpcbCategory,
} from "./cpcb";

export type LeverKey =
  | "shiftWalkWindow"
  | "commuteShield"
  | "wetSealZeroBurn"
  | "kitchenTadkaProtocol";

export type ActiveLevers = Record<LeverKey, boolean>;

export interface LeverDefinition {
  key: LeverKey;
  title: string;
  description: string;
  zeroEquipmentSafe: boolean;
}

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

// Berkeley Earth equivalence: 22 µg/m³ ambient 24h PM2.5 ≈ 1 cigarette/day.
// At standard adult daily inhalation volume (~18 m³/day), 1 cigarette eq ≈ 396 µg/day inhaled PM2.5.
export const BERKELEY_EARTH_UG_M3_PER_CIG = 22;
export const STANDARD_DAILY_INHALATION_M3 = 18;
export const INHALED_UG_PER_CIGARETTE =
  BERKELEY_EARTH_UG_M3_PER_CIG * STANDARD_DAILY_INHALATION_M3; // 396 µg

export const DEFAULT_ACTIVE_LEVERS: ActiveLevers = {
  shiftWalkWindow: true,
  commuteShield: true,
  wetSealZeroBurn: true,
  kitchenTadkaProtocol: true,
};

export function getImpactLevers(
  hasPurifier: boolean,
  commuteMode?: CommuteMode
): LeverDefinition[] {
  const isWfh = commuteMode === "wfh";
  return [
    {
      key: "shiftWalkWindow",
      title: "Shift Walk to 2h Cleanest Window",
      description:
        "Move outdoor walk & errands out of peak smog hours into the cleanest 2-hour window.",
      zeroEquipmentSafe: true,
    },
    {
      key: "commuteShield",
      title: isWfh
        ? "Fitted N95 for Quick Local Errands"
        : "Metro / AC Recirculate + Fitted N95",
      description: isWfh
        ? "Wear a nose-clip sealed N95 when stepping onto busy roads for market or school pickups."
        : "Replace open roadside tailpipe exposure with enclosed transit or a nose-clip sealed N95.",
      zeroEquipmentSafe: true,
    },
    {
      key: "wetSealZeroBurn",
      title: hasPurifier
        ? "Seal Drafts, Run Purifier & Zero Coils"
        : "Damp-Cloth Door Seal, Pocha & Zero Coils",
      description: hasPurifier
        ? "Seal window gaps, keep bedroom purifier running continuously, and stop agarbatti/mosquito coils."
        : "Tuck damp cloth at door gaps, wet-mop (pocha) instead of dry jhadu, and swap coils/incense for electric vaporizers.",
      zeroEquipmentSafe: true,
    },
    {
      key: "kitchenTadkaProtocol",
      title: "Tadka Exhaust & Timed Ventilation",
      description:
        "Cover pans, run kitchen exhaust only while cooking, and cross-ventilate during the 2h safe window.",
      zeroEquipmentSafe: true,
    },
  ];
}

const COMMUTE_EXPOSURE_MULTIPLIER: Record<CommuteMode, number> = {
  two_wheeler_auto: 1.75,
  walk_cycle: 1.35,
  car_recirculate: 0.55,
  metro_ac_bus: 0.38,
  wfh: 0,
};

const COMMUTE_VENTILATION_M3_PER_HR: Record<CommuteMode, number> = {
  two_wheeler_auto: 0.85,
  walk_cycle: 1.55,
  car_recirculate: 0.65,
  metro_ac_bus: 0.7,
  wfh: 0,
};

const COOKING_SPIKE_UG_M3: Record<CookingFuel, number> = {
  lpg_no_exhaust: 95,
  lpg_with_exhaust: 38,
  electric_induction: 12,
};

const WEEKLY_COMMUTE_CO2E_SAVED_KG: Record<CommuteMode, number> = {
  two_wheeler_auto: 6.8,
  car_recirculate: 13.5,
  walk_cycle: 0.4,
  metro_ac_bus: 1.2,
  wfh: 0,
};

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function computeImpactSummary(
  telemetry: CityTelemetry,
  request: PlanRequest,
  levers: ActiveLevers
): ImpactSummary {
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

  const safeWindowMean = telemetry.safeWindow.avgPm25;

  // 1. Indoor Living & Sleeping (20h if WFH, else 18.5h)
  const isWfh = request.commuteMode === "wfh";
  const indoorHours = isWfh ? 20.0 : 18.5;
  const indoorVent = 0.48; // m³/h resting/light indoor

  const baseIoRatio = request.hasPurifier ? 0.32 : 0.82;
  const protectedIoRatio = request.hasPurifier
    ? levers.wetSealZeroBurn
      ? 0.24
      : 0.32
    : levers.wetSealZeroBurn
      ? 0.56
      : 0.82;

  const incensePenaltyUgM3 = request.usesIncenseOrCoils ? 32 : 0;
  const protectedIncenseUgM3 =
    request.usesIncenseOrCoils && !levers.wetSealZeroBurn ? 32 : 0;

  const baseIndoorConc = meanAmbient * baseIoRatio + incensePenaltyUgM3;
  const protIndoorConc = meanAmbient * protectedIoRatio + protectedIncenseUgM3;

  const baseIndoorUg = baseIndoorConc * indoorVent * indoorHours;
  const protIndoorUg = protIndoorConc * indoorVent * indoorHours;

  // 2. Kitchen Cooking Window (1.5h/day)
  const kitchenHours = 1.5;
  const kitchenVent = 0.72;
  const baseCookingSpike = COOKING_SPIKE_UG_M3[request.cookingFuel];
  const protCookingSpike = levers.kitchenTadkaProtocol
    ? baseCookingSpike * 0.35
    : baseCookingSpike;

  const baseKitchenUg =
    (meanAmbient * baseIoRatio + baseCookingSpike) * kitchenVent * kitchenHours;
  const protKitchenUg =
    (meanAmbient * protectedIoRatio + protCookingSpike) *
    kitchenVent *
    kitchenHours;

  // 3. Peak Commute (1.5h/day if not WFH)
  const commuteHours = isWfh ? 0 : 1.5;
  const commuteVent = COMMUTE_VENTILATION_M3_PER_HR[request.commuteMode];
  const baseCommuteMult = COMMUTE_EXPOSURE_MULTIPLIER[request.commuteMode];
  const protCommuteMult = levers.commuteShield
    ? Math.min(baseCommuteMult, 0.28)
    : baseCommuteMult;

  const baseCommuteUg = meanAmbient * baseCommuteMult * commuteVent * commuteHours;
  const protCommuteUg = meanAmbient * protCommuteMult * commuteVent * commuteHours;

  // 4. Outdoor Walk / Errands (1.0h/day; breathing rate 1.65 m³/h)
  const outdoorHours = 1.0;
  const outdoorVent = 1.65;
  const baseOutdoorConc = morningMean;
  const protOutdoorConc = levers.shiftWalkWindow ? safeWindowMean : morningMean;
  const outdoorMaskFactor = levers.commuteShield ? 0.45 : 1.0;

  const baseOutdoorUg = baseOutdoorConc * outdoorVent * outdoorHours;
  const protOutdoorUg =
    protOutdoorConc * outdoorMaskFactor * outdoorVent * outdoorHours;

  const baselineDailyInhaledUg = Math.round(
    baseIndoorUg + baseKitchenUg + baseCommuteUg + baseOutdoorUg
  );
  const protectedDailyInhaledUg = Math.round(
    protIndoorUg + protKitchenUg + protCommuteUg + protOutdoorUg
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
  const cigarettesSavedPerDay = round1(
    Math.max(0, baselineCigarettesPerDay - protectedCigarettesPerDay)
  );

  let weeklyCo2eSavedKg = 0;
  if (levers.commuteShield) {
    weeklyCo2eSavedKg += WEEKLY_COMMUTE_CO2E_SAVED_KG[request.commuteMode];
  }
  if (levers.wetSealZeroBurn && request.usesIncenseOrCoils) {
    weeklyCo2eSavedKg += 0.9;
  }
  if (levers.kitchenTadkaProtocol && request.cookingFuel !== "electric_induction") {
    weeklyCo2eSavedKg += 0.8;
  }
  if (levers.shiftWalkWindow) {
    weeklyCo2eSavedKg += 0.4;
  }

  return {
    baselineDailyInhaledUg,
    protectedDailyInhaledUg,
    dailyDoseSavedUg,
    doseReductionPct,
    baselineCigarettesPerDay,
    protectedCigarettesPerDay,
    cigarettesSavedPerDay,
    weeklyCo2eSavedKg: round1(weeklyCo2eSavedKg),
    microenvironments: [
      {
        name: "Indoor Living & Sleep",
        hours: indoorHours,
        baselineUg: Math.round(baseIndoorUg),
        protectedUg: Math.round(protIndoorUg),
      },
      {
        name: "Kitchen & Tadka",
        hours: kitchenHours,
        baselineUg: Math.round(baseKitchenUg),
        protectedUg: Math.round(protKitchenUg),
      },
      {
        name: "Daily Commute",
        hours: commuteHours,
        baselineUg: Math.round(baseCommuteUg),
        protectedUg: Math.round(protCommuteUg),
      },
      {
        name: "Outdoor Walk / Errands",
        hours: outdoorHours,
        baselineUg: Math.round(baseOutdoorUg),
        protectedUg: Math.round(protOutdoorUg),
      },
    ],
  };
}

export function computeHourlyDoseComparison(
  telemetry: CityTelemetry,
  request: PlanRequest,
  levers: ActiveLevers
): HourlyDosePoint[] {
  const baseIo = request.hasPurifier ? 0.32 : 0.82;
  const protIo = request.hasPurifier
    ? levers.wetSealZeroBurn
      ? 0.24
      : 0.32
    : levers.wetSealZeroBurn
      ? 0.56
      : 0.82;

  const { startHour, endHour } = telemetry.safeWindow;

  return telemetry.hourly.map((point: HourlyTelemetryPoint) => {
    const h = point.hourOfDay;
    const inSafeWindow = h >= startHour && h < endHour;
    const isMorningWalk = h === 7;
    const isCommuteHour = (h === 9 || h === 19) && request.commuteMode !== "wfh";
    const isCookingHour = h === 8 || h === 20;

    let baseMult = baseIo;
    let protMult = protIo;

    if (isMorningWalk) {
      baseMult = 1.15;
      protMult = levers.shiftWalkWindow ? protIo : 1.05 * (levers.commuteShield ? 0.45 : 1);
    } else if (inSafeWindow && levers.shiftWalkWindow) {
      protMult = levers.commuteShield ? 0.45 : 0.9;
    } else if (isCommuteHour) {
      const cMult = COMMUTE_EXPOSURE_MULTIPLIER[request.commuteMode];
      baseMult = cMult;
      protMult = levers.commuteShield ? Math.min(cMult, 0.28) : cMult;
    }

    const cookingAddBase = isCookingHour
      ? COOKING_SPIKE_UG_M3[request.cookingFuel]
      : 0;
    const cookingAddProt = isCookingHour
      ? levers.kitchenTadkaProtocol
        ? cookingAddBase * 0.35
        : cookingAddBase
      : 0;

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

export interface ActiveZoneExposure {
  commuteMode: CommuteMode;
  cookingFuel: CookingFuel;
  usesIncenseOrCoils: boolean;
  hasPurifier: boolean;
  indoorPm25: number;
  indoorNaqi: number;
  indoorColorHex: string;
  zonePm25: number;
  zoneNaqi: number;
  zoneCategory: CpcbCategory;
  zoneColorHex: string;
  zoneTintHex: string;
  zoneLabel: string;
  shortModeLabel: string;
  kitchenSpikeUgM3: number;
  incenseSpikeUgM3: number;
  memberCount: number;
}

const ZONE_LABELS: Record<
  CommuteMode,
  { zoneLabel: string; shortModeLabel: string }
> = {
  two_wheeler_auto: {
    zoneLabel: "Open Road · 2W / Auto",
    shortModeLabel: "2W/Auto",
  },
  walk_cycle: {
    zoneLabel: "Footpath · Walk / Cycle",
    shortModeLabel: "Walk",
  },
  car_recirculate: {
    zoneLabel: "AC Car Cabin",
    shortModeLabel: "AC Car",
  },
  metro_ac_bus: {
    zoneLabel: "Metro / AC Coach",
    shortModeLabel: "Metro",
  },
  wfh: {
    zoneLabel: "Home Desk · WFH",
    shortModeLabel: "WFH",
  },
};

/**
 * Computes real-time breathing-zone PM2.5 and CPCB sub-index for the user's
 * selected household mode, fuel, incense/coils, purifier, and protective levers.
 */
export function computeActiveZoneExposure(
  telemetry: CityTelemetry,
  request: PlanRequest,
  levers: ActiveLevers
): ActiveZoneExposure {
  const ambientPm25 = Math.max(4, telemetry.current.pm25);

  const indoorIo = request.hasPurifier
    ? levers.wetSealZeroBurn
      ? 0.24
      : 0.32
    : levers.wetSealZeroBurn
      ? 0.56
      : 0.82;

  const rawCookingSpike = COOKING_SPIKE_UG_M3[request.cookingFuel];
  const kitchenSpikeUgM3 = Math.round(
    rawCookingSpike * (levers.kitchenTadkaProtocol ? 0.35 : 0.75)
  );
  const incenseSpikeUgM3 = request.usesIncenseOrCoils
    ? levers.wetSealZeroBurn
      ? 8
      : 32
    : 0;

  const indoorPm25 = Math.max(
    4,
    Math.round(ambientPm25 * indoorIo + kitchenSpikeUgM3 * 0.6 + incenseSpikeUgM3)
  );
  const indoorNaqi = computeSubIndex("PM2.5", indoorPm25);
  const indoorMeta = getCpcbCategoryMeta(indoorNaqi);

  let zonePm25 = indoorPm25;
  switch (request.commuteMode) {
    case "two_wheeler_auto": {
      const roadPm25 = ambientPm25 * COMMUTE_EXPOSURE_MULTIPLIER.two_wheeler_auto;
      zonePm25 = Math.max(
        4,
        Math.round(roadPm25 * (levers.commuteShield ? 0.55 : 1))
      );
      break;
    }
    case "walk_cycle": {
      const walkBase = levers.shiftWalkWindow
        ? telemetry.safeWindow.avgPm25
        : ambientPm25;
      const walkPm25 = walkBase * 1.25;
      zonePm25 = Math.max(
        4,
        Math.round(walkPm25 * (levers.commuteShield ? 0.5 : 1))
      );
      break;
    }
    case "car_recirculate": {
      const carPm25 =
        ambientPm25 *
        COMMUTE_EXPOSURE_MULTIPLIER.car_recirculate *
        (levers.commuteShield ? 0.8 : 1);
      zonePm25 = Math.max(4, Math.round(carPm25));
      break;
    }
    case "metro_ac_bus": {
      const metroPm25 = ambientPm25 * COMMUTE_EXPOSURE_MULTIPLIER.metro_ac_bus;
      zonePm25 = Math.max(4, Math.round(metroPm25));
      break;
    }
    case "wfh": {
      zonePm25 = indoorPm25;
      break;
    }
  }

  const zoneNaqi = computeSubIndex("PM2.5", zonePm25);
  const zoneMeta = getCpcbCategoryMeta(zoneNaqi);
  const labels = ZONE_LABELS[request.commuteMode];
  const memberCount =
    Number(request.householdMembers.elderOrRespiratory) +
    Number(request.householdMembers.schoolChild) +
    Number(request.householdMembers.adultCommuter);

  return {
    commuteMode: request.commuteMode,
    cookingFuel: request.cookingFuel,
    usesIncenseOrCoils: request.usesIncenseOrCoils,
    hasPurifier: request.hasPurifier,
    indoorPm25,
    indoorNaqi,
    indoorColorHex: indoorMeta.colorHex,
    zonePm25,
    zoneNaqi,
    zoneCategory: zoneMeta.category,
    zoneColorHex: zoneMeta.colorHex,
    zoneTintHex: zoneMeta.surfaceTintHex,
    zoneLabel: labels.zoneLabel,
    shortModeLabel: labels.shortModeLabel,
    kitchenSpikeUgM3,
    incenseSpikeUgM3,
    memberCount,
  };
}
