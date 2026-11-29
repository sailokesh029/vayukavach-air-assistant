"use client";

import { useState } from "react";
import { MessageSquareText, Send } from "lucide-react";
import type { GeminiAuditMetadata } from "@/lib/previewPlan";
import type { PlanRequest } from "@/lib/schemas";

interface FollowUpCardProps {
  formState: PlanRequest;
  resolvedCity: string;
}

const STARTER_CHIPS = [
  "What if I can't avoid a 7:30 AM commute?",
  "Safe indoor exercises during peak smog?",
];

interface FollowUpResultState {
  question: string;
  answer: string;
  actionTip: string;
  audit: GeminiAuditMetadata;
}

/**
 * Interactive Q&A assistant band backed by `POST /api/followup`, grounded in
 * live city telemetry and the household's Zero-Equipment / GRAP rules.
 */
export function FollowUpCard({ formState, resolvedCity }: FollowUpCardProps) {
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<FollowUpResultState | null>(null);

  const submitQuestion = async (rawQuestion: string) => {
    const trimmed = rawQuestion.trim();
    if (trimmed.length < 3) {
      setError("Please enter at least 3 characters.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/followup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formState,
          question: trimmed,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Unable to answer follow-up question.");
        return;
      }

      setResult({
        question: trimmed,
        answer: data.answer,
        actionTip: data.actionTip,
        audit: data.audit,
      });
      setQuestion("");
    } catch {
      setError("Network error while reaching the assistant.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      aria-label="Ask a Contextual Follow-Up Question"
      className="vk-band-muted py-10 sm:py-12"
    >
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-4 space-y-2">
          <div className="flex items-center gap-2">
            <MessageSquareText
              className="h-4 w-4 text-[var(--accent-primary)]"
              aria-hidden="true"
            />
            <h2 className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
              Ask a Follow-Up ({resolvedCity})
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
            Every reply is grounded in live CPCB readings and respects your home and equipment profile.
          </p>
        </div>

        <div className="lg:col-span-8 vk-surface rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap gap-2 mb-3.5">
            {STARTER_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={loading}
                onClick={() => submitQuestion(chip)}
                className="vk-btn vk-focusable rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
              >
                {chip}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitQuestion(question);
            }}
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <label htmlFor="vk-followup-input" className="sr-only">
              Ask a follow-up question about your air quality plan
            </label>
            <input
              id="vk-followup-input"
              type="text"
              maxLength={280}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about morning school buses, cooking windows, or outdoor walks..."
              className="vk-focusable h-10 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)]"
            />
            <button
              type="submit"
              disabled={loading}
              className="vk-btn vk-focusable h-10 inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[var(--accent-primary)] px-5 text-sm font-semibold text-[var(--text-on-accent)]"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              {loading ? "Thinking..." : "Ask Assistant"}
            </button>
          </form>

          {error && (
            <p role="alert" className="mt-3 text-xs font-medium text-[var(--danger-text)]">
              {error}
            </p>
          )}

          {result && (
            <div
              aria-live="polite"
              className="mt-4 pt-4 border-t border-[var(--border-subtle)] space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Q: {result.question}
                </span>
                <span className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                  {result.audit.mode === "gemini-live"
                    ? `Live advisory (${result.audit.latencyMs} ms)`
                    : `Standard protocol (${result.audit.latencyMs} ms)`}
                </span>
              </div>
              <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                {result.answer}
              </p>
              <p className="rounded-xl bg-[var(--accent-surface)]/55 px-3.5 py-2.5 text-xs font-medium text-[var(--accent-ink)]">
                Immediate step: {result.actionTip}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
