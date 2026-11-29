import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as planPost } from "@/app/api/plan/route";
import { POST as telemetryPost } from "@/app/api/telemetry/route";
import { POST as followUpPost } from "@/app/api/followup/route";
import { GET as locateGet } from "@/app/api/locate/route";
import {
  buildDeterministicFallbackPlan,
  generateAirQualityPlan,
  generateFollowUpAnswer,
  sanitizeFollowUpOutput,
  sanitizePlanOutput,
} from "@/lib/gemini";
import { computeImpactSummary, DEFAULT_ACTIVE_LEVERS } from "@/lib/impactModel";
import { resetRateLimitStore } from "@/lib/rateLimit";
import {
  containsForbiddenEquipmentTerm,
  HOUSEHOLD_PRESETS,
} from "@/lib/schemas";
import { buildCalibratedFallbackTelemetry } from "@/lib/telemetry";

describe("Phase 3: API Validation, Post-Generation Sanitizer & Deterministic Fallback", () => {
  const originalKey = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    resetRateLimitStore();
  });

  afterEach(() => {
    process.env.GEMINI_API_KEY = originalKey;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("returns HTTP 400 on invalid or malformed payloads for /api/plan and /api/followup", async () => {
    const badJsonReq = new Request("http://localhost/api/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad-json",
    });
    const badJsonRes = await planPost(badJsonReq);
    expect(badJsonRes.status).toBe(400);

    const invalidPlanReq = new Request("http://localhost/api/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        city: "X",
        hasPurifier: false,
        commuteMode: "invalid_mode",
        cookingFuel: "lpg_no_exhaust",
        usesIncenseOrCoils: false,
        householdMembers: {
          elderOrRespiratory: false,
          schoolChild: false,
          adultCommuter: false,
        },
      }),
    });
    const invalidPlanRes = await planPost(invalidPlanReq);
    expect(invalidPlanRes.status).toBe(400);
    const invalidPlanBody = await invalidPlanRes.json();
    expect(invalidPlanBody.fieldErrors).toBeDefined();

    const invalidFollowUpReq = new Request("http://localhost/api/followup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...HOUSEHOLD_PRESETS[1].payload,
        question: "?",
      }),
    });
    const invalidFollowUpRes = await followUpPost(invalidFollowUpReq);
    expect(invalidFollowUpRes.status).toBe(400);
  });

  it("sanitizes forbidden HEPA/MERV/purifier terms when hasPurifier === false and strips GRAP outside Delhi-NCR", () => {
    const telemetry = buildCalibratedFallbackTelemetry("Hyderabad", "test");
    const request = HOUSEHOLD_PRESETS[1].payload; // Hyderabad, hasPurifier: false
    const impact = computeImpactSummary(telemetry, request, DEFAULT_ACTIVE_LEVERS);
    const dirtyPlan = buildDeterministicFallbackPlan(telemetry, request, impact);

    // Inject forbidden phrases across multiple fields
    dirtyPlan.headlineVerdict =
      "GRAP Stage III alert: buy a HEPA air purifier immediately.";
    dirtyPlan.roomHacks[0].protocol =
      "Build a DIY box-fan filter with MERV 13 tape in the bedroom.";

    const { plan: cleaned, sanitizerTriggered } = sanitizePlanOutput(
      dirtyPlan,
      false,
      false
    );

    expect(sanitizerTriggered).toBe(true);
    expect(containsForbiddenEquipmentTerm(cleaned.headlineVerdict)).toBe(false);
    expect(containsForbiddenEquipmentTerm(cleaned.roomHacks[0].protocol)).toBe(
      false
    );
    expect(cleaned.headlineVerdict).not.toMatch(/\bGRAP\b/i);

    const dirtyFollowUp = sanitizeFollowUpOutput(
      {
        answer: "During GRAP Stage II, run an air purifier with HEPA filter.",
        actionTip: "Order a Corsi-Rosenthal box-fan purifier tonight.",
      },
      false,
      false
    );

    expect(dirtyFollowUp.sanitizerTriggered).toBe(true);
    expect(containsForbiddenEquipmentTerm(dirtyFollowUp.reply.answer)).toBe(
      false
    );
    expect(containsForbiddenEquipmentTerm(dirtyFollowUp.reply.actionTip)).toBe(
      false
    );
    expect(dirtyFollowUp.reply.answer).not.toMatch(/\bGRAP\b/i);
  });

  it("serves resilient deterministic fallback when GEMINI_API_KEY is absent", async () => {
    delete process.env.GEMINI_API_KEY;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("Offline unit test");
      })
    );

    const delhiPayload = HOUSEHOLD_PRESETS[0].payload; // Delhi, hasPurifier: false
    const telemetry = buildCalibratedFallbackTelemetry("Delhi", "offline");
    const impact = computeImpactSummary(
      telemetry,
      delhiPayload,
      DEFAULT_ACTIVE_LEVERS
    );

    const planResult = await generateAirQualityPlan(
      telemetry,
      delhiPayload,
      impact
    );
    expect(planResult.audit.mode).toBe("deterministic-fallback");
    expect(planResult.audit.sanitizerTriggered).toBe(false);
    expect(containsForbiddenEquipmentTerm(JSON.stringify(planResult.plan))).toBe(
      false
    );

    const followUpResult = await generateFollowUpAnswer(
      telemetry,
      {
        ...delhiPayload,
        question: "Should we open windows at 7 AM while cooking?",
      },
      impact
    );
    expect(followUpResult.audit.mode).toBe("deterministic-fallback");
    expect(followUpResult.reply.answer).toContain("Delhi");

    // End-to-end API route smoke check offline
    const apiRes = await planPost(
      new Request("http://localhost/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(HOUSEHOLD_PRESETS[2].payload), // Bengaluru
      })
    );
    expect(apiRes.status).toBe(200);
    const json = await apiRes.json();
    expect(json.telemetry.cpcb.grap).toBeNull();
    expect(json.audit.mode).toBe("deterministic-fallback");
    expect(json.plan.routineBlocks.length).toBeGreaterThanOrEqual(3);

    // Fast /api/telemetry preview endpoint check
    const telRes = await telemetryPost(
      new Request("http://localhost/api/telemetry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(HOUSEHOLD_PRESETS[1].payload), // Hyderabad
      })
    );
    expect(telRes.status).toBe(200);
    const telJson = await telRes.json();
    expect(telJson.audit.mode).toBe("deterministic-preview");
    expect(telJson.telemetry.cpcb.grap).toBeNull();
  });

  it("validates and normalizes reverse-geocoded coordinates on GET /api/locate", async () => {
    const missingParamsRes = await locateGet(
      new Request("http://localhost/api/locate")
    );
    expect(missingParamsRes.status).toBe(400);

    const emptyParamsRes = await locateGet(
      new Request("http://localhost/api/locate?lat=&lon=")
    );
    expect(emptyParamsRes.status).toBe(400);

    const outOfRangeRes = await locateGet(
      new Request("http://localhost/api/locate?lat=120&lon=77.2")
    );
    expect(outOfRangeRes.status).toBe(400);

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("Upstream down", { status: 503 }))
    );
    const upstreamErrRes = await locateGet(
      new Request("http://localhost/api/locate?lat=28.45&lon=77.02")
    );
    expect(upstreamErrRes.status).toBe(502);

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ address: {} }), { status: 200 }))
    );
    const notFoundRes = await locateGet(
      new Request("http://localhost/api/locate?lat=28.45&lon=77.02")
    );
    expect(notFoundRes.status).toBe(404);

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({ address: { city: "X Municipal Corporation" } }),
          { status: 200 }
        )
      )
    );
    const tooShortRes = await locateGet(
      new Request("http://localhost/api/locate?lat=28.45&lon=77.02")
    );
    expect(tooShortRes.status).toBe(422);

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("timeout");
      })
    );
    const timeoutRes = await locateGet(
      new Request("http://localhost/api/locate?lat=28.45&lon=77.02")
    );
    expect(timeoutRes.status).toBe(504);

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            address: {
              city: "Gurugram Municipal Corporation",
            },
          }),
          { status: 200 }
        )
      )
    );

    const validRes = await locateGet(
      new Request("http://localhost/api/locate?lat=28.4595&lon=77.0266")
    );
    expect(validRes.status).toBe(200);
    const validBody = await validRes.json();
    expect(validBody.city).toBe("Gurugram");
  });

  it("handles /api/telemetry validation and /api/followup offline responses cleanly", async () => {
    const badTelRes = await telemetryPost(
      new Request("http://localhost/api/telemetry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{invalid",
      })
    );
    expect(badTelRes.status).toBe(400);

    delete process.env.GEMINI_API_KEY;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("Offline unit test");
      })
    );

    const okFollowUp = await followUpPost(
      new Request("http://localhost/api/followup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...HOUSEHOLD_PRESETS[3].payload,
          question: "Should my child wear N95 while walking to tuition?",
        }),
      })
    );
    expect(okFollowUp.status).toBe(200);
    const followBody = await okFollowUp.json();
    expect(followBody.answer).toContain("Mumbai");
    expect(followBody.audit.mode).toBe("deterministic-fallback");
  });

  it("enforces 413 payload limits and 429 per-IP rate limiting across endpoints", async () => {
    const oversizedReq = new Request("http://localhost/api/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...HOUSEHOLD_PRESETS[0].payload,
        extraPadding: "x".repeat(18 * 1024),
      }),
    });
    const oversizedRes = await planPost(oversizedReq);
    expect(oversizedRes.status).toBe(413);

    for (let i = 0; i < 30; i++) {
      const ok = await followUpPost(
        new Request("http://localhost/api/followup", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-forwarded-for": "203.0.113.42",
          },
          body: "{",
        })
      );
      expect(ok.status).toBe(400);
    }

    const rateLimited = await followUpPost(
      new Request("http://localhost/api/followup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "203.0.113.42",
        },
        body: "{",
      })
    );
    expect(rateLimited.status).toBe(429);
    expect(rateLimited.headers.get("Retry-After")).toBeTruthy();

    // Verify bounded bucket table prunes cleanly past MAX_TRACKED_BUCKETS without throwing
    const { enforceRouteRateLimit } = await import("@/lib/rateLimit");
    for (let i = 0; i < 1010; i++) {
      const res = enforceRouteRateLimit(
        new Request("http://localhost/api/telemetry", {
          headers: { "x-real-ip": `198.51.100.${i}` },
        }),
        "prune-test",
        5,
        60_000
      );
      expect(res).toBeNull();
    }
  });
});
