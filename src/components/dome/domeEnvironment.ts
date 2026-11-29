import {
  DEG_TO_RAD,
  DOME_CENTER_Z,
  DOME_RADIUS,
  GROUND_RADIUS,
} from "./domeConstants";
import { clamp, type DomeAnimState } from "./domeMath";
import { drawPolygon, type ProjectionContext } from "./domePrimitives";

/**
 * Draws sky backdrop, ambient outer smog aura, 3D stone plinth bevel rim,
 * outer southern highway, and protected dome base pad.
 */
export function drawEnvironmentBackdrop(
  p: ProjectionContext,
  anim: DomeAnimState,
  width: number,
  height: number,
  lidCompression: number,
  hasPurifier: boolean,
  elapsed: number,
  reducedMotion: boolean
): [number, number, number] {
  const { ctx, scale, originX, project, circlePoints, smogRgba } = p;

  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, "#EAE6DC");
  skyGrad.addColorStop(0.55, "#F3EFE7");
  skyGrad.addColorStop(1, "#F7F5F0");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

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

  drawPolygon(
    ctx,
    circlePoints(GROUND_RADIUS + 0.75, -0.78, 0.25, 0.45),
    "rgba(24, 24, 27, 0.08)"
  );
  drawPolygon(
    ctx,
    circlePoints(GROUND_RADIUS + 0.25, -0.58, 0.1, 0.2),
    "rgba(24, 24, 27, 0.11)"
  );

  const plinthSegs = 64;
  const topRim = circlePoints(GROUND_RADIUS, 0, 0, 0, plinthSegs);
  const botRim = circlePoints(GROUND_RADIUS, -0.52, 0, 0, plinthSegs);
  for (let i = 0; i < plinthSegs; i++) {
    const next = (i + 1) % plinthSegs;
    if (topRim[i][2] > -1.5 || topRim[next][2] > -1.5) {
      drawPolygon(
        ctx,
        [topRim[i], topRim[next], botRim[next], botRim[i]],
        topRim[i][0] < originX ? "#CFC8B8" : "#C2BAA8"
      );
    }
  }

  drawPolygon(ctx, topRim, "#EBE6DC", "#CEC7B7", 1.1);

  drawPolygon(
    ctx,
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

  const indoorWarmMix = clamp(
    anim.indoorPmNorm * (1 - anim.purifierMix * 0.45),
    0,
    1
  );
  const floorTintAlpha = 0.09 + 0.08 * anim.purifierMix;
  drawPolygon(
    ctx,
    circlePoints(DOME_RADIUS, 0.02, 0, DOME_CENTER_Z),
    indoorWarmMix > 0.55 && !hasPurifier
      ? `rgba(180, 120, 60, ${0.07 + 0.05 * indoorWarmMix})`
      : `rgba(15, 118, 110, ${floorTintAlpha})`
  );

  if (!reducedMotion) {
    const pulse = (elapsed * 0.45) % 1;
    const ringR = 1.2 + pulse * (DOME_RADIUS - 1.4);
    drawPolygon(
      ctx,
      circlePoints(ringR, 0.03, 0, DOME_CENTER_Z),
      null,
      `rgba(15, 118, 110, ${(1 - pulse) * (0.26 + 0.2 * anim.purifierMix)})`,
      1.2
    );
  }

  drawPolygon(
    ctx,
    [
      project(-4.35, 0.03, -5.75),
      project(2.05, 0.03, -5.75),
      project(2.25, 0.03, -1.45),
      project(-4.15, 0.03, -1.45),
    ],
    "rgba(24, 24, 27, 0.10)"
  );

  return domeScreenCenter;
}

/**
 * Draws latitude and meridian geodesic glass ribs (`backHalf` before
 * interior drawables, front ribs after).
 */
export function drawDomeArcRibs(
  p: ProjectionContext,
  domeScreenCenterZ: number,
  domeBreath: number,
  backHalf: boolean
): void {
  const { ctx, project, circlePoints } = p;
  for (const deg of [24, 50, 72]) {
    const lat = deg * DEG_TO_RAD;
    const r = DOME_RADIUS * Math.cos(lat) * domeBreath;
    const y = DOME_RADIUS * Math.sin(lat) * domeBreath;
    const pts = circlePoints(r, y, 0, DOME_CENTER_Z, 48);
    ctx.beginPath();
    let started = false;
    for (const pt of pts) {
      const isBack = pt[2] < domeScreenCenterZ;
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

  for (let m = 0; m < 4; m++) {
    const phi = (m * Math.PI) / 4;
    ctx.beginPath();
    let started = false;
    for (let s = 0; s <= 24; s++) {
      const theta = (s / 24) * Math.PI;
      const px = DOME_RADIUS * Math.cos(theta) * Math.cos(phi) * domeBreath;
      const py = DOME_RADIUS * Math.sin(theta) * domeBreath;
      const pz =
        DOME_CENTER_Z +
        DOME_RADIUS * Math.cos(theta) * Math.sin(phi) * domeBreath;
      const pt = project(px, py, pz);
      const isBack = pt[2] < domeScreenCenterZ;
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
}

/**
 * Draws the thermal inversion trap plane (cut away around the protective dome)
 * followed by the reflective front glass shell and base glow ring.
 */
export function drawInversionLidAndGlassShell(
  p: ProjectionContext,
  anim: DomeAnimState,
  domeScreenCenter: [number, number, number],
  domeBreath: number
): void {
  const { ctx, project, circlePoints, smogRgba } = p;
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
  drawPolygon(ctx, lidQuad, null, smogRgba(0.28 + anim.lidOpacity * 1.9), 1.05);
  ctx.setLineDash([]);

  const domeTop = project(0, DOME_RADIUS * domeBreath, DOME_CENTER_Z);
  const baseRing = circlePoints(
    DOME_RADIUS * domeBreath,
    0.03,
    0,
    DOME_CENTER_Z,
    64
  );
  const domeScreenR = Math.hypot(
    baseRing[0][0] - domeScreenCenter[0],
    baseRing[0][1] - domeScreenCenter[1]
  );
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

  const floorCenter = project(0, 0, DOME_CENTER_Z);
  ctx.beginPath();
  ctx.ellipse(
    domeScreenCenter[0],
    floorCenter[1],
    Math.max(8, domeScreenR),
    Math.max(8, Math.abs(floorCenter[1] - domeTop[1])),
    0,
    Math.PI,
    0
  );
  ctx.closePath();
  ctx.fillStyle = glassFill;
  ctx.fill();

  drawDomeArcRibs(p, domeScreenCenter[2], domeBreath, false);
  drawPolygon(
    ctx,
    baseRing,
    null,
    `rgba(15, 118, 110, ${0.65 + 0.2 * anim.purifierMix})`,
    1.75
  );
}
