from __future__ import annotations

from app.domain.models import Analysis, Baseline, Opportunity
from app.domain.money import number_str, optional_money_str
from app.schemas.analysis import (
    AnalysisOut,
    AssumptionOut,
    BaselineOut,
    CombinationPolicyOut,
    CompletenessOut,
    DiscrepancyOut,
    OpportunityOut,
    ReadinessOut,
    StepOut,
)


def present_baseline(baseline: Baseline) -> BaselineOut:
    discrepancy = baseline.discrepancy
    return BaselineOut(
        monthly_revenue=optional_money_str(baseline.monthly_revenue),
        monthly_transactions=optional_money_str(baseline.monthly_transactions),
        average_order_value=optional_money_str(baseline.average_order_value),
        revenue_source=baseline.revenue_source,
        transactions_source=baseline.transactions_source,
        aov_source=baseline.aov_source,
        derived_fields=list(baseline.derived_fields),
        annualized_revenue=optional_money_str(baseline.annualized_revenue),
        implied_monthly_revenue=optional_money_str(baseline.implied_monthly_revenue),
        gross_profit=optional_money_str(baseline.gross_profit),
        operating_profit=optional_money_str(baseline.operating_profit),
        discrepancy=None
        if discrepancy is None
        else DiscrepancyOut(
            stated_monthly_revenue=optional_money_str(discrepancy.stated_monthly_revenue) or "0.00",
            implied_monthly_revenue=optional_money_str(discrepancy.implied_monthly_revenue)
            or "0.00",
            difference=optional_money_str(discrepancy.difference) or "0.00",
        ),
        notes=list(baseline.notes),
    )


def present_opportunity(opportunity: Opportunity) -> OpportunityOut:
    return OpportunityOut(
        id=opportunity.id,
        category=opportunity.category,
        title_key=f"opportunities.{opportunity.id}.title",
        description_key=f"opportunities.{opportunity.id}.description",
        applicability=opportunity.applicability,
        quantified=opportunity.quantified,
        effort=opportunity.effort,
        priority=opportunity.priority,
        priority_labels=list(opportunity.priority_labels),
        relevance_reasons=list(opportunity.relevance_reasons),
        required_inputs=list(opportunity.required_inputs),
        available_inputs=list(opportunity.available_inputs),
        missing_inputs=list(opportunity.missing_inputs),
        calculation_method=opportunity.calculation_method,
        assumptions=[
            AssumptionOut(key=item.key, value=item.value, unit=item.unit)
            for item in opportunity.assumptions
        ],
        steps=[
            StepOut(key=step.key, value=step.value, unit=step.unit, source=step.source)
            for step in opportunity.steps
        ],
        limitations=list(opportunity.limitations),
        estimated_additional_revenue=optional_money_str(opportunity.estimated_additional_revenue),
        estimated_direct_cost_savings=optional_money_str(opportunity.estimated_direct_cost_savings),
        estimated_incremental_contribution=optional_money_str(
            opportunity.estimated_incremental_contribution
        ),
        recovered_capacity_value=optional_money_str(opportunity.recovered_capacity_value),
        overlap_group=opportunity.overlap_group,
        overlap_policy=opportunity.overlap_policy,
    )


def present_analysis(analysis: Analysis) -> AnalysisOut:
    policy = analysis.combination_policy
    completeness = analysis.data_completeness
    score = analysis.assessment_score
    return AnalysisOut(
        id=analysis.id,
        business_profile_id=analysis.business_profile_id,
        baseline=present_baseline(analysis.baseline),
        opportunities=[present_opportunity(item) for item in analysis.opportunities],
        data_completeness=CompletenessOut(
            ratio=number_str(completeness.ratio),
            filled=completeness.filled,
            applicable=completeness.applicable,
            missing_fields=list(completeness.missing_fields),
        ),
        assessment_score=ReadinessOut(
            score=score.score,
            yes_count=score.yes_count,
            answered=score.answered,
            basis=score.basis,
            explanation=score.explanation,
        ),
        status=analysis.status,
        combination_policy=CombinationPolicyOut(
            do_not_sum_revenue=policy.do_not_sum_revenue,
            mutually_exclusive=[list(pair) for pair in policy.mutually_exclusive],
            compatible_savings=list(policy.compatible_savings),
            note=policy.note,
        ),
        narrative_source=analysis.narrative_source,
        engine_version=analysis.engine_version,
        created_at=analysis.created_at,
    )
