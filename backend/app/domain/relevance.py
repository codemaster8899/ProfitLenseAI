from __future__ import annotations

from app.domain.enums import APPOINTMENT_INDUSTRIES, BusinessModel, Industry
from app.domain.models import Profile


def appointment_relevant(profile: Profile) -> bool:
    if profile.industry in APPOINTMENT_INDUSTRIES:
        return True
    appointments = profile.appointments
    if appointments is None:
        return False
    return any(
        value is not None
        for value in (
            appointments.monthly_scheduled_appointments,
            appointments.average_appointment_value,
            appointments.no_show_rate,
            appointments.missed_appointment_refill_rate,
        )
    )


def subscription_relevant(profile: Profile) -> bool:
    if profile.business_model in {BusinessModel.SUBSCRIPTION, BusinessModel.MIXED}:
        return True
    if profile.industry == Industry.SUBSCRIPTION_BUSINESS:
        return True
    subscription = profile.subscription
    if subscription is None:
        return False
    return any(
        value is not None
        for value in (
            subscription.monthly_recurring_revenue,
            subscription.active_subscribers,
            subscription.monthly_churn_rate,
        )
    )
