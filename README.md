# ProfitLens AI

ProfitLens AI is a business-growth diagnostic for small and medium-sized companies. An owner answers a short assessment. A deterministic financial engine turns those numbers into a baseline and separate growth estimates.

The Russian tagline is «Найдите скрытые точки роста вашего бизнеса за 3 минуты».

Phase 1 is the deterministic assessment. Phase 2 adds a labeled narrative, the opportunity map, and the «А что, если...?» simulator. The model never replaces a calculated figure. Phase 1 opportunity rows are still not added into one total. A scenario total is a separate calculation with explicit overlap rules.

## Run it locally

Start the API:

```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -e ".[dev,ai]"
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8742
```

Start the app:

```bash
cd frontend
npm install
npm run dev
```

Open the Vite address printed in the terminal. The dev server proxies `/api` to port 8742, so the browser talks to one origin.

Copy `.env.example` to configure `CORS_ORIGINS`. To call Claude, set `ANTHROPIC_API_KEY` and `ANTHROPIC_MODEL` on the API process. Leave the key empty to use the app: fictional demos get pre-written recommendations, and a real assessment stays on rules. Neither is labeled as a model answer. The simulator does not call the model.

## What you can do

- Read the landing page and switch language (Russian or English) and theme (dark or light).
- Complete the assessment. Blank means unknown. Zero means zero.
- Open one of the three fictional demos. The dashboard is calculated, not hardcoded.
- Open «Точки роста» and «Симулятор». Move a slider and the figures update without another model request. Save a scenario, duplicate it, and compare up to three.
- Reopen a saved assessment from history, or erase one assessment or all local data.

Currency changes number formatting only. Amounts are not converted.

## Checks

```bash
cd backend && .venv/bin/ruff check app tests && .venv/bin/mypy && .venv/bin/pytest
cd frontend && npm run lint && npm test && npx tsc -b && npm run build
cd frontend && npx playwright test
```

## Layout

- `frontend/` — React, TypeScript, Vite, the assessment, and the dashboard.
- `backend/` — FastAPI and the Decimal financial engine.
- `docs/` — product, formulas, architecture, and the Phase 1 handoff.

Docker Compose builds both. The frontend image proxies `/api` to the backend service.

## Deploy

The frontend is a static Vite app. `frontend/vercel.json` rewrites every path to `index.html`. Point `/api` at the deployed FastAPI service with your own rewrite. Do not ship a placeholder host. The API belongs on a host that can run Python, such as Render. It stays stateless: there is no database.
