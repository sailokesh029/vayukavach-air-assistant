"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Check, Loader2 } from "lucide-react";

const reducedMotionSubscribe = (onChange: () => void) => {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
};

function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    reducedMotionSubscribe,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false
  );
}

/**
 * Smoothly rolls numeric telemetry and dose readouts using requestAnimationFrame
 * when values update, inspired by Magic UI NumberTicker and strictly honoring
 * prefers-reduced-motion.
 */
export function AnimatedNumber({
  value,
  decimals = 0,
  durationMs = 420,
}: {
  value: number;
  decimals?: number;
  durationMs?: number;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const [display, setDisplay] = useState<number>(value);
  const currentRef = useRef<number>(value);

  useEffect(() => {
    const startVal = currentRef.current;
    if (Math.abs(startVal - value) < 1e-4) return;

    let rafId = 0;
    const startTs = performance.now();

    const step = (now: number) => {
      if (reducedMotion) {
        currentRef.current = value;
        setDisplay(value);
        return;
      }

      const elapsed = now - startTs;
      const t = Math.min(1, elapsed / durationMs);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - t, 3);
      const next = startVal + (value - startVal) * eased;
      currentRef.current = next;
      setDisplay(next);

      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        currentRef.current = value;
        setDisplay(value);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value, durationMs, reducedMotion]);

  const factor = Math.pow(10, decimals);
  const rounded = Math.round(display * factor) / factor;
  return <>{decimals > 0 ? rounded.toFixed(decimals) : Math.round(rounded)}</>;
}

/**
 * Tracks cursor position via CSS custom properties (--spot-x, --spot-y)
 * without triggering React re-renders on pointer move (Aceternity CardSpotlight pattern).
 */
export function SpotlightContainer({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--spot-x", `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty("--spot-y", `${e.clientY - rect.top}px`);
  };

  return (
    <div onPointerMove={handlePointerMove} className={`vk-spotlight ${className}`}>
      {children}
    </div>
  );
}

const SYNC_STEPS = [
  "Reading CPCB air sensors",
  "Computing 4-zone lung dose",
  "Applying home guardrails",
] as const;

/**
 * Compact 3-stage inline progress indicator inspired by Aceternity Multi Step Loader
 * shown only while live Gemini synthesis is running.
 */
export function AiSyncStepper() {
  const reducedMotion = usePrefersReducedMotion();
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    if (reducedMotion) return;
    const timer = setInterval(() => {
      setStepIdx((prev) => (prev + 1) % SYNC_STEPS.length);
    }, 850);
    return () => clearInterval(timer);
  }, [reducedMotion]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="inline-flex items-center gap-2 rounded-full border border-[var(--accent-primary)]/30 bg-[var(--accent-surface)]/65 px-3 py-1 text-xs font-medium text-[var(--accent-primary)]"
    >
      <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
      <span>{SYNC_STEPS[stepIdx]}</span>
      <span className="hidden sm:inline-flex items-center gap-1 opacity-75">
        <Check className="h-3 w-3" aria-hidden="true" />
        Step {stepIdx + 1}/3
      </span>
    </div>
  );
}
