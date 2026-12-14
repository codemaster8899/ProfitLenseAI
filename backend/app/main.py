from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_router
from app.core.config import get_settings
from app.core.exceptions import install_exception_handlers
from app.core.security import SameOriginWriteMiddleware
from app.domain.financial.assumptions import ENGINE_VERSION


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
    return app


app = create_app()
