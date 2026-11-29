import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import HomePage from "@/app/page";
import GlobalError from "@/app/error";
import { ActionChecklist } from "@/components/ActionChecklist";
import { AtmosphericHero3D } from "@/components/AtmosphericHero3D";
import { AuditDrawer } from "@/components/AuditDrawer";
import { DoseCompareSlider } from "@/components/DoseCompareSlider";
import { FollowUpCard } from "@/components/FollowUpCard";
import { HourlyChart } from "@/components/HourlyChart";
import { PresetBar } from "@/components/PresetBar";
import { TelemetryStrip } from "@/components/TelemetryStrip";
import { WhatIfSimulator } from "@/components/WhatIfSimulator";
import { computeImpactSummary, DEFAULT_ACTIVE_LEVERS } from "@/lib/impactModel";
import { buildInstantPreviewPlan } from "@/lib/previewPlan";
import { containsForbiddenEquipmentTerm, HOUSEHOLD_PRESETS } from "@/lib/schemas";
import { buildCalibratedFallbackTelemetry } from "@/lib/telemetry";

describe("SSR Page & UI Component Accessibility / Domain Invariant Rendering", () => {
  it("renders HomePage SSR snapshot with skip link, header, main, and footer landmarks", () => {
    const html = renderToStaticMarkup(<HomePage />);

    expect(html).toContain('href="#main-content"');
    expect(html).toContain("<header");
    expect(html).toContain('id="main-content"');
    expect(html).toContain("<footer");
    expect(html).toContain("VayuKavach: Urban Air Quality Assistant");
    expect(html).toContain("GRAP Stage");
  });

  it("renders GlobalError recovery UI cleanly", () => {
    const html = renderToStaticMarkup(
      <GlobalError error={new Error("Simulated failure")} reset={() => {}} />
    );

    expect(html).toContain("Telemetry Dashboard Interrupted");
    expect(html).toContain("Simulated failure");
    expect(html).toContain("Reset Dashboard");
  });

  it("renders ActionChecklist with WAI-ARIA tab controls and Zero-Equipment guarantee", () => {
    const request = HOUSEHOLD_PRESETS[1].payload; // Hyderabad, hasPurifier: false
    const telemetry = buildCalibratedFallbackTelemetry("Hyderabad", "ssr-test");
    const impact = computeImpactSummary(telemetry, request, DEFAULT_ACTIVE_LEVERS);
    const { plan, audit } = buildInstantPreviewPlan(telemetry, request, impact);

    const html = renderToStaticMarkup(
      <ActionChecklist
        plan={plan}
        hasPurifier={request.hasPurifier}
        auditMode={audit.mode}
      />
    );

    expect(html).toContain('role="tablist"');
    expect(html).toContain('aria-controls="vk-tabpanel-routine"');
    expect(html).toContain('aria-labelledby="vk-tab-routine"');
    expect(containsForbiddenEquipmentTerm(html)).toBe(false);
    expect(html).not.toMatch(/\bGRAP Stage\b/i);
  });

  it("renders Hero, TelemetryStrip, Chart, Simulator, DoseCompareSlider, PresetBar, FollowUpCard, and AuditDrawer cleanly", () => {
    const request = HOUSEHOLD_PRESETS[0].payload;
    const telemetry = buildCalibratedFallbackTelemetry("Delhi", "ssr-test");
    const impact = computeImpactSummary(telemetry, request, DEFAULT_ACTIVE_LEVERS);
    const { audit } = buildInstantPreviewPlan(telemetry, request, impact);

    const heroHtml = renderToStaticMarkup(
      <AtmosphericHero3D
        telemetry={telemetry}
        impact={impact}
        request={request}
        activeLevers={DEFAULT_ACTIVE_LEVERS}
      />
    );
    expect(heroHtml).toContain("Daily smog shield for Indian families");

    const stripHtml = renderToStaticMarkup(<TelemetryStrip telemetry={telemetry} />);
    expect(stripHtml).toContain("Delhi");
    expect(stripHtml).toContain("GRAP Stage");

    const sliderHtml = renderToStaticMarkup(
      <DoseCompareSlider
        baselineUg={impact.baselineDailyInhaledUg}
        protectedUg={impact.protectedDailyInhaledUg}
        baselineCigs={impact.baselineCigarettesPerDay}
        protectedCigs={impact.protectedCigarettesPerDay}
        reductionPct={impact.doseReductionPct}
        city={telemetry.resolvedName}
        microenvironments={impact.microenvironments}
      />
    );
    expect(sliderHtml).toContain("Routine follow-through");
    expect(sliderHtml).toContain("aria-valuetext=");

    const simHtml = renderToStaticMarkup(
      <WhatIfSimulator
        hasPurifier={request.hasPurifier}
        commuteMode={request.commuteMode}
        activeLevers={DEFAULT_ACTIVE_LEVERS}
        impact={impact}
        onToggleLever={() => {}}
      />
    );
    expect(simHtml).toContain("What-If Impact Simulator");

    const presetHtml = renderToStaticMarkup(
      <PresetBar
        activePresetId="delhi-ncr"
        formState={request}
        isDirty={false}
        isLoading={false}
        isLocating={false}
        locateError={null}
        onSelectPreset={() => {}}
        onLocateMe={() => {}}
        onChangeForm={() => {}}
        onSubmitPlan={() => {}}
      />
    );
    expect(presetHtml).toContain('aria-controls="vk-customize-home-form"');

    const chartHtml = renderToStaticMarkup(
      <HourlyChart data={[]} safeWindow={telemetry.safeWindow} />
    );
    expect(chartHtml).toContain("24-Hour Exposure");

    const followHtml = renderToStaticMarkup(
      <FollowUpCard formState={request} resolvedCity="Delhi" />
    );
    expect(followHtml).toContain("Ask a Follow-Up (Delhi)");

    const auditHtml = renderToStaticMarkup(
      <AuditDrawer telemetry={telemetry} impact={impact} audit={audit} />
    );
    expect(auditHtml).toContain('aria-controls="vk-audit-drawer-panel"');
  });
});
