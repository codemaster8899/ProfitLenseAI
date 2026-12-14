# Financial formulas

Phase 3 does not change these formulas. The action plan and the report read the same outputs. They do not add a new total.

Python `Decimal` is the only implementation of these formulas. Rounding mode is `ROUND_HALF_UP`. Money is quantized to `0.01` at each published money output. Rates stay at full precision until they enter a money formula. The engine rejects non-finite values, negatives where a magnitude cannot be negative, ratios outside `0`–`1`, and magnitudes above `10^12` for counts or `10^15` for money.

Empty inputs are missing. Zero is a real observation. The engine never fills a missing business fact from an industry benchmark.

Assumptions below are **illustrative scenarios**, version `phase1.v1`. They are round teaching values, not measured benchmarks.

| Key | Value | Meaning |
| --- | --- | --- |
| `aov_increase_ratio` | `0.10` | Relative 10% higher average order value |
| `aov_default_coverage` | `1` | Share of transactions included when the user does not set coverage |
| `reactivation_rate` | `0.15` | Share of known inactive customers who buy again |
| `purchases_per_reactivated_customer` | `1` | Purchases in the month after reactivation |
| `conversion_pp_increase` | `0.01` | One percentage point, not a 1% relative lift |
| `appointment_recoverable_share` | `0.50` | Share of the still-open no-show pool treated as recoverable |
| `expense_reduction_ratio` | `0.05` | Relative 5% reduction of eligible fixed operating expenses |
| `automation_default_share` | `0.30` | Automatable share when the user does not set one |
| `marketing_efficiency_ratio` | `0.10` | Relative 10% CAC reduction |
| `churn_pp_reduction` | `0.02` | Two percentage points lower monthly churn |
| `repeat_frequency_increase` | `0.25` | Relative 25% increase of the measured monthly repeat-purchase frequency |

## Baseline

Let revenue be `R`, transactions `T`, and average order value `A`.

### Deriving a missing metric

When exactly two of `R`, `T`, and `A` are present:

- Missing `R`: `R = money(T × A)`.
- Missing `A`: if `T = 0`, leave `A` missing and record `cannot_derive_average_order_value`. Otherwise `A = money(R / T)`.
- Missing `T`: if `A = 0`, leave `T` missing and record `cannot_derive_monthly_transactions`. Otherwise `T = money(R / A)`.

Derived money is quantized to cents. Record `rounded_derived_money` and the derived field name.

### Inconsistency

When all three are present, compute `implied = T × A` and `diff = abs(R - implied)`.

They disagree when:

```
diff > max(1.00, abs(R) × 0.001)
```

The threshold absorbs cent rounding on derived values and still flags meaningful typing errors. One cent on a 1,000,000 revenue does not disagree. A 20% gap does.

If they disagree and the request did not confirm the discrepancy, the API returns `422` with code `metric_discrepancy` and does not persist anything (the server never persists). If the user confirms:

- Stated monthly revenue stays the entered `R`.
- Annualized revenue and gross profit use stated `R`.
- Opportunity math that needs transactions uses entered `T` and `A`.
- Each such opportunity includes limitation `revenue_inputs_inconsistent`.

### Annualized revenue

`annualized = money(stated monthly revenue × 12)` when stated monthly revenue is known.

### Gross profit

- If `R` and gross margin `g` are both known: `gross = money(R × g)`.
- Else if `R`, `T`, and variable cost per transaction `v` are known: `gross = money(R - v × T)`. Record `gross_profit_from_variable_cost`.
- If both `g` and `v` are known, use `g` only. Record `variable_cost_ignored_when_margin_present`. Variable cost is treated as already inside the margin, so it is not subtracted again.
- Otherwise gross profit is missing.

Gross profit may be negative. It is not clamped.

### Operating profit

Operating profit is published only when gross profit is known and at least one of monthly fixed operating expenses or monthly marketing expenses is known.

```
operating = gross - (fixed if known else 0) - (marketing if known else 0)
```

Record which of `operating_profit_includes_fixed` and `operating_profit_includes_marketing` applied. This is not full net profit. Marketing is part of this baseline, and it is **not** also an input to the operating-expense opportunity (see below).

## Opportunity 1 — Average order value

Requires `T` and `A` from the baseline, after derivation.

```
coverage = user aov_eligible_coverage or aov_default_coverage
additional revenue = money(T × coverage × A × aov_increase_ratio)
```

