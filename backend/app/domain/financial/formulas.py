from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal

from app.domain.errors import DomainError
from app.domain.models import Assumption, CustomerInputs, Step
from app.domain.money import ensure_count, ensure_money, ensure_ratio, money, money_str, number_str


@dataclass(frozen=True, slots=True)
class FormulaResult:
    additional_revenue: Decimal | None = None
    direct_cost_savings: Decimal | None = None
    incremental_contribution: Decimal | None = None
    recovered_capacity_value: Decimal | None = None
    limitations: tuple[str, ...] = ()
    steps: tuple[Step, ...] = ()
    assumptions: tuple[Assumption, ...] = ()


def _assumption(key: str, value: Decimal, unit: str = "ratio") -> Assumption:
    return Assumption(key, number_str(value), unit)


def _margin_contribution(
    revenue: Decimal,
    gross_margin: Decimal | None,
) -> tuple[Decimal | None, tuple[str, ...]]:
    if gross_margin is None:
        return None, ("margin_unknown",)
    ensure_ratio(gross_margin, field="gross_margin")
    return money(revenue * gross_margin), ("contribution_uses_current_margin",)


def calculate_aov_increase(
    *,
    transactions: Decimal,
    average_order_value: Decimal,
    coverage: Decimal,
    increase_ratio: Decimal,
    gross_margin: Decimal | None,
    transactions_source: str,
    aov_source: str,
    coverage_is_assumption: bool,
) -> FormulaResult:
    transactions = ensure_count(transactions, field="monthly_transactions")
    average_order_value = ensure_money(average_order_value, field="average_order_value")
    coverage = ensure_ratio(coverage, field="aov_eligible_coverage")
    increase_ratio = ensure_ratio(increase_ratio, field="aov_increase_ratio")
    revenue = money(transactions * coverage * average_order_value * increase_ratio)
    contribution, contribution_notes = _margin_contribution(revenue, gross_margin)
    return FormulaResult(
        additional_revenue=revenue,
        incremental_contribution=contribution,
        limitations=contribution_notes,
        assumptions=(_assumption("aov_increase_ratio", increase_ratio),),
        steps=(
            Step("monthly_transactions", number_str(transactions), "count", transactions_source),
            Step(
                "eligible_coverage",
                number_str(coverage),
                "ratio",
                "assumption" if coverage_is_assumption else "input",
            ),
            Step("average_order_value", money_str(average_order_value), "money", aov_source),
            Step("increase_ratio", number_str(increase_ratio), "ratio", "assumption"),
            Step("additional_monthly_revenue", money_str(revenue), "money", "calculated"),
        ),
    )


def calculate_reactivation(
    *,
    inactive_customers: Decimal,
    average_order_value: Decimal,
    reactivation_rate: Decimal,
    purchases_per_customer: Decimal,
    campaign_cost_per_customer: Decimal | None,
    gross_margin: Decimal | None,
    aov_source: str,
) -> FormulaResult:
    inactive_customers = ensure_count(inactive_customers, field="inactive_customers")
    average_order_value = ensure_money(average_order_value, field="average_order_value")
    reactivation_rate = ensure_ratio(reactivation_rate, field="reactivation_rate")
    purchases_per_customer = ensure_count(
        purchases_per_customer,
        field="purchases_per_reactivated_customer",
    )
    buyers = inactive_customers * reactivation_rate
    revenue = money(buyers * purchases_per_customer * average_order_value)
    limitations: list[str] = []
    contribution: Decimal | None = None
    if campaign_cost_per_customer is None:
        limitations.append("campaign_cost_unknown")
    else:
        campaign_cost_per_customer = ensure_money(
            campaign_cost_per_customer,
            field="reactivation_cost_per_inactive_customer",
        )
    if gross_margin is None:
        limitations.append("margin_unknown")
    if campaign_cost_per_customer is not None and gross_margin is not None:
        cost = inactive_customers * campaign_cost_per_customer
        contribution = money(revenue * gross_margin - cost)
        limitations.append("contribution_uses_current_margin")
    return FormulaResult(
        additional_revenue=revenue,
        incremental_contribution=contribution,
        limitations=tuple(limitations),
        assumptions=(
            _assumption("reactivation_rate", reactivation_rate),
            _assumption("purchases_per_reactivated_customer", purchases_per_customer, "count"),
        ),
        steps=(
            Step("inactive_customers", number_str(inactive_customers), "count", "input"),
            Step("reactivation_rate", number_str(reactivation_rate), "ratio", "assumption"),
            Step(
                "purchases_per_reactivated_customer",
                number_str(purchases_per_customer),
                "count",
                "assumption",
            ),
            Step("average_order_value", money_str(average_order_value), "money", aov_source),
            Step("additional_monthly_revenue", money_str(revenue), "money", "calculated"),
        ),
    )


