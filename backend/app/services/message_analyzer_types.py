"""Shared dataclass for detection indicators."""

from dataclasses import dataclass, asdict


@dataclass
class IndicatorResult:
    code: str
    label: str
    category: str
    severity: str  # info | low | medium | high | critical
    weight: int
    evidence_snippet: str
    explanation_en: str
    explanation_ta: str

    def to_dict(self) -> dict:
        return asdict(self)
