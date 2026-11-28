"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { ShieldCheck, Wind } from "lucide-react";

export interface AtmosphericDome3DProps {
  city: string;
  naqi: number;
  pm25: number;
  windSpeedKmh: number;
  inversionRisk: "HIGH" | "MODERATE" | "LOW";
  protectedDoseUg: number;
  baselineDoseUg: number;
  hasPurifier: boolean;
  colorHex: string;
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
const DOME_RADIUS = 10;
const GROUND_RADIUS = 13;
const EXCLUSION_RADIUS = DOME_RADIUS + 0.6;
const TEAL_RGB: [number, number, number] = [15, 118, 110];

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
  HIGH: 5.5,
  MODERATE: 10.5,
  LOW: 14,
};

const LID_OPACITY: Record<AtmosphericDome3DProps["inversionRisk"], number> = {
  HIGH: 0.2,
  MODERATE: 0.11,
  LOW: 0.035,
};

const HEIGHT_GAMMA: Record<AtmosphericDome3DProps["inversionRisk"], number> = {
  HIGH: 2.3,
  MODERATE: 1.5,
  LOW: 1,
};

// Precompute geodesic hemisphere dome vertices & triangle indices
const SEGMENTS = 12;
const LATITUDE_DEGS = [0, 22.5, 45, 67.5];
const DOME_VERTICES: Array<[number, number, number]> = [];

LATITUDE_DEGS.forEach((deg, ringIdx) => {
  const lat = deg * DEG_TO_RAD;
  for (let i = 0; i < SEGMENTS; i++) {
    const lon = ((i + (ringIdx % 2) * 0.5) * 2 * Math.PI) / SEGMENTS;
    DOME_VERTICES.push([
      DOME_RADIUS * Math.cos(lat) * Math.cos(lon),
      DOME_RADIUS * Math.sin(lat),
      DOME_RADIUS * Math.cos(lat) * Math.sin(lon),
    ]);
  }
});
DOME_VERTICES.push([0, DOME_RADIUS, 0]);
const APEX_INDEX = LATITUDE_DEGS.length * SEGMENTS;

const vertexIndex = (ring: number, seg: number) =>
  ring * SEGMENTS + (((seg % SEGMENTS) + SEGMENTS) % SEGMENTS);

const DOME_TRIANGLES: Array<[number, number, number]> = [];
for (let r = 0; r < 3; r++) {
  for (let s = 0; s < SEGMENTS; s++) {
    const nextOffset = r % 2 === 0 ? s : s + 1;
    DOME_TRIANGLES.push([
      vertexIndex(r, s),
      vertexIndex(r, s + 1),
      vertexIndex(r + 1, nextOffset),
    ]);
    DOME_TRIANGLES.push([
      vertexIndex(r + 1, nextOffset),
      vertexIndex(r + 1, nextOffset + 1),
      vertexIndex(r, s + 1),
    ]);
  }
}
for (let s = 0; s < SEGMENTS; s++) {
  DOME_TRIANGLES.push([
    vertexIndex(3, s),
    vertexIndex(3, s + 1),
    APEX_INDEX,
  ]);
}

const BASE_YAW = 38;
const BASE_PITCH = 28;
const MAX_ORBIT_DEG = 9;

interface BoxPalette {
  top: string;
  front: string;
  right: string;
  left: string;
  back: string;
}

const BUILDING_PALETTE: BoxPalette = {
  top: "#F3F0E8",
  front: "#DDD7CA",
  right: "#CBC4B4",
  left: "#C4BDAB",
  back: "#D0CABB",
};

const BALCONY_SHIELD_PALETTE: BoxPalette = {
  top: "rgba(15, 118, 110, 0.20)",
  front: "rgba(15, 118, 110, 0.14)",
  right: "rgba(15, 118, 110, 0.12)",
  left: "rgba(15, 118, 110, 0.10)",
  back: "rgba(15, 118, 110, 0.10)",
};

const PURIFIER_PALETTE: BoxPalette = {
  top: "#14938A",
  front: "#0F766E",
  right: "#0C625B",
  left: "#0C625B",
  back: "#0C625B",
};

const COURTYARD_PALETTE: BoxPalette = {
  top: "rgba(15, 118, 110, 0.30)",
  front: "rgba(15, 118, 110, 0.38)",
  right: "rgba(15, 118, 110, 0.28)",
  left: "rgba(15, 118, 110, 0.22)",
  back: "rgba(15, 118, 110, 0.20)",
};