def calculate_conversion(
    *,
    leads: Decimal,
    current_rate: Decimal,
    lift: Decimal,
    average_order_value: Decimal,
    gross_margin: Decimal | None,
    aov_source: str,
) -> FormulaResult:
    leads = ensure_count(leads, field="monthly_leads")
    current_rate = ensure_ratio(current_rate, field="lead_to_customer_conversion_rate")
    lift = ensure_ratio(lift, field="conversion_pp_increase")
    average_order_value = ensure_money(average_order_value, field="average_order_value")
    new_rate = min(Decimal(1), current_rate + lift)
    additional_transactions = leads * (new_rate - current_rate)
    revenue = money(additional_transactions * average_order_value)
    limitations: list[str] = []
    if new_rate == 1 and current_rate + lift > 1:
        limitations.append("conversion_capped")
    contribution, contribution_notes = _margin_contribution(revenue, gross_margin)
    limitations.extend(contribution_notes)
    return FormulaResult(
        additional_revenue=revenue,
        incremental_contribution=contribution,
        limitations=tuple(limitations),
        assumptions=(_assumption("conversion_pp_increase", lift, "percentage_points"),),
        steps=(
            Step("monthly_leads", number_str(leads), "count", "input"),
            Step("current_conversion_rate", number_str(current_rate), "ratio", "input"),
            Step("conversion_lift", number_str(lift), "percentage_points", "assumption"),
            Step("new_conversion_rate", number_str(new_rate), "ratio", "calculated"),
            Step(
                "additional_transactions",
                number_str(additional_transactions),
                "count",
                "calculated",
            ),
            Step("average_order_value", money_str(average_order_value), "money", aov_source),
            Step("additional_monthly_revenue", money_str(revenue), "money", "calculated"),
        ),
    )


def calculate_appointments(
    *,
    scheduled: Decimal,
    no_show_rate: Decimal,
    refill_rate: Decimal | None,
    recoverable_share: Decimal,
    visit_value: Decimal,
    visit_value_source: str,
    gross_margin: Decimal | None,
    used_aov_fallback: bool,
) -> FormulaResult:
    scheduled = ensure_count(scheduled, field="monthly_scheduled_appointments")
    no_show_rate = ensure_ratio(no_show_rate, field="no_show_rate")
    recoverable_share = ensure_ratio(recoverable_share, field="appointment_recoverable_share")
    visit_value = ensure_money(visit_value, field="average_appointment_value")
    no_shows = scheduled * no_show_rate
    limitations = ["capacity_unknown"]
    if refill_rate is None:
        open_pool = no_shows
        limitations.append("refill_unknown")
        refill_steps: tuple[Step, ...] = ()
    else:
        refill_rate = ensure_ratio(refill_rate, field="missed_appointment_refill_rate")
        open_pool = no_shows - (no_shows * refill_rate)
        refill_steps = (Step("refill_rate", number_str(refill_rate), "ratio", "input"),)
    if used_aov_fallback:
        limitations.append("uses_aov_as_appointment_value")
    recovered = open_pool * recoverable_share
    revenue = money(recovered * visit_value)
    contribution, contribution_notes = _margin_contribution(revenue, gross_margin)
    limitations.extend(contribution_notes)
    return FormulaResult(
        additional_revenue=revenue,
        incremental_contribution=contribution,
        limitations=tuple(limitations),
        assumptions=(_assumption("appointment_recoverable_share", recoverable_share),),
        steps=(
            Step("scheduled_appointments", number_str(scheduled), "count", "input"),
            Step("no_show_rate", number_str(no_show_rate), "ratio", "input"),
            Step("no_shows", number_str(no_shows), "count", "calculated"),
            *refill_steps,
            Step("open_pool", number_str(open_pool), "count", "calculated"),
            Step("recoverable_share", number_str(recoverable_share), "ratio", "assumption"),
            Step("recovered_appointments", number_str(recovered), "count", "calculated"),
            Step("visit_value", money_str(visit_value), "money", visit_value_source),
            Step("additional_monthly_revenue", money_str(revenue), "money", "calculated"),
        ),
    )


def calculate_expense_reduction(
    *,
    fixed_expenses: Decimal,
    reduction_ratio: Decimal,
) -> FormulaResult:
    fixed_expenses = ensure_money(fixed_expenses, field="monthly_fixed_operating_expenses")
    reduction_ratio = ensure_ratio(reduction_ratio, field="expense_reduction_ratio")
    savings = money(fixed_expenses * reduction_ratio)
    return FormulaResult(
        direct_cost_savings=savings,
        incremental_contribution=savings,
        limitations=("fixed_costs_only",),
        assumptions=(_assumption("expense_reduction_ratio", reduction_ratio),),
        steps=(
            Step("fixed_operating_expenses", money_str(fixed_expenses), "money", "input"),
            Step("reduction_ratio", number_str(reduction_ratio), "ratio", "assumption"),
            Step("monthly_savings", money_str(savings), "money", "calculated"),
        ),
    )


