from __future__ import annotations


class AnthropicNarrative:
    """Phase 2 seam.

    The Anthropic SDK is imported only when this method is called. Phase 1 never
    constructs this class, and the analysis route never asks a model for numbers.
    """

    source = "anthropic"

    def enrich(self, analysis_id: str) -> None:
        del analysis_id
        raise RuntimeError("AI narratives are not enabled in Phase 1")
