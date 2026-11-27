"use client";

import type { CSSProperties } from "react";
import { Wind, Droplets, Thermometer, ShieldAlert, ShieldCheck, Sparkles } from "lucide-react";
import type { CityTelemetry } from "@/lib/telemetry";
import type { ImpactSummary } from "@/lib/impactModel";
import { TiltStage3D } from "./MotionLayer";

interface AtmosphericHero3DProps {
  telemetry: CityTelemetry;
  impact: ImpactSummary;
  hasPurifier: boolean;
  isAiRefining?: boolean;
}

const AEROSOL_SPECKS = [
  { left: "8%", top: "22%", size: 5, delay: "0s" },
  { left: "19%", top: "58%", size: 6, delay: "0.8s" },
  { left: "29%", top: "36%", size: 4, delay: "1.6s" },
  { left: "41%", top: "68%", size: 7, delay: "0.4s" },
  { left: "53%", top: "28%", size: 5, delay: "2.1s" },
  { left: "64%", top: "62%", size: 6, delay: "1.1s" },
  { left: "75%", top: "38%", size: 4, delay: "2.6s" },
  { left: "86%", top: "66%", size: 6, delay: "0.6s" },
  { left: "14%", top: "76%", size: 5, delay: "1.9s" },
  { left: "48%", top: "48%", size: 5, delay: "2.9s" },
  { left: "71%", top: "74%", size: 7, delay: "1.3s" },
  { left: "91%", top: "26%", size: 4, delay: "2.3s" },
];

