"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Shield } from "lucide-react";
import {
  HOUSEHOLD_PRESETS,
  type GeminiPlan,
  type HouseholdPreset,
  type PlanRequest,
} from "@/lib/schemas";
import type { CityTelemetry } from "@/lib/telemetry";
import {
  computeHourlyDoseComparison,
  computeImpactSummary,
  DEFAULT_ACTIVE_LEVERS,
  type ActiveLevers,
  type ImpactSummary,
  type LeverKey,
} from "@/lib/impactModel";
import type { GeminiAuditMetadata } from "@/lib/gemini";
import { ScrollParallaxProvider } from "@/components/MotionLayer";
import { AtmosphericHero3D } from "@/components/AtmosphericHero3D";
import { PresetBar } from "@/components/PresetBar";
import { TelemetryStrip } from "@/components/TelemetryStrip";
import { HourlyChart } from "@/components/HourlyChart";
import { WhatIfSimulator } from "@/components/WhatIfSimulator";
import { ActionChecklist } from "@/components/ActionChecklist";
import { FollowUpCard } from "@/components/FollowUpCard";
import { AuditDrawer } from "@/components/AuditDrawer";

interface PlanApiResponse {
  telemetry: CityTelemetry;
  impact: ImpactSummary;
  plan: GeminiPlan;
  audit: GeminiAuditMetadata;
}

const DEFAULT_PRESET = HOUSEHOLD_PRESETS[0]; // Delhi-NCR

