from decimal import Decimal

import pytest
from app.domain.analyze import analyze
from app.domain.enums import BusinessGoal, BusinessModel, Challenge, Industry
from app.domain.errors import DomainError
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
)
from app.domain.models import (
    AppointmentInputs,
    CustomerInputs,
    FinancialInputs,
    OperationalInputs,
    SubscriptionInputs,
)
from app.domain.money import money

from tests.factory import practices, profile


def _by_id(result, opportunity_id: str):
    return next(item for item in result.opportunities if item.id == opportunity_id)


def test_aov_increase_uses_coverage_and_margin_contribution() -> None:
    result = calculate_aov_increase(
        transactions=Decimal("400"),
        average_order_value=Decimal("2500"),
        coverage=Decimal("1"),
        increase_ratio=Decimal("0.10"),
        gross_margin=Decimal("0.60"),
        transactions_source="input",
        aov_source="input",
        coverage_is_assumption=True,
    )
    assert result.additional_revenue == Decimal("100000.00")
    assert result.incremental_contribution == Decimal("60000.00")
    assert "not_profit" not in result.limitations
    assert "contribution_uses_current_margin" in result.limitations

    partial = calculate_aov_increase(
        transactions=Decimal("100"),
        average_order_value=Decimal("50"),
        coverage=Decimal("0.5"),
        increase_ratio=Decimal("0.10"),
        gross_margin=None,
        transactions_source="input",
        aov_source="input",
        coverage_is_assumption=False,
    )
    assert partial.additional_revenue == Decimal("250.00")
    assert partial.incremental_contribution is None
    assert "margin_unknown" in partial.limitations


def test_zero_transactions_produce_zero_revenue() -> None:
    result = calculate_aov_increase(
        transactions=Decimal("0"),
        average_order_value=Decimal("100"),
        coverage=Decimal("1"),
        increase_ratio=Decimal("0.10"),
        gross_margin=Decimal("0.5"),
        transactions_source="input",
        aov_source="input",
        coverage_is_assumption=True,
    )
    assert result.additional_revenue == Decimal("0.00")


def test_reactivation_does_not_invent_customers_and_needs_campaign_cost() -> None:
    result = calculate_reactivation(
        inactive_customers=Decimal("260"),
        average_order_value=Decimal("2500"),
        reactivation_rate=Decimal("0.15"),
        purchases_per_customer=Decimal("1"),
        campaign_cost_per_customer=None,
        gross_margin=Decimal("0.60"),
        aov_source="input",
    )
    assert result.additional_revenue == Decimal("97500.00")
    assert result.incremental_contribution is None
    assert "campaign_cost_unknown" in result.limitations

    with_cost = calculate_reactivation(
        inactive_customers=Decimal("260"),
        average_order_value=Decimal("2500"),
        reactivation_rate=Decimal("0.15"),
        purchases_per_customer=Decimal("1"),
        campaign_cost_per_customer=Decimal("100"),
        gross_margin=Decimal("0.60"),
        aov_source="input",
    )
    assert with_cost.incremental_contribution == Decimal("32500.00")


def test_conversion_lift_is_percentage_points_and_caps_at_one() -> None:
    result = calculate_conversion(
        leads=Decimal("20000"),
        current_rate=Decimal("0.04"),
        lift=Decimal("0.01"),
        average_order_value=Decimal("3000"),
        gross_margin=Decimal("0.35"),
        aov_source="input",
    )
    assert result.additional_revenue == Decimal("600000.00")
    assert result.incremental_contribution == Decimal("210000.00")
    lift = next(step for step in result.steps if step.key == "conversion_lift")
    assert lift.unit == "percentage_points"
    assert lift.value == "0.01"

    capped = calculate_conversion(
        leads=Decimal("100"),
        current_rate=Decimal("0.995"),
        lift=Decimal("0.01"),
        average_order_value=Decimal("10"),
        gross_margin=None,
        aov_source="input",
    )
    assert capped.additional_revenue == Decimal("5.00")
    assert "conversion_capped" in capped.limitations

    already_full = calculate_conversion(
        leads=Decimal("100"),
        current_rate=Decimal("1"),
        lift=Decimal("0.01"),
        average_order_value=Decimal("10"),
        gross_margin=None,
        aov_source="input",
    )
    assert already_full.additional_revenue == Decimal("0.00")


