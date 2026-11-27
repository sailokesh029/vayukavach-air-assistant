"use client";

import type { CSSProperties } from "react";
import { Wind, Droplets, Thermometer, ShieldAlert, ShieldCheck } from "lucide-react";
import type { CityTelemetry } from "@/lib/telemetry";
import type { ImpactSummary } from "@/lib/impactModel";
import { TiltStage3D } from "./MotionLayer";

interface AtmosphericHero3DProps {
  telemetry: CityTelemetry;
  impact: ImpactSummary;
  hasPurifier: boolean;
}

const AEROSOL_SPECKS = [
  { left: "10%", top: "24%", size: 4, delay: "0s" },
  { left: "22%", top: "62%", size: 5, delay: "0.2s" },
  { left: "34%", top: "38%", size: 3, delay: "0.4s" },
  { left: "46%", top: "70%", size: 6, delay: "0.1s" },
  { left: "58%", top: "30%", size: 4, delay: "0.5s" },
  { left: "68%", top: "58%", size: 5, delay: "0.3s" },
  { left: "78%", top: "40%", size: 3, delay: "0.6s" },
  { left: "88%", top: "66%", size: 5, delay: "0.2s" },
  { left: "16%", top: "78%", size: 4, delay: "0.4s" },
  { left: "52%", top: "50%", size: 4, delay: "0.7s" },
  { left: "74%", top: "74%", size: 6, delay: "0.15s" },
  { left: "91%", top: "28%", size: 4, delay: "0.35s" },
];

