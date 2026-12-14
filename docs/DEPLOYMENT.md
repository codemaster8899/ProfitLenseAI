# Deployment

The frontend and the API deploy separately. This document describes how to deploy them. It does not record that a Phase 3 deployment was performed.

## Frontend

Build `frontend/` and host the `dist` directory.

```bash
cd frontend
npm install
npm run build
```

`frontend/vercel.json` rewrites application paths to `index.html` and sets `nosniff`, a referrer policy, and a permissions policy. `sw.js` is served with `Cache-Control: no-cache` so an updated worker can replace the previous one.

Set `VITE_APP_URL` at build time if the share card should name a specific origin. Otherwise the card uses the origin of the page that is open.

The service worker registers only when `import.meta.env.PROD` is true. Check the install prompt and the offline shell against `npm run preview` or the hosted build, not against the Vite dev server.

## API

Run uvicorn, or the container in this repository, on a host that can run Python.

```bash
cd backend
pip install -e ".[ai]"
uvicorn app.main:app --host 0.0.0.0 --port 8742
```

Set the variables in `.env.example` on that host. `ANTHROPIC_API_KEY` stays there. Do not put it in the frontend build.

Point the frontend host's `/api` rewrite at this service so the browser stays on one origin. A state-changing request that sends `Sec-Fetch-Site` other than `same-origin` or `none` is rejected.

## With a model key

`AI_PROVIDER=auto` and a key call Claude for the narrative, the action plan, and the marketing drafts, including for a fictional demo. The financial figures still come from the engine.

The rate limit and the response cache live in the process. They reset on restart and do not coordinate across instances. Before the paid routes are public, put a gateway or a shared limiter in front of the API. The process-local cap is not enough on its own.

## Without a key

Leave `ANTHROPIC_API_KEY` empty. The three demos still calculate and show labeled example text. A real assessment still calculates. Its narrative stays on rules, and its plan and drafts explain that generation is unavailable. They do not invent a personal text.

## What this repository does not claim

No production URL for the API is configured in `vercel.json`. A static publish of the frontend can run the demo and the simulator. It cannot serve the FastAPI routes unless that host is given an `/api` rewrite.
