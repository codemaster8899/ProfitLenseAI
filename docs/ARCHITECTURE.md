# Architecture

Phase 1 is a monorepo. Python owns money. React owns the screen.

## Request path

The browser never talks to a second origin in local development or in the Docker image. Vite and nginx proxy `/api` to FastAPI. A state-changing request that includes `Sec-Fetch-Site` with a value other than `same-origin` or `none` is rejected. A request that omits the header is accepted, so tests and non-browser clients still work. The app does not compare `Origin` with `Host`.

`POST /api/v1/baseline` derives a missing member of the revenue, transactions, and average-order trio and reports a discrepancy when all three disagree.

`POST /api/v1/analysis` validates the profile, builds the baseline, discovers opportunities, scores practice readiness, and returns the analysis. The handler does not store the body and does not log it.

`GET /api/v1/health` reports `phase1.v1` and `narrative_source: rules`.

Scenario, action-plan, and marketing modules exist as unmounted files for Phase 2.

## Domain

`backend/app/domain` is dataclasses and `Decimal`. FastAPI and Pydantic stay in `app/api` and `app/schemas`. Money crosses the wire as decimal strings. Floats are rejected.

The presenter turns domain objects into the JSON the dashboard renders. Opportunity titles are translation keys such as `opportunities.aov_increase.title`. The client does not recompute them.

`RuleBasedNarrative` is called and does not change numbers. `AnthropicNarrative` raises if something constructs it. The Anthropic package is an optional extra and is not installed for Phase 1.

## Client

Routes live in `frontend/src/App.tsx`: `/`, `/assessment`, `/analysis`, `/dashboard`, `/demo`, `/history`, `/privacy`. There are no links to the Phase 2 dashboard sections.

Zustand persists `profitlens.v1` at version 1: preferences, the draft, completed runs, and the profile waiting for analysis. A corrupt or wrong-version payload is copied to `profitlens.v1.quarantine` and the app starts clean. Clearing all data also resets language to Russian and theme to dark.

The assessment form uses React Hook Form and Zod for shape checks. On the finance step, Next calls the baseline endpoint. If exactly two of the three primary figures are present, the screen shows the derived one and leaves the blank field blank, so the saved profile still records it as unknown and the engine can mark it derived. A discrepancy blocks Next until the owner confirms it.

The analysis screen uses TanStack Query for the one-shot `POST /api/v1/analysis`. An in-flight map stops React Strict Mode from sending the same profile twice. The stages on that screen are the request itself. There is no artificial delay and no claim of model processing.

The dashboard reads the returned analysis. Quantified opportunities are separate chart rows. Marketing efficiency stays two rows when both scenarios exist. There is no combined total.

Demo profiles are `frontend/src/features/demo/demo_profiles.json`. The same file is the pytest fixture. Running a demo sends that profile through the API.

`frontend/src/domain/preview/phase2.ts` only records that a preview calculator is a Phase 2 seam. It does not calculate.

## TypeScript

The app uses TypeScript 5.9. The Vite scaffold offered a newer TypeScript, and `typescript-eslint` does not accept it yet. Staying on 5.9 keeps `tsc` and ESLint on the same language version.

## What is intentionally absent

No accounts, database, payments, report export, PWA, or scenario editor. `vite-plugin-pwa` is the Phase 3 choice and is not installed.
