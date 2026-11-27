# DESIGN.md — VayuKavach: Urban Air Quality Assistant

## 1. Brand & Product Identity
- **Product Name:** VayuKavach — Urban Air Quality Assistant
- **Core Purpose:** Deterministic-first, GenAI-second personal winter-smog shield for Indian households. Helps families reduce daily PM2.5/NO₂ inhaled dose through atmospheric timing, zero-equipment indoor protocols, sustainable commute swaps, and transparent impact math.
- **Visual Tone:** Clinical-grade atmospheric telemetry meets calm editorial clarity. High-contrast, legible typography, crisp 1px borders, data-first cards, zero generic "AI purple gradient" clichés.

## 2. Color Tokens & CPCB NAQI Severity Palette
Base UI surfaces use crisp slate-stone neutrals so CPCB severity colors communicate risk unambiguously:

| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#F8FAFC` | Main page background (Slate 50) |
| `--bg-surface` | `#FFFFFF` | Cards, telemetry strips, simulator panels |
| `--bg-muted` | `#F1F5F9` | Recessed controls, preset pills, audit blocks |
| `--border-subtle` | `#E2E8F0` | 1px structural borders |
| `--text-primary` | `#0F172A` | Headings, primary metrics (Slate 900) |
| `--text-secondary` | `#475569` | Labels, explanations, subtext (Slate 600) |
| `--accent-primary` | `#0F766E` | Protected / safe-window / brand emerald-teal (Teal 700) |

### Official CPCB National AQI (NAQI) Severity Tokens
| CPCB Band | NAQI Range | Badge / Accent Hex | Surface Tint |
| :--- | :--- | :--- | :--- |
| **Good** | 0–50 | `#15803D` | `#DCFCE7` |
| **Satisfactory** | 51–100 | `#65A30D` | `#ECFCCB` |
| **Moderate** | 101–200 | `#CA8A04` | `#FEF9C3` |
| **Poor** | 201–300 | `#EA580C` | `#FFEDD5` |
| **Very Poor** | 301–400 | `#DC2626` | `#FEE2E2` |
| **Severe** | 401–500 | `#881337` | `#FFE4E6` |

## 3. Typography & Layout Grid
- **Primary Sans:** `Inter` / `Geist` (`--font-sans`) for readable checklists and directives.
- **Telemetry Mono:** `JetBrains Mono` / `Geist Mono` (`--font-mono`) with `tabular-nums` for AQI scores, µg/m³, cigarette equivalents, and CO₂e deltas.
- **Dashboard Architecture:**
  1. **Header & `PresetBar`:** Brand mark + 4 instant 1-click presets (**Delhi-NCR**, **Hyderabad**, **Bengaluru**, **Mumbai**) + custom city/household profile controls.
  2. **`TelemetryStrip`:** CPCB NAQI score, **GRAP Stage (I–IV) strictly for Delhi-NCR cities OR CPCB Health Advisory band for all other cities**, Dominant Pollutant, Active Thermal Inversion Alert, and Best 2-Hour Safe Window.
  3. **Analytics Row (12-col grid):**
     - `HourlyChart` (7 cols, SSR-guarded client-only Recharts mount): 24h PM2.5 curve + 2h Safe Window highlight band + Baseline vs. Protected dose comparison.
     - `WhatIfSimulator` (5 cols): 4 instant client-side habit levers updating Inhaled Dose (µg/day), Berkeley Earth Cigarettes Avoided/Day, and Weekly kg CO₂e Saved.
  4. **Action Row:**
     - `ActionChecklist`: Tappable daily routine blocks, per-member Family Directives (Elder / Schoolchild / Commuter), and room-by-room Indian indoor hacks.
     - **Contextual "Ask a Follow-Up" Card:** Lightweight follow-up prompt input + 2 quick-chip prompts grounded in live telemetry & household profile.
  5. **`AuditDrawer`:** Collapsible "Show Math & Prompt Guardrails" modal displaying raw Open-Meteo metrics, CPCB sub-index calculation, Inhaled Dose formula, and active Gemini `responseSchema` constraints.

## 4. Architectural Invariants (Locked)
1. **GRAP Scope Rule:** GRAP Stages (I–IV) are computed and displayed **only** for Delhi-NCR (`Delhi`, `New Delhi`, `Noida`, `Gurugram`, `Ghaziabad`, `Faridabad`). All other cities display standard **CPCB NAQI Health Advisory** bands.
2. **Strict Zero-Equipment Constraint:** When `hasPurifier === false`, **ALL** mentions of HEPA, MERV, commercial air purifiers, or DIY box-fan purifiers are strictly forbidden across prompts, deterministic fallbacks, and post-generation sanitizers. Only zero-equipment Indian household protocols apply (`pocha` wet-mopping, damp-cloth door draft sealing, tadka exhaust/cross-ventilation timing, proper N95 nose-clip fit, eliminating agarbatti/mosquito coils).
3. **No WhatsApp / Hinglish Share:** `ActionChecklist` stays focused on daily routine, family directives, and room-by-room hacks.
4. **Caching & SSR Hygiene:**
   - All Open-Meteo fetches use `next: { revalidate: 900 }` (15-minute cache).
   - `HourlyChart.tsx` uses a client-only mount guard (`mounted` state or `next/dynamic` with `ssr: false`) to prevent Recharts hydration warnings.
5. **Security & Guardrails:** Zero exposed API keys, strict Zod validation (`HTTP 400` on invalid payloads), timeout boundaries, and React Error Boundaries (`app/error.tsx`).
