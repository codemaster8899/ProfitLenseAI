from __future__ import annotations

from app.domain.models import (
    AppointmentInputs,
    CustomerInputs,
    FinancialInputs,
    OperationalInputs,
    Practices,
    Profile,
    SubscriptionInputs,
)
from app.schemas.profile import (
    AppointmentIn,
    CustomerIn,
    FinancialIn,
    OperationalIn,
    PracticesIn,
    ProfileIn,
    SubscriptionIn,
)


def to_financial(data: FinancialIn) -> FinancialInputs:
    return FinancialInputs(
        monthly_revenue=data.monthly_revenue,
        average_order_value=data.average_order_value,
        monthly_transactions=data.monthly_transactions,
        gross_margin=data.gross_margin,
        monthly_fixed_operating_expenses=data.monthly_fixed_operating_expenses,
        monthly_marketing_expenses=data.monthly_marketing_expenses,
        average_variable_cost_per_transaction=data.average_variable_cost_per_transaction,
        aov_eligible_coverage=data.aov_eligible_coverage,
    )


def to_customers(data: CustomerIn) -> CustomerInputs:
    return CustomerInputs(
        monthly_active_customers=data.monthly_active_customers,
        returning_customer_rate=data.returning_customer_rate,
        inactive_customers=data.inactive_customers,
        monthly_leads=data.monthly_leads,
        lead_to_customer_conversion_rate=data.lead_to_customer_conversion_rate,
        customer_acquisition_cost=data.customer_acquisition_cost,
        repeat_purchase_frequency=data.repeat_purchase_frequency,
        reactivation_cost_per_inactive_customer=data.reactivation_cost_per_inactive_customer,
    )


def to_appointments(data: AppointmentIn | None) -> AppointmentInputs | None:
    if data is None:
        return None
    return AppointmentInputs(
        monthly_scheduled_appointments=data.monthly_scheduled_appointments,
        average_appointment_value=data.average_appointment_value,
        no_show_rate=data.no_show_rate,
        missed_appointment_refill_rate=data.missed_appointment_refill_rate,
    )


def to_subscription(data: SubscriptionIn | None) -> SubscriptionInputs | None:
    if data is None:
        return None
    return SubscriptionInputs(
        monthly_recurring_revenue=data.monthly_recurring_revenue,
        active_subscribers=data.active_subscribers,
        monthly_churn_rate=data.monthly_churn_rate,
    )


def to_operations(data: OperationalIn) -> OperationalInputs:
    return OperationalInputs(
        manual_task_employees=data.manual_task_employees,
        monthly_hours_per_employee=data.monthly_hours_per_employee,
        automatable_share=data.automatable_share,
        hourly_employee_cost=data.hourly_employee_cost,
    )


def to_practices(data: PracticesIn) -> Practices:
    return Practices(
        crm=data.crm,
        loyalty_program=data.loyalty_program,
        referral_program=data.referral_program,
        automated_reminders=data.automated_reminders,
        email_or_messenger_marketing=data.email_or_messenger_marketing,
        upselling_or_cross_selling=data.upselling_or_cross_selling,
        customer_feedback=data.customer_feedback,
        business_analytics=data.business_analytics,
        ai_tools=data.ai_tools,
        automated_workflows=data.automated_workflows,
    )


def to_profile(data: ProfileIn) -> Profile:
    return Profile(
        id=data.id,
        business_name=data.business_name,
        industry=data.industry,
        business_model=data.business_model,
        employee_count=data.employee_count,
        currency=data.currency,
        business_goal=data.business_goal,
        financial=to_financial(data.financial),
        customers=to_customers(data.customers),
        appointments=to_appointments(data.appointments),
        subscription=to_subscription(data.subscription),
        operations=to_operations(data.operations),
        challenges=tuple(data.challenges),
        existing_practices=to_practices(data.existing_practices),
        description=data.description,
        fictional=data.fictional,
        created_at=data.created_at,
        updated_at=data.updated_at,
    )