If gross margin is known, incremental contribution is `money(additional revenue × g)`. The assumption `contribution_uses_current_margin` applies: extra revenue is assumed to earn the current margin. A pure price increase could contribute more. This is not net profit.

If margin is missing, contribution is null. No campaign cost is assumed for this lever.

## Opportunity 2 — Reactivation

Quantified only when inactive customers are present (including zero) and `A` is known. The engine does not invent the inactive count.

```
buyers = inactive × reactivation_rate
additional revenue = money(buyers × purchases_per_reactivated_customer × A)
```

Campaign cost is `inactive × reactivation_cost_per_inactive_customer` when that cost is provided (cost per person contacted).

Incremental contribution:

- Requires gross margin and the campaign cost.
- `contribution = money(additional revenue × g - campaign cost)`.
- If either is missing, contribution is null and limitation `campaign_cost_unknown` or the missing margin is recorded. Revenue can still be shown.

## Opportunity 3 — Conversion

Quantified when eligible leads, the current lead-to-customer rate, and `A` are known.

```
new rate = min(1, current rate + conversion_pp_increase)
additional transactions = leads × (new rate - current rate)
additional revenue = money(additional transactions × A)
```

The step list labels the lift as percentage points. If the cap binds, add `conversion_capped`. If the current rate is already 1, additional revenue is zero.

Contribution is `money(additional revenue × g)` when margin is known, otherwise null.

## Opportunity 4 — Missed appointments

Relevant for appointment industries, or when any appointment input is present.

Quantified when scheduled appointments, no-show rate, and a visit value are known. Visit value is the average appointment value, or else `A` with limitation `uses_aov_as_appointment_value`.

```
no-shows = scheduled × no-show rate
already refilled = no-shows × refill rate     # only when refill rate is present
open pool = no-shows - already refilled
recovered = open pool × appointment_recoverable_share
additional revenue = money(recovered × visit value)
```

When refill rate is missing, the open pool is all no-shows, the estimate is still published, and limitations `refill_unknown` is set. The figure may include visits the business already refills.

Capacity is not invented. Limitation `capacity_unknown` always applies in Phase 1: the estimate assumes recovered visits fit current capacity and is an upper bound.

Contribution uses gross margin when known, otherwise null.

## Opportunity 5 — Operating expenses

Eligible base is **monthly fixed operating expenses only**. Marketing spend belongs to opportunity 7 so the two are not double-counted. Costs already inside gross margin are not reduced again.

```
savings = money(fixed × expense_reduction_ratio)
```

Direct cost savings and incremental contribution both equal `savings` (this lever is cash, not revenue). Additional revenue is null.

## Opportunity 6 — Automation

Quantified when task headcount, monthly hours per employee, and hourly employment cost are known.

```
share = user automatable_share or automation_default_share
hours saved = employees × monthly hours × share
recovered capacity value = money(hours saved × hourly cost)
```

Recovered capacity is not cash savings and not revenue. Additional revenue, direct savings, and incremental contribution stay null. Limitation `recovered_capacity_not_cash`.

## Opportunity 7 — Marketing efficiency

Two scenarios. They share `overlap_group = marketing_efficiency` and `overlap_policy = mutually_exclusive`. They must not be added.

Acquired customers, when needed:

- `leads × current conversion rate` when both exist.
- Else `marketing / CAC` when marketing is positive and CAC is positive.
- A CAC of zero is valid organic acquisition. Do not divide by it.

Acquired customers, used by 7b and by 7a when marketing spend is missing:

1. `leads × current conversion rate` when both are present.
2. Otherwise `marketing / CAC` when marketing is positive and CAC is positive.
3. Otherwise unknown. A CAC of zero is not used as a divisor (`cac_is_zero` when that blocks a volume estimate).

If both (1) and (2) exist and disagree by more than `max(1, abs(funnel) × 0.001)`, the funnel count wins and the opportunity records `acquisition_counts_inconsistent`.

### 7a. Same volume, lower CAC

Quantified when marketing spend is known, or when acquired customers and CAC are both known.

```
savings = money(marketing × marketing_efficiency_ratio)
```

when marketing spend is known. Otherwise:

```
savings = money(acquired × CAC × marketing_efficiency_ratio)
```

If spend and `acquired × CAC` disagree, spend is the figure that is reduced and `acquisition_counts_inconsistent` is recorded.

