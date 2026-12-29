"""Transparent deterministic risk scoring engine.

Scores range from 0 to 100 and are strictly heuristic risk indicators,
NEVER statistical probabilities of fraud.
"""

from typing import List, Tuple
from backend.app.services.message_analyzer_types import IndicatorResult

SCORING_DISCLAIMER = (
    "This score (0-100) is a deterministic heuristic risk index derived from "
    "weighted warning indicators. It is not a probability of fraud and cannot "
    "block bank or UPI transactions."
)


def classify_risk(score: int) -> str:
    if score >= 75:
        return "CRITICAL"
    if score >= 50:
        return "HIGH"
    if score >= 25:
        return "MEDIUM"
    return "LOW"


def classify_tier(score: int) -> str:
    """Simplified 3-level product risk tier: LOW | SUSPICIOUS | HIGH."""
    if score >= 50:
        return "HIGH"
    if score >= 25:
        return "SUSPICIOUS"
    return "LOW"


def calculate_risk_score(
    indicators: List[IndicatorResult],
    max_campaign_similarity: float = 0.0,
) -> Tuple[int, str, str]:
    """Compute a deterministic 0-100 score from weighted indicators.

    Returns (score, risk_level, scoring_method).
    Similarity alone never pushes a benign message to high risk — it adds at most
    a modest contextual boost (0-10) when cosine similarity is strong (>= 0.45).
    """
    raw_total = sum(max(0, int(ind.weight)) for ind in indicators)

    # Small capped contextual adjustment if strong similarity to a stored scam campaign
    scoring_method = "deterministic_heuristic"
    if max_campaign_similarity >= 0.60 and raw_total > 0:
        raw_total += 10
        scoring_method = "deterministic_heuristic+tfidf_context"
    elif max_campaign_similarity >= 0.45 and raw_total > 0:
        raw_total += 6
        scoring_method = "deterministic_heuristic+tfidf_context"

    # Combo floor: credential theft + coercion/urgency is always at least HIGH
    codes = {i.code for i in indicators}
    has_cred = bool(codes & {"UPI_PIN_REQUEST", "OTP_REQUEST", "REMOTE_ACCESS_APP"})
    has_pressure = bool(codes & {"ACCOUNT_BLOCK_THREAT", "URGENCY_PRESSURE", "REFUND_CASHBACK_DECEPTION"})
    if has_cred and has_pressure and raw_total < 75:
        raw_total = max(raw_total, 76)
    elif has_cred and raw_total < 55:
        raw_total = max(raw_total, 55)

    score = max(0, min(100, int(raw_total)))
    level = classify_risk(score)
    return score, level, scoring_method
