"use client";

import { RefreshCw } from "lucide-react";
import { COMMUTE_LABELS, COOKING_LABELS } from "@/lib/formOptions";
import type { CommuteMode, CookingFuel, PlanRequest } from "@/lib/schemas";

interface CustomHouseholdFormProps {
  formState: PlanRequest;
  isLoading: boolean;
  onChangeForm: (next: PlanRequest, immediate?: boolean) => void;
  onSubmitPlan: (payload: PlanRequest) => void;
  onToggleMember: (
    key: "elderOrRespiratory" | "schoolChild" | "adultCommuter"
  ) => void;
}

/**
 * Collapsible custom household form for arbitrary Indian city entry,
 * primary commute, kitchen fuel, purifier ownership, and member profiles.
 */
export function CustomHouseholdForm({
  formState,
  isLoading,
  onChangeForm,
  onSubmitPlan,
  onToggleMember,
}: CustomHouseholdFormProps) {
  return (
    <form
      id="vk-customize-home-form"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmitPlan(formState);
      }}
      className="mt-2 pt-3 pb-1 border-t border-[var(--border-subtle)] grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-12 lg:items-end vk-drawer-reveal"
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
              { ...formState, commuteMode: e.target.value as CommuteMode },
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
              { ...formState, cookingFuel: e.target.value as CookingFuel },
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
          {isLoading ? "Updating..." : "Apply City"}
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
            onChange={() => onToggleMember("elderOrRespiratory")}
            className="vk-focusable h-4 w-4 rounded accent-[var(--accent-primary)]"
          />
          Elder / Respiratory
        </label>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-primary)] cursor-pointer">
          <input
            type="checkbox"
            checked={formState.householdMembers.schoolChild}
            onChange={() => onToggleMember("schoolChild")}
            className="vk-focusable h-4 w-4 rounded accent-[var(--accent-primary)]"
          />
          Schoolchild
        </label>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-primary)] cursor-pointer">
          <input
            type="checkbox"
            checked={formState.householdMembers.adultCommuter}
            onChange={() => onToggleMember("adultCommuter")}
            className="vk-focusable h-4 w-4 rounded accent-[var(--accent-primary)]"
          />
          Adult Commuter
        </label>

        <span className="hidden sm:inline text-[var(--border-strong)]" aria-hidden="true">
          |
        </span>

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
                { ...formState, usesIncenseOrCoils: e.target.checked },
                true
              )
            }
            className="vk-focusable h-4 w-4 rounded accent-[var(--accent-primary)]"
          />
          Uses Agarbatti / Mosquito Coils
        </label>
      </div>
    </form>
  );
}
