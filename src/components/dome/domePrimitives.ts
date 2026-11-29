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
 * Creates a frame-scoped projection and helper context for Canvas 2D rendering.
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

export function tracePolygonPath(
  ctx: CanvasRenderingContext2D,
  pts: Array<[number, number, number]>
): void {
  pts.forEach((pt, idx) => {
    if (idx === 0) ctx.moveTo(pt[0], pt[1]);
    else ctx.lineTo(pt[0], pt[1]);
  });
}

export function drawPolygon(
  ctx: CanvasRenderingContext2D,
  pts: Array<[number, number, number]>,
  fill?: string | null,
  stroke?: string | null,
  lineWidth = 1
): void {
  ctx.beginPath();
  tracePolygonPath(ctx, pts);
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
