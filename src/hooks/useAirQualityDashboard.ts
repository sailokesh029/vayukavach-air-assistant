"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  HOUSEHOLD_PRESETS,
  type GeminiPlan,
  type HouseholdPreset,
  type PlanRequest,
} from "@/lib/schemas";
import type { CityTelemetry } from "@/lib/telemetryTypes";
import {
  computeHourlyDoseComparison,
  computeImpactSummary,
  DEFAULT_ACTIVE_LEVERS,
  type ActiveLevers,
  type ImpactSummary,
  type LeverKey,
} from "@/lib/impactModel";
import {
  buildInstantPreviewPlan,
  type GeminiAuditMetadata,
} from "@/lib/previewPlan";
import {
  extractSafeFetchError,
  normalizeCityKey,
  postJsonApi,
  recordTelemetryAliases,
  setBoundedCache,
} from "./dashboardApi";

export interface PlanApiResponse {
  telemetry: CityTelemetry;
  impact: ImpactSummary;
  plan: GeminiPlan;
  audit: GeminiAuditMetadata;
}

const DEFAULT_PRESET = HOUSEHOLD_PRESETS[0];

/**
 * Manages dashboard state, bounded response caching, dual-stage telemetry + AI
 * fetching, geolocation resolution, and instant impact/lever recalculation.
 */
export function useAirQualityDashboard(initialData: PlanApiResponse) {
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
  const [isTelemetryLoading, setIsTelemetryLoading] = useState(false);
  const [isAiRefining, setIsAiRefining] = useState(true);
  const [isLocating, setIsLocating] = useState(false);
  const [locateError, setLocateError] = useState<string | null>(null);
  const [selectedHourOfDay, setSelectedHourOfDay] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const cacheRef = useRef<Map<string, PlanApiResponse>>(new Map());
  const telemetryCacheRef = useRef<Map<string, CityTelemetry>>(new Map());

  const startDualStageRequests = useCallback(
    (payload: PlanRequest, key: string, offlineFallbackNote?: string) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      let aiResolved = false;

      postJsonApi("/api/telemetry", payload, controller.signal)
        .then((fastRes) => {
          if (controller.signal.aborted || aiResolved) return;
          recordTelemetryAliases(
            telemetryCacheRef.current,
            payload.city,
            fastRes.telemetry
          );
          setSubmittedRequest(payload);
          setData(fastRes);
        })
        .catch(() => {
          // Retain current/SSR snapshot while Stage 2 resolves
        })
        .finally(() => {
          if (abortRef.current === controller) {
            setIsTelemetryLoading(false);
          }
        });

      postJsonApi("/api/plan", payload, controller.signal)
        .then((aiRes) => {
          if (controller.signal.aborted) return;
          aiResolved = true;
          recordTelemetryAliases(
            telemetryCacheRef.current,
            payload.city,
            aiRes.telemetry
          );
          setBoundedCache(cacheRef.current, key, aiRes);
          setSubmittedRequest(payload);
          setData(aiRes);
          setErrorMsg(null);
        })
        .catch((err: unknown) => {
          if (err instanceof DOMException && err.name === "AbortError") return;
          setErrorMsg(
            extractSafeFetchError(
              err,
              offlineFallbackNote ??
                "Unable to reach VayuKavach backend. Check your connection and retry."
            )
          );
        })
        .finally(() => {
          if (abortRef.current === controller) {
            setIsTelemetryLoading(false);
            setIsAiRefining(false);
          }
        });

      return controller;
    },
    []
  );

  const runAiPlanOnly = useCallback((payload: PlanRequest, key: string) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsTelemetryLoading(false);
    setIsAiRefining(true);
    setErrorMsg(null);

    postJsonApi("/api/plan", payload, controller.signal)
      .then((aiRes) => {
        if (controller.signal.aborted) return;
        recordTelemetryAliases(
          telemetryCacheRef.current,
          payload.city,
          aiRes.telemetry
        );
        setBoundedCache(cacheRef.current, key, aiRes);
        setData(aiRes);
        setErrorMsg(null);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setErrorMsg(
          extractSafeFetchError(
            err,
            "Unable to reach VayuKavach backend. Check your connection and retry."
          )
        );
      })
      .finally(() => {
        if (abortRef.current === controller) {
          setIsAiRefining(false);
        }
      });
  }, []);

  useEffect(() => {
    const defaultKey = JSON.stringify(DEFAULT_PRESET.payload);
    const controller = startDualStageRequests(
      DEFAULT_PRESET.payload,
      defaultKey,
      "Live update failed; showing calibrated local shield."
    );
    return () => controller.abort();
  }, [startDualStageRequests]);

  const loadOrFetchPlan = useCallback(
    (payload: PlanRequest, nextLevers: ActiveLevers) => {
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

      const normCity = normalizeCityKey(payload.city);
      const cachedTelemetry =
        telemetryCacheRef.current.get(normCity) ??
        (normCity === normalizeCityKey(data.telemetry.city) ||
        normCity === normalizeCityKey(data.telemetry.resolvedName)
          ? data.telemetry
          : undefined);

      if (cachedTelemetry) {
        const instantImpact = computeImpactSummary(
          cachedTelemetry,
          payload,
          nextLevers
        );
        const { plan: previewPlan, audit: previewAudit } =
          buildInstantPreviewPlan(cachedTelemetry, payload, instantImpact);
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

      setIsTelemetryLoading(true);
      setIsAiRefining(true);
      setErrorMsg(null);
      startDualStageRequests(payload, key);
    },
    [data.telemetry, runAiPlanOnly, startDualStageRequests]
  );

  const handleSelectPreset = useCallback(
    (preset: HouseholdPreset) => {
      setLocateError(null);
      setActivePresetId(preset.id);
      setFormState(preset.payload);
      setSubmittedRequest(preset.payload);
      setActiveLevers(DEFAULT_ACTIVE_LEVERS);
      loadOrFetchPlan(preset.payload, DEFAULT_ACTIVE_LEVERS);
    },
    [loadOrFetchPlan]
  );

  const handleLocateMe = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocateError(
        "GPS location is unavailable in this browser; enter a city name."
      );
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
        setLocateError(
          "Location permission denied; pick a preset or enter a city."
        );
        setIsLocating(false);
      },
      { timeout: 6000, maximumAge: 300000 }
    );
  }, [formState, loadOrFetchPlan]);

  const handleChangeForm = useCallback(
    (next: PlanRequest, immediate = false) => {
      setActivePresetId("custom");
      setLocateError(null);
      setFormState(next);
      if (immediate) {
        setSubmittedRequest(next);
        loadOrFetchPlan(next, activeLevers);
      }
    },
    [activeLevers, loadOrFetchPlan]
  );

  const handleSubmitPlan = useCallback(
    (payload: PlanRequest) => {
      setLocateError(null);
      setActiveLevers(DEFAULT_ACTIVE_LEVERS);
      loadOrFetchPlan(payload, DEFAULT_ACTIVE_LEVERS);
    },
    [loadOrFetchPlan]
  );

  const handleToggleLever = useCallback((key: LeverKey) => {
    setActiveLevers((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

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

  return {
    activePresetId,
    formState,
    submittedRequest,
    activeLevers,
    data,
    liveImpact,
    hourlySeries,
    isDirty,
    isTelemetryLoading,
    isAiRefining,
    isLocating,
    locateError,
    selectedHourOfDay,
    errorMsg,
    setSelectedHourOfDay,
    handleSelectPreset,
    handleLocateMe,
    handleChangeForm,
    handleSubmitPlan,
    handleToggleLever,
  };
}