def test_appointments_respect_refills_and_missing_refill_is_explicit() -> None:
    known_refill = calculate_appointments(
        scheduled=Decimal("450"),
        no_show_rate=Decimal("0.08"),
        refill_rate=Decimal("0.20"),
        recoverable_share=Decimal("0.50"),
        visit_value=Decimal("2500"),
        visit_value_source="input",
        gross_margin=None,
        used_aov_fallback=False,
    )
    assert known_refill.additional_revenue == Decimal("36000.00")

    unknown_refill = calculate_appointments(
        scheduled=Decimal("450"),
        no_show_rate=Decimal("0.08"),
        refill_rate=None,
        recoverable_share=Decimal("0.50"),
        visit_value=Decimal("2500"),
        visit_value_source="derived",
        gross_margin=Decimal("0.60"),
        used_aov_fallback=True,
    )
    assert unknown_refill.additional_revenue == Decimal("45000.00")
    assert unknown_refill.incremental_contribution == Decimal("27000.00")
    assert "refill_unknown" in unknown_refill.limitations
    assert "capacity_unknown" in unknown_refill.limitations
    assert "uses_aov_as_appointment_value" in unknown_refill.limitations


def test_expense_savings_ignore_marketing_spend() -> None:
    result = calculate_expense_reduction(
        fixed_expenses=Decimal("100000"),
        reduction_ratio=Decimal("0.05"),
    )
    assert result.direct_cost_savings == Decimal("5000.00")
    assert result.incremental_contribution == Decimal("5000.00")
    assert result.additional_revenue is None
    assert "fixed_costs_only" in result.limitations

    zero = calculate_expense_reduction(fixed_expenses=Decimal("0"), reduction_ratio=Decimal("0.05"))
    assert zero.direct_cost_savings == Decimal("0.00")


def test_marketing_scenarios_are_separate_and_do_not_divide_by_zero_cac() -> None:
    savings = calculate_marketing_savings(
        marketing_expenses=Decimal("80000"),
        acquired=None,
        acquisition_cost=None,
        efficiency_ratio=Decimal("0.10"),
    )
    assert savings.direct_cost_savings == Decimal("8000.00")
    assert savings.additional_revenue is None
    assert "volume_maintained" in savings.limitations

    from_cac = calculate_marketing_savings(
        marketing_expenses=None,
        acquired=Decimal("40"),
        acquisition_cost=Decimal("100"),
        efficiency_ratio=Decimal("0.10"),
    )
    assert from_cac.direct_cost_savings == Decimal("400.00")

    volume = calculate_marketing_volume(
        acquired=Decimal("800"),
        efficiency_ratio=Decimal("0.10"),
        average_order_value=Decimal("3000"),
        gross_margin=Decimal("0.35"),
        aov_source="input",
    )
    assert volume.additional_revenue == Decimal("266666.67")
    assert volume.incremental_contribution == Decimal("93333.33")
    assert volume.direct_cost_savings is None

    with pytest.raises(DomainError):
        calculate_marketing_volume(
            acquired=Decimal("10"),
            efficiency_ratio=Decimal("1"),
            average_order_value=Decimal("10"),
            gross_margin=None,
            aov_source="input",
        )


def test_subscription_and_transactional_retention() -> None:
    retained = calculate_subscription_retention(
        monthly_recurring_revenue=Decimal("500000"),
        churn_rate=Decimal("0.08"),
        churn_reduction=Decimal("0.02"),
        gross_margin=None,
    )
    assert retained.additional_revenue == Decimal("10000.00")

    capped = calculate_subscription_retention(
        monthly_recurring_revenue=Decimal("1000"),
        churn_rate=Decimal("0.01"),
        churn_reduction=Decimal("0.02"),
        gross_margin=Decimal("0.50"),
    )
    assert capped.additional_revenue == Decimal("10.00")
    assert "churn_reduction_capped" in capped.limitations

    repeat = calculate_transactional_retention(
        eligible_customers=Decimal("100"),
        repeat_purchase_frequency=Decimal("2"),
        frequency_increase=Decimal("0.25"),
        average_order_value=Decimal("1000"),
        gross_margin=None,
        aov_source="input",
    )
    assert repeat.additional_revenue == Decimal("50000.00")


