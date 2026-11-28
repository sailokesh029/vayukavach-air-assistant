"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import {
  Bike,
  Car,
  Clock,
  Footprints,
  Home,
  Layers,
  ShieldCheck,
  TrainFront,
  Users,
} from "lucide-react";
import type { CommuteMode, PlanRequest } from "@/lib/schemas";
import type { ActiveLevers, ActiveZoneExposure } from "@/lib/impactModel";

export interface InspectedHourTelemetry {
  hourLabel: string;
  pm25: number;
  windSpeedKmh: number;
  inversionRisk: "HIGH" | "MODERATE" | "LOW";
  naqi: number;
  colorHex: string;
}

export interface AtmosphericDome3DProps {
  city: string;
  naqi: number;
  pm25: number;
  windSpeedKmh: number;
  inversionRisk: "HIGH" | "MODERATE" | "LOW";
  protectedDoseUg: number;
  baselineDoseUg: number;
  colorHex: string;
  request: PlanRequest;
  activeLevers: ActiveLevers;
  zone: ActiveZoneExposure;
  inspectedHour?: InspectedHourTelemetry | null;
}

const emptySubscribe = () => () => {};
const reducedMotionSubscribe = (onStoreChange: () => void) => {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", onStoreChange);
  return () => mq.removeEventListener("change", onStoreChange);
};

function useIsClient(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    reducedMotionSubscribe,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false
  );
}

const DEG_TO_RAD = Math.PI / 180;
const DOME_RADIUS = 8.4;
const DOME_CENTER_Z = -1.6;
const GROUND_RADIUS = 13.6;
const EXCLUSION_RADIUS = DOME_RADIUS + 0.55;
const TEAL_RGB: [number, number, number] = [15, 118, 110];
const EMBER_RGB: [number, number, number] = [217, 119, 6];

const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));
const randRange = (min: number, max: number) =>
  min + Math.random() * (max - min);

