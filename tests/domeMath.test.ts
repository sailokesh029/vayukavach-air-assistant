import { describe, expect, it, vi } from "vitest";
import {
  getCookingTargetMix,
  getAnchorForMode,
  hexToRgb,
  projectIsoPoint,
  rgba,
  createOutsideParticles,
  createInsideParticles,
  createInitialAnimState,
  stepAnimState,
} from "@/components/dome/domeMath";
import { renderDomeFrame } from "@/components/dome/domeScene";
import { DEFAULT_ACTIVE_LEVERS } from "@/lib/impactModel";
import { computeActiveZoneExposure } from "@/lib/zoneExposure";
import { HOUSEHOLD_PRESETS, type CommuteMode, type CookingFuel } from "@/lib/schemas";
import { buildCalibratedFallbackTelemetry } from "@/lib/telemetry";

describe("3D Atmospheric Dome Pure Math & Animation Helpers", () => {
  it("parses 3-digit and 6-digit hex codes safely into clamped RGBA strings", () => {
    expect(hexToRgb("#0F766E")).toEqual([15, 118, 110]);
    expect(hexToRgb("#F80")).toEqual([255, 136, 0]);
    expect(rgba([15, 118, 110], 1.5)).toBe("rgba(15,118,110,1)");
    expect(rgba([15, 118, 110], -0.2)).toBe("rgba(15,118,110,0)");
  });

  it("resolves distinct anchor coordinates, cooking plume mixes, and isometric projections", () => {
    const wfhPos = getAnchorForMode("wfh", 2, true);
    const metroPos = getAnchorForMode("metro_ac_bus", 2, true);
    expect(wfhPos[1]).toBeGreaterThan(metroPos[1]); // Balcony sits higher than viaduct

    expect(getCookingTargetMix("electric_induction", false)).toBeLessThan(
      getCookingTargetMix("lpg_with_exhaust", false)
    );
    expect(getCookingTargetMix("lpg_with_exhaust", false)).toBeLessThan(
      getCookingTargetMix("lpg_no_exhaust", false)
    );

    const pt = projectIsoPoint(
      0,
      0,
      0,
      { cosY: 1, sinY: 0, cosP: 1, sinP: 0 },
      500,
      300,
      20
    );
    expect(pt).toEqual([500, 300, 0]);
  });

  it("initializes and steps particle sets and smoothed animation targets cleanly", () => {
    const telemetry = buildCalibratedFallbackTelemetry("Delhi", "unit-test");
    const request = HOUSEHOLD_PRESETS[0].payload;
    const zone = computeActiveZoneExposure(
      telemetry,
      request,
      DEFAULT_ACTIVE_LEVERS
    );
    const props = {
      city: "Delhi",
      naqi: telemetry.cpcb.naqi,
      pm25: telemetry.current.pm25,
      windSpeedKmh: telemetry.inversion.windSpeedKmh,
      inversionRisk: telemetry.inversion.riskLevel,
      protectedDoseUg: 500,
      baselineDoseUg: 1200,
      colorHex: telemetry.cpcb.colorHex,
      request,
      activeLevers: DEFAULT_ACTIVE_LEVERS,
      zone,
      inspectedHour: null,
    };

    expect(createOutsideParticles(10)).toHaveLength(10);
    expect(createInsideParticles(8)).toHaveLength(8);

    const anim = createInitialAnimState(props, false);
    const updatedProps = {
      ...props,
      request: { ...request, hasPurifier: true, usesIncenseOrCoils: false },
    };
    stepAnimState(anim, updatedProps, { x: 0.5, y: -0.25, active: true }, 0.1, 1.0, false);

    expect(anim.purifierMix).toBeGreaterThan(0);
    expect(anim.agarbattiMix).toBeLessThan(1);
    expect(anim.yaw).toBeGreaterThan(0);
    expect(anim.idleWeight).toBeLessThan(1);
  });

  it("renders full isometric dome frames cleanly across commute, fuel, and risk modes", () => {
    const gradientStub = { addColorStop: vi.fn() };
    const stroke = vi.fn();
    const fill = vi.fn();
    const fillText = vi.fn();
    const mockCtx = {
      save: vi.fn(),
      restore: vi.fn(),
      beginPath: vi.fn(),
      closePath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      quadraticCurveTo: vi.fn(),
      bezierCurveTo: vi.fn(),
      arc: vi.fn(),
      ellipse: vi.fn(),
      rect: vi.fn(),
      roundRect: vi.fn(),
      fill,
      stroke,
      clip: vi.fn(),
      clearRect: vi.fn(),
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
      fillText,
      strokeText: vi.fn(),
      measureText: vi.fn(() => ({ width: 48 })),
      setLineDash: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      scale: vi.fn(),
      createLinearGradient: vi.fn(() => gradientStub),
      createRadialGradient: vi.fn(() => gradientStub),
      fillStyle: "#000000",
      strokeStyle: "#000000",
      lineWidth: 1,
      lineCap: "butt",
      lineJoin: "miter",
      font: "12px sans-serif",
      textAlign: "left",
      textBaseline: "alphabetic",
      globalAlpha: 1,
    } as unknown as CanvasRenderingContext2D;

    const telemetry = buildCalibratedFallbackTelemetry("Delhi", "render-test");
    const baseRequest = HOUSEHOLD_PRESETS[0].payload;
    const outsideParticles = createOutsideParticles(24);
    const insideParticles = createInsideParticles(18);
    const modes: CommuteMode[] = [
      "wfh",
      "walk_cycle",
      "two_wheeler_auto",
      "car_recirculate",
      "metro_ac_bus",
    ];
    const fuels: CookingFuel[] = [
      "lpg_no_exhaust",
      "lpg_with_exhaust",
      "electric_induction",
    ];

    for (let i = 0; i < modes.length; i++) {
      const commuteMode = modes[i];
      const cookingFuel = fuels[i % fuels.length];
      const request = {
        ...baseRequest,
        commuteMode,
        cookingFuel,
        hasPurifier: i % 2 === 1,
        usesIncenseOrCoils: i % 2 === 0,
      };
      const levers = {
        ...DEFAULT_ACTIVE_LEVERS,
        wetSealZeroBurn: i % 2 === 0,
        kitchenTadkaProtocol: i % 2 === 1,
      };
      const zone = computeActiveZoneExposure(telemetry, request, levers);
      const riskSchedule: Array<"HIGH" | "MODERATE" | "LOW"> = [
        "HIGH",
        "MODERATE",
        "LOW",
      ];
      const risk = riskSchedule[Math.min(i, 2)];
      const props = {
        city: "Delhi",
        naqi: telemetry.cpcb.naqi,
        pm25: telemetry.current.pm25,
        windSpeedKmh: telemetry.inversion.windSpeedKmh,
        inversionRisk: risk,
        protectedDoseUg: 420,
        baselineDoseUg: 1200,
        colorHex: telemetry.cpcb.colorHex,
        request,
        activeLevers: levers,
        zone,
        inspectedHour:
          i === 0
            ? {
                hourLabel: "07:00 AM",
                pm25: 195,
                windSpeedKmh: 2.1,
                inversionRisk: "HIGH" as const,
                naqi: 356,
                colorHex: "#DC2626",
                textColorHex: "#991B1B",
              }
            : null,
      };
      const anim = createInitialAnimState(props, i === 0);

      renderDomeFrame({
        ctx: mockCtx,
        width: 960,
        height: 440,
        dt: 0.016,
        elapsed: 2.5 + i,
        reducedMotion: i === 0,
        props,
        pointer: i === 1 ? { x: 0.35, y: -0.2, active: true } : { x: 0, y: 0, active: false },
        anim,
        outsideParticles,
        insideParticles,
      });
    }

    expect(fill).toHaveBeenCalled();
    expect(stroke).toHaveBeenCalled();
    expect(fillText).toHaveBeenCalled();
  });
});
