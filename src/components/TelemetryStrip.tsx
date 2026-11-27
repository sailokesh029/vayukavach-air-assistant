"use client";

import { Activity, Clock, Gauge, ShieldCheck, Wind } from "lucide-react";
import type { CityTelemetry } from "@/lib/telemetry";

interface TelemetryStripProps {
  telemetry: CityTelemetry;
}

export function TelemetryStrip({ telemetry }: TelemetryStripProps) {
  const { cpcb, inversion, safeWindow } = telemetry;

  return (
    <section
      aria-label="Live CPCB NAQI and Atmospheric Telemetry"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
    >
      {/* 1. CPCB NAQI & Category */}
      <div className="vk-surface vk-card-lift rounded-xl p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            CPCB National AQI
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
          Source:{" "}
          {telemetry.source === "open-meteo-live"
            ? "Open-Meteo Live"
            : "Calibrated Baseline"}
        </p>
      </div>

      {/* 2. Dominant Pollutant & Scope Badge (GRAP strictly for Delhi-NCR only) */}
      <div className="vk-surface vk-card-lift rounded-xl p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            {cpcb.grap !== null ? "Delhi-NCR GRAP & Driver" : "Advisory & Driver"}
          </span>
          <Activity className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="font-mono text-xl font-bold text-[var(--text-primary)] tabular-nums">
            {cpcb.dominantPollutant}
          </span>
          {cpcb.grap !== null ? (
            <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-2 py-0.5 text-xs font-semibold text-[var(--text-primary)]">
              {cpcb.grap.label}
            </span>
          ) : (
            <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-2 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
              CPCB Advisory Band
            </span>
          )}
        </div>
        <p className="mt-1.5 text-xs text-[var(--text-secondary)] line-clamp-1">
          {cpcb.grap !== null
            ? cpcb.grap.triggerSummary
            : `Standard CPCB ${cpcb.category} protocol`}
        </p>
      </div>

      {/* 3. Thermal Inversion / Dispersion Status */}
      <div className="vk-surface vk-card-lift rounded-xl p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            Thermal Inversion Risk
          </span>
          <Wind className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
        </div>
        <div className="mt-2 flex items-baseline gap-2.5">
          <span className="font-mono text-xl font-bold text-[var(--text-primary)] tabular-nums">
            {inversion.riskLevel}
          </span>
          <span className="text-xs text-[var(--text-secondary)] tabular-nums">
            <span className="font-mono">{inversion.morningTrapRatio}×</span> AM trap
          </span>
        </div>
        <p className="mt-1.5 text-xs text-[var(--text-secondary)] tabular-nums">
          Wind <span className="font-mono">{inversion.windSpeedKmh}</span> km/h |{" "}
          <span className="font-mono">{inversion.relativeHumidityPct}</span>% RH
        </p>
      </div>

      {/* 4. Cleanest 2-Hour Safe Window */}
      <div className="vk-surface vk-card-lift rounded-xl p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            Cleanest 2-Hour Window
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
    </section>
  );
}
