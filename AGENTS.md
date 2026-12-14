# AGENTS.md — ProfitLens AI

Rules for later coding sessions. Read `docs/ARCHITECTURE.md`, `docs/FINANCIAL_FORMULAS.md`, and `docs/PHASE_1_HANDOFF.md` before changing behavior.

## Product

ProfitLens AI is a business-growth diagnostic. Phase 1 is rule-based and deterministic. Do not present formulas as AI output.

## Stack

- `frontend/`: React, TypeScript 5.9, Vite, React Router, Tailwind, shadcn/ui, Framer Motion, Recharts, Zustand, Zod, React Hook Form, TanStack Query, i18next. TypeScript stays on 5.9 until `typescript-eslint` accepts a newer major.
- `backend/`: FastAPI, Pydantic v2, Python `Decimal`.
- Tests: pytest and HTTPX, Vitest and Testing Library, Playwright.
- Quality: Ruff, mypy, ESLint, Prettier.

Do not add Next.js, a second component library, authentication, payments, or a database in Phase 1.

## Architecture rules

- Monetary calculations live in `backend/app/domain`. Keep that package free of FastAPI, Pydantic, and React.
- Do not reimplement opportunity math in TypeScript. The Phase 2 seam is `frontend/src/domain/preview`. Any preview calculator must match `docs/FINANCIAL_FORMULAS.md` and needs vector tests against Python.
- Serialize money as decimal strings. Do not send binary floats for money.
- Empty inputs are `null`. Never coerce a blank field to zero.
- Do not invent inactive customers, leads, benchmarks, or capacity.
- Do not sum overlapping revenue opportunities. Honor `combination_policy`.
- Do not describe additional revenue as profit. Contribution is a separate field and stays null when cost or margin inputs are missing.
- Returning-customer rate is not retention and is not churn.
- Currency selection formats amounts. It does not convert them.
- User-facing copy comes from `frontend/src/i18n`. Add Russian and English together.
- Default language is Russian. Default theme is dark.
- Persist client state in `localStorage` under version `1`. Incompatible or corrupt payloads are quarantined and reset. Do not crash the app.
- Do not log business names, free text, or financial payloads.
- State-changing API routes reject a present `Sec-Fetch-Site` header that is not `same-origin` or `none`. Do not compare `Origin` with `Host`.
- Do not add navigation to unfinished Phase 2 or Phase 3 routes.
- Do not call Anthropic from the Phase 1 analysis path. `backend/app/services/ai/` is a seam. Credentials stay on the server and out of `VITE_` variables.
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
- Phase 3: action plan, marketing toolkit, sharing, PWA, further production hardening.
