"use client";

import type { CSSProperties } from "react";
import { Activity, Gauge, ShieldCheck, TrendingDown, Wind } from "lucide-react";
import type { PollutantKey } from "@/lib/cpcb";
import type { CityTelemetry } from "@/lib/telemetry";
import {
  AnimatedNumber,
  SpotlightContainer,
  StaggerRevealGroup,
} from "./MotionPrimitives";

interface TelemetryStripProps {
  telemetry: CityTelemetry;
}

const POLLUTANT_PLAIN_EXPLANATION: Record<PollutantKey, string> = {
  "PM2.5": "Fine smoke & vehicle exhaust",
  PM10: "Coarse road & construction dust",
  NO2: "Traffic tailpipe & stove gas",
  O3: "Sunlight + traffic ozone smog",
  SO2: "Fuel & industrial sulfur gas",
  CO: "Idle traffic & stove exhaust",
};

const CPCB_PM25_DAILY_LIMIT = 60;

const TRAP_GUIDANCE_BY_RISK: Record<CityTelemetry["inversion"]["riskLevel"], string> = {
  HIGH: "Avoid 6 to 9 AM walks",
  MODERATE: "Prefer afternoon walks",
  LOW: "Low particulate trap risk",
};

export function TelemetryStrip({ telemetry }: TelemetryStripProps) {
  const { cpcb, inversion, safeWindow, current } = telemetry;

  const pm25Ratio = Math.round((current.pm25 / CPCB_PM25_DAILY_LIMIT) * 10) / 10;
  const exceedsPm25Limit = current.pm25 > CPCB_PM25_DAILY_LIMIT;
  const trapGuidance = TRAP_GUIDANCE_BY_RISK[inversion.riskLevel];

  return (
    <section
      aria-label="Step 1: Today's Air Snapshot"
      className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-8 space-y-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
          Today&apos;s Air Snapshot
        </h2>
        <span className="text-xs text-[var(--text-secondary)]">
          Live breakdown for {telemetry.resolvedName} (
          {telemetry.source === "open-meteo-live"
            ? "Open-Meteo Live"
            : "Calibrated Baseline"}
          )
        </span>
      </div>

      {/* Unified Precision Instrument Ledger (1 clean divided bar instead of 4 separate boxes) */}
      <SpotlightContainer className="vk-surface rounded-2xl overflow-hidden">
        <StaggerRevealGroup className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-subtle)]">
          {/* 1. PM2.5 vs 60 µg/m³ Limit */}
          <div className="vk-stagger-item p-5 sm:p-6" style={{ "--stagger-idx": 0 } as CSSProperties}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                PM2.5 vs 60 µg/m³ Limit
              </span>
              <Gauge className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
            </div>
            <div className="mt-2.5 flex flex-wrap items-baseline gap-2">
              <span
                className="font-mono text-3xl font-bold tabular-nums"
                style={{ color: cpcb.textColorHex }}
              >
                <AnimatedNumber value={current.pm25} />
              </span>
              <span className="text-xs text-[var(--text-secondary)]">µg/m³</span>
              <span
                className="rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums"
                style={{
                  backgroundColor: exceedsPm25Limit
                    ? cpcb.surfaceTintHex
                    : "var(--accent-surface)",
                  color: exceedsPm25Limit
                    ? cpcb.textColorHex
                    : "var(--accent-ink)",
                }}
              >
                {exceedsPm25Limit
                  ? `${pm25Ratio}x limit`
                  : "Within safe limit"}
              </span>
            </div>
            <p className="mt-2 text-xs text-[var(--text-secondary)]">
              CPCB 24h safe benchmark: 60 µg/m³
            </p>
          </div>

          {/* 2. Main Pollutant */}
          <div className="vk-stagger-item p-5 sm:p-6" style={{ "--stagger-idx": 1 } as CSSProperties}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                {cpcb.grap !== null ? "Main Driver & GRAP" : "Main Pollutant"}
              </span>
              <Activity className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <span className="font-mono text-2xl font-bold text-[var(--text-primary)] tabular-nums">
                {cpcb.dominantPollutant}
              </span>
              {cpcb.grap !== null && (
                <span className="rounded-full bg-[var(--bg-muted)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-primary)]">
                  {cpcb.grap.label}
                </span>
              )}
            </div>
            <p className="mt-2 text-xs text-[var(--text-secondary)]">
              {POLLUTANT_PLAIN_EXPLANATION[cpcb.dominantPollutant]}
            </p>
          </div>

          {/* 3. Inversion Trap Risk */}
          <div className="vk-stagger-item p-5 sm:p-6" style={{ "--stagger-idx": 2 } as CSSProperties}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Inversion Trap Risk
              </span>
              <Wind className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
            </div>
            <div className="mt-2.5 flex items-baseline gap-2.5">
              <span className="font-mono text-2xl font-bold text-[var(--text-primary)] tabular-nums">
                {inversion.riskLevel}
              </span>
              <span className="text-xs text-[var(--text-secondary)]">
                {trapGuidance}
              </span>
            </div>
            <p className="mt-2 text-xs text-[var(--text-secondary)] tabular-nums">
              Wind <span className="font-mono">{inversion.windSpeedKmh}</span> km/h,{" "}
              <span className="font-mono">{inversion.relativeHumidityPct}</span>% RH
            </p>
          </div>

          {/* 4. Cleanest Window Gain */}
          <div className="vk-stagger-item p-5 sm:p-6" style={{ "--stagger-idx": 3 } as CSSProperties}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Cleanest Window Gain
              </span>
              <TrendingDown className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="font-mono text-3xl font-bold text-[var(--accent-ink)] tabular-nums">
                -<AnimatedNumber value={safeWindow.reductionVsMorningPct} />%
              </span>
              <span className="text-xs text-[var(--text-secondary)]">
                vs AM peak
              </span>
            </div>
            <p className="mt-2 inline-flex items-center gap-1 text-xs text-[var(--text-secondary)] tabular-nums">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>
                <span className="font-mono">{safeWindow.avgPm25}</span> vs{" "}
                <span className="font-mono">{safeWindow.peakMorningPm25}</span> µg/m³
              </span>
            </p>
          </div>
        </StaggerRevealGroup>
      </SpotlightContainer>
    </section>
  );
}
