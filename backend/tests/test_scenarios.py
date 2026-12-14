from decimal import Decimal

from app.domain.enums import Industry
from app.domain.models import (
    AppointmentInputs,
    CustomerInputs,
    FinancialInputs,
    OperationalInputs,
    SubscriptionInputs,
)
from app.domain.scenarios.combine import project_scenario
from app.domain.scenarios.presets import adjustments_for_preset

from tests.factory import money, profile


def _salon():
    return profile(
        industry=Industry.BEAUTY_SALON,
        financial=FinancialInputs(
            monthly_revenue=money(1_000_000),
            average_order_value=money(2500),
            monthly_transactions=money(400),
            gross_margin=Decimal("0.60"),
            monthly_marketing_expenses=money(80_000),
        ),
        customers=CustomerInputs(
            inactive_customers=money(260),
            returning_customer_rate=Decimal("0.35"),
        ),
        appointments=AppointmentInputs(
            monthly_scheduled_appointments=money(450),
            no_show_rate=Decimal("0.08"),
        ),
    )


def test_single_aov_matches_phase1_and_annualizes() -> None:
    result = project_scenario(_salon(), ("aov_increase",), adjustments_for_preset("balanced"))
    assert result.combined is True
    assert result.additional_monthly_revenue == money("100000.00")
    assert result.projected_monthly_revenue == money("1100000.00")
    assert result.incremental_gross_profit == money("60000.00")
    assert result.annualized_run_rate == money("13200000.00")
    assert result.twelve_month_cumulative_additional == money("1200000.00")


def test_aov_and_reactivation_price_extra_purchases_at_the_lifted_order() -> None:
    result = project_scenario(
        _salon(),
        ("aov_increase", "reactivation"),
        adjustments_for_preset("balanced", confirm_distinct_groups=True),
    )
    reactivation = next(line for line in result.lines if line.opportunity_id == "reactivation")
    assert reactivation.additional_revenue == money("107250.00")
    assert result.additional_monthly_revenue == money("207250.00")
    assert result.incremental_contribution is None


def test_overlapping_demand_is_not_summed_until_the_user_confirms() -> None:
    result = project_scenario(
        _salon(),
        ("aov_increase", "reactivation", "appointment_recovery"),
        adjustments_for_preset("balanced"),
    )
    assert result.combined is True
    assert result.additional_monthly_revenue == money("100000.00")
    assert any(line.exclusion_reason == "demand_groups_not_confirmed" for line in result.lines)


def test_conversion_and_marketing_volume_share_the_lead_pool() -> None:
    business = profile(
        financial=FinancialInputs(
            monthly_revenue=money(2_400_000),
            average_order_value=money(3000),
            monthly_transactions=money(800),
            gross_margin=Decimal("0.35"),
            monthly_marketing_expenses=money(200_000),
        ),
        customers=CustomerInputs(
            monthly_leads=money(20_000),
            lead_to_customer_conversion_rate=Decimal("0.04"),
        ),
    )
    result = project_scenario(
        business,
        ("conversion", "marketing_higher_volume"),
        adjustments_for_preset("balanced"),
    )
    excluded = next(
        line for line in result.lines if line.opportunity_id == "marketing_higher_volume"
    )
    assert excluded.exclusion_reason == "shared_or_exclusive_marketing"
    assert result.additional_monthly_revenue == money("600000.00")


def test_capacity_caps_recovered_appointments() -> None:
    adjustments = adjustments_for_preset("balanced", capacity_appointments=Decimal("9"))
    result = project_scenario(_salon(), ("appointment_recovery",), adjustments)
    line = result.lines[0]
    assert line.additional_revenue == money("22500.00")


def test_gradual_ramp_is_not_the_annualized_run_rate() -> None:
    result = project_scenario(
        _salon(),
        ("aov_increase",),
        adjustments_for_preset("balanced", ramp_months=3),
    )
    assert result.monthly_projected_revenue[0] == money("1033333.33")
    assert result.monthly_projected_revenue[2] == money("1100000.00")
    assert result.annualized_run_rate == money("13200000.00")
    assert result.twelve_month_cumulative_additional == money("1100000.00")


def test_expense_savings_stay_out_of_revenue() -> None:
    business = profile(
        financial=FinancialInputs(
            monthly_revenue=money(100_000),
            average_order_value=money(100),
            monthly_transactions=money(1000),
            gross_margin=Decimal("0.5"),
            monthly_fixed_operating_expenses=money(40_000),
        )
    )
    result = project_scenario(business, ("expense_reduction",), adjustments_for_preset("balanced"))
    assert result.additional_monthly_revenue is None
    assert result.direct_monthly_savings == money("2000.00")
    assert result.projected_monthly_revenue == money("100000.00")


def test_missing_margin_does_not_invent_profit() -> None:
    business = profile(
        financial=FinancialInputs(
            monthly_revenue=money(100_000),
            average_order_value=money(100),
            monthly_transactions=money(1000),
        )
    )
    result = project_scenario(business, ("aov_increase",), adjustments_for_preset("conservative"))
    assert result.additional_monthly_revenue == money("5000.00")
    assert result.incremental_gross_profit is None
    assert result.incremental_contribution is None


def test_subscription_retention_is_not_priced_as_an_order() -> None:
    business = profile(
        financial=FinancialInputs(gross_margin=Decimal("0.70")),
        subscription=SubscriptionInputs(
            monthly_recurring_revenue=money(500_000),
            monthly_churn_rate=Decimal("0.08"),
        ),
    )
    result = project_scenario(
        business,
        ("retention_subscription",),
        adjustments_for_preset("balanced"),
    )
    assert result.additional_monthly_revenue == money("10000.00")
    assert result.incremental_contribution == money("7000.00")


def test_automation_capacity_is_not_cash() -> None:
    business = profile(
        operations=OperationalInputs(
            manual_task_employees=money(2),
            monthly_hours_per_employee=money(20),
            hourly_employee_cost=money(1500),
        )
    )
    result = project_scenario(business, ("automation",), adjustments_for_preset("balanced"))
    assert result.recovered_capacity == money("18000.00")
    assert result.additional_monthly_revenue is None
    assert result.direct_monthly_savings is None
