import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { computeImpactSummary, DEFAULT_ACTIVE_LEVERS } from "@/lib/impactModel";
import {
  containsForbiddenEquipmentTerm,
  HOUSEHOLD_PRESETS,
} from "@/lib/schemas";
import { buildCalibratedFallbackTelemetry } from "@/lib/telemetry";

const generateContentMock = vi.hoisted(() => vi.fn());

vi.mock("@google/genai", async () => {
  const actual = await vi.importActual<typeof import("@google/genai")>(
    "@google/genai"
  );
  return {
    ...actual,
    GoogleGenAI: class MockGoogleGenAI {
      models = {
        generateContent: generateContentMock,
      };
    },
  };
});

import { generateAirQualityPlan, generateFollowUpAnswer } from "@/lib/gemini";

function makeValidPlanPayload(overrides?: Partial<Record<string, unknown>>) {
  return {
    headlineVerdict: "City CPCB NAQI is elevated today; shift outdoor exertion.",
    inversionWarning: "Morning 6-9 AM boundary layer traps fine particles near ground.",
    familyDirectives: [
      {
        member: "Schoolchild",
        riskLevel: "moderate",
        directive: "Wear a snug N95 at the morning pickup and play in the safe window.",
      },
    ],
    routineBlocks: [
      {
        timeWindow: "06:00 - 09:00 AM",
        title: "Morning Seal & Pocha",
        action: "Keep outer doors sealed and finish wet pocha mopping indoors.",
        tag: "avoid",
      },
      {
        timeWindow: "08:30 - 09:30 AM",
        title: "Commute Protection",
        action: "Prefer enclosed Metro transit or wear a nose-clip sealed N95.",
        tag: "commute",
      },
      {
        timeWindow: "02:00 - 04:00 PM",
        title: "Cleanest 2h Window",
        action: "Cross-ventilate briefly and take afternoon walks inside this band.",
        tag: "shift",
      },
      {
        timeWindow: "08:00 - 10:30 PM",
        title: "Evening Draft Seal",
        action: "Tuck damp cloth at door thresholds and extinguish incense coils.",
        tag: "indoor-hack",
      },
    ],
    roomHacks: [
      {
        room: "Bedroom",
        protocol: "Seal balcony door edges with damp cloth and wet-mop floors.",
        whyItWorks: "Reduces PM2.5 infiltration without resuspending floor dust.",
      },
      {
        room: "Kitchen",
        protocol: "Run exhaust fan while sautéing tadka and cover cooking pots.",
        whyItWorks: "Captures hot oil aerosols and NO2 before they spread indoors.",
      },
      {
        room: "Living Room & Entry",
        protocol: "Remove outdoor shoes at entry mat and avoid agarbatti smoke.",
        whyItWorks: "Prevents combustion smoke buildup inside sealed winter rooms.",
      },
      {
        room: "Commute",
        protocol: "Use Metro AC coach or fitted N95 on arterial junctions.",
        whyItWorks: "Cuts roadside tailpipe inhalation exposure substantially.",
      },
    ],
    sustainableSwap: {
      title: "Shared Metro + Zero Burning",
      detail: "Replace daily two-wheeler trips with Metro and electric vaporizers.",
      co2eNote: "Saves ~7.2 kg CO2e/week with lower roadside dose.",
    },
    ...overrides,
  };
}

describe("Gemini AI Engine (Mocked @google/genai Integration)", () => {
  const originalKey = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    process.env.GEMINI_API_KEY = "AIzaSyTestKeyForVitestOnly123456";
    generateContentMock.mockReset();
  });

  afterEach(() => {
    process.env.GEMINI_API_KEY = originalKey;
  });

  it("scrubs hallucinated HEPA/purifier & GRAP leakage in live Gemini plans and answers", async () => {
    const hyderabadTelemetry = buildCalibratedFallbackTelemetry("Hyderabad", "test");
    const request = HOUSEHOLD_PRESETS[1].payload; // Hyderabad, hasPurifier: false
    const impact = computeImpactSummary(
      hyderabadTelemetry,
      request,
      DEFAULT_ACTIVE_LEVERS
    );

    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify(
        makeValidPlanPayload({
          headlineVerdict:
            "GRAP Stage III active in Hyderabad: buy a HEPA air purifier now.",
        })
      ),
    });

    const planRes = await generateAirQualityPlan(
      hyderabadTelemetry,
      request,
      impact
    );
    expect(planRes.audit.mode).toBe("gemini-live");
    expect(planRes.audit.model).toBe("gemini-3.1-flash-lite");
    expect(planRes.audit.sanitizerTriggered).toBe(true);
    expect(containsForbiddenEquipmentTerm(planRes.plan.headlineVerdict)).toBe(
      false
    );
    expect(planRes.plan.headlineVerdict).not.toMatch(/\bGRAP\b/i);

    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        answer: "Even outside GRAP Stage II, morning walks spike exposure.",
        actionTip: "Turn on a MERV HEPA purifier before exercising outdoors.",
      }),
    });

    const followUpRes = await generateFollowUpAnswer(
      hyderabadTelemetry,
      { ...request, question: "Can I jog outside at 7 AM?" },
      impact
    );
    expect(followUpRes.audit.mode).toBe("gemini-live");
    expect(followUpRes.audit.sanitizerTriggered).toBe(true);
    expect(followUpRes.reply.answer).not.toMatch(/\bGRAP\b/i);
    expect(containsForbiddenEquipmentTerm(followUpRes.reply.actionTip)).toBe(
      false
    );
  });

  it("fails over to secondary candidate model and falls back cleanly without leaking secrets", async () => {
    const delhiTelemetry = buildCalibratedFallbackTelemetry("Delhi", "test");
    const request = HOUSEHOLD_PRESETS[0].payload;
    const impact = computeImpactSummary(
      delhiTelemetry,
      request,
      DEFAULT_ACTIVE_LEVERS
    );

    generateContentMock
      .mockRejectedValueOnce(new Error("Primary model timeout"))
      .mockResolvedValueOnce({
        text: JSON.stringify(makeValidPlanPayload()),
      });

    const recovered = await generateAirQualityPlan(
      delhiTelemetry,
      request,
      impact
    );
    expect(recovered.audit.mode).toBe("gemini-live");
    expect(recovered.audit.model).toBe("gemini-3.5-flash-lite");

    generateContentMock.mockRejectedValue(
      new Error("Secret detail AIzaSyTestKeyForVitestOnly123456 failure")
    );
    const fallback = await generateAirQualityPlan(
      delhiTelemetry,
      request,
      impact
    );
    expect(fallback.audit.mode).toBe("deterministic-fallback");
    expect(fallback.audit.fallbackNote).not.toContain("AIzaSy");
  });
});
