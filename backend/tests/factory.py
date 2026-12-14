from __future__ import annotations

from datetime import UTC, datetime
from decimal import Decimal

from app.domain.enums import (
    BusinessGoal,
    BusinessModel,
    Challenge,
    Currency,
    EmployeeRange,
    Industry,
)
from app.domain.models import (
    AppointmentInputs,
    CustomerInputs,
    FinancialInputs,
    OperationalInputs,
    Practices,
    Profile,
    SubscriptionInputs,
)
from app.domain.scoring import PRACTICE_FIELDS


def practices(**overrides: bool) -> Practices:
    values = dict.fromkeys(PRACTICE_FIELDS, False)
    values.update(overrides)
    return Practices(**values)


def profile(
    *,
    financial: FinancialInputs | None = None,
    customers: CustomerInputs | None = None,
    appointments: AppointmentInputs | None = None,
    subscription: SubscriptionInputs | None = None,
    operations: OperationalInputs | None = None,
    existing_practices: Practices | None = None,
    challenges: tuple[Challenge, ...] = (),
    industry: Industry = Industry.RETAIL,
    business_model: BusinessModel = BusinessModel.PRODUCT,
    employee_count: EmployeeRange = EmployeeRange.SOLO,
    goal: BusinessGoal = BusinessGoal.INCREASE_REVENUE,
    currency: Currency = Currency.RUB,
    business_name: str | None = None,
    fictional: bool = False,
    profile_id: str = "profile-1",
) -> Profile:
    now = datetime(2026, 1, 15, 9, 0, tzinfo=UTC)
    return Profile(
        id=profile_id,
        business_name=business_name,
        industry=industry,
        business_model=business_model,
        employee_count=employee_count,
        currency=currency,
        business_goal=goal,
        financial=financial or FinancialInputs(),
        customers=customers or CustomerInputs(),
        appointments=appointments,
        subscription=subscription,
        operations=operations or OperationalInputs(),
        challenges=challenges,
        existing_practices=existing_practices or practices(),
        description=None,
        fictional=fictional,
        created_at=now,
        updated_at=now,
    )


def money(value: str | int) -> Decimal:
    return Decimal(str(value))