Assumption `volume_maintained`: the same acquisition volume is kept while spend falls by the illustrative ratio. Contribution equals savings. Additional revenue is null.

### 7b. Same budget, higher volume

Quantified when acquired customers are known, the efficiency ratio is below 1, and `A` is known.

```
additional customers = acquired × (1 / (1 - marketing_efficiency_ratio) - 1)
additional revenue = money(additional customers × A)
```

The marketing budget is unchanged, so it is not subtracted again. Contribution is `money(additional revenue × g)` when margin is known, otherwise null.

## Opportunity 8 — Retention

Returning-customer percentage is never used as a retention rate, a repeat frequency, or churn.

### Subscription

Used when the model is subscription or mixed, the industry is subscription, or any subscription input is present.

Quantified when monthly churn and monthly recurring revenue are known. If MRR is missing but active subscribers and a per-subscriber monthly amount are not both present, MRR stays missing. Average order value is not treated as MRR.

```
improved = max(0, churn - churn_pp_reduction)
retained revenue = money(MRR × (churn - improved))
```

If the subtraction would pass zero, clamp and add `churn_reduction_capped`. The result is revenue retained versus the baseline churn scenario, not new sales and not profit. Contribution uses gross margin when known.

### Transactional

Quantified when repeat purchase frequency, eligible customers (`monthly_active_customers`), and `A` are known. The measured frequency is the baseline the illustrative lift scales. It is not replaced by the returning-customer rate.

```
additional revenue = money(eligible × repeat_purchase_frequency × repeat_frequency_increase × A)
```

Contribution uses gross margin when known. If the measured frequency is missing, the opportunity stays qualitative. When the returning-customer rate is present, add limitation `returning_rate_is_not_retention` whether or not a frequency was also provided.

## Referrals

Qualitative in Phase 1 when the business reports no referral program. No referral revenue is invented. When the program already exists, the opportunity is not applicable.

## Incremental contribution summary

| Lever | Contribution |
| --- | --- |
| Additional revenue, margin known, required extra costs known or defined as zero | `revenue × margin - extra costs` |
| Additional revenue, margin missing | null |
| Reactivation without campaign cost | null, even if margin is known |
| Direct savings | the savings amount |
| Automation capacity | null |

## Combination policy

Phase 1 does not build a joint scenario.

- Revenue opportunities are `separate`. Do not add their additional-revenue figures. A higher order value and more transactions interact.
- `marketing_lower_cac` and `marketing_higher_volume` are mutually exclusive.
- `expense_reduction` and `marketing_lower_cac` use different cost bases and may be summed later. Phase 1 still does not show that subtotal.
- Never add savings and additional revenue into one profit total.

`BusinessAnalysis.combination_policy` carries this for Phase 2. The dashboard reads it and renders no combined total.

## Readiness score

The score measures adopted practices, not financial health.

Ten practices: CRM, loyalty, referral, automated reminders, email or messenger marketing, upselling, customer feedback, business analytics, AI tools, automated workflows.

```
score = integer( yes answers / answered practices × 100 )
```

with `ROUND_HALF_UP`. If none are answered, the score is null. The Phase 1 wizard requires each practice to be yes or no, so the score is `10 × yes count`.

## Data completeness

Headline completeness counts diagnostic fields that apply to the business, plus each practice answer. Identity fields required by the wizard are excluded because they do not vary among finished assessments.

Always in the set:

- monthly revenue, average order value, transactions, gross margin, fixed operating expenses, marketing expenses, variable cost per transaction
- monthly active customers, returning-customer rate, inactive customers, monthly leads, conversion rate, customer acquisition cost
- ten practice answers

Added when appointment questions apply:

- scheduled appointments, average appointment value, no-show rate, refill rate

Added when subscription questions apply:

- MRR, active subscribers, monthly churn

A derived baseline value counts as filled. Repeat frequency, reactivation cost, and automation hours are extended inputs. They appear as missing on the opportunities that need them and do not change the headline percentage.

```
completeness = filled / applicable
```

## Priority

Start at 0.

- `+40` quantified, else `-15`
- effort: low `+25`, medium `+15`, high `+5`
- `+20` business goal matches the opportunity
- `+15` a selected challenge matches
- `+10` documented practice gap
- impact versus stated monthly revenue (or implied revenue if stated is missing), only when that revenue is positive:
  - `+20` at 5% or more
  - `+10` at 2% or more
