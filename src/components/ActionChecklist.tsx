"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { CheckSquare, Home, Leaf, ShieldCheck, Users } from "lucide-react";
import type { GeminiAuditMetadata } from "@/lib/previewPlan";
import type { GeminiPlan } from "@/lib/schemas";
import { useSlidingPillIndicator } from "@/hooks/useSlidingPillIndicator";
import { AiSyncStepper, SpotlightContainer } from "./MotionPrimitives";
import {
  FamilyTabPanel,
  RoomsTabPanel,
  RoutineTabPanel,
  type PlanTab,
} from "./ActionPlanViews";

interface ActionChecklistProps {
  plan: GeminiPlan;
  hasPurifier: boolean;
  auditMode: GeminiAuditMetadata["mode"];
  isAiRefining?: boolean;
}

const TAB_ORDER: readonly PlanTab[] = ["routine", "family", "rooms"];

/**
 * Interactive 4/8 split action-plan workspace with WAI-ARIA keyboard-accessible
 * tabs (Daily Routine checklist, Family Risk Guide, and Room-by-Room Hacks).
 */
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

  const handleTabKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const currentIdx = TAB_ORDER.indexOf(activeTab);
    let nextIdx = currentIdx;

    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      nextIdx = (currentIdx + 1) % TAB_ORDER.length;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      nextIdx = (currentIdx - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    } else if (e.key === "Home") {
      nextIdx = 0;
    } else if (e.key === "End") {
      nextIdx = TAB_ORDER.length - 1;
    } else {
      return;
    }

    e.preventDefault();
    const nextTab = TAB_ORDER[nextIdx];
    setActiveTab(nextTab);
    tabTrackRef.current
      ?.querySelector<HTMLButtonElement>(`[data-tab-key="${nextTab}"]`)
      ?.focus();
  };

  const tabs = [
    {
      key: "routine" as const,
      label: "Daily Routine",
      badge: `${completedIndices.length}/${plan.routineBlocks.length}`,
      icon: CheckSquare,
    },
    {
      key: "family" as const,
      label: "Family Risk Guide",
      badge: plan.familyDirectives.length,
      icon: Users,
    },
    {
      key: "rooms" as const,
      label: "Room-by-Room Hacks",
      badge: plan.roomHacks.length,
      icon: Home,
    },
  ];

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
              : "Zero-equipment Indian home protocol (damp seals, pocha & N95)"}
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

      {/* Asymmetric 4/8 Editorial Split Workspace */}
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
            onKeyDown={handleTabKeyDown}
            className="relative flex flex-wrap lg:flex-col gap-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5"
          >
            <span
              ref={tabPillRef}
              aria-hidden="true"
              className="vk-sliding-pill pointer-events-none absolute top-0 left-0 z-0 rounded-xl bg-[var(--text-primary)] opacity-0"
            />

            {tabs.map((tab) => {
              const Icon = tab.icon;
              const selected = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  id={`vk-tab-${tab.key}`}
                  role="tab"
                  tabIndex={selected ? 0 : -1}
                  data-tab-key={tab.key}
                  aria-selected={selected}
                  aria-controls={`vk-tabpanel-${tab.key}`}
                  onClick={() => setActiveTab(tab.key)}
                  className={`vk-btn vk-focusable relative z-10 inline-flex items-center justify-between gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold whitespace-nowrap ${
                    selected
                      ? "text-[var(--bg-surface)]"
                      : "text-[var(--text-primary)] hover:opacity-80"
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {tab.label}
                  </span>
                  <span className="font-mono tabular-nums">{tab.badge}</span>
                </button>
              );
            })}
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

        <SpotlightContainer
          className={`lg:col-span-8 min-w-0 rounded-2xl vk-panel-settle ${
            isAiRefining ? "opacity-85" : "opacity-100"
          }`}
        >
          {activeTab === "routine" && (
            <RoutineTabPanel
              routineBlocks={plan.routineBlocks}
              completedIndices={completedIndices}
              onToggleItem={toggleItem}
            />
          )}
          {activeTab === "family" && (
            <FamilyTabPanel directives={plan.familyDirectives} />
          )}
          {activeTab === "rooms" && (
            <RoomsTabPanel roomHacks={plan.roomHacks} />
          )}
        </SpotlightContainer>
      </div>
    </section>
  );
}
