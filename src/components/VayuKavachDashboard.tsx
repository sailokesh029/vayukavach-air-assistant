"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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
import { buildInstantPreviewPlan, type GeminiAuditMetadata } from "@/lib/previewPlan";
import { ScrollParallaxProvider } from "@/components/MotionLayer";
import { AtmosphericHero3D } from "@/components/AtmosphericHero3D";
import { PresetBar } from "@/components/PresetBar";
import { TelemetryStrip } from "@/components/TelemetryStrip";
import { HourlyChart } from "@/components/HourlyChart";
import { WhatIfSimulator } from "@/components/WhatIfSimulator";
import { ActionChecklist } from "@/components/ActionChecklist";
import { FollowUpCard } from "@/components/FollowUpCard";
import { AuditDrawer } from "@/components/AuditDrawer";
import { DoseCompareSlider, ScrollProgressBar } from "@/components/MotionPrimitives";

export interface PlanApiResponse {
  telemetry: CityTelemetry;
  impact: ImpactSummary;
  plan: GeminiPlan;
  audit: GeminiAuditMetadata;
}

const DEFAULT_PRESET = HOUSEHOLD_PRESETS[0];

async function postJsonApi(
  endpoint: "/api/telemetry" | "/api/plan",
  payload: PlanRequest,
  signal: AbortSignal
): Promise<PlanApiResponse> {
  const res = await fetch(endpoint, {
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

export function VayuKavachDashboard({
  initialData,
}: {
  initialData: PlanApiResponse;
}) {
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
  const [data, setData] = useState<PlanApiResponse>(initialData);
  const [isTelemetryLoading, setIsTelemetryLoading] = useState<boolean>(false);
  const [isAiRefining, setIsAiRefining] = useState<boolean>(true);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [locateError, setLocateError] = useState<string | null>(null);
  const [selectedHourOfDay, setSelectedHourOfDay] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const cacheRef = useRef<Map<string, PlanApiResponse>>(new Map());
  const telemetryCacheRef = useRef<Map<string, CityTelemetry>>(new Map());

  const recordTelemetryCache = (cityKey: string, telemetry: CityTelemetry) => {
    telemetryCacheRef.current.set(cityKey.trim().toLowerCase(), telemetry);
    telemetryCacheRef.current.set(telemetry.city.trim().toLowerCase(), telemetry);
    telemetryCacheRef.current.set(
      telemetry.resolvedName.trim().toLowerCase(),
      telemetry
    );
  };

  const runAiPlanOnly = (payload: PlanRequest, key: string) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsTelemetryLoading(false);
    setIsAiRefining(true);
    setErrorMsg(null);

    postJsonApi("/api/plan", payload, controller.signal)
      .then((aiRes) => {
        if (controller.signal.aborted) return;
        recordTelemetryCache(payload.city, aiRes.telemetry);
        cacheRef.current.set(key, aiRes);
        setData(aiRes);
        setErrorMsg(null);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Unable to reach VayuKavach backend. Check your connection and retry."
        );
      })
      .finally(() => {
        if (abortRef.current === controller) {
          setIsAiRefining(false);
        }
      });
  };

  const runDualStageFetch = (payload: PlanRequest, key: string) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsTelemetryLoading(true);
    setIsAiRefining(true);
    setErrorMsg(null);

    let aiResolved = false;

    // Stage 1: Fast Open-Meteo Telemetry + Instant Preview
    postJsonApi("/api/telemetry", payload, controller.signal)
      .then((fastRes) => {
        if (controller.signal.aborted || aiResolved) return;
        recordTelemetryCache(payload.city, fastRes.telemetry);
        setSubmittedRequest(payload);
        setData(fastRes);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
      })
      .finally(() => {
        if (abortRef.current === controller) {
          setIsTelemetryLoading(false);
        }
      });

    // Stage 2: Full Gemini AI Synthesis in parallel
    postJsonApi("/api/plan", payload, controller.signal)
      .then((aiRes) => {
        if (controller.signal.aborted) return;
        aiResolved = true;
        recordTelemetryCache(payload.city, aiRes.telemetry);
        cacheRef.current.set(key, aiRes);
        setSubmittedRequest(payload);
        setData(aiRes);
        setErrorMsg(null);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Unable to reach VayuKavach backend. Check your connection and retry."
        );
      })
      .finally(() => {
        if (abortRef.current === controller) {
          setIsTelemetryLoading(false);
          setIsAiRefining(false);
        }
      });
  };

  useEffect(() => {
    const controller = new AbortController();
    abortRef.current = controller;
    const defaultKey = JSON.stringify(DEFAULT_PRESET.payload);
    let aiDone = false;

    postJsonApi("/api/telemetry", DEFAULT_PRESET.payload, controller.signal)
      .then((fastRes) => {
        if (controller.signal.aborted || aiDone) return;
        recordTelemetryCache(DEFAULT_PRESET.payload.city, fastRes.telemetry);
        setData(fastRes);
      })
      .catch(() => {
        // Keep SSR initial snapshot if offline
      });

    postJsonApi("/api/plan", DEFAULT_PRESET.payload, controller.signal)
      .then((aiRes) => {
        if (controller.signal.aborted) return;
        aiDone = true;
        recordTelemetryCache(DEFAULT_PRESET.payload.city, aiRes.telemetry);
        cacheRef.current.set(defaultKey, aiRes);
        setData(aiRes);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Live update failed; showing calibrated local shield."
        );
      })
      .finally(() => {
        if (abortRef.current === controller) {
          setIsAiRefining(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, []);

  const loadOrFetchPlan = (payload: PlanRequest, nextLevers = activeLevers) => {
    const key = JSON.stringify(payload);
    const cached = cacheRef.current.get(key);
    if (cached) {
      abortRef.current?.abort();
      setIsTelemetryLoading(false);
      setIsAiRefining(false);
      setErrorMsg(null);
      setSubmittedRequest(payload);
      setData(cached);
      return;
    }

    const normCity = payload.city.trim().toLowerCase();
    const cachedTelemetry =
      telemetryCacheRef.current.get(normCity) ??
      (normCity === data.telemetry.city.trim().toLowerCase() ||
      normCity === data.telemetry.resolvedName.trim().toLowerCase()
        ? data.telemetry
        : undefined);

    if (cachedTelemetry) {
      // Update Hero, Dome, Simulator, Chart AND Action Plan synchronously at 0ms
      const instantImpact = computeImpactSummary(
        cachedTelemetry,
        payload,
        nextLevers
      );
      const { plan: previewPlan, audit: previewAudit } = buildInstantPreviewPlan(
        cachedTelemetry,
        payload,
        instantImpact
      );
      setSubmittedRequest(payload);
      setData({
        telemetry: cachedTelemetry,
        impact: instantImpact,
        plan: previewPlan,
        audit: previewAudit,
      });
      runAiPlanOnly(payload, key);
      return;
    }

    runDualStageFetch(payload, key);
  };

  const handleSelectPreset = (preset: HouseholdPreset) => {
    setLocateError(null);
    setActivePresetId(preset.id);
    setFormState(preset.payload);
    setSubmittedRequest(preset.payload);
    setActiveLevers(DEFAULT_ACTIVE_LEVERS);
    loadOrFetchPlan(preset.payload, DEFAULT_ACTIVE_LEVERS);
  };

  const handleLocateMe = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocateError("GPS location is unavailable in this browser; enter a city name.");
      return;
    }

    setIsLocating(true);
    setLocateError(null);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch(
            `/api/locate?lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`
          );
          const json = (await res.json()) as { city?: string; error?: string };
          if (!res.ok || !json.city) {
            setLocateError(json.error || "Unable to match city from GPS.");
            setIsLocating(false);
            return;
          }
          const nextPayload: PlanRequest = { ...formState, city: json.city };
          setActivePresetId("custom");
          setFormState(nextPayload);
          setActiveLevers(DEFAULT_ACTIVE_LEVERS);
          setIsLocating(false);
          loadOrFetchPlan(nextPayload, DEFAULT_ACTIVE_LEVERS);
        } catch {
          setLocateError("Location service unreachable; enter city manually.");
          setIsLocating(false);
        }
      },
      () => {
        setLocateError("Location permission denied; pick a preset or enter a city.");
        setIsLocating(false);
      },
      { timeout: 6000, maximumAge: 300000 }
    );
  };

  const handleChangeForm = (next: PlanRequest, immediate = false) => {
    setActivePresetId("custom");
    setLocateError(null);
    setFormState(next);
    if (immediate) {
      setSubmittedRequest(next);
      loadOrFetchPlan(next, activeLevers);
    }
  };

  const handleSubmitPlan = (payload: PlanRequest) => {
    setLocateError(null);
    setActiveLevers(DEFAULT_ACTIVE_LEVERS);
    loadOrFetchPlan(payload, DEFAULT_ACTIVE_LEVERS);
  };

  const handleToggleLever = (key: LeverKey) => {
    setActiveLevers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const isDirty = useMemo(
    () => JSON.stringify(formState) !== JSON.stringify(submittedRequest),
    [formState, submittedRequest]
  );

  const liveImpact = useMemo(
    () => computeImpactSummary(data.telemetry, submittedRequest, activeLevers),
    [data.telemetry, submittedRequest, activeLevers]
  );

  const hourlySeries = useMemo(
    () =>
      computeHourlyDoseComparison(
        data.telemetry,
        submittedRequest,
        activeLevers
      ),
    [data.telemetry, submittedRequest, activeLevers]
  );

  return (
    <ScrollParallaxProvider>
      <div className="min-h-dvh w-full">
        <a
          href="#main-content"
          className="vk-focusable sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-[var(--accent-primary)] focus:px-3 py-2 focus:text-xs focus:font-semibold focus:text-[var(--text-on-accent)]"
        >
          Skip to main content
        </a>
        {/* Frosted Sticky Masthead */}
        <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 backdrop-blur-md">
          <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                aria-hidden="true"
              >
                <svg width="26" height="26" viewBox="0 0 28 28" fill="none">
                  <path
                    d="M14 2.5L23.5 6.3V13.3C23.5 19 19.4 23.7 14 25.5C8.6 23.7 4.5 19 4.5 13.3V6.3L14 2.5Z"
                    stroke="var(--accent-primary)"
                    strokeWidth="1.9"
                    fill="var(--accent-surface)"
                    fillOpacity="0.45"
                  />
                  <path
                    d="M8.5 12.5C10.5 10.6 12.6 10.6 14.5 12.2C16.2 13.6 18 13.6 19.7 11.9"
                    stroke="var(--accent-primary)"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    pathLength={1}
                    className="vk-logo-stream"
                  />
                  <path
                    d="M9.5 16.5C11.2 15 12.9 15 14.6 16.3C16.1 17.5 17.6 17.5 19 16"
                    stroke={data.telemetry.cpcb.colorHex}
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    pathLength={1}
                    className="vk-logo-stream-delay"
                  />
                </svg>
              </div>
              <div>
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-[var(--text-primary)]">
                  VayuKavach: Urban Air Quality Assistant
                </h1>
                <p className="text-xs text-[var(--text-secondary)]">
                  Indian Winter Smog Telemetry &amp; Household Dose Shield
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-3 py-1 text-xs font-medium text-[var(--text-primary)] tabular-nums">
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: data.telemetry.cpcb.colorHex }}
                aria-hidden="true"
              />
              {isAiRefining
                ? "Updating household briefing..."
                : `${data.telemetry.resolvedName}: AQI ${data.telemetry.cpcb.naqi}`}
            </span>
          </div>
          <ScrollProgressBar />
        </header>

        <main id="main-content" className="w-full">
          {/* Command Bar right at the top cleanly */}
          <PresetBar
            activePresetId={activePresetId}
            formState={formState}
            isDirty={isDirty}
            isLoading={isTelemetryLoading}
            isLocating={isLocating}
            locateError={locateError}
            onSelectPreset={handleSelectPreset}
            onLocateMe={handleLocateMe}
            onChangeForm={handleChangeForm}
            onSubmitPlan={handleSubmitPlan}
          />

          {errorMsg && (
            <div className="mx-auto max-w-[1360px] px-4 pt-4 sm:px-6 lg:px-8">
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-surface)] px-4 py-3 text-sm font-medium text-[var(--danger-text)]"
              >
                <span>{errorMsg}</span>
                <button
                  type="button"
                  onClick={() => handleSubmitPlan(submittedRequest)}
                  className="vk-btn vk-focusable rounded-lg border border-[var(--danger-border)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-semibold text-[var(--danger-text)]"
                >
                  Retry Live Update
                </button>
              </div>
            </div>
          )}

          {/* Full-Bleed Architectural Hero Stage */}
          <AtmosphericHero3D
            telemetry={data.telemetry}
            impact={liveImpact}
            request={submittedRequest}
            activeLevers={activeLevers}
            selectedHourOfDay={selectedHourOfDay}
          />

          {/* 1. Unified Telemetry Instrument Ledger */}
          <TelemetryStrip telemetry={data.telemetry} />

          {/* 2. Tonal Band: Interactive Exposure Curve & 0ms Habit Simulator */}
          <section
            aria-label="Step 2: Exposure Curve and Interactive Habit Simulator"
            className="vk-band-muted py-10 sm:py-12"
          >
            <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
                  When Air Is Safest &amp; Habit Simulator
                </h2>
                <span className="text-xs text-[var(--text-secondary)]">
                  Toggle daily habits on the right to see your exposure drop live
                </span>
              </div>

              <DoseCompareSlider
                baselineUg={liveImpact.baselineDailyInhaledUg}
                protectedUg={liveImpact.protectedDailyInhaledUg}
                baselineCigs={liveImpact.baselineCigarettesPerDay}
                protectedCigs={liveImpact.protectedCigarettesPerDay}
                reductionPct={liveImpact.doseReductionPct}
                city={data.telemetry.resolvedName}
                microenvironments={liveImpact.microenvironments}
              />

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="lg:col-span-7 min-w-0">
                  <HourlyChart
                    data={hourlySeries}
                    safeWindow={data.telemetry.safeWindow}
                    selectedHourOfDay={selectedHourOfDay}
                    onHoverHour={setSelectedHourOfDay}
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
              </div>
            </div>
          </section>

          {/* 3. Asymmetric 4/8 Action Plan Workspace */}
          <ActionChecklist
            key={`${data.telemetry.resolvedName}-${data.telemetry.fetchedAtIso}-${data.audit.mode}`}
            plan={data.plan}
            hasPurifier={submittedRequest.hasPurifier}
            auditMode={data.audit.mode}
            isAiRefining={isAiRefining}
          />

          {/* Contextual Follow-Up Assistant Band */}
          <FollowUpCard
            key={`followup-${data.telemetry.resolvedName}-${data.telemetry.fetchedAtIso}`}
            formState={submittedRequest}
            resolvedCity={data.telemetry.resolvedName}
          />

          {/* Transparent Audit Drawer Footer */}
          <AuditDrawer
            telemetry={data.telemetry}
            impact={liveImpact}
            audit={data.audit}
          />
        </main>
      </div>
    </ScrollParallaxProvider>
  );
}
