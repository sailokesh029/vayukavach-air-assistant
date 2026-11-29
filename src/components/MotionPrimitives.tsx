"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Check, Loader2, Pause, Play } from "lucide-react";
import type { MicroenvironmentBreakdown } from "@/lib/impactModel";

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
 * Imperatively positions a GPU sliding indicator pill behind the active tab or
 * city pill (`Aceternity Animated Tabs`) without triggering React re-renders
 * or animating CSS width/left transitions.
 */
export function useSlidingPillIndicator(
  activeKey: string | null,
  containerRef: React.RefObject<HTMLDivElement | null>,
  pillRef: React.RefObject<HTMLSpanElement | null>
) {
  useEffect(() => {
    const updatePosition = () => {
      const container = containerRef.current;
      const pill = pillRef.current;
      if (!container || !pill) return;

      if (!activeKey) {
        pill.style.opacity = "0";
        return;
      }

      const target = container.querySelector<HTMLElement>(
        `[data-tab-key="${CSS.escape(activeKey)}"]`
      );
      if (!target) {
        pill.style.opacity = "0";
        return;
      }

      pill.style.opacity = "1";
      pill.style.width = `${target.offsetWidth}px`;
      pill.style.height = `${target.offsetHeight}px`;
      pill.style.transform = `translate3d(${target.offsetLeft}px, ${target.offsetTop}px, 0)`;
    };

    updatePosition();
    const container = containerRef.current;
    if (!container) return;
    const ro = new ResizeObserver(updatePosition);
    ro.observe(container);
    return () => ro.disconnect();
  }, [activeKey, containerRef, pillRef]);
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
 * Vertical rotating protection focus ticker (`Aceternity ContainerTextFlip` pattern)
 * with hover/focus auto-pause and accessible pause control.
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

/**
 * Aligned Baseline vs. Protected daily lung dose comparison bars with an
 * interactive Routine Follow-Through slider (0% to 100%) and 4-zone focus
 * highlighting across both bars.
 */
export function DoseCompareSlider({
  baselineUg,
  protectedUg,
  baselineCigs,
  protectedCigs,
  reductionPct,
  city,
  microenvironments,
}: {
  baselineUg: number;
  protectedUg: number;
  baselineCigs: number;
  protectedCigs: number;
  reductionPct: number;
  city: string;
  microenvironments: MicroenvironmentBreakdown[];
}) {
  const sliderId = useId();
  const [followThroughPct, setFollowThroughPct] = useState(100);
  const [hoveredZone, setHoveredZone] = useState<string | null>(null);
  const [lockedZone, setLockedZone] = useState<string | null>(null);

  const activeZone = hoveredZone ?? lockedZone;
  const safeBaseline = Math.max(1, baselineUg);
  const adherence = followThroughPct / 100;

  const activeProtectedUg =
    followThroughPct === 100
      ? protectedUg
      : followThroughPct === 0
        ? baselineUg
        : Math.round(baselineUg - Math.max(0, baselineUg - protectedUg) * adherence);

  const activeProtectedCigs =
    followThroughPct === 100
      ? protectedCigs
      : followThroughPct === 0
        ? baselineCigs
        : Number(
            (baselineCigs - Math.max(0, baselineCigs - protectedCigs) * adherence).toFixed(1)
          );

  const activeAvoidedUg = Math.max(0, baselineUg - activeProtectedUg);
  const activeReductionPct =
    followThroughPct === 100
      ? reductionPct
      : Math.round((activeAvoidedUg / safeBaseline) * 100);
  const avoidedWidthPct = Math.max(0, 100 - (activeProtectedUg / safeBaseline) * 100);

  const activeZones = microenvironments.map((m, idx) => {
    const deltaUg = Math.max(0, m.baselineUg - m.protectedUg);
    const currentUg =
      followThroughPct === 100
        ? m.protectedUg
        : followThroughPct === 0
          ? m.baselineUg
          : Math.round(m.baselineUg - deltaUg * adherence);
    const savedUg = Math.max(0, m.baselineUg - currentUg);
    const zoneCutPct = m.baselineUg > 0 ? Math.round((savedUg / m.baselineUg) * 100) : 0;
    return {
      ...m,
      idx,
      currentUg,
      savedUg,
      zoneCutPct,
    };
  });

  const routineBarTitle =
    followThroughPct === 100
      ? "Protected Routine"
      : followThroughPct === 0
        ? "No Precautions Active (0%)"
        : `At ${followThroughPct}% Follow-Through`;

  return (
    <div className="vk-surface rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Daily Lung Dose Comparison ({city})
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Both bars share the same scale. Drag follow-through to see how partial habits raise or cut inhaled PM2.5.
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold tabular-nums ${
            activeReductionPct > 0
              ? "bg-[var(--accent-surface)] text-[var(--accent-primary)]"
              : "bg-[var(--bg-muted)] text-[var(--text-secondary)]"
          }`}
        >
          <span className="font-mono">-{activeReductionPct}%</span> daily lung dose (
          <span className="font-mono">{activeAvoidedUg}</span> µg avoided)
        </span>
      </div>

      {/* Vertically Aligned Full-Scale Comparison Bars */}
      <div className="space-y-3">
        {/* Row 1: Unprotected Baseline (100% reference bar) */}
        <div className="space-y-1">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
            <span className="font-semibold text-[var(--danger-ink)]">
              Unprotected Baseline
            </span>
            <span className="tabular-nums text-[var(--text-primary)] font-semibold">
              <span className="font-mono">
                <AnimatedNumber value={baselineUg} />
              </span>{" "}
              <span className="font-normal text-[var(--text-secondary)]">
                µg/day (<span className="font-mono"><AnimatedNumber value={baselineCigs} decimals={1} /></span> cig eq)
              </span>
            </span>
          </div>

          <div
            className="h-5 w-full rounded-lg bg-[var(--bg-muted)] overflow-hidden flex gap-0.5"
            role="img"
            aria-label={`Unprotected baseline daily lung dose ${baselineUg} micrograms`}
          >
            {activeZones.map((z) => {
              if (z.baselineUg <= 0) return null;
              const segPct = (z.baselineUg / safeBaseline) * 100;
              const baseOpacity = 1 - z.idx * 0.14;
              const segOpacity = activeZone && activeZone !== z.name ? 0.25 : baseOpacity;
              return (
                <div
                  key={`base-${z.name}`}
                  title={`${z.name}: ${z.baselineUg} µg baseline`}
                  style={{
                    width: `${segPct}%`,
                    opacity: segOpacity,
                  }}
                  className="h-full bg-[var(--danger-ink)] transition-opacity duration-200 shrink-0"
                />
              );
            })}
          </div>
        </div>

        {/* Row 2: Protected / Follow-Through Bar on Identical 100% Scale */}
        <div className="space-y-1">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
            <span
              className={`font-semibold ${
                followThroughPct === 0
                  ? "text-[var(--danger-ink)]"
                  : "text-[var(--accent-primary)]"
              }`}
            >
              {routineBarTitle}
            </span>
            <span className="tabular-nums text-[var(--text-primary)] font-semibold">
              <span className="font-mono">
                <AnimatedNumber value={activeProtectedUg} />
              </span>{" "}
              <span className="font-normal text-[var(--text-secondary)]">
                µg/day (<span className="font-mono"><AnimatedNumber value={activeProtectedCigs} decimals={1} /></span> cig eq)
              </span>
            </span>
          </div>

          <div
            className="h-5 w-full rounded-lg bg-[var(--bg-canvas)] border border-dashed border-[var(--border-subtle)] overflow-hidden flex items-center gap-0.5"
            role="img"
            aria-label={`${routineBarTitle} daily lung dose ${activeProtectedUg} micrograms, avoiding ${activeAvoidedUg} micrograms`}
          >
            {activeZones.map((z) => {
              if (z.currentUg <= 0) return null;
              const segPct = (z.currentUg / safeBaseline) * 100;
              const baseOpacity = 1 - z.idx * 0.14;
              const segOpacity = activeZone && activeZone !== z.name ? 0.25 : baseOpacity;
              return (
                <div
                  key={`prot-${z.name}`}
                  title={`${z.name}: ${z.currentUg} µg (${z.savedUg} µg avoided)`}
                  style={{
                    width: `${segPct}%`,
                    opacity: segOpacity,
                  }}
                  className={`h-full transition-opacity duration-200 shrink-0 ${
                    followThroughPct === 0
                      ? "bg-[var(--danger-ink)]"
                      : "bg-[var(--accent-primary)]"
                  }`}
                />
              );
            })}
            {avoidedWidthPct >= 18 && activeAvoidedUg > 0 && (
              <div className="flex-1 min-w-0 px-2.5 text-[11px] font-medium text-[var(--accent-primary)] truncate tabular-nums">
                <span className="font-mono">{activeAvoidedUg}</span> µg avoided
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Real Routine Follow-Through Scrubber + Quick Presets */}
      <div className="flex flex-wrap items-center gap-3 border-t border-[var(--border-subtle)] pt-3">
        <label
          htmlFor={sliderId}
          className="text-xs font-medium text-[var(--text-primary)] whitespace-nowrap"
        >
          Routine follow-through
        </label>

        <div className="flex items-center gap-1.5 shrink-0" role="group" aria-label="Follow-through presets">
          {[0, 50, 100].map((preset) => {
            const selected = followThroughPct === preset;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => setFollowThroughPct(preset)}
                className={`vk-focusable rounded-md px-2 py-1 text-xs font-semibold tabular-nums whitespace-nowrap transition-colors ${
                  selected
                    ? "bg-[var(--accent-primary)] text-[var(--text-on-accent)]"
                    : "bg-[var(--bg-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {preset}%
              </button>
            );
          })}
        </div>

        <input
          id={sliderId}
          type="range"
          min={0}
          max={100}
          step={5}
          value={followThroughPct}
          aria-label="Simulate percentage of recommended routine habits followed today"
          onChange={(e) => setFollowThroughPct(Number(e.target.value))}
          className="vk-focusable flex-1 min-w-[140px] cursor-pointer accent-[var(--accent-primary)]"
        />

        <span className="font-mono text-xs font-bold text-[var(--accent-primary)] tabular-nums w-10 text-right shrink-0">
          {followThroughPct}%
        </span>
      </div>

      {/* Interactive 4-Zone Breakdown Ledger (Hover/Tap to Spotlight Segments Above) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 pt-3 border-t border-[var(--border-subtle)]">
        {activeZones.map((z) => {
          const isSelected = lockedZone === z.name;
          const isHighlighted = activeZone === z.name;
          return (
            <button
              key={z.name}
              type="button"
              aria-pressed={isSelected}
              data-highlighted={isHighlighted}
              title={
                z.baselineUg === 0
                  ? `${z.name}: inactive (WFH)`
                  : z.savedUg > 0
                    ? `${z.name}: -${z.savedUg} µg avoided`
                    : `${z.name}: ${z.currentUg} µg`
              }
              className="vk-focusable text-left rounded-lg px-2.5 py-2 transition-colors hover:bg-[var(--bg-muted)]/45 data-[highlighted=true]:bg-[var(--bg-muted)]/75"
              onMouseEnter={() => setHoveredZone(z.name)}
              onMouseLeave={() => setHoveredZone(null)}
              onFocus={() => setHoveredZone(z.name)}
              onBlur={() => setHoveredZone(null)}
              onClick={() => setLockedZone((prev) => (prev === z.name ? null : z.name))}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="h-2 w-2 rounded-full bg-[var(--accent-primary)] shrink-0"
                    style={{ opacity: 1 - z.idx * 0.14 }}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-medium text-[var(--text-secondary)] truncate">
                    {z.name}
                  </span>
                </span>
                {z.zoneCutPct > 0 && (
                  <span className="font-mono text-[11px] font-semibold text-[var(--accent-primary)] tabular-nums shrink-0">
                    -{z.zoneCutPct}%
                  </span>
                )}
              </div>

              <p className="mt-1 tabular-nums text-xs text-[var(--text-primary)] font-semibold">
                {z.baselineUg === 0 ? (
                  <span className="text-[var(--text-secondary)] font-normal">
                    <span className="font-mono">0</span> µg
                  </span>
                ) : (
                  <>
                    <span className="font-mono text-[var(--danger-ink)] line-through decoration-[var(--danger-ink)]/60 mr-1.5">
                      {z.baselineUg}
                    </span>
                    <span className="font-mono text-[var(--accent-primary)]">
                      {z.currentUg}
                    </span>{" "}
                    <span className="text-[var(--accent-primary)] font-normal">µg</span>
                  </>
                )}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
