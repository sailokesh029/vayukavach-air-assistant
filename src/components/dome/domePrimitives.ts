import type { BoxPalette } from "./domeConstants";
import {
  projectIsoPoint,
  rotatePoint,
  type RotationTrig,
} from "./domeMath";

export interface DrawableItem {
  depth: number;
  draw: () => void;
}

export interface ProjectionContext {
  ctx: CanvasRenderingContext2D;
  trig: RotationTrig;
  originX: number;
  originY: number;
  scale: number;
  smogRgba: (alpha: number) => string;
  project: (x: number, y: number, z: number) => [number, number, number];
  circlePoints: (
    radius: number,
    y?: number,
    cx?: number,
    cz?: number,
    segments?: number
  ) => Array<[number, number, number]>;
}

/**
 * Creates a frame-scoped projection & helper context for Canvas 2D rendering.
 */
export function createProjectionContext(
  ctx: CanvasRenderingContext2D,
  trig: RotationTrig,
  originX: number,
  originY: number,
  scale: number,
  smogRgba: (alpha: number) => string
): ProjectionContext {
  const project = (x: number, y: number, z: number): [number, number, number] =>
    projectIsoPoint(x, y, z, trig, originX, originY, scale);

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

  return { ctx, trig, originX, originY, scale, smogRgba, project, circlePoints };
}

export function drawPolygon(
  ctx: CanvasRenderingContext2D,
  pts: Array<[number, number, number]>,
  fill?: string | null,
  stroke?: string | null,
  lineWidth = 1
): void {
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
}

function drawWindowGrid(
  p: ProjectionContext,
  corners: Array<[number, number, number]>,
  winGrid: [number, number]
): void {
  const [cols, rows] = winGrid;
  const [c0, c1, , c3] = corners;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = (r * 7 + c * 3) % 5 === 0;
      const paneCorners: Array<[number, number]> = [
        [c + 0.22, r + 0.24],
        [c + 0.78, r + 0.24],
        [c + 0.78, r + 0.76],
        [c + 0.22, r + 0.76],
      ];
      const pane = paneCorners.map(([u, v]) => {
        const fu = u / cols;
        const fv = v / rows;
        return p.project(
          c0[0] + (c1[0] - c0[0]) * fu + (c3[0] - c0[0]) * fv,
          c0[1] + (c1[1] - c0[1]) * fu + (c3[1] - c0[1]) * fv,
          c0[2] + (c1[2] - c0[2]) * fu + (c3[2] - c0[2]) * fv
        );
      });
      drawPolygon(
        p.ctx,
        pane,
        lit ? "rgba(217, 160, 60, 0.65)" : "rgba(24, 24, 27, 0.16)",
        "rgba(24, 24, 27, 0.08)",
        0.5
      );
    }
  }
}

/**
 * Pushes depth-sorted isometric box faces onto the painter's queue.
 */
export function pushBox(
  p: ProjectionContext,
  drawables: DrawableItem[],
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
): void {
  const faces: Array<{
    normal: [number, number, number];
    corners: Array<[number, number, number]>;
    fill: string;
    winGrid?: [number, number];
  }> = [
    {
      normal: [0, 1, 0],
      corners: [[x1, y2, z2], [x2, y2, z2], [x2, y2, z1], [x1, y2, z1]],
      fill: palette.top,
    },
    {
      normal: [0, 0, 1],
      corners: [[x1, y1, z2], [x2, y1, z2], [x2, y2, z2], [x1, y2, z2]],
      fill: palette.front,
      winGrid: options?.windows?.front,
    },
    {
      normal: [1, 0, 0],
      corners: [[x2, y1, z2], [x2, y1, z1], [x2, y2, z1], [x2, y2, z2]],
      fill: palette.right,
      winGrid: options?.windows?.right,
    },
    {
      normal: [-1, 0, 0],
      corners: [[x1, y1, z1], [x1, y1, z2], [x1, y2, z2], [x1, y2, z1]],
      fill: palette.left,
    },
    {
      normal: [0, 0, -1],
      corners: [[x2, y1, z1], [x1, y1, z1], [x1, y2, z1], [x2, y2, z1]],
      fill: palette.back,
    },
  ];

  const veil = options?.smogVeil ?? 0;
  const depthBias = options?.depthBias ?? 0;

  for (const face of faces) {
    if (rotatePoint(...face.normal, p.trig)[2] <= 0) continue;
    const projected = face.corners.map((c) => p.project(c[0], c[1], c[2]));
    const depth =
      projected.reduce((sum, pt) => sum + pt[2], 0) / 4 + depthBias;
    drawables.push({
      depth,
      draw: () => {
        drawPolygon(p.ctx, projected, face.fill, stroke ?? undefined, 0.85);
        if (face.winGrid) {
          drawWindowGrid(p, face.corners, face.winGrid);
        }
        if (veil > 0.01) {
          drawPolygon(p.ctx, projected, p.smogRgba(veil));
        }
      },
    });
  }
}