export function AtmosphericHero3D({
  telemetry,
  impact,
  hasPurifier,
  isAiRefining = false,
}: AtmosphericHero3DProps) {
  const { cpcb, inversion, safeWindow, current } = telemetry;

  // Higher inversion risk lowers the trapped haze curtain closer to street breathing height
  const lidOffsetPx =
    inversion.riskLevel === "HIGH"
      ? 14
      : inversion.riskLevel === "MODERATE"
        ? 6
        : 0;

  const visibleSpeckCount =
    cpcb.naqi >= 301 ? 12 : cpcb.naqi >= 201 ? 9 : cpcb.naqi >= 101 ? 6 : 3;

  // Radial CPCB gauge geometry (116x116 viewBox, radius 46)
  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const progressRatio = Math.min(1, Math.max(0.04, cpcb.naqi / 500));
  const strokeDashoffset = circumference * (1 - progressRatio);

  return (
    <section
      aria-label="VayuKavach Atmospheric Hero and Live 3D Smog Visualizer"
      className="relative overflow-visible py-1 vk-enter"
    >
      <TiltStage3D maxDeg={5} className="w-full">
        <div className="relative overflow-visible px-5 py-5 sm:px-7 sm:py-7">
          {/* Separate backdrop layer keeps rounded corners & border without clipping preserve-3d planes */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-sm"
          />

          <div className="relative z-10 grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-center overflow-visible">
            {/* Left Side: Clear Human Value Prop + Animated CPCB Gauge */}
            <div className="lg:col-span-6 flex flex-col gap-4 min-w-0">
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
                <p className="text-sm text-[var(--text-secondary)] max-w-xl leading-relaxed">
                  See when morning air traps toxic haze, find today&apos;s safest outdoor window, and cut what your family inhales without expensive gear.
                </p>
              </div>

              {/* Animated SVG Radial Gauge + Immediate Action Summary */}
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
                    <p className="text-xs text-[var(--text-secondary)]">Home Mode</p>
                    <p className="mt-0.5 text-sm font-semibold text-[var(--text-primary)] whitespace-nowrap">
                      {hasPurifier ? "Purifier + Seal" : "Zero-Equipment"}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Side: Animated 3D Sky-to-Street Atmospheric Cross-Section */}
            <div
              className="lg:col-span-6 relative min-h-[290px] overflow-visible flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] p-4"
              style={{
                background:
                  "linear-gradient(180deg, var(--sky-top) 0%, var(--sky-horizon) 100%)",
              }}
            >
              {/* Layer 1 (Back): Upper Mixing Air (100m+) */}
              <div className="vk-3d-plane-back relative flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 px-3.5 py-2.5">
                <div>
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    Upper Air Dispersion (100m+)
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Cleanest window:{" "}
                    <span className="font-semibold text-[var(--accent-primary)] tabular-nums">
                      <span className="font-mono">{safeWindow.startLabel}</span> to{" "}
                      <span className="font-mono">{safeWindow.endLabel}</span>
                    </span>{" "}
                    (<span className="font-mono tabular-nums">{safeWindow.avgPm25}</span> µg/m³)
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-primary)]">
                  <span className="inline-flex items-center gap-1">
                    <Wind className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                    <span className="font-mono tabular-nums">{inversion.windSpeedKmh}</span> km/h
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Droplets className="h-3.5 w-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
                    <span className="font-mono tabular-nums">{inversion.relativeHumidityPct}</span>%
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Thermometer className="h-3.5 w-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
                    <span className="font-mono tabular-nums">{inversion.temperatureC}</span>°C
                  </span>
                </div>
              </div>

              {/* Layer 2 (Mid): Animated Drifting Inversion Lid */}
              <div
                className="vk-3d-plane-mid relative overflow-hidden rounded-xl border px-3.5 py-2.5"
                style={
                  {
                    "--lid-offset": `${lidOffsetPx}px`,
                    borderColor: cpcb.colorHex,
                    backgroundColor: cpcb.surfaceTintHex,
                  } as CSSProperties
                }
              >
                <div
                  aria-hidden="true"
                  className="vk-haze-drift pointer-events-none absolute inset-y-0 -left-4 -right-4 opacity-25"
                  style={{
                    background: `linear-gradient(90deg, transparent 0%, ${cpcb.colorHex} 50%, transparent 100%)`,
                  }}
                />
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <span
                    className="text-xs font-semibold"
                    style={{ color: cpcb.colorHex }}
                  >
                    {inversion.riskLevel === "HIGH"
                      ? "Trapped Smog Lid (Morning Inversion Active)"
                      : inversion.riskLevel === "MODERATE"
                        ? "Moderate Air Stagnation Layer"
                        : "Open Sky Dispersion (Low Trap Risk)"}
                  </span>
                  <span
                    className="text-xs font-bold tabular-nums"
                    style={{ color: cpcb.colorHex }}
                  >
                    <span className="font-mono">{inversion.morningTrapRatio}×</span> AM density
                  </span>
                </div>
              </div>

              {/* Layer 3 (Front): 1.5m Breathing Zone & Drifting Particulate Field */}
              <div className="vk-3d-plane-front relative rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3.5 shadow-sm">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl"
                >
                  {AEROSOL_SPECKS.slice(0, visibleSpeckCount).map((speck, idx) => (
                    <span
                      key={idx}
                      className="vk-aerosol-float absolute rounded-full"
                      style={{
                        left: speck.left,
                        top: speck.top,
                        width: `${speck.size}px`,
                        height: `${speck.size}px`,
                        backgroundColor: cpcb.colorHex,
                        opacity: 0.24,
                        animationDelay: speck.delay,
                      }}
                    />
                  ))}
                </div>

                <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      Street Breathing Zone (1.5m Height)
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)]">
                      <span className="whitespace-nowrap">
                        PM2.5{" "}
                        <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                          {current.pm25}
                        </span>
                      </span>
                      <span className="whitespace-nowrap">
                        PM10{" "}
                        <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                          {current.pm10}
                        </span>
                      </span>
                      <span className="whitespace-nowrap">
                        NO2{" "}
                        <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                          {current.no2}
                        </span>{" "}
                        µg/m³
                      </span>
                    </div>
                  </div>

                  <div className="shrink-0 border-t sm:border-t-0 sm:border-l border-[var(--border-subtle)] pt-2 sm:pt-0 sm:pl-4 sm:text-right">
                    <p className="text-xs text-[var(--text-secondary)] whitespace-nowrap">
                      Protected Daily Dose
                    </p>
                    <p className="text-lg font-bold text-[var(--accent-primary)] tabular-nums whitespace-nowrap">
                      <span className="font-mono">{impact.protectedDailyInhaledUg}</span> µg/day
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