export function AtmosphericDome3D(props: AtmosphericDome3DProps) {
  const {
    city,
    naqi,
    pm25,
    windSpeedKmh,
    inversionRisk,
    protectedDoseUg,
    baselineDoseUg,
    colorHex,
  } = props;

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
    const anim = {
      naqiNorm: clamp(initial.naqi / 500, 0, 1),
      lidY: LID_ALTITUDE[initial.inversionRisk],
      gamma: HEIGHT_GAMMA[initial.inversionRisk],
      lidOpacity: LID_OPACITY[initial.inversionRisk],
      rgb: hexToRgb(initial.colorHex) as [number, number, number],
      doseRatio: clamp(
        initial.protectedDoseUg / Math.max(initial.baselineDoseUg, 1),
        0,
        1
      ),
      yaw: 0,
      pitch: 0,
      idleWeight: 1,
    };

    const outsideParticles = Array.from({ length: 150 }, () => ({
      x: randRange(-GROUND_RADIUS, GROUND_RADIUS),
      z: randRange(-GROUND_RADIUS, GROUND_RADIUS),
      yNorm: Math.random(),
      speed: randRange(0.6, 1.4),
      phase: randRange(0, Math.PI * 2),
      radius: randRange(0.9, 2.2),
      alpha: randRange(0.4, 1),
      side: Math.random() < 0.5 ? -1 : 1,
      visibility: 0,
    }));

    const insideParticles = Array.from({ length: 30 }, () => {
      const angle = randRange(0, Math.PI * 2);
      const dist = 7.6 * Math.sqrt(Math.random());
      return {
        x: dist * Math.cos(angle),
        z: dist * Math.sin(angle),
        y: randRange(0.4, 6.8),
        phase: randRange(0, Math.PI * 2),
        radius: randRange(0.7, 1.7),
        alpha: randRange(0.45, 0.95),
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
      const lerpSlow = reducedMotion ? 1 : 1 - Math.exp(-dt * 3);
      const lerpFast = reducedMotion ? 1 : 1 - Math.exp(-dt * 5);
      const pointer = pointerRef.current;

      anim.naqiNorm += (clamp(current.naqi / 500, 0, 1) - anim.naqiNorm) * lerpSlow;
      anim.lidY += (LID_ALTITUDE[current.inversionRisk] - anim.lidY) * lerpSlow;
      anim.gamma += (HEIGHT_GAMMA[current.inversionRisk] - anim.gamma) * lerpSlow;
      anim.lidOpacity +=
        (LID_OPACITY[current.inversionRisk] - anim.lidOpacity) * lerpSlow;
      anim.doseRatio +=
        (clamp(
          current.protectedDoseUg / Math.max(current.baselineDoseUg, 1),
          0,
          1
        ) -
          anim.doseRatio) *
        lerpSlow;

      const targetRgb = hexToRgb(current.colorHex);
      for (let i = 0; i < 3; i++) {
        anim.rgb[i] += (targetRgb[i] - anim.rgb[i]) * lerpSlow;
      }

      anim.yaw +=
        ((reducedMotion ? 0 : pointer.x * MAX_ORBIT_DEG) - anim.yaw) * lerpFast;
      anim.pitch +=
        ((reducedMotion ? 0 : pointer.y * MAX_ORBIT_DEG) - anim.pitch) *
        lerpFast;
      anim.idleWeight +=
        ((pointer.active || reducedMotion ? 0 : 1) - anim.idleWeight) *
        lerpFast;

      const yawRad =
        (BASE_YAW + anim.yaw + anim.idleWeight * Math.sin(elapsed * 0.4) * 2.2) *
        DEG_TO_RAD;
      const pitchRad =
        (BASE_PITCH +
          anim.pitch +
          anim.idleWeight * Math.sin(elapsed * 0.3 + 1) * 1.2) *
        DEG_TO_RAD;

      const cosY = Math.cos(yawRad);
      const sinY = Math.sin(yawRad);
      const cosP = Math.cos(pitchRad);
      const sinP = Math.sin(pitchRad);

      const scale = Math.min(width / 34, height / 21);
      const originX = width / 2;
      const originY = height * 0.64;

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
        const persp = 1 + rz * 0.012;
        return [originX + rx * scale * persp, originY - ry * scale * persp, rz];
      };

      const smogRgba = (alpha: number) =>
        `rgba(${anim.rgb[0] | 0},${anim.rgb[1] | 0},${anim.rgb[2] | 0},${alpha})`;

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

      const circlePoints = (radius: number, y = 0) =>
        Array.from({ length: 64 }, (_, idx) => {
          const theta = (idx / 64) * Math.PI * 2;
          return project(radius * Math.cos(theta), y, radius * Math.sin(theta));
        });

      // Sky gradient backdrop
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      skyGrad.addColorStop(0, "#EFECE6");
      skyGrad.addColorStop(1, "#F7F5F0");
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      // Ground disc & road strip
      drawPolygon(circlePoints(GROUND_RADIUS), "#E9E5DB", "#D8D3C8");
      drawPolygon(
        [
          project(-12.6, 0, 3),
          project(12.6, 0, 3),
          project(11.4, 0, 6.2),
          project(-11.4, 0, 6.2),
        ],
        "#DAD5C9"
      );

      ctx.setLineDash([6, 8]);
      ctx.strokeStyle = "rgba(252, 251, 248, 0.95)";
      ctx.lineWidth = 1.2;
      const laneA = project(-11.5, 0, 4.6);
      const laneB = project(11.5, 0, 4.6);
      ctx.beginPath();
      ctx.moveTo(laneA[0], laneA[1]);
      ctx.lineTo(laneB[0], laneB[1]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Protected dome floor tint
      drawPolygon(circlePoints(DOME_RADIUS), "rgba(15, 118, 110, 0.07)");

      // Atmospheric haze gradient beneath inversion lid
      const lidCompression = 1 - (anim.lidY - 5.5) / 8.5;
      const lidScreenY = project(0, anim.lidY, 0)[1];
      const groundScreenY = project(0, 0, 0)[1];
      const hazeGrad = ctx.createLinearGradient(
        0,
        lidScreenY,
        0,
        groundScreenY + 40
      );
      hazeGrad.addColorStop(0, smogRgba(0));
      hazeGrad.addColorStop(1, smogRgba(anim.naqiNorm * (0.1 + 0.24 * lidCompression)));
      ctx.fillStyle = hazeGrad;
      ctx.fillRect(0, lidScreenY, width, height);

      // Geodesic dome vertices (gentle breathing when motion enabled)
      const domeBreath = 1 + (reducedMotion ? 0 : Math.sin(elapsed * 1.1) * 0.006);
      const projectedDome = DOME_VERTICES.map((v) =>
        project(v[0] * domeBreath, v[1] * domeBreath, v[2] * domeBreath)
      );
      const domeCenterZ = rotatePoint(0, 5, 0)[2];

      const renderDomePass = (backSide: boolean) => {
        for (const tri of DOME_TRIANGLES) {
          const avgZ =
            (projectedDome[tri[0]][2] +
              projectedDome[tri[1]][2] +
              projectedDome[tri[2]][2]) /
            3;
          if ((avgZ < domeCenterZ) === backSide) {
            drawPolygon(
              [projectedDome[tri[0]], projectedDome[tri[1]], projectedDome[tri[2]]],
              "rgba(15, 118, 110, 0.03)",
              backSide
                ? "rgba(15, 118, 110, 0.16)"
                : "rgba(15, 118, 110, 0.36)",
              0.8
            );
          }
        }
      };

      // Draw far dome half behind interior scene
      renderDomePass(true);

      // Depth-sorted drawables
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
        windows?: { front: [number, number]; right: [number, number] },
        depthBias = 0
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
            winGrid: windows?.front,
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
            winGrid: windows?.right,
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

        for (const face of faces) {
          if (rotatePoint(...face.normal)[2] <= 0) continue;
          const projected = face.corners.map((c) => project(c[0], c[1], c[2]));
          const depth =
            projected.reduce((sum, pt) => sum + pt[2], 0) / 4 + depthBias;
          drawables.push({
            depth,
            draw: () => {
              drawPolygon(projected, face.fill, stroke ?? undefined);
              if (!face.winGrid) return;
              const [cols, rows] = face.winGrid;
              const [c0, c1, , c3] = face.corners;
              for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                  const lit = (r * 7 + c * 3) % 5 === 0;
                  const pane = (
                    [
                      [c + 0.2, r + 0.25],
                      [c + 0.8, r + 0.25],
                      [c + 0.8, r + 0.75],
                      [c + 0.2, r + 0.75],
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
                    lit ? "rgba(217, 160, 60, 0.55)" : "rgba(24, 24, 27, 0.15)"
                  );
                }
              }
            },
          });
        }
      };

      // Indian apartment tower + balcony + protected rooms
      pushBox(
        -4,
        1.5,
        0,
        8,
        -3,
        0.5,
        BUILDING_PALETTE,
        "#B5AE9D",
        { front: [4, 7], right: [3, 7] },
        -2
      );
      pushBox(
        -3,
        -0.8,
        4,
        4.14,
        0.5,
        1.8,
        { ...BUILDING_PALETTE, top: "#E9E4D8" },
        "#B5AE9D",
        undefined,
        0
      );
      pushBox(
        -3,
        -0.8,
        4.14,
        4.9,
        1.72,
        1.8,
        BALCONY_SHIELD_PALETTE,
        "rgba(15, 118, 110, 0.5)",
        undefined,
        0.5
      );
      pushBox(
        -3,
        -2.92,
        4.14,
        4.9,
        0.5,
        1.8,
        BALCONY_SHIELD_PALETTE,
        "rgba(15, 118, 110, 0.5)",
        undefined,
        0.2
      );

      // Room purifier unit appears smoothly when hasPurifier === true
      if (current.hasPurifier) {
        pushBox(
          -2.4,
          -1.9,
          4.14,
          4.8,
          0.9,
          1.4,
          PURIFIER_PALETTE,
          null,
          undefined,
          0.4
        );
      }

      // Protected street-side courtyard pad & 1.5m breathing zone pedestrian
      pushBox(
        2,
        6.5,
        0,
        0.5,
        3.8,
        5.2,
        COURTYARD_PALETTE,
        "rgba(15, 118, 110, 0.85)",
        undefined,
        0.3
      );

      const feet = project(4.2, 0, 4.5);
      const shoulders = project(4.2, 0.42, 4.5);
      drawables.push({
        depth: feet[2] + 0.6,
        draw: () => {
          ctx.strokeStyle = "#18181B";
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(feet[0], feet[1]);
          ctx.lineTo(shoulders[0], shoulders[1]);
          ctx.stroke();
          ctx.fillStyle = "#18181B";
          ctx.beginPath();
          ctx.arc(shoulders[0], shoulders[1] - 0.12 * scale, 0.12 * scale + 1, 0, Math.PI * 2);
          ctx.fill();
        },
      });

      // Ambient & protected aerosol particle physics
      const windStep = current.windSpeedKmh * 0.18;
      const activeOutsideCount = Math.round(110 + 40 * anim.naqiNorm);
      const activeInsideCount = Math.max(
        6,
        Math.round((10 + 20 * anim.doseRatio) * (current.hasPurifier ? 0.6 : 1))
      );
      const compressionScale = 1 + 0.35 * lidCompression;

      outsideParticles.forEach((pt, idx) => {
        pt.visibility += ((idx < activeOutsideCount ? 1 : 0) - pt.visibility) * lerpSlow;
        if (!reducedMotion) {
          pt.x += windStep * pt.speed * dt;
          pt.phase += dt * 0.7;
          if (pt.x > GROUND_RADIUS) pt.x = -GROUND_RADIUS;
        }
        const dist = Math.hypot(pt.x, pt.z);
        if (dist < EXCLUSION_RADIUS) {
          const push = EXCLUSION_RADIUS / Math.max(dist, 0.01);
          pt.x *= push;
          pt.z = (pt.z || pt.side * 0.1) * push;
          if (!reducedMotion) {
            pt.z += pt.side * windStep * pt.speed * dt * 1.5;
          }
        }
        if (pt.visibility < 0.02) return;

        const py = Math.pow(pt.yNorm, anim.gamma) * anim.lidY * 0.97 + Math.sin(pt.phase) * 0.08;
        const pScreen = project(pt.x, py, pt.z);
        const alpha = clamp((0.1 + 0.55 * anim.naqiNorm) * pt.alpha * pt.visibility, 0, 1);
        const radiusPx = pt.radius * (0.7 + anim.naqiNorm * 0.9) * (scale / 16) * compressionScale;
        const trail =
          windStep > 0.5 && !reducedMotion
            ? project(pt.x - Math.min(3, windStep * 0.6), py, pt.z)
            : null;

        drawables.push({
          depth: pScreen[2],
          draw: () => {
            if (trail) {
              ctx.strokeStyle = smogRgba(alpha * 0.5);
              ctx.lineWidth = Math.max(0.6, radiusPx * 0.6);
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

      insideParticles.forEach((pt, idx) => {
        pt.visibility += ((idx < activeInsideCount ? 1 : 0) - pt.visibility) * lerpSlow;
        if (!reducedMotion) {
          pt.phase += dt * 0.5;
          pt.x += Math.sin(elapsed * 0.3 + pt.phase) * 0.35 * dt;
          pt.z += Math.cos(elapsed * 0.25 + pt.phase * 1.3) * 0.35 * dt;
          pt.y += Math.sin(elapsed * 0.4 + pt.phase) * 0.25 * dt;
          pt.y = clamp(pt.y, 0.3, 7.5);
          const dist = Math.hypot(pt.x, pt.z);
          if (dist > 8.4) {
            pt.x *= 8.4 / dist;
            pt.z *= 8.4 / dist;
          }
        }
        if (pt.visibility < 0.02) return;
        const pScreen = project(pt.x, pt.y, pt.z);
        const radiusPx = pt.radius * 0.9 * (scale / 16);
        drawables.push({
          depth: pScreen[2],
          draw: () => {
            ctx.fillStyle = `rgba(${TEAL_RGB[0]},${TEAL_RGB[1]},${TEAL_RGB[2]},${0.5 * pt.alpha * pt.visibility})`;
            ctx.beginPath();
            ctx.arc(pScreen[0], pScreen[1], radiusPx, 0, Math.PI * 2);
            ctx.fill();
          },
        });
      });

      drawables.sort((a, b) => a.depth - b.depth);
      for (const item of drawables) item.draw();

      // Thermal inversion lid plane + dashed grid
      const lidHalf = 13;
      const lidQuad = [
        project(-lidHalf, anim.lidY, -lidHalf),
        project(lidHalf, anim.lidY, -lidHalf),
        project(lidHalf, anim.lidY, lidHalf),
        project(-lidHalf, anim.lidY, lidHalf),
      ];
      drawPolygon(lidQuad, smogRgba(anim.lidOpacity));
      ctx.setLineDash([6, 6]);
      drawPolygon(lidQuad, null, smogRgba(0.25 + anim.lidOpacity * 2), 1);
      ctx.setLineDash([]);

      ctx.strokeStyle = smogRgba(anim.lidOpacity * 1.2);
      ctx.lineWidth = 0.7;
      for (let i = 1; i < 4; i++) {
        const offset = -lidHalf + (2 * lidHalf * i) / 4;
        const a = project(offset, anim.lidY, -lidHalf);
        const b = project(offset, anim.lidY, lidHalf);
        const c = project(-lidHalf, anim.lidY, offset);
        const d = project(lidHalf, anim.lidY, offset);
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.moveTo(c[0], c[1]);
        ctx.lineTo(d[0], d[1]);
        ctx.stroke();
      }

      // Draw near dome half & base ring in front
      renderDomePass(false);
      drawPolygon(circlePoints(DOME_RADIUS), null, "rgba(15, 118, 110, 0.6)", 1.5);
    };

    resize();
    const ro = new ResizeObserver(() => {
      resize();
      if (reducedMotion) renderFrame(0);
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
      renderFrame(0);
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

  return (
    <div
      className="relative h-[340px] sm:h-[360px] w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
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
          aria-label={`3D atmospheric view of ${city} under a protective air dome. NAQI ${naqi}, inversion risk ${inversionRisk}, wind ${windSpeedKmh} kilometres per hour.`}
        />
      )}

      {/* Top-Left Breathing Zone Pill */}
      <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-3 py-1.5 text-xs text-[var(--text-primary)]">
        <Wind className="h-3.5 w-3.5" style={{ color: colorHex }} aria-hidden="true" />
        <span>1.5m Breathing Zone</span>
        <span className="h-3 w-px bg-[var(--border-subtle)]" />
        <span className="tabular-nums">
          PM2.5 <span className="font-mono font-semibold">{pm25}</span> µg/m³
        </span>
      </div>

      {/* Bottom-Right Shield Active Pill */}
      <div className="pointer-events-none absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full border border-[var(--accent-primary)] bg-[var(--accent-surface)]/95 px-3 py-1.5 text-xs font-medium text-[var(--accent-primary)] tabular-nums">
        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Shield Active</span>
        <span className="font-mono font-semibold">-{doseCutPct}%</span>
        <span>dose</span>
      </div>
    </div>
  );
}
