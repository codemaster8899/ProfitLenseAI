from fastapi import APIRouter

from app.schemas.analysis import AnalysisOut, BaselineOut
from app.schemas.profile import AnalysisRequest, BaselineRequest
from app.services.analysis import run_analysis, run_baseline

router = APIRouter()


@router.post("/baseline", response_model=BaselineOut)
def baseline(request: BaselineRequest) -> BaselineOut:
    return run_baseline(request)


@router.post("/analysis", response_model=AnalysisOut)
def analysis(request: AnalysisRequest) -> AnalysisOut:
    return run_analysis(request)
