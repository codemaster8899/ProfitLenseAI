from __future__ import annotations

from typing import Protocol


class NarrativeProvider(Protocol):
    source: str

    def enrich(self, analysis_id: str) -> None:
        """Attach language later. Phase 1 must not change calculated figures."""
