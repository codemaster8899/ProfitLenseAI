from decimal import Decimal

from app.domain.analyze import analyze
from app.domain.enums import (
    BusinessGoal,
    BusinessModel,
    Challenge,
    EmployeeRange,
    Industry,
)
from app.domain.models import (
    AppointmentInputs,
    CustomerInputs,
    FinancialInputs,
    SubscriptionInputs,
)

from tests.factory import practices, profile


def _analyze(business):
    return analyze(
        business,
        confirm_discrepancy=False,
        analysis_id="ranked",
        created_at=business.created_at,
    )


def test_beauty_salon_priority_labels_and_completeness() -> None:
    result = _analyze(
        profile(
            profile_id="demo-beauty",
            business_name="Ателье «Луна»",
            fictional=True,
            industry=Industry.BEAUTY_SALON,
            business_model=BusinessModel.SERVICE,
            employee_count=EmployeeRange.SIX_TO_FIFTEEN,
            goal=BusinessGoal.INCREASE_PROFIT,
            financial=FinancialInputs(
                monthly_revenue=Decimal("1000000"),
                monthly_transactions=Decimal("400"),
                average_order_value=Decimal("2500"),
                gross_margin=Decimal("0.60"),
                monthly_marketing_expenses=Decimal("80000"),
            ),
            customers=CustomerInputs(
                returning_customer_rate=Decimal("0.35"),
                inactive_customers=Decimal("260"),
            ),
            appointments=AppointmentInputs(
                monthly_scheduled_appointments=Decimal("450"),
                no_show_rate=Decimal("0.08"),
            ),
            challenges=(
                Challenge.LOW_AVERAGE_ORDER,
                Challenge.CANCELLATIONS_AND_NO_SHOWS,
                Challenge.RETENTION_DIFFICULTY,
                Challenge.HIGH_ADVERTISING_COST,
            ),
            existing_practices=practices(
                crm=True,
                email_or_messenger_marketing=True,
                customer_feedback=True,
            ),
        )
    )
    ranked = [(item.id, item.priority, item.priority_labels) for item in result.opportunities]
    assert ranked == [
        ("aov_increase", 130, ("quick_result", "high_potential")),
        ("appointment_recovery", 120, ("quick_result",)),
        ("marketing_lower_cac", 100, ()),
        ("reactivation", 90, ("high_potential",)),
        ("retention_transactional", 35, ("needs_data", "strategic")),
        ("expense_reduction", 10, ("needs_data", "strategic")),
        ("referrals", 10, ("needs_data", "strategic")),
        ("automation", 0, ("needs_data", "strategic")),
    ]
    assert result.data_completeness.filled == 19
    assert result.data_completeness.applicable == 27
    assert result.data_completeness.ratio == Decimal("0.7037")
    assert result.status == "partial"
    assert result.assessment_score.score == 30
    assert result.assessment_score.basis == "practices"
    assert result.assessment_score.explanation == "practices_not_financial_health"
    assert result.narrative_source == "rules"
    aov = result.opportunities[0]
    assert "do_not_sum_with_other_revenue" in aov.limitations
    assert "illustrative_assumption" in aov.limitations


def test_ecommerce_status_can_be_complete_without_a_combined_total() -> None:
    result = _analyze(
        profile(
            industry=Industry.ECOMMERCE,
            business_model=BusinessModel.PRODUCT,
            goal=BusinessGoal.INCREASE_REVENUE,
            financial=FinancialInputs(
                monthly_revenue=Decimal("2400000"),
                monthly_transactions=Decimal("800"),
                average_order_value=Decimal("3000"),
                gross_margin=Decimal("0.35"),
                monthly_marketing_expenses=Decimal("200000"),
                monthly_fixed_operating_expenses=Decimal("300000"),
                average_variable_cost_per_transaction=Decimal("10"),
            ),
            customers=CustomerInputs(
                monthly_active_customers=Decimal("500"),
                returning_customer_rate=Decimal("0.2"),
                inactive_customers=Decimal("1200"),
                monthly_leads=Decimal("20000"),
                lead_to_customer_conversion_rate=Decimal("0.04"),
                customer_acquisition_cost=Decimal("250"),
            ),
            existing_practices=practices(
                crm=True,
                loyalty_program=True,
                referral_program=True,
                automated_reminders=True,
                email_or_messenger_marketing=True,
                upselling_or_cross_selling=True,
                customer_feedback=True,
                business_analytics=True,
                ai_tools=True,
                automated_workflows=True,
            ),
        )
    )
    assert result.data_completeness.filled == result.data_completeness.applicable
    assert result.status == "complete"
    assert result.combination_policy.note == "separate_until_phase_2"
    assert not hasattr(result, "combined_total")


def test_coffee_shop_is_not_treated_as_an_appointment_business() -> None:
    result = _analyze(
        profile(
            industry=Industry.RESTAURANT_CAFE,
            business_model=BusinessModel.SERVICE,
            goal=BusinessGoal.INCREASE_REVENUE,
            financial=FinancialInputs(
                monthly_revenue=Decimal("1200000"),
                monthly_transactions=Decimal("3000"),
                average_order_value=Decimal("400"),
                gross_margin=Decimal("0.65"),
                monthly_marketing_expenses=Decimal("40000"),
            ),
            customers=CustomerInputs(returning_customer_rate=Decimal("0.45")),
            challenges=(Challenge.LOW_AVERAGE_ORDER, Challenge.NOT_ENOUGH_NEW_CUSTOMERS),
        )
    )
    ids = [item.id for item in result.opportunities]
    assert "appointment_recovery" not in ids
    aov = next(item for item in result.opportunities if item.id == "aov_increase")
    assert aov.estimated_additional_revenue == Decimal("120000.00")
    assert result.data_completeness.applicable == 23
    assert result.data_completeness.filled == 16
    assert result.data_completeness.ratio == Decimal("0.6957")


def test_subscription_profile_exposes_churn_and_not_transaction_math() -> None:
    result = _analyze(
        profile(
            industry=Industry.SUBSCRIPTION_BUSINESS,
            business_model=BusinessModel.SUBSCRIPTION,
            goal=BusinessGoal.IMPROVE_RETENTION,
            financial=FinancialInputs(gross_margin=Decimal("0.70")),
            subscription=SubscriptionInputs(
                monthly_recurring_revenue=Decimal("500000"),
                active_subscribers=Decimal("800"),
                monthly_churn_rate=Decimal("0.08"),
            ),
        )
    )
    card = next(item for item in result.opportunities if item.id == "retention_subscription")
    assert card.estimated_additional_revenue == Decimal("10000.00")
    assert card.estimated_incremental_contribution == Decimal("7000.00")
    assert result.data_completeness.applicable == 26
