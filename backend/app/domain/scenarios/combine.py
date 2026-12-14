"""Combine compatible levers without adding the Phase 1 rows together.

A ticket lift and extra purchases interact: extra purchases are priced at the
lifted average order. Separate demand pools are added only when the caller
confirms they do not overlap. Marketing volume and lead conversion share one
lead pool, so they are never both included. Savings and recovered capacity stay
out of the revenue total.
"""

from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal

from app.domain.financial.baseline import compute_baseline
from app.domain.financial.formulas import (
    calculate_aov_increase,
    calculate_appointments,
    calculate_automation,
    calculate_conversion,
    calculate_expense_reduction,
    calculate_marketing_savings,
    calculate_marketing_volume,
    calculate_reactivation,
    calculate_subscription_retention,
    calculate_transactional_retention,
    resolve_acquired_customers,
)
from app.domain.models import Baseline, Profile, Step
from app.domain.money import money
from app.domain.scenarios.presets import SCENARIO_ENGINE, Adjustments

DEMAND_IDS = (
    "reactivation",
    "conversion",
    "appointment_recovery",
    "marketing_higher_volume",
    "retention_transactional",
    "retention_subscription",
)


@dataclass(frozen=True, slots=True)
class ScenarioLine:
    opportunity_id: str
    additional_revenue: Decimal | None
    direct_savings: Decimal | None
    recovered_capacity: Decimal | None
    included_in_total: bool
    exclusion_reason: str | None


@dataclass(frozen=True, slots=True)
class ScenarioProjection:
    engine: str
    current_monthly_revenue: Decimal | None
    projected_monthly_revenue: Decimal | None
    additional_monthly_revenue: Decimal | None
    growth_ratio: Decimal | None
    incremental_gross_profit: Decimal | None
    incremental_contribution: Decimal | None
    direct_monthly_savings: Decimal | None
    recovered_capacity: Decimal | None
    annualized_run_rate: Decimal | None
    twelve_month_cumulative_additional: Decimal | None
    monthly_projected_revenue: tuple[Decimal | None, ...]
    lines: tuple[ScenarioLine, ...]
    combined: bool
    limitations: tuple[str, ...]
    preset: str
    ramp_months: int


def project_scenario(
    profile: Profile,
    selected: tuple[str, ...],
    adjustments: Adjustments,
) -> ScenarioProjection:
    baseline = compute_baseline(profile.financial)
    lines = _lines(profile, baseline, selected, adjustments)
    included = [line for line in lines if line.included_in_total and line.additional_revenue]
    revenue_parts = [line.additional_revenue for line in included if line.additional_revenue]
    savings_parts = [
        line.direct_savings for line in lines if line.included_in_total and line.direct_savings
    ]
    capacity_parts = [
        line.recovered_capacity
        for line in lines
        if line.included_in_total and line.recovered_capacity
    ]
    limitations = list(_limitations(lines, adjustments))
    current = baseline.monthly_revenue
    additional = money(sum(revenue_parts, Decimal(0))) if revenue_parts else None
    savings = money(sum(savings_parts, Decimal(0))) if savings_parts else None
    capacity = money(sum(capacity_parts, Decimal(0))) if capacity_parts else None
    combined = additional is not None or savings is not None or capacity is not None
    projected = None
    growth = None
    if combined and current is not None and additional is not None:
        projected = money(current + additional)
        if current > 0:
            growth = (additional / current).quantize(Decimal("0.0001"))
    elif combined and current is not None and additional is None:
        projected = current
        growth = Decimal("0")
    gross = None
    contribution = None
    margin = profile.financial.gross_margin
    if additional is not None and margin is not None:
        gross = money(additional * margin)
        campaign = _campaign_cost(profile, selected, lines)
        if campaign is None and "reactivation" in selected and _included(lines, "reactivation"):
            contribution = None
            limitations.append("campaign_cost_unknown")
        elif campaign is None:
            contribution = gross
        else:
            contribution = money(gross - campaign)
    annualized = money(projected * 12) if projected is not None else None
    months, cumulative = _ramp(projected, additional, adjustments.ramp_months)
    return ScenarioProjection(
        engine=SCENARIO_ENGINE,
        current_monthly_revenue=current,
        projected_monthly_revenue=projected,
        additional_monthly_revenue=additional if combined else None,
        growth_ratio=growth if combined else None,
        incremental_gross_profit=gross if combined else None,
        incremental_contribution=contribution if combined else None,
        direct_monthly_savings=savings if combined else None,
        recovered_capacity=capacity if combined else None,
        annualized_run_rate=annualized if combined else None,
        twelve_month_cumulative_additional=cumulative if combined else None,
        monthly_projected_revenue=months if combined else tuple(None for _ in range(12)),
        lines=tuple(lines),
        combined=combined,
        limitations=tuple(dict.fromkeys(limitations)),
        preset=adjustments.preset,
        ramp_months=adjustments.ramp_months,
    )


