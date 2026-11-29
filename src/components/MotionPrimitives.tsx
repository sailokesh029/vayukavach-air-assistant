"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Loader2, Pause, Play } from "lucide-react";
import { usePrefersReducedMotion } from "@/hooks/useClientEnv";

/**
 * Smoothly rolls numeric telemetry and dose readouts using requestAnimationFrame
 * when values update, strictly honoring prefers-reduced-motion.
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

function handleSpotlightPointerMove(e: React.PointerEvent<HTMLDivElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--spot-x", `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty("--spot-y", `${e.clientY - rect.top}px`);
}

/**
 * Tracks cursor position via CSS custom properties (`--spot-x`, `--spot-y`)
 * without triggering React re-renders on pointer move.
 */
export function SpotlightContainer({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      onPointerMove={handleSpotlightPointerMove}
      className={`vk-spotlight ${className}`}
    >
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
 * Compact 3-stage inline progress indicator shown while live Gemini
 * household briefing synthesis is in flight.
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
      className="inline-flex items-center gap-2 rounded-full border border-[var(--accent-primary)]/30 bg-[var(--accent-surface)]/75 px-3 py-1 text-xs font-medium text-[var(--accent-ink)]"
    >
      <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
      <span>{SYNC_STEPS[stepIdx]}</span>
      <span className="hidden sm:inline-flex items-center gap-1 opacity-80">
        <Check className="h-3 w-3" aria-hidden="true" />
        Step {stepIdx + 1}/3
      </span>
    </div>
  );
}

/**
 * GPU-composited scroll progress hairline anchored to the sticky header.
 */
export function ScrollProgressBar() {
  const reducedMotion = usePrefersReducedMotion();
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (reducedMotion) return;
    let rafId = 0;

    const update = () => {
      rafId = 0;
      const el = barRef.current;
      if (!el) return;
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      const ratio =
        docHeight > 0 ? Math.min(1, Math.max(0, window.scrollY / docHeight)) : 0;
      el.style.transform = `scaleX(${ratio})`;
    };

    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] overflow-hidden"
    >
      <div
        ref={barRef}
        className="h-full w-full origin-left bg-[var(--accent-primary)]"
        style={{ transform: "scaleX(0)" }}
      />
    </div>
  );
}

/**
 * Triggers `.vk-stagger-in` cleanly when the group scrolls into view without
 * hiding resting SSR content.
 */
export function StaggerRevealGroup({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const groupRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    if (reducedMotion) return;
    const el = groupRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -30px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [reducedMotion]);

  return (
    <div
      ref={groupRef}
      className={`${inView && !reducedMotion ? "vk-stagger-in" : ""} ${className}`}
    >
      {children}
    </div>
  );
}

/**
 * Rotating active protection focus ticker with hover/focus auto-pause
 * and explicit pause/resume button for WCAG 2.2.2 compliance.
 */
export function HeroFocusFlip({ phrases }: { phrases: string[] }) {
  const reducedMotion = usePrefersReducedMotion();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hoverOrFocus, setHoverOrFocus] = useState(false);

  const safeIndex = index % Math.max(1, phrases.length);

  useEffect(() => {
    if (reducedMotion || paused || hoverOrFocus || phrases.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % phrases.length);
    }, 2600);
    return () => clearInterval(timer);
  }, [phrases.length, paused, hoverOrFocus, reducedMotion]);

  return (
    <div
      onMouseEnter={() => setHoverOrFocus(true)}
      onMouseLeave={() => setHoverOrFocus(false)}
      onFocus={() => setHoverOrFocus(true)}
      onBlur={() => setHoverOrFocus(false)}
      className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-xs text-[var(--text-secondary)] w-fit"
    >
      <span>Active Shield:</span>
      <span
        key={`${safeIndex}-${phrases[safeIndex]}`}
        className="font-semibold text-[var(--accent-primary)] vk-word-flip"
      >
        {phrases[safeIndex]}
      </span>
      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        aria-label={paused ? "Resume active shield ticker" : "Pause active shield ticker"}
        className="vk-focusable inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--bg-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
      >
        {paused ? (
          <Play className="h-2.5 w-2.5" aria-hidden="true" />
        ) : (
          <Pause className="h-2.5 w-2.5" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
