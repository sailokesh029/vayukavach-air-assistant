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
import { useGeolocationCity } from "./useGeolocationCity";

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
  const [formState, setFormState] = useState<PlanRequest>(DEFAULT_PRESET.payload);
  const [submittedRequest, setSubmittedRequest] = useState<PlanRequest>(
    DEFAULT_PRESET.payload
  );
  const [activeLevers, setActiveLevers] =
    useState<ActiveLevers>(DEFAULT_ACTIVE_LEVERS);
  const [data, setData] = useState<PlanApiResponse>(initialData);
  const [isTelemetryLoading, setIsTelemetryLoading] = useState(false);
  const [isAiRefining, setIsAiRefining] = useState(true);
  const [selectedHourOfDay, setSelectedHourOfDay] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const cacheRef = useRef<Map<string, PlanApiResponse>>(new Map());
  const telemetryCacheRef = useRef<Map<string, CityTelemetry>>(new Map());

  const fetchPlanEndpoint = useCallback(
    async (
      payload: PlanRequest,
      key: string,
      controller: AbortController,
      syncSubmitted: boolean,
      fallbackMsg: string
    ) => {
      try {
        const aiRes = await postJsonApi("/api/plan", payload, controller.signal);
        if (controller.signal.aborted) return;
        recordTelemetryAliases(telemetryCacheRef.current, payload.city, aiRes.telemetry);
        setBoundedCache(cacheRef.current, key, aiRes);
        if (syncSubmitted) setSubmittedRequest(payload);
        setData(aiRes);
        setErrorMsg(null);
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setErrorMsg(extractSafeFetchError(err, fallbackMsg));
      } finally {
        if (abortRef.current === controller) {
          setIsTelemetryLoading(false);
          setIsAiRefining(false);
        }
      }
    },
    []
  );

  const fetchTelemetryPreview = useCallback(
    async (payload: PlanRequest, controller: AbortController, syncSubmitted: boolean) => {
      try {
        const fastRes = await postJsonApi("/api/telemetry", payload, controller.signal);
        if (controller.signal.aborted) return;
        recordTelemetryAliases(telemetryCacheRef.current, payload.city, fastRes.telemetry);
        if (syncSubmitted) setSubmittedRequest(payload);
        setData((prev) =>
          prev.audit.mode === "gemini-live" &&
          normalizeCityKey(prev.telemetry.city) === normalizeCityKey(payload.city)
            ? prev
            : fastRes
        );
      } catch {
        // Retain SSR or cached snapshot while live plan settles
      } finally {
        if (abortRef.current === controller) setIsTelemetryLoading(false);
      }
    },
    []
  );

  const startDualStageRequests = useCallback(
    (payload: PlanRequest, key: string) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      void fetchPlanEndpoint(
        payload,
        key,
        controller,
        true,
        "Unable to reach VayuKavach backend. Check your connection and retry."
      );
      void fetchTelemetryPreview(payload, controller, true);
    },
    [fetchPlanEndpoint, fetchTelemetryPreview]
  );

  useEffect(() => {
    const controller = new AbortController();
    abortRef.current = controller;
    const defaultKey = JSON.stringify(DEFAULT_PRESET.payload);

    const runInitialSync = async () => {
      await Promise.allSettled([
        fetchTelemetryPreview(DEFAULT_PRESET.payload, controller, false),
        fetchPlanEndpoint(
          DEFAULT_PRESET.payload,
          defaultKey,
          controller,
          true,
          "Live update failed; showing calibrated local shield."
        ),
      ]);
    };

    void runInitialSync();
    return () => controller.abort();
  }, [fetchPlanEndpoint, fetchTelemetryPreview]);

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
        const instantImpact = computeImpactSummary(cachedTelemetry, payload, nextLevers);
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
        abortRef.current?.abort();
        const controller = new AbortController();
        abortRef.current = controller;
        setIsTelemetryLoading(false);
        setIsAiRefining(true);
        setErrorMsg(null);
        void fetchPlanEndpoint(
          payload,
          key,
          controller,
          false,
          "Unable to reach VayuKavach backend. Check your connection and retry."
        );
        return;
      }

      setIsTelemetryLoading(true);
      setIsAiRefining(true);
      setErrorMsg(null);
      startDualStageRequests(payload, key);
    },
    [data.telemetry, fetchPlanEndpoint, startDualStageRequests]
  );

  const handleCityResolved = useCallback(
    (city: string) => {
      const nextPayload: PlanRequest = { ...formState, city };
      setActivePresetId("custom");
      setFormState(nextPayload);
      setActiveLevers(DEFAULT_ACTIVE_LEVERS);
      loadOrFetchPlan(nextPayload, DEFAULT_ACTIVE_LEVERS);
    },
    [formState, loadOrFetchPlan]
  );

  const { isLocating, locateError, setLocateError, locateCurrentCity } =
    useGeolocationCity(handleCityResolved);

  const handleSelectPreset = useCallback(
    (preset: HouseholdPreset) => {
      setLocateError(null);
      setActivePresetId(preset.id);
      setFormState(preset.payload);
      setSubmittedRequest(preset.payload);
      setActiveLevers(DEFAULT_ACTIVE_LEVERS);
      loadOrFetchPlan(preset.payload, DEFAULT_ACTIVE_LEVERS);
    },
    [loadOrFetchPlan, setLocateError]
  );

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
    [activeLevers, loadOrFetchPlan, setLocateError]
  );

  const handleSubmitPlan = useCallback(
    (payload: PlanRequest) => {
      setLocateError(null);
      setActiveLevers(DEFAULT_ACTIVE_LEVERS);
      loadOrFetchPlan(payload, DEFAULT_ACTIVE_LEVERS);
    },
    [loadOrFetchPlan, setLocateError]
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
    () => computeHourlyDoseComparison(data.telemetry, submittedRequest, activeLevers),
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
    handleLocateMe: locateCurrentCity,
    handleChangeForm,
    handleSubmitPlan,
    handleToggleLever,
  };
}
