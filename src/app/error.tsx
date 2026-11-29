"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex min-h-[70dvh] max-w-2xl flex-col items-center justify-center px-6 py-12 text-center">
      <div className="vk-surface rounded-2xl p-6 sm:p-8 w-full">
        <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-[var(--danger-surface)] text-[var(--danger-text)]">
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-semibold text-[var(--text-primary)]">
          Telemetry Dashboard Interrupted
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          {error.message ||
            "An unexpected rendering error occurred while loading air quality telemetry."}
        </p>
        <button
          type="button"
          onClick={reset}
          className="vk-btn vk-focusable mt-6 inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--text-on-accent)]"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Reset Dashboard
        </button>
      </div>
    </main>
  );
}
