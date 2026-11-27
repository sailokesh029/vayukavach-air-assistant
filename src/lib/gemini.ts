import { GoogleGenAI, Type, type Schema } from "@google/genai";
import {
  containsForbiddenEquipmentTerm,
  FollowUpResponseSchema,
  GeminiPlanSchema,
  type FollowUpRequest,
  type FollowUpResponse,
  type GeminiPlan,
  type PlanRequest,
} from "./schemas";
import type { CityTelemetry } from "./telemetry";
import type { ImpactSummary } from "./impactModel";

const GEMINI_MODEL_CANDIDATES = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
] as const;
const GEMINI_MODEL = GEMINI_MODEL_CANDIDATES[0];
const GEMINI_ATTEMPT_TIMEOUT_MS = 6000;

export interface GeminiAuditMetadata {
  model: string;
  mode: "gemini-live" | "deterministic-fallback" | "deterministic-preview";
  activeConstraints: string[];
  sanitizerTriggered: boolean;
  latencyMs: number;
  fallbackNote?: string;
}

export interface GeneratedPlanResult {
  plan: GeminiPlan;
  audit: GeminiAuditMetadata;
}

export interface GeneratedFollowUpResult {
  reply: FollowUpResponse;
  audit: GeminiAuditMetadata;
}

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

const ZERO_EQUIPMENT_REPLACEMENT =
  "Tuck a damp cotton cloth along outer door gaps, wet-mop (pocha) instead of dry sweeping, and avoid agarbatti or mosquito coils indoors.";

const GRAP_STRIP_PATTERN = /\bGRAP\s*(?:Stage\s*[I|V|1-4]+)?\b/gi;

function sanitizeTextField(
  text: string,
  hasPurifier: boolean,
  allowGrap: boolean
): { value: string; triggered: boolean } {
  let value = text;
  let triggered = false;

  if (!hasPurifier && containsForbiddenEquipmentTerm(value)) {
    value = ZERO_EQUIPMENT_REPLACEMENT;
    triggered = true;
  }

  if (!allowGrap) {
    const stripped = value.replace(GRAP_STRIP_PATTERN, "CPCB Advisory");
    if (stripped !== value) {
      value = stripped;
      triggered = true;
    }
  }

  return { value, triggered };
}

/**
 * Deterministic post-generation guardrail:
 * Inspects every string field in Gemini's parsed output and guarantees zero
 * purifier/HEPA/MERV/DIY-box-fan mentions when hasPurifier === false,
 * plus strips accidental GRAP mentions outside Delhi-NCR.
 */
export function sanitizePlanOutput(
  plan: GeminiPlan,
  hasPurifier: boolean,
  allowGrap: boolean
): { plan: GeminiPlan; sanitizerTriggered: boolean } {
  let sanitizerTriggered = false;

  const clean = (s: string): string => {
    const res = sanitizeTextField(s, hasPurifier, allowGrap);
    if (res.triggered) sanitizerTriggered = true;
    return res.value;
  };

  const sanitized: GeminiPlan = {
    headlineVerdict: clean(plan.headlineVerdict),
    inversionWarning: clean(plan.inversionWarning),
    familyDirectives: plan.familyDirectives.map((d) => ({
      ...d,
      member: clean(d.member),
      directive: clean(d.directive),
    })),
    routineBlocks: plan.routineBlocks.map((b) => ({
      ...b,
      timeWindow: clean(b.timeWindow),
      title: clean(b.title),
      action: clean(b.action),
    })),
    roomHacks: plan.roomHacks.map((r) => ({
      ...r,
      protocol: clean(r.protocol),
      whyItWorks: clean(r.whyItWorks),
    })),
    sustainableSwap: {
      title: clean(plan.sustainableSwap.title),
      detail: clean(plan.sustainableSwap.detail),
      co2eNote: clean(plan.sustainableSwap.co2eNote),
    },
  };

  return { plan: sanitized, sanitizerTriggered };
}

