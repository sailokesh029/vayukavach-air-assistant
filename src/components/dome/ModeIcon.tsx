"use client";

import { Bike, Car, Footprints, Home, TrainFront } from "lucide-react";
import type { CommuteMode } from "@/lib/schemas";

export function ModeIcon({
  mode,
  colorHex,
}: {
  mode: CommuteMode;
  colorHex: string;
}) {
  const cls = "h-3.5 w-3.5 shrink-0";
  switch (mode) {
    case "wfh":
      return <Home className={cls} style={{ color: colorHex }} aria-hidden="true" />;
    case "car_recirculate":
      return <Car className={cls} style={{ color: colorHex }} aria-hidden="true" />;
    case "metro_ac_bus":
      return <TrainFront className={cls} style={{ color: colorHex }} aria-hidden="true" />;
    case "walk_cycle":
      return <Footprints className={cls} style={{ color: colorHex }} aria-hidden="true" />;
    case "two_wheeler_auto":
    default:
      return <Bike className={cls} style={{ color: colorHex }} aria-hidden="true" />;
  }
}
