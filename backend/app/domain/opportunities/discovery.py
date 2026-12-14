from __future__ import annotations

from app.domain.financial.assumptions import DEFAULT_ASSUMPTIONS, Assumptions
from app.domain.models import Baseline, Opportunity, Profile
from app.domain.opportunities.builders import build_all
from app.domain.opportunities.priority import prioritize
from app.domain.opportunities.signals import challenge_match, goal_match


def discover(
    profile: Profile,
    baseline: Baseline,
    assumptions: Assumptions = DEFAULT_ASSUMPTIONS,
) -> tuple[Opportunity, ...]:
    visible = [
        opportunity
        for opportunity in build_all(profile, baseline, assumptions)
        if _visible(opportunity, profile)
    ]
    return prioritize(visible, profile, baseline)


def _visible(opportunity: Opportunity, profile: Profile) -> bool:
    if opportunity.applicability != "applicable":
        return False
    if opportunity.quantified or opportunity.structural:
        return True
    if goal_match(opportunity.id, profile.business_goal):
        return True
    if challenge_match(opportunity.id, profile.challenges):
        return True
    if (
        opportunity.id == "retention_transactional"
        and profile.customers.returning_customer_rate is not None
    ):
        return True
    return False