async function requestPlanApi(
  payload: PlanRequest,
  signal: AbortSignal
): Promise<PlanApiResponse> {
  const res = await fetch("/api/plan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });

  const json = await res.json();
  if (!res.ok) {
    const fieldMessages = json?.fieldErrors
      ? Object.values(json.fieldErrors as Record<string, string[] | undefined>)
          .flat()
          .filter(Boolean)
          .join(" ")
      : "";
    const message = fieldMessages
      ? `${json?.error || "Invalid parameters."} ${fieldMessages}`
      : json?.error || "Unable to fetch air quality plan.";
    throw new Error(message);
  }

  return json as PlanApiResponse;
}

export default function HomePage() {
  const [activePresetId, setActivePresetId] = useState<
    HouseholdPreset["id"] | "custom"
  >(DEFAULT_PRESET.id);
  const [formState, setFormState] = useState<PlanRequest>(
    DEFAULT_PRESET.payload
  );
  const [submittedRequest, setSubmittedRequest] = useState<PlanRequest>(
    DEFAULT_PRESET.payload
  );
  const [activeLevers, setActiveLevers] = useState<ActiveLevers>(
    DEFAULT_ACTIVE_LEVERS
  );
  const [data, setData] = useState<PlanApiResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const triggerPlanFetch = (payload: PlanRequest) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setErrorMsg(null);

    requestPlanApi(payload, controller.signal)
      .then((json) => {
        setSubmittedRequest(payload);
        setData(json);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Unable to reach VayuKavach backend. Check your connection and retry."
        );
      })
      .finally(() => {
        if (abortRef.current === controller) {
          setIsLoading(false);
        }
      });
  };

  useEffect(() => {
    const controller = new AbortController();
    abortRef.current = controller;

    requestPlanApi(DEFAULT_PRESET.payload, controller.signal)
      .then((json) => {
        setSubmittedRequest(DEFAULT_PRESET.payload);
        setData(json);
        setErrorMsg(null);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Unable to reach VayuKavach backend. Check your connection and retry."
        );
      })
      .finally(() => {
        if (abortRef.current === controller) {
          setIsLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, []);

  const handleSelectPreset = (preset: HouseholdPreset) => {
    setActivePresetId(preset.id);
    setFormState(preset.payload);
    setActiveLevers(DEFAULT_ACTIVE_LEVERS);
    triggerPlanFetch(preset.payload);
  };

  const handleChangeForm = (next: PlanRequest) => {
    setActivePresetId("custom");
    setFormState(next);
  };

  const handleSubmitPlan = (payload: PlanRequest) => {
    setActiveLevers(DEFAULT_ACTIVE_LEVERS);
    triggerPlanFetch(payload);
  };

  const handleToggleLever = (key: LeverKey) => {
    setActiveLevers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const isDirty = useMemo(
    () => JSON.stringify(formState) !== JSON.stringify(submittedRequest),
    [formState, submittedRequest]
  );

  const liveImpact = useMemo(() => {
    if (!data) return null;
    return computeImpactSummary(data.telemetry, submittedRequest, activeLevers);
  }, [data, submittedRequest, activeLevers]);

  const hourlySeries = useMemo(() => {
    if (!data) return [];
    return computeHourlyDoseComparison(
      data.telemetry,
      submittedRequest,
      activeLevers
    );
  }, [data, submittedRequest, activeLevers]);

  return (
    <ScrollParallaxProvider>
      <div className="min-h-dvh w-full">
        {/* Compact Instrument Masthead */}
        <header className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent-primary)] text-[var(--text-on-accent)]">
                <Shield className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-[var(--text-primary)]">
                  VayuKavach: Urban Air Quality Assistant
                </h1>
                <p className="text-xs text-[var(--text-secondary)]">
                  Indian Winter Smog Shield: CPCB NAQI Telemetry, Inhaled Dose Math & Zero-Equipment Protocols
                </p>
              </div>
            </div>

            {data && (
              <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
                {data.audit.mode === "gemini-live"
                  ? `${data.audit.model} Live`
                  : "Deterministic Fallback Mode"}
              </span>
            )}
          </div>
        </header>

        <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 space-y-6">
          <PresetBar
            activePresetId={activePresetId}
            formState={formState}
            isDirty={isDirty}
            isLoading={isLoading}
            onSelectPreset={handleSelectPreset}
            onChangeForm={handleChangeForm}
            onSubmitPlan={handleSubmitPlan}
          />

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-surface)] px-4 py-3 text-sm font-medium text-[var(--danger-text)]"
            >
              {errorMsg}
            </div>
          )}

          {!data || !liveImpact ? (
            <div
              aria-busy="true"
              aria-label="Loading atmospheric telemetry and household plan"
              className="space-y-5"
            >
              <div className="h-64 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] animate-pulse" />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="h-24 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] animate-pulse" />
                <div className="h-24 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] animate-pulse" />
                <div className="h-24 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] animate-pulse" />
                <div className="h-24 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] animate-pulse" />
              </div>
            </div>
          ) : (
            <div
              className={`space-y-6 transition-opacity duration-200 ${
                isLoading ? "opacity-65" : "opacity-100"
              }`}
            >
              <AtmosphericHero3D
                telemetry={data.telemetry}
                impact={liveImpact}
                hasPurifier={submittedRequest.hasPurifier}
              />

              <TelemetryStrip telemetry={data.telemetry} />

              <section
                aria-label="Exposure Analytics and What-If Simulator"
                className="grid grid-cols-1 gap-5 lg:grid-cols-12"
              >
                <div className="lg:col-span-7 min-w-0">
                  <HourlyChart
                    data={hourlySeries}
                    safeWindow={data.telemetry.safeWindow}
                  />
                </div>
                <div className="lg:col-span-5 min-w-0">
                  <WhatIfSimulator
                    hasPurifier={submittedRequest.hasPurifier}
                    commuteMode={submittedRequest.commuteMode}
                    activeLevers={activeLevers}
                    impact={liveImpact}
                    onToggleLever={handleToggleLever}
                  />
                </div>
              </section>

              <ActionChecklist
                key={`${data.telemetry.resolvedName}-${data.telemetry.fetchedAtIso}`}
                plan={data.plan}
                hasPurifier={submittedRequest.hasPurifier}
              />

              <FollowUpCard
                key={`followup-${data.telemetry.resolvedName}-${data.telemetry.fetchedAtIso}`}
                formState={submittedRequest}
                resolvedCity={data.telemetry.resolvedName}
              />

              <AuditDrawer
                telemetry={data.telemetry}
                impact={liveImpact}
                audit={data.audit}
              />
            </div>
          )}
        </main>
      </div>
    </ScrollParallaxProvider>
  );
}
