from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True, slots=True)
class OpportunityNote:
    opportunity_id: str
    explanation: str
    actions: tuple[str, ...]
    experiment: str
    success_metric: str
    risk: str


@dataclass(frozen=True, slots=True)
class Narrative:
    source: str
    provider: str
    model: str | None
    error_code: str | None
    executive_summary: str
    strengths: tuple[str, ...]
    challenges: tuple[str, ...]
    opportunity_notes: tuple[OpportunityNote, ...]
    quick_wins: tuple[str, ...]
    strategic: tuple[str, ...]
    recommendations: tuple[str, ...]
    industry_examples: tuple[str, ...]
    experiments: tuple[str, ...]
    success_metrics: tuple[str, ...]
    risks: tuple[str, ...]
    missing_information: tuple[str, ...]

    def as_dict(self) -> dict[str, object]:
        return {
            "source": self.source,
            "provider": self.provider,
            "model": self.model,
            "error_code": self.error_code,
            "executive_summary": self.executive_summary,
            "strengths": list(self.strengths),
            "challenges": list(self.challenges),
            "opportunity_notes": [
                {
                    "opportunity_id": note.opportunity_id,
                    "explanation": note.explanation,
                    "actions": list(note.actions),
                    "experiment": note.experiment,
                    "success_metric": note.success_metric,
                    "risk": note.risk,
                }
                for note in self.opportunity_notes
            ],
            "quick_wins": list(self.quick_wins),
            "strategic": list(self.strategic),
            "recommendations": list(self.recommendations),
            "industry_examples": list(self.industry_examples),
            "experiments": list(self.experiments),
            "success_metrics": list(self.success_metrics),
            "risks": list(self.risks),
            "missing_information": list(self.missing_information),
        }
