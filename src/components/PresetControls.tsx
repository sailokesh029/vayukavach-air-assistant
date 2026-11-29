"use client";

import { useRef } from "react";
import { Flame, GraduationCap, ShieldCheck, Zap } from "lucide-react";
import { COMMUTE_LABELS } from "@/lib/formOptions";
import type { PlanRequest } from "@/lib/schemas";
import { useSlidingPillIndicator } from "@/hooks/useSlidingPillIndicator";

interface PresetControlsRowProps {
  formState: PlanRequest;
  onChangeForm: (next: PlanRequest, immediate?: boolean) => void;
  onToggleMember: (
    key: "elderOrRespiratory" | "schoolChild" | "adultCommuter"
  ) => void;
}

/**
 * Renders the single-click commute segmented pill control and household
 * quick-toggle pills below the preset city row.
 */
export function PresetControlsRow({
  formState,
  onChangeForm,
  onToggleMember,
}: PresetControlsRowProps) {
  const modeTrackRef = useRef<HTMLDivElement | null>(null);
  const modePillRef = useRef<HTMLSpanElement | null>(null);
  useSlidingPillIndicator(formState.commuteMode, modeTrackRef, modePillRef);

  const quickToggles = [
    {
      label: "Induction",
      active: formState.cookingFuel === "electric_induction",
      tone: "accent" as const,
      icon: Zap,
      onClick: () =>
        onChangeForm(
          {
            ...formState,
            cookingFuel:
              formState.cookingFuel === "electric_induction"
                ? "lpg_no_exhaust"
                : "electric_induction",
          },
          true
        ),
    },
    {
      label: "Purifier",
      active: formState.hasPurifier,
      tone: "accent" as const,
      icon: ShieldCheck,
      onClick: () =>
        onChangeForm({ ...formState, hasPurifier: !formState.hasPurifier }, true),
    },
    {
      label: "Agarbatti",
      active: formState.usesIncenseOrCoils,
      tone: "danger" as const,
      icon: Flame,
      onClick: () =>
        onChangeForm(
          { ...formState, usesIncenseOrCoils: !formState.usesIncenseOrCoils },
          true
        ),
    },
    {
      label: "Schoolchild",
      active: formState.householdMembers.schoolChild,
      tone: "accent" as const,
      icon: GraduationCap,
      onClick: () => onToggleMember("schoolChild"),
    },
  ];

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[var(--border-subtle)]/60">
      <div className="flex items-center gap-2 min-w-0 max-w-full">
        <span className="text-xs font-medium text-[var(--text-secondary)] shrink-0">
          Commute
        </span>
        <div
          ref={modeTrackRef}
          role="group"
          aria-label="Primary commute mode"
          className="relative flex flex-wrap items-center gap-1 rounded-2xl sm:rounded-full bg-[var(--bg-muted)]/60 p-1"
        >
          <span
            ref={modePillRef}
            aria-hidden="true"
            className="vk-sliding-pill pointer-events-none absolute top-0 left-0 z-0 rounded-full bg-[var(--accent-primary)] opacity-0"
          />
          {COMMUTE_LABELS.map((item) => {
            const isActive = formState.commuteMode === item.value;
            return (
              <button
                key={item.value}
                type="button"
                data-tab-key={item.value}
                aria-pressed={isActive}
                onClick={() =>
                  onChangeForm({ ...formState, commuteMode: item.value }, true)
                }
                className={`vk-btn vk-focusable relative z-10 shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
                  isActive
                    ? "text-[var(--text-on-accent)]"
                    : "text-[var(--text-primary)] hover:opacity-80"
                }`}
              >
                {item.short}
              </button>
            );
          })}
        </div>
      </div>

      <div
        role="group"
        aria-label="Household quick settings"
        className="flex flex-wrap items-center gap-1.5 max-w-full"
      >
        {quickToggles.map((toggle) => {
          const Icon = toggle.icon;
          const activeClass =
            toggle.tone === "danger"
              ? "border-[var(--danger-border)] bg-[var(--danger-surface)]/85 text-[var(--danger-text)]"
              : "border-[var(--accent-primary)] bg-[var(--accent-surface)] text-[var(--accent-ink)]";
          return (
            <button
              key={toggle.label}
              type="button"
              aria-pressed={toggle.active}
              onClick={toggle.onClick}
              className={`vk-btn vk-focusable inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                toggle.active
                  ? activeClass
                  : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Icon className="h-3 w-3" aria-hidden="true" />
              {toggle.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
