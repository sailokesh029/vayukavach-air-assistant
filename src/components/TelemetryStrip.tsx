"use client";

import { Activity, Clock, Gauge, ShieldCheck, Wind } from "lucide-react";
import type { PollutantKey } from "@/lib/cpcb";
import type { CityTelemetry } from "@/lib/telemetry";

interface TelemetryStripProps {
  telemetry: CityTelemetry;
}

const POLLUTANT_PLAIN_EXPLANATION: Record<PollutantKey, string> = {
  "PM2.5": "Fine smoke & vehicle exhaust that enters deep lungs",
  PM10: "Coarse road, soil & construction dust particles",
  NO2: "Traffic tailpipe & cooking gas irritation",
  O3: "Afternoon sunlight + traffic ozone smog",
  SO2: "Fuel & industrial sulfur emissions",
  CO: "Incomplete combustion & idle traffic exhaust",
};

export function TelemetryStrip({ telemetry }: TelemetryStripProps) {
  const { cpcb, inversion, safeWindow } = telemetry;

  const morningGuidance =
    inversion.riskLevel === "HIGH"
      ? "Skip 6–9 AM outdoor walks"
      : inversion.riskLevel === "MODERATE"
        ? "Prefer afternoon walks"
        : "Low particulate trap risk";

  return (
    <section
      aria-label="Step 1: Today's Air Snapshot"
      className="space-y-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-bold text-[var(--text-primary)]">
          1. Today&apos;s Air Snapshot
        </h2>
        <span className="text-xs text-[var(--text-secondary)]">
          Plain-language breakdown for {telemetry.resolvedName}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {/* 1. Air Quality Score */}
        <div className="vk-surface vk-card-lift rounded-xl p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Air Quality Score
            </span>
            <Gauge className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span
              className="font-mono text-2xl font-bold tabular-nums"
              style={{ color: cpcb.colorHex }}
            >
              {cpcb.naqi}
            </span>
            <span
              className="rounded-md px-2 py-0.5 text-xs font-semibold"
              style={{
                backgroundColor: cpcb.surfaceTintHex,
                color: cpcb.colorHex,
              }}
            >
              {cpcb.category}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
            {telemetry.source === "open-meteo-live"
              ? "Live Open-Meteo telemetry"
              : "Calibrated city baseline"}
          </p>
        </div>

        {/* 2. Main Pollutant */}
        <div className="vk-surface vk-card-lift rounded-xl p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              {cpcb.grap !== null ? "Main Driver & GRAP" : "Main Pollutant"}
            </span>
            <Activity className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="font-mono text-xl font-bold text-[var(--text-primary)] tabular-nums">
              {cpcb.dominantPollutant}
            </span>
            {cpcb.grap !== null && (
              <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-2 py-0.5 text-xs font-semibold text-[var(--text-primary)]">
                {cpcb.grap.label}
              </span>
            )}
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-secondary)] line-clamp-1">
            {POLLUTANT_PLAIN_EXPLANATION[cpcb.dominantPollutant]}
          </p>
        </div>

        {/* 3. Morning Walk Safety */}
        <div className="vk-surface vk-card-lift rounded-xl p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Morning Walk Safety
            </span>
            <Wind className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-mono text-xl font-bold text-[var(--text-primary)] tabular-nums">
              {inversion.riskLevel}
            </span>
            <span className="text-xs text-[var(--text-secondary)]">
              {morningGuidance}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-secondary)] tabular-nums">
            Wind <span className="font-mono">{inversion.windSpeedKmh}</span> km/h,{" "}
            <span className="font-mono">{inversion.relativeHumidityPct}</span>% RH
          </p>
        </div>

        {/* 4. Best Outdoor Window */}
        <div className="vk-surface vk-card-lift rounded-xl p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Best Outdoor Window
            </span>
            <Clock className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-xl font-bold text-[var(--accent-primary)] tabular-nums">
              {safeWindow.startLabel} to {safeWindow.endLabel}
            </span>
          </div>
          <p className="mt-1.5 inline-flex items-center gap-1 text-xs text-[var(--text-secondary)]">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
            <span className="tabular-nums">
              <span className="font-mono">{safeWindow.avgPm25}</span> µg/m³ ({safeWindow.reductionVsMorningPct}% cleaner)
            </span>
          </p>
        </div>
      </div>
    </section>
  );
}
