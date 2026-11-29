"use client";

import type { MicroenvironmentBreakdown } from "@/lib/impactModel";
import { AnimatedNumber } from "./MotionPrimitives";

export interface ZoneViewModel extends MicroenvironmentBreakdown {
  idx: number;
  currentUg: number;
  savedUg: number;
  zoneCutPct: number;
}

/**
 * Shared full-scale stacked horizontal bar displaying 4-microenvironment
 * inhaled PM2.5 segments for either Unprotected Baseline or Protected Routine.
 */
export function DoseBreakdownBar({
  title,
  ug,
  cigs,
  ariaLabel,
  safeBaseline,
  activeZones,
  activeZone,
  variant,
  avoidedWidthPct,
  avoidedUg,
}: {
  title: string;
  ug: number;
  cigs: number;
  ariaLabel: string;
  safeBaseline: number;
  activeZones: ZoneViewModel[];
  activeZone: string | null;
  variant: "baseline" | "protected" | "zero";
  avoidedWidthPct?: number;
  avoidedUg?: number;
}) {
  const isDanger = variant === "baseline" || variant === "zero";
  const barTone = isDanger
    ? "bg-[var(--danger-ink)]"
    : "bg-[var(--accent-primary)]";
  const labelTone = isDanger
    ? "text-[var(--danger-text)]"
    : "text-[var(--accent-ink)]";

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
        <span className={`font-semibold ${labelTone}`}>{title}</span>
        <span className="tabular-nums text-[var(--text-primary)] font-semibold">
          <span className="font-mono">
            <AnimatedNumber value={ug} />
          </span>{" "}
          <span className="font-normal text-[var(--text-secondary)]">
            µg/day (
            <span className="font-mono">
              <AnimatedNumber value={cigs} decimals={1} />
            </span>{" "}
            cig eq)
          </span>
        </span>
      </div>

      <div
        className={
          variant === "baseline"
            ? "h-5 w-full rounded-lg bg-[var(--bg-muted)] overflow-hidden flex gap-0.5"
            : "h-5 w-full rounded-lg bg-[var(--bg-canvas)] border border-dashed border-[var(--border-subtle)] overflow-hidden flex items-center gap-0.5"
        }
        role="img"
        aria-label={ariaLabel}
      >
        {activeZones.map((z) => {
          const val = variant === "baseline" ? z.baselineUg : z.currentUg;
          if (val <= 0) return null;
          const segPct = (val / safeBaseline) * 100;
          const baseOpacity = 1 - z.idx * 0.14;
          const segOpacity =
            activeZone && activeZone !== z.name ? 0.25 : baseOpacity;
          const tooltip =
            variant === "baseline"
              ? `${z.name}: ${z.baselineUg} µg baseline`
              : `${z.name}: ${z.currentUg} µg (${z.savedUg} µg avoided)`;

          return (
            <div
              key={`${variant}-${z.name}`}
              title={tooltip}
              style={{ width: `${segPct}%`, opacity: segOpacity }}
              className={`h-full transition-opacity duration-200 shrink-0 ${barTone}`}
            />
          );
        })}
        {avoidedWidthPct !== undefined &&
          avoidedWidthPct >= 18 &&
          (avoidedUg ?? 0) > 0 && (
            <div className="flex-1 min-w-0 px-2.5 text-[11px] font-medium text-[var(--accent-ink)] truncate tabular-nums">
              <span className="font-mono">{avoidedUg}</span> µg avoided
            </div>
          )}
      </div>
    </div>
  );
}
