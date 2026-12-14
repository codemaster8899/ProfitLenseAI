from __future__ import annotations

from dataclasses import replace
from decimal import Decimal

from app.domain.enums import Challenge
from app.domain.models import Baseline, Opportunity, Profile
from app.domain.opportunities.signals import (
    STRATEGIC_CATEGORIES,
    challenge_match,
    goal_match,
    practice_gap,
)

EFFORT_POINTS = {"low": 25, "medium": 15, "high": 5}


def impact_amount(opportunity: Opportunity) -> Decimal | None:
    if opportunity.estimated_additional_revenue is not None:
        return opportunity.estimated_additional_revenue
    return opportunity.estimated_direct_cost_savings


def headline_amount(opportunity: Opportunity) -> Decimal | None:
    if opportunity.estimated_additional_revenue is not None:
        return opportunity.estimated_additional_revenue
    if opportunity.estimated_direct_cost_savings is not None:
        return opportunity.estimated_direct_cost_savings
    return opportunity.recovered_capacity_value


def _impact_points(amount: Decimal | None, revenue: Decimal | None) -> int:
    if amount is None or revenue is None or revenue <= 0:
        return 0
    ratio = amount / revenue
    if ratio >= Decimal("0.05"):
        return 20
    if ratio >= Decimal("0.02"):
        return 10
    return 0


def prioritize(
    opportunities: list[Opportunity],
    profile: Profile,
    baseline: Baseline,
) -> tuple[Opportunity, ...]:
    revenue = baseline.monthly_revenue
    scored = [_score(opportunity, profile, revenue) for opportunity in opportunities]
    headlines = [
        amount
        for opportunity in scored
        if opportunity.quantified and (amount := headline_amount(opportunity)) is not None
    ]
    max_headline = max(headlines) if headlines else None
    labeled = [_label(opportunity, revenue, max_headline) for opportunity in scored]
    labeled.sort(key=lambda opportunity: (-opportunity.priority, opportunity.id))
    return tuple(labeled)


def _score(opportunity: Opportunity, profile: Profile, revenue: Decimal | None) -> Opportunity:
    reasons: list[str] = []
    points = 40 if opportunity.quantified else -15
    points += EFFORT_POINTS[opportunity.effort]
    if goal_match(opportunity.id, profile.business_goal):
        points += 20
        reasons.append("goal_match")
    if challenge_match(opportunity.id, profile.challenges):
        points += 15
        reasons.append("challenge_match")
    if practice_gap(opportunity.id, profile.existing_practices):
        points += 10
        reasons.append("practice_gap")
    if opportunity.structural:
        reasons.append("structural")
    if (
        opportunity.id == "retention_transactional"
        and profile.customers.returning_customer_rate is not None
    ):
        reasons.append("returning_rate_present")
    points += _impact_points(impact_amount(opportunity), revenue)
    if opportunity.quantified and Challenge.UNSURE_WHERE_TO_START in profile.challenges:
        points += 5
    return replace(
        opportunity,
        priority=points,
        relevance_reasons=tuple(reasons),
    )


def _label(
    opportunity: Opportunity,
    revenue: Decimal | None,
    max_headline: Decimal | None,
) -> Opportunity:
    labels: list[str] = []
    amount = impact_amount(opportunity)
    headline = headline_amount(opportunity)
    if opportunity.effort == "low" and opportunity.quantified:
        labels.append("quick_result")
    high_potential = False
    if opportunity.quantified and amount is not None and revenue is not None and revenue > 0:
        high_potential = amount / revenue >= Decimal("0.05")
    elif (
        opportunity.quantified
        and revenue is None
        and headline is not None
        and max_headline is not None
    ):
        high_potential = headline == max_headline
    if high_potential:
        labels.append("high_potential")
    if not opportunity.quantified:
        labels.append("needs_data")
    strategic = opportunity.effort == "high" or opportunity.category in STRATEGIC_CATEGORIES
    if strategic and "quick_result" not in labels:
        labels.append("strategic")
    return replace(opportunity, priority_labels=tuple(labels))
