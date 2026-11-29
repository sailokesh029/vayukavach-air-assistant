# DESIGN.md — VayuKavach: Urban Air Quality Assistant

## 1. Brand & Product Identity
- **Product Name:** VayuKavach — Urban Air Quality Assistant
- **Aesthetic Direction (Hallmark App-Screen Craft):** *Atmospheric Telemetry & Environmental Health Instrument* — inspired by precision scientific instrumentation and Indian meteorological bulletins. Warm editorial stone/paper canvas (`#F7F5F0` / `#EFECE6`), crisp `1px` architectural hairline borders (`#D8D3C8`), deep charcoal ink (`#18181B`), tabular monospace numerals (`tabular-nums`), and authentic CPCB NAQI severity tokens.
- **Core Purpose:** Deterministic-first, GenAI-second personal winter-smog shield for Indian households. Helps families reduce daily PM2.5/NO₂ inhaled dose through atmospheric timing, zero-equipment indoor protocols, sustainable commute swaps, and transparent impact math.

## 2. Color Tokens & CPCB NAQI Severity Palette
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#F7F5F0` | Warm editorial stone/paper page background |
| `--bg-surface` | `#FCFBF8` | Elevated instrument surfaces & panels |
| `--bg-muted` | `#EFECE6` | Recessed controls, preset pills, audit blocks |
| `--border-subtle` | `#D8D3C8` | 1px architectural hairline borders |
| `--text-primary` | `#18181B` | Deep charcoal ink headings & metrics |
| `--text-secondary` | `#52525B` | Labels, explanations, subtext |
| `--accent-primary` | `#0F766E` | Protected / safe-window emerald-teal |
| `--accent-ink` | `#0B5E57` | High-contrast teal ink on light pill surfaces |

### Official CPCB National AQI (NAQI) Severity Tokens
| CPCB Band | NAQI Range | Badge / Accent Hex | Surface Tint |
| :--- | :--- | :--- | :--- |
| **Good** | 0–50 | `#15803D` | `#DCFCE7` |
| **Satisfactory** | 51–100 | `#65A30D` | `#ECFCCB` |
| **Moderate** | 101–200 | `#CA8A04` | `#FEF9C3` |
| **Poor** | 201–300 | `#EA580C` | `#FFEDD5` |
| **Very Poor** | 301–400 | `#DC2626` | `#FEE2E2` |
| **Severe** | 401–500 | `#881337` | `#FFE4E6` |

## 3. Typography, Motion & Layout Invariants
- **Font Variables:** Preserves `src/app/layout.tsx` (`--font-sans`, `--font-mono`) with `tabular-nums` on all CPCB NAQI, µg/m³, cigarette-equivalent, and CO₂e readouts.
- **Motion & 3D Rules:**
  - `ScrollProgressBar` and `SpotlightContainer` drive DOM transform/custom properties via passive `requestAnimationFrame` — zero React `setState` on scroll/pointer moves.
  - Pointer orbit on `AtmosphericDome3D` is clamped smoothly to `±9deg`, disabled on `@media (prefers-reduced-motion: reduce)`.
  - Never use `transition: all`; animate only `transform` and `opacity`.
- **Dashboard Architecture:**
  1. **Header + `PresetBar`:** 4 locked presets (**Delhi-NCR**, **Hyderabad**, **Bengaluru**, **Mumbai**) + custom controls (`CustomHouseholdForm`) mapped 1:1 to `PlanRequestSchema` (`city`, `householdMembers`, `commuteMode`, `cookingFuel`, `usesIncenseOrCoils`, `hasPurifier`).
  2. **`AtmosphericHero3D` + `AtmosphericDome3D`:** Radial CPCB dial paired with modular Canvas 3D isometric smog dome (`src/components/dome/`).
  3. **`TelemetryStrip`:** CPCB NAQI, Category, **GRAP Stage (I–IV) strictly for Delhi-NCR (`grap !== null`) or CPCB Health Advisory for all other cities**, Dominant Pollutant, Inversion risk, and Cleanest 2-Hour Window.
  4. **Analytics Row (12-col grid):** `HourlyChart` (7 cols, `useSyncExternalStore` SSR guard) + `WhatIfSimulator` (5 cols, direct pure imports from `impactModel.ts`).
  5. **Action Row:** `ActionChecklist` (tappable routine, family directives, room-by-room zero-equipment/purifier hacks; zero WhatsApp/Hinglish share) + `FollowUpCard` (2 quick chips + `/api/followup`).
  6. **`AuditDrawer`:** Collapsible math & prompt guardrails transparency drawer.

## 4. Architectural Invariants (Locked)
1. **GRAP Scope Rule:** GRAP Stages (I–IV) apply **only** to Delhi-NCR (`Delhi`, `New Delhi`, `Noida`, `Gurugram`, `Ghaziabad`, `Faridabad`). All other cities display standard **CPCB NAQI Health Advisory** bands.
2. **Strict Zero-Equipment Constraint:** When `hasPurifier === false`, **ALL** mentions of HEPA, MERV, commercial air purifiers, or DIY box-fan purifiers are strictly forbidden across prompts, fallbacks, sanitizers, and UI levers.
3. **No WhatsApp / Hinglish Share:** `ActionChecklist` stays focused on daily routine, family directives, and room-by-room hacks.
4. **Caching & SSR Hygiene:** Open-Meteo fetches use `next: { revalidate: 900 }`; `HourlyChart.tsx` uses `useSyncExternalStore` for hydration-safe rendering.
5. **Security & Guardrails:** Zero exposed API keys, CSP + HSTS + `X-Frame-Options: DENY` headers, strict Zod validation (`HTTP 400`), 7.5s per-model Gemini timeout boundary, and React Error Boundary (`app/error.tsx`).
