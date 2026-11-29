import type { CpcbAssessment, PollutantReadings } from "./cpcb";

export interface HourlyTelemetryPoint {
  isoTime: string;
  hourLabel: string;
  hourOfDay: number;
  pm25: number;
  pm10: number;
  no2: number;
  windSpeedKmh: number;
  relativeHumidityPct: number;
  temperatureC: number;
}

export interface SafeWindow {
  startHour: number;
  endHour: number;
  startLabel: string;
  endLabel: string;
  avgPm25: number;
  peakMorningPm25: number;
  reductionVsMorningPct: number;
}

export interface InversionAnalysis {
  riskLevel: "HIGH" | "MODERATE" | "LOW";
  trapActive: boolean;
  windSpeedKmh: number;
  relativeHumidityPct: number;
  temperatureC: number;
  morningTrapRatio: number;
  explanation: string;
}

export interface CityTelemetry {
  city: string;
  resolvedName: string;
  stateOrRegion: string;
  latitude: number;
  longitude: number;
  timezone: string;
  source: "open-meteo-live" | "calibrated-fallback";
  fallbackReason?: string;
  fetchedAtIso: string;
  current: PollutantReadings;
  cpcb: CpcbAssessment;
  inversion: InversionAnalysis;
  safeWindow: SafeWindow;
  hourly: HourlyTelemetryPoint[];
}

export interface GeocodingResponse {
  results?: Array<{
    name: string;
    admin1?: string;
    country_code?: string;
    latitude: number;
    longitude: number;
    timezone?: string;
  }>;
}

export interface OpenMeteoAqResponse {
  timezone?: string;
  hourly?: {
    time?: string[];
    pm2_5?: Array<number | null>;
    pm10?: Array<number | null>;
    nitrogen_dioxide?: Array<number | null>;
    sulphur_dioxide?: Array<number | null>;
    carbon_monoxide?: Array<number | null>;
    ozone?: Array<number | null>;
  };
}

export interface OpenMeteoWeatherResponse {
  hourly?: {
    time?: string[];
    temperature_2m?: Array<number | null>;
    relative_humidity_2m?: Array<number | null>;
    wind_speed_10m?: Array<number | null>;
  };
}
