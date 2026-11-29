"use client";

import { useEffect, type RefObject } from "react";

/**
 * Imperatively positions a GPU-composited sliding pill indicator behind the
 * active element identified by `data-tab-key` without triggering React state updates.
 */
export function useSlidingPillIndicator(
  activeKey: string | null,
  containerRef: RefObject<HTMLDivElement | null>,
  pillRef: RefObject<HTMLSpanElement | null>
): void {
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
