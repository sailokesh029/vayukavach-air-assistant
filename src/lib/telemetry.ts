import { computeCpcbNaqi, type CpcbAssessment, type PollutantReadings } from "./cpcb";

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

interface GeocodingResponse {
  results?: Array<{
    name: string;
    admin1?: string;
    country_code?: string;
    latitude: number;
    longitude: number;
    timezone?: string;
  }>;
}

interface OpenMeteoAqResponse {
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

interface OpenMeteoWeatherResponse {
  hourly?: {
    time?: string[];
    temperature_2m?: Array<number | null>;
    relative_humidity_2m?: Array<number | null>;
    wind_speed_10m?: Array<number | null>;
  };
}

interface CalibratedCityProfile {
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

const CALIBRATED_CITIES: Record<string, CalibratedCityProfile> = {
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

function formatHourLabel(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  if (h === 0) return "12 AM";
  if (h < 12) return `${h} AM`;
  if (h === 12) return "12 PM";
  return `${h - 12} PM`;
}

export function findCleanestTwoHourWindow(
  hourly: HourlyTelemetryPoint[]
): SafeWindow {
  // Search waking daytime hours (06:00 to 21:00) so recommendations are actionable for families
  const waking = hourly.filter((h) => h.hourOfDay >= 6 && h.hourOfDay <= 21);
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
    (h) => h.hourOfDay >= 6 && h.hourOfDay <= 9
  );
  const peakMorningPm25 =
    morningHours.length > 0
      ? Math.max(...morningHours.map((h) => h.pm25))
      : Math.max(...hourly.map((h) => h.pm25));

  const avgRounded = Math.round(bestAvg * 10) / 10;
  const reductionPct =
    peakMorningPm25 > 0
      ? Math.max(
          0,
          Math.round(((peakMorningPm25 - avgRounded) / peakMorningPm25) * 100)
        )
      : 0;

  const endHour = (bestEnd.hourOfDay + 1) % 24;

  return {
    startHour: bestStart.hourOfDay,
    endHour,
    startLabel: formatHourLabel(bestStart.hourOfDay),
    endLabel: formatHourLabel(endHour),
    avgPm25: avgRounded,
    peakMorningPm25: Math.round(peakMorningPm25 * 10) / 10,
    reductionVsMorningPct: reductionPct,
  };
}

export function analyzeThermalInversion(
  hourly: HourlyTelemetryPoint[],
  safeWindow: SafeWindow
): InversionAnalysis {
  const morning = hourly.filter((h) => h.hourOfDay >= 6 && h.hourOfDay <= 9);
  const targetSample =
    morning.length > 0 ? morning[0] : hourly[0];

  const windSpeedKmh =
    Math.round(
      (morning.length > 0
        ? morning.reduce((s, h) => s + h.windSpeedKmh, 0) / morning.length
        : targetSample.windSpeedKmh) * 10
    ) / 10;

  const relativeHumidityPct = Math.round(
    morning.length > 0
      ? morning.reduce((s, h) => s + h.relativeHumidityPct, 0) / morning.length
      : targetSample.relativeHumidityPct
  );

  const temperatureC =
    Math.round(
      (morning.length > 0
        ? morning.reduce((s, h) => s + h.temperatureC, 0) / morning.length
        : targetSample.temperatureC) * 10
    ) / 10;

  const morningAvgPm25 =
    morning.length > 0
      ? morning.reduce((s, h) => s + h.pm25, 0) / morning.length
      : targetSample.pm25;

  const morningTrapRatio =
    safeWindow.avgPm25 > 0
      ? Math.round((morningAvgPm25 / safeWindow.avgPm25) * 100) / 100
      : 1;

  let riskLevel: InversionAnalysis["riskLevel"] = "LOW";
  if (morningAvgPm25 >= 60) {
    if (
      (windSpeedKmh < 6 && relativeHumidityPct >= 72) ||
      (temperatureC <= 16 && windSpeedKmh < 7.5) ||
      morningTrapRatio >= 1.35
    ) {
      riskLevel = "HIGH";
    } else if (
      windSpeedKmh < 10 ||
      relativeHumidityPct >= 65 ||
      morningTrapRatio >= 1.15
    ) {
      riskLevel = "MODERATE";
    }
  } else if (morningAvgPm25 >= 35) {
    if (
      (windSpeedKmh < 6 && relativeHumidityPct >= 72) ||
      morningTrapRatio >= 1.3
    ) {
      riskLevel = "MODERATE";
    }
  }

  const trapActive = riskLevel !== "LOW";

  const explanation =
    riskLevel === "HIGH"
      ? `Active thermal inversion trap: calm ${windSpeedKmh} km/h winds and ${relativeHumidityPct}% morning humidity pin PM2.5 (${Math.round(morningAvgPm25)} µg/m³) at 1.5m breathing height (${morningTrapRatio}× denser than the ${safeWindow.startLabel}–${safeWindow.endLabel} window).`
      : riskLevel === "MODERATE"
        ? `Moderate morning stagnation (${windSpeedKmh} km/h wind, ${relativeHumidityPct}% RH, morning PM2.5 ~${Math.round(morningAvgPm25)} µg/m³). Favor the ${safeWindow.startLabel}–${safeWindow.endLabel} window.`
        : morningAvgPm25 < 60
          ? `Low particulate trap risk: morning PM2.5 stays within CPCB Good/Satisfactory bounds (~${Math.round(morningAvgPm25)} µg/m³) with ${windSpeedKmh} km/h wind. Prefer the ${safeWindow.startLabel}–${safeWindow.endLabel} window for outdoor activity.`
          : `Favorable dispersion (${windSpeedKmh} km/h wind). Still avoid peak rush-hour kerbside traffic and favor the ${safeWindow.startLabel}–${safeWindow.endLabel} window.`;

  return {
    riskLevel,
    trapActive,
    windSpeedKmh,
    relativeHumidityPct,
    temperatureC,
    morningTrapRatio,
    explanation,
  };
}

function buildCalibratedHourly(
  profile: CalibratedCityProfile,
  datePrefix: string
): HourlyTelemetryPoint[] {
  // Realistic Indian winter diurnal curve: 06-09 AM inversion peak, 13-16 PM mixing dip, 20-23 PM evening traffic/inversion peak
  const diurnalMultipliers = [
    1.12, 1.08, 1.05, 1.04, 1.08, 1.18, // 00-05
    1.34, 1.46, 1.42, 1.24, 0.98, 0.82, // 06-11
    0.72, 0.64, 0.62, 0.66, 0.74, 0.88, // 12-17
    1.04, 1.18, 1.28, 1.32, 1.26, 1.18, // 18-23
  ];

  return diurnalMultipliers.map((mult, hourOfDay) => {
    const isAfternoon = hourOfDay >= 12 && hourOfDay <= 16;
    const windSpeedKmh =
      Math.round((profile.windKmh * (isAfternoon ? 1.85 : 0.9)) * 10) / 10;
    const relativeHumidityPct = Math.min(
      95,
      Math.max(35, Math.round(profile.humidityPct + (isAfternoon ? -18 : 4)))
    );
    const temperatureC =
      Math.round((profile.tempC + (isAfternoon ? 6.5 : -1.5)) * 10) / 10;

    return {
      isoTime: `${datePrefix}T${String(hourOfDay).padStart(2, "0")}:00`,
      hourLabel: formatHourLabel(hourOfDay),
      hourOfDay,
      pm25: Math.round(profile.basePm25 * mult * 10) / 10,
      pm10: Math.round(profile.basePm10 * mult * 10) / 10,
      no2: Math.round(profile.baseNo2 * (hourOfDay >= 8 && hourOfDay <= 21 ? 1.15 : 0.85) * 10) / 10,
      windSpeedKmh,
      relativeHumidityPct,
      temperatureC,
    };
  });
}

export function buildCalibratedFallbackTelemetry(
  city: string,
  reason: string,
  fixedIso?: string
): CityTelemetry {
  const key = city.trim().toLowerCase().split(",")[0].trim();
  const profile: CalibratedCityProfile = CALIBRATED_CITIES[key] ?? {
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
  };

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

  const cpcb = computeCpcbNaqi(profile.resolvedName, current);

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
    cpcb,
    inversion,
    safeWindow,
    hourly,
  };
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 5000): Promise<T> {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(timeoutMs),
    next: { revalidate: 900 },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${new URL(url).hostname}`);
  }
  return (await res.json()) as T;
}

export async function getCityTelemetry(city: string): Promise<CityTelemetry> {
  const trimmedCity = city.trim();

  try {
    const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
      trimmedCity
    )}&count=5&language=en&format=json`;
    const geo = await fetchJsonWithTimeout<GeocodingResponse>(geoUrl, 5000);

    const results = geo.results ?? [];
    if (results.length === 0) {
      return buildCalibratedFallbackTelemetry(
        trimmedCity,
        "City not found in live geocoding index; using calibrated baseline."
      );
    }

    // Prefer Indian city match when multiple global cities share a name
    const location =
      results.find((r) => r.country_code === "IN") ?? results[0];

    const aqUrl =
      `https://air-quality-api.open-meteo.com/v1/air-quality` +
      `?latitude=${location.latitude}&longitude=${location.longitude}` +
      `&hourly=pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,carbon_monoxide,ozone` +
      `&forecast_days=1&timezone=auto`;

    const weatherUrl =
      `https://api.open-meteo.com/v1/forecast` +
      `?latitude=${location.latitude}&longitude=${location.longitude}` +
      `&hourly=temperature_2m,relative_humidity_2m,wind_speed_10m` +
      `&forecast_days=1&timezone=auto`;

    const [aqData, weatherData] = await Promise.all([
      fetchJsonWithTimeout<OpenMeteoAqResponse>(aqUrl, 5000),
      fetchJsonWithTimeout<OpenMeteoWeatherResponse>(weatherUrl, 5000),
    ]);

    const times = aqData.hourly?.time ?? [];
    if (times.length < 12) {
      return buildCalibratedFallbackTelemetry(
        trimmedCity,
        "Incomplete Open-Meteo hourly telemetry; using calibrated baseline."
      );
    }

    const sliceCount = Math.min(24, times.length);
    const hourly: HourlyTelemetryPoint[] = [];

    for (let i = 0; i < sliceCount; i++) {
      const isoTime = times[i];
      const hourMatch = /T(\d{2}):/.exec(isoTime);
      const hourOfDay = hourMatch ? Number(hourMatch[1]) : i % 24;

      hourly.push({
        isoTime,
        hourLabel: formatHourLabel(hourOfDay),
        hourOfDay,
        pm25: Math.round((aqData.hourly?.pm2_5?.[i] ?? 0) * 10) / 10,
        pm10: Math.round((aqData.hourly?.pm10?.[i] ?? 0) * 10) / 10,
        no2: Math.round((aqData.hourly?.nitrogen_dioxide?.[i] ?? 0) * 10) / 10,
        windSpeedKmh:
          Math.round((weatherData.hourly?.wind_speed_10m?.[i] ?? 6) * 10) / 10,
        relativeHumidityPct: Math.round(
          weatherData.hourly?.relative_humidity_2m?.[i] ?? 65
        ),
        temperatureC:
          Math.round((weatherData.hourly?.temperature_2m?.[i] ?? 20) * 10) / 10,
      });
    }

    // Use waking/daytime representative current reading or current local hour in IST
    const nowIstHour = Number(
      new Intl.DateTimeFormat("en-US", {
        timeZone: location.timezone || "Asia/Kolkata",
        hour: "2-digit",
        hourCycle: "h23",
      }).format(new Date())
    );
    const currentIndex = Math.min(
      hourly.length - 1,
      Math.max(0, Number.isFinite(nowIstHour) ? nowIstHour : 8)
    );

    const current: PollutantReadings = {
      pm25: hourly[currentIndex].pm25,
      pm10: hourly[currentIndex].pm10,
      no2: hourly[currentIndex].no2,
      so2: Math.round((aqData.hourly?.sulphur_dioxide?.[currentIndex] ?? 12) * 10) / 10,
      coUgM3: Math.round(aqData.hourly?.carbon_monoxide?.[currentIndex] ?? 750),
      o3: Math.round((aqData.hourly?.ozone?.[currentIndex] ?? 45) * 10) / 10,
    };

    const safeWindow = findCleanestTwoHourWindow(hourly);
    const inversion = analyzeThermalInversion(hourly, safeWindow);
    const cpcb = computeCpcbNaqi(location.name || trimmedCity, current);

    return {
      city: trimmedCity,
      resolvedName: location.name || trimmedCity,
      stateOrRegion: location.admin1 || "India",
      latitude: location.latitude,
      longitude: location.longitude,
      timezone: aqData.timezone || location.timezone || "Asia/Kolkata",
      source: "open-meteo-live",
      fetchedAtIso: new Date().toISOString(),
      current,
      cpcb,
      inversion,
      safeWindow,
      hourly,
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Live telemetry fetch failed";
    return buildCalibratedFallbackTelemetry(
      trimmedCity,
      `Open-Meteo unavailable (${message}); using calibrated Indian city baseline.`
    );
  }
}
