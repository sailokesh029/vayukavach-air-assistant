"use client";

import { ShieldAlert, ShieldCheck, Sparkles } from "lucide-react";
import type { PlanRequest } from "@/lib/schemas";
import type { CityTelemetry } from "@/lib/telemetry";
import {
  computeActiveZoneExposure,
  type ActiveLevers,
  type ImpactSummary,
} from "@/lib/impactModel";
import { AtmosphericDome3D } from "./AtmosphericDome3D";

interface AtmosphericHero3DProps {
  telemetry: CityTelemetry;
  impact: ImpactSummary;
  request: PlanRequest;
  activeLevers: ActiveLevers;
  isAiRefining?: boolean;
}

export function AtmosphericHero3D({
  telemetry,
  impact,
  request,
  activeLevers,
  isAiRefining = false,
}: AtmosphericHero3DProps) {
  const { cpcb, inversion, safeWindow, current } = telemetry;
  const { hasPurifier } = request;
  const zone = computeActiveZoneExposure(telemetry, request, activeLevers);

  // Radial CPCB gauge geometry (116x116 viewBox, radius 46)
  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const progressRatio = Math.min(1, Math.max(0.04, cpcb.naqi / 500));
  const strokeDashoffset = circumference * (1 - progressRatio);

  return (
    <section
      aria-label="VayuKavach Atmospheric Hero and Live 3D Smog Dome"
      className="vk-surface rounded-2xl p-5 sm:p-7 vk-enter"
    >
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-center">
        {/* Left Column: Clear Headline + Radial CPCB Gauge + 3 Action Chips */}
        <div className="lg:col-span-5 flex flex-col gap-4 min-w-0">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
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
                <span className="inline-flex items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)]">
                  {cpcb.grap.label}
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
                  CPCB Health Advisory
                </span>
              )}

              <span className="inline-flex items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)]">
                {hasPurifier ? "Purifier + Seal" : "Zero-Equipment"}
              </span>

              {isAiRefining && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-surface)] px-2.5 py-1 text-xs font-medium text-[var(--accent-primary)]">
                  <Sparkles className="h-3 w-3 animate-pulse" aria-hidden="true" />
                  Tailoring AI plan
                </span>
              )}
            </div>

            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)] leading-tight">
              Daily smog shield for Indian families
            </h2>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              See when morning air traps toxic haze, find today&apos;s safest outdoor window, and cut what your family inhales without expensive gear.
            </p>
          </div>

          <div className="space-y-3.5 pt-1">
            <div className="flex items-center gap-5">
              <div className="relative h-[116px] w-[116px] shrink-0">
                <svg
                  width="116"
                  height="116"
                  viewBox="0 0 116 116"
                  role="img"
                  aria-label={`CPCB National AQI score ${cpcb.naqi} out of 500, category ${cpcb.category}`}
                  className="-rotate-90"
                >
                  <circle
                    cx="58"
                    cy="58"
                    r={radius}
                    fill="none"
                    stroke="var(--border-subtle)"
                    strokeWidth="10"
                  />
                  <circle
                    cx="58"
                    cy="58"
                    r={radius}
                    fill="none"
                    stroke={cpcb.colorHex}
                    strokeWidth="10"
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
                    {cpcb.naqi}
                  </span>
                  <span className="mt-1 text-[11px] font-medium text-[var(--text-secondary)]">
                    CPCB NAQI
                  </span>
                </div>
              </div>

              <div className="min-w-0 space-y-1">
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  Active Health Verdict
                </p>
                <p className="text-sm font-medium text-[var(--text-primary)] leading-snug">
                  {cpcb.grap?.stage
                    ? cpcb.grap.triggerSummary
                    : cpcb.healthAdvisory}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5">
                <p className="text-xs text-[var(--text-secondary)]">Best Walk Time</p>
                <p className="mt-0.5 text-sm font-bold text-[var(--accent-primary)] tabular-nums whitespace-nowrap">
                  <span className="font-mono">{safeWindow.startLabel}</span> to{" "}
                  <span className="font-mono">{safeWindow.endLabel}</span>
                </p>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5">
                <p className="text-xs text-[var(--text-secondary)]">Lung Dose Cut</p>
                <p className="mt-0.5 text-sm font-bold text-[var(--text-primary)] tabular-nums whitespace-nowrap">
                  <span className="font-mono">-{impact.doseReductionPct}%</span>{" "}
                  (<span className="font-mono">{impact.cigarettesSavedPerDay}</span> cig)
                </p>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5">
                <p className="text-xs text-[var(--text-secondary)]">Your Zone AQI</p>
                <p
                  className="mt-0.5 text-sm font-bold tabular-nums whitespace-nowrap"
                  style={{ color: zone.zoneColorHex }}
                >
                  <span className="font-mono">{zone.zoneNaqi}</span> ·{" "}
                  <span className="text-[var(--text-primary)] font-semibold">
                    {zone.shortModeLabel}
                  </span>
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Interactive 3D Geodesic Protective Air Dome */}
        <div className="lg:col-span-7 min-w-0">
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
          />
        </div>
      </div>
    </section>
  );
}