- `+5` when the challenge list includes `unsure_where_to_start` and the opportunity is quantified

Labels, which may stack:

- `quick_result`: low effort and quantified
- `high_potential`: quantified and impact is at least 5% of revenue, or revenue is unknown and the absolute money result is the largest quantified result
- `needs_data`: not quantified
- `strategic`: not a quick result, and (effort is high or category is retention, automation, or referrals)

Default effort:

| Opportunity | Effort |
| --- | --- |
| Average order value | low |
| Appointments with no automated reminders | low |
| Appointments when reminders already exist | medium |
| Reactivation with CRM | medium |
| Reactivation without CRM | high |
| Conversion | medium |
| Marketing, either scenario | medium |
| Referrals | medium |
| Expenses | high |
| Retention | high |
| Automation | high |

Practice gaps that add priority: no upsell for order value, no CRM for reactivation, no reminders for appointments, no loyalty program for retention, no automated workflows for automation, no referral program for referrals, no analytics for conversion or marketing.

Sort by priority descending, then by id.

## Worked illustrations

These use the fictional demo inputs and the assumptions above. Tests lock the same figures.

**Beauty salon.** `T = 400`, `A = 2500`, `R = 1000000`, margin `0.60`, inactive `260`, scheduled `450`, no-show `0.08`, marketing `80000`.

- Gross profit `600000.00`
- Operating profit `520000.00` (marketing included, fixed expenses missing)
- Order-value revenue `100000.00`, contribution `60000.00`
- Reactivation revenue `97500.00`, contribution null
- Recovered visits `18`, appointment revenue `45000.00` using `A` because appointment value is absent, contribution `27000.00`
- Marketing savings `8000.00`

**E-commerce conversion.** 20,000 leads, rate `0.04`, `A = 3000` → 200 extra transactions and additional revenue `600000.00`.

**E-commerce higher volume.** Acquired customers `800`. Additional customers `800 / 9`. Additional revenue `266666.67`.

## Combined scenarios (`phase2.v1`)

`POST /api/v1/analysis` still returns each opportunity on its own. `combination_policy.do_not_sum_revenue` stays true. A scenario projection is a separate calculation. It does not add the Phase 1 rows.

The balanced preset uses the `phase1.v1` assumptions. Conservative multiplies those ratios by `0.5`. Ambitious multiplies them by `1.5` and caps a ratio at `1`, except marketing efficiency, which caps at `0.9` so volume mode can still divide by `1 - ratio`. These presets are editable illustrations, not forecasts.

### What may be added

- A ticket lift and extra purchases interact. Baseline transactions are lifted with the usual coverage formula. Extra purchases — reactivated buyers, converted leads, recovered visits, extra acquired customers, extra repeat purchases — are priced at the lifted average order, not at the old one and then added again. Subscription retained revenue is not an order and is not multiplied by the ticket lift.
- Direct savings (fixed expenses, lower acquisition cost) stay in `direct_monthly_savings`. They are not revenue and not profit.
- Recovered employee time stays in `recovered_capacity`. It is not cash.
- Incremental gross profit is additional revenue times gross margin, or null when the margin is missing. It is never shown as zero in that case.
- Incremental contribution starts from that gross profit and subtracts a known reactivation campaign cost. If reactivation is included and the campaign cost is missing, contribution is null.

### What is not added

- `marketing_lower_cac` and `marketing_higher_volume` cannot both be in the total. Volume is excluded.
- Lead conversion and higher marketing volume share one lead pool. Volume is excluded.
- Two or more demand levers (reactivation, conversion, appointments, higher volume, transactional retention, subscription retention) are left out of the total until `confirm_distinct_groups` is true. Their individual lines stay visible with `demand_groups_not_confirmed`. One demand lever plus a ticket lift does not need that confirmation.

### Ramp and run-rate

`ramp_months = 0` means the full monthly improvement applies in every month. A ramp of `N` months applies `min(1, month / N)` of the full improvement in that month. The annualized run-rate is the steady-state projected month times 12. The twelve-month cumulative figure is the sum of the ramped months. Those two numbers are not interchangeable.

If the user sets an appointment capacity, recovered visit revenue is scaled down to that cap. Without a cap, the appointment formula still notes that capacity is unknown.
