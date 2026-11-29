import type { CommuteMode, CookingFuel } from "@/lib/schemas";
import {
  DOME_CENTER_Z,
  GROUND_RADIUS,
  HEIGHT_GAMMA,
  LID_ALTITUDE,
  LID_OPACITY,
  MAX_ORBIT_DEG,
  type AtmosphericDome3DProps,
} from "./domeConstants";

export interface OutsideParticle {
  x: number;
  z: number;
  yNorm: number;
  speed: number;
  phase: number;
  radius: number;
  alpha: number;
  side: -1 | 1;
  visibility: number;
}

export interface InsideParticle {
  x: number;
  z: number;
  y: number;
  phase: number;
  radius: number;
  alpha: number;
  kind: "smoke" | "clean";
  visibility: number;
}

export interface DomeAnimState {
  naqiNorm: number;
  zoneNaqiNorm: number;
  indoorPmNorm: number;
  lidY: number;
  gamma: number;
  lidOpacity: number;
  rgb: [number, number, number];
  zoneRgb: [number, number, number];
  purifierMix: number;
  agarbattiMix: number;
  sealMix: number;
  kitchenPlumeMix: number;
  locX: number;
  locY: number;
  locZ: number;
  yaw: number;
  pitch: number;
  idleWeight: number;
}

export interface RotationTrig {
  cosY: number;
  sinY: number;
  cosP: number;
  sinP: number;
}

export const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));

export const randRange = (min: number, max: number): number =>
  min + Math.random() * (max - min);

/**
 * Converts a 3-digit or 6-digit hex color string into `[r, g, b]` channels.
 */
export function hexToRgb(hex: string): [number, number, number] {
  const clean = (hex || "#0F766E").replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const parsed = Number.parseInt(full, 16) || 0;
  return [(parsed >> 16) & 255, (parsed >> 8) & 255, parsed & 255];
}

export function rgba(rgb: readonly [number, number, number], alpha: number): string {
  return `rgba(${rgb[0] | 0},${rgb[1] | 0},${rgb[2] | 0},${clamp(alpha, 0, 1)})`;
}

/**
 * Returns the 3D scene anchor coordinates `[x, y, z]` for the active transit beacon.
 */
export function getAnchorForMode(
  mode: CommuteMode,
  elapsed: number,
  reducedMotion: boolean
): [number, number, number] {
  const roadX = reducedMotion ? 0.4 : Math.sin(elapsed * 0.42) * 4.5;
  switch (mode) {
    case "wfh":
      return [-1.7, 5.2, -0.95];
    case "walk_cycle":
      return [3.65, 1.55, 3.3];
    case "two_wheeler_auto":
      return [roadX, 1.65, 8.55];
    case "car_recirculate":
      return [roadX, 1.5, 8.55];
    case "metro_ac_bus":
      return [roadX * 1.1, 3.05, 11.15];
  }
}

export function getCookingTargetMix(
  fuel: CookingFuel,
  tadkaProtocolActive: boolean
): number {
  if (fuel === "electric_induction") return 0.05;
  if (fuel === "lpg_with_exhaust") return 0.42;
  return tadkaProtocolActive ? 0.58 : 1.0;
}

export function rotatePoint(
  x: number,
  y: number,
  z: number,
  trig: RotationTrig
): [number, number, number] {
  const rx = x * trig.cosY + z * trig.sinY;
  const rz = -x * trig.sinY + z * trig.cosY;
  return [rx, y * trig.cosP - rz * trig.sinP, y * trig.sinP + rz * trig.cosP];
}

export function projectIsoPoint(
  x: number,
  y: number,
  z: number,
  trig: RotationTrig,
  originX: number,
  originY: number,
  scale: number
): [number, number, number] {
  const [rx, ry, rz] = rotatePoint(x, y, z, trig);
  const persp = 1 + rz * 0.011;
  return [originX + rx * scale * persp, originY - ry * scale * persp, rz];
}

export function createOutsideParticles(count = 165): OutsideParticle[] {
  return Array.from({ length: count }, () => ({
    x: randRange(-GROUND_RADIUS, GROUND_RADIUS),
    z: randRange(-GROUND_RADIUS, GROUND_RADIUS),
    yNorm: Math.random(),
    speed: randRange(0.65, 1.35),
    phase: randRange(0, Math.PI * 2),
    radius: randRange(1.0, 2.3),
    alpha: randRange(0.42, 0.96),
    side: Math.random() < 0.5 ? -1 : 1,
    visibility: 0,
  }));
}

export function createInsideParticles(count = 42): InsideParticle[] {
  return Array.from({ length: count }, (_, idx) => {
    const angle = (idx / count) * Math.PI * 2 + randRange(-0.2, 0.2);
    const dist = 6.2 * Math.sqrt(Math.random());
    return {
      x: dist * Math.cos(angle),
      z: DOME_CENTER_Z + dist * Math.sin(angle),
      y: randRange(0.6, 6.8),
      phase: randRange(0, Math.PI * 2),
      radius: randRange(0.85, 1.85),
      alpha: randRange(0.48, 0.95),
      kind: idx % 3 === 0 ? "smoke" : "clean",
      visibility: 0,
    };
  });
}

