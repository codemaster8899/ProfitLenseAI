from __future__ import annotations

from decimal import Decimal

from app.domain.models import Baseline, Discrepancy, FinancialInputs
from app.domain.money import discrepancy_threshold, money
from app.domain.validate import validate_financial


def _source(original: Decimal | None, derived: bool) -> str:
    if derived:
        return "derived"
    if original is not None:
        return "input"
    return "missing"


def compute_baseline(financial: FinancialInputs) -> Baseline:
    validate_financial(financial)
    revenue = financial.monthly_revenue
    transactions = financial.monthly_transactions
    average_order = financial.average_order_value
    had_revenue = revenue is not None
    had_transactions = transactions is not None
    had_average_order = average_order is not None

    derived: list[str] = []
    notes: list[str] = []

    if sum((had_revenue, had_transactions, had_average_order)) == 2:
        if not had_revenue and transactions is not None and average_order is not None:
            revenue = money(transactions * average_order)
            derived.append("monthly_revenue")
            notes.extend(("derived_monthly_revenue", "rounded_derived_money"))
        elif not had_average_order and revenue is not None and transactions is not None:
            if transactions == 0:
                notes.append("cannot_derive_average_order_value")
            else:
                average_order = money(revenue / transactions)
                derived.append("average_order_value")
                notes.extend(("derived_average_order_value", "rounded_derived_money"))
        elif not had_transactions and revenue is not None and average_order is not None:
            if average_order == 0:
                notes.append("cannot_derive_monthly_transactions")
            else:
                transactions = money(revenue / average_order)
                derived.append("monthly_transactions")
                notes.extend(("derived_monthly_transactions", "rounded_derived_money"))

    implied_exact: Decimal | None = None
    if transactions is not None and average_order is not None:
        implied_exact = transactions * average_order

    discrepancy: Discrepancy | None = None
    if (
        had_revenue
        and had_transactions
        and had_average_order
        and revenue is not None
        and implied_exact is not None
        and abs(revenue - implied_exact) > discrepancy_threshold(revenue)
    ):
        discrepancy = Discrepancy(
            stated_monthly_revenue=revenue,
            implied_monthly_revenue=implied_exact,
            difference=abs(revenue - implied_exact),
        )
        notes.append("metric_discrepancy")

    gross_profit, gross_notes = _gross_profit(
        revenue=revenue,
        transactions=transactions,
        gross_margin=financial.gross_margin,
        variable_cost=financial.average_variable_cost_per_transaction,
    )
    notes.extend(gross_notes)
    operating_profit, operating_notes = _operating_profit(
        gross_profit=gross_profit,
        fixed=financial.monthly_fixed_operating_expenses,
        marketing=financial.monthly_marketing_expenses,
    )
    notes.extend(operating_notes)

    annualized = money(revenue * Decimal(12)) if revenue is not None else None
    implied_display = money(implied_exact) if implied_exact is not None else None

    return Baseline(
        monthly_revenue=revenue,
        monthly_transactions=transactions,
        average_order_value=average_order,
        revenue_source=_source(financial.monthly_revenue, "monthly_revenue" in derived),
        transactions_source=_source(
            financial.monthly_transactions,
            "monthly_transactions" in derived,
        ),
        aov_source=_source(financial.average_order_value, "average_order_value" in derived),
        derived_fields=tuple(derived),
        annualized_revenue=annualized,
        implied_monthly_revenue=implied_display,
        gross_profit=gross_profit,
        operating_profit=operating_profit,
        discrepancy=discrepancy,
        notes=tuple(notes),
    )


def _gross_profit(
    *,
    revenue: Decimal | None,
    transactions: Decimal | None,
    gross_margin: Decimal | None,
    variable_cost: Decimal | None,
) -> tuple[Decimal | None, tuple[str, ...]]:
    if revenue is None:
        return None, ()
    if gross_margin is not None:
        notes: list[str] = []
        if variable_cost is not None:
            notes.append("variable_cost_ignored_when_margin_present")
        return money(revenue * gross_margin), tuple(notes)
    if variable_cost is not None and transactions is not None:
        return money(revenue - (variable_cost * transactions)), ("gross_profit_from_variable_cost",)
    return None, ()


def _operating_profit(
    *,
    gross_profit: Decimal | None,
    fixed: Decimal | None,
    marketing: Decimal | None,
) -> tuple[Decimal | None, tuple[str, ...]]:
    if gross_profit is None or (fixed is None and marketing is None):
        return None, ()
    total = gross_profit
    notes: list[str] = []
    if fixed is not None:
        total -= fixed
        notes.append("operating_profit_includes_fixed")
    if marketing is not None:
        total -= marketing
        notes.append("operating_profit_includes_marketing")
    return money(total), tuple(notes)
