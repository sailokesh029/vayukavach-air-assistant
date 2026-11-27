"use client";

import { MapPin, RefreshCw } from "lucide-react";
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
  onChangeForm: (next: PlanRequest) => void;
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
  const toggleMember = (
    key: "elderOrRespiratory" | "schoolChild" | "adultCommuter"
  ) => {
    const nextMembers = {
      ...formState.householdMembers,
      [key]: !formState.householdMembers[key],
    };
    // Ensure at least one household member profile stays active
    if (
      !nextMembers.elderOrRespiratory &&
      !nextMembers.schoolChild &&
      !nextMembers.adultCommuter
    ) {
      return;
    }
    onChangeForm({
      ...formState,
      householdMembers: nextMembers,
    });
  };

  return (
    <section
      aria-label="Household Presets and Profile Controls"
      className="vk-surface rounded-2xl p-4 sm:p-5"
    >
      {/* 1-Click Indian Family Presets */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            1-Click Household Scenarios
          </h2>
          <span
            className={`text-xs ${
              isDirty
                ? "font-semibold text-[var(--accent-primary)]"
                : "text-[var(--text-secondary)]"
            }`}
          >
            {isDirty
              ? "Edits pending, click Update Plan"
              : "Select a city profile or customize below"}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {HOUSEHOLD_PRESETS.map((preset) => {
            const isActive = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                disabled={isLoading}
                onClick={() => onSelectPreset(preset)}
                className={`vk-btn vk-focusable text-left rounded-xl border px-3.5 py-2.5 ${
                  isActive
                    ? "border-[var(--accent-primary)] bg-[var(--accent-surface)]/45"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    {preset.label}
                  </span>
                  <MapPin
                    className={`h-3.5 w-3.5 ${
                      isActive
                        ? "text-[var(--accent-primary)]"
                        : "text-[var(--text-secondary)]"
                    }`}
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-1 text-xs text-[var(--text-secondary)] line-clamp-1">
                  {preset.payload.hasPurifier
                    ? "Purifier available"
                    : "Zero-equipment home"}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Household Form mapped 1:1 to PlanRequestSchema */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmitPlan(formState);
        }}
        className="mt-4 pt-4 border-t border-[var(--border-subtle)] grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-12 lg:items-end"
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
            placeholder="e.g., Delhi, Hyderabad, Pune"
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
              onChangeForm({
                ...formState,
                commuteMode: e.target.value as CommuteMode,
              })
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
              onChangeForm({
                ...formState,
                cookingFuel: e.target.value as CookingFuel,
              })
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
            {isLoading ? "Updating..." : "Update Plan"}
          </button>
        </div>

        {/* Household Profiles + Purifier + Incense/Coils Toggles */}
        <div className="sm:col-span-2 lg:col-span-12 flex flex-wrap items-center gap-x-5 gap-y-2 pt-1">
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            Household Profiles:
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
                onChangeForm({ ...formState, hasPurifier: e.target.checked })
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
                onChangeForm({
                  ...formState,
                  usesIncenseOrCoils: e.target.checked,
                })
              }
              className="vk-focusable h-4 w-4 rounded accent-[var(--accent-primary)]"
            />
            Uses Agarbatti / Mosquito Coils
          </label>
        </div>
      </form>
    </section>
  );
}
