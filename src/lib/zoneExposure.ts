import type { CommuteMode, CookingFuel, PlanRequest } from "./schemas";
import type { CityTelemetry } from "./telemetry";
import { computeSubIndex, getCpcbCategoryMeta, type CpcbCategory } from "./cpcb";
import {
  COMMUTE_EXPOSURE_MULTIPLIER,
  COOKING_SPIKE_UG_M3,
  getIndoorIoRatio,
  INCENSE_PENALTY_UG_M3,
  INCENSE_RESIDUAL_SEALED_UG_M3,
  KITCHEN_BASE_ZONE_FACTOR,
  KITCHEN_TADKA_REDUCTION,
  type ActiveLevers,
} from "./impactConstants";

export interface ActiveZoneExposure {
  commuteMode: CommuteMode;
  cookingFuel: CookingFuel;
  usesIncenseOrCoils: boolean;
  hasPurifier: boolean;
  indoorPm25: number;
  indoorNaqi: number;
  indoorColorHex: string;
  indoorTextColorHex: string;
  zonePm25: number;
  zoneNaqi: number;
  zoneCategory: CpcbCategory;
  zoneColorHex: string;
  zoneTextColorHex: string;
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

function resolveCommuteZonePm25(
  mode: CommuteMode,
  ambientPm25: number,
  indoorPm25: number,
  safeWindowAvgPm25: number,
  levers: ActiveLevers
): number {
  switch (mode) {
    case "two_wheeler_auto": {
      const roadPm25 = ambientPm25 * COMMUTE_EXPOSURE_MULTIPLIER.two_wheeler_auto;
      return Math.max(4, Math.round(roadPm25 * (levers.commuteShield ? 0.55 : 1)));
    }
    case "walk_cycle": {
      const walkBase = levers.shiftWalkWindow ? safeWindowAvgPm25 : ambientPm25;
      return Math.max(
        4,
        Math.round(walkBase * 1.25 * (levers.commuteShield ? 0.5 : 1))
      );
    }
    case "car_recirculate": {
      const carPm25 =
        ambientPm25 *
        COMMUTE_EXPOSURE_MULTIPLIER.car_recirculate *
        (levers.commuteShield ? 0.8 : 1);
      return Math.max(4, Math.round(carPm25));
    }
    case "metro_ac_bus":
      return Math.max(
        4,
        Math.round(ambientPm25 * COMMUTE_EXPOSURE_MULTIPLIER.metro_ac_bus)
      );
    case "wfh":
      return indoorPm25;
  }
}

/**
 * Computes real-time breathing-zone PM2.5 and CPCB sub-index for the user's
 * selected commute mode, cooking fuel, incense/coils, purifier, and active levers.
 */
export function computeActiveZoneExposure(
  telemetry: CityTelemetry,
  request: PlanRequest,
  levers: ActiveLevers
): ActiveZoneExposure {
  const ambientPm25 = Math.max(4, telemetry.current.pm25);
  const indoorIo = getIndoorIoRatio(request.hasPurifier, levers.wetSealZeroBurn);

  const rawCookingSpike = COOKING_SPIKE_UG_M3[request.cookingFuel];
  const kitchenSpikeUgM3 = Math.round(
    rawCookingSpike *
      (levers.kitchenTadkaProtocol
        ? KITCHEN_TADKA_REDUCTION
        : KITCHEN_BASE_ZONE_FACTOR)
  );
  let incenseSpikeUgM3 = 0;
  if (request.usesIncenseOrCoils) {
    incenseSpikeUgM3 = levers.wetSealZeroBurn
      ? INCENSE_RESIDUAL_SEALED_UG_M3
      : INCENSE_PENALTY_UG_M3;
  }

  const indoorPm25 = Math.max(
    4,
    Math.round(ambientPm25 * indoorIo + kitchenSpikeUgM3 * 0.6 + incenseSpikeUgM3)
  );
  const indoorNaqi = computeSubIndex("PM2.5", indoorPm25);
  const indoorMeta = getCpcbCategoryMeta(indoorNaqi);

  const zonePm25 = resolveCommuteZonePm25(
    request.commuteMode,
    ambientPm25,
    indoorPm25,
    telemetry.safeWindow.avgPm25,
    levers
  );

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
    indoorTextColorHex: indoorMeta.textColorHex,
    zonePm25,
    zoneNaqi,
    zoneCategory: zoneMeta.category,
    zoneColorHex: zoneMeta.colorHex,
    zoneTextColorHex: zoneMeta.textColorHex,
    zoneTintHex: zoneMeta.surfaceTintHex,
    zoneLabel: labels.zoneLabel,
    shortModeLabel: labels.shortModeLabel,
    kitchenSpikeUgM3,
    incenseSpikeUgM3,
    memberCount,
  };
}
