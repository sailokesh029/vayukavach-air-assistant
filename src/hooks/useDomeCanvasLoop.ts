"use client";

import { useEffect, useRef, type PointerEvent, type RefObject } from "react";
import type { AtmosphericDome3DProps } from "@/components/dome/domeConstants";
import {
  clamp,
  createInitialAnimState,
  createInsideParticles,
  createOutsideParticles,
} from "@/components/dome/domeMath";
import { renderDomeFrame } from "@/components/dome/domeScene";

/**
 * Manages the RequestAnimationFrame render loop, ResizeObserver scaling,
 * reduced-motion static redraws, and pointer tilt state for AtmosphericDome3D.
 */
export function useDomeCanvasLoop(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  props: AtmosphericDome3DProps,
  isClient: boolean,
  reducedMotion: boolean
) {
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

    const anim = createInitialAnimState(propsRef.current, reducedMotion);
    const outsideParticles = createOutsideParticles();
    const insideParticles = createInsideParticles();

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

    const drawFrame = (dt: number) => {
      renderDomeFrame({
        ctx,
        width,
        height,
        dt,
        elapsed,
        reducedMotion,
        props: propsRef.current,
        pointer: pointerRef.current,
        anim,
        outsideParticles,
        insideParticles,
      });
    };

    resize();
    drawFrame(0);

    const ro = new ResizeObserver(() => {
      resize();
      drawFrame(0);
    });
    if (canvas.parentElement) {
      ro.observe(canvas.parentElement);
    }

    const step = (ts: number) => {
      const dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.05) : 0.016;
      lastTs = ts;
      elapsed += dt;
      drawFrame(dt);
      rafId = requestAnimationFrame(step);
    };

    if (reducedMotion) {
      redrawRef.current = () => drawFrame(0);
    } else {
      redrawRef.current = null;
      rafId = requestAnimationFrame(step);
    }

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      redrawRef.current = null;
    };
  }, [canvasRef, isClient, reducedMotion]);

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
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

  return { handlePointerMove, resetPointer };
}
