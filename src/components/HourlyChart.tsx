"use client";

import dynamic from "next/dynamic";
import { useIsClient } from "@/hooks/useClientEnv";
import type { HourlyDosePoint } from "@/lib/impactModel";
import type { SafeWindow } from "@/lib/telemetry";

const HourlyChartPlot = dynamic(
  () => import("./HourlyChartPlot").then((mod) => mod.HourlyChartPlot),
  {
    ssr: false,
    loading: () => (
      <div className="h-full w-full rounded-xl bg-[var(--bg-muted)] animate-pulse" />
    ),
  }
);

interface HourlyChartProps {
  data: HourlyDosePoint[];
  safeWindow: SafeWindow;
  selectedHourOfDay?: number | null;
  onHoverHour?: (hourOfDay: number | null) => void;
}

/**
 * Interactive 24-hour baseline vs. protected exposure chart highlighting
 * the cleanest 2-hour daytime dispersion window and synchronizing hover scrubs.
 */
export function HourlyChart({
  data,
  safeWindow,
  selectedHourOfDay = null,
  onHoverHour,
}: HourlyChartProps) {
  const isClient = useIsClient();

  const safeStartPoint = data.find((d) => d.hourOfDay === safeWindow.startHour);
  const safeEndPoint =
    data.find((d) => d.hourOfDay === safeWindow.endHour) ??
    data[data.length - 1];
  const hoveredPoint =
    selectedHourOfDay !== null
      ? data.find((d) => d.hourOfDay === selectedHourOfDay)
      : undefined;

  return (
    <div className="vk-surface rounded-2xl p-4 sm:p-5 flex flex-col justify-between h-full">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div>
          <h3 className="text-base font-semibold text-[var(--text-primary)]">
            24-Hour Exposure &amp; Cleanest 2-Hour Window
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Baseline vs. protected routine (µg/m³) - hover chart to scrub the 3D scene by hour
          </p>
        </div>
        <span className="rounded-full bg-[var(--accent-surface)]/75 px-3 py-1 text-xs font-semibold text-[var(--accent-ink)] tabular-nums">
          {hoveredPoint
            ? `3D at ${hoveredPoint.hourLabel}: ${hoveredPoint.ambientPm25} µg/m³`
            : `Safe band: ${safeWindow.startLabel} to ${safeWindow.endLabel}`}
        </span>
      </div>

      <div
        role="region"
        aria-label="24-hour baseline versus protected PM2.5 exposure chart"
        className="h-[280px] w-full min-w-0"
      >
        {!isClient ? (
          <div className="h-full w-full rounded-xl bg-[var(--bg-muted)] animate-pulse" />
        ) : (
          <HourlyChartPlot
            data={data}
            safeStartLabel={safeStartPoint?.hourLabel}
            safeEndLabel={safeEndPoint?.hourLabel}
            hoveredHourLabel={hoveredPoint?.hourLabel}
            onHoverHour={onHoverHour}
          />
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[var(--danger-ink)]" />
          Baseline Routine
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[var(--accent-primary)]" />
          Protected Routine
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 border-t-2 border-dashed border-[var(--neutral-line)]" />
          Ambient PM2.5
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-3.5 rounded-sm border border-[var(--accent-primary)]/50 bg-[var(--accent-surface)]" />
          Cleanest 2h Band
        </span>
      </div>
    </div>
  );
}
