from __future__ import annotations


class RuleBasedNarrative:
    """Phase 1 source. Recommendations stay on the formula engine."""

    source = "rules"

    def enrich(self, analysis_id: str) -> None:
        del analysis_id
