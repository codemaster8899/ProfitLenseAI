# ProfitLens AI — implementation plan

Phase 1 and Phase 2 are shipped. Phase 1 behavior is in `docs/PHASE_1_HANDOFF.md`. Phase 2 behavior is in `docs/PHASE_2_HANDOFF.md` and `docs/AI_INTEGRATION.md`.

## Phase 2 milestones

1. Combined scenario engine in Python, reusing the Phase 1 formulas, with overlap, capacity, ramp, and presets.
2. The same projection in TypeScript so the simulator updates without a request.
3. Narrative providers: Anthropic, labeled demo copy, and rules. Structured output is validated. Digits in model text reject that response.
4. `POST /api/analysis` and `POST /api/v1/narrative` return the recalculated analysis even when the model fails.
5. Dashboard sections: overview, opportunities, simulator. No action-plan or report links.
6. Saved scenarios in version 2 of the local store, without stored totals.

## Phase 3 milestones

1. `POST /api/v1/action-plan` and `POST /api/v1/marketing-toolkit` reuse the narrative provider, rate limit, timeout, and structured-output checks. Tasks cite existing opportunity ids. Model text with a large number, a currency sign, or a guarantee is rejected.
2. `/dashboard/action-plan` shows four weeks, completion, filters, and editable drafts. A changed scenario marks the plan outdated. Replacing a plan that has checked tasks asks first.
3. `/dashboard/report` prints, copies a share message, draws a card, and uses the Web Share API when the browser has it. Name, revenue, profit, customer counts, and the growth percentage stay out until the user turns them on.
4. Deleting an assessment also deletes its scenarios, plan, and drafts when no other saved run uses that profile.
5. The local store is persist version 3. Versions 1 and 2 migrate. The service worker caches the app shell and hashed assets, and it does not cache `/api`.
6. Without a key, a fictional profile gets a labeled demo plan. A real profile gets an explanation and no prepared tasks.

Phase 3 is the last planned implementation phase. A database is still not part of the product.

# Phase 1 plan

Phase 1 delivers the diagnostic: landing, assessment, deterministic financial analysis, opportunity discovery, dashboard, demos, and local history. The notes below are the plan that build followed. Where they say a Phase 2 feature is absent, `docs/PHASE_2_HANDOFF.md` supersedes them.

## Stack

The original Next.js sketch is replaced by the monorepo below.

| Layer | Choice |
| --- | --- |
| Frontend | React, TypeScript, Vite |
| Routing | React Router |
| Backend | Python, FastAPI |
| API | REST JSON, TanStack Query |
| UI | Tailwind CSS, shadcn/ui, Framer Motion, Recharts, Lucide |
| Client state | Zustand, persisted in `localStorage` |
| Validation | Zod and React Hook Form on the client, Pydantic on the server |
| Money math | Python `Decimal` only |
| Localization | i18next, Russian default, English complete |
| Tests | pytest, HTTPX, Vitest, Testing Library, Playwright |
| Quality | Ruff, mypy, ESLint, Prettier |
| Containers | Docker Compose |
| Deploy target | Vite frontend (Vercel) and FastAPI (Render) |

Action plans, report export, and PWA behavior were intentionally left for Phase 3. The simulator and the narrative landed in Phase 2.

## Architecture decisions

1. **Python is the only financial authority.** The wizard asks `POST /api/v1/baseline` for live derivation. Full results come from `POST /api/v1/analysis`. TypeScript does not reimplement opportunity formulas. A Phase 2 preview calculator may be added later under `frontend/src/domain/preview` and must be checked against the formulas in `docs/FINANCIAL_FORMULAS.md`.
2. **The API is stateless.** Profiles, drafts, analyses, language, and theme stay in versioned `localStorage`. The server does not write a database and does not log business payloads.
3. **Same-origin writes.** The Vite dev server, the nginx image, and the documented Vercel rewrite proxy `/api` so the browser talks to one origin. State-changing requests that send `Sec-Fetch-Site` with a value other than `same-origin` or `none` are rejected. Requests that omit the header are allowed so server-side tests and proxies keep working.
4. **Rule-based recommendations.** Phase 1 labels every opportunity as a formula plus an illustrative assumption. The Anthropic adapter exists as an uncalled Phase 2 seam and is not constructed by the app.
5. **No combined total.** Overlapping revenue ideas are returned separately with a combination policy. Marketing efficiency is two mutually exclusive scenarios. The dashboard never adds them together.
6. **Missing is not zero.** Empty inputs stay `null`. Zero is a real value. The engine does not invent inactive customers, benchmarks, or appointment counts.
7. **Currency formats only.** RUB, USD, EUR, AMD, and KZT change `Intl` formatting. Amounts are not converted.

## Build order

1. Domain formulas, assumptions, and pytest golden cases.
2. Discovery, readiness score, completeness, and the analysis API.
3. Frontend design system, localization, and persistence.
4. Landing, wizard, analysis sequence, dashboard, demo, history, privacy.
5. Playwright journeys.
6. Lint, types, tests, production build, and the Phase 1 handoff.

## Routes in this phase

`/`, `/assessment`, `/analysis`, `/dashboard`, `/demo`, `/history`, `/privacy`.

Reserved for later, with no navigation links: `/dashboard/opportunities`, `/dashboard/simulator`, `/dashboard/action-plan`, `/dashboard/report`.

## Out of scope

LLM calls, accounts, payments, PostgreSQL, scenario editing, AI action plans, exports, and PWA install.