def _included(lines: list[ScenarioLine], opportunity_id: str) -> bool:
    return any(line.opportunity_id == opportunity_id and line.included_in_total for line in lines)


def _campaign_cost(
    profile: Profile,
    selected: tuple[str, ...],
    lines: list[ScenarioLine],
) -> Decimal | None:
    if "reactivation" not in selected or not _included(lines, "reactivation"):
        return Decimal(0)
    inactive = profile.customers.inactive_customers
    cost = profile.customers.reactivation_cost_per_inactive_customer
    if inactive is None or cost is None:
        return None
    return inactive * cost


def _limitations(lines: list[ScenarioLine], adjustments: Adjustments) -> list[str]:
    notes = ["scenario_is_not_a_forecast", "revenue_is_not_profit"]
    if adjustments.confirm_distinct_groups:
        notes.append("distinct_groups_confirmed_by_user")
    if any(line.exclusion_reason for line in lines):
        notes.append("some_levers_excluded")
    return notes


def _price(baseline: Baseline, adjustments: Adjustments, lift: bool) -> Decimal | None:
    average = baseline.average_order_value
    if average is None:
        return None
    if not lift:
        return average
    return average * (Decimal(1) + adjustments.aov_coverage * adjustments.aov_increase_ratio)


def _lines(
    profile: Profile,
    baseline: Baseline,
    selected: tuple[str, ...],
    adjustments: Adjustments,
) -> list[ScenarioLine]:
    chosen = list(dict.fromkeys(selected))
    if "marketing_lower_cac" in chosen and "marketing_higher_volume" in chosen:
        chosen.remove("marketing_higher_volume")
        excluded_volume = True
    else:
        excluded_volume = False
    if "conversion" in chosen and "marketing_higher_volume" in chosen:
        chosen.remove("marketing_higher_volume")
        excluded_volume = True
    demand = [item for item in chosen if item in DEMAND_IDS]
    needs_confirm = len(demand) > 1 and not adjustments.confirm_distinct_groups
    lift = "aov_increase" in chosen
    priced = _price(baseline, adjustments, lift)
    lines: list[ScenarioLine] = []
    if excluded_volume:
        lines.append(
            ScenarioLine(
                "marketing_higher_volume",
                None,
                None,
                None,
                False,
                "shared_or_exclusive_marketing",
            )
        )
    for opportunity_id in chosen:
        line = _one(profile, baseline, opportunity_id, adjustments, priced, lift)
        if line is None:
            lines.append(ScenarioLine(opportunity_id, None, None, None, False, "missing_inputs"))
            continue
        if needs_confirm and opportunity_id in DEMAND_IDS:
            lines.append(
                ScenarioLine(
                    opportunity_id,
                    line.additional_revenue,
                    line.direct_savings,
                    line.recovered_capacity,
                    False,
                    "demand_groups_not_confirmed",
                )
            )
            continue
        lines.append(line)
    return lines


