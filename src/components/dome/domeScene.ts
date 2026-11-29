import {
  BASE_PITCH,
  BASE_YAW,
  DEG_TO_RAD,
  type AtmosphericDome3DProps,
} from "./domeConstants";
import {
  rgba,
  stepAnimState,
  type DomeAnimState,
  type InsideParticle,
  type OutsideParticle,
} from "./domeMath";
import { createProjectionContext, type DrawableItem } from "./domePrimitives";
import {
  drawDomeArcRibs,
  drawEnvironmentBackdrop,
  drawInversionLidAndGlassShell,
} from "./domeEnvironment";
import { appendSmogParticles } from "./domeParticles";
import { appendArchitectureAndInterior } from "./domeArchitecture";
import { appendCommuteVehicles, appendLocationBeacon } from "./domeCommute";

/**
 * Renders a complete frame of the 3D atmospheric dome diorama onto the 2D canvas.
 */
export function renderDomeFrame(params: {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  dt: number;
  elapsed: number;
  reducedMotion: boolean;
  props: AtmosphericDome3DProps;
  pointer: { x: number; y: number; active: boolean };
  anim: DomeAnimState;
  outsideParticles: OutsideParticle[];
  insideParticles: InsideParticle[];
}): void {
  const {
    ctx,
    width,
    height,
    dt,
    elapsed,
    reducedMotion,
    props,
    pointer,
    anim,
    outsideParticles,
    insideParticles,
  } = params;
  if (width <= 0 || height <= 0) return;

  stepAnimState(anim, props, pointer, dt, elapsed, reducedMotion);

  const yawRad =
    (BASE_YAW + anim.yaw + anim.idleWeight * Math.sin(elapsed * 0.36) * 2.1) *
    DEG_TO_RAD;
  const pitchRad =
    (BASE_PITCH +
      anim.pitch +
      anim.idleWeight * Math.sin(elapsed * 0.28 + 1) * 1.1) *
    DEG_TO_RAD;

  const p = createProjectionContext(
    ctx,
    {
      cosY: Math.cos(yawRad),
      sinY: Math.sin(yawRad),
      cosP: Math.cos(pitchRad),
      sinP: Math.sin(pitchRad),
    },
    width / 2,
    height * 0.65,
    Math.min(width / 34, height / 23.2),
    (alpha) => rgba(anim.rgb, alpha)
  );
  const zoneRgba = (alpha: number) => rgba(anim.zoneRgb, alpha);
  const lidCompression = 1 - (anim.lidY - 5.4) / 5.8;
  const domeBreath =
    1 + (reducedMotion ? 0 : Math.sin(elapsed * 1.1) * 0.004);

  const domeScreenCenter = drawEnvironmentBackdrop(
    p,
    anim,
    width,
    height,
    lidCompression,
    props.request.hasPurifier,
    elapsed,
    reducedMotion
  );

  drawDomeArcRibs(p, domeScreenCenter[2], domeBreath, true);

  const drawables: DrawableItem[] = [];
  appendArchitectureAndInterior(
    p,
    drawables,
    props,
    anim,
    lidCompression,
    elapsed,
    reducedMotion,
    zoneRgba
  );
  appendCommuteVehicles(p, drawables, props, anim, elapsed, reducedMotion);
  appendLocationBeacon(
    p,
    drawables,
    props,
    anim,
    elapsed,
    reducedMotion,
    zoneRgba
  );

  const targetWind = props.inspectedHour?.windSpeedKmh ?? props.windSpeedKmh;
  appendSmogParticles(
    p,
    drawables,
    props,
    anim,
    outsideParticles,
    insideParticles,
    lidCompression,
    targetWind,
    dt,
    elapsed,
    reducedMotion
  );

  drawables.sort((a, b) => a.depth - b.depth);
  for (const item of drawables) {
    item.draw();
  }

  drawInversionLidAndGlassShell(p, anim, domeScreenCenter, domeBreath);
}
