"use client";

import type { CSSProperties } from "react";
import type { GeminiPlan } from "@/lib/schemas";

export type PlanTab = "routine" | "family" | "rooms";

// WCAG AA+ high-contrast foreground/background badge tokens
const TAG_STYLES: Record<
  GeminiPlan["routineBlocks"][number]["tag"],
  { label: string; bg: string; fg: string }
> = {
  avoid: { label: "Avoid Trap", bg: "#FEE2E2", fg: "#B91C1C" },
  shift: { label: "Safe Window", bg: "#CCFBF1", fg: "#0B5E57" },
  "indoor-hack": { label: "Indoor Protocol", bg: "#FEF9C3", fg: "#854D0E" },
  commute: { label: "Transit Guard", bg: "#FFEDD5", fg: "#9A3412" },
};

const RISK_STYLES: Record<
  GeminiPlan["familyDirectives"][number]["riskLevel"],
  { bg: string; fg: string; label: string }
> = {
  high: { bg: "#FEE2E2", fg: "#B91C1C", label: "High Risk" },
  moderate: { bg: "#FFEDD5", fg: "#9A3412", label: "Moderate Risk" },
  guarded: { bg: "#ECFCCB", fg: "#3F6212", label: "Guarded" },
};

export function RoutineTabPanel({
  routineBlocks,
  completedIndices,
  onToggleItem,
}: {
  routineBlocks: GeminiPlan["routineBlocks"];
  completedIndices: number[];
  onToggleItem: (idx: number) => void;
}) {
  const total = routineBlocks.length;
  const doneCount = completedIndices.length;
  const completedSet = new Set(completedIndices);

  return (
    <div
      id="vk-tabpanel-routine"
      role="tabpanel"
      aria-labelledby="vk-tab-routine"
      className="vk-surface rounded-2xl overflow-hidden vk-stagger-in"
    >
      <div
        role="progressbar"
        aria-label="Daily checklist completion"
        aria-valuenow={doneCount}
        aria-valuemin={0}
        aria-valuemax={total}
        className="h-1 w-full bg-[var(--bg-muted)] overflow-hidden"
      >
        <div
          className="h-full bg-[var(--accent-primary)] transition-transform duration-200 origin-left"
          style={{
            transform: `scaleX(${total > 0 ? doneCount / total : 0})`,
          }}
        />
      </div>

      <div className="divide-y divide-[var(--border-subtle)]">
        {routineBlocks.map((block, idx) => {
          const checked = completedSet.has(idx);
          const tagStyle = TAG_STYLES[block.tag];
          return (
            <label
              key={`${block.timeWindow}-${block.title}`}
              style={{ "--stagger-idx": idx } as CSSProperties}
              className={`vk-stagger-item vk-btn flex items-start gap-4 p-4 sm:p-5 cursor-pointer transition-colors ${
                checked
                  ? "bg-[var(--accent-surface)]/20 opacity-75"
                  : "hover:bg-[var(--bg-canvas)]/70"
              }`}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => onToggleItem(idx)}
                className="vk-focusable mt-1 h-4 w-4 shrink-0 rounded accent-[var(--accent-primary)]"
              />
              <div className="min-w-0 flex-1 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4 items-start">
                <div className="sm:col-span-4 space-y-1">
                  <span className="block font-mono text-xs font-semibold text-[var(--text-primary)] tabular-nums">
                    {block.timeWindow}
                  </span>
                  <span
                    className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                    style={{
                      backgroundColor: tagStyle.bg,
                      color: tagStyle.fg,
                    }}
                  >
                    {tagStyle.label}
                  </span>
                </div>
                <div className="sm:col-span-8">
                  <p
                    className={`text-sm font-semibold text-[var(--text-primary)] ${
                      checked ? "line-through" : ""
                    }`}
                  >
                    {block.title}
                  </p>
                  <p className="mt-1 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                    {block.action}
                  </p>
                </div>
              </div>
            </label>
          );
        })}
      </div>
    </div>
  );
}

export function FamilyTabPanel({
  directives,
}: {
  directives: GeminiPlan["familyDirectives"];
}) {
  return (
    <div
      id="vk-tabpanel-family"
      role="tabpanel"
      aria-labelledby="vk-tab-family"
      className="vk-surface rounded-2xl divide-y divide-[var(--border-subtle)] overflow-hidden vk-stagger-in"
    >
      {directives.map((item, idx) => {
        const risk = RISK_STYLES[item.riskLevel];
        return (
          <div
            key={`${item.member}-${item.riskLevel}`}
            style={{ "--stagger-idx": idx } as CSSProperties}
            className="vk-stagger-item p-5 sm:p-6 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3"
          >
            <div className="sm:w-56 shrink-0 space-y-1.5">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                {item.member}
              </h3>
              <span
                className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                style={{ backgroundColor: risk.bg, color: risk.fg }}
              >
                {risk.label}
              </span>
            </div>
            <p className="flex-1 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
              {item.directive}
            </p>
          </div>
        );
      })}
    </div>
  );
}

export function RoomsTabPanel({
  roomHacks,
}: {
  roomHacks: GeminiPlan["roomHacks"];
}) {
  return (
    <div
      id="vk-tabpanel-rooms"
      role="tabpanel"
      aria-labelledby="vk-tab-rooms"
      className="vk-surface rounded-2xl grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:gap-px bg-[var(--border-subtle)] overflow-hidden vk-stagger-in"
    >
      {roomHacks.map((hack, idx) => (
        <div
          key={hack.room}
          style={{ "--stagger-idx": idx } as CSSProperties}
          className="vk-stagger-item bg-[var(--bg-surface)] p-5 sm:p-6"
        >
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            {hack.room}
          </h3>
          <p className="mt-2 text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed">
            {hack.protocol}
          </p>
          <p className="mt-2.5 text-xs text-[var(--text-secondary)] leading-relaxed">
            Why: {hack.whyItWorks}
          </p>
        </div>
      ))}
    </div>
  );
}
