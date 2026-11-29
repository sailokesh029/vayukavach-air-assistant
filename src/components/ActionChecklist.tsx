"use client";

import { useRef, useState, type CSSProperties } from "react";
import { CheckSquare, Home, Leaf, ShieldCheck, Users } from "lucide-react";
import type { GeminiPlan } from "@/lib/schemas";
import type { GeminiAuditMetadata } from "@/lib/gemini";
import {
  AiSyncStepper,
  SpotlightContainer,
  useSlidingPillIndicator,
} from "./MotionPrimitives";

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
  const tabTrackRef = useRef<HTMLDivElement | null>(null);
  const tabPillRef = useRef<HTMLSpanElement | null>(null);

  useSlidingPillIndicator(activeTab, tabTrackRef, tabPillRef);

  const toggleItem = (idx: number) => {
    setCompletedIndices((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  const total = plan.routineBlocks.length;
  const doneCount = completedIndices.length;

  return (
    <section
      aria-label="Step 3: Personalized Household Action Plan"
      className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-8 space-y-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
            Your Family&apos;s Action Plan
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            {hasPurifier
              ? "Purifier-assisted schedule & indoor air timing"
              : "Zero-equipment Indian home protocol (no air purifier needed)"}
          </p>
        </div>

        {isAiRefining ? (
          <AiSyncStepper />
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)]">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
            {auditMode === "gemini-live"
              ? "Live Household Briefing"
              : "Standard Rule Protocol"}
          </span>
        )}
      </div>

      {/* Asymmetric 4/8 Editorial Split Workspace with Sliding Pill Nav */}
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-4 space-y-5 min-w-0">
          <div className="border-l-2 border-[var(--accent-primary)] pl-4 space-y-2">
            <p className="text-base font-semibold text-[var(--text-primary)] leading-snug">
              {plan.headlineVerdict}
            </p>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
              {plan.inversionWarning}
            </p>
          </div>

          <div
            ref={tabTrackRef}
            role="tablist"
            aria-label="Action plan views"
            className="relative flex flex-wrap lg:flex-col gap-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5"
          >
            <span
              ref={tabPillRef}
              aria-hidden="true"
              className="vk-sliding-pill pointer-events-none absolute top-0 left-0 z-0 rounded-xl bg-[var(--text-primary)] opacity-0"
            />

            <button
              type="button"
              id="vk-tab-routine"
              role="tab"
              data-tab-key="routine"
              aria-selected={activeTab === "routine"}
              aria-controls="vk-tabpanel-routine"
              onClick={() => setActiveTab("routine")}
              className={`vk-btn vk-focusable relative z-10 inline-flex items-center justify-between gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold whitespace-nowrap ${
                activeTab === "routine"
                  ? "text-[var(--bg-surface)]"
                  : "text-[var(--text-primary)] hover:opacity-80"
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                Daily Routine
              </span>
              <span className="font-mono tabular-nums">
                {doneCount}/{total}
              </span>
            </button>

            <button
              type="button"
              id="vk-tab-family"
              role="tab"
              data-tab-key="family"
              aria-selected={activeTab === "family"}
              aria-controls="vk-tabpanel-family"
              onClick={() => setActiveTab("family")}
              className={`vk-btn vk-focusable relative z-10 inline-flex items-center justify-between gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold whitespace-nowrap ${
                activeTab === "family"
                  ? "text-[var(--bg-surface)]"
                  : "text-[var(--text-primary)] hover:opacity-80"
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                Family Risk Guide
              </span>
              <span className="font-mono tabular-nums">
                {plan.familyDirectives.length}
              </span>
            </button>

            <button
              type="button"
              id="vk-tab-rooms"
              role="tab"
              data-tab-key="rooms"
              aria-selected={activeTab === "rooms"}
              aria-controls="vk-tabpanel-rooms"
              onClick={() => setActiveTab("rooms")}
              className={`vk-btn vk-focusable relative z-10 inline-flex items-center justify-between gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold whitespace-nowrap ${
                activeTab === "rooms"
                  ? "text-[var(--bg-surface)]"
                  : "text-[var(--text-primary)] hover:opacity-80"
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Home className="h-3.5 w-3.5" aria-hidden="true" />
                Room-by-Room Hacks
              </span>
              <span className="font-mono tabular-nums">
                {plan.roomHacks.length}
              </span>
            </button>
          </div>

          <div className="vk-surface rounded-2xl p-4 space-y-1.5">
            <div className="flex items-center gap-2">
              <Leaf className="h-4 w-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                {plan.sustainableSwap.title}
              </h3>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {plan.sustainableSwap.detail}
            </p>
            <p className="pt-1 font-mono text-xs font-semibold text-[var(--accent-primary)] tabular-nums">
              {plan.sustainableSwap.co2eNote}
            </p>
          </div>
        </div>

        {/* Right 8 Columns: Cascading Staggered Views (`Animated List` pattern) */}
        <SpotlightContainer
          className={`lg:col-span-8 min-w-0 rounded-2xl vk-panel-settle ${
            isAiRefining ? "opacity-85" : "opacity-100"
          }`}
        >
          {activeTab === "routine" && (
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
                {plan.routineBlocks.map((block, idx) => {
                  const checked = completedIndices.includes(idx);
                  const tagStyle = TAG_STYLES[block.tag];
                  return (
                    <label
                      key={`${block.timeWindow}-${idx}`}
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
                        onChange={() => toggleItem(idx)}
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
          )}

          {activeTab === "family" && (
            <div
              id="vk-tabpanel-family"
              role="tabpanel"
              aria-labelledby="vk-tab-family"
              className="vk-surface rounded-2xl divide-y divide-[var(--border-subtle)] overflow-hidden vk-stagger-in"
            >
              {plan.familyDirectives.map((item, idx) => {
                const risk = RISK_STYLES[item.riskLevel];
                return (
                  <div
                    key={`${item.member}-${idx}`}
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
          )}

          {activeTab === "rooms" && (
            <div
              id="vk-tabpanel-rooms"
              role="tabpanel"
              aria-labelledby="vk-tab-rooms"
              className="vk-surface rounded-2xl grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:gap-px bg-[var(--border-subtle)] overflow-hidden vk-stagger-in"
            >
              {plan.roomHacks.map((hack, idx) => (
                <div
                  key={`${hack.room}-${idx}`}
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
          )}
        </SpotlightContainer>
      </div>
    </section>
  );
}
