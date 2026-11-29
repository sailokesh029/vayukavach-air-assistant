"use client";

import { useRef, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Flame,
  GraduationCap,
  LocateFixed,
  MapPin,
  ShieldCheck,
  SlidersHorizontal,
  Zap,
} from "lucide-react";
import { COMMUTE_LABELS } from "@/lib/formOptions";
import {
  HOUSEHOLD_PRESETS,
  type HouseholdPreset,
  type PlanRequest,
} from "@/lib/schemas";
import { useSlidingPillIndicator } from "@/hooks/useSlidingPillIndicator";
import { CustomHouseholdForm } from "./CustomHouseholdForm";

interface PresetBarProps {
  activePresetId: HouseholdPreset["id"] | "custom";
  formState: PlanRequest;
  isDirty: boolean;
  isLoading: boolean;
  isLocating: boolean;
  locateError: string | null;
  onSelectPreset: (preset: HouseholdPreset) => void;
  onLocateMe: () => void;
  onChangeForm: (next: PlanRequest, immediate?: boolean) => void;
  onSubmitPlan: (payload: PlanRequest) => void;
}

/**
 * Top command bar providing 1-click Indian city presets, GPS reverse
 * geocoding, instant commute/equipment toggles, and a custom household drawer.
 */
export function PresetBar({
  activePresetId,
  formState,
  isDirty,
  isLoading,
  isLocating,
  locateError,
  onSelectPreset,
  onLocateMe,
  onChangeForm,
  onSubmitPlan,
}: PresetBarProps) {
  const [customizeOpen, setCustomizeOpen] = useState(false);

  const cityTrackRef = useRef<HTMLDivElement | null>(null);
  const cityPillRef = useRef<HTMLSpanElement | null>(null);
  useSlidingPillIndicator(
    activePresetId === "custom" ? null : activePresetId,
    cityTrackRef,
    cityPillRef
  );

  const modeTrackRef = useRef<HTMLDivElement | null>(null);
  const modePillRef = useRef<HTMLSpanElement | null>(null);
  useSlidingPillIndicator(formState.commuteMode, modeTrackRef, modePillRef);

  const toggleMember = (
    key: "elderOrRespiratory" | "schoolChild" | "adultCommuter"
  ) => {
    const nextMembers = {
      ...formState.householdMembers,
      [key]: !formState.householdMembers[key],
    };
    if (
      !nextMembers.elderOrRespiratory &&
      !nextMembers.schoolChild &&
      !nextMembers.adultCommuter
    ) {
      return;
    }
    onChangeForm(
      { ...formState, householdMembers: nextMembers },
      true
    );
  };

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
      onClick: () => toggleMember("schoolChild"),
    },
  ];

  return (
    <section
      aria-label="City Switcher and Household Settings"
      className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]"
    >
      <div className="mx-auto max-w-[1360px] px-4 py-2.5 sm:px-6 lg:px-8 space-y-2">
        {/* Row 1: City Presets + GPS Near Me + Customize Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 max-w-full">
            <span className="text-xs font-medium text-[var(--text-secondary)] shrink-0">
              City
            </span>
            <div
              ref={cityTrackRef}
              role="group"
              aria-label="Preset cities"
              className="relative flex flex-nowrap items-center gap-1 rounded-full bg-[var(--bg-muted)]/75 p-1 overflow-x-auto no-scrollbar"
            >
              <span
                ref={cityPillRef}
                aria-hidden="true"
                className="vk-sliding-pill pointer-events-none absolute top-0 left-0 z-0 rounded-full bg-[var(--text-primary)] opacity-0"
              />
              {HOUSEHOLD_PRESETS.map((preset) => {
                const isActive = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    data-tab-key={preset.id}
                    aria-pressed={isActive}
                    onClick={() => onSelectPreset(preset)}
                    className={`vk-btn vk-focusable relative z-10 inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap ${
                      isActive
                        ? "text-[var(--bg-surface)]"
                        : "text-[var(--text-primary)] hover:opacity-80"
                    }`}
                  >
                    <MapPin className="h-3 w-3" aria-hidden="true" />
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={isLocating}
              onClick={onLocateMe}
              className="vk-btn vk-focusable inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-transparent px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] whitespace-nowrap hover:border-[var(--accent-primary)]"
            >
              <LocateFixed
                className={`h-3.5 w-3.5 text-[var(--accent-primary)] ${
                  isLocating ? "animate-pulse" : ""
                }`}
                aria-hidden="true"
              />
              {isLocating ? "Locating..." : "Near Me"}
            </button>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {isDirty && (
              <span className="text-xs font-semibold text-[var(--accent-primary)]">
                Edits pending
              </span>
            )}
            <button
              type="button"
              aria-expanded={customizeOpen}
              aria-controls="vk-customize-home-form"
              onClick={() => setCustomizeOpen((prev) => !prev)}
              className="vk-btn vk-focusable inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap hover:border-[var(--border-strong)]"
            >
              <SlidersHorizontal
                className="h-3.5 w-3.5 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              Customize Home
              {customizeOpen ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Row 2: Commute Segmented Pills + Home Source Toggles */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[var(--border-subtle)]/60">
          <div className="flex items-center gap-2 min-w-0 max-w-full">
            <span className="text-xs font-medium text-[var(--text-secondary)] shrink-0">
              Commute
            </span>
            <div
              ref={modeTrackRef}
              role="group"
              aria-label="Primary commute mode"
              className="relative flex flex-nowrap items-center gap-1 rounded-full bg-[var(--bg-muted)]/60 p-1 overflow-x-auto no-scrollbar"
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
                      onChangeForm(
                        { ...formState, commuteMode: item.value },
                        true
                      )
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
            className="flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full"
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

        {locateError && (
          <p role="status" className="text-xs font-medium text-[var(--danger-text)]">
            {locateError}
          </p>
        )}

        {customizeOpen && (
          <CustomHouseholdForm
            formState={formState}
            isLoading={isLoading}
            onChangeForm={onChangeForm}
            onSubmitPlan={onSubmitPlan}
            onToggleMember={toggleMember}
          />
        )}
      </div>
    </section>
  );
}
