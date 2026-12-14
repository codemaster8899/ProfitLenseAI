from __future__ import annotations

import logging
from datetime import UTC, datetime
from uuid import uuid4

from app.domain.analyze import analyze
from app.domain.financial.baseline import compute_baseline
from app.schemas.analysis import AnalysisOut, BaselineOut
from app.schemas.profile import AnalysisRequest, BaselineRequest
from app.services.ai.demo import RuleBasedNarrative
from app.services.mapping import to_financial, to_profile
from app.services.present import present_analysis, present_baseline

logger = logging.getLogger("profitlens.analysis")


def run_baseline(request: BaselineRequest) -> BaselineOut:
    baseline = compute_baseline(to_financial(request.financial))
    return present_baseline(baseline)


def run_analysis(request: AnalysisRequest) -> AnalysisOut:
    narrative = RuleBasedNarrative()
    analysis_id = str(uuid4())
    analysis = analyze(
        to_profile(request.profile),
        confirm_discrepancy=request.confirm_metric_discrepancy,
        analysis_id=analysis_id,
        created_at=datetime.now(UTC),
    )
    narrative.enrich(analysis.id)
    logger.info(
        "analysis_completed status=%s opportunities=%s source=%s",
        analysis.status,
        len(analysis.opportunities),
        narrative.source,
    )
    return present_analysis(analysis)
