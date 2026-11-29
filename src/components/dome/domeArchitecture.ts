import {
  BALCONY_SHIELD_PALETTE,
  BUILDING_PALETTE,
  COURTYARD_PALETTE,
  EMBER_RGB,
  METRO_PALETTE,
  OUTER_TOWER_PALETTE,
  PARAPET_PALETTE,
  PURIFIER_PALETTE,
  type AtmosphericDome3DProps,
} from "./domeConstants";
import { clamp, rgba, type DomeAnimState } from "./domeMath";
import { pushPerson, pushTree } from "./domeEntities";
import {
  drawPolygon,
  pushBox,
  type DrawableItem,
  type ProjectionContext,
} from "./domePrimitives";

function appendOuterAndMainTowers(
  p: ProjectionContext,
  drawables: DrawableItem[],
  anim: DomeAnimState,
  lidCompression: number
): void {
  const outerVeil = clamp(
    0.1 + anim.naqiNorm * (0.28 + 0.16 * lidCompression),
    0.08,
    0.54
  );
  pushBox(p, drawables, -11.0, -8.7, 0, 5.1, -6.5, -3.7, OUTER_TOWER_PALETTE, "#B4ADA0", {
    windows: { front: [2, 4], right: [2, 4] },
    smogVeil: outerVeil,
    depthBias: -3,
  });
  pushBox(p, drawables, 8.7, 11.2, 0, 4.3, -5.8, -3.0, OUTER_TOWER_PALETTE, "#B4ADA0", {
    windows: { front: [2, 3], right: [2, 3] },
    smogVeil: outerVeil,
    depthBias: -3,
  });

  // Main apartment tower, rooftop parapet, water tank, purifier exhaust & solar array
  pushBox(p, drawables, -4.1, 1.5, 0, 7.6, -5.5, -2.0, BUILDING_PALETTE, "#ABA494", {
    windows: { front: [4, 6], right: [3, 6] },
    depthBias: -1.8,
  });
  pushBox(p, drawables, -4.2, 1.6, 7.6, 7.95, -5.6, -1.9, PARAPET_PALETTE, "#ABA494", {
    depthBias: -1.4,
  });
  pushBox(p, drawables, -3.5, -1.8, 7.95, 8.8, -4.9, -3.4, PARAPET_PALETTE, "#9F9887", {
    depthBias: -1.2,
  });
  pushBox(p, drawables, -0.1, 0.85, 7.95, 8.65, -4.6, -3.7, PURIFIER_PALETTE, "#0B5E57", {
    depthBias: -1.1,
  });
  pushBox(p, drawables, -1.4, 0.9, 7.95, 8.1, -3.1, -2.2, METRO_PALETTE, "#334155", {
    depthBias: -1.05,
  });
}

const COOKING_BAY_FILL: Record<AtmosphericDome3DProps["request"]["cookingFuel"], string> = {
  electric_induction: "rgba(14, 165, 233, 0.34)",
  lpg_with_exhaust: "rgba(245, 158, 11, 0.42)",
  lpg_no_exhaust: "rgba(234, 88, 12, 0.55)",
};

