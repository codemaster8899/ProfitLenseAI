# Testing

## Backend

```bash
cd backend
.venv/bin/ruff check app tests
.venv/bin/mypy
.venv/bin/pytest
```

pytest covers the Phase 1 formulas, the Phase 2 scenario engine, the narrative guards, and the Phase 3 plan and marketing validators. The model client is replaced in tests. The suite does not call Anthropic.

## Frontend unit tests

```bash
cd frontend
npm test
npx tsc -b
npm run lint
npm run build
```

Vitest covers persistence, including version migration and assessment cleanup, the privacy-safe report, and the service-worker cache decision used by `frontend/public/sw.js`.

## Browser

```bash
cd frontend
npx playwright test
```

Playwright starts, or reuses, the API on port 8742 and Vite on port 4731. It runs the assessment, the three demos, the simulator, language and theme, history deletion with confirmation, and a Phase 3 path: a labeled plan after a failed model route, a checked task after reload, a private report, and a phone-width check.

## What the suite does not prove

- A real Claude response. Set a key and call `POST /api/v1/action-plan` yourself if you need that.
- Installation of the PWA on a physical phone. The worker is registered only in the production build.
- A deployed API behind a public URL.
