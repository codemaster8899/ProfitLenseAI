from datetime import UTC, datetime

from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, Field

from app.domain.analyze import analyze
from app.schemas.profile import AnalysisRequest, ProfileIn
from app.services.ai.service import generate_narrative
from app.services.analysis import run_analysis
from app.services.mapping import to_profile
from app.services.scenarios import preview_scenario

router = APIRouter()


class NarrativeRequest(AnalysisRequest):
    language: str = Field(default="ru", pattern="^(ru|en)$")


class ScenarioPreviewRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    profile: ProfileIn
    selected: list[str] = Field(default_factory=list, max_length=12)
    preset: str = Field(default="balanced", pattern="^(conservative|balanced|ambitious)$")
    ramp_months: int = Field(default=0, ge=0, le=12)
    confirm_distinct_groups: bool = False
    capacity_appointments: str | None = Field(default=None, max_length=24)
    overrides: dict[str, str] = Field(default_factory=dict)


@router.post("/narrative")
def narrative(request: NarrativeRequest) -> dict[str, object]:
    financial = run_analysis(request)
    profile = to_profile(request.profile)
    domain = analyze(
        profile,
        confirm_discrepancy=request.confirm_metric_discrepancy,
        analysis_id=financial.id,
        created_at=datetime.now(UTC),
    )
    story = generate_narrative(profile, domain, request.language)
    return {"analysis": financial.model_dump(), "narrative": story.as_dict()}


@router.post("/scenarios/preview")
def scenario_preview(request: ScenarioPreviewRequest) -> dict[str, object]:
    return preview_scenario(
        request.profile,
        request.selected,
        request.preset,
        request.ramp_months,
        request.confirm_distinct_groups,
        request.capacity_appointments,
        request.overrides,
    )
