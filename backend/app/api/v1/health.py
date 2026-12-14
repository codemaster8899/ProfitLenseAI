from fastapi import APIRouter

from app.domain.financial.assumptions import ENGINE_VERSION

router = APIRouter()


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "engine_version": ENGINE_VERSION, "narrative_source": "rules"}