function appendKitchenBay(
  p: ProjectionContext,
  drawables: DrawableItem[],
  cookingFuel: AtmosphericDome3DProps["request"]["cookingFuel"],
  elapsed: number
): void {
  const { ctx, scale, project } = p;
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
      const isInduction = cookingFuel === "electric_induction";
      const bayFill = COOKING_BAY_FILL[cookingFuel];
      drawPolygon(ctx, kitchenQuad, bayFill, isInduction ? "#0284C7" : "#EA580C", 1.2);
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

  if (cookingFuel !== "lpg_with_exhaust") return;

  pushBox(p, drawables, 1.5, 2.25, 1.75, 2.55, -3.9, -3.2, OUTER_TOWER_PALETTE, "#64748B", {
    depthBias: 0.2,
  });
  const ventOut = project(2.3, 2.25, -3.55);
  drawables.push({
    depth: ventOut[2] + 0.3,
    draw: () => {
      for (let idx = 0; idx < 4; idx++) {
        const phase = (elapsed * 1.1 + idx * 0.25) % 1;
        ctx.fillStyle = `rgba(120, 113, 108, ${(1 - phase) * 0.52})`;
        ctx.beginPath();
        ctx.arc(
          ventOut[0] + phase * scale * 1.4,
          ventOut[1] - phase * scale * 0.9,
          (0.14 + phase * 0.16) * scale,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
    },
  });
}

function appendBalconyZone(
  p: ProjectionContext,
  drawables: DrawableItem[],
  props: AtmosphericDome3DProps,
  anim: DomeAnimState,
  elapsed: number,
  reducedMotion: boolean
): void {
  const { ctx, scale, project } = p;
  const { request: curReq } = props;

  pushBox(
    p,
    drawables,
    -3.7, -0.7, 3.85, 4.02, -2.0, -0.2,
    { ...BUILDING_PALETTE, top: "#ECE7DC" },
    "#ABA494"
  );
  pushBox(p, drawables, -3.7, -0.7, 4.02, 4.92, -0.3, -0.2, BALCONY_SHIELD_PALETTE, "rgba(15, 118, 110, 0.6)", {
    depthBias: 0.45,
  });
  pushBox(p, drawables, -3.7, -3.6, 4.02, 4.92, -2.0, -0.2, BALCONY_SHIELD_PALETTE, "rgba(15, 118, 110, 0.6)", {
    depthBias: 0.2,
  });

  if (curReq.commuteMode === "wfh") {
    pushBox(p, drawables, -2.15, -1.25, 4.02, 4.42, -1.35, -0.75, BUILDING_PALETTE, "#0F766E", {
      depthBias: 0.3,
    });
    if (curReq.householdMembers.adultCommuter || !curReq.householdMembers.schoolChild) {
      pushPerson(p, drawables, -1.7, 4.02, -0.95, 1.02, "#0F766E", "#18181B");
    }
  }

  if (anim.purifierMix > 0.08) {
    const topY = 4.02 + 1.2 * anim.purifierMix;
    pushBox(p, drawables, -3.35, -2.7, 4.02, topY, -1.55, -0.9, PURIFIER_PALETTE, "#094E48", {
      depthBias: 0.4,
    });
    const ventPt = project(-3.02, topY + 0.14, -1.22);
    drawables.push({
      depth: ventPt[2] + 0.65,
      draw: () => {
        const glowR = (0.44 + (reducedMotion ? 0 : Math.sin(elapsed * 3) * 0.09)) * scale;
        const g = ctx.createRadialGradient(ventPt[0], ventPt[1], 0, ventPt[0], ventPt[1], glowR);
        g.addColorStop(0, `rgba(45, 212, 191, ${0.82 * anim.purifierMix})`);
        g.addColorStop(1, "rgba(15, 118, 110, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(ventPt[0], ventPt[1], glowR, 0, Math.PI * 2);
        ctx.fill();
      },
    });
  }

  if (anim.agarbattiMix > 0.08) {
    const emberPt = project(-2.45, 4.18, -0.5);
    drawables.push({
      depth: emberPt[2] + 0.55,
      draw: () => {
        const smokeScale = (0.45 + 0.55 * (1 - anim.sealMix * 0.7)) * anim.agarbattiMix;
        ctx.fillStyle = rgba(EMBER_RGB, 0.95 * anim.agarbattiMix);
        ctx.beginPath();
        ctx.arc(emberPt[0], emberPt[1], Math.max(2.2, scale * 0.13), 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(120, 113, 108, ${0.42 * smokeScale})`;
        ctx.lineWidth = Math.max(1.2, scale * 0.08);
        for (let strand = 0; strand < 2; strand++) {
          ctx.beginPath();
          for (let stepIdx = 0; stepIdx <= 8; stepIdx++) {
            const frac = stepIdx / 8;
            const sx = emberPt[0] + Math.sin(elapsed * 2.2 + frac * 5 + strand * 1.8) * scale * 0.28 * frac;
            const sy = emberPt[1] - frac * scale * (1.2 + 1.1 * smokeScale);
            if (stepIdx === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.stroke();
        }
      },
    });
  }
}

/**
 * Adds outer veiled apartment silhouettes, protected tower, kitchen bay,
 * balcony features, and courtyard family residents inside the diorama.
 */
export function appendArchitectureAndInterior(
  p: ProjectionContext,
  drawables: DrawableItem[],
  props: AtmosphericDome3DProps,
  anim: DomeAnimState,
  lidCompression: number,
  elapsed: number,
  reducedMotion: boolean,
  zoneRgba: (alpha: number) => string
): void {
  const { request: curReq, activeLevers: curLevers } = props;

  appendOuterAndMainTowers(p, drawables, anim, lidCompression);
  appendKitchenBay(p, drawables, curReq.cookingFuel, elapsed);
  appendBalconyZone(p, drawables, props, anim, elapsed, reducedMotion);

  pushBox(p, drawables, 1.6, 6.4, 0, 0.18, -0.2, 4.2, COURTYARD_PALETTE, "rgba(15, 118, 110, 0.85)", {
    depthBias: 0.15,
  });
  pushTree(p, drawables, 5.6, 0.7, 1.45);
  pushTree(p, drawables, 2.2, 3.6, 1.15);

  if (curReq.householdMembers.elderOrRespiratory) {
    pushPerson(p, drawables, 2.45, 0.18, 1.35, 1.24, "#52525B", "#3F3F46", {
      cane: true,
      ringRadius: 0.68,
    });
  }
  if (curReq.householdMembers.schoolChild) {
    pushPerson(p, drawables, 4.95, 0.18, 1.85, 0.96, "#0F766E", "#18181B", {
      backpack: true,
      ringRadius: 0.62,
      ringStroke: "rgba(217, 119, 6, 0.85)",
    });
  }
  if (curReq.commuteMode === "walk_cycle") {
    pushPerson(p, drawables, 3.65, 0.18, 3.3, 1.28, "#0F766E", "#18181B", {
      ringRadius: 0.88,
      ringStroke: curLevers.commuteShield ? "rgba(15, 118, 110, 0.92)" : zoneRgba(0.92),
    });
  }
}
