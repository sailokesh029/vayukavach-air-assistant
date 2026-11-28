import {
  containsForbiddenEquipmentTerm,
  type FollowUpResponse,
  type GeminiPlan,
  type PlanRequest,
} from "./schemas";
import type { CityTelemetry } from "./telemetry";
import type { ImpactSummary } from "./impactModel";

export const DEFAULT_PREVIEW_MODEL = "gemini-3.5-flash-lite";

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

const ZERO_EQUIPMENT_REPLACEMENT =
  "Tuck a damp cotton cloth along outer door gaps, wet-mop (pocha) instead of dry sweeping, and avoid agarbatti or mosquito coils indoors.";

const GRAP_STRIP_PATTERN = /\bGRAP\s*(?:Stage\s*[I|V|1-4]+)?\b/gi;

export function sanitizeTextField(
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

export function buildActiveConstraints(
  telemetry: CityTelemetry,
  request: PlanRequest
): string[] {
  return [
    `CPCB NAQI ${telemetry.cpcb.naqi} (${telemetry.cpcb.category}, Dominant: ${telemetry.cpcb.dominantPollutant})`,
    `Safe 2h Window: ${telemetry.safeWindow.startLabel}-${telemetry.safeWindow.endLabel} (${telemetry.safeWindow.avgPm25} µg/m³)`,
    telemetry.cpcb.grap?.stage
      ? `Delhi-NCR ${telemetry.cpcb.grap.label}`
      : "Non-NCR CPCB Health Advisory Only (No GRAP)",
    request.hasPurifier
      ? "Purifier Available (HEPA Protocol Allowed)"
      : "Zero-Equipment Mandate (Forbid HEPA/MERV/Purifiers/DIY Fans)",
    "No Medical Diagnosis or Prescriptions",
  ];
}

export function buildDeterministicFallbackPlan(
  telemetry: CityTelemetry,
  request: PlanRequest,
  impact: ImpactSummary
): GeminiPlan {
  const { cpcb, inversion, safeWindow } = telemetry;
  const grapPrefix =
    cpcb.grap?.stage !== null && cpcb.grap?.stage !== undefined
      ? `${cpcb.grap.label} active: `
      : "";

  const directives: GeminiPlan["familyDirectives"] = [];
  if (request.householdMembers.elderOrRespiratory) {
    directives.push({
      member: "Elder / Sensitive Member",
      riskLevel: cpcb.naqi > 200 ? "high" : "moderate",
      directive: `Skip outdoor walks during 6-9 AM (${inversion.morningTrapRatio}x denser smog); walk indoors or step out briefly only during ${safeWindow.startLabel}-${safeWindow.endLabel}.`,
    });
  }
  if (request.householdMembers.schoolChild) {
    directives.push({
      member: "Schoolchild",
      riskLevel: cpcb.naqi > 250 ? "high" : "moderate",
      directive: `Wear a snug N95 mask at the morning bus stop and shift outdoor play to ${safeWindow.startLabel}-${safeWindow.endLabel} (${safeWindow.avgPm25} µg/m³).`,
    });
  }
  if (request.householdMembers.adultCommuter) {
    const commuteDirective =
      request.commuteMode === "wfh"
        ? "Keep outer windows shut during morning and evening rush hours; air out briefly in the afternoon 2h safe window."
        : request.commuteMode === "car_recirculate"
          ? "Keep cabin AC on indoor recirculation mode through traffic bottlenecks and crack windows only outside main roads."
          : request.commuteMode === "metro_ac_bus"
            ? "Use the climate-controlled Metro/AC coach and wear a sealed N95 while walking to the station."
            : "Switch open roadside transit to Metro/AC recirculation or wear a nose-clip sealed N95 during peak traffic.";

    directives.push({
      member: "Adult Commuter",
      riskLevel: cpcb.naqi > 200 ? "moderate" : "guarded",
      directive: commuteDirective,
    });
  }

  const bedroomProtocol = request.hasPurifier
    ? "Keep bedroom windows sealed during inversion hours and run your room purifier continuously on Auto/Medium."
    : request.usesIncenseOrCoils
      ? "Tuck a damp cotton cloth under outer door gaps before bedtime, wet-mop (pocha) floors, and stop burning agarbatti or mosquito coils indoors."
      : "Tuck a damp cotton cloth under outer door gaps before bedtime, wet-mop (pocha) floors instead of dry jhadu sweeping.";

  const bedroomWhy = request.hasPurifier
    ? "Continuous filtration combined with sealed drafts keeps sleeping-room PM2.5 below outdoor spikes."
    : "Wet-mopping traps settled dust without resuspending particles, while damp door seals slow overnight smog infiltration.";

  const kitchenProtocol =
    request.cookingFuel === "electric_induction"
      ? "Cover pots with lids while simmering on induction and crack the kitchen window only during the safe afternoon window."
      : request.cookingFuel === "lpg_with_exhaust"
        ? "Run the kitchen chimney or exhaust fan continuously during tadka cooking, cover pans, and shut vents once cooking finishes."
        : "Turn on the exhaust fan (or crack only the kitchen window) while cooking tadka on LPG, cover pans, and close up once cooking ends.";

  const entryProtocol = request.usesIncenseOrCoils
    ? "Leave outdoor footwear at the threshold, damp-wipe surfaces daily, and swap agarbatti/dhoop or mosquito coils for flameless alternatives."
    : "Leave outdoor footwear at the threshold and wipe entry surfaces with a damp microfiber cloth to catch tracked-in road dust.";

  const safeInMorning = safeWindow.startHour >= 6 && safeWindow.startHour <= 9;
  const safeInEvening = safeWindow.startHour >= 19;

  const morningBlock = safeInMorning
    ? {
        timeWindow: `${safeWindow.startLabel} - ${safeWindow.endLabel}`,
        title: "Cleanest Morning Window & Pocha",
        action: `PM2.5 is lowest during ${safeWindow.startLabel}-${safeWindow.endLabel} (${safeWindow.avgPm25} µg/m³ avg). Take outdoor walks now and finish wet pocha mopping indoors.`,
        tag: "shift" as const,
      }
    : {
        timeWindow: "06:00 - 09:30 AM",
        title: "Morning Inversion Lockdown",
        action:
          "Keep balcony doors shut; postpone morning walks and finish wet pocha mopping instead of dry jhadu sweeping.",
        tag: "avoid" as const,
      };

  const windowOrMiddayBlock = safeInMorning
    ? {
        timeWindow: "01:00 - 04:00 PM",
        title: "Midday Traffic & Ozone Guard",
        action:
          "Limit prolonged afternoon roadside errands if ozone or traffic peaks; vent the kitchen while preparing lunch.",
        tag: "avoid" as const,
      }
    : {
        timeWindow: `${safeWindow.startLabel} - ${safeWindow.endLabel}`,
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
        timeWindow: "07:30 - 10:30 PM",
        title: "Evening Seal & Zero-Smoke Night",
        action: request.hasPurifier
          ? "Close windows after sunset, stop incense/coils, and keep the bedroom purifier running on quiet night mode."
          : "Close windows after sunset, place a damp cloth draft seal at the main door bottom, and replace coils/agarbatti with electric vaporizers.",
        tag: "indoor-hack" as const,
      };

  return {
    headlineVerdict: `${grapPrefix}${telemetry.resolvedName} CPCB NAQI is ${cpcb.naqi} (${cpcb.category}), driven by ${cpcb.dominantPollutant}. Following all household protocols cuts daily inhaled PM2.5 by ${impact.doseReductionPct}% (${impact.cigarettesSavedPerDay} cig eq/day saved).`,
    inversionWarning: `${inversion.explanation} Favor ${safeWindow.startLabel}-${safeWindow.endLabel} for outdoor errands and ventilation.`,
    familyDirectives: directives,
    routineBlocks: [
      morningBlock,
      {
        timeWindow: "08:00 - 09:00 AM",
        title: "Tadka & School Transit Guard",
        action: `${kitchenProtocol} Ensure commuters and schoolchildren use a fitted N95 mask near busy intersections.`,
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
        protocol: entryProtocol,
        whyItWorks:
          "Prevents tracked-in road dust and indoor combustion smoke from lingering inside closed winter rooms.",
      },
      {
        room: "Commute",
        protocol:
          "Pinch the N95 nose bridge wire firmly so spectacles do not fog, or choose Metro/AC car recirculation over open auto-rickshaws.",
        whyItWorks:
          "Roadside tailpipe corridors reach 1.75x citywide PM2.5; an airtight nose-clip prevents unfiltered edge leakage.",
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
  const grapNote = cpcb.grap !== null ? ` (${cpcb.grap.label})` : "";
  const equipmentNote = request.hasPurifier
    ? "Keep your bedroom purifier running with windows closed outside the afternoon window."
    : "Use damp-cloth door seals, wet pocha mopping, and a properly fitted N95 outdoors.";

  return {
    answer: `For ${telemetry.resolvedName} right now, CPCB NAQI is ${cpcb.naqi} (${cpcb.category}${grapNote}) with ${cpcb.dominantPollutant} dominant. Regarding "${question.slice(0, 80)}", avoid 6-9 AM outdoor exposure and schedule essential outdoor activity inside ${safeWindow.startLabel}-${safeWindow.endLabel} (${safeWindow.avgPm25} µg/m³ avg, ${safeWindow.reductionVsMorningPct}% cleaner than morning peak).`,
    actionTip: equipmentNote,
  };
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
      model: DEFAULT_PREVIEW_MODEL,
      mode: "deterministic-preview",
      activeConstraints: buildActiveConstraints(telemetry, request),
      sanitizerTriggered,
      latencyMs: Math.max(1, Math.round(performance.now() - start)),
    },
  };
}
