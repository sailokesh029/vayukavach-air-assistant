"use client";

import { useRef, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  LocateFixed,
  MapPin,
  RefreshCw,
  SlidersHorizontal,
} from "lucide-react";
import {
  HOUSEHOLD_PRESETS,
  type CommuteMode,
  type CookingFuel,
  type HouseholdPreset,
  type PlanRequest,
} from "@/lib/schemas";
import { useSlidingPillIndicator } from "./MotionPrimitives";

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

const COMMUTE_LABELS: Array<{ value: CommuteMode; label: string; short: string }> = [
  { value: "two_wheeler_auto", label: "Two-Wheeler / Open Auto", short: "2W / Auto" },
  { value: "walk_cycle", label: "Walk / Cycle", short: "Walk" },
  { value: "car_recirculate", label: "Car (AC Recirculate)", short: "AC Car" },
  { value: "metro_ac_bus", label: "Metro / AC Bus", short: "Metro" },
  { value: "wfh", label: "Work From Home", short: "WFH" },
];

const COOKING_LABELS: Array<{ value: CookingFuel; label: string; short: string }> = [
  { value: "lpg_no_exhaust", label: "LPG Stove (No Chimney/Exhaust)", short: "LPG" },
  { value: "lpg_with_exhaust", label: "LPG Stove + Chimney/Exhaust", short: "Chimney" },
  { value: "electric_induction", label: "Electric Induction", short: "Induction" },
];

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
    onChangeForm(
      {
        ...formState,
        householdMembers: nextMembers,
      },
      true
    );
  };

  const commuteShort =
    COMMUTE_LABELS.find((c) => c.value === formState.commuteMode)?.short ??
    formState.commuteMode;
  const cookingShort =
    COOKING_LABELS.find((c) => c.value === formState.cookingFuel)?.short ??
    formState.cookingFuel;

  return (
    <section
      aria-label="City Switcher and Household Settings"
      className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]"
    >
      <div className="mx-auto max-w-[1360px] px-4 py-2.5 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Sleek Borderless Segmented City Bar with GPU Sliding Pill */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              City
            </span>
            <div
              ref={cityTrackRef}
              className="relative inline-flex flex-wrap items-center gap-1 rounded-full bg-[var(--bg-muted)]/75 p-1"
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
                    onClick={() => onSelectPreset(preset)}
                    className={`vk-btn vk-focusable relative z-10 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap ${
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
              className="vk-btn vk-focusable inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-transparent px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] whitespace-nowrap hover:border-[var(--accent-primary)]"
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

          <div className="flex flex-wrap items-center gap-3">
            {isDirty ? (
              <span className="text-xs font-semibold text-[var(--accent-primary)]">
                Edits pending
              </span>
            ) : (
              <span className="hidden md:inline text-xs text-[var(--text-secondary)]">
                {commuteShort}, {cookingShort}
                {formState.hasPurifier ? ", Purifier" : ""}
              </span>
            )}
            <button
              type="button"
              aria-expanded={customizeOpen}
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

        {locateError && (
          <p role="status" className="mt-2 text-xs font-medium text-[var(--danger-ink)]">
            {locateError}
          </p>
        )}

        {customizeOpen && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSubmitPlan(formState);
            }}
            className="mt-3 pt-3 pb-1 border-t border-[var(--border-subtle)] grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-12 lg:items-end vk-drawer-reveal"
          >
            <div className="lg:col-span-3">
              <label
                htmlFor="vk-city"
                className="block text-xs font-medium text-[var(--text-secondary)] mb-1"
              >
                Indian City
              </label>
              <input
                id="vk-city"
                type="text"
                required
                minLength={2}
                maxLength={80}
                pattern="[a-zA-Z0-9\s,.\-]+"
                title="Letters, numbers, spaces, commas, periods, or hyphens only"
                value={formState.city}
                onChange={(e) =>
                  onChangeForm({ ...formState, city: e.target.value })
                }
                placeholder="e.g., Delhi, Pune, Patna"
                className="vk-focusable h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
              />
            </div>

            <div className="lg:col-span-3">
              <label
                htmlFor="vk-commute"
                className="block text-xs font-medium text-[var(--text-secondary)] mb-1"
              >
                Primary Commute Mode
              </label>
              <select
                id="vk-commute"
                value={formState.commuteMode}
                onChange={(e) =>
                  onChangeForm(
                    {
                      ...formState,
                      commuteMode: e.target.value as CommuteMode,
                    },
                    true
                  )
                }
                className="vk-focusable h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
              >
                {COMMUTE_LABELS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-3">
              <label
                htmlFor="vk-cooking"
                className="block text-xs font-medium text-[var(--text-secondary)] mb-1"
              >
                Kitchen Fuel &amp; Exhaust
              </label>
              <select
                id="vk-cooking"
                value={formState.cookingFuel}
                onChange={(e) =>
                  onChangeForm(
                    {
                      ...formState,
                      cookingFuel: e.target.value as CookingFuel,
                    },
                    true
                  )
                }
                className="vk-focusable h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
              >
                {COOKING_LABELS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-3 flex items-center gap-2">
              <button
                type="submit"
                disabled={isLoading}
                className="vk-btn vk-focusable h-10 w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 text-sm font-semibold text-[var(--text-on-accent)] hover:opacity-95"
              >
                <RefreshCw
                  className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                {isLoading ? "Updating..." : "Apply Profile"}
              </button>
            </div>

            <div className="sm:col-span-2 lg:col-span-12 flex flex-wrap items-center gap-x-5 gap-y-2 pt-1">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Who lives here:
              </span>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-primary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.householdMembers.elderOrRespiratory}
                  onChange={() => toggleMember("elderOrRespiratory")}
                  className="vk-focusable h-4 w-4 rounded accent-[var(--accent-primary)]"
                />
                Elder / Respiratory
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-primary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.householdMembers.schoolChild}
                  onChange={() => toggleMember("schoolChild")}
                  className="vk-focusable h-4 w-4 rounded accent-[var(--accent-primary)]"
                />
                Schoolchild
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-primary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.householdMembers.adultCommuter}
                  onChange={() => toggleMember("adultCommuter")}
                  className="vk-focusable h-4 w-4 rounded accent-[var(--accent-primary)]"
                />
                Adult Commuter
              </label>

              <span className="hidden sm:inline text-[var(--border-strong)]">|</span>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-primary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.hasPurifier}
                  onChange={(e) =>
                    onChangeForm(
                      { ...formState, hasPurifier: e.target.checked },
                      true
                    )
                  }
                  className="vk-focusable h-4 w-4 rounded accent-[var(--accent-primary)]"
                />
                Owns Room Air Purifier
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-primary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.usesIncenseOrCoils}
                  onChange={(e) =>
                    onChangeForm(
                      {
                        ...formState,
                        usesIncenseOrCoils: e.target.checked,
                      },
                      true
                    )
                  }
                  className="vk-focusable h-4 w-4 rounded accent-[var(--accent-primary)]"
                />
                Uses Agarbatti / Mosquito Coils
              </label>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
