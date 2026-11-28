"use client";

import { useState } from "react";
import { CheckSquare, Home, Leaf, Sparkles, Users } from "lucide-react";
import type { GeminiPlan } from "@/lib/schemas";
import type { GeminiAuditMetadata } from "@/lib/gemini";

interface ActionChecklistProps {
  plan: GeminiPlan;
  hasPurifier: boolean;
  auditMode: GeminiAuditMetadata["mode"];
  isAiRefining?: boolean;
}

type PlanTab = "routine" | "family" | "rooms";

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

export function ActionChecklist({
  plan,
  hasPurifier,
  auditMode,
  isAiRefining = false,
}: ActionChecklistProps) {
  const [activeTab, setActiveTab] = useState<PlanTab>("routine");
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
      aria-label="Step 4: Personalized Household Action Plan"
      className="space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            4. Your Family&apos;s Daily Action Plan
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            {hasPurifier
              ? "Purifier-assisted schedule and indoor air timing"
              : "Zero-equipment Indian home protocol (no air purifier needed)"}
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)]">
          <Sparkles className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
          {isAiRefining
            ? "Personalizing with Gemini AI..."
            : auditMode === "gemini-live"
              ? "Tailored by Gemini AI"
              : "Instant Rule-Engine Plan"}
        </span>
      </div>

      {/* Unified Tabbed Workspace (replaces 7 separate stacked boxes) */}
      <div className="vk-surface rounded-2xl p-4 sm:p-6 space-y-5">
        {/* Verdict & Inversion Callout */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
          <p className="text-sm sm:text-base font-semibold text-[var(--text-primary)] leading-snug">
            {plan.headlineVerdict}
          </p>
          <p className="mt-1.5 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
            {plan.inversionWarning}
          </p>
        </div>

        {/* Clean 3-Tab Switcher */}
        <div
          role="tablist"
          aria-label="Action plan views"
          className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-3"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "routine"}
            onClick={() => setActiveTab("routine")}
            className={`vk-btn vk-focusable inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap ${
              activeTab === "routine"
                ? "bg-[var(--accent-primary)] text-[var(--text-on-accent)]"
                : "bg-[var(--bg-muted)] text-[var(--text-primary)] hover:opacity-90"
            }`}
          >
            <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
            Daily Routine ({doneCount}/{total})
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "family"}
            onClick={() => setActiveTab("family")}
            className={`vk-btn vk-focusable inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap ${
              activeTab === "family"
                ? "bg-[var(--accent-primary)] text-[var(--text-on-accent)]"
                : "bg-[var(--bg-muted)] text-[var(--text-primary)] hover:opacity-90"
            }`}
          >
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            Family Risk Guide ({plan.familyDirectives.length})
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "rooms"}
            onClick={() => setActiveTab("rooms")}
            className={`vk-btn vk-focusable inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap ${
              activeTab === "rooms"
                ? "bg-[var(--accent-primary)] text-[var(--text-on-accent)]"
                : "bg-[var(--bg-muted)] text-[var(--text-primary)] hover:opacity-90"
            }`}
          >
            <Home className="h-3.5 w-3.5" aria-hidden="true" />
            Room-by-Room Hacks ({plan.roomHacks.length})
          </button>
        </div>

        {/* Tab Panel 1: Tappable Daily Routine */}
        {activeTab === "routine" && (
          <div role="tabpanel" className="space-y-3 vk-enter">
            <div
              role="progressbar"
              aria-label="Daily checklist completion"
              aria-valuenow={doneCount}
              aria-valuemin={0}
              aria-valuemax={total}
              className="h-1.5 w-full rounded-full bg-[var(--bg-muted)] overflow-hidden"
            >
              <div
                className="h-full rounded-full bg-[var(--accent-primary)] transition-transform duration-200 origin-left"
                style={{
                  transform: `scaleX(${total > 0 ? doneCount / total : 0})`,
                }}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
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
        )}

        {/* Tab Panel 2: Family Member Directives + Eco Swap */}
        {activeTab === "family" && (
          <div role="tabpanel" className="space-y-4 vk-enter">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {plan.familyDirectives.map((item, idx) => {
                const risk = RISK_STYLES[item.riskLevel];
                return (
                  <div
                    key={`${item.member}-${idx}`}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[var(--text-primary)]">
                        {item.member}
                      </span>
                      <span
                        className="rounded-md px-2 py-0.5 text-[11px] font-semibold"
                        style={{ backgroundColor: risk.bg, color: risk.fg }}
                      >
                        {risk.label}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-[var(--text-secondary)] leading-relaxed">
                      {item.directive}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--accent-surface)]/25 p-4">
              <div className="flex items-center gap-2 mb-1">
                <Leaf className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Eco Swap: {plan.sustainableSwap.title}
                </h3>
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {plan.sustainableSwap.detail}
              </p>
              <p className="mt-1.5 font-mono text-xs font-semibold text-[var(--accent-primary)] tabular-nums">
                {plan.sustainableSwap.co2eNote}
              </p>
            </div>
          </div>
        )}

        {/* Tab Panel 3: Room-by-Room Indian Household Hacks */}
        {activeTab === "rooms" && (
          <div role="tabpanel" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 vk-enter">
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
        )}
      </div>
    </section>
  );
}
