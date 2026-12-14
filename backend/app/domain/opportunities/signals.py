from __future__ import annotations

from app.domain.enums import BusinessGoal, Challenge
from app.domain.models import Practices

GOAL_TAGS: dict[str, frozenset[BusinessGoal]] = {
    "aov_increase": frozenset({BusinessGoal.INCREASE_REVENUE, BusinessGoal.INCREASE_PROFIT}),
    "reactivation": frozenset({BusinessGoal.INCREASE_REVENUE, BusinessGoal.IMPROVE_RETENTION}),
    "conversion": frozenset({BusinessGoal.INCREASE_REVENUE, BusinessGoal.ATTRACT_CUSTOMERS}),
    "appointment_recovery": frozenset(
        {BusinessGoal.INCREASE_REVENUE, BusinessGoal.INCREASE_PROFIT}
    ),
    "expense_reduction": frozenset({BusinessGoal.INCREASE_PROFIT, BusinessGoal.REDUCE_EXPENSES}),
    "automation": frozenset({BusinessGoal.AUTOMATE_OPERATIONS, BusinessGoal.REDUCE_EXPENSES}),
    "marketing_lower_cac": frozenset(
        {
            BusinessGoal.INCREASE_PROFIT,
            BusinessGoal.REDUCE_EXPENSES,
            BusinessGoal.ATTRACT_CUSTOMERS,
        }
    ),
    "marketing_higher_volume": frozenset(
        {BusinessGoal.INCREASE_REVENUE, BusinessGoal.ATTRACT_CUSTOMERS}
    ),
    "retention_subscription": frozenset(
        {
            BusinessGoal.IMPROVE_RETENTION,
            BusinessGoal.INCREASE_REVENUE,
            BusinessGoal.INCREASE_PROFIT,
        }
    ),
    "retention_transactional": frozenset(
        {
            BusinessGoal.IMPROVE_RETENTION,
            BusinessGoal.INCREASE_REVENUE,
            BusinessGoal.INCREASE_PROFIT,
        }
    ),
    "referrals": frozenset({BusinessGoal.ATTRACT_CUSTOMERS, BusinessGoal.INCREASE_REVENUE}),
}

CHALLENGE_TAGS: dict[str, frozenset[Challenge]] = {
    "aov_increase": frozenset({Challenge.LOW_AVERAGE_ORDER}),
    "reactivation": frozenset({Challenge.CUSTOMERS_RARELY_RETURN, Challenge.RETENTION_DIFFICULTY}),
    "conversion": frozenset({Challenge.LOW_CONVERSION, Challenge.NOT_ENOUGH_NEW_CUSTOMERS}),
    "appointment_recovery": frozenset({Challenge.CANCELLATIONS_AND_NO_SHOWS}),
    "expense_reduction": frozenset({Challenge.HIGH_OPERATING_EXPENSES}),
    "automation": frozenset({Challenge.TOO_MUCH_MANUAL_WORK, Challenge.NOT_ENOUGH_TIME}),
    "marketing_lower_cac": frozenset({Challenge.HIGH_ADVERTISING_COST}),
    "marketing_higher_volume": frozenset({Challenge.NOT_ENOUGH_NEW_CUSTOMERS}),
    "retention_subscription": frozenset(
        {Challenge.CUSTOMERS_RARELY_RETURN, Challenge.RETENTION_DIFFICULTY}
    ),
    "retention_transactional": frozenset(
        {Challenge.CUSTOMERS_RARELY_RETURN, Challenge.RETENTION_DIFFICULTY}
    ),
    "referrals": frozenset({Challenge.NOT_ENOUGH_NEW_CUSTOMERS}),
}

STRATEGIC_CATEGORIES = frozenset({"retention", "automation", "referrals"})


def goal_match(opportunity_id: str, goal: BusinessGoal) -> bool:
    return goal in GOAL_TAGS.get(opportunity_id, frozenset())


def challenge_match(opportunity_id: str, challenges: tuple[Challenge, ...]) -> bool:
    tags = CHALLENGE_TAGS.get(opportunity_id, frozenset())
    return any(challenge in tags for challenge in challenges)


def practice_gap(opportunity_id: str, practices: Practices) -> bool:
    gaps = {
        "aov_increase": not practices.upselling_or_cross_selling,
        "reactivation": not practices.crm,
        "appointment_recovery": not practices.automated_reminders,
        "retention_subscription": not practices.loyalty_program,
        "retention_transactional": not practices.loyalty_program,
        "automation": not practices.automated_workflows,
        "referrals": not practices.referral_program,
        "conversion": not practices.business_analytics,
        "marketing_lower_cac": not practices.business_analytics,
        "marketing_higher_volume": not practices.business_analytics,
    }
    return gaps.get(opportunity_id, False)
