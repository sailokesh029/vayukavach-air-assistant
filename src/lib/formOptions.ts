import type { CommuteMode, CookingFuel } from "./schemas";

export const COMMUTE_LABELS: ReadonlyArray<{
  value: CommuteMode;
  label: string;
  short: string;
}> = [
  { value: "two_wheeler_auto", label: "Two-Wheeler / Open Auto", short: "2W / Auto" },
  { value: "walk_cycle", label: "Walk / Cycle", short: "Walk" },
  { value: "car_recirculate", label: "Car (AC Recirculate)", short: "AC Car" },
  { value: "metro_ac_bus", label: "Metro / AC Bus", short: "Metro" },
  { value: "wfh", label: "Work From Home", short: "WFH" },
];

export const COOKING_LABELS: ReadonlyArray<{
  value: CookingFuel;
  label: string;
}> = [
  { value: "lpg_no_exhaust", label: "LPG Stove (No Chimney/Exhaust)" },
  { value: "lpg_with_exhaust", label: "LPG Stove + Chimney/Exhaust" },
  { value: "electric_induction", label: "Electric Induction" },
];
