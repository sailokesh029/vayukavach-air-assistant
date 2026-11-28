"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { Layers, ShieldCheck, Wind } from "lucide-react";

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
const GROUND_RADIUS = 13.4;
const EXCLUSION_RADIUS = DOME_RADIUS + 0.55;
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

// Keep all three inversion lid altitudes framed comfortably inside the hero stage
const LID_ALTITUDE: Record<AtmosphericDome3DProps["inversionRisk"], number> = {
  HIGH: 5.4,
  MODERATE: 8.6,
  LOW: 11.4,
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
  HIGH: "Low Lid · ~180m",
  MODERATE: "Mid Lid · ~450m",
  LOW: "High Lid · ~900m",
};

// Precompute geodesic hemisphere dome vertices & triangle indices
const SEGMENTS = 14;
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

const BASE_YAW = 36;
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
  top: "#F6F3EC",
  front: "#E1DBD0",
  right: "#CEC7B8",
  left: "#C7C0B0",
  back: "#D3CDC0",
};

const PARAPET_PALETTE: BoxPalette = {
  top: "#ECE7DC",
  front: "#CFC8B8",
  right: "#BEB7A5",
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
  top: "rgba(15, 118, 110, 0.22)",
  front: "rgba(15, 118, 110, 0.16)",
  right: "rgba(15, 118, 110, 0.13)",
  left: "rgba(15, 118, 110, 0.11)",
  back: "rgba(15, 118, 110, 0.11)",
};

const PURIFIER_PALETTE: BoxPalette = {
  top: "#2DD4BF",
  front: "#0F766E",
  right: "#0B5E57",
  left: "#0B5E57",
  back: "#0B5E57",
};

