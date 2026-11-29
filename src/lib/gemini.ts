import { GoogleGenAI, Type, type Schema } from "@google/genai";
import {
  FollowUpResponseSchema,
  GeminiPlanSchema,
  type FollowUpRequest,
  type PlanRequest,
} from "./schemas";
import type { CityTelemetry } from "./telemetry";
import type { ImpactSummary } from "./impactModel";
import {
  buildActiveConstraints,
  buildDeterministicFallbackPlan,
  buildDeterministicFollowUpFallback,
  buildInstantPreviewPlan,
  DEFAULT_PREVIEW_MODEL,
  sanitizeFollowUpOutput,
  sanitizePlanOutput,
  type GeminiAuditMetadata,
  type GeneratedFollowUpResult,
  type GeneratedPlanResult,
} from "./previewPlan";

export {
  buildDeterministicFallbackPlan,
  buildDeterministicFollowUpFallback,
  buildInstantPreviewPlan,
  sanitizeFollowUpOutput,
  sanitizePlanOutput,
  type GeminiAuditMetadata,
  type GeneratedFollowUpResult,
  type GeneratedPlanResult,
};

const GEMINI_MODEL_CANDIDATES = [
  DEFAULT_PREVIEW_MODEL,
  "gemini-3.5-flash-lite",
] as const;
const GEMINI_MODEL = GEMINI_MODEL_CANDIDATES[0];
const GEMINI_ATTEMPT_TIMEOUT_MS = 7500;

const PLAN_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    headlineVerdict: {
      type: Type.STRING,
      description:
        "Concise 1-2 sentence summary citing exact CPCB NAQI, dominant pollutant, and inversion risk.",
    },
    inversionWarning: {
      type: Type.STRING,
      description:
        "Specific warning referencing the morning inversion trap vs the cleanest 2-hour window.",
    },
    familyDirectives: {
      type: Type.ARRAY,
      minItems: "1",
      maxItems: "4",
      description:
        "1 to 3 concise role-specific alerts matching the active household members.",
      items: {
        type: Type.OBJECT,
        properties: {
          member: { type: Type.STRING },
          riskLevel: { type: Type.STRING, enum: ["high", "moderate", "guarded"] },
          directive: { type: Type.STRING },
        },
        required: ["member", "riskLevel", "directive"],
      },
    },
    routineBlocks: {
      type: Type.ARRAY,
      minItems: "4",
      maxItems: "5",
      description:
        "Provide 4 chronological time-of-day blocks: morning lockdown, school/work commute, cleanest 2h window, and evening seal.",
      items: {
        type: Type.OBJECT,
        properties: {
          timeWindow: { type: Type.STRING },
          title: { type: Type.STRING },
          action: { type: Type.STRING },
          tag: {
            type: Type.STRING,
            enum: ["avoid", "shift", "indoor-hack", "commute"],
          },
        },
        required: ["timeWindow", "title", "action", "tag"],
      },
    },
    roomHacks: {
      type: Type.ARRAY,
      minItems: "4",
      maxItems: "4",
      description:
        "Provide all 4 room protocols: Bedroom, Kitchen, Living Room & Entry, and Commute.",
      items: {
        type: Type.OBJECT,
        properties: {
          room: {
            type: Type.STRING,
            enum: ["Bedroom", "Kitchen", "Living Room & Entry", "Commute"],
          },
          protocol: { type: Type.STRING },
          whyItWorks: { type: Type.STRING },
        },
        required: ["room", "protocol", "whyItWorks"],
      },
    },
    sustainableSwap: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        detail: { type: Type.STRING },
        co2eNote: { type: Type.STRING },
      },
      required: ["title", "detail", "co2eNote"],
    },
  },
  required: [
    "headlineVerdict",
    "inversionWarning",
    "familyDirectives",
    "routineBlocks",
    "roomHacks",
    "sustainableSwap",
  ],
};

const FOLLOWUP_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    answer: {
      type: Type.STRING,
      description:
        "Direct, practical 2-4 sentence answer grounded in exact CPCB NAQI, safe 2h window, and household profile.",
    },
    actionTip: {
      type: Type.STRING,
      description:
        "Single concrete immediate action step respecting zero-equipment constraint if hasPurifier is false.",
    },
  },
  required: ["answer", "actionTip"],
};

