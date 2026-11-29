import { z } from "zod";

const CommuteModeSchema = z.enum([
  "two_wheeler_auto",
  "metro_ac_bus",
  "car_recirculate",
  "walk_cycle",
  "wfh",
]);

export type CommuteMode = z.infer<typeof CommuteModeSchema>;

const CookingFuelSchema = z.enum([
  "lpg_no_exhaust",
  "lpg_with_exhaust",
  "electric_induction",
]);

export type CookingFuel = z.infer<typeof CookingFuelSchema>;

const HouseholdMembersSchema = z
  .object({
    elderOrRespiratory: z.boolean().default(false),
    schoolChild: z.boolean().default(false),
    adultCommuter: z.boolean().default(true),
  })
  .refine(
    (m) => m.elderOrRespiratory || m.schoolChild || m.adultCommuter,
    "Select at least one household member profile."
  );

export const PlanRequestSchema = z.object({
  city: z
    .string()
    .trim()
    .min(2, "City name must be at least 2 characters.")
    .max(80, "City name must be 80 characters or fewer.")
    .regex(
      /^[a-zA-Z0-9\s,.-]+$/,
      "City name contains unsupported characters."
    ),
  hasPurifier: z.boolean(),
  commuteMode: CommuteModeSchema,
  cookingFuel: CookingFuelSchema,
  usesIncenseOrCoils: z.boolean().default(false),
  householdMembers: HouseholdMembersSchema,
});

export type PlanRequest = z.infer<typeof PlanRequestSchema>;

function stripControlCharacters(val: string): string {
  return val
    .split("")
    .map((ch) => {
      const code = ch.charCodeAt(0);
      return code < 32 || code === 127 ? " " : ch;
    })
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

export const FollowUpRequestSchema = PlanRequestSchema.extend({
  question: z
    .string()
    .transform(stripControlCharacters)
    .pipe(
      z
        .string()
        .min(3, "Follow-up question must be at least 3 characters.")
        .max(280, "Follow-up question must be 280 characters or fewer.")
    ),
});

export type FollowUpRequest = z.infer<typeof FollowUpRequestSchema>;

const RoutineTagSchema = z.enum([
  "avoid",
  "shift",
  "indoor-hack",
  "commute",
]);

const RoomCategorySchema = z.enum([
  "Bedroom",
  "Kitchen",
  "Living Room & Entry",
  "Commute",
]);

export const GeminiPlanSchema = z.object({
  headlineVerdict: z.string().min(10).max(400),
  inversionWarning: z.string().min(10).max(420),
  familyDirectives: z
    .array(
      z.object({
        member: z.string().min(2).max(80),
        riskLevel: z.enum(["high", "moderate", "guarded"]),
        directive: z.string().min(10).max(360),
      })
    )
    .min(1)
    .max(4),
  routineBlocks: z
    .array(
      z.object({
        timeWindow: z.string().min(3).max(60),
        title: z.string().min(3).max(100),
        action: z.string().min(10).max(360),
        tag: RoutineTagSchema,
      })
    )
    .min(3)
    .max(6),
  roomHacks: z
    .array(
      z.object({
        room: RoomCategorySchema,
        protocol: z.string().min(10).max(340),
        whyItWorks: z.string().min(10).max(320),
      })
    )
    .min(3)
    .max(5),
  sustainableSwap: z.object({
    title: z.string().min(4).max(120),
    detail: z.string().min(10).max(360),
    co2eNote: z.string().min(5).max(240),
  }),
});

export type GeminiPlan = z.infer<typeof GeminiPlanSchema>;

export const FollowUpResponseSchema = z.object({
  answer: z.string().min(10).max(550),
  actionTip: z.string().min(8).max(200),
});

export type FollowUpResponse = z.infer<typeof FollowUpResponseSchema>;

export interface HouseholdPreset {
  id: "delhi-ncr" | "hyderabad" | "bengaluru" | "mumbai";
  label: string;
  subtitle: string;
  payload: PlanRequest;
}

export const HOUSEHOLD_PRESETS: HouseholdPreset[] = [
  {
    id: "delhi-ncr",
    label: "Delhi-NCR",
    subtitle: "Winter Smog · No Purifier · Elder + Child",
    payload: {
      city: "Delhi",
      hasPurifier: false,
      commuteMode: "two_wheeler_auto",
      cookingFuel: "lpg_no_exhaust",
      usesIncenseOrCoils: true,
      householdMembers: {
        elderOrRespiratory: true,
        schoolChild: true,
        adultCommuter: true,
      },
    },
  },
  {
    id: "hyderabad",
    label: "Hyderabad",
    subtitle: "Morning Inversion · No Purifier · School Run",
    payload: {
      city: "Hyderabad",
      hasPurifier: false,
      commuteMode: "two_wheeler_auto",
      cookingFuel: "lpg_with_exhaust",
      usesIncenseOrCoils: false,
      householdMembers: {
        elderOrRespiratory: false,
        schoolChild: true,
        adultCommuter: true,
      },
    },
  },
  {
    id: "bengaluru",
    label: "Bengaluru",
    subtitle: "Traffic NO₂ · Has Purifier · Metro Commute",
    payload: {
      city: "Bengaluru",
      hasPurifier: true,
      commuteMode: "metro_ac_bus",
      cookingFuel: "electric_induction",
      usesIncenseOrCoils: false,
      householdMembers: {
        elderOrRespiratory: true,
        schoolChild: false,
        adultCommuter: true,
      },
    },
  },
  {
    id: "mumbai",
    label: "Mumbai",
    subtitle: "PM10 Dust · No Purifier · Walk/Cycle",
    payload: {
      city: "Mumbai",
      hasPurifier: false,
      commuteMode: "walk_cycle",
      cookingFuel: "lpg_no_exhaust",
      usesIncenseOrCoils: true,
      householdMembers: {
        elderOrRespiratory: false,
        schoolChild: true,
        adultCommuter: true,
      },
    },
  },
];

const DELHI_NCR_NORMALIZED = new Set([
  "delhi",
  "new delhi",
  "noida",
  "greater noida",
  "gurugram",
  "gurgaon",
  "ghaziabad",
  "faridabad",
]);

/**
 * GRAP Stages (I–IV) apply strictly to Delhi-NCR under CAQM mandates.
 * All other Indian cities receive standard CPCB NAQI Health Advisory bands.
 */
export function isDelhiNcrCity(city: string): boolean {
  const normalized = city.trim().toLowerCase().split(",")[0].trim();
  return DELHI_NCR_NORMALIZED.has(normalized);
}

/**
 * Strict Zero-Equipment Guardrail:
 * When hasPurifier === false, ALL mentions of HEPA, MERV, commercial air purifiers,
 * or DIY box-fan purifiers are forbidden.
 */
const FORBIDDEN_EQUIPMENT_PATTERNS = [
  /\b(?:hepa|merv)\b/i,
  /\b(?:air\s*purifier|purifiers?)\b/i,
  /\b(?:corsi[-\s]*rosenthal|box[-\s]*fan\s*(?:filter|purifier))\b/i,
  /\b(?:diy\s*(?:fan\s*)?(?:filter|purifier)|filter\s*fan)\b/i,
];

export function containsForbiddenEquipmentTerm(text: string): boolean {
  return FORBIDDEN_EQUIPMENT_PATTERNS.some((pattern) => pattern.test(text));
}