const COURTYARD_PALETTE: BoxPalette = {
  top: "rgba(15, 118, 110, 0.24)",
  front: "rgba(15, 118, 110, 0.42)",
  right: "rgba(15, 118, 110, 0.34)",
  left: "rgba(15, 118, 110, 0.28)",
  back: "rgba(15, 118, 110, 0.24)",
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
      purifierMix: initial.hasPurifier ? 1 : 0,
      yaw: 0,
      pitch: 0,
      idleWeight: 1,
    };

    const outsideParticles = Array.from({ length: 160 }, () => ({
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

    const insideParticles = Array.from({ length: 34 }, (_, idx) => {
      const angle = (idx / 34) * Math.PI * 2 + randRange(-0.2, 0.2);
      const dist = 7.4 * Math.sqrt(Math.random());
      return {
        x: dist * Math.cos(angle),
        z: dist * Math.sin(angle),
        y: randRange(0.6, 7.0),
        phase: randRange(0, Math.PI * 2),
        radius: randRange(0.8, 1.8),
        alpha: randRange(0.48, 0.95),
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
      const lerpSlow = reducedMotion ? 1 : 1 - Math.exp(-dt * 3.2);
      const lerpFast = reducedMotion ? 1 : 1 - Math.exp(-dt * 5.2);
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
      anim.purifierMix += ((current.hasPurifier ? 1 : 0) - anim.purifierMix) * lerpSlow;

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

      const scale = Math.min(width / 33, height / 22.5);
      const originX = width / 2;
      const originY = height * 0.67;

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

      const circlePoints = (radius: number, y = 0, segments = 64) =>
        Array.from({ length: segments }, (_, idx) => {
          const theta = (idx / segments) * Math.PI * 2;
          return project(radius * Math.cos(theta), y, radius * Math.sin(theta));
        });

      const lidCompression = 1 - (anim.lidY - 5.4) / 6.0;

      // Soft warm sky backdrop with subtle ambient upper glow (no harsh horizontal cut!)
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      skyGrad.addColorStop(0, "#ECE8DF");
      skyGrad.addColorStop(0.55, "#F3EFE7");
      skyGrad.addColorStop(1, "#F7F5F0");
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      // Soft atmospheric smog aura centered around the outside perimeter
      const domeScreenCenter = project(0, 2.2, 0);
      const hazeAura = ctx.createRadialGradient(
        domeScreenCenter[0],
        domeScreenCenter[1],
        DOME_RADIUS * scale * 0.65,
        domeScreenCenter[0],
        domeScreenCenter[1],
        GROUND_RADIUS * scale * 1.45
      );
      hazeAura.addColorStop(0, smogRgba(0));
      hazeAura.addColorStop(
        0.65,
        smogRgba(anim.naqiNorm * (0.08 + 0.14 * lidCompression))
      );
      hazeAura.addColorStop(1, smogRgba(0));
      ctx.fillStyle = hazeAura;
      ctx.fillRect(0, 0, width, height);

      // Soft drop shadow beneath the isometric island disc
      drawPolygon(circlePoints(GROUND_RADIUS + 0.45, -0.35), "rgba(24, 24, 27, 0.06)");

      // Ground disc & outside road strip along the southern edge
      drawPolygon(circlePoints(GROUND_RADIUS), "#E8E3D8", "#D0C9BA", 1.2);
      drawPolygon(
        [
          project(-11.4, 0.01, 6.2),
          project(11.4, 0.01, 6.2),
          project(9.6, 0.01, 8.8),
          project(-9.6, 0.01, 8.8),
        ],
        "#D8D2C5"
      );

      ctx.setLineDash([7, 7]);
      ctx.strokeStyle = "rgba(252, 251, 248, 0.92)";
      ctx.lineWidth = 1.3;
      const laneA = project(-10.2, 0.02, 7.5);
      const laneB = project(10.2, 0.02, 7.5);
      ctx.beginPath();
      ctx.moveTo(laneA[0], laneA[1]);
      ctx.lineTo(laneB[0], laneB[1]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Protected clean-air dome floor & pulsing purifier aura when enabled
      const floorTintAlpha = 0.08 + 0.07 * anim.purifierMix;
      drawPolygon(
        circlePoints(DOME_RADIUS, 0.02),
        `rgba(15, 118, 110, ${floorTintAlpha})`
      );

      if (!reducedMotion) {
        const pulse = (elapsed * 0.45) % 1;
        const ringR = 1.2 + pulse * (DOME_RADIUS - 1.4);
        drawPolygon(
          circlePoints(ringR, 0.03),
          null,
          `rgba(15, 118, 110, ${(1 - pulse) * (0.28 + 0.18 * anim.purifierMix)})`,
          1.2
        );
      }

      // Soft ground shadow under apartment tower & trees
      drawPolygon(
        [
          project(-4.1, 0.03, -3.1),
          project(2.1, 0.03, -3.1),
          project(2.4, 0.03, 0.9),
          project(-3.8, 0.03, 0.9),
        ],
        "rgba(24, 24, 27, 0.09)"
      );

      // Geodesic dome vertices (subtle breathing scale when motion enabled)
      const domeBreath = 1 + (reducedMotion ? 0 : Math.sin(elapsed * 1.1) * 0.005);
      const projectedDome = DOME_VERTICES.map((v) =>
        project(v[0] * domeBreath, v[1] * domeBreath, v[2] * domeBreath)
      );

      // Pre-sort geodesic triangles strictly back-to-front relative to dome center
      const domeDepthRef = rotatePoint(0, 3.2, 0)[2];
      const backTriangles: Array<{ depth: number; tri: [number, number, number] }> = [];
      const frontTriangles: Array<{ depth: number; tri: [number, number, number] }> = [];

      for (const tri of DOME_TRIANGLES) {
        const avgZ =
          (projectedDome[tri[0]][2] +
            projectedDome[tri[1]][2] +
            projectedDome[tri[2]][2]) /
          3;
        const item = { depth: avgZ, tri };
        if (avgZ < domeDepthRef) backTriangles.push(item);
        else frontTriangles.push(item);
      }
      backTriangles.sort((a, b) => a.depth - b.depth);
      frontTriangles.sort((a, b) => a.depth - b.depth);

      // Draw far dome half behind interior scene
      for (const { tri } of backTriangles) {
        drawPolygon(
          [projectedDome[tri[0]], projectedDome[tri[1]], projectedDome[tri[2]]],
          "rgba(15, 118, 110, 0.025)",
          "rgba(15, 118, 110, 0.16)",
          0.75
        );
      }

      // Depth-sorted scene drawables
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
                      lit ? "rgba(217, 160, 60, 0.62)" : "rgba(24, 24, 27, 0.16)"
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

      // Outside smog-shrouded neighboring city blocks (creates clear inside-vs-outside contrast)
      const outerVeil = clamp(0.1 + anim.naqiNorm * (0.28 + 0.16 * lidCompression), 0.08, 0.54);
      pushBox(-11.2, -8.5, 0, 5.2, -5.6, -2.8, OUTER_TOWER_PALETTE, "#B4ADA0", {
        windows: { front: [2, 4], right: [2, 4] },
        smogVeil: outerVeil,
        depthBias: -3,
      });
      pushBox(8.8, 11.4, 0, 4.4, -4.8, -2.0, OUTER_TOWER_PALETTE, "#B4ADA0", {
        windows: { front: [2, 3], right: [2, 3] },
        smogVeil: outerVeil,
        depthBias: -3,
      });

      // Protected Indian apartment tower inside the dome + rooftop parapet & water tank
      pushBox(-3.9, 1.5, 0, 7.8, -3.1, 0.4, BUILDING_PALETTE, "#ABA494", {
        windows: { front: [4, 6], right: [3, 6] },
        depthBias: -1.8,
      });
      pushBox(-4.0, 1.6, 7.8, 8.15, -3.2, 0.5, PARAPET_PALETTE, "#ABA494", {
        depthBias: -1.4,
      });
      // Rooftop Sintex-style water tank & stair head
      pushBox(-3.3, -1.6, 8.15, 9.0, -2.5, -1.0, PARAPET_PALETTE, "#9F9887", {
        depthBias: -1.2,
      });
      pushBox(0.1, 1.0, 8.15, 8.85, -2.2, -1.3, PURIFIER_PALETTE, "#0B5E57", {
        depthBias: -1.1,
      });

      // Shaded mid-level apartment balcony + sealed shield enclosure
      pushBox(
        -3.2,
        -0.5,
        3.85,
        4.02,
        0.4,
        1.9,
        { ...BUILDING_PALETTE, top: "#ECE7DC" },
        "#ABA494"
      );
      pushBox(
        -3.2,
        -0.5,
        4.02,
        4.95,
        1.8,
        1.9,
        BALCONY_SHIELD_PALETTE,
        "rgba(15, 118, 110, 0.55)",
        { depthBias: 0.45 }
      );
      pushBox(
        -3.2,
        -3.1,
        4.02,
        4.95,
        0.4,
        1.9,
        BALCONY_SHIELD_PALETTE,
        "rgba(15, 118, 110, 0.55)",
        { depthBias: 0.2 }
      );

      // HEPA Room Purifier tower on balcony (unmistakable when enabled)
      if (anim.purifierMix > 0.08) {
        const topY = 4.02 + 1.15 * anim.purifierMix;
        pushBox(-2.5, -1.75, 4.02, topY, 0.85, 1.55, PURIFIER_PALETTE, "#094E48", {
          depthBias: 0.4,
        });
        const ventPt = project(-2.12, topY + 0.12, 1.2);
        drawables.push({
          depth: ventPt[2] + 0.65,
          draw: () => {
            const glowR = (0.38 + (reducedMotion ? 0 : Math.sin(elapsed * 3) * 0.08)) * scale;
            const g = ctx.createRadialGradient(
              ventPt[0],
              ventPt[1],
              0,
              ventPt[0],
              ventPt[1],
              glowR
            );
            g.addColorStop(0, `rgba(45, 212, 191, ${0.75 * anim.purifierMix})`);
            g.addColorStop(1, "rgba(15, 118, 110, 0)");
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(ventPt[0], ventPt[1], glowR, 0, Math.PI * 2);
            ctx.fill();
          },
        });
      }

      // Protected outdoor courtyard pad inside the dome (low curb height 0.18, clearly inside dome)
      pushBox(2.1, 6.5, 0, 0.18, 1.7, 4.7, COURTYARD_PALETTE, "rgba(15, 118, 110, 0.85)", {
        depthBias: 0.15,
      });

      // Stylized neem trees inside courtyard to anchor scale & safe park zone
      const drawTree = (tx: number, tz: number, h: number) => {
        const base = project(tx, 0.18, tz);
        const top = project(tx, 0.18 + h, tz);
        drawables.push({
          depth: base[2] + 0.35,
          draw: () => {
            ctx.strokeStyle = "#6E5A47";
            ctx.lineWidth = Math.max(1.8, scale * 0.11);
            ctx.beginPath();
            ctx.moveTo(base[0], base[1]);
            ctx.lineTo(top[0], top[1]);
            ctx.stroke();

            ctx.fillStyle = "rgba(15, 118, 110, 0.72)";
            ctx.beginPath();
            ctx.arc(top[0], top[1], scale * 0.58, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "rgba(20, 147, 138, 0.55)";
            ctx.beginPath();
            ctx.arc(top[0] - scale * 0.22, top[1] - scale * 0.14, scale * 0.42, 0, Math.PI * 2);
            ctx.fill();
          },
        });
      };
      drawTree(5.7, 2.3, 1.45);
      drawTree(2.8, 4.1, 1.15);

      // 1.5m Breathing Zone pedestrian standing cleanly ON TOP of the 0.18 courtyard pad
      const px = 4.25;
      const pz = 3.2;
      const feet = project(px, 0.18, pz);
      const torsoTop = project(px, 1.15, pz);
      const head = project(px, 1.42, pz);
      const haloPts = Array.from({ length: 24 }, (_, idx) => {
        const theta = (idx / 24) * Math.PI * 2;
        return project(px + 0.85 * Math.cos(theta), 0.2, pz + 0.85 * Math.sin(theta));
      });
      drawables.push({
        depth: feet[2] + 0.5,
        draw: () => {
          drawPolygon(
            haloPts,
            "rgba(15, 118, 110, 0.14)",
            "rgba(15, 118, 110, 0.75)",
            1.1
          );
          ctx.strokeStyle = "#18181B";
          ctx.lineWidth = Math.max(2.1, scale * 0.12);
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(feet[0], feet[1]);
          ctx.lineTo(torsoTop[0], torsoTop[1]);
          ctx.stroke();
          ctx.fillStyle = "#18181B";
          ctx.beginPath();
          ctx.arc(head[0], head[1], Math.max(2.6, scale * 0.19), 0, Math.PI * 2);
          ctx.fill();
        },
      });

      // Ambient smog particles outside dome & clean oxygen specks inside
      const windStep = current.windSpeedKmh * 0.18;
      const activeOutsideCount = Math.round(115 + 45 * anim.naqiNorm);
      const activeInsideCount = Math.max(
        6,
        Math.round((10 + 22 * anim.doseRatio) * (current.hasPurifier ? 0.55 : 1))
      );
      const compressionScale = 1 + 0.32 * lidCompression;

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
            pt.z += pt.side * windStep * pt.speed * dt * 1.4;
          }
        }
        if (pt.visibility < 0.02) return;

        const py =
          Math.pow(pt.yNorm, anim.gamma) * anim.lidY * 0.96 +
          Math.sin(pt.phase) * 0.08;
        const pScreen = project(pt.x, py, pt.z);
        const alpha = clamp((0.14 + 0.58 * anim.naqiNorm) * pt.alpha * pt.visibility, 0, 1);
        const radiusPx = pt.radius * (0.7 + anim.naqiNorm * 0.85) * (scale / 16) * compressionScale;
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

      insideParticles.forEach((pt, idx) => {
        pt.visibility += ((idx < activeInsideCount ? 1 : 0) - pt.visibility) * lerpSlow;
        if (!reducedMotion) {
          pt.phase += dt * 0.5;
          pt.x += Math.sin(elapsed * 0.3 + pt.phase) * 0.32 * dt;
          pt.z += Math.cos(elapsed * 0.25 + pt.phase * 1.3) * 0.32 * dt;
          pt.y += Math.sin(elapsed * 0.4 + pt.phase) * 0.25 * dt;
          pt.y = clamp(pt.y, 0.5, 7.6);
          const dist = Math.hypot(pt.x, pt.z);
          if (dist > 8.2) {
            pt.x *= 8.2 / dist;
            pt.z *= 8.2 / dist;
          }
        }
        if (pt.visibility < 0.02) return;
        const pScreen = project(pt.x, pt.y, pt.z);
        const radiusPx = pt.radius * 0.9 * (scale / 16);
        drawables.push({
          depth: pScreen[2],
          draw: () => {
            ctx.fillStyle = `rgba(${TEAL_RGB[0]},${TEAL_RGB[1]},${TEAL_RGB[2]},${0.52 * pt.alpha * pt.visibility})`;
            ctx.beginPath();
            ctx.arc(pScreen[0], pScreen[1], radiusPx, 0, Math.PI * 2);
            ctx.fill();
          },
        });
      });

      drawables.sort((a, b) => a.depth - b.depth);
      for (const item of drawables) item.draw();

      // Thermal inversion lid quad (with clean circular dome cutout when lidY intersects the dome!)
      const lidHalf = 13.2;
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

      // If lid intersects the hemisphere (lidY < DOME_RADIUS), punch out the dome cross-section
      const intersectR =
        anim.lidY < DOME_RADIUS - 0.5
          ? Math.sqrt(Math.max(0, DOME_RADIUS * DOME_RADIUS - anim.lidY * anim.lidY))
          : 0;
      if (intersectR > 0.6) {
        const hole = circlePoints(intersectR, anim.lidY, 48);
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

      // Subtle dashed altitude stanchions on two lid corners for spatial clarity
      const cornerPairs: Array<[number, number]> = [
        [-lidHalf, lidHalf],
        [lidHalf, lidHalf],
      ];
      ctx.save();
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = smogRgba(0.24 + anim.lidOpacity);
      ctx.lineWidth = 0.8;
      for (const [cx, cz] of cornerPairs) {
        const topCorner = project(cx, anim.lidY, cz);
        const lowCorner = project(cx, Math.max(0.5, anim.lidY - 1.6), cz);
        ctx.beginPath();
        ctx.moveTo(topCorner[0], topCorner[1]);
        ctx.lineTo(lowCorner[0], lowCorner[1]);
        ctx.stroke();
      }
      ctx.restore();

      // Front geodesic dome triangles (Fresnel-tinted edges keep interior sharp)
      for (const { tri } of frontTriangles) {
        const p0 = projectedDome[tri[0]];
        const p1 = projectedDome[tri[1]];
        const p2 = projectedDome[tri[2]];
        const triScreenR = Math.hypot(
          (p0[0] + p1[0] + p2[0]) / 3 - domeScreenCenter[0],
          (p0[1] + p1[1] + p2[1]) / 3 - domeScreenCenter[1]
        );
        const rimFactor = clamp(triScreenR / Math.max(DOME_RADIUS * scale, 1), 0.1, 1);
        drawPolygon(
          [p0, p1, p2],
          `rgba(15, 118, 110, ${0.015 + 0.045 * rimFactor})`,
          `rgba(15, 118, 110, ${0.24 + 0.2 * rimFactor})`,
          0.85
        );
      }

      // Glowing shield base perimeter ring
      drawPolygon(
        circlePoints(DOME_RADIUS, 0.03),
        null,
        `rgba(15, 118, 110, ${0.65 + 0.2 * anim.purifierMix})`,
        1.7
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

  return (
    <div
      className="relative h-[340px] sm:h-[385px] lg:h-[405px] w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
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
      <div className="pointer-events-none absolute left-2.5 top-2.5 sm:left-3 sm:top-3 flex items-center gap-1.5 sm:gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-2.5 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs text-[var(--text-primary)]">
        <Wind className="h-3.5 w-3.5 shrink-0" style={{ color: colorHex }} aria-hidden="true" />
        <span className="hidden sm:inline">1.5m Breathing Zone</span>
        <span className="sm:hidden">1.5m Zone</span>
        <span className="h-3 w-px bg-[var(--border-subtle)]" />
        <span className="tabular-nums whitespace-nowrap">
          PM2.5 <span className="font-mono font-semibold">{pm25}</span> µg/m³
        </span>
      </div>

      {/* Top-Right Inversion Lid Pill */}
      <div className="pointer-events-none absolute right-2.5 top-2.5 sm:right-3 sm:top-3 flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-2.5 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs text-[var(--text-secondary)] tabular-nums">
        <Layers className="h-3.5 w-3.5 shrink-0" style={{ color: colorHex }} aria-hidden="true" />
        <span className="whitespace-nowrap">{LID_LABEL[inversionRisk]}</span>
      </div>

      {/* Bottom-Right Shield Active Pill */}
      <div className="pointer-events-none absolute bottom-2.5 right-2.5 sm:bottom-3 sm:right-3 flex items-center gap-1.5 rounded-full border border-[var(--accent-primary)] bg-[var(--accent-surface)]/95 px-2.5 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-medium text-[var(--accent-primary)] tabular-nums">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Shield Active</span>
        <span className="font-mono font-semibold">-{doseCutPct}%</span>
        <span>dose</span>
      </div>
    </div>
  );
}