export function createInitialAnimState(
  initial: AtmosphericDome3DProps,
  reducedMotion: boolean
): DomeAnimState {
  const startLoc = getAnchorForMode(initial.request.commuteMode, 0, reducedMotion);
  const startNaqi = initial.inspectedHour?.naqi ?? initial.naqi;
  const startRisk = initial.inspectedHour?.inversionRisk ?? initial.inversionRisk;
  const startHex = initial.inspectedHour?.colorHex ?? initial.colorHex;

  return {
    naqiNorm: clamp(startNaqi / 500, 0, 1),
    zoneNaqiNorm: clamp(initial.zone.zoneNaqi / 500, 0, 1),
    indoorPmNorm: clamp(initial.zone.indoorPm25 / 220, 0, 1),
    lidY: LID_ALTITUDE[startRisk],
    gamma: HEIGHT_GAMMA[startRisk],
    lidOpacity: LID_OPACITY[startRisk],
    rgb: hexToRgb(startHex),
    zoneRgb: hexToRgb(initial.zone.zoneColorHex),
    purifierMix: initial.request.hasPurifier ? 1 : 0,
    agarbattiMix: initial.request.usesIncenseOrCoils ? 1 : 0,
    sealMix: initial.activeLevers.wetSealZeroBurn ? 1 : 0,
    kitchenPlumeMix: getCookingTargetMix(
      initial.request.cookingFuel,
      initial.activeLevers.kitchenTadkaProtocol
    ),
    locX: startLoc[0],
    locY: startLoc[1],
    locZ: startLoc[2],
    yaw: 0,
    pitch: 0,
    idleWeight: 1,
  };
}

/**
 * Exponentially interpolates all smoothed animation state properties toward
 * current props and pointer orbit targets.
 */
export function stepAnimState(
  anim: DomeAnimState,
  current: AtmosphericDome3DProps,
  pointer: { x: number; y: number; active: boolean },
  dt: number,
  elapsed: number,
  reducedMotion: boolean
): void {
  const { request: curReq, activeLevers: curLevers, zone: curZone } = current;
  const hourSpec = current.inspectedHour;
  const targetNaqi = hourSpec?.naqi ?? current.naqi;
  const targetRisk = hourSpec?.inversionRisk ?? current.inversionRisk;
  const targetColorHex = hourSpec?.colorHex ?? current.colorHex;

  const lerpSlow = reducedMotion ? 1 : 1 - Math.exp(-dt * 4);
  const lerpFast = reducedMotion ? 1 : 1 - Math.exp(-dt * 7);

  anim.naqiNorm += (clamp(targetNaqi / 500, 0, 1) - anim.naqiNorm) * lerpSlow;
  anim.zoneNaqiNorm +=
    (clamp(curZone.zoneNaqi / 500, 0, 1) - anim.zoneNaqiNorm) * lerpSlow;
  anim.indoorPmNorm +=
    (clamp(curZone.indoorPm25 / 220, 0, 1) - anim.indoorPmNorm) * lerpSlow;
  anim.lidY += (LID_ALTITUDE[targetRisk] - anim.lidY) * lerpSlow;
  anim.gamma += (HEIGHT_GAMMA[targetRisk] - anim.gamma) * lerpSlow;
  anim.lidOpacity += (LID_OPACITY[targetRisk] - anim.lidOpacity) * lerpSlow;
  anim.purifierMix += ((curReq.hasPurifier ? 1 : 0) - anim.purifierMix) * lerpSlow;
  anim.agarbattiMix +=
    ((curReq.usesIncenseOrCoils ? 1 : 0) - anim.agarbattiMix) * lerpSlow;
  anim.sealMix += ((curLevers.wetSealZeroBurn ? 1 : 0) - anim.sealMix) * lerpSlow;

  const kitchenTarget = getCookingTargetMix(
    curReq.cookingFuel,
    curLevers.kitchenTadkaProtocol
  );
  anim.kitchenPlumeMix += (kitchenTarget - anim.kitchenPlumeMix) * lerpSlow;

  const targetRgb = hexToRgb(targetColorHex);
  const targetZoneRgb = hexToRgb(curZone.zoneColorHex);
  for (let i = 0; i < 3; i++) {
    anim.rgb[i] += (targetRgb[i] - anim.rgb[i]) * lerpSlow;
    anim.zoneRgb[i] += (targetZoneRgb[i] - anim.zoneRgb[i]) * lerpSlow;
  }

  const [targetX, targetY, targetZ] = getAnchorForMode(
    curReq.commuteMode,
    elapsed,
    reducedMotion
  );
  anim.locX += (targetX - anim.locX) * lerpFast;
  anim.locY += (targetY - anim.locY) * lerpFast;
  anim.locZ += (targetZ - anim.locZ) * lerpFast;

  anim.yaw +=
    ((reducedMotion ? 0 : pointer.x * MAX_ORBIT_DEG) - anim.yaw) * lerpFast;
  anim.pitch +=
    ((reducedMotion ? 0 : pointer.y * MAX_ORBIT_DEG) - anim.pitch) * lerpFast;
  anim.idleWeight +=
    ((pointer.active || reducedMotion ? 0 : 1) - anim.idleWeight) * lerpFast;
}