def calculate_automation(
    *,
    employees: Decimal,
    monthly_hours: Decimal,
    automatable_share: Decimal,
    hourly_cost: Decimal,
    share_is_assumption: bool,
) -> FormulaResult:
    employees = ensure_count(employees, field="manual_task_employees")
    monthly_hours = ensure_count(monthly_hours, field="monthly_hours_per_employee")
    automatable_share = ensure_ratio(automatable_share, field="automatable_share")
    hourly_cost = ensure_money(hourly_cost, field="hourly_employee_cost")
    hours_saved = employees * monthly_hours * automatable_share
    value = money(hours_saved * hourly_cost)
    return FormulaResult(
        recovered_capacity_value=value,
        limitations=("recovered_capacity_not_cash",),
        assumptions=(_assumption("automation_default_share", automatable_share),)
        if share_is_assumption
        else (),
        steps=(
            Step("manual_task_employees", number_str(employees), "count", "input"),
            Step("monthly_hours_per_employee", number_str(monthly_hours), "hours", "input"),
            Step(
                "automatable_share",
                number_str(automatable_share),
                "ratio",
                "assumption" if share_is_assumption else "input",
            ),
            Step("hours_saved", number_str(hours_saved), "hours", "calculated"),
            Step("hourly_employee_cost", money_str(hourly_cost), "money", "input"),
            Step("recovered_capacity_value", money_str(value), "money", "calculated"),
        ),
    )


def resolve_acquired_customers(
    customers: CustomerInputs,
    marketing_expenses: Decimal | None,
) -> tuple[Decimal | None, tuple[str, ...]]:
    funnel: Decimal | None = None
    if (
        customers.monthly_leads is not None
        and customers.lead_to_customer_conversion_rate is not None
    ):
        leads = ensure_count(customers.monthly_leads, field="monthly_leads")
        rate = ensure_ratio(
            customers.lead_to_customer_conversion_rate,
            field="lead_to_customer_conversion_rate",
        )
        funnel = leads * rate

    from_cac: Decimal | None = None
    cac = customers.customer_acquisition_cost
    if marketing_expenses is not None and cac is not None and cac > 0:
        spend = ensure_money(marketing_expenses, field="monthly_marketing_expenses")
        cost = ensure_money(cac, field="customer_acquisition_cost")
        from_cac = spend / cost

    if funnel is not None and from_cac is not None:
        difference = abs(funnel - from_cac)
        threshold = max(Decimal(1), abs(funnel) * Decimal("0.001"))
        if difference > threshold:
            return funnel, ("acquisition_counts_inconsistent",)
        return funnel, ()
    if funnel is not None:
        return funnel, ()
    if from_cac is not None:
        return from_cac, ()
    if cac is not None and cac == 0 and funnel is None:
        return None, ("cac_is_zero",)
    return None, ()


def calculate_marketing_savings(
    *,
    marketing_expenses: Decimal | None,
    acquired: Decimal | None,
    acquisition_cost: Decimal | None,
    efficiency_ratio: Decimal,
) -> FormulaResult:
    efficiency_ratio = ensure_ratio(efficiency_ratio, field="marketing_efficiency_ratio")
    base_steps: tuple[Step, ...]
    if marketing_expenses is not None:
        marketing_expenses = ensure_money(marketing_expenses, field="monthly_marketing_expenses")
        savings = money(marketing_expenses * efficiency_ratio)
        base_steps = (Step("marketing_expenses", money_str(marketing_expenses), "money", "input"),)
    elif acquired is not None and acquisition_cost is not None:
        acquired = ensure_count(acquired, field="acquired_customers")
        acquisition_cost = ensure_money(acquisition_cost, field="customer_acquisition_cost")
        savings = money(acquired * acquisition_cost * efficiency_ratio)
        base_steps = (
            Step("acquired_customers", number_str(acquired), "count", "derived"),
            Step("customer_acquisition_cost", money_str(acquisition_cost), "money", "input"),
        )
    else:
        raise DomainError(
            "missing_marketing_inputs",
            message_key="errors.missing_marketing_inputs",
            details={"field": "monthly_marketing_expenses"},
        )
    return FormulaResult(
        direct_cost_savings=savings,
        incremental_contribution=savings,
        limitations=("volume_maintained",),
        assumptions=(_assumption("marketing_efficiency_ratio", efficiency_ratio),),
        steps=(
            *base_steps,
            Step("efficiency_ratio", number_str(efficiency_ratio), "ratio", "assumption"),
            Step("monthly_savings", money_str(savings), "money", "calculated"),
        ),
    )


