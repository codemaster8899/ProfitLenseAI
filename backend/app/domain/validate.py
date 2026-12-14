from __future__ import annotations

from decimal import Decimal

from app.domain.models import (
    AppointmentInputs,
    CustomerInputs,
    FinancialInputs,
    OperationalInputs,
    Profile,
    SubscriptionInputs,
)
from app.domain.money import ensure_count, ensure_money, ensure_ratio


def _money(value: Decimal | None, field: str) -> None:
    if value is not None:
        ensure_money(value, field=field)


def _count(value: Decimal | None, field: str) -> None:
    if value is not None:
        ensure_count(value, field=field)


def _ratio(value: Decimal | None, field: str) -> None:
    if value is not None:
        ensure_ratio(value, field=field)


def validate_financial(financial: FinancialInputs) -> None:
    _money(financial.monthly_revenue, "monthly_revenue")
    _money(financial.average_order_value, "average_order_value")
    _count(financial.monthly_transactions, "monthly_transactions")
    _ratio(financial.gross_margin, "gross_margin")
    _money(financial.monthly_fixed_operating_expenses, "monthly_fixed_operating_expenses")
    _money(financial.monthly_marketing_expenses, "monthly_marketing_expenses")
    _money(
        financial.average_variable_cost_per_transaction,
        "average_variable_cost_per_transaction",
    )
    _ratio(financial.aov_eligible_coverage, "aov_eligible_coverage")


def validate_customers(customers: CustomerInputs) -> None:
    _count(customers.monthly_active_customers, "monthly_active_customers")
    _ratio(customers.returning_customer_rate, "returning_customer_rate")
    _count(customers.inactive_customers, "inactive_customers")
    _count(customers.monthly_leads, "monthly_leads")
    _ratio(customers.lead_to_customer_conversion_rate, "lead_to_customer_conversion_rate")
    _money(customers.customer_acquisition_cost, "customer_acquisition_cost")
    _count(customers.repeat_purchase_frequency, "repeat_purchase_frequency")
    _money(
        customers.reactivation_cost_per_inactive_customer,
        "reactivation_cost_per_inactive_customer",
    )


def validate_appointments(appointments: AppointmentInputs | None) -> None:
    if appointments is None:
        return
    _count(appointments.monthly_scheduled_appointments, "monthly_scheduled_appointments")
    _money(appointments.average_appointment_value, "average_appointment_value")
    _ratio(appointments.no_show_rate, "no_show_rate")
    _ratio(appointments.missed_appointment_refill_rate, "missed_appointment_refill_rate")


def validate_subscription(subscription: SubscriptionInputs | None) -> None:
    if subscription is None:
        return
    _money(subscription.monthly_recurring_revenue, "monthly_recurring_revenue")
    _count(subscription.active_subscribers, "active_subscribers")
    _ratio(subscription.monthly_churn_rate, "monthly_churn_rate")


def validate_operations(operations: OperationalInputs) -> None:
    _count(operations.manual_task_employees, "manual_task_employees")
    _count(operations.monthly_hours_per_employee, "monthly_hours_per_employee")
    _ratio(operations.automatable_share, "automatable_share")
    _money(operations.hourly_employee_cost, "hourly_employee_cost")


def validate_profile(profile: Profile) -> None:
    if profile.description is not None and len(profile.description) > 500:
        from app.domain.errors import DomainError

        raise DomainError(
            "description_too_long",
            message_key="errors.description_too_long",
            details={"field": "description"},
        )
    validate_financial(profile.financial)
    validate_customers(profile.customers)
    validate_appointments(profile.appointments)
    validate_subscription(profile.subscription)
    validate_operations(profile.operations)
