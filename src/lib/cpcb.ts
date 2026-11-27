import { isDelhiNcrCity } from "./schemas";

export type CpcbCategory =
  | "Good"
  | "Satisfactory"
  | "Moderate"
  | "Poor"
  | "Very Poor"
  | "Severe";

export type PollutantKey = "PM2.5" | "PM10" | "NO2" | "SO2" | "CO" | "O3";

export interface PollutantReadings {
  pm25: number; // µg/m³
  pm10: number; // µg/m³
  no2: number; // µg/m³
  so2: number; // µg/m³
  coUgM3: number; // µg/m³ (Open-Meteo unit; converted to mg/m³ for CPCB)
  o3: number; // µg/m³
}

export interface SubIndexBreakdown {
  pollutant: PollutantKey;
  concentration: number;
  unit: "µg/m³" | "mg/m³";
  subIndex: number;
}

export interface GrapInfo {
  stage: "Stage I" | "Stage II" | "Stage III" | "Stage IV" | null;
  label: string;
  triggerSummary: string;
}

export interface CpcbAssessment {
  naqi: number;
  category: CpcbCategory;
  colorHex: string;
  surfaceTintHex: string;
  dominantPollutant: PollutantKey;
  healthAdvisory: string;
  advisoryScope: "DELHI_NCR_GRAP" | "CPCB_NAQI";
  grap: GrapInfo | null;
  subIndices: SubIndexBreakdown[];
}

interface Breakpoint {
  cLow: number;
  cHigh: number;
  iLow: number;
  iHigh: number;
}

