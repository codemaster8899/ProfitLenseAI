# AGENTS.md — ProfitLens AI

Rules for later coding sessions. Read `docs/ARCHITECTURE.md`, `docs/FINANCIAL_FORMULAS.md`, and `docs/PHASE_1_HANDOFF.md` before changing behavior.

## Product

ProfitLens AI is a business-growth diagnostic. Financial figures come from the deterministic engine. Narrative text is labeled `ai`, `demo`, `rules`, or `unavailable`. Do not present rules or demo copy as a model answer, and do not let the model replace a calculated figure.

## Stack

- `frontend/`: React, TypeScript 5.9, Vite, React Router, Tailwind, shadcn/ui, Framer Motion, Recharts, Zustand, Zod, React Hook Form, TanStack Query, i18next. TypeScript stays on 5.9 until `typescript-eslint` accepts a newer major.
- `backend/`: FastAPI, Pydantic v2, Python `Decimal`.
- Tests: pytest and HTTPX, Vitest and Testing Library, Playwright.
- Quality: Ruff, mypy, ESLint, Prettier.

Do not add Next.js, a second component library, authentication, payments, or a database in Phase 1.

## Architecture rules

- Monetary calculations live in `backend/app/domain`. Keep that package free of FastAPI, Pydantic, and React.
- Do not reimplement the Phase 1 opportunity rows in TypeScript. The scenario preview in `frontend/src/domain/preview/scenario.ts` must match `docs/FINANCIAL_FORMULAS.md` and the Python vectors.
- Serialize money as decimal strings. Do not send binary floats for money.
- Empty inputs are `null`. Never coerce a blank field to zero.
- Do not invent inactive customers, leads, benchmarks, or capacity.
- Do not sum the Phase 1 opportunity rows. `combination_policy.do_not_sum_revenue` stays true. Combined scenarios go through `project_scenario` and must keep overlapping demand groups separate until the user confirms they are distinct.
- Do not describe additional revenue as profit. Contribution is a separate field and stays null when cost or margin inputs are missing.
- Returning-customer rate is not retention and is not churn.
- Currency selection formats amounts. It does not convert them.
- User-facing copy comes from `frontend/src/i18n`. Add Russian and English together.
- Default language is Russian. Default theme is dark.
- Persist client state in `localStorage` under `profitlens.v1` at persist version `3`. Versions 1 and 2 migrate. Any other version, and corrupt JSON, is quarantined. Do not crash the app. Do not store scenario totals as the source of truth. Deleting an assessment removes its scenarios, plan, and marketing drafts when no remaining run uses that profile.
- Do not log business names, free text, or financial payloads.
- State-changing API routes reject a present `Sec-Fetch-Site` header that is not `same-origin` or `none`. Do not compare `Origin` with `Host`.
- Dashboard navigation is overview, opportunities, simulator, action plan, and report.
- `POST /api/v1/analysis` stays rule-based. Anthropic is called only from the narrative path, and only on the server. Credentials stay out of `VITE_` variables.
- Illustrative assumptions live in `backend/app/domain/financial/assumptions.py` and must stay in sync with the formula doc.
- Demo profiles are `frontend/src/features/demo/demo_profiles.json`. Backend tests load that file. Do not keep a second copy.
- Appointment industries: `beauty_salon`, `fitness_studio`, `medical_clinic`, `education`.
- Subscription questions: model `subscription` or `mixed`, or industry `subscription_business`.

## Engineering

- Prefer small feature modules over large components.
- Keep domain functions pure and typed.
- Use existing Tailwind and shadcn patterns before adding dependencies.
- Respect `prefers-reduced-motion`.
- Cover formula changes with pytest, including zero, missing data, invalid ranges, and rounding.
- Run backend tests, frontend unit tests, type checks, lint, and the production build before handing work off.
- Write docs for the behavior you actually shipped.

## Local run

```bash
cd backend && python3 -m venv .venv && .venv/bin/pip install -e ".[dev]"
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8742
```

```bash
cd frontend && npm install && npm run dev
```

The Vite server proxies `/api` to port `8742`.

## Phase map

- Phase 1: assessment, engine, discovery, dashboard, demos, history.
- Phase 2: Claude narratives, scenario API, simulator, advanced dashboard.
- Phase 3: action plan, marketing toolkit, privacy-safe report, PWA. See `docs/FINAL_HANDOFF.md`.
