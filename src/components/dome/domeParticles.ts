import {
  DOME_CENTER_Z,
  DOME_RADIUS,
  EMBER_RGB,
  EXCLUSION_RADIUS,
  GROUND_RADIUS,
  TEAL_RGB,
  type AtmosphericDome3DProps,
} from "./domeConstants";
import {
  clamp,
  rgba,
  type DomeAnimState,
  type InsideParticle,
  type OutsideParticle,
} from "./domeMath";
import type { DrawableItem, ProjectionContext } from "./domePrimitives";

function updateOutsidePosition(
  pt: OutsideParticle,
  windStep: number,
  dt: number,
  reducedMotion: boolean
): void {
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
}

function updateInsidePosition(
  pt: InsideParticle,
  dt: number,
  elapsed: number,
  reducedMotion: boolean
): void {
  if (reducedMotion) return;
  pt.phase += dt * 0.55;
  pt.x += Math.sin(elapsed * 0.35 + pt.phase) * 0.34 * dt;
  pt.z += Math.cos(elapsed * 0.28 + pt.phase * 1.3) * 0.34 * dt;
  pt.y = clamp(pt.y + Math.sin(elapsed * 0.42 + pt.phase) * 0.26 * dt, 0.5, 6.8);

  const dz = pt.z - DOME_CENTER_Z;
  const dist = Math.hypot(pt.x, dz);
  if (dist > DOME_RADIUS - 1.2) {
    const factor = (DOME_RADIUS - 1.2) / dist;
    pt.x *= factor;
    pt.z = DOME_CENTER_Z + dz * factor;
  }
}

function drawFilledDot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  fillStyle: string
): void {
  ctx.fillStyle = fillStyle;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function appendOutsideParticles(
  p: ProjectionContext,
  drawables: DrawableItem[],
  props: AtmosphericDome3DProps,
  anim: DomeAnimState,
  outsideParticles: OutsideParticle[],
  lidCompression: number,
  targetWind: number,
  dt: number,
  reducedMotion: boolean
): void {
  const { ctx, scale, project, smogRgba } = p;
  const lerpSlow = reducedMotion ? 1 : 1 - Math.exp(-dt * 4);
  const windStep = targetWind * 0.18;
  const modeOutsideBoost = props.request.commuteMode === "two_wheeler_auto" ? 1.08 : 1.0;
  const activeOutsideCount = clamp(
    Math.round((115 + 45 * anim.naqiNorm) * modeOutsideBoost),
    80,
    outsideParticles.length
  );
  const compressionScale = 1 + 0.32 * lidCompression;

  for (let idx = 0; idx < outsideParticles.length; idx++) {
    const pt = outsideParticles[idx];
    pt.visibility += ((idx < activeOutsideCount ? 1 : 0) - pt.visibility) * lerpSlow;
    updateOutsidePosition(pt, windStep, dt, reducedMotion);
    if (pt.visibility < 0.02) continue;

    const py = Math.pow(pt.yNorm, anim.gamma) * anim.lidY * 0.96 + Math.sin(pt.phase) * 0.08;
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
        drawFilledDot(ctx, pScreen[0], pScreen[1], radiusPx, smogRgba(alpha));
      },
    });
  }
}

function appendInsideParticles(
  p: ProjectionContext,
  drawables: DrawableItem[],
  anim: DomeAnimState,
  insideParticles: InsideParticle[],
  dt: number,
  elapsed: number,
  reducedMotion: boolean
): void {
  const { ctx, scale, project } = p;
  const lerpSlow = reducedMotion ? 1 : 1 - Math.exp(-dt * 4);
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

  for (let idx = 0; idx < insideParticles.length; idx++) {
    const pt = insideParticles[idx];
    pt.visibility += ((idx < activeInsideCount ? 1 : 0) - pt.visibility) * lerpSlow;
    updateInsidePosition(pt, dt, elapsed, reducedMotion);
    if (pt.visibility < 0.02) continue;

    const pScreen = project(pt.x, pt.y, pt.z);
    const isSmokeSpeck =
      pt.kind === "smoke" &&
      (anim.kitchenPlumeMix > 0.2 || anim.agarbattiMix > 0.2) &&
      anim.purifierMix < 0.7;
    const radiusPx = pt.radius * (isSmokeSpeck ? 1.05 : 0.85) * (scale / 16);
    const fillStyle = isSmokeSpeck
      ? rgba(EMBER_RGB, 0.52 * pt.alpha * pt.visibility)
      : rgba(TEAL_RGB, 0.55 * pt.alpha * pt.visibility);

    drawables.push({
      depth: pScreen[2],
      draw: () => {
        drawFilledDot(ctx, pScreen[0], pScreen[1], radiusPx, fillStyle);
      },
    });
  }
}

/**
 * Advances and queues wind-deflected ambient smog particles outside the dome
 * plus indoor cooking/agarbatti/filtered air specks inside the dome.
 */
export function appendSmogParticles(
  p: ProjectionContext,
  drawables: DrawableItem[],
  props: AtmosphericDome3DProps,
  anim: DomeAnimState,
  outsideParticles: OutsideParticle[],
  insideParticles: InsideParticle[],
  lidCompression: number,
  targetWind: number,
  dt: number,
  elapsed: number,
  reducedMotion: boolean
): void {
  appendOutsideParticles(
    p,
    drawables,
    props,
    anim,
    outsideParticles,
    lidCompression,
    targetWind,
    dt,
    reducedMotion
  );
  appendInsideParticles(
    p,
    drawables,
    anim,
    insideParticles,
    dt,
    elapsed,
    reducedMotion
  );
}