def test_automation_capacity_is_not_cash() -> None:
    result = calculate_automation(
        employees=Decimal("2"),
        monthly_hours=Decimal("20"),
        automatable_share=Decimal("0.30"),
        hourly_cost=Decimal("1500"),
        share_is_assumption=True,
    )
    assert result.recovered_capacity_value == Decimal("18000.00")
    assert result.direct_cost_savings is None
    assert result.additional_revenue is None
    assert result.incremental_contribution is None
    assert "recovered_capacity_not_cash" in result.limitations


def test_invalid_percentages_and_negative_counts_are_rejected() -> None:
    with pytest.raises(DomainError):
        calculate_aov_increase(
            transactions=Decimal("10"),
            average_order_value=Decimal("10"),
            coverage=Decimal("1.2"),
            increase_ratio=Decimal("0.1"),
            gross_margin=None,
            transactions_source="input",
            aov_source="input",
            coverage_is_assumption=False,
        )
    with pytest.raises(DomainError):
        calculate_reactivation(
            inactive_customers=Decimal("-1"),
            average_order_value=Decimal("10"),
            reactivation_rate=Decimal("0.1"),
            purchases_per_customer=Decimal("1"),
            campaign_cost_per_customer=None,
            gross_margin=None,
            aov_source="input",
        )


def test_discovery_keeps_revenue_and_savings_separate() -> None:
    result = analyze(
        profile(
            industry=Industry.ECOMMERCE,
            goal=BusinessGoal.INCREASE_REVENUE,
            financial=FinancialInputs(
                monthly_revenue=Decimal("2400000"),
                monthly_transactions=Decimal("800"),
                average_order_value=Decimal("3000"),
                gross_margin=Decimal("0.35"),
                monthly_fixed_operating_expenses=Decimal("100000"),
                monthly_marketing_expenses=Decimal("200000"),
            ),
            customers=CustomerInputs(
                inactive_customers=Decimal("1200"),
                monthly_leads=Decimal("20000"),
                lead_to_customer_conversion_rate=Decimal("0.04"),
                returning_customer_rate=Decimal("0.22"),
            ),
            existing_practices=practices(crm=True, business_analytics=True, referral_program=True),
        ),
        confirm_discrepancy=False,
        analysis_id="analysis-1",
        created_at=profile().created_at,
    )
    expense = _by_id(result, "expense_reduction")
    lower = _by_id(result, "marketing_lower_cac")
    higher = _by_id(result, "marketing_higher_volume")
    assert expense.estimated_direct_cost_savings == Decimal("5000.00")
    assert lower.estimated_direct_cost_savings == Decimal("20000.00")
    assert higher.estimated_additional_revenue == Decimal("266666.67")
    assert {lower.overlap_group, higher.overlap_group} == {"marketing_efficiency"}
    assert lower.overlap_policy == "mutually_exclusive"
    assert result.combination_policy.do_not_sum_revenue is True
    assert "referrals" not in {item.id for item in result.opportunities}
    retention = _by_id(result, "retention_transactional")
    assert retention.quantified is False
    assert retention.estimated_additional_revenue is None
    assert "returning_rate_is_not_retention" in retention.limitations


def test_returning_rate_alone_does_not_quantify_retention_or_reactivation() -> None:
    result = analyze(
        profile(
            financial=FinancialInputs(
                monthly_revenue=Decimal("1000"),
                monthly_transactions=Decimal("10"),
                average_order_value=Decimal("100"),
            ),
            customers=CustomerInputs(returning_customer_rate=Decimal("0.8")),
            goal=BusinessGoal.REDUCE_EXPENSES,
        ),
        confirm_discrepancy=False,
        analysis_id="analysis-2",
        created_at=profile().created_at,
    )
    ids = {item.id for item in result.opportunities}
    assert "reactivation" not in ids
    retention = _by_id(result, "retention_transactional")
    assert retention.quantified is False
    assert retention.estimated_additional_revenue is None


