# ProfitLens AI

ProfitLens AI is a Russian-first diagnostic for a small business. An owner answers a short assessment. A deterministic engine turns those numbers into a baseline and separate growth estimates. A model can explain the result, draft a 30-day plan, and draft customer messages. It does not calculate the money.

The Russian tagline is «Найдите скрытые точки роста вашего бизнеса за 3 минуты».

## Features

- Assessment, three fictional demos, and a dashboard of calculated figures.
- Growth opportunities, an opportunity map, and an instant «А что, если...?» simulator.
- Saved scenarios, comparison of up to three, and a 30-day action plan tied to the selected scenario.
- Editable customer drafts. Nothing is sent to Telegram, WhatsApp, or email.
- A report you can print, save as a browser PDF, copy, or share. The business name, revenue, profit, and customer counts stay out until you turn them on.
- Installable PWA. Saved assessments, scenarios, and plan progress stay in the browser when the network is down. New model text needs the network.
- Russian and English. Dark and light.

## Architecture

The browser keeps the assessment in `localStorage`. FastAPI recalculates with Python `Decimal` and, when a key is set, asks Claude for text. The simulator uses a TypeScript preview that follows the same formulas so a slider does not wait on the network. Phase 1 opportunity rows are not added into one total. A scenario total is a separate calculation.

## Stack

React, TypeScript, Vite, React Router, Tailwind, shadcn/ui, Zustand, i18next, FastAPI, Pydantic, pytest, Vitest, Playwright.

## Local setup

```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -e ".[dev,ai]"
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8742
```

```bash
cd frontend
npm install
npm run dev
```

The Vite server proxies `/api` to port 8742. Open the address it prints.

## Environment

Copy `.env.example`.

| Variable | Role |
| --- | --- |
| `ANTHROPIC_API_KEY` | Server only. Empty means the model is not called. |
| `ANTHROPIC_MODEL` | Default `claude-sonnet-4-5`. |
| `AI_PROVIDER` | `auto`, `anthropic`, `demo`, or `rules`. |
| `NEXT_PUBLIC_APP_URL` | Server-side app URL. Not a secret. |
| `VITE_APP_URL` | Optional URL on the share card. The browser origin is used when it is empty. |
| `AI_TIMEOUT_SECONDS` | Default 20. |
| `AI_RETRIES` | Default 2. |
| `RATE_LIMIT_PER_MINUTE` | Process-local. Default 20. |
| `MAX_REQUEST_BYTES` | Default 80000. |
| `CORS_ORIGINS` | Extra browser origins if you do not use the proxy. |

Do not put the key in a `VITE_` variable.

## Demo without a key

Open «Демо» and choose the salon, the coffee shop, or the store. Figures come from the engine. Recommendations, the plan, and the drafts are labeled as examples. A real assessment without a key keeps the figures and does not show prepared plan text as if a model wrote it.

## Checks

```bash
cd backend && .venv/bin/ruff check app tests && .venv/bin/mypy && .venv/bin/pytest
cd frontend && npm run lint && npm test && npx tsc -b && npm run build
cd frontend && npx playwright test
```

## Production build

```bash
cd frontend && npm run build && npm run preview
```

`vite preview` serves the production bundle. The service worker registers only in that build, not in `npm run dev`.

## Deploy

See `docs/DEPLOYMENT.md`. The frontend is a static Vite app. The API is a separate Python service. This repository does not record a completed deployment of the Phase 3 API.

## Privacy

Assessments stay on the device. A model request, when a key is configured, sends industry, practices, which financial fields are known, opportunity ids, and the optional description. It does not send customer names. The default share card omits the business name and the actual figures. History can delete one assessment or all local data. Details are on `/privacy`.

## Known limitations

- The in-memory rate limit does not coordinate across API instances. Put a gateway in front before exposing paid model routes.
- A static host without the API can run the demos, the simulator, and labeled local plans. It cannot call Claude.
- The share link opens the application. It does not open another person's saved assessment.
- Live Claude calls, a production PWA install on a phone, and a public deployment were not part of the automated suite.

## Later

Accounts, a database, and public links to one saved report are not in this version.
