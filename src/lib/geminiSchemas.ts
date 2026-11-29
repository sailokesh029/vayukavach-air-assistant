import { Type, type Schema } from "@google/genai";
import type { PlanRequest } from "./schemas";
import type { CityTelemetry } from "./telemetryTypes";
import type { ImpactSummary } from "./impactModel";

/**
 * Strict OpenAPI responseSchema forcing Gemini structured output to satisfy
 * GeminiPlanSchema without fragile text parsing.
 */
export const PLAN_RESPONSE_SCHEMA: Schema = {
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

/**
 * Structured OpenAPI responseSchema for conversational follow-up responses.
 */
export const FOLLOWUP_RESPONSE_SCHEMA: Schema = {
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

/**
 * Builds the telemetry-grounded system instruction injecting CPCB readings,
 * Delhi-NCR GRAP scope rules, Zero-Equipment constraints, and medical guardrails.
 */
export function buildSystemInstruction(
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
  if (request.householdMembers.elderOrRespiratory) {
    members.push("Elder (65+ or respiratory sensitivity)");
  }
  if (request.householdMembers.schoolChild) {
    members.push("Schoolchild (morning school bus/run)");
  }
  if (request.householdMembers.adultCommuter) {
    members.push("Working Adult Commuter");
  }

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