// Official India CPCB National Air Quality Index (NAQI) breakpoints
const BREAKPOINTS: Record<PollutantKey, Breakpoint[]> = {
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

export function computeSubIndex(
  pollutant: PollutantKey,
  concentration: number
): number {
  const safeVal = Math.max(0, Number.isFinite(concentration) ? concentration : 0);
  const ranges = BREAKPOINTS[pollutant];
  const last = ranges[ranges.length - 1];

  if (safeVal >= last.cHigh) {
    return 500;
  }

  for (const bp of ranges) {
    if (safeVal <= bp.cHigh) {
      const ratio = (safeVal - bp.cLow) / (bp.cHigh - bp.cLow);
      return Math.round(bp.iLow + ratio * (bp.iHigh - bp.iLow));
    }
  }

  return 500;
}

const CATEGORY_METADATA: Array<{
  max: number;
  category: CpcbCategory;
  colorHex: string;
  surfaceTintHex: string;
  advisory: string;
}> = [
  {
    max: 50,
    category: "Good",
    colorHex: "#15803D",
    surfaceTintHex: "#DCFCE7",
    advisory:
      "Minimal health impact. Normal outdoor exercise and cross-ventilation are safe.",
  },
  {
    max: 100,
    category: "Satisfactory",
    colorHex: "#65A30D",
    surfaceTintHex: "#ECFCCB",
    advisory:
      "Minor breathing discomfort possible for ultra-sensitive elders or asthmatics during peak traffic.",
  },
  {
    max: 200,
    category: "Moderate",
    colorHex: "#CA8A04",
    surfaceTintHex: "#FEF9C3",
    advisory:
      "Breathing discomfort possible for children, elders, and people with asthma or heart disease. Prefer afternoon outdoor windows.",
  },
  {
    max: 300,
    category: "Poor",
    colorHex: "#EA580C",
    surfaceTintHex: "#FFEDD5",
    advisory:
      "Prolonged exposure causes breathing discomfort for most residents. Avoid morning walks and wear a fitted N95 in traffic.",
  },
  {
    max: 400,
    category: "Very Poor",
    colorHex: "#DC2626",
    surfaceTintHex: "#FEE2E2",
    advisory:
      "Respiratory illness risk on prolonged exposure. Keep elders and schoolchildren indoors during inversion hours; run exhaust during cooking only.",
  },
  {
    max: 500,
    category: "Severe",
    colorHex: "#881337",
    surfaceTintHex: "#FFE4E6",
    advisory:
      "Health emergency: affects healthy people and severely impacts elders and children. Seal entry drafts, halt outdoor exertion, and mandate fitted N95 outdoors.",
  },
];

export function getCpcbCategoryMeta(naqi: number) {
  const clamped = Math.max(0, Math.min(500, Math.round(naqi)));
  return (
    CATEGORY_METADATA.find((item) => clamped <= item.max) ??
    CATEGORY_METADATA[CATEGORY_METADATA.length - 1]
  );
}

/**
 * GRAP (Graded Response Action Plan) applies strictly to Delhi-NCR under CAQM.
 */
function resolveDelhiNcrGrap(naqi: number): GrapInfo {
  if (naqi > 450) {
    return {
      stage: "Stage IV",
      label: "GRAP Stage IV (Severe+)",
      triggerSummary:
        "CAQM emergency curbs active: avoid all outdoor physical activity; shift school/office transit to Metro or WFH.",
    };
  }
  if (naqi >= 401) {
    return {
      stage: "Stage III",
      label: "GRAP Stage III (Severe)",
      triggerSummary:
        "Strict dust & BS-III/IV curbs active: keep young children and elders indoors outside the 2h afternoon window.",
    };
  }
  if (naqi >= 301) {
    return {
      stage: "Stage II",
      label: "GRAP Stage II (Very Poor)",
      triggerSummary:
        "DG-set & coal/tandoor curbs active: avoid 6–9 AM inversion walks and seal window/door gaps at night.",
    };
  }
  if (naqi >= 201) {
    return {
      stage: "Stage I",
      label: "GRAP Stage I (Poor)",
      triggerSummary:
        "Dust mitigation & anti-smog gun norms active: use wet pocha mopping and fitted N95 on two-wheelers.",
    };
  }
  return {
    stage: null,
    label: "Below GRAP Stage I",
    triggerSummary:
      "Delhi-NCR NAQI is currently below 201; maintain standard CPCB Moderate/Satisfactory precautions.",
  };
}

export function computeCpcbNaqi(
  city: string,
  readings: PollutantReadings
): CpcbAssessment {
  const coMgM3 = Number((Math.max(0, readings.coUgM3) / 1000).toFixed(2));

  const subIndices: SubIndexBreakdown[] = [
    {
      pollutant: "PM2.5",
      concentration: Math.round(readings.pm25 * 10) / 10,
      unit: "µg/m³",
      subIndex: computeSubIndex("PM2.5", readings.pm25),
    },
    {
      pollutant: "PM10",
      concentration: Math.round(readings.pm10 * 10) / 10,
      unit: "µg/m³",
      subIndex: computeSubIndex("PM10", readings.pm10),
    },
    {
      pollutant: "NO2",
      concentration: Math.round(readings.no2 * 10) / 10,
      unit: "µg/m³",
      subIndex: computeSubIndex("NO2", readings.no2),
    },
    {
      pollutant: "SO2",
      concentration: Math.round(readings.so2 * 10) / 10,
      unit: "µg/m³",
      subIndex: computeSubIndex("SO2", readings.so2),
    },
    {
      pollutant: "CO",
      concentration: coMgM3,
      unit: "mg/m³",
      subIndex: computeSubIndex("CO", coMgM3),
    },
    {
      pollutant: "O3",
      concentration: Math.round(readings.o3 * 10) / 10,
      unit: "µg/m³",
      subIndex: computeSubIndex("O3", readings.o3),
    },
  ];

  // Official CPCB rule: overall NAQI is the maximum across all monitored sub-indices
  const dominant = subIndices.reduce((best, curr) =>
    curr.subIndex > best.subIndex ? curr : best
  );

  const naqi = dominant.subIndex;
  const meta = getCpcbCategoryMeta(naqi);
  const delhiNcr = isDelhiNcrCity(city);

  return {
    naqi,
    category: meta.category,
    colorHex: meta.colorHex,
    surfaceTintHex: meta.surfaceTintHex,
    dominantPollutant: dominant.pollutant,
    healthAdvisory: meta.advisory,
    advisoryScope: delhiNcr ? "DELHI_NCR_GRAP" : "CPCB_NAQI",
    grap: delhiNcr ? resolveDelhiNcrGrap(naqi) : null,
    subIndices,
  };
}
