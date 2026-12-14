# Architecture

Phase 1 is a monorepo. Python owns money. React owns the screen.

## Request path

The browser never talks to a second origin in local development or in the Docker image. Vite and nginx proxy `/api` to FastAPI. A state-changing request that includes `Sec-Fetch-Site` with a value other than `same-origin` or `none` is rejected. A request that omits the header is accepted, so tests and non-browser clients still work. The app does not compare `Origin` with `Host`.

`POST /api/v1/baseline` derives a missing member of the revenue, transactions, and average-order trio and reports a discrepancy when all three disagree.

`POST /api/v1/analysis` validates the profile, builds the baseline, discovers opportunities, scores practice readiness, and returns the analysis. The handler does not store the body and does not log it.

`GET /api/v1/health` reports `phase1.v1` and `narrative_source: rules`. `GET /api/health` adds `scenario_engine` and `ai_configured` and does not return the key.

`POST /api/v1/analysis` is unchanged: it recalculates and stays on rules. `POST /api/v1/narrative` and `POST /api/analysis` return that same financial payload plus a labeled narrative. `POST /api/v1/scenarios/preview` projects a combined scenario. The browser simulator does not call it on every slider move. It uses `frontend/src/domain/preview/scenario.ts`, which is checked against the Python vectors.

Action-plan and marketing modules stay unmounted.

## Domain

`backend/app/domain` is dataclasses and `Decimal`. FastAPI and Pydantic stay in `app/api` and `app/schemas`. Money crosses the wire as decimal strings. Floats are rejected.

The presenter turns domain objects into the JSON the dashboard renders. Opportunity titles are translation keys such as `opportunities.aov_increase.title`. The client does not recompute them.

The analysis route still calls `RuleBasedNarrative` and does not change numbers. Personalized text comes from `app/services/ai`: Anthropic when a key is set, a labeled demo script for fictional profiles without a key, and rules otherwise. A failed model call returns `source: unavailable` and keeps the financial payload. The Anthropic package is the optional `ai` extra. The import happens only when a request actually calls the provider.

## Client

Routes live in `frontend/src/App.tsx`: `/`, `/assessment`, `/analysis`, `/dashboard`, `/dashboard/opportunities`, `/dashboard/simulator`, `/demo`, `/history`, `/privacy`. Action-plan and report routes are not linked.

Zustand persists `profitlens.v1` at version 2: preferences, the draft, completed runs, the profile waiting for analysis, saved scenarios, and the working scenario. Version 1 payloads migrate by adding an empty scenario list. A corrupt payload, or a version other than 1 or 2, is copied to `profitlens.v1.quarantine` and the app starts clean. Clearing all data also resets language to Russian and theme to dark. Scenario totals are not stored. They are recalculated. A saved scenario whose profile timestamp no longer matches is marked outdated.

The assessment form uses React Hook Form and Zod for shape checks. On the finance step, Next calls the baseline endpoint. If exactly two of the three primary figures are present, the screen shows the derived one and leaves the blank field blank, so the saved profile still records it as unknown and the engine can mark it derived. A discrepancy blocks Next until the owner confirms it.

The analysis screen uses TanStack Query for `POST /api/v1/analysis`, then a separate `POST /api/v1/narrative`. An in-flight map stops React Strict Mode from sending the same profile twice. The narrative request can fail without removing the financial result, and it can be retried on its own. There is no artificial delay and no fabricated progress percentage.

The dashboard reads the returned analysis and a local scenario projection. Phase 1 opportunity rows stay separate. The scenario section states when demand levers were not combined. Marketing efficiency stays two rows on the original chart.

Demo profiles are `frontend/src/features/demo/demo_profiles.json`. The same file is the pytest fixture. Running a demo sends that profile through the API.

`frontend/src/domain/preview/scenario.ts` is the instant scenario calculator. Python remains the API authority.

## TypeScript

The app uses TypeScript 5.9. The Vite scaffold offered a newer TypeScript, and `typescript-eslint` does not accept it yet. Staying on 5.9 keeps `tsc` and ESLint on the same language version.

## What is intentionally absent

No accounts, database, or payments. The report is generated in the browser from the saved assessment. The service worker in `frontend/public/sw.js` caches the shell and `/assets/` and does not cache `/api`. The in-memory model rate limit is per process and is not a durable public limit. Put a gateway or shared limiter in front of a multi-instance deployment before exposing paid model routes.
