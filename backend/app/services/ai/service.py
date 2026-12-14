from __future__ import annotations

import hashlib
import json
import threading
import time
from collections import deque

from app.core.config import Settings, get_settings
from app.domain.models import Analysis, Profile
from app.services.ai.anthropic_provider import AnthropicProvider
from app.services.ai.fallback import demo_narrative, rule_narrative
from app.services.ai.narrative import Narrative, OpportunityNote

_lock = threading.Lock()
_hits: deque[float] = deque()
_cache: dict[str, tuple[float, dict[str, object]]] = {}
_text_cache: dict[str, tuple[float, str]] = {}
CACHE_SECONDS = 600


def choose_mode(profile: Profile, settings: Settings) -> str:
    mode = settings.ai_provider
    has_key = bool(settings.anthropic_api_key)
    if mode == "rules":
        return "rules"
    if mode == "demo":
        return "demo" if profile.fictional else "rules"
    if mode == "anthropic":
        if has_key:
            return "anthropic"
        return "demo" if profile.fictional else "rules"
    if has_key:
        return "anthropic"
    return "demo" if profile.fictional else "rules"


def generate_narrative(
    profile: Profile,
    analysis: Analysis,
    language: str,
    settings: Settings | None = None,
) -> Narrative:
    settings = settings or get_settings()
    mode = choose_mode(profile, settings)
    if mode == "demo":
        return demo_narrative(profile, analysis, language)
    if mode == "rules":
        return rule_narrative(profile, analysis, language)
    if not _allow(settings.rate_limit_per_minute):
        return rule_narrative(profile, analysis, language, error_code="rate_limited")
    key = _cache_key(profile, analysis, language, settings.anthropic_model)
    cached = _read_cache(key)
    if cached is not None:
        return cached
    provider = AnthropicProvider(
        settings.anthropic_api_key,
        settings.anthropic_model,
        settings.ai_timeout_seconds,
        settings.ai_retries,
    )
    try:
        narrative = provider.generate(profile, analysis, language)
    except ValueError as exc:
        return rule_narrative(profile, analysis, language, error_code=str(exc))
    except RuntimeError as exc:
        code = "rate_limited" if "RateLimit" in str(exc) else "ai_unavailable"
        return rule_narrative(profile, analysis, language, error_code=code)
    _write_cache(key, narrative)
    return narrative


def _allow(limit: int) -> bool:
    now = time.monotonic()
    with _lock:
        while _hits and now - _hits[0] > 60:
            _hits.popleft()
        if len(_hits) >= limit:
            return False
        _hits.append(now)
        return True


def _cache_key(profile: Profile, analysis: Analysis, language: str, model: str) -> str:
    raw = json.dumps(
        {
            "profile": profile.id,
            "updated": profile.updated_at.isoformat(),
            "analysis": analysis.id,
            "language": language,
            "model": model,
            "opportunities": [item.id for item in analysis.opportunities],
        },
        sort_keys=True,
    )
    return hashlib.sha256(raw.encode()).hexdigest()


def _read_cache(key: str) -> Narrative | None:
    with _lock:
        found = _cache.get(key)
        if found is None or time.monotonic() - found[0] > CACHE_SECONDS:
            return None
        payload = found[1]
        raw_notes = payload["opportunity_notes"]
        if not isinstance(raw_notes, list):
            return None
        notes: list[OpportunityNote] = []
        for item in raw_notes:
            if not isinstance(item, dict):
                return None
            actions = item.get("actions")
            if not isinstance(actions, list):
                return None
            notes.append(
                OpportunityNote(
                    opportunity_id=str(item["opportunity_id"]),
                    explanation=str(item["explanation"]),
                    actions=tuple(str(action) for action in actions),
                    experiment=str(item["experiment"]),
                    success_metric=str(item["success_metric"]),
                    risk=str(item["risk"]),
                )
            )
        return Narrative(
            source="ai",
            provider="anthropic",
            model=_optional_text(payload.get("model")),
            error_code=None,
            executive_summary=_text(payload.get("executive_summary")),
            strengths=_texts(payload.get("strengths")),
            challenges=_texts(payload.get("challenges")),
            opportunity_notes=tuple(notes),
            quick_wins=_texts(payload.get("quick_wins")),
            strategic=_texts(payload.get("strategic")),
            recommendations=_texts(payload.get("recommendations")),
            industry_examples=_texts(payload.get("industry_examples")),
            experiments=_texts(payload.get("experiments")),
            success_metrics=_texts(payload.get("success_metrics")),
            risks=_texts(payload.get("risks")),
            missing_information=_texts(payload.get("missing_information")),
        )


def _write_cache(key: str, narrative: Narrative) -> None:
    with _lock:
        _cache[key] = (time.monotonic(), narrative.as_dict())


def _text(value: object) -> str:
    return value if isinstance(value, str) else ""


def _optional_text(value: object) -> str | None:
    return value if isinstance(value, str) else None


def _texts(value: object) -> tuple[str, ...]:
    if not isinstance(value, list):
        return ()
    return tuple(str(item) for item in value)


def cached_model_text(
    settings: Settings,
    cache_key: str,
    system: str,
    user: str,
) -> tuple[str | None, str | None]:
    if not _allow(settings.rate_limit_per_minute):
        return None, "rate_limited"
    with _lock:
        found = _text_cache.get(cache_key)
        if found is not None and time.monotonic() - found[0] <= CACHE_SECONDS:
            return found[1], None
    provider = AnthropicProvider(
        settings.anthropic_api_key,
        settings.anthropic_model,
        settings.ai_timeout_seconds,
        settings.ai_retries,
    )
    try:
        text = provider.complete(system, user)
    except RuntimeError as exc:
        code = "rate_limited" if "RateLimit" in str(exc) else "ai_unavailable"
        return None, code
    with _lock:
        _text_cache[cache_key] = (time.monotonic(), text)
    return text, None


def reset_ai_state() -> None:
    with _lock:
        _hits.clear()
        _cache.clear()
        _text_cache.clear()