export function AtmosphericHero3D({
  telemetry,
  impact,
  hasPurifier,
}: AtmosphericHero3DProps) {
  const { cpcb, inversion, safeWindow, current } = telemetry;

  // Higher inversion risk nudges the boundary lid closer to the 1.5m breathing zone without overlapping Layer 3
  const lidOffsetPx =
    inversion.riskLevel === "HIGH"
      ? 12
      : inversion.riskLevel === "MODERATE"
        ? 5
        : 0;

  const visibleSpeckCount =
    cpcb.naqi >= 301 ? 12 : cpcb.naqi >= 201 ? 9 : cpcb.naqi >= 101 ? 6 : 3;

  return (
    <section
      aria-label="3D Thermal Inversion and Breathing Zone Visualizer"
      className="relative overflow-visible py-1"
    >
      <TiltStage3D maxDeg={6} className="w-full">
        <div className="relative overflow-visible px-5 py-5 sm:px-7 sm:py-6">
          {/* Separate backdrop layer keeps rounded corners & hairline border without clipping preserve-3d children */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-sm"
          />

          <div className="relative z-10 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center overflow-visible">
            {/* Left Instrument Readout */}
            <div className="lg:col-span-5 flex flex-col gap-3 min-w-0">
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
                  CPCB {cpcb.category}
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
              </div>

              <div className="flex items-baseline gap-4">
                <span
                  className="font-mono text-5xl sm:text-6xl font-bold tracking-tight tabular-nums leading-none"
                  style={{ color: cpcb.colorHex }}
                >
                  {cpcb.naqi}
                </span>
                <div className="min-w-0">
                  <p className="text-lg font-semibold text-[var(--text-primary)] truncate">
                    {telemetry.resolvedName}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {telemetry.stateOrRegion}, Dominant: {cpcb.dominantPollutant}
                  </p>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-[var(--text-secondary)] max-w-prose">
                {cpcb.grap?.stage
                  ? cpcb.grap.triggerSummary
                  : cpcb.healthAdvisory}
              </p>

              <div className="grid grid-cols-3 gap-2 pt-1">
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2">
                  <p className="text-xs text-[var(--text-secondary)]">Dose Cut</p>
                  <p className="font-mono text-base font-bold text-[var(--accent-primary)] tabular-nums">
                    -{impact.doseReductionPct}%
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2">
                  <p className="text-xs text-[var(--text-secondary)]">Cig Eq Cut</p>
                  <p className="font-mono text-base font-bold text-[var(--text-primary)] tabular-nums">
                    -{impact.cigarettesSavedPerDay}/day
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2">
                  <p className="text-xs text-[var(--text-secondary)]">Mode</p>
                  <p className="text-xs font-semibold text-[var(--text-primary)] pt-0.5">
                    {hasPurifier ? "Purifier + Seal" : "Zero-Equipment"}
                  </p>
                </div>
              </div>
            </div>

            {/* Right 3-Layer CSS 3D Inversion & Breathing Zone Stack */}
            <div className="lg:col-span-7 relative min-h-[280px] overflow-visible flex flex-col justify-between gap-3 py-2">
              {/* Layer 1 (Back): Upper Atmosphere & Dispersion Ceiling */}
              <div
                className="vk-3d-plane-back relative rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3"
                style={{ opacity: 0.96 }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-secondary)]">
                    Layer 1: Upper Dispersion Ceiling
                  </span>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-primary)]">
                    <span className="inline-flex items-center gap-1">
                      <Wind className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                      <span className="font-mono tabular-nums">{inversion.windSpeedKmh}</span> km/h
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Droplets className="h-3.5 w-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
                      <span className="font-mono tabular-nums">{inversion.relativeHumidityPct}</span>% RH
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Thermometer className="h-3.5 w-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
                      <span className="font-mono tabular-nums">{inversion.temperatureC}</span>°C
                    </span>
                  </div>
                </div>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Cleanest 2-hour window opens{" "}
                  <span className="font-semibold text-[var(--accent-primary)] tabular-nums">
                    {safeWindow.startLabel} to {safeWindow.endLabel}
                  </span>{" "}
                  (<span className="font-mono tabular-nums">{safeWindow.avgPm25}</span> µg/m³ avg)
                </p>
              </div>

              {/* Layer 2 (Mid): Dynamic Thermal Inversion Lid */}
              <div
                className="vk-3d-plane-mid relative rounded-xl border px-4 py-2.5"
                style={
                  {
                    "--lid-offset": `${lidOffsetPx}px`,
                    borderColor: cpcb.colorHex,
                    backgroundColor: cpcb.surfaceTintHex,
                  } as CSSProperties
                }
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-xs font-semibold"
                    style={{ color: cpcb.colorHex }}
                  >
                    Layer 2: Thermal Inversion Lid ({inversion.riskLevel} Trap)
                  </span>
                  <span
                    className="text-xs font-bold tabular-nums"
                    style={{ color: cpcb.colorHex }}
                  >
                    <span className="font-mono">{inversion.morningTrapRatio}×</span> morning density
                  </span>
                </div>
              </div>

              {/* Layer 3 (Front): 1.5m Breathing Zone & Particulate Density */}
              <div
                className="vk-3d-plane-front relative rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3.5 shadow-sm"
              >
                {/* Suspended particulate visualization dots (<=12 particles, scaled by NAQI) */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl"
                >
                  {AEROSOL_SPECKS.slice(0, visibleSpeckCount).map((speck, idx) => (
                    <span
                      key={idx}
                      className="absolute rounded-full"
                      style={{
                        left: speck.left,
                        top: speck.top,
                        width: `${speck.size}px`,
                        height: `${speck.size}px`,
                        backgroundColor: cpcb.colorHex,
                        opacity: 0.22,
                      }}
                    />
                  ))}
                </div>

                <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      Layer 3: 1.5m Breathing Zone (Live Ambient)
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      PM2.5{" "}
                      <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                        {current.pm25}
                      </span>{" "}
                      µg/m³ | PM10{" "}
                      <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                        {current.pm10}
                      </span>{" "}
                      µg/m³ | NO2{" "}
                      <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                        {current.no2}
                      </span>{" "}
                      µg/m³
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-xs text-[var(--text-secondary)]">
                      Protected Daily Dose
                    </p>
                    <p className="font-mono text-lg font-bold text-[var(--accent-primary)] tabular-nums">
                      {impact.protectedDailyInhaledUg} µg/day
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </TiltStage3D>
    </section>
  );
}
