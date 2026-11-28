"use client";

import { ShieldAlert, ShieldCheck, Sparkles } from "lucide-react";
import type { PlanRequest } from "@/lib/schemas";
import type { CityTelemetry } from "@/lib/telemetry";
import { computeSubIndex, getCpcbCategoryMeta } from "@/lib/cpcb";
import {
  computeActiveZoneExposure,
  type ActiveLevers,
  type ImpactSummary,
} from "@/lib/impactModel";
import {
  AtmosphericDome3D,
  type InspectedHourTelemetry,
} from "./AtmosphericDome3D";
import { AnimatedNumber, HeroFocusFlip } from "./MotionPrimitives";

interface AtmosphericHero3DProps {
  telemetry: CityTelemetry;
  impact: ImpactSummary;
  request: PlanRequest;
  activeLevers: ActiveLevers;
  isAiRefining?: boolean;
  selectedHourOfDay?: number | null;
}

export function AtmosphericHero3D({
  telemetry,
  impact,
  request,
  activeLevers,
  isAiRefining = false,
  selectedHourOfDay = null,
}: AtmosphericHero3DProps) {
  const { cpcb, inversion, safeWindow, current } = telemetry;
  const { hasPurifier } = request;
  const zone = computeActiveZoneExposure(telemetry, request, activeLevers);

  let inspectedHour: InspectedHourTelemetry | null = null;
  if (selectedHourOfDay !== null) {
    const pt = telemetry.hourly.find((h) => h.hourOfDay === selectedHourOfDay);
    if (pt) {
      const hourNaqi = computeSubIndex("PM2.5", pt.pm25);
      const hourMeta = getCpcbCategoryMeta(hourNaqi);
      const hourRisk: "HIGH" | "MODERATE" | "LOW" =
        pt.windSpeedKmh < 5 && pt.relativeHumidityPct >= 70
          ? "HIGH"
          : pt.windSpeedKmh >= 10
            ? "LOW"
            : "MODERATE";
      inspectedHour = {
        hourLabel: pt.hourLabel,
        pm25: pt.pm25,
        windSpeedKmh: pt.windSpeedKmh,
        inversionRisk: hourRisk,
        naqi: hourNaqi,
        colorHex: hourMeta.colorHex,
      };
    }
  }

  // Precision Radial CPCB gauge geometry (112x112 viewBox, radius 44)
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const progressRatio = Math.min(1, Math.max(0.04, cpcb.naqi / 500));
  const strokeDashoffset = circumference * (1 - progressRatio);

  return (
    <section
      aria-label="VayuKavach Atmospheric Hero and Live 3D Smog Dome"
      className="vk-hero-stage relative overflow-hidden vk-enter"
    >
      <div
        aria-hidden="true"
        className="vk-dot-grid pointer-events-none absolute inset-0 opacity-75"
      />
      <div className="relative z-10 mx-auto max-w-[1360px] px-4 py-7 sm:px-6 sm:py-10 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          {/* Left 5 Columns: Open Editorial Stage (Zero Outer Card Box) */}
          <div className="lg:col-span-5 flex flex-col gap-6 min-w-0">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2" role="status">
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
                  style={{
                    backgroundColor: cpcb.surfaceTintHex,
                    color: cpcb.colorHex,
                  }}
                >
                  {cpcb.naqi > 200 ? (
                    <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {telemetry.resolvedName}: CPCB {cpcb.category}
                </span>

                {cpcb.grap !== null ? (
                  <span className="inline-flex items-center rounded-full bg-[var(--bg-muted)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)]">
                    {cpcb.grap.label}
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-full bg-[var(--bg-muted)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
                    CPCB Health Advisory
                  </span>
                )}

                {isAiRefining && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-surface)] px-2.5 py-1 text-xs font-medium text-[var(--accent-primary)]">
                    <Sparkles className="h-3 w-3 animate-pulse" aria-hidden="true" />
                    Syncing AI
                  </span>
                )}
              </div>

              <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-[var(--text-primary)] leading-[1.1]">
                Daily smog shield for Indian families
              </h2>
              <HeroFocusFlip
                phrases={[
                  `Safe Walk (${safeWindow.startLabel} to ${safeWindow.endLabel})`,
                  `Zone: ${zone.zoneLabel}`,
                  hasPurifier ? "Room Purifier + Draft Seal" : "Zero-Equipment Door Seal",
                  inversion.riskLevel === "HIGH"
                    ? "High Morning Smog Trap"
                    : `${inversion.windSpeedKmh} km/h Wind Clearing`,
                ]}
              />
              <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed max-w-lg">
                Pinpoint safe outdoor hours, simulate your home and commute exposure live, and cut inhaled PM2.5 without buying expensive gear.
              </p>
            </div>

            {/* Radial Gauge + Health Verdict */}
            <div className="flex items-center gap-5">
              <div className="relative h-[112px] w-[112px] shrink-0">
                <svg
                  width="112"
                  height="112"
                  viewBox="0 0 112 112"
                  role="img"
                  aria-label={`CPCB National AQI score ${cpcb.naqi} out of 500, category ${cpcb.category}`}
                  className="-rotate-90"
                >
                  <circle
                    cx="56"
                    cy="56"
                    r={radius}
                    fill="none"
                    stroke="var(--border-subtle)"
                    strokeWidth="8"
                  />
                  <circle
                    cx="56"
                    cy="56"
                    r={radius}
                    fill="none"
                    stroke={cpcb.colorHex}
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    className="vk-gauge-arc"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span
                    className="font-mono text-3xl font-bold tabular-nums leading-none"
                    style={{ color: cpcb.colorHex }}
                  >
                    <AnimatedNumber value={cpcb.naqi} />
                  </span>
                  <span className="mt-1 text-[11px] font-medium text-[var(--text-secondary)]">
                    CPCB NAQI
                  </span>
                </div>
              </div>

              <div className="min-w-0 space-y-1">
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  Active Health Verdict ({hasPurifier ? "Purifier + Seal" : "Zero-Equipment"})
                </p>
                <p className="text-sm font-medium text-[var(--text-primary)] leading-snug">
                  {cpcb.grap?.stage
                    ? cpcb.grap.triggerSummary
                    : cpcb.healthAdvisory}
                </p>
              </div>
            </div>

            {/* Clean Architectural Hairline Metric Strip (Zero Nested Boxes) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 border-t border-[var(--border-subtle)] pt-4 gap-4 sm:gap-0 sm:divide-x sm:divide-[var(--border-subtle)]">
              <div className="sm:pr-4">
                <p className="text-xs text-[var(--text-secondary)]">Best Walk Window</p>
                <p className="mt-1 text-base font-bold text-[var(--accent-primary)] tabular-nums whitespace-nowrap">
                  <span className="font-mono">{safeWindow.startLabel}</span> to{" "}
                  <span className="font-mono">{safeWindow.endLabel}</span>
                </p>
              </div>
              <div className="sm:px-4">
                <p className="text-xs text-[var(--text-secondary)]">Lung Dose Cut</p>
                <p className="mt-1 text-base font-bold text-[var(--text-primary)] tabular-nums whitespace-nowrap">
                  <span className="font-mono">
                    -<AnimatedNumber value={impact.doseReductionPct} />%
                  </span>{" "}
                  (
                  <span className="font-mono">
                    <AnimatedNumber value={impact.cigarettesSavedPerDay} decimals={1} />
                  </span>{" "}
                  cig)
                </p>
              </div>
              <div className="sm:pl-4">
                <p className="text-xs text-[var(--text-secondary)]">Your Zone AQI</p>
                <p
                  className="mt-1 text-base font-bold tabular-nums whitespace-nowrap"
                  style={{ color: zone.zoneColorHex }}
                >
                  <span className="font-mono">
                    <AnimatedNumber value={zone.zoneNaqi} />
                  </span>{" "}
                  (
                  <span className="text-[var(--text-primary)] font-semibold">
                    {zone.shortModeLabel}
                  </span>
                  )
                </p>
              </div>
            </div>
          </div>

          {/* Right 7 Columns: Interactive 3D Geodesic Protective Air Dome Exhibit */}
          <div className="lg:col-span-7 min-w-0 vk-dome-frame vk-beam-shell">
            <div className="relative z-10">
              <AtmosphericDome3D
                city={telemetry.resolvedName}
                naqi={cpcb.naqi}
                pm25={current.pm25}
                windSpeedKmh={inversion.windSpeedKmh}
                inversionRisk={inversion.riskLevel}
                protectedDoseUg={impact.protectedDailyInhaledUg}
                baselineDoseUg={impact.baselineDailyInhaledUg}
                colorHex={cpcb.colorHex}
                request={request}
                activeLevers={activeLevers}
                zone={zone}
                inspectedHour={inspectedHour}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
