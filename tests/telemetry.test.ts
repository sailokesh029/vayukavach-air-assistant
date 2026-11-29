import { afterEach, describe, expect, it, vi } from "vitest";
import {
  analyzeThermalInversion,
  findCleanestTwoHourWindow,
  getCityTelemetry,
  type HourlyTelemetryPoint,
} from "@/lib/telemetry";

describe("Telemetry Engine (Mocked Open-Meteo & Calibrated Fallback)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("fetches Open-Meteo Geocoding + parallel AQ/Weather with revalidate: 900 and computes safe window", async () => {
    const hours = Array.from({ length: 24 }, (_, h) => `2026-11-27T${String(h).padStart(2, "0")}:00`);
    const pm25Series = hours.map((_, h) => {
      if (h >= 6 && h <= 9) return 240; // morning inversion trap
      if (h === 14 || h === 15) return 70; // cleanest afternoon 2h window
      return 140;
    });

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit & { next?: { revalidate?: number } }) => {
      const url = String(input);
      expect(init?.next?.revalidate).toBe(900);

      if (url.includes("geocoding-api.open-meteo.com")) {
        return new Response(
          JSON.stringify({
            results: [
              {
                name: "Delhi",
                admin1: "Delhi",
                country_code: "IN",
                latitude: 28.6139,
                longitude: 77.209,
                timezone: "Asia/Kolkata",
              },
            ],
          }),
          { status: 200 }
        );
      }

      if (url.includes("air-quality-api.open-meteo.com")) {
        return new Response(
          JSON.stringify({
            timezone: "Asia/Kolkata",
            hourly: {
              time: hours,
              pm2_5: pm25Series,
              pm10: pm25Series.map((v) => v * 1.5),
              nitrogen_dioxide: hours.map(() => 65),
              sulphur_dioxide: hours.map(() => 16),
              carbon_monoxide: hours.map(() => 1200),
              ozone: hours.map(() => 42),
            },
          }),
          { status: 200 }
        );
      }

      if (url.includes("api.open-meteo.com/v1/forecast")) {
        return new Response(
          JSON.stringify({
            hourly: {
              time: hours,
              temperature_2m: hours.map((_, h) => (h >= 13 && h <= 16 ? 21 : 11)),
              relative_humidity_2m: hours.map((_, h) => (h >= 6 && h <= 9 ? 86 : 55)),
              wind_speed_10m: hours.map((_, h) => (h >= 13 && h <= 16 ? 11.2 : 3.1)),
            },
          }),
          { status: 200 }
        );
      }

      return new Response("Not Found", { status: 404 });
    });

    vi.stubGlobal("fetch", fetchMock);

    const telemetry = await getCityTelemetry("Delhi");

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(telemetry.source).toBe("open-meteo-live");
    expect(telemetry.resolvedName).toBe("Delhi");
    expect(telemetry.safeWindow.startHour).toBe(14);
    expect(telemetry.safeWindow.endHour).toBe(16);
    expect(telemetry.safeWindow.avgPm25).toBe(70);
    expect(telemetry.inversion.riskLevel).toBe("HIGH");
    expect(telemetry.inversion.trapActive).toBe(true);
    expect(telemetry.cpcb.advisoryScope).toBe("DELHI_NCR_GRAP");
  });

  it("falls back cleanly to calibrated Indian city baselines when fetch fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("Network timeout");
      })
    );

    const telemetry = await getCityTelemetry("Hyderabad");
    expect(telemetry.source).toBe("calibrated-fallback");
    expect(telemetry.resolvedName).toBe("Hyderabad");
    expect(telemetry.cpcb.advisoryScope).toBe("CPCB_NAQI");
    expect(telemetry.cpcb.grap).toBeNull();
    expect(telemetry.hourly).toHaveLength(24);
  });

  it("identifies cleanest 2h waking window and thermal inversion ratio directly", () => {
    const synthetic: HourlyTelemetryPoint[] = Array.from({ length: 24 }, (_, h) => {
      let pm25 = 120;
      if (h === 15 || h === 16) pm25 = 60;
      else if (h >= 6 && h <= 9) pm25 = 180;
      return {
        isoTime: `2026-11-27T${String(h).padStart(2, "0")}:00`,
        hourLabel: `${h}`,
        hourOfDay: h,
        pm25,
        pm10: 200,
        no2: 50,
        windSpeedKmh: h >= 14 && h <= 16 ? 10 : 3.5,
        relativeHumidityPct: h >= 6 && h <= 9 ? 82 : 52,
        temperatureC: 13,
      };
    });

    const window = findCleanestTwoHourWindow(synthetic);
    expect(window.startHour).toBe(15);
    expect(window.endHour).toBe(17);
    expect(window.avgPm25).toBe(60);

    const inversion = analyzeThermalInversion(synthetic, window);
    expect(inversion.riskLevel).toBe("HIGH");
    expect(inversion.morningTrapRatio).toBe(3);
  });

  it("caps thermal inversion risk below HIGH when morning PM2.5 stays in Good/Satisfactory bounds", () => {
    const cleanMorning: HourlyTelemetryPoint[] = Array.from({ length: 24 }, (_, h) => ({
      isoTime: `2026-11-27T${String(h).padStart(2, "0")}:00`,
      hourLabel: `${h}`,
      hourOfDay: h,
      pm25: h >= 6 && h <= 9 ? 28 : 20,
      pm10: 45,
      no2: 20,
      windSpeedKmh: 2.5,
      relativeHumidityPct: 85,
      temperatureC: 19,
    }));

    const window = findCleanestTwoHourWindow(cleanMorning);
    const inversion = analyzeThermalInversion(cleanMorning, window);
    expect(inversion.riskLevel).toBe("LOW");
    expect(inversion.trapActive).toBe(false);
  });

  it("handles empty series safely and falls back when geocoding/AQ series are incomplete", async () => {
    const emptyWindow = findCleanestTwoHourWindow([]);
    expect(emptyWindow.avgPm25).toBe(0);
    const emptyInv = analyzeThermalInversion([], emptyWindow);
    expect(emptyInv.riskLevel).toBe("LOW");

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("geocoding-api.open-meteo.com")) {
          return new Response(
            JSON.stringify({
              results: [
                {
                  name: "Pune",
                  country_code: "US",
                  latitude: 0,
                  longitude: 0,
                },
                {
                  name: "Pune",
                  admin1: "Maharashtra",
                  country_code: "IN",
                  latitude: 18.52,
                  longitude: 73.85,
                  timezone: "Asia/Kolkata",
                },
              ],
            }),
            { status: 200 }
          );
        }
        return new Response(
          JSON.stringify({ hourly: { time: ["2026-11-27T08:00"] } }),
          { status: 200 }
        );
      })
    );

    const incomplete = await getCityTelemetry("Pune");
    expect(incomplete.source).toBe("calibrated-fallback");
    expect(incomplete.fallbackReason).toContain("Incomplete Open-Meteo");
  });
});
