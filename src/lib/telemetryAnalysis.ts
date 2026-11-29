import { computeCpcbNaqi, type PollutantReadings } from "./cpcb";
import { round1 } from "./cpcbConstants";
import {
  createFallbackCityProfile,
  type CalibratedCityProfile,
} from "./calibratedCities";
import type {
  CityTelemetry,
  HourlyTelemetryPoint,
  InversionAnalysis,
  SafeWindow,
} from "./telemetryTypes";

const MORNING_START_HOUR = 6;
const MORNING_END_HOUR = 9;
const WAKING_START_HOUR = 6;
const WAKING_END_HOUR = 21;
const HOURS_PER_DAY = 24;

// Diurnal winter smog multipliers: 06-09 AM inversion peak, 13-16 PM mixing dip, 20-23 PM peak
const DIURNAL_PM_MULTIPLIERS = [
  1.12, 1.08, 1.05, 1.04, 1.08, 1.18,
  1.34, 1.46, 1.42, 1.24, 0.98, 0.82,
  0.72, 0.64, 0.62, 0.66, 0.74, 0.88,
  1.04, 1.18, 1.28, 1.32, 1.26, 1.18,
] as const;

/**
 * Formats a 0–23 hour integer into a 12-hour clock label (e.g., "6 AM", "2 PM").
 */
export function formatHourLabel(hour: number): string {
  const h = ((hour % HOURS_PER_DAY) + HOURS_PER_DAY) % HOURS_PER_DAY;
  if (h === 0) return "12 AM";
  if (h < 12) return `${h} AM`;
  if (h === 12) return "12 PM";
  return `${h - 12} PM`;
}

function meanOf<T>(items: T[], select: (item: T) => number): number {
  if (items.length === 0) return 0;
  return items.reduce((sum, item) => sum + select(item), 0) / items.length;
}

/**
 * Scans waking daytime hours (06:00–21:00) for the consecutive 2-hour block
 * with the lowest average PM2.5 concentration.
 */
export function findCleanestTwoHourWindow(
  hourly: HourlyTelemetryPoint[]
): SafeWindow {
  if (hourly.length === 0) {
    return {
      startHour: 14,
      endHour: 16,
      startLabel: formatHourLabel(14),
      endLabel: formatHourLabel(16),
      avgPm25: 0,
      peakMorningPm25: 0,
      reductionVsMorningPct: 0,
    };
  }

  const waking = hourly.filter(
    (h) => h.hourOfDay >= WAKING_START_HOUR && h.hourOfDay <= WAKING_END_HOUR
  );
  const candidates = waking.length >= 2 ? waking : hourly;

  let bestStart = candidates[0];
  let bestEnd = candidates[1] ?? candidates[0];
  let bestAvg = Number.POSITIVE_INFINITY;

  for (let i = 0; i < candidates.length - 1; i++) {
    const a = candidates[i];
    const b = candidates[i + 1];
    const avg = (a.pm25 + b.pm25) / 2;
    if (avg < bestAvg) {
      bestAvg = avg;
      bestStart = a;
      bestEnd = b;
    }
  }

  const morningHours = hourly.filter(
    (h) => h.hourOfDay >= MORNING_START_HOUR && h.hourOfDay <= MORNING_END_HOUR
  );
  const peakMorningPm25 =
    morningHours.length > 0
      ? Math.max(...morningHours.map((h) => h.pm25))
      : Math.max(...hourly.map((h) => h.pm25));

  const avgRounded = Number.isFinite(bestAvg) ? round1(bestAvg) : round1(bestStart.pm25);
  const reductionPct =
    peakMorningPm25 > 0
      ? Math.max(
          0,
          Math.round(((peakMorningPm25 - avgRounded) / peakMorningPm25) * 100)
        )
      : 0;

  const endHour = (bestEnd.hourOfDay + 1) % HOURS_PER_DAY;

  return {
    startHour: bestStart.hourOfDay,
    endHour,
    startLabel: formatHourLabel(bestStart.hourOfDay),
    endLabel: formatHourLabel(endHour),
    avgPm25: avgRounded,
    peakMorningPm25: round1(peakMorningPm25),
    reductionVsMorningPct: reductionPct,
  };
}

function classifyInversionRisk(
  morningAvgPm25: number,
  windSpeedKmh: number,
  relativeHumidityPct: number,
  temperatureC: number,
  morningTrapRatio: number
): InversionAnalysis["riskLevel"] {
  if (morningAvgPm25 >= 60) {
    if (
      (windSpeedKmh < 6 && relativeHumidityPct >= 72) ||
      (temperatureC <= 16 && windSpeedKmh < 7.5) ||
      morningTrapRatio >= 1.35
    ) {
      return "HIGH";
    }
    if (
      windSpeedKmh < 10 ||
      relativeHumidityPct >= 65 ||
      morningTrapRatio >= 1.15
    ) {
      return "MODERATE";
    }
    return "LOW";
  }

  if (
    morningAvgPm25 >= 35 &&
    ((windSpeedKmh < 6 && relativeHumidityPct >= 72) || morningTrapRatio >= 1.3)
  ) {
    return "MODERATE";
  }

  return "LOW";
}

