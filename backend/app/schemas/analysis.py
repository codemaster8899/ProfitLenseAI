from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class AssumptionOut(BaseModel):
    model_config = ConfigDict(extra="forbid")

    key: str
    value: str
    unit: str


class StepOut(BaseModel):
    model_config = ConfigDict(extra="forbid")

    key: str
    value: str
    unit: str
    source: str


class OpportunityOut(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    category: str
    title_key: str
    description_key: str
    applicability: str
    quantified: bool
    effort: str
    priority: int
    priority_labels: list[str]
    relevance_reasons: list[str]
    required_inputs: list[str]
    available_inputs: list[str]
    missing_inputs: list[str]
    calculation_method: str
    assumptions: list[AssumptionOut]
    steps: list[StepOut]
    limitations: list[str]
    estimated_additional_revenue: str | None
    estimated_direct_cost_savings: str | None
    estimated_incremental_contribution: str | None
    recovered_capacity_value: str | None
    overlap_group: str | None
    overlap_policy: str | None


class DiscrepancyOut(BaseModel):
    model_config = ConfigDict(extra="forbid")

    stated_monthly_revenue: str
    implied_monthly_revenue: str
    difference: str


class BaselineOut(BaseModel):
    model_config = ConfigDict(extra="forbid")

    monthly_revenue: str | None
    monthly_transactions: str | None
    average_order_value: str | None
    revenue_source: str
    transactions_source: str
    aov_source: str
    derived_fields: list[str]
    annualized_revenue: str | None
    implied_monthly_revenue: str | None
    gross_profit: str | None
    operating_profit: str | None
    discrepancy: DiscrepancyOut | None
    notes: list[str]


class CompletenessOut(BaseModel):
    model_config = ConfigDict(extra="forbid")

    ratio: str
    filled: int
    applicable: int
    missing_fields: list[str]


class ReadinessOut(BaseModel):
    model_config = ConfigDict(extra="forbid")

    score: int | None
    yes_count: int
    answered: int
    basis: str
    explanation: str


class CombinationPolicyOut(BaseModel):
    model_config = ConfigDict(extra="forbid")

    do_not_sum_revenue: bool
    mutually_exclusive: list[list[str]]
    compatible_savings: list[str]
    note: str


class AnalysisOut(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    business_profile_id: str
    baseline: BaselineOut
    opportunities: list[OpportunityOut]
    data_completeness: CompletenessOut
    assessment_score: ReadinessOut
    status: str
    combination_policy: CombinationPolicyOut
    narrative_source: str
    engine_version: str
    created_at: datetime