def test_appointment_questions_are_not_applied_to_ecommerce_without_data() -> None:
    result = analyze(
        profile(industry=Industry.ECOMMERCE, business_model=BusinessModel.PRODUCT),
        confirm_discrepancy=False,
        analysis_id="analysis-3",
        created_at=profile().created_at,
    )
    assert "appointment_recovery" not in {item.id for item in result.opportunities}


def test_confirmed_discrepancy_uses_entered_ticket_not_implied_revenue() -> None:
    result = analyze(
        profile(
            financial=FinancialInputs(
                monthly_revenue=Decimal("1000000"),
                monthly_transactions=Decimal("400"),
                average_order_value=Decimal("2000"),
                gross_margin=Decimal("0.50"),
            ),
            challenges=(Challenge.LOW_AVERAGE_ORDER,),
        ),
        confirm_discrepancy=True,
        analysis_id="analysis-4",
        created_at=profile().created_at,
    )
    assert result.baseline.gross_profit == money(Decimal("500000"))
    aov = _by_id(result, "aov_increase")
    assert aov.estimated_additional_revenue == Decimal("80000.00")
    assert "revenue_inputs_inconsistent" in aov.limitations


def test_unconfirmed_discrepancy_is_rejected() -> None:
    with pytest.raises(DomainError) as caught:
        analyze(
            profile(
                financial=FinancialInputs(
                    monthly_revenue=Decimal("1000000"),
                    monthly_transactions=Decimal("400"),
                    average_order_value=Decimal("2000"),
                )
            ),
            confirm_discrepancy=False,
            analysis_id="analysis-5",
            created_at=profile().created_at,
        )
    assert caught.value.code == "metric_discrepancy"


def test_subscription_churn_is_not_replaced_by_average_order_value() -> None:
    result = analyze(
        profile(
            industry=Industry.SUBSCRIPTION_BUSINESS,
            business_model=BusinessModel.SUBSCRIPTION,
            financial=FinancialInputs(average_order_value=Decimal("3000")),
            subscription=SubscriptionInputs(
                active_subscribers=Decimal("100"),
                monthly_churn_rate=Decimal("0.05"),
            ),
        ),
        confirm_discrepancy=False,
        analysis_id="analysis-6",
        created_at=profile().created_at,
    )
    card = _by_id(result, "retention_subscription")
    assert card.quantified is False
    assert "monthly_recurring_revenue" in card.missing_inputs


def test_automation_inputs_quantify_capacity_only() -> None:
    result = analyze(
        profile(
            goal=BusinessGoal.AUTOMATE_OPERATIONS,
            operations=OperationalInputs(
                manual_task_employees=Decimal("2"),
                monthly_hours_per_employee=Decimal("20"),
                hourly_employee_cost=Decimal("1500"),
            ),
            existing_practices=practices(automated_workflows=True),
        ),
        confirm_discrepancy=False,
        analysis_id="analysis-7",
        created_at=profile().created_at,
    )
    card = _by_id(result, "automation")
    assert card.recovered_capacity_value == Decimal("18000.00")
    assert card.estimated_direct_cost_savings is None
    assert card.estimated_incremental_contribution is None


def test_missing_appointment_fields_stay_qualitative() -> None:
    result = analyze(
        profile(
            industry=Industry.BEAUTY_SALON,
            appointments=AppointmentInputs(monthly_scheduled_appointments=Decimal("10")),
        ),
        confirm_discrepancy=False,
        analysis_id="analysis-8",
        created_at=profile().created_at,
    )
    card = _by_id(result, "appointment_recovery")
    assert card.quantified is False
    assert card.estimated_additional_revenue is None
    assert "no_show_rate" in card.missing_inputs
