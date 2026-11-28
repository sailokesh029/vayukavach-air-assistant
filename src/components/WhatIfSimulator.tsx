"use client";

import { Cigarette, Flame, Leaf, SlidersHorizontal } from "lucide-react";
import type { CommuteMode } from "@/lib/schemas";
import {
  getImpactLevers,
  type ActiveLevers,
  type ImpactSummary,
  type LeverKey,
} from "@/lib/impactModel";
import { AnimatedNumber, SpotlightContainer } from "./MotionPrimitives";

interface WhatIfSimulatorProps {
  hasPurifier: boolean;
  commuteMode: CommuteMode;
  activeLevers: ActiveLevers;
  impact: ImpactSummary;
  onToggleLever: (key: LeverKey) => void;
}

export function WhatIfSimulator({
  hasPurifier,
  commuteMode,
  activeLevers,
  impact,
  onToggleLever,
}: WhatIfSimulatorProps) {
  const levers = getImpactLevers(hasPurifier, commuteMode);

  return (
    <div className="vk-surface rounded-2xl p-5 sm:p-6 flex flex-col justify-between h-full">
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              What-If Impact Simulator
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Instant 0ms household math (Berkeley Earth &amp; 4-zone dose)
            </p>
          </div>
          <SlidersHorizontal
            className="h-4 w-4 text-[var(--accent-primary)] shrink-0"
            aria-hidden="true"
          />
        </div>

        {/* Hairline-Divided KPI Summary Row (No Nested Inner Cards) */}
        <div className="grid grid-cols-3 border-y border-[var(--border-subtle)] py-3 divide-x divide-[var(--border-subtle)]">
          <div className="pr-3">
            <div className="flex items-center gap-1 text-xs text-[var(--text-secondary)]">
              <Flame className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>Daily Dose</span>
            </div>
            <p className="mt-1 font-mono text-lg font-bold text-[var(--text-primary)] tabular-nums">
              <AnimatedNumber value={impact.protectedDailyInhaledUg} /> µg
            </p>
            <p className="text-[11px] text-[var(--accent-primary)] tabular-nums">
              <span className="font-mono">
                -<AnimatedNumber value={impact.dailyDoseSavedUg} />
              </span>{" "}
              µg saved
            </p>
          </div>

          <div className="px-3">
            <div className="flex items-center gap-1 text-xs text-[var(--text-secondary)]">
              <Cigarette className="h-3.5 w-3.5 text-[var(--danger-ink)]" aria-hidden="true" />
              <span>Cig Eq Cut</span>
            </div>
            <p className="mt-1 font-mono text-lg font-bold text-[var(--text-primary)] tabular-nums">
              <AnimatedNumber value={impact.cigarettesSavedPerDay} decimals={1} />/day
            </p>
            <p className="text-[11px] text-[var(--text-secondary)] tabular-nums">
              from{" "}
              <span className="font-mono">
                <AnimatedNumber value={impact.baselineCigarettesPerDay} decimals={1} />
              </span>
            </p>
          </div>

          <div className="pl-3">
            <div className="flex items-center gap-1 text-xs text-[var(--text-secondary)]">
              <Leaf className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>CO2e Saved</span>
            </div>
            <p className="mt-1 font-mono text-lg font-bold text-[var(--accent-primary)] tabular-nums">
              <AnimatedNumber value={impact.weeklyCo2eSavedKg} decimals={1} /> kg
            </p>
            <p className="text-[11px] text-[var(--text-secondary)]">per week</p>
          </div>
        </div>

        {/* Dose Reduction Meter */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-medium text-[var(--text-secondary)]">
              Daily Lung Dose Cut
            </span>
            <span className="font-semibold text-[var(--accent-primary)] tabular-nums">
              <span className="font-mono">
                <AnimatedNumber value={impact.doseReductionPct} />%
              </span>{" "}
              reduction ({impact.baselineDailyInhaledUg} to{" "}
              {impact.protectedDailyInhaledUg} µg)
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Inhaled PM2.5 dose reduction percentage"
            aria-valuenow={impact.doseReductionPct}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2 w-full rounded-full bg-[var(--bg-muted)] overflow-hidden"
          >
            <div
              className="h-full rounded-full bg-[var(--accent-primary)] transition-transform duration-300 origin-left"
              style={{
                transform: `scaleX(${Math.min(1, Math.max(0.02, impact.doseReductionPct / 100))})`,
              }}
            />
          </div>
        </div>

        {/* Sleek Hairline List of 4 Interactive Habits */}
        <SpotlightContainer className="divide-y divide-[var(--border-subtle)] rounded-xl bg-[var(--bg-canvas)]/70 overflow-hidden">
          {levers.map((lever) => {
            const checked = activeLevers[lever.key];
            return (
              <label
                key={lever.key}
                className={`vk-btn flex items-start gap-3 px-3.5 py-3 cursor-pointer transition-colors ${
                  checked
                    ? "bg-[var(--accent-surface)]/25"
                    : "hover:bg-[var(--bg-muted)]/40"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleLever(lever.key)}
                  className="vk-focusable mt-0.5 h-4 w-4 shrink-0 rounded accent-[var(--accent-primary)]"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    {lever.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)] leading-relaxed">
                    {lever.description}
                  </p>
                </div>
              </label>
            );
          })}
        </SpotlightContainer>
      </div>
    </div>
  );
}
