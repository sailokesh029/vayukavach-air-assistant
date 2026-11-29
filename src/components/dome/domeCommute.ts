import {
  AUTO_CHASSIS_PALETTE,
  AUTO_HOOD_PALETTE,
  CAR_PALETTE,
  METRO_PALETTE,
  OUTER_TOWER_PALETTE,
  PIN_TAG,
  PURIFIER_PALETTE,
  type AtmosphericDome3DProps,
} from "./domeConstants";
import type { DomeAnimState } from "./domeMath";
import {
  drawPolygon,
  pushBox,
  type DrawableItem,
  type ProjectionContext,
} from "./domePrimitives";
import { drawVehicleShadow } from "./domeEntities";

function appendAutoVehicle(
  p: ProjectionContext,
  drawables: DrawableItem[],
  anim: DomeAnimState,
  roadX: number,
  elapsed: number
): void {
  const { ctx, scale, project, smogRgba } = p;
  pushBox(p, drawables, roadX - 0.85, roadX + 0.85, 0.14, 0.52, 8.05, 9.05, AUTO_CHASSIS_PALETTE, "#854D0E", {
    depthBias: 0.6,
  });
  pushBox(p, drawables, roadX - 0.55, roadX + 0.6, 0.52, 1.1, 8.12, 8.98, AUTO_HOOD_PALETTE, "#14532D", {
    depthBias: 0.68,
  });
  const w1 = project(roadX - 0.55, 0.16, 9.06);
  const w2 = project(roadX + 0.55, 0.16, 9.06);
  const headGlow = project(roadX + 0.9, 0.35, 8.55);
  const exhaust = project(roadX - 1.0, 0.3, 8.55);

  drawables.push({
    depth: exhaust[2] + 0.72,
    draw: () => {
      drawVehicleShadow(p, roadX, 8.55, 1.2, 0.75);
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
}

function appendCarVehicle(
  p: ProjectionContext,
  drawables: DrawableItem[],
  roadX: number
): void {
  const { ctx, scale, project, circlePoints } = p;
  pushBox(p, drawables, roadX - 1.15, roadX + 1.15, 0.15, 0.62, 7.95, 9.15, CAR_PALETTE, "#334155", {
    depthBias: 0.6,
  });
  pushBox(p, drawables, roadX - 0.65, roadX + 0.6, 0.62, 1.06, 8.05, 9.05, PURIFIER_PALETTE, "#0F766E", {
    depthBias: 0.68,
  });
  const w1 = project(roadX - 0.72, 0.16, 9.16);
  const w2 = project(roadX + 0.72, 0.16, 9.16);
  const bubbleRing = circlePoints(1.75, 0.12, roadX, 8.55, 28);

  drawables.push({
    depth: project(roadX, 0.5, 8.55)[2] + 0.8,
    draw: () => {
      drawVehicleShadow(p, roadX, 8.55, 1.45, 0.85);
      for (const w of [w1, w2]) {
        ctx.fillStyle = "#18181B";
        ctx.beginPath();
        ctx.arc(w[0], w[1], Math.max(2.8, scale * 0.18), 0, Math.PI * 2);
        ctx.fill();
      }
      drawPolygon(
        ctx,
        bubbleRing,
        "rgba(15, 118, 110, 0.14)",
        "rgba(15, 118, 110, 0.9)",
        1.45
      );
    },
  });
}

function appendMetroViaduct(
  p: ProjectionContext,
  drawables: DrawableItem[],
  roadX: number
): void {
  pushBox(p, drawables, -8.6, 8.6, 1.38, 1.62, 10.65, 11.65, OUTER_TOWER_PALETTE, "#94A3B8", {
    depthBias: 0.3,
  });
  pushBox(p, drawables, -5.2, -4.6, 0, 1.38, 10.85, 11.45, OUTER_TOWER_PALETTE, "#94A3B8");
  pushBox(p, drawables, 4.6, 5.2, 0, 1.38, 10.85, 11.45, OUTER_TOWER_PALETTE, "#94A3B8");
  pushBox(
    p,
    drawables,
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

/**
 * Adds the active road or viaduct commute vehicle corresponding to `commuteMode`.
 */
export function appendCommuteVehicles(
  p: ProjectionContext,
  drawables: DrawableItem[],
  props: AtmosphericDome3DProps,
  anim: DomeAnimState,
  elapsed: number,
  reducedMotion: boolean
): void {
  const roadX = reducedMotion ? 0.4 : Math.sin(elapsed * 0.42) * 4.5;
  switch (props.request.commuteMode) {
    case "two_wheeler_auto":
      appendAutoVehicle(p, drawables, anim, roadX, elapsed);
      break;
    case "car_recirculate":
      appendCarVehicle(p, drawables, roadX);
      break;
    case "metro_ac_bus":
      appendMetroViaduct(p, drawables, roadX);
      break;
    case "walk_cycle":
    case "wfh":
      break;
  }
}

/**
 * Adds the floating `YOU · ...` pill badge hovering above the active commute zone.
 */
export function appendLocationBeacon(
  p: ProjectionContext,
  drawables: DrawableItem[],
  props: AtmosphericDome3DProps,
  anim: DomeAnimState,
  elapsed: number,
  reducedMotion: boolean,
  zoneRgba: (alpha: number) => string
): void {
  const { ctx, project } = p;
  const pinBase = project(anim.locX, anim.locY - 0.65, anim.locZ);
  const pinFloatY = reducedMotion ? 0 : Math.sin(elapsed * 3.2) * 0.12;
  const pinCenter = project(anim.locX, anim.locY + 0.28 + pinFloatY, anim.locZ);
  const pinLabelText = PIN_TAG[props.request.commuteMode];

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
}
