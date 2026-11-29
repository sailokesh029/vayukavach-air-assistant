"use client";

import {
  useAirQualityDashboard,
  type PlanApiResponse,
} from "@/hooks/useAirQualityDashboard";
import { ActionChecklist } from "@/components/ActionChecklist";
import { AtmosphericHero3D } from "@/components/AtmosphericHero3D";
import { AuditDrawer } from "@/components/AuditDrawer";
import { DoseCompareSlider } from "@/components/DoseCompareSlider";
import { FollowUpCard } from "@/components/FollowUpCard";
import { HourlyChart } from "@/components/HourlyChart";
import { ScrollProgressBar } from "@/components/MotionPrimitives";
import { PresetBar } from "@/components/PresetBar";
import { TelemetryStrip } from "@/components/TelemetryStrip";
import { WhatIfSimulator } from "@/components/WhatIfSimulator";

export type { PlanApiResponse };

/**
 * Top-level client shell coordinating city preset selection, live CPCB NAQI
 * telemetry, interactive dose simulation, 3D smog dome, and AI household plans.
 */
export function VayuKavachDashboard({
  initialData,
}: {
  initialData: PlanApiResponse;
}) {
  const {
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
  } = useAirQualityDashboard(initialData);

  return (
    <div className="min-h-dvh w-full">
      <a
        href="#main-content"
        className="vk-focusable sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-[var(--accent-primary)] focus:px-3 py-2 focus:text-xs focus:font-semibold focus:text-[var(--text-on-accent)]"
      >
        Skip to main content
      </a>

      {/* Sticky Masthead */}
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

          <span
            role="status"
            aria-live="polite"
            className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-3 py-1 text-xs font-medium text-[var(--text-primary)] tabular-nums"
          >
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

        <AtmosphericHero3D
          telemetry={data.telemetry}
          impact={liveImpact}
          request={submittedRequest}
          activeLevers={activeLevers}
          selectedHourOfDay={selectedHourOfDay}
        />

        <TelemetryStrip telemetry={data.telemetry} />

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

        <ActionChecklist
          key={`${data.telemetry.resolvedName}-${data.telemetry.fetchedAtIso}-${data.audit.mode}`}
          plan={data.plan}
          hasPurifier={submittedRequest.hasPurifier}
          auditMode={data.audit.mode}
          isAiRefining={isAiRefining}
        />

        <FollowUpCard
          key={`followup-${data.telemetry.resolvedName}-${data.telemetry.fetchedAtIso}`}
          formState={submittedRequest}
          resolvedCity={data.telemetry.resolvedName}
        />
      </main>

      <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/45">
        <AuditDrawer
          telemetry={data.telemetry}
          impact={liveImpact}
          audit={data.audit}
        />
      </footer>
    </div>
  );
}