function hexToRgb(hex: string): [number, number, number] {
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

const LID_ALTITUDE: Record<AtmosphericDome3DProps["inversionRisk"], number> = {
  HIGH: 5.4,
  MODERATE: 8.5,
  LOW: 11.2,
};

const LID_OPACITY: Record<AtmosphericDome3DProps["inversionRisk"], number> = {
  HIGH: 0.22,
  MODERATE: 0.12,
  LOW: 0.045,
};

const HEIGHT_GAMMA: Record<AtmosphericDome3DProps["inversionRisk"], number> = {
  HIGH: 2.25,
  MODERATE: 1.5,
  LOW: 1.0,
};

const LID_LABEL: Record<AtmosphericDome3DProps["inversionRisk"], string> = {
  HIGH: "Low Lid ~180m",
  MODERATE: "Mid Lid ~450m",
  LOW: "High Lid ~900m",
};

const COOKING_SHORT: Record<PlanRequest["cookingFuel"], string> = {
  lpg_no_exhaust: "LPG No Exhaust",
  lpg_with_exhaust: "LPG + Chimney",
  electric_induction: "Induction",
};

const PIN_TAG: Record<CommuteMode, string> = {
  wfh: "YOU · WFH",
  walk_cycle: "YOU · WALK",
  two_wheeler_auto: "YOU · 2W/AUTO",
  car_recirculate: "YOU · AC CAR",
  metro_ac_bus: "YOU · METRO",
};

const BASE_YAW = 35;
const BASE_PITCH = 27;
const MAX_ORBIT_DEG = 9;

interface BoxPalette {
  top: string;
  front: string;
  right: string;
  left: string;
  back: string;
}

const BUILDING_PALETTE: BoxPalette = {
  top: "#F8F6F0",
  front: "#E3DDD2",
  right: "#D1CABC",
  left: "#C7C0B0",
  back: "#D5CFC2",
};

const PARAPET_PALETTE: BoxPalette = {
  top: "#EFEBE1",
  front: "#D1CAB9",
  right: "#BFB7A6",
  left: "#B9B19F",
  back: "#C5BEB0",
};

const OUTER_TOWER_PALETTE: BoxPalette = {
  top: "#E2DDD2",
  front: "#CFC9BC",
  right: "#C0B9AB",
  left: "#B8B1A3",
  back: "#C5BFB2",
};

const BALCONY_SHIELD_PALETTE: BoxPalette = {
  top: "rgba(15, 118, 110, 0.18)",
  front: "rgba(15, 118, 110, 0.14)",
  right: "rgba(15, 118, 110, 0.12)",
  left: "rgba(15, 118, 110, 0.10)",
  back: "rgba(15, 118, 110, 0.10)",
};

const PURIFIER_PALETTE: BoxPalette = {
  top: "#2DD4BF",
  front: "#0F766E",
  right: "#0B5E57",
  left: "#0B5E57",
  back: "#0B5E57",
};

const COURTYARD_PALETTE: BoxPalette = {
  top: "rgba(15, 118, 110, 0.22)",
  front: "rgba(15, 118, 110, 0.42)",
  right: "rgba(15, 118, 110, 0.34)",
  left: "rgba(15, 118, 110, 0.28)",
  back: "rgba(15, 118, 110, 0.24)",
};

const AUTO_CHASSIS_PALETTE: BoxPalette = {
  top: "#FACC15",
  front: "#CA8A04",
  right: "#A16207",
  left: "#A16207",
  back: "#EAB308",
};

const AUTO_HOOD_PALETTE: BoxPalette = {
  top: "#15803D",
  front: "#166534",
  right: "#14532D",
  left: "#14532D",
  back: "#166534",
};

const CAR_PALETTE: BoxPalette = {
  top: "#F8FAFC",
  front: "#94A3B8",
  right: "#64748B",
  left: "#64748B",
  back: "#CBD5E1",
};

const METRO_PALETTE: BoxPalette = {
  top: "#F1F5F9",
  front: "#0F766E",
  right: "#1E293B",
  left: "#1E293B",
  back: "#334155",
};

function ModeIcon({ mode, colorHex }: { mode: CommuteMode; colorHex: string }) {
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

export function AtmosphericDome3D(props: AtmosphericDome3DProps) {
  const {
    city,
    naqi,
    windSpeedKmh,
    inversionRisk,
    protectedDoseUg,
    baselineDoseUg,
    colorHex,
    request,
    zone,
    inspectedHour = null,
  } = props;

  const activeNaqi = inspectedHour?.naqi ?? naqi;
  const activeRisk = inspectedHour?.inversionRisk ?? inversionRisk;
  const activeColorHex = inspectedHour?.colorHex ?? colorHex;

  const isClient = useIsClient();
  const reducedMotion = usePrefersReducedMotion();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef<AtmosphericDome3DProps>(props);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const redrawRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    propsRef.current = props;
    if (reducedMotion) {
      redrawRef.current?.();
    }
  }, [props, reducedMotion]);

  useEffect(() => {
    if (!isClient) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let rafId = 0;
    let lastTs = 0;
    let elapsed = 0;

    const initial = propsRef.current;
    const getAnchorForMode = (mode: CommuteMode, t: number): [number, number, number] => {
      const roadX = reducedMotion ? 0.4 : Math.sin(t * 0.42) * 4.5;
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
    };

    const startLoc = getAnchorForMode(initial.request.commuteMode, 0);
    const startNaqi = initial.inspectedHour?.naqi ?? initial.naqi;
    const startRisk = initial.inspectedHour?.inversionRisk ?? initial.inversionRisk;
    const startHex = initial.inspectedHour?.colorHex ?? initial.colorHex;

    const anim = {
      naqiNorm: clamp(startNaqi / 500, 0, 1),
      zoneNaqiNorm: clamp(initial.zone.zoneNaqi / 500, 0, 1),
      indoorPmNorm: clamp(initial.zone.indoorPm25 / 220, 0, 1),
      lidY: LID_ALTITUDE[startRisk],
      gamma: HEIGHT_GAMMA[startRisk],
      lidOpacity: LID_OPACITY[startRisk],
      rgb: hexToRgb(startHex) as [number, number, number],
      zoneRgb: hexToRgb(initial.zone.zoneColorHex) as [number, number, number],
      purifierMix: initial.request.hasPurifier ? 1 : 0,
      agarbattiMix: initial.request.usesIncenseOrCoils ? 1 : 0,
      sealMix: initial.activeLevers.wetSealZeroBurn ? 1 : 0,
      kitchenPlumeMix:
        initial.request.cookingFuel === "electric_induction"
          ? 0.06
          : initial.request.cookingFuel === "lpg_with_exhaust"
            ? 0.42
            : 1,
      locX: startLoc[0],
      locY: startLoc[1],
      locZ: startLoc[2],
      yaw: 0,
      pitch: 0,
      idleWeight: 1,
    };

    const outsideParticles = Array.from({ length: 165 }, () => ({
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

    const insideParticles = Array.from({ length: 42 }, (_, idx) => {
      const angle = (idx / 42) * Math.PI * 2 + randRange(-0.2, 0.2);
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

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = parent.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const renderFrame = (dt: number) => {
      if (width <= 0 || height <= 0) return;

      const current = propsRef.current;
      const { request: curReq, activeLevers: curLevers, zone: curZone } = current;
      const hourSpec = current.inspectedHour;
      const targetNaqi = hourSpec?.naqi ?? current.naqi;
      const targetRisk = hourSpec?.inversionRisk ?? current.inversionRisk;
      const targetWind = hourSpec?.windSpeedKmh ?? current.windSpeedKmh;
      const targetColorHex = hourSpec?.colorHex ?? current.colorHex;

      const lerpSlow = reducedMotion ? 1 : 1 - Math.exp(-dt * 4);
      const lerpFast = reducedMotion ? 1 : 1 - Math.exp(-dt * 7);
      const pointer = pointerRef.current;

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

      const kitchenTarget =
        curReq.cookingFuel === "electric_induction"
          ? 0.05
          : curReq.cookingFuel === "lpg_with_exhaust"
            ? 0.42
            : curLevers.kitchenTadkaProtocol
              ? 0.58
              : 1.0;
      anim.kitchenPlumeMix += (kitchenTarget - anim.kitchenPlumeMix) * lerpSlow;

      const targetRgb = hexToRgb(targetColorHex);
      const targetZoneRgb = hexToRgb(curZone.zoneColorHex);
      for (let i = 0; i < 3; i++) {
        anim.rgb[i] += (targetRgb[i] - anim.rgb[i]) * lerpSlow;
        anim.zoneRgb[i] += (targetZoneRgb[i] - anim.zoneRgb[i]) * lerpSlow;
      }

      const [targetX, targetY, targetZ] = getAnchorForMode(curReq.commuteMode, elapsed);
      anim.locX += (targetX - anim.locX) * lerpFast;
      anim.locY += (targetY - anim.locY) * lerpFast;
      anim.locZ += (targetZ - anim.locZ) * lerpFast;

      anim.yaw +=
        ((reducedMotion ? 0 : pointer.x * MAX_ORBIT_DEG) - anim.yaw) * lerpFast;
      anim.pitch +=
        ((reducedMotion ? 0 : pointer.y * MAX_ORBIT_DEG) - anim.pitch) *
        lerpFast;
      anim.idleWeight +=
        ((pointer.active || reducedMotion ? 0 : 1) - anim.idleWeight) *
        lerpFast;

      const yawRad =
        (BASE_YAW + anim.yaw + anim.idleWeight * Math.sin(elapsed * 0.36) * 2.1) *
        DEG_TO_RAD;
      const pitchRad =
        (BASE_PITCH +
          anim.pitch +
          anim.idleWeight * Math.sin(elapsed * 0.28 + 1) * 1.1) *
        DEG_TO_RAD;

      const cosY = Math.cos(yawRad);
      const sinY = Math.sin(yawRad);
      const cosP = Math.cos(pitchRad);
      const sinP = Math.sin(pitchRad);

      const scale = Math.min(width / 34, height / 23.2);
      const originX = width / 2;
      const originY = height * 0.65;

      const rotatePoint = (
        x: number,
        y: number,
        z: number
      ): [number, number, number] => {
        const rx = x * cosY + z * sinY;
        const rz = -x * sinY + z * cosY;
        return [rx, y * cosP - rz * sinP, y * sinP + rz * cosP];
      };

      const project = (
        x: number,
        y: number,
        z: number
      ): [number, number, number] => {
        const [rx, ry, rz] = rotatePoint(x, y, z);
        const persp = 1 + rz * 0.011;
        return [originX + rx * scale * persp, originY - ry * scale * persp, rz];
      };

      const smogRgba = (alpha: number) =>
        `rgba(${anim.rgb[0] | 0},${anim.rgb[1] | 0},${anim.rgb[2] | 0},${clamp(alpha, 0, 1)})`;

      const zoneRgba = (alpha: number) =>
        `rgba(${anim.zoneRgb[0] | 0},${anim.zoneRgb[1] | 0},${anim.zoneRgb[2] | 0},${clamp(alpha, 0, 1)})`;

      const drawPolygon = (
        pts: Array<[number, number, number]>,
        fill?: string | null,
        stroke?: string | null,
        lineWidth = 1
      ) => {
        ctx.beginPath();
        pts.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt[0], pt[1]);
          else ctx.lineTo(pt[0], pt[1]);
        });
        ctx.closePath();
        if (fill) {
          ctx.fillStyle = fill;
          ctx.fill();
        }
        if (stroke) {
          ctx.strokeStyle = stroke;
          ctx.lineWidth = lineWidth;
          ctx.stroke();
        }
      };

      const circlePoints = (
        radius: number,
        y = 0,
        cx = 0,
        cz = 0,
        segments = 64
      ) =>
        Array.from({ length: segments }, (_, idx) => {
          const theta = (idx / segments) * Math.PI * 2;
          return project(
            cx + radius * Math.cos(theta),
            y,
            cz + radius * Math.sin(theta)
          );
        });

      const lidCompression = 1 - (anim.lidY - 5.4) / 5.8;

      // Sky gradient backdrop (warmer/brighter when dispersing low risk; richer haze on high risk)
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      skyGrad.addColorStop(0, "#EAE6DC");
      skyGrad.addColorStop(0.55, "#F3EFE7");
      skyGrad.addColorStop(1, "#F7F5F0");
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      // Soft ambient outer smog aura around the island perimeter
      const domeScreenCenter = project(0, 2.2, DOME_CENTER_Z);
      const hazeAura = ctx.createRadialGradient(
        domeScreenCenter[0],
        domeScreenCenter[1],
        DOME_RADIUS * scale * 0.72,
        domeScreenCenter[0],
        domeScreenCenter[1],
        GROUND_RADIUS * scale * 1.48
      );
      hazeAura.addColorStop(0, smogRgba(0));
      hazeAura.addColorStop(
        0.65,
        smogRgba(anim.naqiNorm * (0.09 + 0.14 * lidCompression))
      );
      hazeAura.addColorStop(1, smogRgba(0));
      ctx.fillStyle = hazeAura;
      ctx.fillRect(0, 0, width, height);

      // Soft studio tabletop contact shadow beneath the 3D island plinth
      drawPolygon(
        circlePoints(GROUND_RADIUS + 0.75, -0.78, 0.25, 0.45),
        "rgba(24, 24, 27, 0.08)"
      );
      drawPolygon(
        circlePoints(GROUND_RADIUS + 0.25, -0.58, 0.1, 0.2),
        "rgba(24, 24, 27, 0.11)"
      );

      // Extruded 3D stone plinth bevel rim (y = 0 down to y = -0.52 along camera-facing arc)
      const plinthSegs = 64;
      const topRim = circlePoints(GROUND_RADIUS, 0, 0, 0, plinthSegs);
      const botRim = circlePoints(GROUND_RADIUS, -0.52, 0, 0, plinthSegs);
      for (let i = 0; i < plinthSegs; i++) {
        const next = (i + 1) % plinthSegs;
        if (topRim[i][2] > -1.5 || topRim[next][2] > -1.5) {
          drawPolygon(
            [topRim[i], topRim[next], botRim[next], botRim[i]],
            topRim[i][0] < originX ? "#CFC8B8" : "#C2BAA8"
          );
        }
      }

      // Ground disc top surface
      drawPolygon(topRim, "#EBE6DC", "#CEC7B7", 1.1);

      // Outer southern traffic highway completely outside the dome perimeter
      drawPolygon(
        [
          project(-10.8, 0.01, 7.3),
          project(10.8, 0.01, 7.3),
          project(8.8, 0.01, 9.9),
          project(-8.8, 0.01, 9.9),
        ],
        "#D5CFC1"
      );

      ctx.setLineDash([7, 7]);
      ctx.strokeStyle = "rgba(252, 251, 248, 0.94)";
      ctx.lineWidth = 1.25;
      const laneA = project(-9.6, 0.02, 8.6);
      const laneB = project(9.6, 0.02, 8.6);
      ctx.beginPath();
      ctx.moveTo(laneA[0], laneA[1]);
      ctx.lineTo(laneB[0], laneB[1]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Protected dome floor tint
      const indoorWarmMix = clamp(
        anim.indoorPmNorm * (1 - anim.purifierMix * 0.45),
        0,
        1
      );
      const floorTintAlpha = 0.09 + 0.08 * anim.purifierMix;
      drawPolygon(
        circlePoints(DOME_RADIUS, 0.02, 0, DOME_CENTER_Z),
        indoorWarmMix > 0.55 && !curReq.hasPurifier
          ? `rgba(180, 120, 60, ${0.07 + 0.05 * indoorWarmMix})`
          : `rgba(15, 118, 110, ${floorTintAlpha})`
      );

      if (!reducedMotion) {
        const pulse = (elapsed * 0.45) % 1;
        const ringR = 1.2 + pulse * (DOME_RADIUS - 1.4);
        drawPolygon(
          circlePoints(ringR, 0.03, 0, DOME_CENTER_Z),
          null,
          `rgba(15, 118, 110, ${(1 - pulse) * (0.26 + 0.2 * anim.purifierMix)})`,
          1.2
        );
      }

      // Soft ground shadow under apartment tower
      drawPolygon(
        [
          project(-4.35, 0.03, -5.75),
          project(2.05, 0.03, -5.75),
          project(2.25, 0.03, -1.45),
          project(-4.15, 0.03, -1.45),
        ],
        "rgba(24, 24, 27, 0.10)"
      );

      const domeBreath = 1 + (reducedMotion ? 0 : Math.sin(elapsed * 1.1) * 0.004);
      const drawDomeArcRibs = (backHalf: boolean) => {
        const latAngles = [24, 50, 72];
        for (const deg of latAngles) {
          const lat = deg * DEG_TO_RAD;
          const r = DOME_RADIUS * Math.cos(lat) * domeBreath;
          const y = DOME_RADIUS * Math.sin(lat) * domeBreath;
          const pts = circlePoints(r, y, 0, DOME_CENTER_Z, 48);
          ctx.beginPath();
          let started = false;
          for (let i = 0; i < pts.length; i++) {
            const pt = pts[i];
            const isBack = pt[2] < domeScreenCenter[2];
            if (isBack === backHalf) {
              if (!started) {
                ctx.moveTo(pt[0], pt[1]);
                started = true;
              } else {
                ctx.lineTo(pt[0], pt[1]);
              }
            } else {
              started = false;
            }
          }
          ctx.strokeStyle = backHalf
            ? "rgba(15, 118, 110, 0.14)"
            : "rgba(15, 118, 110, 0.28)";
          ctx.lineWidth = backHalf ? 0.7 : 0.9;
          ctx.stroke();
        }

        // 4 clean meridian structural glass ribs
        for (let m = 0; m < 4; m++) {
          const phi = (m * Math.PI) / 4;
          ctx.beginPath();
          let started = false;
          for (let s = 0; s <= 24; s++) {
            const theta = (s / 24) * Math.PI;
            const px = DOME_RADIUS * Math.cos(theta) * Math.cos(phi) * domeBreath;
            const py = DOME_RADIUS * Math.sin(theta) * domeBreath;
            const pz = DOME_CENTER_Z + DOME_RADIUS * Math.cos(theta) * Math.sin(phi) * domeBreath;
            const pt = project(px, py, pz);
            const isBack = pt[2] < domeScreenCenter[2];
            if (isBack === backHalf) {
              if (!started) {
                ctx.moveTo(pt[0], pt[1]);
                started = true;
              } else {
                ctx.lineTo(pt[0], pt[1]);
              }
            } else {
              started = false;
            }
          }
          ctx.strokeStyle = backHalf
            ? "rgba(15, 118, 110, 0.14)"
            : "rgba(15, 118, 110, 0.30)";
          ctx.lineWidth = backHalf ? 0.7 : 0.9;
          ctx.stroke();
        }
      };

      // Draw far dome structural ribs behind interior architecture
      drawDomeArcRibs(true);

      const drawables: Array<{ depth: number; draw: () => void }> = [];

      const pushBox = (
        x1: number,
        x2: number,
        y1: number,
        y2: number,
        z1: number,
        z2: number,
        palette: BoxPalette,
        stroke: string | null,
        options?: {
          windows?: { front: [number, number]; right: [number, number] };
          smogVeil?: number;
          depthBias?: number;
        }
      ) => {
        const faces: Array<{
          normal: [number, number, number];
          corners: Array<[number, number, number]>;
          fill: string;
          winGrid?: [number, number];
        }> = [
          {
            normal: [0, 1, 0],
            corners: [
              [x1, y2, z2],
              [x2, y2, z2],
              [x2, y2, z1],
              [x1, y2, z1],
            ],
            fill: palette.top,
          },
          {
            normal: [0, 0, 1],
            corners: [
              [x1, y1, z2],
              [x2, y1, z2],
              [x2, y2, z2],
              [x1, y2, z2],
            ],
            fill: palette.front,
            winGrid: options?.windows?.front,
          },
          {
            normal: [1, 0, 0],
            corners: [
              [x2, y1, z2],
              [x2, y1, z1],
              [x2, y2, z1],
              [x2, y2, z2],
            ],
            fill: palette.right,
            winGrid: options?.windows?.right,
          },
          {
            normal: [-1, 0, 0],
            corners: [
              [x1, y1, z1],
              [x1, y1, z2],
              [x1, y2, z2],
              [x1, y2, z1],
            ],
            fill: palette.left,
          },
          {
            normal: [0, 0, -1],
            corners: [
              [x2, y1, z1],
              [x1, y1, z1],
              [x1, y2, z1],
              [x2, y2, z1],
            ],
            fill: palette.back,
          },
        ];

        const veil = options?.smogVeil ?? 0;
        const depthBias = options?.depthBias ?? 0;

        for (const face of faces) {
          if (rotatePoint(...face.normal)[2] <= 0) continue;
          const projected = face.corners.map((c) => project(c[0], c[1], c[2]));
          const depth =
            projected.reduce((sum, pt) => sum + pt[2], 0) / 4 + depthBias;
          drawables.push({
            depth,
            draw: () => {
              drawPolygon(projected, face.fill, stroke ?? undefined, 0.85);
              if (face.winGrid) {
                const [cols, rows] = face.winGrid;
                const [c0, c1, , c3] = face.corners;
                for (let r = 0; r < rows; r++) {
                  for (let c = 0; c < cols; c++) {
                    const lit = (r * 7 + c * 3) % 5 === 0;
                    const pane = (
                      [
                        [c + 0.22, r + 0.24],
                        [c + 0.78, r + 0.24],
                        [c + 0.78, r + 0.76],
                        [c + 0.22, r + 0.76],
                      ] as Array<[number, number]>
                    ).map(([u, v]) => {
                      const fu = u / cols;
                      const fv = v / rows;
                      return project(
                        c0[0] + (c1[0] - c0[0]) * fu + (c3[0] - c0[0]) * fv,
                        c0[1] + (c1[1] - c0[1]) * fu + (c3[1] - c0[1]) * fv,
                        c0[2] + (c1[2] - c0[2]) * fu + (c3[2] - c0[2]) * fv
                      );
                    });
                    drawPolygon(
                      pane,
                      lit ? "rgba(217, 160, 60, 0.65)" : "rgba(24, 24, 27, 0.16)",
                      "rgba(24, 24, 27, 0.08)",
                      0.5
                    );
                  }
                }
              }
              if (veil > 0.01) {
                drawPolygon(projected, smogRgba(veil));
              }
            },
          });
        }
      };

      // Helper for sculpted grounded vehicles
      const pushVehicleShadow = (vx: number, vz: number, rx: number, rz: number) => {
        const sPts = Array.from({ length: 18 }, (_, i) => {
          const theta = (i / 18) * Math.PI * 2;
          return project(vx + rx * Math.cos(theta), 0.03, vz + rz * Math.sin(theta));
        });
        drawPolygon(sPts, "rgba(24, 24, 27, 0.16)");
      };

      // Outside smog-veiled neighboring apartment silhouettes
      const outerVeil = clamp(0.1 + anim.naqiNorm * (0.28 + 0.16 * lidCompression), 0.08, 0.54);
      pushBox(-11.0, -8.7, 0, 5.1, -6.5, -3.7, OUTER_TOWER_PALETTE, "#B4ADA0", {
        windows: { front: [2, 4], right: [2, 4] },
        smogVeil: outerVeil,
        depthBias: -3,
      });
      pushBox(8.7, 11.2, 0, 4.3, -5.8, -3.0, OUTER_TOWER_PALETTE, "#B4ADA0", {
        windows: { front: [2, 3], right: [2, 3] },
        smogVeil: outerVeil,
        depthBias: -3,
      });

      // Protected Indian apartment tower + rooftop parapet, solar deck & water tank
      pushBox(-4.1, 1.5, 0, 7.6, -5.5, -2.0, BUILDING_PALETTE, "#ABA494", {
        windows: { front: [4, 6], right: [3, 6] },
        depthBias: -1.8,
      });
      pushBox(-4.2, 1.6, 7.6, 7.95, -5.6, -1.9, PARAPET_PALETTE, "#ABA494", {
        depthBias: -1.4,
      });
      pushBox(-3.5, -1.8, 7.95, 8.8, -4.9, -3.4, PARAPET_PALETTE, "#9F9887", {
        depthBias: -1.2,
      });
      pushBox(-0.1, 0.85, 7.95, 8.65, -4.6, -3.7, PURIFIER_PALETTE, "#0B5E57", {
        depthBias: -1.1,
      });
      // Solar glass roof tile array on terrace
      pushBox(-1.4, 0.9, 7.95, 8.1, -3.1, -2.2, METRO_PALETTE, "#334155", {
        depthBias: -1.05,
      });

      // Illuminated Kitchen Bay on lower front-right facade reflecting cookingFuel
      const kitchenQuad = [
        project(-0.9, 0.4, -1.97),
        project(1.15, 0.4, -1.97),
        project(1.15, 2.05, -1.97),
        project(-0.9, 2.05, -1.97),
      ];
      const kitchenCenter = project(0.12, 1.2, -1.97);
      drawables.push({
        depth: kitchenCenter[2] - 0.5,
        draw: () => {
          const isInduction = curReq.cookingFuel === "electric_induction";
          const bayFill = isInduction
            ? "rgba(14, 165, 233, 0.34)"
            : curReq.cookingFuel === "lpg_with_exhaust"
              ? "rgba(245, 158, 11, 0.42)"
              : "rgba(234, 88, 12, 0.55)";
          const bayStroke = isInduction ? "#0284C7" : "#EA580C";
          drawPolygon(kitchenQuad, bayFill, bayStroke, 1.2);
          ctx.fillStyle = isInduction
            ? "rgba(15, 118, 110, 0.85)"
            : "rgba(249, 115, 22, 0.9)";
          ctx.beginPath();
          ctx.arc(
            kitchenCenter[0],
            kitchenCenter[1] + (isInduction ? 0.1 : 0.2) * scale,
            scale * (isInduction ? 0.25 : 0.22),
            0,
            Math.PI * 2
          );
          ctx.fill();
        },
      });

      if (curReq.cookingFuel === "lpg_with_exhaust") {
        pushBox(1.5, 2.25, 1.75, 2.55, -3.9, -3.2, OUTER_TOWER_PALETTE, "#64748B", {
          depthBias: 0.2,
        });
        const ventOut = project(2.3, 2.25, -3.55);
        drawables.push({
          depth: ventOut[2] + 0.3,
          draw: () => {
            for (let p = 0; p < 4; p++) {
              const phase = (elapsed * 1.1 + p * 0.25) % 1;
              const px = ventOut[0] + phase * scale * 1.4;
              const py = ventOut[1] - phase * scale * 0.9;
              ctx.fillStyle = `rgba(120, 113, 108, ${(1 - phase) * 0.52})`;
              ctx.beginPath();
              ctx.arc(px, py, (0.14 + phase * 0.16) * scale, 0, Math.PI * 2);
              ctx.fill();
            }
          },
        });
      }

      // Balcony Veranda / WFH Desk Bay
      pushBox(
        -3.7,
        -0.7,
        3.85,
        4.02,
        -2.0,
        -0.2,
        { ...BUILDING_PALETTE, top: "#ECE7DC" },
        "#ABA494"
      );
      pushBox(
        -3.7,
        -0.7,
        4.02,
        4.92,
        -0.3,
        -0.2,
        BALCONY_SHIELD_PALETTE,
        "rgba(15, 118, 110, 0.6)",
        { depthBias: 0.45 }
      );
      pushBox(
        -3.7,
        -3.6,
        4.02,
        4.92,
        -2.0,
        -0.2,
        BALCONY_SHIELD_PALETTE,
        "rgba(15, 118, 110, 0.6)",
        { depthBias: 0.2 }
      );

      // Helper for sculpted grounded figures
      const pushPerson = (
        px: number,
        pyBase: number,
        pz: number,
        heightUnits: number,
        accentHex: string,
        headHex: string,
        options?: { cane?: boolean; backpack?: boolean; ringRadius?: number; ringStroke?: string }
      ) => {
        const feet = project(px, pyBase, pz);
        const waist = project(px, pyBase + heightUnits * 0.42, pz);
        const torsoTop = project(px, pyBase + heightUnits * 0.8, pz);
        const head = project(px, pyBase + heightUnits, pz);
        const ring = options?.ringRadius
          ? circlePoints(options.ringRadius, pyBase + 0.02, px, pz, 24)
          : null;
        const bag = options?.backpack ? project(px - 0.18, pyBase + heightUnits * 0.58, pz - 0.1) : null;
        const caneTop = options?.cane ? project(px + 0.3, pyBase + heightUnits * 0.55, pz + 0.1) : null;
        const caneBot = options?.cane ? project(px + 0.34, pyBase, pz + 0.1) : null;

        drawables.push({
          depth: feet[2] + 0.48,
          draw: () => {
            if (ring) {
              drawPolygon(
                ring,
                "rgba(15, 118, 110, 0.14)",
                options?.ringStroke ?? "rgba(15, 118, 110, 0.8)",
                1.15
              );
            }
            ctx.fillStyle = "rgba(24, 24, 27, 0.16)";
            ctx.beginPath();
            ctx.ellipse(feet[0], feet[1], scale * 0.25, scale * 0.11, 0, 0, Math.PI * 2);
            ctx.fill();

            if (caneTop && caneBot) {
              ctx.strokeStyle = "#78716C";
              ctx.lineWidth = Math.max(1.2, scale * 0.06);
              ctx.beginPath();
              ctx.moveTo(caneTop[0], caneTop[1]);
              ctx.lineTo(caneBot[0], caneBot[1]);
              ctx.stroke();
            }
            if (bag) {
              ctx.fillStyle = "#D97706";
              ctx.beginPath();
              ctx.arc(bag[0], bag[1], Math.max(2.6, scale * 0.16), 0, Math.PI * 2);
              ctx.fill();
            }
            // Legs + torso
            ctx.strokeStyle = "#18181B";
            ctx.lineWidth = Math.max(2.0, scale * 0.1);
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(feet[0] - scale * 0.07, feet[1]);
            ctx.lineTo(waist[0], waist[1]);
            ctx.moveTo(feet[0] + scale * 0.07, feet[1]);
            ctx.lineTo(waist[0], waist[1]);
            ctx.stroke();

            ctx.strokeStyle = accentHex;
            ctx.lineWidth = Math.max(3.4, scale * 0.2);
            ctx.beginPath();
            ctx.moveTo(waist[0], waist[1]);
            ctx.lineTo(torsoTop[0], torsoTop[1]);
            ctx.stroke();

            ctx.fillStyle = headHex;
            ctx.beginPath();
            ctx.arc(head[0], head[1], Math.max(2.6, scale * 0.17), 0, Math.PI * 2);
            ctx.fill();
          },
        });
      };

      // WFH Desk + resident inside balcony bay when commuteMode === "wfh"
      if (curReq.commuteMode === "wfh") {
        pushBox(-2.15, -1.25, 4.02, 4.42, -1.35, -0.75, BUILDING_PALETTE, "#0F766E", {
          depthBias: 0.3,
        });
        if (curReq.householdMembers.adultCommuter || !curReq.householdMembers.schoolChild) {
          pushPerson(-1.7, 4.02, -0.95, 1.02, "#0F766E", "#18181B");
        }
      }

      // HEPA Room Purifier tower on balcony
      if (anim.purifierMix > 0.08) {
        const topY = 4.02 + 1.2 * anim.purifierMix;
        pushBox(-3.35, -2.7, 4.02, topY, -1.55, -0.9, PURIFIER_PALETTE, "#094E48", {
          depthBias: 0.4,
        });
        const ventPt = project(-3.02, topY + 0.14, -1.22);
        drawables.push({
          depth: ventPt[2] + 0.65,
          draw: () => {
            const glowR = (0.44 + (reducedMotion ? 0 : Math.sin(elapsed * 3) * 0.09)) * scale;
            const g = ctx.createRadialGradient(
              ventPt[0],
              ventPt[1],
              0,
              ventPt[0],
              ventPt[1],
              glowR
            );
            g.addColorStop(0, `rgba(45, 212, 191, ${0.82 * anim.purifierMix})`);
            g.addColorStop(1, "rgba(15, 118, 110, 0)");
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(ventPt[0], ventPt[1], glowR, 0, Math.PI * 2);
            ctx.fill();
          },
        });
      }

      // Agarbatti / Mosquito Coil Ember & Curling Smoke Ribbons
      if (anim.agarbattiMix > 0.08) {
        const emberPt = project(-2.45, 4.18, -0.5);
        drawables.push({
          depth: emberPt[2] + 0.55,
          draw: () => {
            const smokeScale = (0.45 + 0.55 * (1 - anim.sealMix * 0.7)) * anim.agarbattiMix;
            ctx.fillStyle = `rgba(${EMBER_RGB[0]}, ${EMBER_RGB[1]}, ${EMBER_RGB[2]}, ${0.95 * anim.agarbattiMix})`;
            ctx.beginPath();
            ctx.arc(emberPt[0], emberPt[1], Math.max(2.2, scale * 0.13), 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = `rgba(120, 113, 108, ${0.42 * smokeScale})`;
            ctx.lineWidth = Math.max(1.2, scale * 0.08);
            for (let strand = 0; strand < 2; strand++) {
              ctx.beginPath();
              for (let stepIdx = 0; stepIdx <= 8; stepIdx++) {
                const frac = stepIdx / 8;
                const sx =
                  emberPt[0] +
                  Math.sin(elapsed * 2.2 + frac * 5 + strand * 1.8) * scale * 0.28 * frac;
                const sy = emberPt[1] - frac * scale * (1.2 + 1.1 * smokeScale);
                if (stepIdx === 0) ctx.moveTo(sx, sy);
                else ctx.lineTo(sx, sy);
              }
              ctx.stroke();
            }
          },
        });
      }

      // Protected Courtyard Sanctuary Pad inside the dome
      pushBox(1.6, 6.4, 0, 0.18, -0.2, 4.2, COURTYARD_PALETTE, "rgba(15, 118, 110, 0.85)", {
        depthBias: 0.15,
      });

      const drawTree = (tx: number, tz: number, h: number) => {
        const base = project(tx, 0.18, tz);
        const top = project(tx, 0.18 + h, tz);
        drawables.push({
          depth: base[2] + 0.35,
          draw: () => {
            ctx.fillStyle = "rgba(24, 24, 27, 0.14)";
            ctx.beginPath();
            ctx.ellipse(base[0] + scale * 0.1, base[1], scale * 0.55, scale * 0.24, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = "#6E5A47";
            ctx.lineWidth = Math.max(2.0, scale * 0.12);
            ctx.beginPath();
            ctx.moveTo(base[0], base[1]);
            ctx.lineTo(top[0], top[1]);
            ctx.stroke();

            // Volumetric multi-sphere tree canopy
            ctx.fillStyle = "rgba(11, 94, 87, 0.78)";
            ctx.beginPath();
            ctx.arc(top[0] + scale * 0.16, top[1] + scale * 0.12, scale * 0.44, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "rgba(15, 118, 110, 0.86)";
            ctx.beginPath();
            ctx.arc(top[0], top[1], scale * 0.54, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "rgba(45, 212, 191, 0.35)";
            ctx.beginPath();
            ctx.arc(top[0] - scale * 0.18, top[1] - scale * 0.18, scale * 0.34, 0, Math.PI * 2);
            ctx.fill();
          },
        });
      };
      drawTree(5.6, 0.7, 1.45);
      drawTree(2.2, 3.6, 1.15);

      if (curReq.householdMembers.elderOrRespiratory) {
        pushPerson(2.45, 0.18, 1.35, 1.24, "#52525B", "#3F3F46", {
          cane: true,
          ringRadius: 0.68,
        });
      }

      if (curReq.householdMembers.schoolChild) {
        pushPerson(4.95, 0.18, 1.85, 0.96, "#0F766E", "#18181B", {
          backpack: true,
          ringRadius: 0.62,
          ringStroke: "rgba(217, 119, 6, 0.85)",
        });
      }

      if (curReq.commuteMode === "walk_cycle") {
        pushPerson(3.65, 0.18, 3.3, 1.28, "#0F766E", "#18181B", {
          ringRadius: 0.88,
          ringStroke: curLevers.commuteShield ? "rgba(15, 118, 110, 0.92)" : zoneRgba(0.92),
        });
      }

      // Contoured Outside Vehicles reacting to commuteMode
      const roadX = reducedMotion ? 0.4 : Math.sin(elapsed * 0.42) * 4.5;
      if (curReq.commuteMode === "two_wheeler_auto") {
        pushBox(roadX - 0.85, roadX + 0.85, 0.14, 0.52, 8.05, 9.05, AUTO_CHASSIS_PALETTE, "#854D0E", {
          depthBias: 0.6,
        });
        pushBox(roadX - 0.55, roadX + 0.6, 0.52, 1.1, 8.12, 8.98, AUTO_HOOD_PALETTE, "#14532D", {
          depthBias: 0.68,
        });
        const w1 = project(roadX - 0.55, 0.16, 9.06);
        const w2 = project(roadX + 0.55, 0.16, 9.06);
        const headGlow = project(roadX + 0.9, 0.35, 8.55);
        const exhaust = project(roadX - 1.0, 0.3, 8.55);
        drawables.push({
          depth: exhaust[2] + 0.72,
          draw: () => {
            pushVehicleShadow(roadX, 8.55, 1.2, 0.75);
            for (const w of [w1, w2]) {
              ctx.fillStyle = "#18181B";
              ctx.beginPath();
              ctx.arc(w[0], w[1], Math.max(2.6, scale * 0.17), 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.fillStyle = "rgba(250, 204, 21, 0.45)";
            ctx.beginPath();
            ctx.arc(headGlow[0], headGlow[1], scale * 0.25, 0, Math.PI * 2);
            ctx.fill();
            for (let s = 0; s < 5; s++) {
              const frac = (elapsed * 1.4 + s * 0.2) % 1;
              ctx.fillStyle = smogRgba((1 - frac) * (0.45 + 0.35 * anim.naqiNorm));
              ctx.beginPath();
              ctx.arc(
                exhaust[0] - frac * scale * 2.1,
                exhaust[1] - frac * scale * 0.45,
                (0.16 + frac * 0.22) * scale,
                0,
                Math.PI * 2
              );
              ctx.fill();
            }
          },
        });
      } else if (curReq.commuteMode === "car_recirculate") {
        pushBox(roadX - 1.15, roadX + 1.15, 0.15, 0.62, 7.95, 9.15, CAR_PALETTE, "#334155", {
          depthBias: 0.6,
        });
        pushBox(roadX - 0.65, roadX + 0.6, 0.62, 1.06, 8.05, 9.05, PURIFIER_PALETTE, "#0F766E", {
          depthBias: 0.68,
        });
        const w1 = project(roadX - 0.72, 0.16, 9.16);
        const w2 = project(roadX + 0.72, 0.16, 9.16);
        const bubbleRing = circlePoints(1.75, 0.12, roadX, 8.55, 28);
        drawables.push({
          depth: project(roadX, 0.5, 8.55)[2] + 0.8,
          draw: () => {
            pushVehicleShadow(roadX, 8.55, 1.45, 0.85);
            for (const w of [w1, w2]) {
              ctx.fillStyle = "#18181B";
              ctx.beginPath();
              ctx.arc(w[0], w[1], Math.max(2.8, scale * 0.18), 0, Math.PI * 2);
              ctx.fill();
            }
            drawPolygon(
              bubbleRing,
              "rgba(15, 118, 110, 0.14)",
              "rgba(15, 118, 110, 0.9)",
              1.45
            );
          },
        });
      } else if (curReq.commuteMode === "metro_ac_bus") {
        pushBox(-8.6, 8.6, 1.38, 1.62, 10.65, 11.65, OUTER_TOWER_PALETTE, "#94A3B8", {
          depthBias: 0.3,
        });
        pushBox(-5.2, -4.6, 0, 1.38, 10.85, 11.45, OUTER_TOWER_PALETTE, "#94A3B8");
        pushBox(4.6, 5.2, 0, 1.38, 10.85, 11.45, OUTER_TOWER_PALETTE, "#94A3B8");
        pushBox(
          roadX * 1.1 - 2.1,
          roadX * 1.1 + 2.1,
          1.62,
          2.68,
          10.65,
          11.65,
          METRO_PALETTE,
          "#0F766E",
          {
            windows: { front: [4, 1], right: [1, 1] },
            depthBias: 0.75,
          }
        );
      }

      // Active Floating Location Beacon
      const pinBase = project(anim.locX, anim.locY - 0.65, anim.locZ);
      const pinFloatY = reducedMotion ? 0 : Math.sin(elapsed * 3.2) * 0.12;
      const pinCenter = project(anim.locX, anim.locY + 0.28 + pinFloatY, anim.locZ);
      const pinLabelText = PIN_TAG[curReq.commuteMode];
      drawables.push({
        depth: Math.max(pinBase[2], pinCenter[2]) + 4.0,
        draw: () => {
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = zoneRgba(0.85);
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(pinBase[0], pinBase[1]);
          ctx.lineTo(pinCenter[0], pinCenter[1]);
          ctx.stroke();
          ctx.setLineDash([]);

          const pinW = Math.max(66, pinLabelText.length * 6.8 + 16);
          const pinH = 20;
          const pxLeft = pinCenter[0] - pinW / 2;
          const pyTop = pinCenter[1] - pinH - 4;

          ctx.fillStyle = zoneRgba(0.95);
          ctx.beginPath();
          ctx.roundRect(pxLeft, pyTop, pinW, pinH, 999);
          ctx.fill();

          ctx.fillStyle = "#FCFBF8";
          ctx.font = "600 10px ui-monospace, SFMono-Regular, Menlo, monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(pinLabelText, pinCenter[0], pyTop + pinH / 2 + 0.5);

          ctx.fillStyle = zoneRgba(0.95);
          ctx.beginPath();
          ctx.arc(pinCenter[0], pinCenter[1], 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#FCFBF8";
          ctx.beginPath();
          ctx.arc(pinCenter[0], pinCenter[1], 1.8, 0, Math.PI * 2);
          ctx.fill();
        },
      });

      // Exterior ambient smog + wind streaks deflected smoothly around dome
      const windStep = targetWind * 0.18;
      const modeOutsideBoost =
        curReq.commuteMode === "two_wheeler_auto" ? 1.08 : 1.0;
      const activeOutsideCount = clamp(
        Math.round((115 + 45 * anim.naqiNorm) * modeOutsideBoost),
        80,
        outsideParticles.length
      );
      const compressionScale = 1 + 0.32 * lidCompression;

      outsideParticles.forEach((pt, idx) => {
        pt.visibility += ((idx < activeOutsideCount ? 1 : 0) - pt.visibility) * lerpSlow;
        if (!reducedMotion) {
          pt.x += windStep * pt.speed * dt;
          pt.phase += dt * 0.7;
          if (pt.x > GROUND_RADIUS) pt.x = -GROUND_RADIUS;
        }
        const dz = pt.z - DOME_CENTER_Z;
        const dist = Math.hypot(pt.x, dz);
        if (dist < EXCLUSION_RADIUS) {
          const push = EXCLUSION_RADIUS / Math.max(dist, 0.01);
          pt.x *= push;
          pt.z = DOME_CENTER_Z + (dz || pt.side * 0.1) * push;
          if (!reducedMotion) {
            pt.z += pt.side * windStep * pt.speed * dt * 1.4;
          }
        }
        if (pt.visibility < 0.02) return;

        const py =
          Math.pow(pt.yNorm, anim.gamma) * anim.lidY * 0.96 +
          Math.sin(pt.phase) * 0.08;
        const pScreen = project(pt.x, py, pt.z);
        const alpha = clamp(
          (0.14 + 0.58 * anim.naqiNorm) * pt.alpha * pt.visibility,
          0,
          1
        );
        const radiusPx =
          pt.radius * (0.7 + anim.naqiNorm * 0.85) * (scale / 16) * compressionScale;
        const trail =
          windStep > 0.5 && !reducedMotion
            ? project(pt.x - Math.min(2.8, windStep * 0.55), py, pt.z)
            : null;

        drawables.push({
          depth: pScreen[2],
          draw: () => {
            if (trail) {
              ctx.strokeStyle = smogRgba(alpha * 0.48);
              ctx.lineWidth = Math.max(0.7, radiusPx * 0.55);
              ctx.beginPath();
              ctx.moveTo(pScreen[0], pScreen[1]);
              ctx.lineTo(trail[0], trail[1]);
              ctx.stroke();
            }
            ctx.fillStyle = smogRgba(alpha);
            ctx.beginPath();
            ctx.arc(pScreen[0], pScreen[1], radiusPx, 0, Math.PI * 2);
            ctx.fill();
          },
        });
      });

      // Inside dome particles driven directly by indoorPm25, purifier, cooking & agarbatti
      const activeInsideCount = clamp(
        Math.round(
          8 +
            anim.indoorPmNorm * 24 +
            anim.kitchenPlumeMix * 6 +
            anim.agarbattiMix * (1 - anim.sealMix * 0.65) * 8
        ),
        6,
        insideParticles.length
      );

      insideParticles.forEach((pt, idx) => {
        pt.visibility += ((idx < activeInsideCount ? 1 : 0) - pt.visibility) * lerpSlow;
        if (!reducedMotion) {
          pt.phase += dt * 0.55;
          pt.x += Math.sin(elapsed * 0.35 + pt.phase) * 0.34 * dt;
          pt.z += Math.cos(elapsed * 0.28 + pt.phase * 1.3) * 0.34 * dt;
          pt.y += Math.sin(elapsed * 0.42 + pt.phase) * 0.26 * dt;
          pt.y = clamp(pt.y, 0.5, 6.8);
          const dz = pt.z - DOME_CENTER_Z;
          const dist = Math.hypot(pt.x, dz);
          if (dist > DOME_RADIUS - 1.2) {
            const factor = (DOME_RADIUS - 1.2) / dist;
            pt.x *= factor;
            pt.z = DOME_CENTER_Z + dz * factor;
          }
        }
        if (pt.visibility < 0.02) return;
        const pScreen = project(pt.x, pt.y, pt.z);
        const isSmokeSpeck =
          pt.kind === "smoke" &&
          (anim.kitchenPlumeMix > 0.2 || anim.agarbattiMix > 0.2) &&
          anim.purifierMix < 0.7;
        const radiusPx =
          pt.radius * (isSmokeSpeck ? 1.05 : 0.85) * (scale / 16);

        drawables.push({
          depth: pScreen[2],
          draw: () => {
            ctx.fillStyle = isSmokeSpeck
              ? `rgba(${EMBER_RGB[0]},${EMBER_RGB[1]},${EMBER_RGB[2]},${0.52 * pt.alpha * pt.visibility})`
              : `rgba(${TEAL_RGB[0]},${TEAL_RGB[1]},${TEAL_RGB[2]},${0.55 * pt.alpha * pt.visibility})`;
            ctx.beginPath();
            ctx.arc(pScreen[0], pScreen[1], radiusPx, 0, Math.PI * 2);
            ctx.fill();
          },
        });
      });

      drawables.sort((a, b) => a.depth - b.depth);
      for (const item of drawables) item.draw();

      // Thermal inversion lid quad with circular dome cutout
      const lidHalf = 13.4;
      const lidQuad = [
        project(-lidHalf, anim.lidY, -lidHalf),
        project(lidHalf, anim.lidY, -lidHalf),
        project(lidHalf, anim.lidY, lidHalf),
        project(-lidHalf, anim.lidY, lidHalf),
      ];

      ctx.save();
      ctx.beginPath();
      lidQuad.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt[0], pt[1]);
        else ctx.lineTo(pt[0], pt[1]);
      });
      ctx.closePath();

      const intersectR =
        anim.lidY < DOME_RADIUS - 0.5
          ? Math.sqrt(Math.max(0, DOME_RADIUS * DOME_RADIUS - anim.lidY * anim.lidY))
          : 0;
      if (intersectR > 0.6) {
        const hole = circlePoints(intersectR, anim.lidY, 0, DOME_CENTER_Z, 48);
        ctx.moveTo(hole[0][0], hole[0][1]);
        for (let i = hole.length - 1; i >= 0; i--) {
          ctx.lineTo(hole[i][0], hole[i][1]);
        }
        ctx.closePath();
      }
      ctx.fillStyle = smogRgba(anim.lidOpacity);
      ctx.fill("evenodd");
      ctx.restore();

      ctx.setLineDash([6, 6]);
      drawPolygon(lidQuad, null, smogRgba(0.28 + anim.lidOpacity * 1.9), 1.05);
      ctx.setLineDash([]);

      // Glass Pavilion Front Shell: smooth radial glass fill + upper-left specular highlight
      const domeTop = project(0, DOME_RADIUS * domeBreath, DOME_CENTER_Z);
      const baseRing = circlePoints(DOME_RADIUS * domeBreath, 0.03, 0, DOME_CENTER_Z, 64);
      const domeScreenR = Math.hypot(baseRing[0][0] - domeScreenCenter[0], baseRing[0][1] - domeScreenCenter[1]);
      const domeHeightScreen = Math.abs(baseRing[16][1] - domeTop[1]);

      const glassFill = ctx.createRadialGradient(
        domeScreenCenter[0] - domeScreenR * 0.38,
        domeTop[1] + domeHeightScreen * 0.25,
        domeScreenR * 0.08,
        domeScreenCenter[0],
        domeScreenCenter[1],
        Math.max(domeScreenR * 1.05, 10)
      );
      glassFill.addColorStop(0, "rgba(255, 255, 255, 0.24)");
      glassFill.addColorStop(0.55, "rgba(15, 118, 110, 0.04)");
      glassFill.addColorStop(1, "rgba(15, 118, 110, 0.14)");

      ctx.beginPath();
      ctx.ellipse(
        domeScreenCenter[0],
        project(0, 0, DOME_CENTER_Z)[1],
        Math.max(8, domeScreenR),
        Math.max(8, Math.abs(project(0, 0, DOME_CENTER_Z)[1] - domeTop[1])),
        0,
        Math.PI,
        0
      );
      ctx.closePath();
      ctx.fillStyle = glassFill;
      ctx.fill();

      drawDomeArcRibs(false);

      // Glowing dome base perimeter ring
      drawPolygon(
        baseRing,
        null,
        `rgba(15, 118, 110, ${0.65 + 0.2 * anim.purifierMix})`,
        1.75
      );
    };

    resize();
    renderFrame(0);

    const ro = new ResizeObserver(() => {
      resize();
      renderFrame(0);
    });
    if (canvas.parentElement) {
      ro.observe(canvas.parentElement);
    }

    const step = (ts: number) => {
      const dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.05) : 0.016;
      lastTs = ts;
      elapsed += dt;
      renderFrame(dt);
      rafId = requestAnimationFrame(step);
    };

    if (reducedMotion) {
      redrawRef.current = () => renderFrame(0);
    } else {
      redrawRef.current = null;
      rafId = requestAnimationFrame(step);
    }

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      redrawRef.current = null;
    };
  }, [isClient, reducedMotion]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    pointerRef.current = {
      x: clamp(((e.clientX - rect.left) / rect.width - 0.5) * 2, -1, 1),
      y: clamp(((e.clientY - rect.top) / rect.height - 0.5) * 2, -1, 1),
      active: true,
    };
  };

  const resetPointer = () => {
    pointerRef.current = { x: 0, y: 0, active: false };
  };

  const doseCutPct = Math.round(
    (1 - clamp(protectedDoseUg / Math.max(baselineDoseUg, 1), 0, 1)) * 100
  );

  const memberParts: string[] = [];
  if (request.householdMembers.elderOrRespiratory) memberParts.push("Elder");
  if (request.householdMembers.schoolChild) memberParts.push("Child");
  if (request.householdMembers.adultCommuter) memberParts.push("Adult");
  const configSummary = [
    memberParts.join("+"),
    COOKING_SHORT[request.cookingFuel],
    request.usesIncenseOrCoils ? "Agarbatti" : null,
    request.hasPurifier ? "Purifier" : null,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <div
      className="relative h-[350px] sm:h-[390px] lg:h-[415px] w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
      style={{ touchAction: "pan-y" }}
      onPointerMove={handlePointerMove}
      onPointerLeave={resetPointer}
      onPointerUp={resetPointer}
    >
      {!isClient ? (
        <div className="h-full w-full bg-[var(--bg-muted)]" />
      ) : (
        <canvas
          ref={canvasRef}
          className="absolute inset-0 h-full w-full"
          role="img"
          aria-label={`3D atmospheric view of ${city} (City AQI ${activeNaqi}) in ${zone.zoneLabel} mode. Zone PM2.5 ${zone.zonePm25} micrograms per cubic meter, Zone AQI ${zone.zoneNaqi}, inversion risk ${activeRisk}, wind ${inspectedHour?.windSpeedKmh ?? windSpeedKmh} kilometres per hour.`}
        />
      )}

      {/* Top HUD Bar */}
      <div className="pointer-events-none absolute inset-x-2.5 top-2.5 sm:inset-x-3 sm:top-3 flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 sm:gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 backdrop-blur-sm px-2.5 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs text-[var(--text-primary)]">
          <ModeIcon mode={request.commuteMode} colorHex={zone.zoneColorHex} />
          <span className="font-medium whitespace-nowrap">{zone.zoneLabel}</span>
          <span className="h-3 w-px bg-[var(--border-subtle)]" />
          <span className="tabular-nums whitespace-nowrap">
            PM2.5{" "}
            <span
              className="font-mono font-semibold"
              style={{ color: zone.zoneColorHex }}
            >
              {inspectedHour ? inspectedHour.pm25 : zone.zonePm25}
            </span>
            {", "}AQI{" "}
            <span
              className="font-mono font-semibold"
              style={{ color: inspectedHour ? activeColorHex : zone.zoneColorHex }}
            >
              {inspectedHour ? inspectedHour.naqi : zone.zoneNaqi}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 backdrop-blur-sm px-2.5 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs text-[var(--text-secondary)] tabular-nums">
          {inspectedHour ? (
            <>
              <Clock className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
              <span className="font-medium text-[var(--accent-primary)] whitespace-nowrap">
                {inspectedHour.hourLabel} Scrubber
              </span>
            </>
          ) : (
            <>
              <Layers className="h-3.5 w-3.5 shrink-0" style={{ color: activeColorHex }} aria-hidden="true" />
              <span className="whitespace-nowrap">{LID_LABEL[activeRisk]}</span>
            </>
          )}
        </div>
      </div>

      {/* Bottom HUD Bar */}
      <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 sm:inset-x-3 sm:bottom-3 flex flex-wrap items-center justify-between gap-1.5">
        <div className="hidden sm:flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 backdrop-blur-sm px-3 py-1.5 text-xs text-[var(--text-secondary)]">
          <Users className="h-3.5 w-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">{configSummary}</span>
        </div>

        <div className="ml-auto flex items-center gap-1.5 rounded-full border border-[var(--accent-primary)] bg-[var(--accent-surface)]/92 backdrop-blur-sm px-2.5 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-medium text-[var(--accent-primary)] tabular-nums">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Shield Active</span>
          <span className="font-mono font-semibold">-{doseCutPct}%</span>
          <span>dose</span>
        </div>
      </div>
    </div>
  );
}
