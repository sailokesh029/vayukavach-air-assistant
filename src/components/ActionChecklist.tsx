"use client";

import { useState } from "react";
import { CheckSquare, Home, Leaf, Users } from "lucide-react";
import type { GeminiPlan } from "@/lib/schemas";

interface ActionChecklistProps {
  plan: GeminiPlan;
  hasPurifier: boolean;
}

const TAG_STYLES: Record<
  GeminiPlan["routineBlocks"][number]["tag"],
  { label: string; bg: string; fg: string }
> = {
  avoid: { label: "Avoid Trap", bg: "#FEE2E2", fg: "#DC2626" },
  shift: { label: "Safe Window", bg: "#CCFBF1", fg: "#0F766E" },
  "indoor-hack": { label: "Indoor Protocol", bg: "#FEF9C3", fg: "#A16207" },
  commute: { label: "Transit Guard", bg: "#FFEDD5", fg: "#C2410C" },
};

const RISK_STYLES: Record<
  GeminiPlan["familyDirectives"][number]["riskLevel"],
  { bg: string; fg: string; label: string }
> = {
  high: { bg: "#FEE2E2", fg: "#DC2626", label: "High Risk" },
  moderate: { bg: "#FFEDD5", fg: "#C2410C", label: "Moderate Risk" },
  guarded: { bg: "#ECFCCB", fg: "#4D7C0F", label: "Guarded" },
};

export function ActionChecklist({ plan, hasPurifier }: ActionChecklistProps) {
  const [completedIndices, setCompletedIndices] = useState<number[]>([]);

  const toggleItem = (idx: number) => {
    setCompletedIndices((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  const total = plan.routineBlocks.length;
  const doneCount = completedIndices.length;

  return (
    <section
      aria-label="Daily Routine Checklist, Family Directives, and Indian Room Protocols"
      className="space-y-5"
    >
      {/* Headline Verdict & Inversion Banner */}
      <div className="vk-surface rounded-2xl p-4 sm:p-5">
        <p className="text-sm sm:text-base font-semibold text-[var(--text-primary)] leading-snug">
          {plan.headlineVerdict}
        </p>
        <p className="mt-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-3.5 py-2.5 text-xs sm:text-sm text-[var(--text-secondary)]">
          {plan.inversionWarning}
        </p>
      </div>

      {/* Main 2-column Action Grid: Tappable Routine + Family Directives */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Time-Blocked Tappable Routine */}
        <div className="lg:col-span-7 vk-surface rounded-2xl p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <CheckSquare
                className="h-4 w-4 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Daily Exposure Shield Checklist
              </h2>
            </div>
            <span className="text-xs font-semibold text-[var(--accent-primary)] tabular-nums">
              <span className="font-mono">{doneCount}/{total}</span> completed
            </span>
          </div>

          <div
            role="progressbar"
            aria-label="Daily checklist completion"
            aria-valuenow={doneCount}
            aria-valuemin={0}
            aria-valuemax={total}
            className="h-1.5 w-full rounded-full bg-[var(--bg-muted)] mb-4 overflow-hidden"
          >
            <div
              className="h-full rounded-full bg-[var(--accent-primary)] transition-transform duration-200 origin-left"
              style={{
                transform: `scaleX(${total > 0 ? doneCount / total : 0})`,
              }}
            />
          </div>

          <div className="space-y-2.5">
            {plan.routineBlocks.map((block, idx) => {
              const checked = completedIndices.includes(idx);
              const tagStyle = TAG_STYLES[block.tag];
              return (
                <label
                  key={`${block.timeWindow}-${idx}`}
                  className={`vk-btn flex items-start gap-3 rounded-xl border p-3.5 cursor-pointer ${
                    checked
                      ? "border-[var(--accent-primary)] bg-[var(--accent-surface)]/25 opacity-80"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleItem(idx)}
                    className="vk-focusable mt-1 h-4 w-4 shrink-0 rounded accent-[var(--accent-primary)]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-[var(--text-primary)] tabular-nums">
                        {block.timeWindow}
                      </span>
                      <span
                        className="rounded-md px-2 py-0.5 text-[11px] font-semibold"
                        style={{
                          backgroundColor: tagStyle.bg,
                          color: tagStyle.fg,
                        }}
                      >
                        {tagStyle.label}
                      </span>
                    </div>
                    <p
                      className={`mt-1 text-sm font-semibold text-[var(--text-primary)] ${
                        checked ? "line-through" : ""
                      }`}
                    >
                      {block.title}
                    </p>
                    <p className="mt-1 text-xs text-[var(--text-secondary)] leading-relaxed">
                      {block.action}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        {/* Right: Family Member Directives + Sustainable Swap */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          <div className="vk-surface rounded-2xl p-4 sm:p-5">
            <div className="flex items-center gap-2 mb-3">
              <Users
                className="h-4 w-4 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Family Member Directives
              </h2>
            </div>

            <div className="space-y-2.5">
              {plan.familyDirectives.map((item, idx) => {
                const risk = RISK_STYLES[item.riskLevel];
                return (
                  <div
                    key={`${item.member}-${idx}`}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        {item.member}
                      </span>
                      <span
                        className="rounded-md px-2 py-0.5 text-[11px] font-semibold"
                        style={{ backgroundColor: risk.bg, color: risk.fg }}
                      >
                        {risk.label}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-[var(--text-secondary)] leading-relaxed">
                      {item.directive}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="vk-surface rounded-2xl p-4 sm:p-5">
            <div className="flex items-center gap-2 mb-2">
              <Leaf
                className="h-4 w-4 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                {plan.sustainableSwap.title}
              </h2>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {plan.sustainableSwap.detail}
            </p>
            <p className="mt-2 font-mono text-xs font-semibold text-[var(--accent-primary)] tabular-nums">
              {plan.sustainableSwap.co2eNote}
            </p>
          </div>
        </div>
      </div>

      {/* Room-by-Room Indian Household Protocols */}
      <div className="vk-surface rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Home
              className="h-4 w-4 text-[var(--accent-primary)]"
              aria-hidden="true"
            />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Room-by-Room Indian Household Protocols
            </h2>
          </div>
          <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
            {hasPurifier
              ? "Purifier-assisted indoor schedule"
              : "Strict zero-equipment protocols only"}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {plan.roomHacks.map((hack, idx) => (
            <div
              key={`${hack.room}-${idx}`}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
            >
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                {hack.room}
              </h3>
              <p className="mt-1.5 text-xs text-[var(--text-primary)] leading-relaxed">
                {hack.protocol}
              </p>
              <p className="mt-2 text-xs text-[var(--text-secondary)] leading-relaxed">
                Why: {hack.whyItWorks}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
