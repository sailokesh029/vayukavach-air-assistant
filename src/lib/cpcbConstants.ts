/**
 * Official India Central Pollution Control Board (CPCB) National AQI (NAQI)
 * breakpoints and color/advisory metadata.
 * Matches DESIGN.md locked CPCB severity tokens.
 */

export type CpcbCategory =
  | "Good"
  | "Satisfactory"
  | "Moderate"
  | "Poor"
  | "Very Poor"
  | "Severe";

export type PollutantKey = "PM2.5" | "PM10" | "NO2" | "SO2" | "CO" | "O3";

export interface Breakpoint {
  cLow: number;
  cHigh: number;
  iLow: number;
  iHigh: number;
}

export interface CategoryMetadata {
  max: number;
  category: CpcbCategory;
  colorHex: string;
  textColorHex: string;
  surfaceTintHex: string;
  advisory: string;
}

export const MAX_CPCB_NAQI = 500;
export const UG_PER_MG = 1000;

/**
 * Linear sub-index interpolation breakpoints specified by CPCB NAQI standards.
 * CO breakpoints use mg/m³; all other pollutants use µg/m³.
 */
export const CPCB_BREAKPOINTS: Record<PollutantKey, Breakpoint[]> = {
  "PM2.5": [
    { cLow: 0, cHigh: 30, iLow: 0, iHigh: 50 },
    { cLow: 30, cHigh: 60, iLow: 51, iHigh: 100 },
    { cLow: 60, cHigh: 90, iLow: 101, iHigh: 200 },
    { cLow: 90, cHigh: 120, iLow: 201, iHigh: 300 },
    { cLow: 120, cHigh: 250, iLow: 301, iHigh: 400 },
    { cLow: 250, cHigh: 500, iLow: 401, iHigh: 500 },
  ],
  PM10: [
    { cLow: 0, cHigh: 50, iLow: 0, iHigh: 50 },
    { cLow: 50, cHigh: 100, iLow: 51, iHigh: 100 },
    { cLow: 100, cHigh: 250, iLow: 101, iHigh: 200 },
    { cLow: 250, cHigh: 350, iLow: 201, iHigh: 300 },
    { cLow: 350, cHigh: 430, iLow: 301, iHigh: 400 },
    { cLow: 430, cHigh: 600, iLow: 401, iHigh: 500 },
  ],
  NO2: [
    { cLow: 0, cHigh: 40, iLow: 0, iHigh: 50 },
    { cLow: 40, cHigh: 80, iLow: 51, iHigh: 100 },
    { cLow: 80, cHigh: 180, iLow: 101, iHigh: 200 },
    { cLow: 180, cHigh: 280, iLow: 201, iHigh: 300 },
    { cLow: 280, cHigh: 400, iLow: 301, iHigh: 400 },
    { cLow: 400, cHigh: 600, iLow: 401, iHigh: 500 },
  ],
  SO2: [
    { cLow: 0, cHigh: 40, iLow: 0, iHigh: 50 },
    { cLow: 40, cHigh: 80, iLow: 51, iHigh: 100 },
    { cLow: 80, cHigh: 380, iLow: 101, iHigh: 200 },
    { cLow: 380, cHigh: 800, iLow: 201, iHigh: 300 },
    { cLow: 800, cHigh: 1600, iLow: 301, iHigh: 400 },
    { cLow: 1600, cHigh: 2200, iLow: 401, iHigh: 500 },
  ],
  CO: [
    { cLow: 0, cHigh: 1.0, iLow: 0, iHigh: 50 },
    { cLow: 1.0, cHigh: 2.0, iLow: 51, iHigh: 100 },
    { cLow: 2.0, cHigh: 10.0, iLow: 101, iHigh: 200 },
    { cLow: 10.0, cHigh: 17.0, iLow: 201, iHigh: 300 },
    { cLow: 17.0, cHigh: 34.0, iLow: 301, iHigh: 400 },
    { cLow: 34.0, cHigh: 50.0, iLow: 401, iHigh: 500 },
  ],
  O3: [
    { cLow: 0, cHigh: 50, iLow: 0, iHigh: 50 },
    { cLow: 50, cHigh: 100, iLow: 51, iHigh: 100 },
    { cLow: 100, cHigh: 168, iLow: 101, iHigh: 200 },
    { cLow: 168, cHigh: 208, iLow: 201, iHigh: 300 },
    { cLow: 208, cHigh: 748, iLow: 301, iHigh: 400 },
    { cLow: 748, cHigh: 950, iLow: 401, iHigh: 500 },
  ],
};

/**
 * Severity band thresholds, CPCB badge palette (`colorHex` for graphical arcs/strokes
 * and WCAG AA+ `textColorHex` >= 6.2:1 for legible text), and non-NCR advisories.
 */
export const CPCB_CATEGORY_METADATA: CategoryMetadata[] = [
  {
    max: 50,
    category: "Good",
    colorHex: "#15803D",
    textColorHex: "#166534",
    surfaceTintHex: "#DCFCE7",
    advisory:
      "Minimal health impact. Normal outdoor exercise and cross-ventilation are safe.",
  },
  {
    max: 100,
    category: "Satisfactory",
    colorHex: "#65A30D",
    textColorHex: "#3F6212",
    surfaceTintHex: "#ECFCCB",
    advisory:
      "Minor breathing discomfort possible for ultra-sensitive elders or asthmatics during peak traffic.",
  },
  {
    max: 200,
    category: "Moderate",
    colorHex: "#CA8A04",
    textColorHex: "#854D0E",
    surfaceTintHex: "#FEF9C3",
    advisory:
      "Breathing discomfort possible for children, elders, and people with asthma or heart disease. Prefer afternoon outdoor windows.",
  },
  {
    max: 300,
    category: "Poor",
    colorHex: "#EA580C",
    textColorHex: "#9A3412",
    surfaceTintHex: "#FFEDD5",
    advisory:
      "Prolonged exposure causes breathing discomfort for most residents. Avoid morning walks and wear a fitted N95 in traffic.",
  },
  {
    max: 400,
    category: "Very Poor",
    colorHex: "#DC2626",
    textColorHex: "#991B1B",
    surfaceTintHex: "#FEE2E2",
    advisory:
      "Respiratory illness risk on prolonged exposure. Keep elders and schoolchildren indoors during inversion hours; run exhaust during cooking only.",
  },
  {
    max: 500,
    category: "Severe",
    colorHex: "#881337",
    textColorHex: "#881337",
    surfaceTintHex: "#FFE4E6",
    advisory:
      "Health emergency: affects healthy people and severely impacts elders and children. Seal entry drafts, halt outdoor exertion, and mandate fitted N95 outdoors.",
  },
];

/**
 * Rounds a finite number to one decimal place for display and CPCB consistency.
 */
export function round1(val: number): number {
  return Math.round(val * 10) / 10;
}