export function sanitizeFollowUpOutput(
  reply: FollowUpResponse,
  hasPurifier: boolean,
  allowGrap: boolean
): { reply: FollowUpResponse; sanitizerTriggered: boolean } {
  let sanitizerTriggered = false;

  const ans = sanitizeTextField(reply.answer, hasPurifier, allowGrap);
  const tip = sanitizeTextField(reply.actionTip, hasPurifier, allowGrap);
  if (ans.triggered || tip.triggered) {
    sanitizerTriggered = true;
  }

  return {
    reply: {
      answer: ans.value,
      actionTip: tip.value,
    },
    sanitizerTriggered,
  };
}

function buildActiveConstraints(
  telemetry: CityTelemetry,
  request: PlanRequest
): string[] {
  const constraints = [
    `CPCB NAQI ${telemetry.cpcb.naqi} (${telemetry.cpcb.category}, Dominant: ${telemetry.cpcb.dominantPollutant})`,
    `Safe 2h Window: ${telemetry.safeWindow.startLabel}–${telemetry.safeWindow.endLabel} (${telemetry.safeWindow.avgPm25} µg/m³)`,
    telemetry.cpcb.grap?.stage
      ? `Delhi-NCR ${telemetry.cpcb.grap.label}`
      : "Non-NCR CPCB Health Advisory Only (No GRAP)",
    request.hasPurifier
      ? "Purifier Available (HEPA Protocol Allowed)"
      : "Zero-Equipment Mandate (Forbid HEPA/MERV/Purifiers/DIY Fans)",
    "No Medical Diagnosis or Prescriptions",
  ];
  return constraints;
}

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
    `- Thermal Inversion Risk: ${telemetry.inversion.riskLevel} (Morning trap ratio ${telemetry.inversion.morningTrapRatio}×, Wind ${telemetry.inversion.windSpeedKmh} km/h, RH ${telemetry.inversion.relativeHumidityPct}%)`,
    `- Cleanest 2-Hour Daytime Window: ${telemetry.safeWindow.startLabel}–${telemetry.safeWindow.endLabel} (avg PM2.5 ${telemetry.safeWindow.avgPm25} µg/m³, ${telemetry.safeWindow.reductionVsMorningPct}% cleaner than morning peak)`,
    `- Household Baseline Dose: ${impact.baselineDailyInhaledUg} µg/day (${impact.baselineCigarettesPerDay} cig eq/day) -> Protected Dose: ${impact.protectedDailyInhaledUg} µg/day (${impact.cigarettesSavedPerDay} cig eq/day avoided, ${impact.weeklyCo2eSavedKg} kg CO2e/wk saved)`,
    `- Household Profile: Members=[${members.join(", ")}], Commute=${request.commuteMode}, Cooking=${request.cookingFuel}, UsesIncenseOrCoils=${request.usesIncenseOrCoils}, hasPurifier=${request.hasPurifier}`,
    `MANDATORY RULES:`,
    `1. ${grapRule}`,
    `2. ${equipmentRule}`,
    `3. Never diagnose medical conditions or prescribe medications/inhalers. Recommend consulting a doctor for persistent symptoms.`,
    `4. Keep every item crisp (1-2 concise sentences under 180 characters each), culturally grounded in Indian homes (tadka, pocha, morning walk, school bus, metro/auto), and directly tied to the numbers above.`,
  ].join("\n");
}

