"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp, ShieldCheck } from "lucide-react";
import type { ImpactSummary } from "@/lib/impactModel";
import type { GeminiAuditMetadata } from "@/lib/previewPlan";
import type { CityTelemetry } from "@/lib/telemetryTypes";

interface AuditDrawerProps {
  telemetry: CityTelemetry;
  impact: ImpactSummary;
  audit: GeminiAuditMetadata;
}

interface AuditTableProps {
  title: string;
  headers: ReadonlyArray<string>;
  bodyClassName?: string;
  children: ReactNode;
}

function AuditTable({
  title,
  headers,
  bodyClassName = "divide-y divide-[var(--border-subtle)] tabular-nums",
  children,
}: AuditTableProps) {
  return (
    <div>
      <h3 className="text-xs font-semibold text-[var(--text-primary)] mb-2">
        {title}
      </h3>
      <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)] text-[var(--text-secondary)]">
            <tr>
              {headers.map((header) => (
                <th key={header} scope="col" className="px-3 py-2 font-medium">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className={bodyClassName}>{children}</tbody>
        </table>
      </div>
    </div>
  );
}

/**
 * Collapsible deterministic math and GenAI prompt guardrails audit panel.
 */
export function AuditDrawer({ telemetry, impact, audit }: AuditDrawerProps) {
  const [open, setOpen] = useState(false);

  return (
    <section
      aria-label="Deterministic Math and Prompt Guardrails Audit"
      className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8"
    >
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/75 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5">
          <button
            type="button"
            aria-expanded={open}
            aria-controls="vk-audit-drawer-panel"
            onClick={() => setOpen((prev) => !prev)}
            className="vk-focusable inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-1.5 py-1 text-left hover:bg-[var(--bg-muted)]/60"
          >
            <ShieldCheck
              className="h-4 w-4 text-[var(--accent-primary)]"
              aria-hidden="true"
            />
            <span className="text-sm font-semibold text-[var(--text-primary)]">
              Math &amp; Guardrails
            </span>
            {open ? (
              <ChevronUp className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
            )}
          </button>
          <span className="text-xs text-[var(--text-secondary)] tabular-nums">
            {audit.mode} ({audit.model}, {audit.latencyMs} ms)
          </span>
        </div>

        {open && (
          <div
            id="vk-audit-drawer-panel"
            className="border-t border-[var(--border-subtle)] px-4 py-4 sm:px-5 space-y-5 bg-[var(--bg-canvas)] vk-drawer-reveal"
          >
            {/* 1. CPCB Sub-Index Table */}
            <AuditTable
              title={`1. Official CPCB NAQI Sub-Index Breakdown (Max Sub-Index = ${telemetry.cpcb.naqi})`}
              headers={["Pollutant", "Reading", "CPCB Sub-Index", "Role"]}
              bodyClassName="divide-y divide-[var(--border-subtle)] font-mono tabular-nums"
            >
              {telemetry.cpcb.subIndices.map((row) => (
                <tr key={row.pollutant}>
                  <td className="px-3 py-2 font-semibold text-[var(--text-primary)]">
                    {row.pollutant}
                  </td>
                  <td className="px-3 py-2 text-[var(--text-secondary)]">
                    {row.concentration} {row.unit}
                  </td>
                  <td className="px-3 py-2 text-[var(--text-primary)]">
                    {row.subIndex}
                  </td>
                  <td className="px-3 py-2 font-sans text-[var(--text-secondary)]">
                    {row.pollutant === telemetry.cpcb.dominantPollutant
                      ? "Dominant Driver"
                      : "Monitored"}
                  </td>
                </tr>
              ))}
            </AuditTable>

            {/* 2. 4-Microenvironment Inhaled Dose Breakdown */}
            <AuditTable
              title="2. 4-Microenvironment Inhaled Dose Model (Berkeley Earth: 22 µg/m³ ≈ 1 cig/day)"
              headers={["Microenvironment", "Hours/Day", "Baseline µg", "Protected µg"]}
            >
              {impact.microenvironments.map((m) => (
                <tr key={m.name}>
                  <td className="px-3 py-2 font-medium text-[var(--text-primary)]">
                    {m.name}
                  </td>
                  <td className="px-3 py-2 text-[var(--text-secondary)]">
                    {m.hours === 0 ? (
                      <span>0 hours (WFH)</span>
                    ) : (
                      <>
                        <span className="font-mono">{m.hours}</span> hours
                      </>
                    )}
                  </td>
                  <td className="px-3 py-2 font-mono text-[var(--danger-text)]">
                    {m.baselineUg}
                  </td>
                  <td className="px-3 py-2 font-mono text-[var(--accent-ink)] font-semibold">
                    {m.protectedUg}
                  </td>
                </tr>
              ))}
            </AuditTable>

            {/* 3. Gemini Guardrails & Audit Status */}
            <div>
              <h3 className="text-xs font-semibold text-[var(--text-primary)] mb-2">
                3. Active GenAI Constraints &amp; Post-Generation Sanitizer
              </h3>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-xs space-y-2">
                <div className="flex flex-wrap gap-3 text-[var(--text-primary)] tabular-nums">
                  <span>Model: <span className="font-mono">{audit.model}</span></span>
                  <span>Mode: <span className="font-mono">{audit.mode}</span></span>
                  <span>
                    Sanitizer: <span className="font-mono">{audit.sanitizerTriggered ? "YES (scrubbed)" : "NO (clean)"}</span>
                  </span>
                  <span>Latency: <span className="font-mono">{audit.latencyMs}</span> ms</span>
                </div>
                {audit.fallbackNote && (
                  <p className="text-[var(--text-secondary)]">
                    Fallback Note: {audit.fallbackNote}
                  </p>
                )}
                <ul className="list-disc pl-5 space-y-1 text-[var(--text-secondary)]">
                  {audit.activeConstraints.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
