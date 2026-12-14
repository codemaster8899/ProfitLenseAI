from __future__ import annotations

from decimal import Decimal

from app.domain.enums import BusinessGoal, Challenge
from app.domain.financial.assumptions import DEFAULT_ASSUMPTIONS, Assumptions
from app.domain.financial.formulas import (
    FormulaResult,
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
from app.domain.models import Assumption, Baseline, Opportunity, Profile
from app.domain.money import number_str
from app.domain.relevance import appointment_relevant, subscription_relevant

REVENUE_FLAGS = (
    "illustrative_assumption",
    "not_profit",
    "do_not_sum_with_other_revenue",
)


def build_all(
    profile: Profile,
    baseline: Baseline,
    assumptions: Assumptions = DEFAULT_ASSUMPTIONS,
) -> tuple[Opportunity, ...]:
    return (
        _aov(profile, baseline, assumptions),
        _reactivation(profile, baseline, assumptions),
        _conversion(profile, baseline, assumptions),
        _appointments(profile, baseline, assumptions),
        _expenses(profile, assumptions),
        _automation(profile, assumptions),
        *_marketing(profile, baseline, assumptions),
        _retention_subscription(profile, baseline, assumptions),
        _retention_transactional(profile, baseline, assumptions),
        _referrals(profile),
    )


def _draft(
    *,
    id: str,
    category: str,
    quantified: bool,
    effort: str,
    required: tuple[str, ...],
    available: tuple[str, ...],
    missing: tuple[str, ...],
    structural: bool = False,
    result: FormulaResult | None = None,
    extra_limitations: tuple[str, ...] = (),
    overlap_group: str | None = None,
    overlap_policy: str | None = None,
    applicability: str = "applicable",
    assumptions: tuple[Assumption, ...] | None = None,
) -> Opportunity:
    math = result or FormulaResult()
    limitations = tuple(dict.fromkeys((*math.limitations, *extra_limitations)))
    return Opportunity(
        id=id,
        category=category,
        applicability=applicability,
        quantified=quantified,
        structural=structural,
        effort=effort,
        priority=0,
        priority_labels=(),
        relevance_reasons=(),
        required_inputs=required,
        available_inputs=available,
        missing_inputs=missing,
        calculation_method=id,
        assumptions=assumptions if assumptions is not None else math.assumptions,
        steps=math.steps if quantified else (),
        limitations=limitations,
        estimated_additional_revenue=math.additional_revenue if quantified else None,
        estimated_direct_cost_savings=math.direct_cost_savings if quantified else None,
        estimated_incremental_contribution=math.incremental_contribution if quantified else None,
        recovered_capacity_value=math.recovered_capacity_value if quantified else None,
        overlap_group=overlap_group,
        overlap_policy=overlap_policy,
    )


def _hidden(id: str, category: str) -> Opportunity:
    return _draft(
        id=id,
        category=category,
        quantified=False,
        effort="medium",
        required=(),
        available=(),
        missing=(),
        applicability="not_applicable",
    )


def _split(
    fields: tuple[tuple[str, Decimal | None], ...],
) -> tuple[tuple[str, ...], tuple[str, ...], tuple[str, ...]]:
    required = tuple(name for name, _value in fields)
    available = tuple(name for name, value in fields if value is not None)
    missing = tuple(name for name, value in fields if value is None)
    return required, available, missing


def _conflict(baseline: Baseline) -> tuple[str, ...]:
    if baseline.discrepancy is None:
        return ()
    return ("revenue_inputs_inconsistent",)


def _ratio_assumption(key: str, value: Decimal, unit: str = "ratio") -> Assumption:
    return Assumption(key, number_str(value), unit)


def _aov(profile: Profile, baseline: Baseline, assumptions: Assumptions) -> Opportunity:
    coverage = profile.financial.aov_eligible_coverage
    coverage_is_assumption = coverage is None
    if coverage is None:
        coverage = assumptions.aov_default_coverage
    required, available, missing = _split(
        (
            ("monthly_transactions", baseline.monthly_transactions),
            ("average_order_value", baseline.average_order_value),
        )
    )
    extra = REVENUE_FLAGS + _conflict(baseline)
    if profile.existing_practices.upselling_or_cross_selling:
        extra = (*extra, "upsell_already_in_place")
    transactions = baseline.monthly_transactions
    average_order = baseline.average_order_value
    quantified = transactions is not None and average_order is not None
    result: FormulaResult | None = None
    if quantified and transactions is not None and average_order is not None:
        result = calculate_aov_increase(
            transactions=transactions,
            average_order_value=average_order,
            coverage=coverage,
            increase_ratio=assumptions.aov_increase_ratio,
            gross_margin=profile.financial.gross_margin,
            transactions_source=baseline.transactions_source,
            aov_source=baseline.aov_source,
            coverage_is_assumption=coverage_is_assumption,
        )
    return _draft(
        id="aov_increase",
        category="average_order_value",
        quantified=quantified,
        effort="low",
        required=required,
        available=available,
        missing=missing,
        result=result,
        extra_limitations=extra if quantified else (),
        assumptions=None
        if quantified
        else (_ratio_assumption("aov_increase_ratio", assumptions.aov_increase_ratio),),
        overlap_group="revenue" if quantified else None,
        overlap_policy="separate" if quantified else None,
    )


def _reactivation(profile: Profile, baseline: Baseline, assumptions: Assumptions) -> Opportunity:
    inactive = profile.customers.inactive_customers
    required, available, missing = _split(
        (
            ("inactive_customers", inactive),
            ("average_order_value", baseline.average_order_value),
        )
    )
    quantified = inactive is not None and baseline.average_order_value is not None
    effort = "medium" if profile.existing_practices.crm else "high"
    result = None
    if quantified and inactive is not None and baseline.average_order_value is not None:
        result = calculate_reactivation(
            inactive_customers=inactive,
            average_order_value=baseline.average_order_value,
            reactivation_rate=assumptions.reactivation_rate,
            purchases_per_customer=assumptions.purchases_per_reactivated_customer,
            campaign_cost_per_customer=profile.customers.reactivation_cost_per_inactive_customer,
            gross_margin=profile.financial.gross_margin,
            aov_source=baseline.aov_source,
        )
    return _draft(
        id="reactivation",
        category="reactivation",
        quantified=quantified,
        effort=effort,
        required=required,
        available=available,
        missing=missing,
        result=result,
        extra_limitations=REVENUE_FLAGS + _conflict(baseline) if quantified else (),
        assumptions=None
        if quantified
        else (
            _ratio_assumption("reactivation_rate", assumptions.reactivation_rate),
            _ratio_assumption(
                "purchases_per_reactivated_customer",
                assumptions.purchases_per_reactivated_customer,
                "count",
            ),
        ),
        overlap_group="revenue" if quantified else None,
        overlap_policy="separate" if quantified else None,
    )


def _conversion(profile: Profile, baseline: Baseline, assumptions: Assumptions) -> Opportunity:
    leads = profile.customers.monthly_leads
    rate = profile.customers.lead_to_customer_conversion_rate
    required, available, missing = _split(
        (
            ("monthly_leads", leads),
            ("lead_to_customer_conversion_rate", rate),
            ("average_order_value", baseline.average_order_value),
        )
    )
    quantified = leads is not None and rate is not None and baseline.average_order_value is not None
    result = None
    if (
        quantified
        and leads is not None
        and rate is not None
        and baseline.average_order_value is not None
    ):
        result = calculate_conversion(
            leads=leads,
            current_rate=rate,
            lift=assumptions.conversion_pp_increase,
            average_order_value=baseline.average_order_value,
            gross_margin=profile.financial.gross_margin,
            aov_source=baseline.aov_source,
        )
    return _draft(
        id="conversion",
        category="conversion",
        quantified=quantified,
        effort="medium",
        required=required,
        available=available,
        missing=missing,
        result=result,
        extra_limitations=REVENUE_FLAGS + _conflict(baseline) if quantified else (),
        assumptions=None
        if quantified
        else (
            _ratio_assumption(
                "conversion_pp_increase",
                assumptions.conversion_pp_increase,
                "percentage_points",
            ),
        ),
        overlap_group="revenue" if quantified else None,
        overlap_policy="separate" if quantified else None,
    )


def _appointments(profile: Profile, baseline: Baseline, assumptions: Assumptions) -> Opportunity:
    if not appointment_relevant(profile):
        return _hidden("appointment_recovery", "appointment_optimization")
    appointments = profile.appointments
    scheduled = None if appointments is None else appointments.monthly_scheduled_appointments
    no_show = None if appointments is None else appointments.no_show_rate
    refill = None if appointments is None else appointments.missed_appointment_refill_rate
    own_value = None if appointments is None else appointments.average_appointment_value
    required, available, missing = _split(
        (
            ("monthly_scheduled_appointments", scheduled),
            ("no_show_rate", no_show),
            ("average_appointment_value", own_value),
        )
    )
    visit = own_value if own_value is not None else baseline.average_order_value
    quantified = scheduled is not None and no_show is not None and visit is not None
    effort = "low" if not profile.existing_practices.automated_reminders else "medium"
    result = None
    if quantified and scheduled is not None and no_show is not None and visit is not None:
        result = calculate_appointments(
            scheduled=scheduled,
            no_show_rate=no_show,
            refill_rate=refill,
            recoverable_share=assumptions.appointment_recoverable_share,
            visit_value=visit,
            visit_value_source="input" if own_value is not None else baseline.aov_source,
            gross_margin=profile.financial.gross_margin,
            used_aov_fallback=own_value is None,
        )
    return _draft(
        id="appointment_recovery",
        category="appointment_optimization",
        quantified=quantified,
        structural=True,
        effort=effort,
        required=required,
        available=available,
        missing=missing,
        result=result,
        extra_limitations=REVENUE_FLAGS + _conflict(baseline) if quantified else (),
        assumptions=None
        if quantified
        else (
            _ratio_assumption(
                "appointment_recoverable_share",
                assumptions.appointment_recoverable_share,
            ),
        ),
        overlap_group="revenue" if quantified else None,
        overlap_policy="separate" if quantified else None,
    )


def _expenses(profile: Profile, assumptions: Assumptions) -> Opportunity:
    fixed = profile.financial.monthly_fixed_operating_expenses
    required, available, missing = _split((("monthly_fixed_operating_expenses", fixed),))
    quantified = fixed is not None
    result = (
        calculate_expense_reduction(
            fixed_expenses=fixed,
            reduction_ratio=assumptions.expense_reduction_ratio,
        )
        if fixed is not None
        else None
    )
    return _draft(
        id="expense_reduction",
        category="operational_efficiency",
        quantified=quantified,
        effort="high",
        required=required,
        available=available,
        missing=missing,
        result=result,
        extra_limitations=("illustrative_assumption",) if quantified else (),
        assumptions=None
        if quantified
        else (_ratio_assumption("expense_reduction_ratio", assumptions.expense_reduction_ratio),),
        overlap_group="savings" if quantified else None,
        overlap_policy="separate" if quantified else None,
    )


def _automation(profile: Profile, assumptions: Assumptions) -> Opportunity:
    operations = profile.operations
    employees = operations.manual_task_employees
    hours = operations.monthly_hours_per_employee
    cost = operations.hourly_employee_cost
    required, available, missing = _split(
        (
            ("manual_task_employees", employees),
            ("monthly_hours_per_employee", hours),
            ("hourly_employee_cost", cost),
        )
    )
    quantified = employees is not None and hours is not None and cost is not None
    challenged = any(
        challenge in {Challenge.TOO_MUCH_MANUAL_WORK, Challenge.NOT_ENOUGH_TIME}
        for challenge in profile.challenges
    )
    goal_match = profile.business_goal == BusinessGoal.AUTOMATE_OPERATIONS
    if (
        not quantified
        and profile.existing_practices.automated_workflows
        and not challenged
        and not goal_match
    ):
        return _hidden("automation", "automation")
    share = operations.automatable_share
    share_is_assumption = share is None
    if share is None:
        share = assumptions.automation_default_share
    result = None
    if quantified and employees is not None and hours is not None and cost is not None:
        result = calculate_automation(
            employees=employees,
            monthly_hours=hours,
            automatable_share=share,
            hourly_cost=cost,
            share_is_assumption=share_is_assumption,
        )
    return _draft(
        id="automation",
        category="automation",
        quantified=quantified,
        structural=not profile.existing_practices.automated_workflows,
        effort="high",
        required=required,
        available=available,
        missing=missing,
        result=result,
        extra_limitations=("illustrative_assumption",) if quantified else (),
        assumptions=None
        if quantified or not share_is_assumption
        else (_ratio_assumption("automation_default_share", assumptions.automation_default_share),),
    )


def _marketing(
    profile: Profile,
    baseline: Baseline,
    assumptions: Assumptions,
) -> tuple[Opportunity, Opportunity]:
    marketing = profile.financial.monthly_marketing_expenses
    acquired, acquired_notes = resolve_acquired_customers(profile.customers, marketing)
    cac = profile.customers.customer_acquisition_cost
    lower_quantified = marketing is not None or (acquired is not None and cac is not None)
    if marketing is not None:
        lower_required, lower_available, lower_missing = _split(
            (("monthly_marketing_expenses", marketing),)
        )
    elif acquired is not None and cac is not None:
        lower_required, lower_available, lower_missing = _split(
            (("acquired_customers", acquired), ("customer_acquisition_cost", cac))
        )
    else:
        lower_required, lower_available, lower_missing = _split(
            (("monthly_marketing_expenses", marketing),)
        )
    lower_result = None
    if lower_quantified:
        lower_result = calculate_marketing_savings(
            marketing_expenses=marketing,
            acquired=acquired,
            acquisition_cost=cac,
            efficiency_ratio=assumptions.marketing_efficiency_ratio,
        )
    lower = _draft(
        id="marketing_lower_cac",
        category="marketing",
        quantified=lower_quantified,
        effort="medium",
        required=lower_required,
        available=lower_available,
        missing=lower_missing,
        result=lower_result,
        extra_limitations=tuple(
            dict.fromkeys(
                ("illustrative_assumption", "mutually_exclusive_marketing", *acquired_notes)
            )
        )
        if lower_quantified
        else acquired_notes,
        assumptions=None
        if lower_quantified
        else (
            _ratio_assumption(
                "marketing_efficiency_ratio",
                assumptions.marketing_efficiency_ratio,
            ),
        ),
        overlap_group="marketing_efficiency",
        overlap_policy="mutually_exclusive",
    )
    higher_required, higher_available, higher_missing = _split(
        (
            ("acquired_customers", acquired),
            ("average_order_value", baseline.average_order_value),
        )
    )
    higher_quantified = acquired is not None and baseline.average_order_value is not None
    higher_result = None
    if higher_quantified and acquired is not None and baseline.average_order_value is not None:
        higher_result = calculate_marketing_volume(
            acquired=acquired,
            efficiency_ratio=assumptions.marketing_efficiency_ratio,
            average_order_value=baseline.average_order_value,
            gross_margin=profile.financial.gross_margin,
            aov_source=baseline.aov_source,
        )
    higher = _draft(
        id="marketing_higher_volume",
        category="customer_acquisition",
        quantified=higher_quantified,
        effort="medium",
        required=higher_required,
        available=higher_available,
        missing=higher_missing,
        result=higher_result,
        extra_limitations=tuple(
            dict.fromkeys(
                (
                    *REVENUE_FLAGS,
                    "mutually_exclusive_marketing",
                    *acquired_notes,
                    *_conflict(baseline),
                )
            )
        )
        if higher_quantified
        else acquired_notes,
        assumptions=None
        if higher_quantified
        else (
            _ratio_assumption(
                "marketing_efficiency_ratio",
                assumptions.marketing_efficiency_ratio,
            ),
        ),
        overlap_group="marketing_efficiency",
        overlap_policy="mutually_exclusive",
    )
    return lower, higher


def _retention_subscription(
    profile: Profile,
    _baseline: Baseline,
    assumptions: Assumptions,
) -> Opportunity:
    if not subscription_relevant(profile):
        return _hidden("retention_subscription", "retention")
    subscription = profile.subscription
    revenue = None if subscription is None else subscription.monthly_recurring_revenue
    churn = None if subscription is None else subscription.monthly_churn_rate
    required, available, missing = _split(
        (
            ("monthly_recurring_revenue", revenue),
            ("monthly_churn_rate", churn),
        )
    )
    quantified = revenue is not None and churn is not None
    result = None
    if quantified and revenue is not None and churn is not None:
        result = calculate_subscription_retention(
            monthly_recurring_revenue=revenue,
            churn_rate=churn,
            churn_reduction=assumptions.churn_pp_reduction,
            gross_margin=profile.financial.gross_margin,
        )
    return _draft(
        id="retention_subscription",
        category="retention",
        quantified=quantified,
        structural=True,
        effort="high",
        required=required,
        available=available,
        missing=missing,
        result=result,
        extra_limitations=REVENUE_FLAGS if quantified else (),
        assumptions=None
        if quantified
        else (
            _ratio_assumption(
                "churn_pp_reduction",
                assumptions.churn_pp_reduction,
                "percentage_points",
            ),
        ),
        overlap_group="revenue" if quantified else None,
        overlap_policy="separate" if quantified else None,
    )


def _retention_transactional(
    profile: Profile,
    baseline: Baseline,
    assumptions: Assumptions,
) -> Opportunity:
    active = profile.customers.monthly_active_customers
    frequency = profile.customers.repeat_purchase_frequency
    required, available, missing = _split(
        (
            ("monthly_active_customers", active),
            ("repeat_purchase_frequency", frequency),
            ("average_order_value", baseline.average_order_value),
        )
    )
    quantified = (
        active is not None and frequency is not None and baseline.average_order_value is not None
    )
    result = None
    if (
        quantified
        and active is not None
        and frequency is not None
        and baseline.average_order_value is not None
    ):
        result = calculate_transactional_retention(
            eligible_customers=active,
            repeat_purchase_frequency=frequency,
            frequency_increase=assumptions.repeat_frequency_increase,
            average_order_value=baseline.average_order_value,
            gross_margin=profile.financial.gross_margin,
            aov_source=baseline.aov_source,
        )
    extra: tuple[str, ...] = ()
    if profile.customers.returning_customer_rate is not None:
        extra = ("returning_rate_is_not_retention",)
    if quantified:
        extra = (*extra, *REVENUE_FLAGS, *_conflict(baseline))
    return _draft(
        id="retention_transactional",
        category="retention",
        quantified=quantified,
        effort="high",
        required=required,
        available=available,
        missing=missing,
        result=result,
        extra_limitations=extra,
        assumptions=None
        if quantified
        else (
            _ratio_assumption(
                "repeat_frequency_increase",
                assumptions.repeat_frequency_increase,
            ),
        ),
        overlap_group="revenue" if quantified else None,
        overlap_policy="separate" if quantified else None,
    )


def _referrals(profile: Profile) -> Opportunity:
    if profile.existing_practices.referral_program:
        return _hidden("referrals", "referrals")
    return _draft(
        id="referrals",
        category="referrals",
        quantified=False,
        structural=True,
        effort="medium",
        required=("referral_baseline",),
        available=(),
        missing=("referral_baseline",),
    )
