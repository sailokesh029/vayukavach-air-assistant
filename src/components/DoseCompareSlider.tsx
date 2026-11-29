"use client";

import { useId, useState } from "react";
import type { MicroenvironmentBreakdown } from "@/lib/impactModel";
import { DoseBreakdownBar, type ZoneViewModel } from "./DoseBreakdownBar";

/**
 * Aligned Baseline vs. Protected daily lung dose comparison bars with an
 * interactive Routine Follow-Through slider (0% to 100%) and 4-zone focus
 * highlighting across both bars.
 */
export function DoseCompareSlider({
  baselineUg,
  protectedUg,
  baselineCigs,
  protectedCigs,
  reductionPct,
  city,
  microenvironments,
}: {
  baselineUg: number;
  protectedUg: number;
  baselineCigs: number;
  protectedCigs: number;
  reductionPct: number;
  city: string;
  microenvironments: MicroenvironmentBreakdown[];
}) {
  const sliderId = useId();
  const [followThroughPct, setFollowThroughPct] = useState(100);
  const [hoveredZone, setHoveredZone] = useState<string | null>(null);
  const [lockedZone, setLockedZone] = useState<string | null>(null);

  const activeZone = hoveredZone ?? lockedZone;
  const safeBaseline = Math.max(1, baselineUg);
  const adherence = followThroughPct / 100;

  const activeProtectedUg =
    followThroughPct === 100
      ? protectedUg
      : followThroughPct === 0
        ? baselineUg
        : Math.round(baselineUg - Math.max(0, baselineUg - protectedUg) * adherence);

  const activeProtectedCigs =
    followThroughPct === 100
      ? protectedCigs
      : followThroughPct === 0
        ? baselineCigs
        : Number(
            (baselineCigs - Math.max(0, baselineCigs - protectedCigs) * adherence).toFixed(1)
          );

  const activeAvoidedUg = Math.max(0, baselineUg - activeProtectedUg);
  const activeReductionPct =
    followThroughPct === 100
      ? reductionPct
      : Math.round((activeAvoidedUg / safeBaseline) * 100);
  const avoidedWidthPct = Math.max(0, 100 - (activeProtectedUg / safeBaseline) * 100);

  const activeZones: ZoneViewModel[] = microenvironments.map((m, idx) => {
    const deltaUg = Math.max(0, m.baselineUg - m.protectedUg);
    const currentUg =
      followThroughPct === 100
        ? m.protectedUg
        : followThroughPct === 0
          ? m.baselineUg
          : Math.round(m.baselineUg - deltaUg * adherence);
    const savedUg = Math.max(0, m.baselineUg - currentUg);
    const zoneCutPct =
      m.baselineUg > 0 ? Math.round((savedUg / m.baselineUg) * 100) : 0;
    return { ...m, idx, currentUg, savedUg, zoneCutPct };
  });

  const routineBarTitle =
    followThroughPct === 100
      ? "Protected Routine"
      : followThroughPct === 0
        ? "No Precautions Active (0%)"
        : `At ${followThroughPct}% Follow-Through`;

  return (
    <div className="vk-surface rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Daily Lung Dose Comparison ({city})
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Both bars share the same scale. Drag follow-through to see how partial habits raise or cut inhaled PM2.5.
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold tabular-nums ${
            activeReductionPct > 0
              ? "bg-[var(--accent-surface)] text-[var(--accent-ink)]"
              : "bg-[var(--bg-muted)] text-[var(--text-secondary)]"
          }`}
        >
          <span className="font-mono">-{activeReductionPct}%</span> daily lung dose (
          <span className="font-mono">{activeAvoidedUg}</span> µg avoided)
        </span>
      </div>

      <div className="space-y-3">
        <DoseBreakdownBar
          title="Unprotected Baseline"
          ug={baselineUg}
          cigs={baselineCigs}
          ariaLabel={`Unprotected baseline daily lung dose ${baselineUg} micrograms`}
          safeBaseline={safeBaseline}
          activeZones={activeZones}
          activeZone={activeZone}
          variant="baseline"
        />

        <DoseBreakdownBar
          title={routineBarTitle}
          ug={activeProtectedUg}
          cigs={activeProtectedCigs}
          ariaLabel={`${routineBarTitle} daily lung dose ${activeProtectedUg} micrograms, avoiding ${activeAvoidedUg} micrograms`}
          safeBaseline={safeBaseline}
          activeZones={activeZones}
          activeZone={activeZone}
          variant={followThroughPct === 0 ? "zero" : "protected"}
          avoidedWidthPct={avoidedWidthPct}
          avoidedUg={activeAvoidedUg}
        />
      </div>

      {/* Interactive Routine Follow-Through Slider */}
      <div className="flex flex-wrap items-center gap-3 border-t border-[var(--border-subtle)] pt-3">
        <label
          htmlFor={sliderId}
          className="text-xs font-medium text-[var(--text-primary)] whitespace-nowrap"
        >
          Routine follow-through
        </label>

        <div
          className="flex items-center gap-1.5 shrink-0"
          role="group"
          aria-label="Follow-through presets"
        >
          {[0, 50, 100].map((preset) => {
            const selected = followThroughPct === preset;
            return (
              <button
                key={preset}
                type="button"
                aria-pressed={selected}
                onClick={() => setFollowThroughPct(preset)}
                className={`vk-focusable rounded-md px-2 py-1 text-xs font-semibold tabular-nums whitespace-nowrap transition-colors ${
                  selected
                    ? "bg-[var(--accent-primary)] text-[var(--text-on-accent)]"
                    : "bg-[var(--bg-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {preset}%
              </button>
            );
          })}
        </div>

        <input
          id={sliderId}
          type="range"
          min={0}
          max={100}
          step={5}
          value={followThroughPct}
          aria-valuetext={`${followThroughPct}% routine follow-through`}
          onChange={(e) => setFollowThroughPct(Number(e.target.value))}
          className="vk-focusable flex-1 min-w-[140px] cursor-pointer accent-[var(--accent-primary)]"
        />

        <span className="font-mono text-xs font-bold text-[var(--accent-primary)] tabular-nums w-10 text-right shrink-0">
          {followThroughPct}%
        </span>
      </div>

      {/* 4-Zone Breakdown Ledger */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 pt-3 border-t border-[var(--border-subtle)]">
        {activeZones.map((z) => {
          const isSelected = lockedZone === z.name;
          const isHighlighted = activeZone === z.name;
          return (
            <button
              key={z.name}
              type="button"
              aria-pressed={isSelected}
              data-highlighted={isHighlighted}
              title={
                z.baselineUg === 0
                  ? `${z.name}: inactive (WFH)`
                  : z.savedUg > 0
                    ? `${z.name}: -${z.savedUg} µg avoided`
                    : `${z.name}: ${z.currentUg} µg`
              }
              className="vk-focusable text-left rounded-lg px-2.5 py-2 transition-colors hover:bg-[var(--bg-muted)]/45 data-[highlighted=true]:bg-[var(--bg-muted)]/75"
              onMouseEnter={() => setHoveredZone(z.name)}
              onMouseLeave={() => setHoveredZone(null)}
              onFocus={() => setHoveredZone(z.name)}
              onBlur={() => setHoveredZone(null)}
              onClick={() =>
                setLockedZone((prev) => (prev === z.name ? null : z.name))
              }
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="h-2 w-2 rounded-full bg-[var(--accent-primary)] shrink-0"
                    style={{ opacity: 1 - z.idx * 0.14 }}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-medium text-[var(--text-secondary)] truncate">
                    {z.name}
                  </span>
                </span>
                {z.zoneCutPct > 0 && (
                  <span className="font-mono text-[11px] font-semibold text-[var(--accent-primary)] tabular-nums shrink-0">
                    -{z.zoneCutPct}%
                  </span>
                )}
              </div>

              <p className="mt-1 tabular-nums text-xs text-[var(--text-primary)] font-semibold">
                {z.baselineUg === 0 ? (
                  <span className="text-[var(--text-secondary)] font-normal">
                    <span className="font-mono">0</span> µg
                  </span>
                ) : (
                  <>
                    <span className="font-mono text-[var(--danger-text)] line-through decoration-[var(--danger-ink)]/60 mr-1.5">
                      {z.baselineUg}
                    </span>
                    <span className="font-mono text-[var(--accent-ink)]">
                      {z.currentUg}
                    </span>{" "}
                    <span className="text-[var(--accent-ink)] font-normal">
                      µg
                    </span>
                  </>
                )}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
