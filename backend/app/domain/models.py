from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal

from app.domain.enums import (
    BusinessGoal,
    BusinessModel,
    Challenge,
    Currency,
    EmployeeRange,
    Industry,
)


@dataclass(frozen=True, slots=True)
class Assumption:
    key: str
    value: str
    unit: str


@dataclass(frozen=True, slots=True)
class Step:
    key: str
    value: str
    unit: str
    source: str


@dataclass(frozen=True, slots=True)
class FinancialInputs:
    monthly_revenue: Decimal | None = None
    average_order_value: Decimal | None = None
    monthly_transactions: Decimal | None = None
    gross_margin: Decimal | None = None
    monthly_fixed_operating_expenses: Decimal | None = None
    monthly_marketing_expenses: Decimal | None = None
    average_variable_cost_per_transaction: Decimal | None = None
    aov_eligible_coverage: Decimal | None = None


@dataclass(frozen=True, slots=True)
class CustomerInputs:
    monthly_active_customers: Decimal | None = None
    returning_customer_rate: Decimal | None = None
    inactive_customers: Decimal | None = None
    monthly_leads: Decimal | None = None
    lead_to_customer_conversion_rate: Decimal | None = None
    customer_acquisition_cost: Decimal | None = None
    repeat_purchase_frequency: Decimal | None = None
    reactivation_cost_per_inactive_customer: Decimal | None = None


@dataclass(frozen=True, slots=True)
class AppointmentInputs:
    monthly_scheduled_appointments: Decimal | None = None
    average_appointment_value: Decimal | None = None
    no_show_rate: Decimal | None = None
    missed_appointment_refill_rate: Decimal | None = None


@dataclass(frozen=True, slots=True)
class SubscriptionInputs:
    monthly_recurring_revenue: Decimal | None = None
    active_subscribers: Decimal | None = None
    monthly_churn_rate: Decimal | None = None


@dataclass(frozen=True, slots=True)
class OperationalInputs:
    manual_task_employees: Decimal | None = None
    monthly_hours_per_employee: Decimal | None = None
    automatable_share: Decimal | None = None
    hourly_employee_cost: Decimal | None = None


@dataclass(frozen=True, slots=True)
class Practices:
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


@dataclass(frozen=True, slots=True)
class Profile:
    id: str
    business_name: str | None
    industry: Industry
    business_model: BusinessModel
    employee_count: EmployeeRange
    currency: Currency
    business_goal: BusinessGoal
    financial: FinancialInputs
    customers: CustomerInputs
    appointments: AppointmentInputs | None
    subscription: SubscriptionInputs | None
    operations: OperationalInputs
    challenges: tuple[Challenge, ...]
    existing_practices: Practices
    description: str | None
    fictional: bool
    created_at: datetime
    updated_at: datetime


@dataclass(frozen=True, slots=True)
class Discrepancy:
    stated_monthly_revenue: Decimal
    implied_monthly_revenue: Decimal
    difference: Decimal


@dataclass(frozen=True, slots=True)
class Baseline:
    monthly_revenue: Decimal | None
    monthly_transactions: Decimal | None
    average_order_value: Decimal | None
    revenue_source: str
    transactions_source: str
    aov_source: str
    derived_fields: tuple[str, ...]
    annualized_revenue: Decimal | None
    implied_monthly_revenue: Decimal | None
    gross_profit: Decimal | None
    operating_profit: Decimal | None
    discrepancy: Discrepancy | None
    notes: tuple[str, ...]


@dataclass(frozen=True, slots=True)
class Opportunity:
    id: str
    category: str
    applicability: str
    quantified: bool
    structural: bool
    effort: str
    priority: int
    priority_labels: tuple[str, ...]
    relevance_reasons: tuple[str, ...]
    required_inputs: tuple[str, ...]
    available_inputs: tuple[str, ...]
    missing_inputs: tuple[str, ...]
    calculation_method: str
    assumptions: tuple[Assumption, ...]
    steps: tuple[Step, ...]
    limitations: tuple[str, ...]
    estimated_additional_revenue: Decimal | None
    estimated_direct_cost_savings: Decimal | None
    estimated_incremental_contribution: Decimal | None
    recovered_capacity_value: Decimal | None
    overlap_group: str | None
    overlap_policy: str | None


@dataclass(frozen=True, slots=True)
class Completeness:
    ratio: Decimal
    filled: int
    applicable: int
    missing_fields: tuple[str, ...]


@dataclass(frozen=True, slots=True)
class Readiness:
    score: int | None
    yes_count: int
    answered: int
    basis: str
    explanation: str


@dataclass(frozen=True, slots=True)
class CombinationPolicy:
    do_not_sum_revenue: bool
    mutually_exclusive: tuple[tuple[str, str], ...]
    compatible_savings: tuple[str, ...]
    note: str


@dataclass(frozen=True, slots=True)
class Analysis:
    id: str
    business_profile_id: str
    baseline: Baseline
    opportunities: tuple[Opportunity, ...]
    data_completeness: Completeness
    assessment_score: Readiness
    status: str
    combination_policy: CombinationPolicy
    narrative_source: str
    engine_version: str
    created_at: datetime
