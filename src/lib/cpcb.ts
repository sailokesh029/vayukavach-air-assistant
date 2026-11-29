import { isDelhiNcrCity } from "./schemas";
import {
  CPCB_BREAKPOINTS,
  CPCB_CATEGORY_METADATA,
  MAX_CPCB_NAQI,
  round1,
  UG_PER_MG,
  type CategoryMetadata,
  type CpcbCategory,
  type PollutantKey,
} from "./cpcbConstants";

export type { CpcbCategory, PollutantKey };

export interface PollutantReadings {
  /** Fine particulate matter concentration in µg/m³. */
  pm25: number;
  /** Coarse particulate matter concentration in µg/m³. */
  pm10: number;
  /** Nitrogen dioxide concentration in µg/m³. */
  no2: number;
  /** Sulfur dioxide concentration in µg/m³. */
  so2: number;
  /** Carbon monoxide in µg/m³ (Open-Meteo unit; converted to mg/m³ for CPCB). */
  coUgM3: number;
  /** Ozone concentration in µg/m³. */
  o3: number;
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
  textColorHex: string;
  surfaceTintHex: string;
  dominantPollutant: PollutantKey;
  healthAdvisory: string;
  advisoryScope: "DELHI_NCR_GRAP" | "CPCB_NAQI";
  grap: GrapInfo | null;
  subIndices: SubIndexBreakdown[];
}

/**
 * Computes the linear CPCB National AQI sub-index (0–500) for a pollutant.
 * Non-finite or negative concentrations are clamped to 0.
 */
export function computeSubIndex(
  pollutant: PollutantKey,
  concentration: number
): number {
  const safeVal = Math.max(0, Number.isFinite(concentration) ? concentration : 0);
  const ranges = CPCB_BREAKPOINTS[pollutant];
  const last = ranges[ranges.length - 1];

  if (safeVal >= last.cHigh) {
    return MAX_CPCB_NAQI;
  }

  for (const bp of ranges) {
    if (safeVal <= bp.cHigh) {
      const ratio = (safeVal - bp.cLow) / (bp.cHigh - bp.cLow);
      return Math.round(bp.iLow + ratio * (bp.iHigh - bp.iLow));
    }
  }

  return MAX_CPCB_NAQI;
}

/**
 * Returns the CPCB severity band metadata (category, badge colors, advisory)
 * for a numeric NAQI score clamped between 0 and 500.
 */
export function getCpcbCategoryMeta(naqi: number): CategoryMetadata {
  const safeNaqi = Number.isFinite(naqi) ? naqi : 0;
  const clamped = Math.max(0, Math.min(MAX_CPCB_NAQI, Math.round(safeNaqi)));
  return (
    CPCB_CATEGORY_METADATA.find((item) => clamped <= item.max) ??
    CPCB_CATEGORY_METADATA[CPCB_CATEGORY_METADATA.length - 1]
  );
}

/**
 * Resolves Delhi-NCR GRAP (Graded Response Action Plan) stages under CAQM.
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

/**
 * Evaluates full CPCB NAQI assessment for an Indian city from raw readings.
 * Overall NAQI equals the maximum pollutant sub-index, and GRAP stages apply
 * exclusively to Delhi-NCR cities.
 */
export function computeCpcbNaqi(
  city: string,
  readings: PollutantReadings
): CpcbAssessment {
  const safeCoUg = Number.isFinite(readings.coUgM3) ? Math.max(0, readings.coUgM3) : 0;
  const coMgM3 = Number((safeCoUg / UG_PER_MG).toFixed(2));

  const specs: Array<{
    pollutant: PollutantKey;
    value: number;
    display: number;
    unit: "µg/m³" | "mg/m³";
  }> = [
    { pollutant: "PM2.5", value: readings.pm25, display: round1(readings.pm25), unit: "µg/m³" },
    { pollutant: "PM10", value: readings.pm10, display: round1(readings.pm10), unit: "µg/m³" },
    { pollutant: "NO2", value: readings.no2, display: round1(readings.no2), unit: "µg/m³" },
    { pollutant: "SO2", value: readings.so2, display: round1(readings.so2), unit: "µg/m³" },
    { pollutant: "CO", value: coMgM3, display: coMgM3, unit: "mg/m³" },
    { pollutant: "O3", value: readings.o3, display: round1(readings.o3), unit: "µg/m³" },
  ];

  const subIndices: SubIndexBreakdown[] = specs.map((spec) => ({
    pollutant: spec.pollutant,
    concentration: Number.isFinite(spec.display) ? Math.max(0, spec.display) : 0,
    unit: spec.unit,
    subIndex: computeSubIndex(spec.pollutant, spec.value),
  }));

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
    textColorHex: meta.textColorHex,
    surfaceTintHex: meta.surfaceTintHex,
    dominantPollutant: dominant.pollutant,
    healthAdvisory: meta.advisory,
    advisoryScope: delhiNcr ? "DELHI_NCR_GRAP" : "CPCB_NAQI",
    grap: delhiNcr ? resolveDelhiNcrGrap(naqi) : null,
    subIndices,
  };
}
