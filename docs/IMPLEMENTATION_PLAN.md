# ProfitLens AI — Phase 1 implementation plan

Phase 1 is shipped. The behavior that landed is recorded in `docs/PHASE_1_HANDOFF.md` and `docs/ARCHITECTURE.md`. This file is the plan those docs followed.

Phase 1 delivers a usable diagnostic product: landing, assessment, deterministic financial analysis, opportunity discovery, dashboard, demos, and local history. Phase 2 and Phase 3 stay as typed seams only.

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

AI, the scenario simulator, action plans, report export, and PWA behavior are intentionally not implemented.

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
