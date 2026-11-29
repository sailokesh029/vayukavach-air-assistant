import { computeCpcbNaqi, type PollutantReadings } from "./cpcb";
import { round1 } from "./cpcbConstants";
import {
  analyzeThermalInversion,
  buildCalibratedFallbackTelemetry,
  findCleanestTwoHourWindow,
  formatHourLabel,
} from "./telemetryAnalysis";
import type {
  CityTelemetry,
  GeocodingResponse,
  HourlyTelemetryPoint,
  InversionAnalysis,
  OpenMeteoAqResponse,
  OpenMeteoWeatherResponse,
  SafeWindow,
} from "./telemetryTypes";

export {
  analyzeThermalInversion,
  buildCalibratedFallbackTelemetry,
  findCleanestTwoHourWindow,
  type CityTelemetry,
  type HourlyTelemetryPoint,
  type InversionAnalysis,
  type SafeWindow,
};

const FETCH_TIMEOUT_MS = 5000;
const REVALIDATE_SECONDS = 900;
const MIN_HOURLY_POINTS = 12;
const MAX_FORECAST_HOURS = 24;

async function fetchJsonWithTimeout<T>(
  url: string,
  timeoutMs = FETCH_TIMEOUT_MS
): Promise<T> {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(timeoutMs),
    next: { revalidate: REVALIDATE_SECONDS },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${new URL(url).hostname}`);
  }
  return (await res.json()) as T;
}

function buildHourlySeries(
  times: string[],
  aqData: OpenMeteoAqResponse,
  weatherData: OpenMeteoWeatherResponse
): HourlyTelemetryPoint[] {
  const sliceCount = Math.min(MAX_FORECAST_HOURS, times.length);
  const hourly: HourlyTelemetryPoint[] = [];

  for (let i = 0; i < sliceCount; i++) {
    const isoTime = times[i];
    const hourMatch = /T(\d{2}):/.exec(isoTime);
    const hourOfDay = hourMatch ? Number(hourMatch[1]) : i % MAX_FORECAST_HOURS;

    hourly.push({
      isoTime,
      hourLabel: formatHourLabel(hourOfDay),
      hourOfDay,
      pm25: round1(aqData.hourly?.pm2_5?.[i] ?? 0),
      pm10: round1(aqData.hourly?.pm10?.[i] ?? 0),
      no2: round1(aqData.hourly?.nitrogen_dioxide?.[i] ?? 0),
      windSpeedKmh: round1(weatherData.hourly?.wind_speed_10m?.[i] ?? 6),
      relativeHumidityPct: Math.round(
        weatherData.hourly?.relative_humidity_2m?.[i] ?? 65
      ),
      temperatureC: round1(weatherData.hourly?.temperature_2m?.[i] ?? 20),
    });
  }

  return hourly;
}

function resolveCurrentHourIndex(timezone: string, length: number): number {
  const nowHour = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      hour: "2-digit",
      hourCycle: "h23",
    }).format(new Date())
  );
  const safeHour = Number.isFinite(nowHour) ? nowHour : 8;
  return Math.min(Math.max(0, length - 1), Math.max(0, safeHour));
}

/**
 * Fetches live geocoding, air-quality, and meteorology telemetry from Open-Meteo
 * in parallel (`revalidate: 900`), falling back seamlessly to calibrated Indian
 * baselines if any upstream request fails or returns incomplete series.
 */
export async function getCityTelemetry(city: string): Promise<CityTelemetry> {
  const trimmedCity = city.trim();

  try {
    const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
      trimmedCity
    )}&count=5&language=en&format=json`;
    const geo = await fetchJsonWithTimeout<GeocodingResponse>(geoUrl);

    const results = geo.results ?? [];
    if (results.length === 0) {
      return buildCalibratedFallbackTelemetry(
        trimmedCity,
        "City not found in live geocoding index; using calibrated baseline."
      );
    }

    // Prefer Indian city match when multiple global cities share a name
    const location = results.find((r) => r.country_code === "IN") ?? results[0];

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
      fetchJsonWithTimeout<OpenMeteoAqResponse>(aqUrl),
      fetchJsonWithTimeout<OpenMeteoWeatherResponse>(weatherUrl),
    ]);

    const times = aqData.hourly?.time ?? [];
    if (times.length < MIN_HOURLY_POINTS) {
      return buildCalibratedFallbackTelemetry(
        trimmedCity,
        "Incomplete Open-Meteo hourly telemetry; using calibrated baseline."
      );
    }

    const hourly = buildHourlySeries(times, aqData, weatherData);
    const timezone = aqData.timezone || location.timezone || "Asia/Kolkata";
    const idx = resolveCurrentHourIndex(timezone, hourly.length);

    const current: PollutantReadings = {
      pm25: hourly[idx].pm25,
      pm10: hourly[idx].pm10,
      no2: hourly[idx].no2,
      so2: round1(aqData.hourly?.sulphur_dioxide?.[idx] ?? 12),
      coUgM3: Math.round(aqData.hourly?.carbon_monoxide?.[idx] ?? 750),
      o3: round1(aqData.hourly?.ozone?.[idx] ?? 45),
    };

    const safeWindow = findCleanestTwoHourWindow(hourly);
    const inversion = analyzeThermalInversion(hourly, safeWindow);
    const resolvedName = location.name || trimmedCity;

    return {
      city: trimmedCity,
      resolvedName,
      stateOrRegion: location.admin1 || "India",
      latitude: location.latitude,
      longitude: location.longitude,
      timezone,
      source: "open-meteo-live",
      fetchedAtIso: new Date().toISOString(),
      current,
      cpcb: computeCpcbNaqi(resolvedName, current),
      inversion,
      safeWindow,
      hourly,
    };
  } catch (err) {
    const safeDetail =
      err instanceof Error && err.message.startsWith("HTTP ")
        ? err.message
        : "upstream request unavailable";
    return buildCalibratedFallbackTelemetry(
      trimmedCity,
      `Open-Meteo unavailable (${safeDetail}); using calibrated Indian city baseline.`
    );
  }
}
