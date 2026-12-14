from decimal import Decimal

import pytest
from app.domain.errors import DomainError
from app.domain.financial.baseline import compute_baseline
from app.domain.models import FinancialInputs
from app.domain.money import money
from app.domain.validate import validate_financial


def test_derives_average_order_value_and_rounds_half_up() -> None:
    baseline = compute_baseline(
        FinancialInputs(monthly_revenue=Decimal("2"), monthly_transactions=Decimal("3"))
    )
    assert baseline.average_order_value == Decimal("0.67")
    assert baseline.derived_fields == ("average_order_value",)
    assert "derived_average_order_value" in baseline.notes
    assert baseline.aov_source == "derived"
    assert baseline.discrepancy is None


def test_derives_revenue_and_transactions() -> None:
    from_pair = compute_baseline(
        FinancialInputs(monthly_transactions=Decimal("4"), average_order_value=Decimal("10"))
    )
    assert from_pair.monthly_revenue == Decimal("40.00")
    assert from_pair.revenue_source == "derived"
    assert from_pair.annualized_revenue == Decimal("480.00")

    transactions = compute_baseline(
        FinancialInputs(monthly_revenue=Decimal("10"), average_order_value=Decimal("4"))
    )
    assert transactions.monthly_transactions == Decimal("2.50")
    assert transactions.transactions_source == "derived"


def test_does_not_divide_by_zero() -> None:
    no_transactions = compute_baseline(
        FinancialInputs(monthly_revenue=Decimal("500"), monthly_transactions=Decimal("0"))
    )
    assert no_transactions.average_order_value is None
    assert "cannot_derive_average_order_value" in no_transactions.notes

    free_orders = compute_baseline(
        FinancialInputs(monthly_revenue=Decimal("500"), average_order_value=Decimal("0"))
    )
    assert free_orders.monthly_transactions is None
    assert "cannot_derive_monthly_transactions" in free_orders.notes


def test_exact_trio_has_no_discrepancy() -> None:
    baseline = compute_baseline(
        FinancialInputs(
            monthly_revenue=Decimal("1000000"),
            monthly_transactions=Decimal("400"),
            average_order_value=Decimal("2500"),
        )
    )
    assert baseline.discrepancy is None
    assert baseline.implied_monthly_revenue == Decimal("1000000.00")
    assert baseline.derived_fields == ()


def test_cent_scale_gap_is_not_a_discrepancy_but_a_large_gap_is() -> None:
    close = compute_baseline(
        FinancialInputs(
            monthly_revenue=Decimal("1000000"),
            monthly_transactions=Decimal("400"),
            average_order_value=Decimal("2500.01"),
        )
    )
    assert close.discrepancy is None

    conflict = compute_baseline(
        FinancialInputs(
            monthly_revenue=Decimal("1000000"),
            monthly_transactions=Decimal("400"),
            average_order_value=Decimal("2000"),
        )
    )
    assert conflict.discrepancy is not None
    assert conflict.monthly_revenue == Decimal("1000000")
    assert conflict.discrepancy.implied_monthly_revenue == Decimal("800000")
    assert "metric_discrepancy" in conflict.notes


def test_small_business_threshold_flags_a_real_gap() -> None:
    conflict = compute_baseline(
        FinancialInputs(
            monthly_revenue=Decimal("10000"),
            monthly_transactions=Decimal("10"),
            average_order_value=Decimal("900"),
        )
    )
    assert conflict.discrepancy is not None


def test_gross_profit_uses_margin_and_does_not_subtract_variable_cost_again() -> None:
    baseline = compute_baseline(
        FinancialInputs(
            monthly_revenue=Decimal("1000"),
            gross_margin=Decimal("0.40"),
            average_variable_cost_per_transaction=Decimal("10"),
            monthly_transactions=Decimal("5"),
        )
    )
    assert baseline.gross_profit == Decimal("400.00")
    assert "variable_cost_ignored_when_margin_present" in baseline.notes


def test_gross_profit_can_be_built_from_variable_cost_and_can_be_negative() -> None:
    baseline = compute_baseline(
        FinancialInputs(
            monthly_revenue=Decimal("100"),
            monthly_transactions=Decimal("4"),
            average_variable_cost_per_transaction=Decimal("40"),
        )
    )
    assert baseline.gross_profit == Decimal("-60.00")
    assert "gross_profit_from_variable_cost" in baseline.notes
    assert baseline.operating_profit is None


def test_operating_profit_subtracts_only_known_costs() -> None:
    marketing_only = compute_baseline(
        FinancialInputs(
            monthly_revenue=Decimal("1000000"),
            gross_margin=Decimal("0.60"),
            monthly_marketing_expenses=Decimal("80000"),
        )
    )
    assert marketing_only.gross_profit == Decimal("600000.00")
    assert marketing_only.operating_profit == Decimal("520000.00")
    assert marketing_only.notes.count("operating_profit_includes_marketing") == 1
    assert "operating_profit_includes_fixed" not in marketing_only.notes

    both = compute_baseline(
        FinancialInputs(
            monthly_revenue=Decimal("1000"),
            gross_margin=Decimal("0.50"),
            monthly_fixed_operating_expenses=Decimal("100"),
            monthly_marketing_expenses=Decimal("50"),
        )
    )
    assert both.operating_profit == Decimal("350.00")


def test_zero_is_not_missing() -> None:
    baseline = compute_baseline(
        FinancialInputs(
            monthly_revenue=Decimal("0"),
            monthly_transactions=Decimal("0"),
            average_order_value=Decimal("0"),
            gross_margin=Decimal("0"),
            monthly_fixed_operating_expenses=Decimal("0"),
        )
    )
    assert baseline.monthly_revenue == Decimal("0")
    assert baseline.gross_profit == Decimal("0.00")
    assert baseline.operating_profit == Decimal("0.00")
    assert baseline.discrepancy is None


def test_missing_inputs_stay_missing() -> None:
    baseline = compute_baseline(FinancialInputs())
    assert baseline.monthly_revenue is None
    assert baseline.annualized_revenue is None
    assert baseline.gross_profit is None
    assert baseline.notes == ()


def test_rejects_negative_nan_infinity_and_invalid_ratios() -> None:
    with pytest.raises(DomainError) as negative:
        validate_financial(FinancialInputs(monthly_revenue=Decimal("-1")))
    assert negative.value.code == "negative_amount"

    with pytest.raises(DomainError) as nan:
        validate_financial(FinancialInputs(monthly_revenue=Decimal("NaN")))
    assert nan.value.code == "not_finite"

    with pytest.raises(DomainError) as infinite:
        validate_financial(FinancialInputs(gross_margin=Decimal("Infinity")))
    assert infinite.value.code == "not_finite"

    with pytest.raises(DomainError) as ratio:
        validate_financial(FinancialInputs(gross_margin=Decimal("1.01")))
    assert ratio.value.code == "invalid_ratio"

    validate_financial(FinancialInputs(gross_margin=Decimal("1")))


def test_money_rounding_half_up() -> None:
    assert money(Decimal("1.005")) == Decimal("1.01")
    assert money(Decimal("1.004")) == Decimal("1.00")
    assert money(Decimal("2") / Decimal("3")) == Decimal("0.67")
