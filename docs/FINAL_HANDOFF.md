# Phase 3 handoff

Phase 3 adds the 30-day plan, customer drafts, a privacy-safe report, history cleanup, and a PWA shell. Phase 1 formulas and the Phase 2 scenario engine are unchanged. `engine_version` stays `phase1.v1`. Scenario totals stay on the separate projection.

## Routes

`/dashboard/action-plan` and `/dashboard/report` sit next to the overview, the opportunity map, and the simulator.

`POST /api/v1/action-plan` and `POST /api/v1/marketing-toolkit` validate the profile, recalculate, and return structured text. The same handlers are mounted at `/api/action-plan` and `/api/marketing-toolkit`.

## Plan

Tasks use an opportunity id from the analysis and a week from 1 to 4. Completion is stored with the plan. The plan is outdated when the scenario signature or the profile timestamp changes. Progress stays until the user confirms a replacement. The signature covers the selected ids, the preset, the overlap confirmation, the ramp, and the overrides. Totals are not stored.

## Drafts

Tones are friendly, professional, premium, and informal. The user can edit, copy, and regenerate. The app does not send the text. A family that does not exist for an opportunity returns no items.

## Report

`publicReport` drops the name, revenue, profit, savings, customer count, and growth percentage unless that checkbox is on. The canvas and the share message read that object. `window.print` is the PDF path. `navigator.share` is used when it exists. Otherwise the message can be copied.

## Store

Persist version is 3. Versions 1 and 2 migrate and gain empty `plans` and `materials`. Deleting a run removes associated scenarios, plans, and drafts when no other run uses the same profile id.

## PWA

`frontend/public/manifest.webmanifest`, `icon-192.png`, `icon-512.png`, and `icon-maskable-512.png`. `sw.js` uses cache `profitlens-shell-v3`, network-first navigations, cache-first `/assets/`, and no caching for `/api`. It is registered only in the production bundle.

## Demo

Without a key, fictional profiles receive `source: demo`. Real profiles receive `source: unavailable` and an empty list. A network failure on a fictional profile uses the labeled local example in `frontend/src/features/plan/local.ts`. A network failure on a real profile does not invent text.

## Checks run for this handoff

- Backend: Ruff clean, mypy clean, pytest 67 passed. The suite does not call Claude.
- Frontend: ESLint and Prettier clean, `tsc -b` clean, Vitest 20 passed, production `vite build` succeeded. The main chunk is about 1.0 MB (about 318 kB gzip).
- Playwright: 22 passed, 2 skipped. The skips are desktop runs of the phone-only navigation and width checks.
- Production preview: the service worker at `sw.js` registered, `/api/v1/health` was not stored in the cache, and after the worker controlled the page an offline reload still showed the saved coffee-shop revenue. The first online load is not controlled yet, so the shell is available offline after that controlled load.
- A live Claude call, a phone install prompt, and a deployed API were not verified.