export function drawVehicleShadow(
  p: ProjectionContext,
  vx: number,
  vz: number,
  rx: number,
  rz: number
): void {
  const sPts = Array.from({ length: 18 }, (_, i) => {
    const theta = (i / 18) * Math.PI * 2;
    return p.project(vx + rx * Math.cos(theta), 0.03, vz + rz * Math.sin(theta));
  });
  drawPolygon(p.ctx, sPts, "rgba(24, 24, 27, 0.16)");
}

/**
 * Adds a sculpted family member figure (optionally with cane, school bag, or shield ring).
 */
export function pushPerson(
  p: ProjectionContext,
  drawables: DrawableItem[],
  px: number,
  pyBase: number,
  pz: number,
  heightUnits: number,
  accentHex: string,
  headHex: string,
  options?: {
    cane?: boolean;
    backpack?: boolean;
    ringRadius?: number;
    ringStroke?: string;
  }
): void {
  const feet = p.project(px, pyBase, pz);
  const waist = p.project(px, pyBase + heightUnits * 0.42, pz);
  const torsoTop = p.project(px, pyBase + heightUnits * 0.8, pz);
  const head = p.project(px, pyBase + heightUnits, pz);
  const ring = options?.ringRadius
    ? p.circlePoints(options.ringRadius, pyBase + 0.02, px, pz, 24)
    : null;
  const bag = options?.backpack
    ? p.project(px - 0.18, pyBase + heightUnits * 0.58, pz - 0.1)
    : null;
  const caneTop = options?.cane
    ? p.project(px + 0.3, pyBase + heightUnits * 0.55, pz + 0.1)
    : null;
  const caneBot = options?.cane
    ? p.project(px + 0.34, pyBase, pz + 0.1)
    : null;

  drawables.push({
    depth: feet[2] + 0.48,
    draw: () => {
      const { ctx, scale } = p;
      if (ring) {
        drawPolygon(
          ctx,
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
}

/**
 * Adds a multi-sphere volumetric tree inside the protected sanctuary courtyard.
 */
export function pushTree(
  p: ProjectionContext,
  drawables: DrawableItem[],
  tx: number,
  tz: number,
  h: number
): void {
  const base = p.project(tx, 0.18, tz);
  const top = p.project(tx, 0.18 + h, tz);
  drawables.push({
    depth: base[2] + 0.35,
    draw: () => {
      const { ctx, scale } = p;
      ctx.fillStyle = "rgba(24, 24, 27, 0.14)";
      ctx.beginPath();
      ctx.ellipse(
        base[0] + scale * 0.1,
        base[1],
        scale * 0.55,
        scale * 0.24,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      ctx.strokeStyle = "#6E5A47";
      ctx.lineWidth = Math.max(2.0, scale * 0.12);
      ctx.beginPath();
      ctx.moveTo(base[0], base[1]);
      ctx.lineTo(top[0], top[1]);
      ctx.stroke();

      const spheres: Array<[number, number, number, string]> = [
        [top[0] + scale * 0.16, top[1] + scale * 0.12, scale * 0.44, "rgba(11, 94, 87, 0.78)"],
        [top[0], top[1], scale * 0.54, "rgba(15, 118, 110, 0.86)"],
        [top[0] - scale * 0.18, top[1] - scale * 0.18, scale * 0.34, "rgba(45, 212, 191, 0.35)"],
      ];
      for (const [cx, cy, r, fill] of spheres) {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    },
  });
}
