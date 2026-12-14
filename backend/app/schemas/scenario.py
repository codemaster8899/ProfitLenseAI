from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class GrowthScenarioIn(BaseModel):
    """Phase 2 contract. The simulator route is not mounted in Phase 1."""

    model_config = ConfigDict(extra="forbid")

    id: str = Field(pattern=r"^[A-Za-z0-9_-]{1,64}$")
    business_analysis_id: str = Field(pattern=r"^[A-Za-z0-9_-]{1,64}$")
    name: str = Field(min_length=1, max_length=120)
    selected_opportunities: list[str] = Field(default_factory=list, max_length=20)
    adjustment_parameters: dict[str, str] = Field(default_factory=dict)
    implementation_ramp_months: int = Field(ge=0, le=36)
    assumptions: list[str] = Field(default_factory=list, max_length=30)
    created_at: datetime
    updated_at: datetime
