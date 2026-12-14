from __future__ import annotations

import json
import re

from app.domain.models import Analysis
from app.services.ai.narrative import Narrative, OpportunityNote

_TAG = re.compile(r"<[^>]+>")
_DIGIT = re.compile(r"\d")


def parse_model_json(raw: str, analysis: Analysis, *, provider: str, model: str) -> Narrative:
    text = raw.strip()
    if text.startswith("```"):
        text = text.strip("`")
        if text.startswith("json"):
            text = text[4:]
    try:
        payload = json.loads(text)
    except json.JSONDecodeError as exc:
        raise ValueError("invalid_ai_response") from exc
    if not isinstance(payload, dict):
        raise ValueError("invalid_ai_response")
    known = {item.id for item in analysis.opportunities}
    notes: list[OpportunityNote] = []
    for item in payload.get("opportunity_notes") or []:
        if not isinstance(item, dict):
            continue
        opportunity_id = str(item.get("opportunity_id") or "")
        if opportunity_id not in known:
            continue
        notes.append(
            OpportunityNote(
                opportunity_id=opportunity_id,
                explanation=_plain(item.get("explanation")),
                actions=tuple(
                    _plain(action) for action in item.get("actions") or [] if _plain(action)
                ),
                experiment=_plain(item.get("experiment")),
                success_metric=_plain(item.get("success_metric")),
                risk=_plain(item.get("risk")),
            )
        )
    narrative = Narrative(
        source="ai",
        provider=provider,
        model=model,
        error_code=None,
        executive_summary=_plain(payload.get("executive_summary")),
        strengths=_strings(payload.get("strengths")),
        challenges=_strings(payload.get("challenges")),
        opportunity_notes=tuple(notes),
        quick_wins=_strings(payload.get("quick_wins")),
        strategic=_strings(payload.get("strategic")),
        recommendations=_strings(payload.get("recommendations")),
        industry_examples=_strings(payload.get("industry_examples")),
        experiments=_strings(payload.get("experiments")),
        success_metrics=_strings(payload.get("success_metrics")),
        risks=_strings(payload.get("risks")),
        missing_information=_strings(payload.get("missing_information")),
    )
    if _contains_digit(narrative) or not narrative.executive_summary:
        raise ValueError("unsupported_financial_claims")
    return narrative


def _plain(value: object) -> str:
    text = str(value or "")
    text = _TAG.sub("", text)
    return " ".join(text.split())[:500]


def _strings(value: object) -> tuple[str, ...]:
    if not isinstance(value, list):
        return ()
    return tuple(item for item in (_plain(entry) for entry in value) if item)


def _contains_digit(narrative: Narrative) -> bool:
    chunks = [
        narrative.executive_summary,
        *narrative.strengths,
        *narrative.challenges,
        *narrative.quick_wins,
        *narrative.strategic,
        *narrative.recommendations,
        *narrative.industry_examples,
        *narrative.experiments,
        *narrative.success_metrics,
        *narrative.risks,
        *narrative.missing_information,
    ]
    for note in narrative.opportunity_notes:
        chunks.extend(
            (note.explanation, note.experiment, note.success_metric, note.risk, *note.actions)
        )
    return any(_DIGIT.search(chunk) for chunk in chunks)
