/**
 * Calibrated winter baseline profiles for major Indian cities used as a safe,
 * realistic fallback when Open-Meteo telemetry is unreachable.
 */
export interface CalibratedCityProfile {
  resolvedName: string;
  stateOrRegion: string;
  latitude: number;
  longitude: number;
  basePm25: number;
  basePm10: number;
  baseNo2: number;
  windKmh: number;
  humidityPct: number;
  tempC: number;
}

export const CALIBRATED_CITIES: Record<string, CalibratedCityProfile> = {
  delhi: {
    resolvedName: "Delhi",
    stateOrRegion: "NCT Delhi",
    latitude: 28.6139,
    longitude: 77.209,
    basePm25: 195,
    basePm10: 315,
    baseNo2: 68,
    windKmh: 3.4,
    humidityPct: 84,
    tempC: 12.5,
  },
  "new delhi": {
    resolvedName: "New Delhi",
    stateOrRegion: "NCT Delhi",
    latitude: 28.6139,
    longitude: 77.209,
    basePm25: 192,
    basePm10: 310,
    baseNo2: 65,
    windKmh: 3.6,
    humidityPct: 83,
    tempC: 12.8,
  },
  noida: {
    resolvedName: "Noida",
    stateOrRegion: "Uttar Pradesh (NCR)",
    latitude: 28.5355,
    longitude: 77.391,
    basePm25: 186,
    basePm10: 302,
    baseNo2: 62,
    windKmh: 3.8,
    humidityPct: 82,
    tempC: 12.4,
  },
  gurugram: {
    resolvedName: "Gurugram",
    stateOrRegion: "Haryana (NCR)",
    latitude: 28.4595,
    longitude: 77.0266,
    basePm25: 175,
    basePm10: 290,
    baseNo2: 64,
    windKmh: 4.1,
    humidityPct: 80,
    tempC: 13.0,
  },
  hyderabad: {
    resolvedName: "Hyderabad",
    stateOrRegion: "Telangana",
    latitude: 17.385,
    longitude: 78.4867,
    basePm25: 76,
    basePm10: 132,
    baseNo2: 44,
    windKmh: 6.2,
    humidityPct: 68,
    tempC: 21.0,
  },
  bengaluru: {
    resolvedName: "Bengaluru",
    stateOrRegion: "Karnataka",
    latitude: 12.9716,
    longitude: 77.5946,
    basePm25: 54,
    basePm10: 96,
    baseNo2: 52,
    windKmh: 8.4,
    humidityPct: 71,
    tempC: 20.5,
  },
  mumbai: {
    resolvedName: "Mumbai",
    stateOrRegion: "Maharashtra",
    latitude: 19.076,
    longitude: 72.8777,
    basePm25: 82,
    basePm10: 174,
    baseNo2: 49,
    windKmh: 9.2,
    humidityPct: 74,
    tempC: 25.0,
  },
};

export function createFallbackCityProfile(city: string): CalibratedCityProfile {
  const key = city.trim().toLowerCase().split(",")[0].trim();
  return (
    CALIBRATED_CITIES[key] ?? {
      resolvedName: city.trim(),
      stateOrRegion: "India",
      latitude: 26.8467,
      longitude: 80.9462,
      basePm25: 135,
      basePm10: 225,
      baseNo2: 55,
      windKmh: 4.5,
      humidityPct: 78,
      tempC: 16.0,
    }
  );
}
