# Phase 1 handoff

Phase 1 is implemented. The product a person can use is the landing page, the assessment, the rule-based analysis, the dashboard, three fictional demos, and local history. Formulas are in `docs/FINANCIAL_FORMULAS.md`. This note records what was actually built.

## Implemented

- Russian-default and English copy, with a language switcher. Dark is the default theme. Light works. Reduced motion is respected.
- Landing page with the specified headline, two calls to action, a labeled fictional preview, three steps, benefits, an example, levers, and a closing call to action. No testimonials, logos, usage counts, or guarantees.
- Five-step assessment plus review. Progress, back and next, inline validation, autosave, resume, optional and advanced fields, and conditional appointment and subscription questions.
- Appointment questions for beauty salons, fitness studios, clinics, and education. The coffee demo is a café (`restaurant_cafe`) and does not see them.
- Subscription questions for the subscription model, the mixed model, and the subscription industry.
- Baseline derivation and discrepancy confirmation through `POST /api/v1/baseline` and `POST /api/v1/analysis`.
- Eight opportunity families, plus a qualitative referral card. Discovery, effort, priority labels, completeness, and a practice-readiness score. The score is not a financial-health score.
- Dashboard of the engine’s figures, opportunity cards, a details drawer, and a bar chart of individual estimates. No combined total.
- Beauty salon, coffee shop, and e-commerce demos. They are marked fictional, they can be edited in the wizard, and the dashboard is the API response.
- History: open, delete one, erase all local data.
- Privacy page that matches the real data flow: `localStorage`, a stateless API, no model call, optional free text, and deletion.

## Routes

`/`, `/assessment`, `/analysis`, `/dashboard`, `/demo`, `/history`, `/privacy`.

Not built, and not linked: `/dashboard/opportunities`, `/dashboard/simulator`, `/dashboard/action-plan`, `/dashboard/report`.

## Models and calculation interfaces

Pydantic models at the edge: `ProfileIn`, `AnalysisRequest`, `BaselineRequest`, and the string-money `AnalysisOut`. The Phase 2 `GrowthScenarioIn` schema is defined and not routed.

Domain entry points:

- `compute_baseline`
- `calculate_aov_increase`, `calculate_reactivation`, `calculate_conversion`, `calculate_appointments`, `calculate_expense_reduction`, `calculate_automation`, `calculate_marketing_savings`, `calculate_marketing_volume`, `calculate_subscription_retention`, `calculate_transactional_retention`
- `discover` then `prioritize`
- `analyze`

Assumptions are `phase1.v1` in `backend/app/domain/financial/assumptions.py`. Additional revenue is not profit. Contribution stays null when margin or a required campaign cost is missing. Marketing “cheaper acquisition” and “more volume” are mutually exclusive. Expense savings use fixed operating expenses only.

## Reusable interface pieces

- `Logo`, `Shell`, `ChoiceGrid`, `TextField`
- shadcn `Button`, `Card`, `Input`, `Sheet`, `Badge`, `Progress`, `Tooltip`
- `formatMoney` and the percent/ratio helpers in `frontend/src/lib/numbers.ts`
- `chartRows`, which never adds a total row

## Decisions that differ from a first reading of the spec

- The stack is Vite and FastAPI, not Next.js. Python `Decimal` is the only money authority.
- TypeScript is 5.9 so ESLint can parse it.
- Demo JSON lives in the frontend package so a frontend-only build can import it. Backend tests read that same file.
- TanStack Query runs the analysis request. The finance step calls baseline with `fetch` when the owner presses Next.
- The header keeps the long Russian call to action for wide screens and uses the menu through the large breakpoint, so a 768px row does not overflow.
- Clearing all data resets language and theme as well as assessments.
- The coffee profile uses industry `restaurant_cafe`.

## Known limitations

- Recommendations are rules. The Anthropic adapter raises and is not wired up.
- Overlapping revenue is not combined. Phase 2 has to define a non-overlapping scenario before any total is shown.
- A static host does not run FastAPI. Local Vite and the nginx image proxy `/api`. A Vercel deploy needs a rewrite to the real API host.
- The wizard does not collect average-order coverage. The engine uses full coverage unless a later phase adds the field.
- Free text is stored and sent, and the formulas ignore it.
- `StarletteDeprecationWarning` appears under pytest because the current TestClient path still uses `httpx`. The tests pass.
- Playwright’s desktop project skips the mobile-menu test. The mobile project runs it.

## Test results

- Backend: Ruff clean, mypy clean on 46 files, pytest 42 passed.
- Frontend: ESLint and Prettier clean, `tsc -b` clean, Vitest 8 passed, production build succeeded.
- Playwright: 13 passed, 1 skipped. Covered landing through a finished assessment, validation and conditional fields, a demo, reload and deletion, language, theme, the mobile menu, and overflow at 360, 390, 768, 1024, and 1440.

## Phase 2

1. Keep Python as the authority. If the simulator needs instant feedback, add a TypeScript preview under `frontend/src/domain/preview` and lock it to `docs/FINANCIAL_FORMULAS.md` with cases that match pytest.
2. Implement compatible combinations in `backend/app/domain`. Do not sum the current revenue rows. Marketing stays one scenario at a time.
3. Mount scenario routes only when the combination rules exist. The schema is already in `app/schemas/scenario.py`.
4. Add Claude on the server through `app/services/ai`, with prompts that cannot change numbers. Do not put the API key in a `VITE_` variable.
5. Leave the practice-readiness score labeled as practices. Do not turn it into a credit score or a profit forecast.