def calculate_marketing_volume(
    *,
    acquired: Decimal,
    efficiency_ratio: Decimal,
    average_order_value: Decimal,
    gross_margin: Decimal | None,
    aov_source: str,
) -> FormulaResult:
    acquired = ensure_count(acquired, field="acquired_customers")
    efficiency_ratio = ensure_ratio(efficiency_ratio, field="marketing_efficiency_ratio")
    average_order_value = ensure_money(average_order_value, field="average_order_value")
    if efficiency_ratio >= 1:
        raise DomainError(
            "invalid_ratio",
            message_key="errors.invalid_ratio",
            details={"field": "marketing_efficiency_ratio"},
        )
    additional_customers = acquired * (Decimal(1) / (Decimal(1) - efficiency_ratio) - Decimal(1))
    revenue = money(additional_customers * average_order_value)
    contribution, contribution_notes = _margin_contribution(revenue, gross_margin)
    return FormulaResult(
        additional_revenue=revenue,
        incremental_contribution=contribution,
        limitations=contribution_notes,
        assumptions=(_assumption("marketing_efficiency_ratio", efficiency_ratio),),
        steps=(
            Step("acquired_customers", number_str(acquired), "count", "derived"),
            Step("efficiency_ratio", number_str(efficiency_ratio), "ratio", "assumption"),
            Step(
                "additional_customers",
                number_str(additional_customers),
                "count",
                "calculated",
            ),
            Step("average_order_value", money_str(average_order_value), "money", aov_source),
            Step("additional_monthly_revenue", money_str(revenue), "money", "calculated"),
        ),
    )


def calculate_subscription_retention(
    *,
    monthly_recurring_revenue: Decimal,
    churn_rate: Decimal,
    churn_reduction: Decimal,
    gross_margin: Decimal | None,
) -> FormulaResult:
    monthly_recurring_revenue = ensure_money(
        monthly_recurring_revenue,
        field="monthly_recurring_revenue",
    )
    churn_rate = ensure_ratio(churn_rate, field="monthly_churn_rate")
    churn_reduction = ensure_ratio(churn_reduction, field="churn_pp_reduction")
    improved = max(Decimal(0), churn_rate - churn_reduction)
    retained = money(monthly_recurring_revenue * (churn_rate - improved))
    limitations: list[str] = []
    if churn_rate - churn_reduction < 0:
        limitations.append("churn_reduction_capped")
    contribution, contribution_notes = _margin_contribution(retained, gross_margin)
    limitations.extend(contribution_notes)
    return FormulaResult(
        additional_revenue=retained,
        incremental_contribution=contribution,
        limitations=tuple(limitations),
        assumptions=(_assumption("churn_pp_reduction", churn_reduction, "percentage_points"),),
        steps=(
            Step(
                "monthly_recurring_revenue",
                money_str(monthly_recurring_revenue),
                "money",
                "input",
            ),
            Step("current_churn_rate", number_str(churn_rate), "ratio", "input"),
            Step("churn_reduction", number_str(churn_reduction), "percentage_points", "assumption"),
            Step("improved_churn_rate", number_str(improved), "ratio", "calculated"),
            Step("retained_monthly_revenue", money_str(retained), "money", "calculated"),
        ),
    )


def calculate_transactional_retention(
    *,
    eligible_customers: Decimal,
    repeat_purchase_frequency: Decimal,
    frequency_increase: Decimal,
    average_order_value: Decimal,
    gross_margin: Decimal | None,
    aov_source: str,
) -> FormulaResult:
    eligible_customers = ensure_count(eligible_customers, field="monthly_active_customers")
    repeat_purchase_frequency = ensure_count(
        repeat_purchase_frequency,
        field="repeat_purchase_frequency",
    )
    frequency_increase = ensure_count(frequency_increase, field="repeat_frequency_increase")
    average_order_value = ensure_money(average_order_value, field="average_order_value")
    revenue = money(
        eligible_customers * repeat_purchase_frequency * frequency_increase * average_order_value
    )
    contribution, contribution_notes = _margin_contribution(revenue, gross_margin)
    return FormulaResult(
        additional_revenue=revenue,
        incremental_contribution=contribution,
        limitations=contribution_notes,
        assumptions=(_assumption("repeat_frequency_increase", frequency_increase),),
        steps=(
            Step("eligible_customers", number_str(eligible_customers), "count", "input"),
            Step(
                "repeat_purchase_frequency",
                number_str(repeat_purchase_frequency),
                "count",
                "input",
            ),
            Step("frequency_increase", number_str(frequency_increase), "ratio", "assumption"),
            Step("average_order_value", money_str(average_order_value), "money", aov_source),
            Step("additional_monthly_revenue", money_str(revenue), "money", "calculated"),
        ),
    )
