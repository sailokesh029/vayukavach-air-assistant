import {
  drawPolygon,
  type DrawableItem,
  type ProjectionContext,
} from "./domePrimitives";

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
