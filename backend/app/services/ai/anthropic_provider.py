from __future__ import annotations

import time

from app.domain.models import Analysis
from app.services.ai.guard import parse_model_json
from app.services.ai.narrative import Narrative
from app.services.ai.prompts import build_prompt


class AnthropicProvider:
    source = "ai"

    def __init__(self, api_key: str, model: str, timeout_seconds: float, retries: int) -> None:
        self._api_key = api_key
        self._model = model
        self._timeout = timeout_seconds
        self._retries = retries

    def generate(self, profile, analysis: Analysis, language: str) -> Narrative:  # type: ignore[no-untyped-def]
        system, user = build_prompt(profile, analysis, language)
        text = self.complete(system, user)
        return parse_model_json(text, analysis, provider="anthropic", model=self._model)

    def complete(self, system: str, user: str, max_tokens: int = 1600) -> str:
        import anthropic  # type: ignore[import-not-found]

        client = anthropic.Anthropic(api_key=self._api_key, timeout=self._timeout)
        delay = 0.4
        last_error: Exception | None = None
        for attempt in range(self._retries + 1):
            try:
                response = client.messages.create(
                    model=self._model,
                    max_tokens=max_tokens,
                    system=system,
                    messages=[{"role": "user", "content": user}],
                )
                return "".join(
                    block.text for block in response.content if getattr(block, "type", "") == "text"
                )
            except Exception as exc:  # noqa: BLE001 — provider errors become a fallback
                last_error = exc
                name = exc.__class__.__name__
                if attempt >= self._retries or name not in {
                    "APITimeoutError",
                    "RateLimitError",
                    "InternalServerError",
                    "APIConnectionError",
                }:
                    raise RuntimeError(name) from last_error
                time.sleep(delay)
                delay *= 2
        raise RuntimeError("ai_unavailable") from last_error