function buildSystemInstruction(
  telemetry: CityTelemetry,
  request: PlanRequest,
  impact: ImpactSummary
): string {
  const grapRule =
    telemetry.cpcb.grap !== null
      ? `Delhi-NCR GRAP status is "${telemetry.cpcb.grap.label}". You may reference this GRAP stage accurately.`
      : `City "${telemetry.resolvedName}" is NOT in Delhi-NCR. NEVER mention GRAP or GRAP stages; reference only CPCB NAQI category "${telemetry.cpcb.category}".`;

  const equipmentRule = request.hasPurifier
    ? `The household owns a room purifier. Advise closing windows during inversion peaks, running the purifier continuously in the sleeping room, and pairing it with wet pocha mopping.`
    : `STRICT ZERO-EQUIPMENT RULE (hasPurifier = false): NEVER mention air purifiers, buying a purifier, HEPA, MERV, or DIY box-fan/Corsi-Rosenthal filters anywhere in your response. Enforce ONLY zero-cost Indian household protocols: wet mopping (pocha) instead of dry jhadu sweeping, damp cotton cloth sealing under outer door gaps, running kitchen exhaust/opening kitchen window ONLY while cooking tadka, fitted N95 masks outdoors, and replacing agarbatti/dhoop/mosquito coils with electric vaporizers or nets.`;

  const members: string[] = [];
  if (request.householdMembers.elderOrRespiratory)
    members.push("Elder (65+ or respiratory sensitivity)");
  if (request.householdMembers.schoolChild)
    members.push("Schoolchild (morning school bus/run)");
  if (request.householdMembers.adultCommuter)
    members.push("Working Adult Commuter");

  return [
    `You are VayuKavach, an urban air quality advisor engineered specifically for Indian households.`,
    `GROUNDING TELEMETRY (use these exact figures, never invent numbers):`,
    `- City: ${telemetry.resolvedName}, ${telemetry.stateOrRegion}`,
    `- CPCB NAQI: ${telemetry.cpcb.naqi} (${telemetry.cpcb.category}), Dominant Pollutant: ${telemetry.cpcb.dominantPollutant}`,
    `- Current PM2.5: ${telemetry.current.pm25} µg/m³, PM10: ${telemetry.current.pm10} µg/m³, NO2: ${telemetry.current.no2} µg/m³`,
    `- Thermal Inversion Risk: ${telemetry.inversion.riskLevel} (Morning trap ratio ${telemetry.inversion.morningTrapRatio}x, Wind ${telemetry.inversion.windSpeedKmh} km/h, RH ${telemetry.inversion.relativeHumidityPct}%)`,
    `- Cleanest 2-Hour Daytime Window: ${telemetry.safeWindow.startLabel}-${telemetry.safeWindow.endLabel} (avg PM2.5 ${telemetry.safeWindow.avgPm25} µg/m³, ${telemetry.safeWindow.reductionVsMorningPct}% cleaner than morning peak)`,
    `- Household Baseline Dose: ${impact.baselineDailyInhaledUg} µg/day (${impact.baselineCigarettesPerDay} cig eq/day) -> Protected Dose: ${impact.protectedDailyInhaledUg} µg/day (${impact.cigarettesSavedPerDay} cig eq/day avoided, ${impact.weeklyCo2eSavedKg} kg CO2e/wk saved)`,
    `- Household Profile: Members=[${members.join(", ")}], Commute=${request.commuteMode}, Cooking=${request.cookingFuel}, UsesIncenseOrCoils=${request.usesIncenseOrCoils}, hasPurifier=${request.hasPurifier}`,
    `MANDATORY RULES:`,
    `1. ${grapRule}`,
    `2. ${equipmentRule}`,
    `3. Never diagnose medical conditions or prescribe medications/inhalers. Recommend consulting a doctor for persistent symptoms.`,
    `4. Keep every item crisp (1-2 concise sentences under 180 characters each), culturally grounded in Indian homes (tadka, pocha, morning walk, school bus, metro/auto), and directly tied to the numbers above.`,
  ].join("\n");
}