def _one(
    profile: Profile,
    baseline: Baseline,
    opportunity_id: str,
    adjustments: Adjustments,
    priced: Decimal | None,
    lift: bool,
) -> ScenarioLine | None:
    financial = profile.financial
    customers = profile.customers
    margin = financial.gross_margin
    average = baseline.average_order_value
    transactions = baseline.monthly_transactions
    if opportunity_id == "aov_increase":
        if transactions is None or average is None:
            return None
        result = calculate_aov_increase(
            transactions=transactions,
            average_order_value=average,
            coverage=adjustments.aov_coverage,
            increase_ratio=adjustments.aov_increase_ratio,
            gross_margin=margin,
            transactions_source=baseline.transactions_source,
            aov_source=baseline.aov_source,
            coverage_is_assumption=financial.aov_eligible_coverage is None,
        )
        return ScenarioLine(opportunity_id, result.additional_revenue, None, None, True, None)
    order_price = priced if lift and priced is not None else average
    if opportunity_id == "reactivation":
        if customers.inactive_customers is None or order_price is None:
            return None
        result = calculate_reactivation(
            inactive_customers=customers.inactive_customers,
            average_order_value=order_price,
            reactivation_rate=adjustments.reactivation_rate,
            purchases_per_customer=adjustments.purchases_per_reactivated_customer,
            campaign_cost_per_customer=customers.reactivation_cost_per_inactive_customer,
            gross_margin=margin,
            aov_source="scenario",
        )
        return ScenarioLine(opportunity_id, result.additional_revenue, None, None, True, None)
    if opportunity_id == "conversion":
        if (
            customers.monthly_leads is None
            or customers.lead_to_customer_conversion_rate is None
            or order_price is None
        ):
            return None
        result = calculate_conversion(
            leads=customers.monthly_leads,
            current_rate=customers.lead_to_customer_conversion_rate,
            lift=adjustments.conversion_pp_increase,
            average_order_value=order_price,
            gross_margin=margin,
            aov_source="scenario",
        )
        return ScenarioLine(opportunity_id, result.additional_revenue, None, None, True, None)
    if opportunity_id == "appointment_recovery":
        appointments = profile.appointments
        if (
            appointments is None
            or appointments.monthly_scheduled_appointments is None
            or appointments.no_show_rate is None
        ):
            return None
        visit = appointments.average_appointment_value or average
        if visit is None:
            return None
        if lift and priced is not None and appointments.average_appointment_value is None:
            visit = priced
        elif lift and appointments.average_appointment_value is not None:
            visit = appointments.average_appointment_value * (
                Decimal(1) + adjustments.aov_coverage * adjustments.aov_increase_ratio
            )
        result = calculate_appointments(
            scheduled=appointments.monthly_scheduled_appointments,
            no_show_rate=appointments.no_show_rate,
            refill_rate=appointments.missed_appointment_refill_rate,
            recoverable_share=adjustments.appointment_recoverable_share,
            visit_value=visit,
            visit_value_source="scenario",
            gross_margin=margin,
            used_aov_fallback=appointments.average_appointment_value is None,
        )
        revenue = result.additional_revenue
        if revenue is not None and adjustments.capacity_appointments is not None and result.steps:
            recovered = _step_amount(result.steps, "recovered_appointments")
            if recovered is not None and recovered > adjustments.capacity_appointments:
                revenue = money(revenue * (adjustments.capacity_appointments / recovered))
        return ScenarioLine(opportunity_id, revenue, None, None, True, None)
    if opportunity_id == "expense_reduction":
        if financial.monthly_fixed_operating_expenses is None:
            return None
        result = calculate_expense_reduction(
            fixed_expenses=financial.monthly_fixed_operating_expenses,
            reduction_ratio=adjustments.expense_reduction_ratio,
        )
        return ScenarioLine(opportunity_id, None, result.direct_cost_savings, None, True, None)
    if opportunity_id == "automation":
        operations = profile.operations
        if (
            operations.manual_task_employees is None
            or operations.monthly_hours_per_employee is None
            or operations.hourly_employee_cost is None
        ):
            return None
        result = calculate_automation(
            employees=operations.manual_task_employees,
            monthly_hours=operations.monthly_hours_per_employee,
            automatable_share=adjustments.automation_share,
            hourly_cost=operations.hourly_employee_cost,
            share_is_assumption=operations.automatable_share is None,
        )
        return ScenarioLine(opportunity_id, None, None, result.recovered_capacity_value, True, None)
    if opportunity_id == "marketing_lower_cac":
        acquired, _note = resolve_acquired_customers(
            customers,
            financial.monthly_marketing_expenses,
        )
        if financial.monthly_marketing_expenses is None and (
            acquired is None or customers.customer_acquisition_cost is None
        ):
            return None
        result = calculate_marketing_savings(
            marketing_expenses=financial.monthly_marketing_expenses,
            acquired=acquired,
            acquisition_cost=customers.customer_acquisition_cost,
            efficiency_ratio=adjustments.marketing_efficiency_ratio,
        )
        return ScenarioLine(opportunity_id, None, result.direct_cost_savings, None, True, None)
    if opportunity_id == "marketing_higher_volume":
        acquired, _note = resolve_acquired_customers(
            customers,
            financial.monthly_marketing_expenses,
        )
        if acquired is None or order_price is None:
            return None
        result = calculate_marketing_volume(
            acquired=acquired,
            efficiency_ratio=adjustments.marketing_efficiency_ratio,
            average_order_value=order_price,
            gross_margin=margin,
            aov_source="scenario",
        )
        return ScenarioLine(opportunity_id, result.additional_revenue, None, None, True, None)
    if opportunity_id == "retention_subscription":
        subscription = profile.subscription
        if (
            subscription is None
            or subscription.monthly_recurring_revenue is None
            or subscription.monthly_churn_rate is None
        ):
            return None
        result = calculate_subscription_retention(
            monthly_recurring_revenue=subscription.monthly_recurring_revenue,
            churn_rate=subscription.monthly_churn_rate,
            churn_reduction=adjustments.churn_pp_reduction,
            gross_margin=margin,
        )
        return ScenarioLine(opportunity_id, result.additional_revenue, None, None, True, None)
    if opportunity_id == "retention_transactional":
        if (
            customers.monthly_active_customers is None
            or customers.repeat_purchase_frequency is None
            or order_price is None
        ):
            return None
        result = calculate_transactional_retention(
            eligible_customers=customers.monthly_active_customers,
            repeat_purchase_frequency=customers.repeat_purchase_frequency,
            frequency_increase=adjustments.repeat_frequency_increase,
            average_order_value=order_price,
            gross_margin=margin,
            aov_source="scenario",
        )
        return ScenarioLine(opportunity_id, result.additional_revenue, None, None, True, None)
    return None


def _step_amount(steps: tuple[Step, ...], key: str) -> Decimal | None:
    for step in steps:
        if step.key == key:
            return Decimal(step.value)
    return None


def _ramp(
    projected: Decimal | None,
    additional: Decimal | None,
    ramp_months: int,
) -> tuple[tuple[Decimal | None, ...], Decimal | None]:
    if projected is None or additional is None:
        return tuple(None for _ in range(12)), None
    current = projected - additional
    months: list[Decimal] = []
    cumulative = Decimal(0)
    for index in range(1, 13):
        if ramp_months <= 0:
            fraction = Decimal(1)
        else:
            fraction = min(Decimal(1), Decimal(index) / Decimal(ramp_months))
        month_additional = additional * fraction
        cumulative += month_additional
        months.append(money(current + month_additional))
    return tuple(months), money(cumulative)
