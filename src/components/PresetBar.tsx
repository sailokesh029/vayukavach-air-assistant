"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, MapPin, RefreshCw, SlidersHorizontal } from "lucide-react";
import {
  HOUSEHOLD_PRESETS,
  type CommuteMode,
  type CookingFuel,
  type HouseholdPreset,
  type PlanRequest,
} from "@/lib/schemas";

interface PresetBarProps {
  activePresetId: HouseholdPreset["id"] | "custom";
  formState: PlanRequest;
  isDirty: boolean;
  isLoading: boolean;
  onSelectPreset: (preset: HouseholdPreset) => void;
  onChangeForm: (next: PlanRequest, immediate?: boolean) => void;
  onSubmitPlan: (payload: PlanRequest) => void;
}

const COMMUTE_LABELS: Array<{ value: CommuteMode; label: string }> = [
  { value: "two_wheeler_auto", label: "Two-Wheeler / Open Auto" },
  { value: "walk_cycle", label: "Walk / Cycle" },
  { value: "car_recirculate", label: "Car (AC Recirculate)" },
  { value: "metro_ac_bus", label: "Metro / AC Bus" },
  { value: "wfh", label: "Work From Home" },
];

const COOKING_LABELS: Array<{ value: CookingFuel; label: string }> = [
  { value: "lpg_no_exhaust", label: "LPG Stove (No Chimney/Exhaust)" },
  { value: "lpg_with_exhaust", label: "LPG Stove + Chimney/Exhaust" },
  { value: "electric_induction", label: "Electric Induction" },
];

export function PresetBar({
  activePresetId,
  formState,
  isDirty,
  isLoading,
  onSelectPreset,
  onChangeForm,
  onSubmitPlan,
}: PresetBarProps) {
  const [customizeOpen, setCustomizeOpen] = useState(false);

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

  return (
    <section
      aria-label="City Switcher and Household Settings"
      className="vk-surface rounded-2xl p-3.5 sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Instant 4-City Selector Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[var(--text-secondary)] mr-1">
            Quick City:
          </span>
          {HOUSEHOLD_PRESETS.map((preset) => {
            const isActive = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset)}
                className={`vk-btn vk-focusable inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap ${
                  isActive
                    ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--text-on-accent)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                }`}
              >
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Toggleable Custom Household Drawer */}
        <div className="flex items-center gap-2.5">
          {isDirty && (
            <span className="text-xs font-semibold text-[var(--accent-primary)]">
              Edits pending
            </span>
          )}
          <button
            type="button"
            aria-expanded={customizeOpen}
            onClick={() => setCustomizeOpen((prev) => !prev)}
            className="vk-btn vk-focusable inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap hover:border-[var(--border-strong)]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
            Customize Home & City
            {customizeOpen ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {customizeOpen && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmitPlan(formState);
          }}
          className="mt-4 pt-4 border-t border-[var(--border-subtle)] grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-12 lg:items-end vk-enter"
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
              className="vk-focusable h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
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
              className="vk-focusable h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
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
              Kitchen Fuel & Exhaust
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
              className="vk-focusable h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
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
    </section>
  );
}
