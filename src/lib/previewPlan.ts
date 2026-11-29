import type { FollowUpResponse, GeminiPlan, PlanRequest } from "./schemas";
import type { CityTelemetry } from "./telemetryTypes";
import type { ImpactSummary } from "./impactModel";
import {
  buildActiveConstraints,
  DEFAULT_PREVIEW_MODEL,
  sanitizeFollowUpOutput,
  sanitizePlanOutput,
  type GeminiAuditMetadata,
  type GeneratedFollowUpResult,
  type GeneratedPlanResult,
} from "./sanitizer";

export {
  buildActiveConstraints,
  DEFAULT_PREVIEW_MODEL,
  sanitizeFollowUpOutput,
  sanitizePlanOutput,
  type GeminiAuditMetadata,
  type GeneratedFollowUpResult,
  type GeneratedPlanResult,
};

function resolveAdultCommuteDirective(mode: PlanRequest["commuteMode"]): string {
  switch (mode) {
    case "wfh":
      return "Keep outer windows shut during morning and evening rush hours; air out briefly in the afternoon 2h safe window.";
    case "car_recirculate":
      return "Keep cabin AC on indoor recirculation mode through traffic bottlenecks and crack windows only outside main roads.";
    case "metro_ac_bus":
      return "Use the climate-controlled Metro/AC coach and wear a sealed N95 while walking to the station.";
    default:
      return "Switch open roadside transit to Metro/AC recirculation or wear a nose-clip sealed N95 during peak traffic.";
  }
}

function buildFamilyDirectives(
  telemetry: CityTelemetry,
  request: PlanRequest
): GeminiPlan["familyDirectives"] {
  const { cpcb, inversion, safeWindow } = telemetry;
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
    directives.push({
      member: "Adult Commuter",
      riskLevel: cpcb.naqi > 200 ? "moderate" : "guarded",
      directive: resolveAdultCommuteDirective(request.commuteMode),
    });
  }

  return directives;
}

function resolveKitchenProtocol(fuel: PlanRequest["cookingFuel"]): string {
  if (fuel === "electric_induction") {
    return "Cover pots with lids while simmering on induction and crack the kitchen window only during the safe afternoon window.";
  }
  if (fuel === "lpg_with_exhaust") {
    return "Run the kitchen chimney or exhaust fan continuously during tadka cooking, cover pans, and shut vents once cooking finishes.";
  }
  return "Turn on the exhaust fan (or crack only the kitchen window) while cooking tadka on LPG, cover pans, and close up once cooking ends.";
}

function buildRoutineBlocks(
  telemetry: CityTelemetry,
  request: PlanRequest,
  kitchenProtocol: string
): GeminiPlan["routineBlocks"] {
  const { safeWindow } = telemetry;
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

  const eveningTime = safeInEvening
    ? `After ${safeWindow.endLabel}`
    : "07:30 - 10:30 PM";
  const eveningTitle = safeInEvening
    ? "Post-Window Night Seal"
    : "Evening Seal & Zero-Smoke Night";
  const eveningAction = request.hasPurifier
    ? "Close outer windows after sunset, stop incense/coils, and keep the bedroom purifier running on quiet night mode."
    : "Close outer windows after sunset, tuck a damp cloth draft seal at the main door, and replace coils/agarbatti with electric vaporizers.";

  return [
    morningBlock,
    {
      timeWindow: "08:00 - 09:00 AM",
      title: "Tadka & School Transit Guard",
      action: `${kitchenProtocol} Ensure commuters and schoolchildren use a fitted N95 mask near busy intersections.`,
      tag: "commute",
    },
    windowOrMiddayBlock,
    {
      timeWindow: eveningTime,
      title: eveningTitle,
      action: eveningAction,
      tag: "indoor-hack",
    },
  ];
}

function resolveBedroomProtocol(request: PlanRequest): string {
  if (request.hasPurifier) {
    return "Keep bedroom windows sealed during inversion hours and run your room purifier continuously on Auto/Medium.";
  }
  if (request.usesIncenseOrCoils) {
    return "Tuck a damp cotton cloth under outer door gaps before bedtime, wet-mop (pocha) floors, and stop burning agarbatti or mosquito coils indoors.";
  }
  return "Tuck a damp cotton cloth under outer door gaps before bedtime, wet-mop (pocha) floors instead of dry jhadu sweeping.";
}

function buildRoomHacks(
  request: PlanRequest,
  kitchenProtocol: string
): GeminiPlan["roomHacks"] {
  const bedroomProtocol = resolveBedroomProtocol(request);

  const bedroomWhy = request.hasPurifier
    ? "Continuous filtration combined with sealed drafts keeps sleeping-room PM2.5 below outdoor spikes."
    : "Wet-mopping traps settled dust without resuspending particles, while damp door seals slow overnight smog infiltration.";

  const entryProtocol = request.usesIncenseOrCoils
    ? "Leave outdoor footwear at the threshold, damp-wipe surfaces daily, and swap agarbatti/dhoop or mosquito coils for flameless alternatives."
    : "Leave outdoor footwear at the threshold and wipe entry surfaces with a damp microfiber cloth to catch tracked-in road dust.";

  return [
    { room: "Bedroom", protocol: bedroomProtocol, whyItWorks: bedroomWhy },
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
  ];
}

/**
 * Deterministically builds a complete, domain-grounded Indian household plan
 * parameterized by CPCB NAQI, inversion risk, 2h safe window, and fuel/commute.
 */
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
  const kitchenProtocol = resolveKitchenProtocol(request.cookingFuel);

  return {
    headlineVerdict: `${grapPrefix}${telemetry.resolvedName} CPCB NAQI is ${cpcb.naqi} (${cpcb.category}), driven by ${cpcb.dominantPollutant}. Following all household protocols cuts daily inhaled PM2.5 by ${impact.doseReductionPct}% (${impact.cigarettesSavedPerDay} cig eq/day saved).`,
    inversionWarning: `${inversion.explanation} Favor ${safeWindow.startLabel}-${safeWindow.endLabel} for outdoor errands and ventilation.`,
    familyDirectives: buildFamilyDirectives(telemetry, request),
    routineBlocks: buildRoutineBlocks(telemetry, request, kitchenProtocol),
    roomHacks: buildRoomHacks(request, kitchenProtocol),
    sustainableSwap: {
      title: "Metro / Shared Transit + Zero Indoor Burning",
      detail:
        "Shifting daily two-wheeler/car trips to Metro or carpooling and eliminating indoor combustion cuts both peak personal PM2.5 dose and neighbourhood tailpipe emissions.",
      co2eNote: `Saves ~${impact.weeklyCo2eSavedKg} kg CO2e/week while reducing inhaled exposure by ${impact.dailyDoseSavedUg} µg/day.`,
    },
  };
}

/**
 * Generates a deterministic follow-up response grounded in current telemetry.
 */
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

/**
 * Builds an instant zero-latency server/API preview using deterministic rules
 * while live Gemini synthesis runs asynchronously.
 */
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
