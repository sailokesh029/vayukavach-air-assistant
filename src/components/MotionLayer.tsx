"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Updates --scroll-y on documentElement inside a single passive rAF scroll listener.
 * Zero React setState calls on scroll -> locked 60fps with zero re-renders.
 */
export function ScrollParallaxProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (reduced) {
      document.documentElement.style.setProperty("--scroll-y", "0");
      return;
    }

    let rafId = 0;
    let latestY = window.scrollY;

    const commit = () => {
      rafId = 0;
      const clamped = Math.min(600, Math.max(0, latestY));
      document.documentElement.style.setProperty(
        "--scroll-y",
        clamped.toFixed(1)
      );
    };

    const onScroll = () => {
      latestY = window.scrollY;
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(commit);
      }
    };

    commit();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []);

  return <>{children}</>;
}

interface TiltStage3DProps {
  children: ReactNode;
  maxDeg?: number;
  className?: string;
}

/**
 * Damped rAF pointer-tilt stage clamped strictly to ±maxDeg (default ±6deg).
 * Disabled automatically on coarse touch devices and prefers-reduced-motion.
 * Note: Stage wrapper stays overflow-visible so preserve-3d depth planes stay 3D.
 */
export function TiltStage3D({
  children,
  maxDeg = 6,
  className = "",
}: TiltStage3DProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const finePointer = window.matchMedia("(pointer: fine)").matches;
    if (reduced || !finePointer) return;

    let rafId = 0;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;

    const clamp = (val: number) => Math.max(-maxDeg, Math.min(maxDeg, val));

    const tick = () => {
      currentX += (targetX - currentX) * 0.16;
      currentY += (targetY - currentY) * 0.16;

      el.style.setProperty("--tilt-x", `${currentX.toFixed(2)}deg`);
      el.style.setProperty("--tilt-y", `${currentY.toFixed(2)}deg`);

      if (
        Math.abs(targetX - currentX) > 0.02 ||
        Math.abs(targetY - currentY) > 0.02
      ) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const schedule = () => {
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      targetX = clamp(-ny * maxDeg * 2);
      targetY = clamp(nx * maxDeg * 2);
      schedule();
    };

    const onPointerLeave = () => {
      targetX = 0;
      targetY = 0;
      schedule();
    };

    el.addEventListener("pointermove", onPointerMove);
    el.addEventListener("pointerleave", onPointerLeave);

    return () => {
      el.removeEventListener("pointermove", onPointerMove);
      el.removeEventListener("pointerleave", onPointerLeave);
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [maxDeg]);

  return (
    <div className={`vk-3d-perspective overflow-visible ${className}`}>
      <div ref={stageRef} className="vk-3d-stage overflow-visible">
        {children}
      </div>
    </div>
  );
}
