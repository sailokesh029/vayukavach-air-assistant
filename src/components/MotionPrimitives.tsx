"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Check, Loader2, MoveHorizontal, Pause, Play } from "lucide-react";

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
 * Observes viewport intersection to apply `.vk-stagger-in` cleanly without
 * hiding content at rest.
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
  const [inView, setInView] = useState(true);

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
      { threshold: 0.1 }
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
 * Interactive drag/range before-vs-after daily dose comparison bar
 * inspired by Aceternity UI Compare.
 */
export function DoseCompareSlider({
  baselineUg,
  protectedUg,
  baselineCigs,
  protectedCigs,
  reductionPct,
  city,
}: {
  baselineUg: number;
  protectedUg: number;
  baselineCigs: number;
  protectedCigs: number;
  reductionPct: number;
  city: string;
}) {
  const [splitPct, setSplitPct] = useState(50);

  return (
    <div className="vk-surface rounded-2xl p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Interactive Routine Comparison ({city})
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Drag the slider to compare your unprotected baseline vs. protected routine
          </p>
        </div>
        <span className="rounded-full bg-[var(--accent-surface)] px-3 py-1 text-xs font-semibold text-[var(--accent-primary)] tabular-nums">
          <span className="font-mono">-{reductionPct}%</span> daily lung dose
        </span>
      </div>

      <div className="relative h-24 sm:h-20 w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] select-none">
        {/* Right/Bottom Layer: Protected Routine */}
        <div className="vk-compare-safe absolute inset-0 flex items-center justify-end px-4 sm:px-6 text-right">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-[var(--accent-primary)]">
              Protected Routine
            </p>
            <p className="font-mono text-lg sm:text-xl font-bold text-[var(--text-primary)] tabular-nums">
              <AnimatedNumber value={protectedUg} /> µg/day
            </p>
            <p className="text-xs text-[var(--text-secondary)] tabular-nums">
              <span className="font-mono">
                <AnimatedNumber value={protectedCigs} decimals={1} />
              </span>{" "}
              cig eq/day
            </p>
          </div>
        </div>

        {/* Left Clipped Layer: Unprotected Baseline */}
        <div
          className="vk-compare-danger absolute inset-0 flex items-center justify-start px-4 sm:px-6 text-left"
          style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
        >
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-[var(--danger-ink)]">
              Unprotected Baseline
            </p>
            <p className="font-mono text-lg sm:text-xl font-bold text-[var(--text-primary)] tabular-nums">
              <AnimatedNumber value={baselineUg} /> µg/day
            </p>
            <p className="text-xs text-[var(--text-secondary)] tabular-nums">
              <span className="font-mono">
                <AnimatedNumber value={baselineCigs} decimals={1} />
              </span>{" "}
              cig eq/day
            </p>
          </div>
        </div>

        {/* Vertical Divider Line + Handle */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-[var(--text-primary)]"
          style={{ left: `${splitPct}%` }}
        >
          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm">
            <MoveHorizontal className="h-3.5 w-3.5" />
          </span>
        </div>

        {/* Accessible Range Overlay Control */}
        <input
          type="range"
          min={15}
          max={85}
          value={splitPct}
          aria-label="Drag to compare unprotected baseline vs protected routine dose"
          onChange={(e) => setSplitPct(Number(e.target.value))}
          className="vk-focusable absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
        />
      </div>
    </div>
  );
}
