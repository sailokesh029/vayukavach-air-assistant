"use client";

import { useRef } from "react";
import { Clock, Layers, ShieldCheck, Users } from "lucide-react";
import { useIsClient, usePrefersReducedMotion } from "@/hooks/useClientEnv";
import { useDomeCanvasLoop } from "@/hooks/useDomeCanvasLoop";
import {
  COOKING_SHORT,
  LID_LABEL,
  type AtmosphericDome3DProps,
  type InspectedHourTelemetry,
} from "./dome/domeConstants";
import { clamp } from "./dome/domeMath";
import { ModeIcon } from "./dome/ModeIcon";

export type { AtmosphericDome3DProps, InspectedHourTelemetry };

function formatHouseholdSummary(request: AtmosphericDome3DProps["request"]): string {
  const memberParts: string[] = [];
  if (request.householdMembers.elderOrRespiratory) memberParts.push("Elder");
  if (request.householdMembers.schoolChild) memberParts.push("Child");
  if (request.householdMembers.adultCommuter) memberParts.push("Adult");
  return [
    memberParts.join("+"),
    COOKING_SHORT[request.cookingFuel],
    request.usesIncenseOrCoils ? "Agarbatti" : null,
    request.hasPurifier ? "Purifier" : null,
  ]
    .filter(Boolean)
    .join(", ");
}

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
  const displayedPm25 = inspectedHour ? inspectedHour.pm25 : zone.zonePm25;
  const displayedZoneNaqi = inspectedHour ? inspectedHour.naqi : zone.zoneNaqi;
  const displayedZoneColor = inspectedHour
    ? activeTextColorHex
    : zone.zoneTextColorHex;

  const isClient = useIsClient();
  const reducedMotion = usePrefersReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { handlePointerMove, resetPointer } = useDomeCanvasLoop(
    canvasRef,
    props,
    isClient,
    reducedMotion
  );

  const doseCutPct = Math.round(
    (1 - clamp(protectedDoseUg / Math.max(baselineDoseUg, 1), 0, 1)) * 100
  );
  const configSummary = formatHouseholdSummary(request);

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
              {displayedPm25}
            </span>
            {", "}AQI{" "}
            <span
              className="font-mono font-semibold"
              style={{ color: displayedZoneColor }}
            >
              {displayedZoneNaqi}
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