export function buildDeterministicFallbackPlan(
  telemetry: CityTelemetry,
  request: PlanRequest,
  impact: ImpactSummary
): GeminiPlan {
  const { cpcb, inversion, safeWindow } = telemetry;
  const grapPrefix =
    cpcb.grap?.stage !== null && cpcb.grap?.stage !== undefined
      ? `${cpcb.grap.label} active — `
      : "";

  const directives: GeminiPlan["familyDirectives"] = [];
  if (request.householdMembers.elderOrRespiratory) {
    directives.push({
      member: "Elder / Sensitive Member",
      riskLevel: cpcb.naqi > 200 ? "high" : "moderate",
      directive: `Skip outdoor walks during 6–9 AM (${inversion.morningTrapRatio}× denser smog); walk indoors or step out briefly only during ${safeWindow.startLabel}–${safeWindow.endLabel}.`,
    });
  }
  if (request.householdMembers.schoolChild) {
    directives.push({
      member: "Schoolchild",
      riskLevel: cpcb.naqi > 250 ? "high" : "moderate",
      directive: `Wear a snug N95 mask at the morning bus stop and shift outdoor play to ${safeWindow.startLabel}–${safeWindow.endLabel} (${safeWindow.avgPm25} µg/m³).`,
    });
  }
  if (request.householdMembers.adultCommuter) {
    directives.push({
      member: "Adult Commuter",
      riskLevel: cpcb.naqi > 200 ? "moderate" : "guarded",
      directive:
        request.commuteMode === "wfh"
          ? "Keep outer windows shut during morning and evening rush hours; air out briefly in the afternoon 2h safe window."
          : "Switch open roadside transit to Metro/AC recirculation or wear a nose-clip sealed N95 during peak traffic.",
    });
  }

  const bedroomProtocol = request.hasPurifier
    ? "Keep bedroom windows sealed during inversion hours and run your room purifier continuously on Auto/Medium."
    : "Tuck a damp cotton cloth under outer door gaps before bedtime, wet-mop (pocha) floors, and avoid burning mosquito coils or agarbatti.";

  const bedroomWhy = request.hasPurifier
    ? "Continuous filtration combined with sealed drafts keeps sleeping-room PM2.5 below outdoor spikes."
    : "Wet-mopping traps settled dust without resuspending particles, while damp door seals slow overnight smog infiltration.";

  const kitchenProtocol =
    request.cookingFuel === "electric_induction"
      ? "Cover pots with lids while simmering and crack the kitchen window only during the safe afternoon window."
      : "Turn on the exhaust fan (or crack only the kitchen window) while cooking tadka, cover pans, and close up once cooking ends.";

  const safeInMorning = safeWindow.startHour >= 6 && safeWindow.startHour <= 9;
  const safeInEvening = safeWindow.startHour >= 19;

  const morningBlock = safeInMorning
    ? {
        timeWindow: `${safeWindow.startLabel} – ${safeWindow.endLabel}`,
        title: "Cleanest Morning Window & Pocha",
        action: `PM2.5 is lowest during ${safeWindow.startLabel}–${safeWindow.endLabel} (${safeWindow.avgPm25} µg/m³ avg). Take outdoor walks now and finish wet pocha mopping indoors.`,
        tag: "shift" as const,
      }
    : {
        timeWindow: "06:00 – 09:30 AM",
        title: "Morning Inversion Lockdown",
        action: `Keep balcony doors shut; postpone morning walks and finish wet pocha mopping instead of dry jhadu sweeping.`,
        tag: "avoid" as const,
      };

  const windowOrMiddayBlock = safeInMorning
    ? {
        timeWindow: "01:00 – 04:00 PM",
        title: "Midday Traffic & Ozone Guard",
        action:
          "Limit prolonged afternoon roadside errands if ozone or traffic peaks; run kitchen exhaust while preparing lunch.",
        tag: "avoid" as const,
      }
    : {
        timeWindow: `${safeWindow.startLabel} – ${safeWindow.endLabel}`,
        title: "Cleanest 2-Hour Window",
        action: `Lowest PM2.5 slot (${safeWindow.avgPm25} µg/m³ avg, ${safeWindow.reductionVsMorningPct}% cleaner than morning peak). Cross-ventilate for 20 minutes and take outdoor walks now.`,
        tag: "shift" as const,
      };

  const eveningBlock = safeInEvening
    ? {
        timeWindow: `After ${safeWindow.endLabel}`,
        title: "Post-Window Night Seal",
        action: request.hasPurifier
          ? "Close outer windows after the clean window ends, stop incense/coils, and keep the bedroom purifier running on night mode."
          : "Close outer windows after the clean window ends, tuck a damp cloth draft seal at the main door, and replace coils/agarbatti with electric vaporizers.",
        tag: "indoor-hack" as const,
      }
    : {
        timeWindow: "07:30 – 10:30 PM",
        title: "Evening Seal & Zero-Smoke Night",
        action: request.hasPurifier
          ? "Close windows after sunset, stop incense/coils, and keep the bedroom purifier running on quiet night mode."
          : "Close windows after sunset, place a damp cloth draft seal at the main door bottom, and replace coils/agarbatti with electric vaporizers.",
        tag: "indoor-hack" as const,
      };

  return {
    headlineVerdict: `${grapPrefix}${telemetry.resolvedName} CPCB NAQI is ${cpcb.naqi} (${cpcb.category}), driven by ${cpcb.dominantPollutant}. Following all household protocols cuts daily inhaled PM2.5 by ${impact.doseReductionPct}% (${impact.cigarettesSavedPerDay} cig eq/day saved).`,
    inversionWarning: `${inversion.explanation} Favor ${safeWindow.startLabel}–${safeWindow.endLabel} for outdoor errands and ventilation.`,
    familyDirectives: directives,
    routineBlocks: [
      morningBlock,
      {
        timeWindow: "08:00 – 09:00 AM",
        title: "Tadka & School Transit Guard",
        action: `${kitchenProtocol} Ensure schoolchildren use a properly fitted N95 mask while waiting at traffic intersections.`,
        tag: "commute",
      },
      windowOrMiddayBlock,
      eveningBlock,
    ],
    roomHacks: [
      {
        room: "Bedroom",
        protocol: bedroomProtocol,
        whyItWorks: bedroomWhy,
      },
      {
        room: "Kitchen",
        protocol: kitchenProtocol,
        whyItWorks:
          "High-heat tadka and unvented LPG flames spike indoor PM2.5 and NO2 above ambient outdoor smog.",
      },
      {
        room: "Living Room & Entry",
        protocol:
          "Leave outdoor footwear at the threshold, wipe surfaces with a damp microfiber cloth, and strictly avoid agarbatti/dhoop smoke.",
        whyItWorks:
          "Prevents tracked-in road dust and indoor combustion smoke from lingering inside closed winter rooms.",
      },
      {
        room: "Commute",
        protocol:
          "Pinch the N95 nose bridge wire firmly so spectacles do not fog, or choose Metro/AC car recirculation over open auto-rickshaws.",
        whyItWorks:
          "Roadside tailpipe corridors reach 1.75× citywide PM2.5; an airtight nose-clip prevents unfiltered edge leakage.",
      },
    ],
    sustainableSwap: {
      title: "Metro / Shared Transit + Zero Indoor Burning",
      detail:
        "Shifting daily two-wheeler/car trips to Metro or carpooling and eliminating indoor combustion cuts both peak personal PM2.5 dose and neighbourhood tailpipe emissions.",
      co2eNote: `Saves ~${impact.weeklyCo2eSavedKg} kg CO2e/week while reducing inhaled exposure by ${impact.dailyDoseSavedUg} µg/day.`,
    },
  };
}

