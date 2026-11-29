"use client";

import { useEffect, useRef } from "react";
import { Clock, Layers, ShieldCheck, Users } from "lucide-react";
import { useIsClient, usePrefersReducedMotion } from "@/hooks/useClientEnv";
import {
  COOKING_SHORT,
  LID_LABEL,
  type AtmosphericDome3DProps,
  type InspectedHourTelemetry,
} from "./dome/domeConstants";
import {
  clamp,
  createInitialAnimState,
  createInsideParticles,
  createOutsideParticles,
} from "./dome/domeMath";
import { renderDomeFrame } from "./dome/domeScene";
import { ModeIcon } from "./dome/ModeIcon";

export type { AtmosphericDome3DProps, InspectedHourTelemetry };

/**
 * Interactive 3D orthographic air-dome diorama rendered via Canvas 2D, showing
 * live thermal inversion height, commute exposure zones, kitchen/incense
 * sources, and household purifier shield protection.
 */
export function AtmosphericDome3D(props: AtmosphericDome3DProps) {
  const {
    city,
    naqi,
    windSpeedKmh,
    inversionRisk,
    protectedDoseUg,
    baselineDoseUg,
    colorHex,
    request,
    zone,
    inspectedHour = null,
  } = props;

  const activeNaqi = inspectedHour?.naqi ?? naqi;
  const activeRisk = inspectedHour?.inversionRisk ?? inversionRisk;
  const activeColorHex = inspectedHour?.colorHex ?? colorHex;
  const activeTextColorHex = inspectedHour?.textColorHex ?? zone.zoneTextColorHex;

  const isClient = useIsClient();
  const reducedMotion = usePrefersReducedMotion();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef<AtmosphericDome3DProps>(props);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const redrawRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    propsRef.current = props;
    if (reducedMotion) {
      redrawRef.current?.();
    }
  }, [props, reducedMotion]);

  useEffect(() => {
    if (!isClient) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let rafId = 0;
    let lastTs = 0;
    let elapsed = 0;

    const anim = createInitialAnimState(propsRef.current, reducedMotion);
    const outsideParticles = createOutsideParticles();
    const insideParticles = createInsideParticles();

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = parent.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = (dt: number) => {
      renderDomeFrame({
        ctx,
        width,
        height,
        dt,
        elapsed,
        reducedMotion,
        props: propsRef.current,
        pointer: pointerRef.current,
        anim,
        outsideParticles,
        insideParticles,
      });
    };

    resize();
    drawFrame(0);

    const ro = new ResizeObserver(() => {
      resize();
      drawFrame(0);
    });
    if (canvas.parentElement) {
      ro.observe(canvas.parentElement);
    }

    const step = (ts: number) => {
      const dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.05) : 0.016;
      lastTs = ts;
      elapsed += dt;
      drawFrame(dt);
      rafId = requestAnimationFrame(step);
    };

    if (reducedMotion) {
      redrawRef.current = () => drawFrame(0);
    } else {
      redrawRef.current = null;
      rafId = requestAnimationFrame(step);
    }

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      redrawRef.current = null;
    };
  }, [isClient, reducedMotion]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    pointerRef.current = {
      x: clamp(((e.clientX - rect.left) / rect.width - 0.5) * 2, -1, 1),
      y: clamp(((e.clientY - rect.top) / rect.height - 0.5) * 2, -1, 1),
      active: true,
    };
  };

  const resetPointer = () => {
    pointerRef.current = { x: 0, y: 0, active: false };
  };

  const doseCutPct = Math.round(
    (1 - clamp(protectedDoseUg / Math.max(baselineDoseUg, 1), 0, 1)) * 100
  );

  const memberParts: string[] = [];
  if (request.householdMembers.elderOrRespiratory) memberParts.push("Elder");
  if (request.householdMembers.schoolChild) memberParts.push("Child");
  if (request.householdMembers.adultCommuter) memberParts.push("Adult");
  const configSummary = [
    memberParts.join("+"),
    COOKING_SHORT[request.cookingFuel],
    request.usesIncenseOrCoils ? "Agarbatti" : null,
    request.hasPurifier ? "Purifier" : null,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <div
      className="relative h-[350px] sm:h-[390px] lg:h-[415px] w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
      style={{ touchAction: "pan-y" }}
      onPointerMove={handlePointerMove}
      onPointerLeave={resetPointer}
      onPointerUp={resetPointer}
    >
      {!isClient ? (
        <div className="h-full w-full bg-[var(--bg-muted)]" />
      ) : (
        <canvas
          ref={canvasRef}
          className="absolute inset-0 h-full w-full"
          role="img"
          aria-label={`3D atmospheric view of ${city} (City AQI ${activeNaqi}) in ${zone.zoneLabel} mode. Zone PM2.5 ${zone.zonePm25} micrograms per cubic meter, Zone AQI ${zone.zoneNaqi}, inversion risk ${activeRisk}, wind ${inspectedHour?.windSpeedKmh ?? windSpeedKmh} kilometres per hour.`}
        />
      )}

      {/* Top HUD Bar */}
      <div className="pointer-events-none absolute inset-x-2.5 top-2.5 sm:inset-x-3 sm:top-3 flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 sm:gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 backdrop-blur-sm px-2.5 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs text-[var(--text-primary)]">
          <ModeIcon mode={request.commuteMode} colorHex={zone.zoneColorHex} />
          <span className="font-medium whitespace-nowrap">{zone.zoneLabel}</span>
          <span className="h-3 w-px bg-[var(--border-subtle)]" />
          <span className="tabular-nums whitespace-nowrap">
            PM2.5{" "}
            <span
              className="font-mono font-semibold"
              style={{ color: zone.zoneTextColorHex }}
            >
              {inspectedHour ? inspectedHour.pm25 : zone.zonePm25}
            </span>
            {", "}AQI{" "}
            <span
              className="font-mono font-semibold"
              style={{ color: inspectedHour ? activeTextColorHex : zone.zoneTextColorHex }}
            >
              {inspectedHour ? inspectedHour.naqi : zone.zoneNaqi}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 backdrop-blur-sm px-2.5 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs text-[var(--text-secondary)] tabular-nums">
          {inspectedHour ? (
            <>
              <Clock className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
              <span className="font-medium text-[var(--accent-primary)] whitespace-nowrap">
                {inspectedHour.hourLabel} Scrubber
              </span>
            </>
          ) : (
            <>
              <Layers className="h-3.5 w-3.5 shrink-0" style={{ color: activeColorHex }} aria-hidden="true" />
              <span className="whitespace-nowrap">{LID_LABEL[activeRisk]}</span>
            </>
          )}
        </div>
      </div>

      {/* Bottom HUD Bar */}
      <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 sm:inset-x-3 sm:bottom-3 flex flex-wrap items-center justify-between gap-1.5">
        <div className="hidden sm:flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 backdrop-blur-sm px-3 py-1.5 text-xs text-[var(--text-secondary)]">
          <Users className="h-3.5 w-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">{configSummary}</span>
        </div>

        <div className="ml-auto flex items-center gap-1.5 rounded-full border border-[var(--accent-primary)] bg-[var(--accent-surface)]/92 backdrop-blur-sm px-2.5 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-medium text-[var(--accent-ink)] tabular-nums">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Shield Active</span>
          <span className="font-mono font-semibold">-{doseCutPct}%</span>
          <span>dose</span>
        </div>
      </div>
    </div>
  );
}
