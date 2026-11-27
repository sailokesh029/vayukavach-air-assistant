"use client";

import { Cigarette, Flame, Leaf, SlidersHorizontal } from "lucide-react";
import type { CommuteMode } from "@/lib/schemas";
import {
  getImpactLevers,
  type ActiveLevers,
  type ImpactSummary,
  type LeverKey,
} from "@/lib/impactModel";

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
    <div className="vk-surface rounded-2xl p-4 sm:p-5 flex flex-col justify-between h-full">
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              What-If Impact Simulator
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Instant 0ms household math (Berkeley Earth & 4-zone dose)
            </p>
          </div>
          <SlidersHorizontal
            className="h-4 w-4 text-[var(--accent-primary)]"
            aria-hidden="true"
          />
        </div>

        {/* Live KPI Strip */}
        <div className="grid grid-cols-3 gap-2 mb-4">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5">
            <div className="flex items-center gap-1 text-xs text-[var(--text-secondary)]">
              <Flame className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>Daily Dose</span>
            </div>
            <p className="mt-1 font-mono text-base font-bold text-[var(--text-primary)] tabular-nums">
              {impact.protectedDailyInhaledUg} µg
            </p>
            <p className="text-[11px] text-[var(--accent-primary)] tabular-nums">
              <span className="font-mono">-{impact.dailyDoseSavedUg}</span> µg saved
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5">
            <div className="flex items-center gap-1 text-xs text-[var(--text-secondary)]">
              <Cigarette className="h-3.5 w-3.5 text-[var(--danger-ink)]" aria-hidden="true" />
              <span>Cig Eq Cut</span>
            </div>
            <p className="mt-1 font-mono text-base font-bold text-[var(--text-primary)] tabular-nums">
              {impact.cigarettesSavedPerDay}/day
            </p>
            <p className="text-[11px] text-[var(--text-secondary)] tabular-nums">
              from <span className="font-mono">{impact.baselineCigarettesPerDay}</span>
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5">
            <div className="flex items-center gap-1 text-xs text-[var(--text-secondary)]">
              <Leaf className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>CO2e Saved</span>
            </div>
            <p className="mt-1 font-mono text-base font-bold text-[var(--accent-primary)] tabular-nums">
              {impact.weeklyCo2eSavedKg} kg
            </p>
            <p className="text-[11px] text-[var(--text-secondary)]">per week</p>
          </div>
        </div>

        {/* Visual Dose Reduction Bar */}
        <div className="mb-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-medium text-[var(--text-secondary)]">
              Daily Lung Dose Cut
            </span>
            <span className="font-semibold text-[var(--accent-primary)] tabular-nums">
              <span className="font-mono">{impact.doseReductionPct}%</span> reduction ({impact.baselineDailyInhaledUg} to {impact.protectedDailyInhaledUg} µg)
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

        {/* 4 Toggleable Intervention Levers */}
        <div className="space-y-2">
          {levers.map((lever) => {
            const checked = activeLevers[lever.key];
            return (
              <label
                key={lever.key}
                className={`vk-btn flex items-start gap-3 rounded-xl border p-3 cursor-pointer ${
                  checked
                    ? "border-[var(--accent-primary)] bg-[var(--accent-surface)]/30"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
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
        </div>
      </div>
    </div>
  );
}
