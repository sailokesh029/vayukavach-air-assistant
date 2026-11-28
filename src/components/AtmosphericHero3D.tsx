"use client";

import {
  Clock,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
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

const COOKING_LABEL: Record<PlanRequest["cookingFuel"], string> = {
  lpg_no_exhaust: "LPG (No Exhaust)",
  lpg_with_exhaust: "LPG + Chimney",
  electric_induction: "Electric Induction",
};

const LID_ALTITUDE_TEXT: Record<"HIGH" | "MODERATE" | "LOW", string> = {
  HIGH: "~180m",
  MODERATE: "~450m",
  LOW: "~900m",
};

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

  // Radial CPCB gauge geometry (110x110 viewBox, radius 44)
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const progressRatio = Math.min(1, Math.max(0.04, cpcb.naqi / 500));
  const strokeDashoffset = circumference * (1 - progressRatio);

  const memberParts: string[] = [];
  if (request.householdMembers.elderOrRespiratory) memberParts.push("Elder");
  if (request.householdMembers.schoolChild) memberParts.push("Schoolchild");
  if (request.householdMembers.adultCommuter) memberParts.push("Adult");
  const activeSummary = [
    memberParts.join("+"),
    COOKING_LABEL[request.cookingFuel],
    request.usesIncenseOrCoils ? "Agarbatti" : null,
    hasPurifier ? "Purifier ON" : "No Purifier",
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <section
      aria-label="VayuKavach Atmospheric Hero and Live 3D Smog Dome"
      className="vk-surface rounded-2xl p-5 sm:p-7 vk-enter"
    >
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-center">
        {/* Left Column: Clear Mission, How It Helps, Radial CPCB Gauge & KPIs */}
        <div className="lg:col-span-5 flex flex-col gap-4 min-w-0">
          <div className="space-y-2">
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
              Cut what your family breathes on smog days without expensive gear
            </h2>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              VayuKavach turns live {telemetry.resolvedName} CPCB telemetry into exact safe outdoor hours and a personalized room-by-room daily protection plan.
            </p>
          </div>

          {/* 3 Scannable "How VayuKavach Helps" Rows */}
          <ul className="space-y-2 text-xs sm:text-sm text-[var(--text-secondary)]">
            <li className="flex items-start gap-2.5">
              <Clock
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <span>
                <strong className="font-semibold text-[var(--text-primary)]">
                  Time your walks safely:
                </strong>{" "}
                Step out during{" "}
                <span className="font-medium text-[var(--text-primary)]">
                  <span className="font-mono">{safeWindow.startLabel}</span> to{" "}
                  <span className="font-mono">{safeWindow.endLabel}</span>
                </span>{" "}
                when air is {safeWindow.reductionVsMorningPct}% cleaner than morning peak.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <SlidersHorizontal
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <span>
                <strong className="font-semibold text-[var(--text-primary)]">
                  Simulate your exact home & transit:
                </strong>{" "}
                Switch commute, stove fuel, agarbatti, or family below to update the 3D shield immediately.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <span>
                <strong className="font-semibold text-[var(--text-primary)]">
                  Lower daily lung dose:
                </strong>{" "}
                Cut inhaled PM2.5 by {impact.doseReductionPct}% (
                {impact.cigarettesSavedPerDay} cigarettes equivalent avoided daily).
              </span>
            </li>
          </ul>

          {/* Radial CPCB Gauge + Advisory Verdict + 3 Instant Metrics */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-4">
              <div className="relative h-[110px] w-[110px] shrink-0">
                <svg
                  width="110"
                  height="110"
                  viewBox="0 0 110 110"
                  role="img"
                  aria-label={`City CPCB National AQI score ${cpcb.naqi} out of 500, category ${cpcb.category}`}
                  className="-rotate-90"
                >
                  <circle
                    cx="55"
                    cy="55"
                    r={radius}
                    fill="none"
                    stroke="var(--border-subtle)"
                    strokeWidth="10"
                  />
                  <circle
                    cx="55"
                    cy="55"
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
                    className="font-mono text-2xl sm:text-3xl font-bold tabular-nums leading-none"
                    style={{ color: cpcb.colorHex }}
                  >
                    {cpcb.naqi}
                  </span>
                  <span className="mt-1 text-[11px] font-medium text-[var(--text-secondary)]">
                    City NAQI
                  </span>
                </div>
              </div>

              <div className="min-w-0 space-y-1">
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  Active Health Advisory
                </p>
                <p className="text-sm font-medium text-[var(--text-primary)] leading-snug">
                  {cpcb.grap?.stage
                    ? cpcb.grap.triggerSummary
                    : cpcb.healthAdvisory}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="rounded-xl bg-[var(--bg-canvas)] px-3 py-2.5">
                <p className="text-xs text-[var(--text-secondary)]">Best Walk Time</p>
                <p className="mt-0.5 text-sm font-bold text-[var(--accent-primary)] tabular-nums whitespace-nowrap">
                  <span className="font-mono">{safeWindow.startLabel}</span> to{" "}
                  <span className="font-mono">{safeWindow.endLabel}</span>
                </p>
              </div>
              <div className="rounded-xl bg-[var(--bg-canvas)] px-3 py-2.5">
                <p className="text-xs text-[var(--text-secondary)]">Lung Dose Cut</p>
                <p className="mt-0.5 text-sm font-bold text-[var(--text-primary)] tabular-nums whitespace-nowrap">
                  <span className="font-mono">-{impact.doseReductionPct}%</span>{" "}
                  (<span className="font-mono">{impact.cigarettesSavedPerDay}</span> cig)
                </p>
              </div>
              <div className="rounded-xl bg-[var(--bg-canvas)] px-3 py-2.5">
                <p className="text-xs text-[var(--text-secondary)]">Your Zone AQI</p>
                <p
                  className="mt-0.5 text-sm font-bold tabular-nums whitespace-nowrap"
                  style={{ color: zone.zoneColorHex }}
                >
                  <span className="font-mono">{zone.zoneNaqi}</span> (
                  <span className="text-[var(--text-primary)] font-semibold">
                    {zone.shortModeLabel}
                  </span>
                  )
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Interactive 3D Geodesic Protective Air Dome + Plain Key */}
        <div className="lg:col-span-7 min-w-0 space-y-2.5">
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

          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[var(--text-secondary)]">
            <p>
              <strong className="font-semibold text-[var(--text-primary)]">3D Key:</strong>{" "}
              Outer haze traps city smog at {LID_ALTITUDE_TEXT[inversion.riskLevel]}. The teal dome shelters your home and courtyard ({activeSummary}).
            </p>
            <span className="font-medium text-[var(--accent-primary)] whitespace-nowrap">
              Move pointer to tilt 3D view
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
