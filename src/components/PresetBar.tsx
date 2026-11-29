"use client";

import { useRef, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  LocateFixed,
  MapPin,
  SlidersHorizontal,
} from "lucide-react";
import {
  HOUSEHOLD_PRESETS,
  type HouseholdPreset,
  type PlanRequest,
} from "@/lib/schemas";
import { useSlidingPillIndicator } from "@/hooks/useSlidingPillIndicator";
import { CustomHouseholdForm } from "./CustomHouseholdForm";
import { PresetControlsRow } from "./PresetControls";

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
    onChangeForm({ ...formState, householdMembers: nextMembers }, true);
  };

  return (
    <section
      aria-label="City Switcher and Household Settings"
      className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]"
    >
      <div className="mx-auto max-w-[1360px] px-4 py-2.5 sm:px-6 lg:px-8 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 max-w-full">
            <span className="text-xs font-medium text-[var(--text-secondary)] shrink-0">
              City
            </span>
            <div
              ref={cityTrackRef}
              role="group"
              aria-label="Preset cities"
              className="relative flex flex-wrap items-center gap-1 rounded-2xl sm:rounded-full bg-[var(--bg-muted)]/75 p-1"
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
              <span className="text-xs font-semibold text-[var(--accent-ink)]">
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

        <PresetControlsRow
          formState={formState}
          onChangeForm={onChangeForm}
          onToggleMember={toggleMember}
        />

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
