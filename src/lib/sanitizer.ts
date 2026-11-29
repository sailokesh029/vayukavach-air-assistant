import {
  containsForbiddenEquipmentTerm,
  type FollowUpResponse,
  type GeminiPlan,
  type PlanRequest,
} from "./schemas";
import type { CityTelemetry } from "./telemetryTypes";

export const DEFAULT_PREVIEW_MODEL = "gemini-3.1-flash-lite";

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

/**
 * Scrubs forbidden purifier/HEPA/DIY-filter mentions when `hasPurifier === false`
 * and strips off-scope GRAP terminology outside Delhi-NCR.
 */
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
 * Post-generation guardrail that inspects every string field in a generated
 * household plan to enforce Zero-Equipment and Delhi-NCR GRAP scope invariants.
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

/**
 * Sanitizes a follow-up Q&A reply against the Zero-Equipment and GRAP guardrails.
 */
export function sanitizeFollowUpOutput(
  reply: FollowUpResponse,
  hasPurifier: boolean,
  allowGrap: boolean
): { reply: FollowUpResponse; sanitizerTriggered: boolean } {
  const ans = sanitizeTextField(reply.answer, hasPurifier, allowGrap);
  const tip = sanitizeTextField(reply.actionTip, hasPurifier, allowGrap);

  return {
    reply: {
      answer: ans.value,
      actionTip: tip.value,
    },
    sanitizerTriggered: ans.triggered || tip.triggered,
  };
}

/**
 * Builds the human-readable list of active constraints displayed in the AuditDrawer.
 */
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
