# Phase 2 handoff

Phase 2 adds a labeled narrative and an interactive scenario on top of the Phase 1 engine. Phase 1 routes, formulas, `engine_version` `phase1.v1`, and `combination_policy.note` `separate_until_phase_2` are unchanged.

## What a person can do

From a finished assessment, the dashboard has three sections: Обзор, Точки роста, and Симулятор. The overview shows the current month, the selected compatible scenario, and a badge for the narrative source. Opportunity cards open a detail drawer and can be added to or removed from the scenario. The map plots quantified cards by effort and effect. Cards without an amount are listed underneath and are not given a fictional value.

The simulator title is «А что, если...?». Sliders and numeric fields stay in sync and recalculate in the browser. Presets are conservative (half the Phase 1 ratios), balanced (the Phase 1 ratios), and ambitious (one and a half, capped). A ramp of 1, 3, 6, or 12 months changes the twelve-month path and does not change the annualized run-rate. Scenarios can be named, saved, duplicated, deleted, reset, and compared, up to three at a time. They live in `localStorage` version 2 and store inputs, not totals. If the profile timestamp changes, the scenario is marked outdated and the figures are recomputed from the current profile.

## Narrative

See `docs/AI_INTEGRATION.md`. `POST /api/v1/analysis` remains rules-only. `POST /api/analysis` and `POST /api/v1/narrative` add the narrative. A model failure does not drop the baseline.

## Combination

Documented in `docs/FINANCIAL_FORMULAS.md`. The beauty example locked by tests: a 10% ticket lift plus reactivation, with distinct groups confirmed, is `100000` from current transactions plus `107250` from 39 purchases at `2750`, total additional `207250`. Without that confirmation the demand lines stay out of the total and the additional revenue is the ticket lift alone.

## Tests run for this phase

- Backend: `pytest` — 62 passed. Ruff and mypy passed. One existing Starlette deprecation warning remains.
- Frontend: Vitest — 15 passed. ESLint and Prettier passed. `tsc -b` passed. `vite build` passed, with the existing warning that the main chunk is over 500 kB.
- Playwright: `e2e/phase2.spec.ts` — 6 passed (desktop and mobile): demo narrative label, opportunity toggle, simulator change, scenario persistence after reload, narrative failure without losing revenue, and a 390px simulator with no horizontal overflow.

The suite does not call Anthropic. The optional `anthropic` package is imported only when a narrative request uses that provider.

## Limits

- The published static host serves the frontend. The narrative and the authoritative preview need the API behind `/api`. The simulator and saved scenarios work from the assessment already stored in the browser.
- The rate limit and the narrative cache are in memory. They are not durable across instances or restarts.
- Readiness dimensions are practice and visibility counts. They are not a financial-health rating. The original 0–100 practice score is unchanged.
- Phase 3 is still open: the action plan, marketing toolkit, shareable report, and PWA. Do not add those routes to the navigation until they work.

## Phase 3

Keep the scenario engine and the narrative source labels. An action plan should reference opportunity ids and the saved scenario assumptions. It should not invent a new total. A report export should render the deterministic figures and quote narrative text as text, not as HTML.
