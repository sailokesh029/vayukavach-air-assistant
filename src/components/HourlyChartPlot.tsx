"use client";

import { useEffect, useState } from "react";
import type { HourlyDosePoint } from "@/lib/impactModel";

type RechartsLibrary = typeof import("recharts");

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

interface HourlyChartPlotProps {
  data: HourlyDosePoint[];
  safeStartLabel?: string;
  safeEndLabel?: string;
  hoveredHourLabel?: string;
  onHoverHour?: (hourOfDay: number | null) => void;
}

/**
 * Recharts 24-hour area comparison canvas loaded dynamically so the charting
 * bundle stays excluded from the initial page hydration payload.
 */
export function HourlyChartPlot({
  data,
  safeStartLabel,
  safeEndLabel,
  hoveredHourLabel,
  onHoverHour,
}: HourlyChartPlotProps) {
  const [rechartsLib, setRechartsLib] = useState<RechartsLibrary | null>(null);

  useEffect(() => {
    let mounted = true;
    const loadRecharts = async () => {
      try {
        const mod = await import("recharts");
        if (mounted) {
          setRechartsLib(mod);
        }
      } catch {
        // Fallback pulse remains visible if chunk loading fails
      }
    };
    void loadRecharts();
    return () => {
      mounted = false;
    };
  }, []);

  if (!rechartsLib) {
    return (
      <div className="h-full w-full rounded-xl bg-[var(--bg-muted)] animate-pulse" />
    );
  }

  const {
    Area,
    AreaChart,
    CartesianGrid,
    Line,
    ReferenceArea,
    ReferenceLine,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
  } = rechartsLib;

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart
        data={data}
        margin={{ top: 10, right: 12, left: -4, bottom: 0 }}
        onMouseMove={(state) => {
          const idx = Number(state?.activeTooltipIndex);
          if (Number.isInteger(idx) && data[idx] && onHoverHour) {
            onHoverHour(data[idx].hourOfDay);
          }
        }}
        onMouseLeave={() => onHoverHour?.(null)}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="#E2DDD3" />
        <XAxis
          dataKey="hourLabel"
          tick={{ fontSize: 11, fill: "#52525B" }}
          interval={2}
        />
        <YAxis tick={{ fontSize: 11, fill: "#52525B" }} unit=" µg/m³" width={74} />
        <Tooltip content={<ChartTooltip />} />

        {safeStartLabel && safeEndLabel && (
          <ReferenceArea
            x1={safeStartLabel}
            x2={safeEndLabel}
            fill="#0F766E"
            fillOpacity={0.12}
            stroke="#0F766E"
            strokeOpacity={0.35}
          />
        )}

        {hoveredHourLabel && (
          <ReferenceLine
            x={hoveredHourLabel}
            stroke="#0F766E"
            strokeDasharray="3 3"
            strokeWidth={1.5}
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
  );
}