export function buildDeterministicFollowUpFallback(
  telemetry: CityTelemetry,
  request: PlanRequest,
  question: string
): FollowUpResponse {
  const { cpcb, safeWindow } = telemetry;
  const grapNote =
    cpcb.grap !== null ? ` (${cpcb.grap.label})` : "";
  const equipmentNote = request.hasPurifier
    ? "Keep your bedroom purifier running with windows closed outside the afternoon window."
    : "Use damp-cloth door seals, wet pocha mopping, and a properly fitted N95 outdoors.";

  return {
    answer: `For ${telemetry.resolvedName} right now, CPCB NAQI is ${cpcb.naqi} (${cpcb.category}${grapNote}) with ${cpcb.dominantPollutant} dominant. Regarding "${question.slice(0, 80)}", avoid 6–9 AM outdoor exposure and schedule essential outdoor activity inside ${safeWindow.startLabel}–${safeWindow.endLabel} (${safeWindow.avgPm25} µg/m³ avg, ${safeWindow.reductionVsMorningPct}% cleaner than morning peak).`,
    actionTip: equipmentNote,
  };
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
            maxOutputTokens: 1100,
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

export function buildInstantPreviewPlan(
  telemetry: CityTelemetry,
  request: PlanRequest,
  impact: ImpactSummary
): GeneratedPlanResult {
  const start = performance.now();
  const allowGrap = telemetry.cpcb.grap !== null;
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
      mode: "deterministic-preview",
      activeConstraints: buildActiveConstraints(telemetry, request),
      sanitizerTriggered,
      latencyMs: Math.max(1, Math.round(performance.now() - start)),
    },
  };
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
          contents: `Generate a structured, hyper-local winter air quality action plan for this Indian household in ${telemetry.resolvedName}.`,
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
      `Respond concisely to the household's follow-up question in 2–4 grounded sentences plus one concrete action tip.`,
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