function getUsableApiKey(): string | null {
  const raw = process.env.GEMINI_API_KEY?.trim().replace(/^["']|["']$/g, "");
  if (
    !raw ||
    raw === "your_gemini_api_key_here" ||
    raw === "your-google-ai-studio-key" ||
    raw.length < 15
  ) {
    return null;
  }
  return raw;
}

async function runWithTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`Gemini request timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function generateStructuredJsonWithFallback<T>(
  ai: GoogleGenAI,
  params: {
    contents: string;
    systemInstruction: string;
    responseSchema: Schema;
    temperature: number;
  },
  validate: (raw: unknown) => T
): Promise<{ data: T; model: string }> {
  let lastError: unknown;

  for (const model of GEMINI_MODEL_CANDIDATES) {
    try {
      const response = await runWithTimeout(
        ai.models.generateContent({
          model,
          contents: params.contents,
          config: {
            systemInstruction: params.systemInstruction,
            responseMimeType: "application/json",
            responseSchema: params.responseSchema,
            temperature: params.temperature,
            maxOutputTokens: 1400,
            abortSignal: AbortSignal.timeout(GEMINI_ATTEMPT_TIMEOUT_MS),
          },
        }),
        GEMINI_ATTEMPT_TIMEOUT_MS
      );

      const rawText = response.text;
      if (!rawText) {
        throw new Error(`Empty response body from ${model}`);
      }

      const parsedJson: unknown = JSON.parse(rawText);
      const data = validate(parsedJson);
      return { data, model };
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("All Gemini Flash candidates unavailable");
}

export async function generateAirQualityPlan(
  telemetry: CityTelemetry,
  request: PlanRequest,
  impact: ImpactSummary
): Promise<GeneratedPlanResult> {
  const start = Date.now();
  const activeConstraints = buildActiveConstraints(telemetry, request);
  const allowGrap = telemetry.cpcb.grap !== null;
  const apiKey = getUsableApiKey();

  if (!apiKey) {
    const fallback = buildDeterministicFallbackPlan(telemetry, request, impact);
    const { plan, sanitizerTriggered } = sanitizePlanOutput(
      fallback,
      request.hasPurifier,
      allowGrap
    );
    return {
      plan,
      audit: {
        model: GEMINI_MODEL,
        mode: "deterministic-fallback",
        activeConstraints,
        sanitizerTriggered,
        latencyMs: Date.now() - start,
        fallbackNote:
          "GEMINI_API_KEY not configured; served deterministic rule-engine plan.",
      },
    };
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const systemInstruction = buildSystemInstruction(telemetry, request, impact);

    const { data: validated, model } =
      await generateStructuredJsonWithFallback(
        ai,
        {
          contents: `Generate a structured, hyper-local winter air quality action plan for this Indian household in ${telemetry.resolvedName}. Include 4 chronological routineBlocks, all 4 roomHacks (Bedroom, Kitchen, Living Room & Entry, Commute), and directives matching active household members.`,
          systemInstruction,
          responseSchema: PLAN_RESPONSE_SCHEMA,
          temperature: 0.25,
        },
        (raw) => GeminiPlanSchema.parse(raw)
      );

    const { plan, sanitizerTriggered } = sanitizePlanOutput(
      validated,
      request.hasPurifier,
      allowGrap
    );

    return {
      plan,
      audit: {
        model,
        mode: "gemini-live",
        activeConstraints,
        sanitizerTriggered,
        latencyMs: Date.now() - start,
      },
    };
  } catch (err) {
    const fallback = buildDeterministicFallbackPlan(telemetry, request, impact);
    const { plan, sanitizerTriggered } = sanitizePlanOutput(
      fallback,
      request.hasPurifier,
      allowGrap
    );
    const reason =
      err instanceof Error ? err.message : "Gemini generation failed";

    return {
      plan,
      audit: {
        model: GEMINI_MODEL,
        mode: "deterministic-fallback",
        activeConstraints,
        sanitizerTriggered,
        latencyMs: Date.now() - start,
        fallbackNote: `Gemini unavailable (${reason}); served deterministic fallback.`,
      },
    };
  }
}

export async function generateFollowUpAnswer(
  telemetry: CityTelemetry,
  request: FollowUpRequest,
  impact: ImpactSummary
): Promise<GeneratedFollowUpResult> {
  const start = Date.now();
  const activeConstraints = buildActiveConstraints(telemetry, request);
  const allowGrap = telemetry.cpcb.grap !== null;
  const apiKey = getUsableApiKey();

  if (!apiKey) {
    const fallback = buildDeterministicFollowUpFallback(
      telemetry,
      request,
      request.question
    );
    const { reply, sanitizerTriggered } = sanitizeFollowUpOutput(
      fallback,
      request.hasPurifier,
      allowGrap
    );
    return {
      reply,
      audit: {
        model: GEMINI_MODEL,
        mode: "deterministic-fallback",
        activeConstraints,
        sanitizerTriggered,
        latencyMs: Date.now() - start,
        fallbackNote:
          "GEMINI_API_KEY not configured; served deterministic follow-up.",
      },
    };
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const systemInstruction = [
      buildSystemInstruction(telemetry, request, impact),
      `Respond concisely to the household's follow-up question in 2-4 grounded sentences plus one concrete action tip.`,
    ].join("\n");

    const { data: validated, model } =
      await generateStructuredJsonWithFallback(
        ai,
        {
          contents: `Household Follow-Up Question: "${request.question}"`,
          systemInstruction,
          responseSchema: FOLLOWUP_RESPONSE_SCHEMA,
          temperature: 0.2,
        },
        (raw) => FollowUpResponseSchema.parse(raw)
      );

    const { reply, sanitizerTriggered } = sanitizeFollowUpOutput(
      validated,
      request.hasPurifier,
      allowGrap
    );

    return {
      reply,
      audit: {
        model,
        mode: "gemini-live",
        activeConstraints,
        sanitizerTriggered,
        latencyMs: Date.now() - start,
      },
    };
  } catch (err) {
    const fallback = buildDeterministicFollowUpFallback(
      telemetry,
      request,
      request.question
    );
    const { reply, sanitizerTriggered } = sanitizeFollowUpOutput(
      fallback,
      request.hasPurifier,
      allowGrap
    );
    const reason =
      err instanceof Error ? err.message : "Gemini follow-up failed";

    return {
      reply,
      audit: {
        model: GEMINI_MODEL,
        mode: "deterministic-fallback",
        activeConstraints,
        sanitizerTriggered,
        latencyMs: Date.now() - start,
        fallbackNote: `Gemini unavailable (${reason}); served deterministic follow-up.`,
      },
    };
  }
}
