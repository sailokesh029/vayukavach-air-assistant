import type { CommuteMode, CookingFuel } from "./schemas";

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

// Berkeley Earth equivalence: 22 µg/m³ ambient 24h PM2.5 ≈ 1 cigarette/day.
// At standard adult daily inhalation volume (~18 m³/day), 1 cigarette eq ≈ 396 µg/day inhaled PM2.5.
export const BERKELEY_EARTH_UG_M3_PER_CIG = 22;
export const STANDARD_DAILY_INHALATION_M3 = 18;
export const INHALED_UG_PER_CIGARETTE =
  BERKELEY_EARTH_UG_M3_PER_CIG * STANDARD_DAILY_INHALATION_M3; // 396 µg

export const INDOOR_IO_PURIFIER_SEALED = 0.24;
export const INDOOR_IO_PURIFIER_BASE = 0.32;
export const INDOOR_IO_UNPURIFIED_SEALED = 0.56;
export const INDOOR_IO_UNPURIFIED_BASE = 0.82;

export const INCENSE_PENALTY_UG_M3 = 32;
export const INCENSE_RESIDUAL_SEALED_UG_M3 = 8;
export const KITCHEN_TADKA_REDUCTION = 0.35;
export const KITCHEN_BASE_ZONE_FACTOR = 0.75;

export const INDOOR_HOURS_WFH = 20.0;
export const INDOOR_HOURS_COMMUTE = 18.5;
export const INDOOR_VENT_M3_PER_HR = 0.48;
export const KITCHEN_HOURS = 1.5;
export const KITCHEN_VENT_M3_PER_HR = 0.72;
export const COMMUTE_HOURS = 1.5;
export const PROTECTED_COMMUTE_CAP = 0.28;
export const OUTDOOR_WALK_HOURS = 1.0;
export const OUTDOOR_WALK_VENT_M3_PER_HR = 1.65;
export const N95_OUTDOOR_FACTOR = 0.45;

export const CO2E_ZERO_BURN_KG_WK = 0.9;
export const CO2E_KITCHEN_LID_KG_WK = 0.8;
export const CO2E_WALK_SHIFT_KG_WK = 0.4;

export const DEFAULT_ACTIVE_LEVERS: ActiveLevers = {
  shiftWalkWindow: true,
  commuteShield: true,
  wetSealZeroBurn: true,
  kitchenTadkaProtocol: true,
};

export const COMMUTE_EXPOSURE_MULTIPLIER: Record<CommuteMode, number> = {
  two_wheeler_auto: 1.75,
  walk_cycle: 1.35,
  car_recirculate: 0.55,
  metro_ac_bus: 0.38,
  wfh: 0,
};

export const COMMUTE_VENTILATION_M3_PER_HR: Record<CommuteMode, number> = {
  two_wheeler_auto: 0.85,
  walk_cycle: 1.55,
  car_recirculate: 0.65,
  metro_ac_bus: 0.7,
  wfh: 0,
};

export const COOKING_SPIKE_UG_M3: Record<CookingFuel, number> = {
  lpg_no_exhaust: 95,
  lpg_with_exhaust: 38,
  electric_induction: 12,
};

export const WEEKLY_COMMUTE_CO2E_SAVED_KG: Record<CommuteMode, number> = {
  two_wheeler_auto: 6.8,
  car_recirculate: 13.5,
  walk_cycle: 0.4,
  metro_ac_bus: 1.2,
  wfh: 0,
};

/**
 * Resolves the indoor-to-outdoor (I/O) PM2.5 infiltration ratio for a home
 * given purifier ownership and whether damp-cloth door sealing is active.
 */
export function getIndoorIoRatio(
  hasPurifier: boolean,
  wetSealActive: boolean
): number {
  if (hasPurifier) {
    return wetSealActive ? INDOOR_IO_PURIFIER_SEALED : INDOOR_IO_PURIFIER_BASE;
  }
  return wetSealActive
    ? INDOOR_IO_UNPURIFIED_SEALED
    : INDOOR_IO_UNPURIFIED_BASE;
}

/**
 * Returns the 4 interactive habit levers tailored to purifier ownership and commute mode.
 * Guarantees zero purifier/HEPA/MERV mentions when `hasPurifier === false`.
 */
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