function formatInversionExplanation(
  riskLevel: InversionAnalysis["riskLevel"],
  morningAvgPm25: number,
  windSpeedKmh: number,
  relativeHumidityPct: number,
  morningTrapRatio: number,
  safeWindow: SafeWindow
): string {
  const windowLabel = `${safeWindow.startLabel}–${safeWindow.endLabel}`;
  const approxMorning = Math.round(morningAvgPm25);

  if (riskLevel === "HIGH") {
    return `Active thermal inversion trap: calm ${windSpeedKmh} km/h winds and ${relativeHumidityPct}% morning humidity pin PM2.5 (${approxMorning} µg/m³) at 1.5m breathing height (${morningTrapRatio}× denser than the ${windowLabel} window).`;
  }
  if (riskLevel === "MODERATE") {
    return `Moderate morning stagnation (${windSpeedKmh} km/h wind, ${relativeHumidityPct}% RH, morning PM2.5 ~${approxMorning} µg/m³). Favor the ${windowLabel} window.`;
  }
  if (morningAvgPm25 < 60) {
    return `Low particulate trap risk: morning PM2.5 stays within CPCB Good/Satisfactory bounds (~${approxMorning} µg/m³) with ${windSpeedKmh} km/h wind. Prefer the ${windowLabel} window for outdoor activity.`;
  }
  return `Favorable dispersion (${windSpeedKmh} km/h wind). Still avoid peak rush-hour kerbside traffic and favor the ${windowLabel} window.`;
}

/**
 * Evaluates morning atmospheric stability (wind, humidity, temperature, and
 * morning-to-safe-window PM2.5 ratio) to score thermal inversion trap risk.
 */
export function analyzeThermalInversion(
  hourly: HourlyTelemetryPoint[],
  safeWindow: SafeWindow
): InversionAnalysis {
  if (hourly.length === 0) {
    return {
      riskLevel: "LOW",
      trapActive: false,
      windSpeedKmh: 6,
      relativeHumidityPct: 60,
      temperatureC: 20,
      morningTrapRatio: 1,
      explanation: formatInversionExplanation("LOW", 25, 6, 60, 1, safeWindow),
    };
  }

  const morning = hourly.filter(
    (h) => h.hourOfDay >= MORNING_START_HOUR && h.hourOfDay <= MORNING_END_HOUR
  );
  const sample = morning.length > 0 ? morning : [hourly[0]];

  const windSpeedKmh = round1(meanOf(sample, (h) => h.windSpeedKmh));
  const relativeHumidityPct = Math.round(
    meanOf(sample, (h) => h.relativeHumidityPct)
  );
  const temperatureC = round1(meanOf(sample, (h) => h.temperatureC));
  const morningAvgPm25 = meanOf(sample, (h) => h.pm25);

  const morningTrapRatio =
    safeWindow.avgPm25 > 0
      ? Math.round((morningAvgPm25 / safeWindow.avgPm25) * 100) / 100
      : 1;

  const riskLevel = classifyInversionRisk(
    morningAvgPm25,
    windSpeedKmh,
    relativeHumidityPct,
    temperatureC,
    morningTrapRatio
  );

  return {
    riskLevel,
    trapActive: riskLevel !== "LOW",
    windSpeedKmh,
    relativeHumidityPct,
    temperatureC,
    morningTrapRatio,
    explanation: formatInversionExplanation(
      riskLevel,
      morningAvgPm25,
      windSpeedKmh,
      relativeHumidityPct,
      morningTrapRatio,
      safeWindow
    ),
  };
}

function buildCalibratedHourly(
  profile: CalibratedCityProfile,
  datePrefix: string
): HourlyTelemetryPoint[] {
  return DIURNAL_PM_MULTIPLIERS.map((mult, hourOfDay) => {
    const isAfternoon = hourOfDay >= 12 && hourOfDay <= 16;
    const no2Mult = hourOfDay >= 8 && hourOfDay <= 21 ? 1.15 : 0.85;

    return {
      isoTime: `${datePrefix}T${String(hourOfDay).padStart(2, "0")}:00`,
      hourLabel: formatHourLabel(hourOfDay),
      hourOfDay,
      pm25: round1(profile.basePm25 * mult),
      pm10: round1(profile.basePm10 * mult),
      no2: round1(profile.baseNo2 * no2Mult),
      windSpeedKmh: round1(profile.windKmh * (isAfternoon ? 1.85 : 0.9)),
      relativeHumidityPct: Math.min(
        95,
        Math.max(35, Math.round(profile.humidityPct + (isAfternoon ? -18 : 4)))
      ),
      temperatureC: round1(profile.tempC + (isAfternoon ? 6.5 : -1.5)),
    };
  });
}

/**
 * Generates deterministic calibrated Indian city telemetry whenever live
 * Open-Meteo APIs are offline or return incomplete data.
 */
export function buildCalibratedFallbackTelemetry(
  city: string,
  reason: string,
  fixedIso?: string
): CityTelemetry {
  const profile = createFallbackCityProfile(city);
  const timestamp = fixedIso ?? new Date().toISOString();
  const hourly = buildCalibratedHourly(profile, timestamp.slice(0, 10));
  const safeWindow = findCleanestTwoHourWindow(hourly);
  const inversion = analyzeThermalInversion(hourly, safeWindow);

  const current: PollutantReadings = {
    pm25: profile.basePm25,
    pm10: profile.basePm10,
    no2: profile.baseNo2,
    so2: 18,
    coUgM3: 1150,
    o3: 48,
  };

  return {
    city,
    resolvedName: profile.resolvedName,
    stateOrRegion: profile.stateOrRegion,
    latitude: profile.latitude,
    longitude: profile.longitude,
    timezone: "Asia/Kolkata",
    source: "calibrated-fallback",
    fallbackReason: reason,
    fetchedAtIso: timestamp,
    current,
    cpcb: computeCpcbNaqi(profile.resolvedName, current),
    inversion,
    safeWindow,
    hourly,
  };
}
