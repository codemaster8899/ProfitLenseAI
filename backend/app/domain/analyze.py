from __future__ import annotations

from datetime import datetime

from app.domain.errors import DomainError
from app.domain.financial.assumptions import DEFAULT_ASSUMPTIONS, ENGINE_VERSION, Assumptions
from app.domain.financial.baseline import compute_baseline
from app.domain.models import Analysis, CombinationPolicy, Profile
from app.domain.money import money_str
from app.domain.opportunities.discovery import discover
from app.domain.scoring import compute_completeness, compute_readiness, compute_status
from app.domain.validate import validate_profile

COMBINATION_POLICY = CombinationPolicy(
    do_not_sum_revenue=True,
    mutually_exclusive=(("marketing_lower_cac", "marketing_higher_volume"),),
    compatible_savings=("expense_reduction", "marketing_lower_cac"),
    note="separate_until_phase_2",
)


def analyze(
    profile: Profile,
    *,
    confirm_discrepancy: bool,
    analysis_id: str,
    created_at: datetime,
    assumptions: Assumptions = DEFAULT_ASSUMPTIONS,
) -> Analysis:
    validate_profile(profile)
    baseline = compute_baseline(profile.financial)
    if baseline.discrepancy is not None and not confirm_discrepancy:
        discrepancy = baseline.discrepancy
        raise DomainError(
            "metric_discrepancy",
            message_key="errors.metric_discrepancy",
            details={
                "stated_monthly_revenue": money_str(discrepancy.stated_monthly_revenue),
                "implied_monthly_revenue": money_str(discrepancy.implied_monthly_revenue),
                "difference": money_str(discrepancy.difference),
            },
        )
    opportunities = discover(profile, baseline, assumptions)
    completeness = compute_completeness(profile, baseline)
    readiness = compute_readiness(profile)
    return Analysis(
        id=analysis_id,
        business_profile_id=profile.id,
        baseline=baseline,
        opportunities=opportunities,
        data_completeness=completeness,
        assessment_score=readiness,
        status=compute_status(baseline, opportunities, completeness),
        combination_policy=COMBINATION_POLICY,
        narrative_source="rules",
        engine_version=ENGINE_VERSION,
        created_at=created_at,
    )
