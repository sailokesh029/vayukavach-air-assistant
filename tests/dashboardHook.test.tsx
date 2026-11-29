// @vitest-environment jsdom
import { renderHook, act, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useAirQualityDashboard } from "@/hooks/useAirQualityDashboard";
import { computeImpactSummary, DEFAULT_ACTIVE_LEVERS } from "@/lib/impactModel";
import { buildInstantPreviewPlan } from "@/lib/previewPlan";
import { HOUSEHOLD_PRESETS } from "@/lib/schemas";
import { buildCalibratedFallbackTelemetry } from "@/lib/telemetry";

function makeResponsePayload(city: string, request = HOUSEHOLD_PRESETS[0].payload) {
  const telemetry = buildCalibratedFallbackTelemetry(city, "hook-test");
  const impact = computeImpactSummary(telemetry, request, DEFAULT_ACTIVE_LEVERS);
  const { plan, audit } = buildInstantPreviewPlan(telemetry, request, impact);
  return {
    telemetry,
    impact,
    plan,
    audit: { ...audit, mode: "gemini-live" as const },
  };
}

describe("useAirQualityDashboard & Geolocation Hook Workflows", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("handles initial sync, preset cache hits, cached-telemetry previews, and backend errors", async () => {
    const initial = makeResponsePayload("Delhi");
    let failPlanCall = false;

    const fetchMock = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      const target = String(url);
      const body = init?.body ? JSON.parse(String(init.body)) : HOUSEHOLD_PRESETS[0].payload;
      if (target.includes("/api/plan") && failPlanCall) {
        return new Response(
          JSON.stringify({
            error: "Validation rejected",
            fieldErrors: { city: ["City too short"] },
          }),
          { status: 400 }
        );
      }
      return new Response(JSON.stringify(makeResponsePayload(body.city, body)), {
        status: 200,
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useAirQualityDashboard(initial));

    await waitFor(() => {
      expect(result.current.isAiRefining).toBe(false);
    });

    // Cached preset hit (no extra fetch when re-selecting Delhi)
    const callsBeforeCachedHit = fetchMock.mock.calls.length;
    act(() => {
      result.current.handleSelectPreset(HOUSEHOLD_PRESETS[0]);
    });
    expect(fetchMock.mock.calls).toHaveLength(callsBeforeCachedHit);

    // Same city + different commute triggers cached-telemetry instant preview + Stage 2 plan
    act(() => {
      result.current.handleChangeForm(
        { ...HOUSEHOLD_PRESETS[0].payload, commuteMode: "car_recirculate" },
        true
      );
    });
    await waitFor(() => {
      expect(result.current.isAiRefining).toBe(false);
    });

    // Validation error surfaces cleanly through extractSafeFetchError
    failPlanCall = true;
    act(() => {
      result.current.handleSubmitPlan({
        ...HOUSEHOLD_PRESETS[2].payload,
        city: "Patna",
      });
    });
    await waitFor(() => {
      expect(result.current.errorMsg).toContain("City too short");
    });

    // Pure UI state setters
    act(() => {
      result.current.setSelectedHourOfDay(7);
      result.current.handleToggleLever("shiftWalkWindow");
    });
    expect(result.current.selectedHourOfDay).toBe(7);
    expect(result.current.activeLevers.shiftWalkWindow).toBe(false);
  });

  it("handles missing geolocation, denied permission, /api/locate errors, and GPS resolution", async () => {
    const initial = makeResponsePayload("Delhi");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
        const target = String(url);
        if (target.includes("/api/locate")) {
          if (target.includes("lat=99")) {
            return new Response(JSON.stringify({ error: "No GPS city" }), {
              status: 404,
            });
          }
          return new Response(JSON.stringify({ city: "Gurugram" }), {
            status: 200,
          });
        }
        const body = init?.body ? JSON.parse(String(init.body)) : HOUSEHOLD_PRESETS[0].payload;
        return new Response(JSON.stringify(makeResponsePayload(body.city, body)), {
          status: 200,
        });
      })
    );

    vi.stubGlobal("navigator", {});
    const { result } = renderHook(() => useAirQualityDashboard(initial));
    act(() => {
      result.current.handleLocateMe();
    });
    expect(result.current.locateError).toContain("GPS location is unavailable");

    // Permission denied branch
    vi.stubGlobal("navigator", {
      geolocation: {
        getCurrentPosition: (_ok: PositionCallback, err: PositionErrorCallback) =>
          err({ code: 1, message: "denied" } as GeolocationPositionError),
      },
    });
    act(() => {
      result.current.handleLocateMe();
    });
    expect(result.current.locateError).toContain("Location permission denied");

    // HTTP error from /api/locate
    vi.stubGlobal("navigator", {
      geolocation: {
        getCurrentPosition: (ok: PositionCallback) =>
          ok({ coords: { latitude: 99, longitude: 77 } } as GeolocationPosition),
      },
    });
    act(() => {
      result.current.handleLocateMe();
    });
    await waitFor(() => {
      expect(result.current.locateError).toContain("No GPS city");
    });

    // Valid GPS resolution -> Gurugram plan
    vi.stubGlobal("navigator", {
      geolocation: {
        getCurrentPosition: (ok: PositionCallback) =>
          ok({
            coords: { latitude: 28.4595, longitude: 77.0266 },
          } as GeolocationPosition),
      },
    });
    act(() => {
      result.current.handleLocateMe();
    });
    await waitFor(() => {
      expect(result.current.formState.city).toBe("Gurugram");
    });
  });
});
