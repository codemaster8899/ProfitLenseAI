from __future__ import annotations

from decimal import ROUND_HALF_UP, Decimal

from app.domain.models import Baseline, Completeness, Opportunity, Profile, Readiness
from app.domain.relevance import appointment_relevant, subscription_relevant

PRACTICE_FIELDS = (
    "crm",
    "loyalty_program",
    "referral_program",
    "automated_reminders",
    "email_or_messenger_marketing",
    "upselling_or_cross_selling",
    "customer_feedback",
    "business_analytics",
    "ai_tools",
    "automated_workflows",
)

COMPLETE_THRESHOLD = Decimal("0.75")


def compute_readiness(profile: Profile) -> Readiness:
    practices = profile.existing_practices
    answers = [bool(getattr(practices, name)) for name in PRACTICE_FIELDS]
    answered = len(answers)
    yes_count = sum(1 for answer in answers if answer)
    score = int(
        (Decimal(yes_count) / Decimal(answered) * Decimal(100)).quantize(
            Decimal("1"),
            rounding=ROUND_HALF_UP,
        )
    )
    return Readiness(
        score=score,
        yes_count=yes_count,
        answered=answered,
        basis="practices",
        explanation="practices_not_financial_health",
    )


def readiness_dimensions(profile: Profile) -> dict[str, dict[str, int | str]]:
    """Practice and visibility groups. This is not a financial-health rating."""
    practices = profile.existing_practices
    financial = profile.financial
    groups = {
        "retention": (
            practices.loyalty_program,
            practices.customer_feedback,
            practices.email_or_messenger_marketing,
        ),
        "sales": (practices.upselling_or_cross_selling,),
        "marketing_measurement": (
            practices.business_analytics,
            financial.monthly_marketing_expenses is not None,
        ),
        "automation": (
            practices.automated_reminders,
            practices.automated_workflows,
            practices.ai_tools,
        ),
        "financial_visibility": (
            financial.monthly_revenue is not None,
            financial.average_order_value is not None,
            financial.monthly_transactions is not None,
            financial.gross_margin is not None,
        ),
    }
    result: dict[str, dict[str, int | str]] = {}
    for name, answers in groups.items():
        yes_count = sum(1 for answer in answers if answer)
        result[name] = {
            "yes_count": yes_count,
            "answered": len(answers),
            "score": int(
                (Decimal(yes_count) / Decimal(len(answers)) * Decimal(100)).quantize(
                    Decimal("1"),
                    rounding=ROUND_HALF_UP,
                )
            ),
            "basis": "practices_and_known_inputs",
        }
    return result


def compute_completeness(profile: Profile, baseline: Baseline) -> Completeness:
    rows = _rows(profile, baseline)
    filled = sum(1 for _name, present in rows if present)
    applicable = len(rows)
    ratio = (
        (Decimal(filled) / Decimal(applicable)).quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP)
        if applicable
        else Decimal("0")
    )
    missing = tuple(name for name, present in rows if not present)
    return Completeness(ratio=ratio, filled=filled, applicable=applicable, missing_fields=missing)


def compute_status(
    baseline: Baseline,
    opportunities: tuple[Opportunity, ...],
    completeness: Completeness,
) -> str:
    has_revenue = baseline.monthly_revenue is not None
    has_quantified = any(opportunity.quantified for opportunity in opportunities)
    if (
        has_revenue
        and has_quantified
        and completeness.ratio >= COMPLETE_THRESHOLD
        and baseline.discrepancy is None
    ):
        return "complete"
    if not has_revenue:
        return "insufficient_data"
    return "partial"


def _rows(profile: Profile, baseline: Baseline) -> list[tuple[str, bool]]:
    financial = profile.financial
    customers = profile.customers
    rows: list[tuple[str, bool]] = [
        ("financial.monthly_revenue", baseline.monthly_revenue is not None),
        ("financial.average_order_value", baseline.average_order_value is not None),
        ("financial.monthly_transactions", baseline.monthly_transactions is not None),
        ("financial.gross_margin", financial.gross_margin is not None),
        (
            "financial.monthly_fixed_operating_expenses",
            financial.monthly_fixed_operating_expenses is not None,
        ),
        ("financial.monthly_marketing_expenses", financial.monthly_marketing_expenses is not None),
        (
            "financial.average_variable_cost_per_transaction",
            financial.average_variable_cost_per_transaction is not None,
        ),
        ("customers.monthly_active_customers", customers.monthly_active_customers is not None),
        ("customers.returning_customer_rate", customers.returning_customer_rate is not None),
        ("customers.inactive_customers", customers.inactive_customers is not None),
        ("customers.monthly_leads", customers.monthly_leads is not None),
        (
            "customers.lead_to_customer_conversion_rate",
            customers.lead_to_customer_conversion_rate is not None,
        ),
        ("customers.customer_acquisition_cost", customers.customer_acquisition_cost is not None),
    ]
    rows.extend((f"practices.{name}", True) for name in PRACTICE_FIELDS)
    if appointment_relevant(profile):
        appointments = profile.appointments
        rows.extend(
            (
                (
                    "appointments.monthly_scheduled_appointments",
                    _has(appointments, "monthly_scheduled_appointments"),
                ),
                (
                    "appointments.average_appointment_value",
                    _has(appointments, "average_appointment_value"),
                ),
                ("appointments.no_show_rate", _has(appointments, "no_show_rate")),
                (
                    "appointments.missed_appointment_refill_rate",
                    _has(appointments, "missed_appointment_refill_rate"),
                ),
            )
        )
    if subscription_relevant(profile):
        subscription = profile.subscription
        rows.extend(
            (
                (
                    "subscription.monthly_recurring_revenue",
                    _has(subscription, "monthly_recurring_revenue"),
                ),
                ("subscription.active_subscribers", _has(subscription, "active_subscribers")),
                ("subscription.monthly_churn_rate", _has(subscription, "monthly_churn_rate")),
            )
        )
    return rows


def _has(model: object | None, field: str) -> bool:
    if model is None:
        return False
    return getattr(model, field) is not None
