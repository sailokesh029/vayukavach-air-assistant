// @vitest-environment jsdom
import { cloneElement, isValidElement, type ReactNode } from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("recharts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("recharts")>();
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactNode }) => (
      <div style={{ width: 640, height: 220 }}>
        {isValidElement<{ width?: number; height?: number }>(children)
          ? cloneElement(children, { width: 640, height: 220 })
          : children}
      </div>
    ),
  };
});
import axe from "axe-core";
import { ActionChecklist } from "@/components/ActionChecklist";
import { AtmosphericHero3D } from "@/components/AtmosphericHero3D";
import { AuditDrawer } from "@/components/AuditDrawer";
import { DoseCompareSlider } from "@/components/DoseCompareSlider";
import { FollowUpCard } from "@/components/FollowUpCard";
import { HourlyChartPlot } from "@/components/HourlyChartPlot";
import { PresetBar } from "@/components/PresetBar";
import { VayuKavachDashboard } from "@/components/VayuKavachDashboard";
import { getCpcbCategoryMeta } from "@/lib/cpcb";
import {
  computeHourlyDoseComparison,
  computeImpactSummary,
  DEFAULT_ACTIVE_LEVERS,
} from "@/lib/impactModel";
import { buildInstantPreviewPlan } from "@/lib/previewPlan";
import { HOUSEHOLD_PRESETS } from "@/lib/schemas";
import { buildCalibratedFallbackTelemetry } from "@/lib/telemetry";

class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

