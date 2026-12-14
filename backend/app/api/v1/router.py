from fastapi import APIRouter

from app.api.v1 import analysis, health, narrative

api_router = APIRouter()
api_router.include_router(health.router, tags=["health"])
api_router.include_router(analysis.router, tags=["analysis"])
api_router.include_router(narrative.router, tags=["narrative"])
