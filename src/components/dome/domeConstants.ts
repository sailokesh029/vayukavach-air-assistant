import type { CommuteMode, PlanRequest } from "@/lib/schemas";
import type { ActiveLevers, ActiveZoneExposure } from "@/lib/impactModel";

export interface InspectedHourTelemetry {
  hourLabel: string;
  pm25: number;
  windSpeedKmh: number;
  inversionRisk: "HIGH" | "MODERATE" | "LOW";
  naqi: number;
  colorHex: string;
  textColorHex?: string;
}

export interface AtmosphericDome3DProps {
  city: string;
  naqi: number;
  pm25: number;
  windSpeedKmh: number;
  inversionRisk: "HIGH" | "MODERATE" | "LOW";
  protectedDoseUg: number;
  baselineDoseUg: number;
  colorHex: string;
  request: PlanRequest;
  activeLevers: ActiveLevers;
  zone: ActiveZoneExposure;
  inspectedHour?: InspectedHourTelemetry | null;
}

export const DEG_TO_RAD = Math.PI / 180;
export const DOME_RADIUS = 8.4;
export const DOME_CENTER_Z = -1.6;
export const GROUND_RADIUS = 13.6;
export const EXCLUSION_RADIUS = DOME_RADIUS + 0.55;
export const TEAL_RGB: [number, number, number] = [15, 118, 110];
export const EMBER_RGB: [number, number, number] = [217, 119, 6];

export const BASE_YAW = 35;
export const BASE_PITCH = 27;
export const MAX_ORBIT_DEG = 9;

export const LID_ALTITUDE: Record<AtmosphericDome3DProps["inversionRisk"], number> = {
  HIGH: 5.4,
  MODERATE: 8.5,
  LOW: 11.2,
};

export const LID_OPACITY: Record<AtmosphericDome3DProps["inversionRisk"], number> = {
  HIGH: 0.22,
  MODERATE: 0.12,
  LOW: 0.045,
};

export const HEIGHT_GAMMA: Record<AtmosphericDome3DProps["inversionRisk"], number> = {
  HIGH: 2.25,
  MODERATE: 1.5,
  LOW: 1.0,
};

export const LID_LABEL: Record<AtmosphericDome3DProps["inversionRisk"], string> = {
  HIGH: "Low Lid ~180m",
  MODERATE: "Mid Lid ~450m",
  LOW: "High Lid ~900m",
};

export const COOKING_SHORT: Record<PlanRequest["cookingFuel"], string> = {
  lpg_no_exhaust: "LPG No Exhaust",
  lpg_with_exhaust: "LPG + Chimney",
  electric_induction: "Induction",
};

export const PIN_TAG: Record<CommuteMode, string> = {
  wfh: "YOU · WFH",
  walk_cycle: "YOU · WALK",
  two_wheeler_auto: "YOU · 2W/AUTO",
  car_recirculate: "YOU · AC CAR",
  metro_ac_bus: "YOU · METRO",
};

export interface BoxPalette {
  top: string;
  front: string;
  right: string;
  left: string;
  back: string;
}

export const BUILDING_PALETTE: BoxPalette = {
  top: "#F8F6F0",
  front: "#E3DDD2",
  right: "#D1CABC",
  left: "#C7C0B0",
  back: "#D5CFC2",
};

export const PARAPET_PALETTE: BoxPalette = {
  top: "#EFEBE1",
  front: "#D1CAB9",
  right: "#BFB7A6",
  left: "#B9B19F",
  back: "#C5BEB0",
};

export const OUTER_TOWER_PALETTE: BoxPalette = {
  top: "#E2DDD2",
  front: "#CFC9BC",
  right: "#C0B9AB",
  left: "#B8B1A3",
  back: "#C5BFB2",
};

export const BALCONY_SHIELD_PALETTE: BoxPalette = {
  top: "rgba(15, 118, 110, 0.18)",
  front: "rgba(15, 118, 110, 0.14)",
  right: "rgba(15, 118, 110, 0.12)",
  left: "rgba(15, 118, 110, 0.10)",
  back: "rgba(15, 118, 110, 0.10)",
};

export const PURIFIER_PALETTE: BoxPalette = {
  top: "#2DD4BF",
  front: "#0F766E",
  right: "#0B5E57",
  left: "#0B5E57",
  back: "#0B5E57",
};

export const COURTYARD_PALETTE: BoxPalette = {
  top: "rgba(15, 118, 110, 0.22)",
  front: "rgba(15, 118, 110, 0.42)",
  right: "rgba(15, 118, 110, 0.34)",
  left: "rgba(15, 118, 110, 0.28)",
  back: "rgba(15, 118, 110, 0.24)",
};

export const AUTO_CHASSIS_PALETTE: BoxPalette = {
  top: "#FACC15",
  front: "#CA8A04",
  right: "#A16207",
  left: "#A16207",
  back: "#EAB308",
};

export const AUTO_HOOD_PALETTE: BoxPalette = {
  top: "#15803D",
  front: "#166534",
  right: "#14532D",
  left: "#14532D",
  back: "#166534",
};

export const CAR_PALETTE: BoxPalette = {
  top: "#F8FAFC",
  front: "#94A3B8",
  right: "#64748B",
  left: "#64748B",
  back: "#CBD5E1",
};

export const METRO_PALETTE: BoxPalette = {
  top: "#F1F5F9",
  front: "#0F766E",
  right: "#1E293B",
  left: "#1E293B",
  back: "#334155",
};
