# VayuKavach — Urban Air Quality Assistant

> Deterministic-first, GenAI-second personal winter-smog shield for Indian families: official CPCB NAQI telemetry, 4-microenvironment inhaled-dose physics, and zero-equipment household protection.

**Live Deployment:** [https://vayukavach-air-assistant.vercel.app](https://vayukavach-air-assistant.vercel.app)

---

## 1. Problem & Indian Domain Authenticity

Generic air quality apps fail Indian households during winter smog episodes because they show US EPA AQI numbers, suggest buying expensive HEPA purifiers, or recommend "morning walks at 6 AM" during severe ground-level thermal inversions. **VayuKavach** addresses Indian household realities directly:

- **Official Indian CPCB National AQI (NAQI):** Computes exact linear sub-indices across `PM2.5`, `PM10`, `NO2`, `SO2`, `CO` (`µg/m³ → mg/m³`), and `O3`, selecting the dominant pollutant per Central Pollution Control Board rules (`Good` 0–50 through `Severe` 401–500).
- **Delhi-NCR Scoped GRAP Stages (I–IV):** Displays CAQM Graded Response Action Plan stages strictly for Delhi-NCR cities (`Delhi`, `New Delhi`, `Noida`, `Gurugram`, `Ghaziabad`, `Faridabad`). All other Indian cities (`Hyderabad`, `Bengaluru`, `Mumbai`, etc.) display standard CPCB NAQI Health Advisory bands.
- **Meteorological Thermal Inversion & Cleanest 2-Hour Window:** Fetches Open-Meteo Air Quality + Weather (`wind_speed_10m`, `relative_humidity_2m`, `temperature_2m`) in parallel (`next: { revalidate: 900 }`) to detect calm morning inversion traps (`06:00–09:00`) and locate the cleanest 2-hour daytime dispersion window (`06:00–21:00`).
- **Strict Zero-Equipment Constraint (`hasPurifier === false`):** Never recommends buying commercial air purifiers, HEPA/MERV filters, or DIY box-fan builds when a home has no purifier. Enforces zero-cost Indian household protocols: wet-mopping (`pocha`) over dry sweeping (`jhadu`), damp cotton cloth door-gap draft sealing, exhaust-timed *tadka* cooking, fitted N95 masks in traffic, and replacing *agarbatti*/mosquito coils.

---

## 2. System Architecture & Prompt Engineering Strategy

```text
PresetBar (4 Presets · Near Me GPS · 0ms Commute/Equipment Toggles · Custom Household Form)
   │  GET  /api/locate     (Nominatim reverse geocode -> city normalization)
   │  POST /api/telemetry  (Fast deterministic telemetry + instant preview <350ms)
   │  POST /api/plan       (Zod PlanRequestSchema -> HTTP 400 on invalid payload)
   │  POST /api/followup   (Grounded Q&A using live city CPCB telemetry)
   ▼
src/app/api/* (Next.js App Router + src/lib/apiValidation.ts)
   ├──► Layer 3A: src/lib/telemetry.ts + telemetryAnalysis.ts + cpcb.ts
   │       Open-Meteo Geocoding + Parallel AQ & Weather (revalidate: 900, 5s timeout)
   │       -> CPCB NAQI + Delhi-NCR GRAP + Inversion Index + 2h Safe Window
   │       -> Calibrated Indian City Fallback (calibratedCities.ts) if API unavailable
   ├──► Layer 3B: src/lib/impactModel.ts + zoneExposure.ts + impactConstants.ts
   │       4-Microenvironment Inhaled Dose (µg/day) + Berkeley Earth Cig Eq + Weekly CO2e
   └──► Layer 4: src/lib/gemini.ts + geminiSchemas.ts + sanitizer.ts
           Structured OpenAPI responseSchema + 7.5s Timeout + Post-Generation Sanitizer
           -> Instant /api/telemetry preview + background live Gemini advisory enrichment
   │
   ▼
Modular UI (useAirQualityDashboard · AtmosphericHero3D · dome/* · PresetBar · CustomHouseholdForm · TelemetryStrip · DoseCompareSlider · HourlyChart · WhatIfSimulator · ActionChecklist · FollowUpCard · AuditDrawer)
```

### GenAI Guardrails
1. **Grounded Context Injection:** Gemini receives only pre-computed deterministic metrics (`CPCB NAQI`, dominant pollutant, inversion ratio, 2h safe window, and household dose) and is instructed never to invent numbers or give medical diagnoses.
2. **Typed `responseSchema`:** Uses `@google/genai` `Type` schemas (`GeminiPlanSchema`, `FollowUpResponseSchema`) for deterministic JSON structure with zero fragile regex parsing.
3. **Post-Generation Sanitizer:** `sanitizePlanOutput()` and `sanitizeFollowUpOutput()` inspect every returned string field and deterministically scrub any accidental purifier/HEPA/MERV mentions when `hasPurifier === false` or off-scope GRAP mentions outside Delhi-NCR (`audit.sanitizerTriggered`).
4. **Contextual Follow-Up (`POST /api/followup`):** Recomputes live telemetry and impact server-side so follow-up answers stay strictly grounded in the current city readings and household profile.

---

## 3. Mathematical & Scientific Formulas

- **CPCB Linear Sub-Index Interpolation:**
  $$I = I_{\text{low}} + \frac{C - C_{\text{low}}}{C_{\text{high}} - C_{\text{low}}} \cdot (I_{\text{high}} - I_{\text{low}})$$
  Overall $\text{NAQI} = \max(I_{\text{PM2.5}}, I_{\text{PM10}}, I_{\text{NO2}}, I_{\text{SO2}}, I_{\text{CO}}, I_{\text{O3}})$.

- **4-Microenvironment Inhaled Dose ($\mu\text{g/day}$):**
  $$\text{Dose} = \sum_{m \in \{\text{Indoor}, \text{Kitchen}, \text{Commute}, \text{Outdoor}\}} C_m \times \dot{V}_m \times t_m$$
  Models indoor infiltration (`I/O = 0.82` unsealed vs `0.56` wet-seal without purifier vs `0.24` HEPA), *agarbatti*/coil indoor burden (`+32 µg/m³`), *tadka* cooking spikes (`+95 µg/m³` unvented LPG), roadside two-wheeler/auto multiplier (`1.75×` vs `0.38×` Metro), and outdoor brisk-walk ventilation (`1.65 m³/h` shifted from `06–09 AM` to the 2-hour safe window).

- **Berkeley Earth Cigarette Equivalence:**
  $$1\text{ cigarette/day} \approx 22\ \mu\text{g/m}^3\text{ ambient PM}_{2.5}\ (22 \times 18\ \text{m}^3/\text{day} = 396\ \mu\text{g/day inhaled})$$

- **Weekly $\text{CO}_2\text{e}$ Savings ($\text{kg CO}_2\text{e/week}$):**
  Accounts for shifting private 2-wheeler (`6.8 kg/wk`) or car commutes (`13.5 kg/wk`) to Metro/shared transit, eliminating indoor combustion (`0.9 kg/wk`), and lid-on cooking efficiency (`0.8 kg/wk`).

---

## 4. Local Setup, Environment & Verification

```bash
# 1. Install dependencies
npm install

# 2. Configure server-side Gemini API key (optional; deterministic fallback works offline)
cp .env.example .env.local
# Edit .env.local -> GEMINI_API_KEY="your-google-ai-studio-key"

# 3. Start development server
npm run dev
```

### Hardening & Security Controls
- **Bounded API Routes (`executeHouseholdPostRoute`):** All household POST endpoints (`/api/plan`, `/api/telemetry`, `/api/followup`) plus `/api/locate` share bounded per-IP fixed-window rate limiting (`HTTP 429` + `Retry-After`) and a `16 KB` request payload cap (`HTTP 413`) with strict Zod schema validation.
- **Prompt Isolation & Output Sanitization:** Strips ASCII control characters from follow-up queries, wraps untrusted user prompts inside explicit `<household_question>` delimiters, and scrubs forbidden purifier/HEPA or off-scope GRAP terms post-generation.
- **Security Headers & WCAG AA Contrast:** Enforces `Content-Security-Policy`, `Strict-Transport-Security`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy`, `X-Permitted-Cross-Domain-Policies`, and `poweredByHeader: false` in `next.config.ts`, paired with WCAG 2.1 AA (`>= 4.5:1`) CPCB text ink tokens.

### Verification Suite
```bash
npm test             # Vitest unit, canvas, API, and jsdom interaction/axe-core tests
npm run test:coverage # V8 code coverage across lib, API routes, components, and 3D dome
npm run typecheck    # Strict TypeScript check (tsc --noEmit)
npm run lint         # ESLint + Next.js 16 + SonarJS complexity & code-quality rules
npm run build        # Production Next.js build verification
npm run verify       # Full local verification gate (typecheck + lint + test:coverage + build)
```
