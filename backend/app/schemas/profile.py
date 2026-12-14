from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.domain.enums import (
    BusinessGoal,
    BusinessModel,
    Challenge,
    Currency,
    EmployeeRange,
    Industry,
)
from app.schemas.decimals import OptionalCount, OptionalMoney, OptionalRatio


class FinancialIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    monthly_revenue: OptionalMoney = None
    average_order_value: OptionalMoney = None
    monthly_transactions: OptionalCount = None
    gross_margin: OptionalRatio = None
    monthly_fixed_operating_expenses: OptionalMoney = None
    monthly_marketing_expenses: OptionalMoney = None
    average_variable_cost_per_transaction: OptionalMoney = None
    aov_eligible_coverage: OptionalRatio = None


class CustomerIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    monthly_active_customers: OptionalCount = None
    returning_customer_rate: OptionalRatio = None
    inactive_customers: OptionalCount = None
    monthly_leads: OptionalCount = None
    lead_to_customer_conversion_rate: OptionalRatio = None
    customer_acquisition_cost: OptionalMoney = None
    repeat_purchase_frequency: OptionalCount = None
    reactivation_cost_per_inactive_customer: OptionalMoney = None


class AppointmentIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    monthly_scheduled_appointments: OptionalCount = None
    average_appointment_value: OptionalMoney = None
    no_show_rate: OptionalRatio = None
    missed_appointment_refill_rate: OptionalRatio = None


class SubscriptionIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    monthly_recurring_revenue: OptionalMoney = None
    active_subscribers: OptionalCount = None
    monthly_churn_rate: OptionalRatio = None


class OperationalIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    manual_task_employees: OptionalCount = None
    monthly_hours_per_employee: OptionalCount = None
    automatable_share: OptionalRatio = None
    hourly_employee_cost: OptionalMoney = None


class PracticesIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    crm: bool
    loyalty_program: bool
    referral_program: bool
    automated_reminders: bool
    email_or_messenger_marketing: bool
    upselling_or_cross_selling: bool
    customer_feedback: bool
    business_analytics: bool
    ai_tools: bool
    automated_workflows: bool


class ProfileIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(pattern=r"^[A-Za-z0-9_-]{1,64}$")
    business_name: str | None = Field(default=None, max_length=120)
    industry: Industry
    business_model: BusinessModel
    employee_count: EmployeeRange
    currency: Currency
    business_goal: BusinessGoal
    financial: FinancialIn = Field(default_factory=FinancialIn)
    customers: CustomerIn = Field(default_factory=CustomerIn)
    appointments: AppointmentIn | None = None
    subscription: SubscriptionIn | None = None
    operations: OperationalIn = Field(default_factory=OperationalIn)
    challenges: list[Challenge] = Field(default_factory=list, max_length=11)
    existing_practices: PracticesIn
    description: str | None = Field(default=None, max_length=500)
    fictional: bool = False
    created_at: datetime
    updated_at: datetime

    @field_validator("business_name", "description", mode="before")
    @classmethod
    def blank_to_none(cls, value: object) -> object:
        if isinstance(value, str):
            stripped = value.strip()
            return stripped or None
        return value

    @field_validator("created_at", "updated_at")
    @classmethod
    def require_timezone(cls, value: datetime) -> datetime:
        if value.tzinfo is None:
            raise ValueError("timezone required")
        return value

    @field_validator("challenges")
    @classmethod
    def unique_challenges(cls, value: list[Challenge]) -> list[Challenge]:
        if len(value) != len(set(value)):
            raise ValueError("duplicate challenge")
        return value


class AnalysisRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    profile: ProfileIn
    confirm_metric_discrepancy: bool = False


class BaselineRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    financial: FinancialIn
