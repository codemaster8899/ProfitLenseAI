from datetime import UTC, datetime
from uuid import uuid4

from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, Field

from app.domain.analyze import analyze
from app.schemas.profile import ProfileIn
from app.services.ai.marketing import build_toolkit
from app.services.ai.plan import build_plan
from app.services.mapping import to_profile
from app.services.scenarios import preview_scenario

router = APIRouter()


class ActionPlanRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    profile: ProfileIn
    language: str = Field(default="ru", pattern="^(ru|en)$")
    selected: list[str] = Field(default_factory=list, max_length=12)
    preset: str = Field(default="balanced", pattern="^(conservative|balanced|ambitious)$")
    ramp_months: int = Field(default=0, ge=0, le=12)
    confirm_distinct_groups: bool = False
    overrides: dict[str, str] = Field(default_factory=dict)


class MarketingRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    profile: ProfileIn
    language: str = Field(default="ru", pattern="^(ru|en)$")
    opportunity_id: str = Field(min_length=1, max_length=64)
    kinds: list[str] = Field(default_factory=list, max_length=8)
    tone: str = Field(default="friendly", pattern="^(friendly|professional|premium|informal)$")


@router.post("/action-plan")
def action_plan(request: ActionPlanRequest) -> dict[str, object]:
    profile = to_profile(request.profile)
    analysis = analyze(
        profile,
        confirm_discrepancy=True,
        analysis_id=str(uuid4()),
        created_at=datetime.now(UTC),
    )
    known = {item.id for item in analysis.opportunities}
    selected = tuple(item for item in request.selected if item in known)
    if not selected:
        selected = tuple(item.id for item in analysis.opportunities if item.quantified)
    projection = preview_scenario(
        request.profile,
        list(selected),
        request.preset,
        request.ramp_months,
        request.confirm_distinct_groups,
        None,
        request.overrides,
    )
    raw_projection = projection.get("projection")
    combined = isinstance(raw_projection, dict) and bool(raw_projection.get("combined"))
    note = "groups_confirmed" if request.confirm_distinct_groups else "keep_separate"
    if not combined:
        note = "not_combined"
    plan = build_plan(profile, selected, request.language, note)
    plan["opportunity_ids"] = list(selected)
    plan["scenario_preset"] = request.preset
    return plan


@router.post("/marketing-toolkit")
def marketing_toolkit(request: MarketingRequest) -> dict[str, object]:
    profile = to_profile(request.profile)
    analysis = analyze(
        profile,
        confirm_discrepancy=True,
        analysis_id=str(uuid4()),
        created_at=datetime.now(UTC),
    )
    known = {item.id for item in analysis.opportunities}
    if request.opportunity_id not in known:
        return {
            "source": "unavailable",
            "provider": "rules",
            "error_code": "unknown_opportunity",
            "message": (
                "Этой возможности нет в текущей оценке."
                if request.language == "ru"
                else "This opportunity is not part of the current assessment."
            ),
            "items": [],
        }
    return build_toolkit(
        profile,
        request.opportunity_id,
        tuple(request.kinds),
        request.tone,
        request.language,
    )
