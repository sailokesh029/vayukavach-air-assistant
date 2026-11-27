"use client";

import { useSyncExternalStore } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { HourlyDosePoint } from "@/lib/impactModel";
import type { SafeWindow } from "@/lib/telemetry";

interface HourlyChartProps {
  data: HourlyDosePoint[];
  safeWindow: SafeWindow;
}

const emptySubscribe = () => () => {};

function useIsClient(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

interface TooltipPayloadEntry {
  name: string;
  value: number;
  color: string;
}

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs shadow-sm">
      <p className="font-mono font-semibold text-[var(--text-primary)] mb-1">
        {label}
      </p>
      {payload.map((entry) => (
        <div
          key={entry.name}
          className="flex items-center justify-between gap-4 tabular-nums"
        >
          <span style={{ color: entry.color }}>{entry.name}</span>
          <span className="font-semibold text-[var(--text-primary)]">
            <span className="font-mono">{entry.value}</span> µg/m³
          </span>
        </div>
      ))}
    </div>
  );
}

export function HourlyChart({ data, safeWindow }: HourlyChartProps) {
  const isClient = useIsClient();

  const safeStartPoint = data.find((d) => d.hourOfDay === safeWindow.startHour);
  const safeEndPoint =
    data.find((d) => d.hourOfDay === safeWindow.endHour) ??
    data[data.length - 1];

  return (
    <div className="vk-surface rounded-2xl p-4 sm:p-5 flex flex-col justify-between h-full">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            24-Hour Exposure & Cleanest 2-Hour Window
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Baseline unprotected exposure vs. Smog-Smart routine (µg/m³)
          </p>
        </div>
        <span className="rounded-md bg-[var(--accent-surface)]/60 px-2.5 py-1 text-xs font-semibold text-[var(--accent-primary)] tabular-nums">
          Safe band: {safeWindow.startLabel} to {safeWindow.endLabel}
        </span>
      </div>

      <div className="h-[280px] w-full min-w-0">
        {!isClient ? (
          <div className="h-full w-full rounded-xl bg-[var(--bg-muted)] animate-pulse" />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={data}
              margin={{ top: 10, right: 12, left: -4, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E2DDD3" />
              <XAxis
                dataKey="hourLabel"
                tick={{ fontSize: 11, fill: "#52525B" }}
                interval={2}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "#52525B" }}
                unit=" µg/m³"
                width={74}
              />
              <Tooltip content={<ChartTooltip />} />

              {safeStartPoint && safeEndPoint && (
                <ReferenceArea
                  x1={safeStartPoint.hourLabel}
                  x2={safeEndPoint.hourLabel}
                  fill="#0F766E"
                  fillOpacity={0.12}
                  stroke="#0F766E"
                  strokeOpacity={0.35}
                />
              )}

              <Area
                type="monotone"
                dataKey="baselineExposureUgM3"
                name="Baseline Routine"
                stroke="#DC2626"
                fill="#DC2626"
                fillOpacity={0.12}
                strokeWidth={2}
              />

              <Area
                type="monotone"
                dataKey="protectedExposureUgM3"
                name="Protected Routine"
                stroke="#0F766E"
                fill="#0F766E"
                fillOpacity={0.22}
                strokeWidth={2.2}
              />

              <Line
                type="monotone"
                dataKey="ambientPm25"
                name="Ambient Outdoor PM2.5"
                stroke="#71717A"
                strokeDasharray="4 4"
                dot={false}
                strokeWidth={1.5}
              />
            </AreaChart>
          </ResponsiveContainer>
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
