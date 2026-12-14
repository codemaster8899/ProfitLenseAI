from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.narrative import NarrativeRequest, narrative
from app.api.v1.planning import (
    ActionPlanRequest,
    MarketingRequest,
    action_plan,
    marketing_toolkit,
)
from app.api.v1.router import api_router
from app.core.config import get_settings
from app.core.exceptions import install_exception_handlers
from app.core.security import SameOriginWriteMiddleware
from app.domain.financial.assumptions import ENGINE_VERSION
from app.domain.scenarios.presets import SCENARIO_ENGINE


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(title="ProfitLens AI", version=ENGINE_VERSION)
    install_exception_handlers(app)
    app.add_middleware(SameOriginWriteMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["*"],
    )
    app.include_router(api_router, prefix="/api/v1")

    @app.get("/api/health")
    def health_alias() -> dict[str, object]:
        current = get_settings()
        return {
            "status": "ok",
            "engine_version": ENGINE_VERSION,
            "scenario_engine": SCENARIO_ENGINE,
            "ai_configured": bool(current.anthropic_api_key),
        }

    @app.post("/api/analysis")
    def analysis_alias(request: NarrativeRequest) -> dict[str, object]:
        return narrative(request)

    @app.post("/api/action-plan")
    def action_plan_alias(request: ActionPlanRequest) -> dict[str, object]:
        return action_plan(request)

    @app.post("/api/marketing-toolkit")
    def marketing_alias(request: MarketingRequest) -> dict[str, object]:
        return marketing_toolkit(request)

    return app


app = create_app()
