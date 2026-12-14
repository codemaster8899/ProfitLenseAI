# ProfitLens AI — product specification

**Tagline:** «Найдите скрытые точки роста вашего бизнеса за 3 минуты».

ProfitLens AI helps a small or medium-sized business owner see overlooked revenue, a higher average order, better retention, and lower expenses without pretending those figures are guaranteed.

The desired reaction is «Вау! А это действительно полезно!» — earned by real arithmetic, plain assumptions, and a calm interface.

## Who it is for

Owners of restaurants and cafés, salons, shops, clinics, studios, agencies, and similar businesses. They can finish the basic assessment in about three minutes. Deeper inputs sit in optional sections.

## Phase 1 — Foundation

Shipped in this phase:

- Premium landing page in Russian and English, dark and light.
- Five-step assessment plus a review, with conditional subscription and appointment questions.
- Deterministic baseline and eight opportunity families.
- Rule-based discovery with priority labels.
- Analysis screen that follows the real request, not a fake AI sequence.
- Dashboard of baseline metrics, readiness, completeness, and individual opportunities.
- Three fictional demos that call the same engine.
- Local history with delete and clear.
- Privacy copy that matches the real data flow.

Left for later phases when Phase 1 shipped: a narrative, a simulator, action plans, report files, accounts, and PWA install.

## Phase 2 — Intelligence and simulation

Shipped:

- Anthropic Claude through the Python service, with prompts and credentials only on the server.
- Narrative layered on top of the same numbers. The model must not replace `Decimal` formulas.
- Interactive scenario builder. Sliders use the TypeScript preview, which is locked to the Python vectors. `POST /api/v1/scenarios/preview` exposes the same projection.
- Dashboard views under `/dashboard/opportunities` and `/dashboard/simulator`.
- Compatible combinations. Overlapping demand stays out of the total until the user confirms the groups are distinct.

## Phase 3 — Action and distribution

Shipped:

- A 30-day plan at `/dashboard/action-plan`, tied to the selected opportunities and the current scenario.
- Editable customer drafts for reactivation, average order, acquisition, and retention. Nothing is sent to a messenger.
- A report at `/dashboard/report`. The default share omits the business name, revenue, expenses, profit, and customer counts.
- Installable PWA: manifest, original icons, and a service worker that leaves `/api` uncached.
- History can reopen, duplicate, and delete an assessment together with its scenarios, plan, and drafts.

A database is still optional. Add PostgreSQL only when accounts or public report links need it.

## Product rules

- Additional revenue is not additional profit.
- Illustrative assumptions are labeled and are not industry benchmarks.
- Returning-customer percentage is not a retention rate.
- Appointment questions appear for beauty, fitness, medical, and education businesses, and whenever appointment inputs are already present.
- Subscription questions appear for the subscription model, the mixed model, and the subscription industry.
- Projections are scenarios. The review step says so before the user runs the engine.
- Demo businesses are fictional and remain marked as such after editing.

## Experience principles

Dark navy surfaces, indigo emphasis, emerald for positive money, amber for caution, soft red for negative money. Large figures, generous space, short motion, and `prefers-reduced-motion` support. The interface should feel like a focused finance product, not an admin template.