describe("Interactive React DOM & Keyboard Workflows", () => {
  beforeEach(() => {
    vi.stubGlobal("ResizeObserver", MockResizeObserver);
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockImplementation((query: string) => ({
        matches: query.includes("prefers-reduced-motion"),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }))
    );
    const grad = { addColorStop: vi.fn() };
    const ctx2d = {
      setTransform: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      beginPath: vi.fn(),
      closePath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      quadraticCurveTo: vi.fn(),
      bezierCurveTo: vi.fn(),
      arc: vi.fn(),
      ellipse: vi.fn(),
      rect: vi.fn(),
      roundRect: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      clip: vi.fn(),
      clearRect: vi.fn(),
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
      fillText: vi.fn(),
      strokeText: vi.fn(),
      measureText: vi.fn(() => ({ width: 42 })),
      setLineDash: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      scale: vi.fn(),
      createLinearGradient: vi.fn(() => grad),
      createRadialGradient: vi.fn(() => grad),
    } as unknown as CanvasRenderingContext2D;
    HTMLCanvasElement.prototype.getContext = vi.fn(
      () => ctx2d
    ) as unknown as typeof HTMLCanvasElement.prototype.getContext;
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("supports keyboard navigation and checklist completion in ActionChecklist", () => {
    const request = HOUSEHOLD_PRESETS[0].payload;
    const telemetry = buildCalibratedFallbackTelemetry("Delhi", "dom-test");
    const impact = computeImpactSummary(telemetry, request, DEFAULT_ACTIVE_LEVERS);
    const { plan, audit } = buildInstantPreviewPlan(telemetry, request, impact);

    render(
      <ActionChecklist
        plan={plan}
        hasPurifier={request.hasPurifier}
        auditMode={audit.mode}
      />
    );

    const routineTab = screen.getByRole("tab", { name: /Daily Routine/i });
    const familyTab = screen.getByRole("tab", { name: /Family Risk Guide/i });
    const roomsTab = screen.getByRole("tab", { name: /Room-by-Room Hacks/i });
    const tablist = screen.getByRole("tablist", { name: /Action plan views/i });

    expect(routineTab.getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(tablist, { key: "ArrowRight" });
    expect(familyTab.getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tabpanel")).toBeTruthy();

    fireEvent.keyDown(tablist, { key: "End" });
    expect(roomsTab.getAttribute("aria-selected")).toBe("true");

    fireEvent.keyDown(tablist, { key: "Home" });
    expect(routineTab.getAttribute("aria-selected")).toBe("true");

    const checkboxes = screen.getAllByRole("checkbox");
    fireEvent.click(checkboxes[0]);
    const progress = screen.getByRole("progressbar", {
      name: /Daily checklist completion/i,
    });
    expect(progress.getAttribute("aria-valuenow")).toBe("1");
  });

  it("updates inhaled lung dose and zone highlight state in DoseCompareSlider", () => {
    const request = HOUSEHOLD_PRESETS[0].payload;
    const telemetry = buildCalibratedFallbackTelemetry("Delhi", "dom-test");
    const impact = computeImpactSummary(telemetry, request, DEFAULT_ACTIVE_LEVERS);

    render(
      <DoseCompareSlider
        baselineUg={impact.baselineDailyInhaledUg}
        protectedUg={impact.protectedDailyInhaledUg}
        baselineCigs={impact.baselineCigarettesPerDay}
        protectedCigs={impact.protectedCigarettesPerDay}
        reductionPct={impact.doseReductionPct}
        city="Delhi"
        microenvironments={impact.microenvironments}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "0%" }));
    expect(screen.getByText(/No Precautions Active \(0%\)/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "50%" }));
    expect(screen.getByText(/At 50% Follow-Through/i)).toBeTruthy();

    const zoneBtn = screen.getByRole("button", { name: /Kitchen & Tadka/i });
    fireEvent.click(zoneBtn);
    expect(zoneBtn.getAttribute("aria-pressed")).toBe("true");
  });

  it("expands Customize Home form, toggles AuditDrawer, and handles FollowUpCard submission", async () => {
    const request = HOUSEHOLD_PRESETS[0].payload;
    const telemetry = buildCalibratedFallbackTelemetry("Delhi", "dom-test");
    const impact = computeImpactSummary(telemetry, request, DEFAULT_ACTIVE_LEVERS);
    const { audit } = buildInstantPreviewPlan(telemetry, request, impact);
    const onSubmitPlan = vi.fn();
    const onChangeForm = vi.fn();
    const onLocateMe = vi.fn();

    render(
      <>
        <PresetBar
          activePresetId="delhi-ncr"
          formState={request}
          isDirty={false}
          isLoading={false}
          isLocating={false}
          locateError={null}
          onSelectPreset={vi.fn()}
          onLocateMe={onLocateMe}
          onChangeForm={onChangeForm}
          onSubmitPlan={onSubmitPlan}
        />
        <AuditDrawer telemetry={telemetry} impact={impact} audit={audit} />
        <FollowUpCard formState={request} resolvedCity="Delhi" />
      </>
    );

    // Quick-toggle pills + GPS trigger
    fireEvent.click(screen.getByRole("button", { name: /Induction/i }));
    fireEvent.click(screen.getByRole("button", { name: /Purifier/i }));
    fireEvent.click(screen.getByRole("button", { name: /Agarbatti/i }));
    fireEvent.click(screen.getByRole("button", { name: "Schoolchild" }));
    fireEvent.click(screen.getByRole("button", { name: /Near Me/i }));
    expect(onChangeForm).toHaveBeenCalled();
    expect(onLocateMe).toHaveBeenCalledTimes(1);

    const customBtn = screen.getByRole("button", { name: /Customize Home/i });
    expect(customBtn.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(customBtn);
    expect(customBtn.getAttribute("aria-expanded")).toBe("true");

    fireEvent.change(screen.getByLabelText(/Indian City/i), {
      target: { value: "Jaipur" },
    });
    fireEvent.change(
      screen.getByRole("combobox", { name: /Primary Commute Mode/i }),
      {
        target: { value: "car_recirculate" },
      }
    );
    fireEvent.change(screen.getByLabelText(/Kitchen Fuel & Exhaust/i), {
      target: { value: "electric_induction" },
    });
    fireEvent.click(screen.getByLabelText(/Elder \/ Respiratory/i));
    fireEvent.click(screen.getByLabelText(/Adult Commuter/i));
    fireEvent.click(screen.getByLabelText(/Owns Room Air Purifier/i));
    fireEvent.click(screen.getByLabelText(/Uses Agarbatti \/ Mosquito Coils/i));
    fireEvent.click(screen.getByRole("button", { name: /Apply City/i }));
    expect(onSubmitPlan).toHaveBeenCalledTimes(1);

    const drawerBtn = screen.getByRole("button", { name: /Math & Guardrails/i });
    fireEvent.click(drawerBtn);
    expect(drawerBtn.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText(/Official CPCB NAQI Sub-Index Breakdown/i)).toBeTruthy();

    // Short follow-up validation + valid mocked POST /api/followup
    fireEvent.click(screen.getByRole("button", { name: /Ask Assistant/i }));
    expect(screen.getByRole("alert").textContent).toContain("at least 3 characters");

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            answer: "Wait until the 2 PM safe window for outdoor errands.",
            actionTip: "Keep main doors sealed with a damp cloth.",
            audit,
          }),
          { status: 200 }
        )
      )
    );

    const input = screen.getByLabelText(/Ask a follow-up question/i);
    fireEvent.change(input, { target: { value: "Can I walk at 7 AM?" } });
    fireEvent.click(screen.getByRole("button", { name: /Ask Assistant/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/Wait until the 2 PM safe window for outdoor errands\./i)
      ).toBeTruthy();
    });
  });

  it("switches presets cleanly and toggles levers on VayuKavachDashboard", async () => {
    const request = HOUSEHOLD_PRESETS[0].payload;
    const telemetry = buildCalibratedFallbackTelemetry("Delhi", "dom-test");
    const impact = computeImpactSummary(telemetry, request, DEFAULT_ACTIVE_LEVERS);
    const { plan, audit } = buildInstantPreviewPlan(telemetry, request, impact);

    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
        const body = init?.body ? JSON.parse(String(init.body)) : request;
        const cityTelemetry = buildCalibratedFallbackTelemetry(
          body.city || "Delhi",
          "mock-live"
        );
        const cityImpact = computeImpactSummary(
          cityTelemetry,
          body,
          DEFAULT_ACTIVE_LEVERS
        );
        const generated = buildInstantPreviewPlan(cityTelemetry, body, cityImpact);
        return new Response(
          JSON.stringify({
            telemetry: cityTelemetry,
            impact: cityImpact,
            plan: generated.plan,
            audit: {
              ...generated.audit,
              mode: String(url).includes("/api/plan")
                ? "gemini-live"
                : "deterministic-preview",
            },
          }),
          { status: 200 }
        );
      })
    );

    render(
      <VayuKavachDashboard
        initialData={{ telemetry, impact, plan, audit }}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/Delhi: AQI/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: /Hyderabad/i }));
    await waitFor(() => {
      expect(screen.getByText(/Ask a Follow-Up \(Hyderabad\)/i)).toBeTruthy();
    });

    const doseBar = screen.getByRole("progressbar", {
      name: /Inhaled PM2\.5 dose reduction percentage/i,
    });
    const beforePct = Number(doseBar.getAttribute("aria-valuenow"));
    const wetSealCheckbox = screen.getByLabelText(
      /Damp-Cloth Door Seal, Pocha & Zero Coils/i
    );
    fireEvent.click(wetSealCheckbox);
    const afterPct = Number(doseBar.getAttribute("aria-valuenow"));
    expect(afterPct).not.toBe(beforePct);
  });

  it("passes axe-core WCAG ARIA/landmark checks and 4.5:1 contrast across all 6 CPCB tiers", async () => {
    const request = HOUSEHOLD_PRESETS[0].payload;
    const telemetry = buildCalibratedFallbackTelemetry("Delhi", "a11y-test");
    const impact = computeImpactSummary(telemetry, request, DEFAULT_ACTIVE_LEVERS);
    const { plan, audit } = buildInstantPreviewPlan(telemetry, request, impact);

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({ telemetry, impact, plan, audit }),
          { status: 200 }
        )
      )
    );

    const { container } = render(
      <VayuKavachDashboard
        initialData={{ telemetry, impact, plan, audit }}
      />
    );
    await waitFor(() => {
      expect(screen.getByText(/Delhi: AQI/i)).toBeTruthy();
    });

    const results = await axe.run(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(results.violations).toEqual([]);

    const linearize = (ch: number) => {
      const s = ch / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    const relLum = (hex: string) => {
      const n = Number.parseInt(hex.replace("#", ""), 16);
      const r = linearize((n >> 16) & 255);
      const g = linearize((n >> 8) & 255);
      const b = linearize(n & 255);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrast = (fg: string, bg: string) => {
      const l1 = relLum(fg);
      const l2 = relLum(bg);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    };

    for (const sampleNaqi of [25, 75, 150, 250, 350, 450]) {
      const meta = getCpcbCategoryMeta(sampleNaqi);
      expect(contrast(meta.textColorHex, meta.surfaceTintHex)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(meta.textColorHex, "#F7F5F0")).toBeGreaterThanOrEqual(4.5);
    }

    cleanup();
    const hourly = computeHourlyDoseComparison(
      telemetry,
      request,
      DEFAULT_ACTIVE_LEVERS
    );
    render(
      <>
        <AtmosphericHero3D
          telemetry={telemetry}
          impact={impact}
          request={request}
          activeLevers={DEFAULT_ACTIVE_LEVERS}
          selectedHourOfDay={7}
        />
        <HourlyChartPlot
          data={hourly}
          safeStartLabel={telemetry.safeWindow.startLabel}
          safeEndLabel={telemetry.safeWindow.endLabel}
          hoveredHourLabel={hourly[7]?.hourLabel}
          onHoverHour={vi.fn()}
        />
      </>
    );
    await waitFor(() => {
      expect(
        screen.getByText(new RegExp(`${telemetry.hourly[7].hourLabel} Scrubber`, "i"))
      ).toBeTruthy();
    });

    const pauseBtn = screen.getByRole("button", { name: /Pause active shield ticker/i });
    fireEvent.click(pauseBtn);
    expect(screen.getByRole("button", { name: /Resume active shield ticker/i })).toBeTruthy();

    const domeImg = screen.getByRole("img", { name: /3D atmospheric view of/i });
    if (domeImg.parentElement) {
      fireEvent.pointerMove(domeImg.parentElement, { clientX: 120, clientY: 90 });
      fireEvent.pointerLeave(domeImg.parentElement);
    }
  });
});
