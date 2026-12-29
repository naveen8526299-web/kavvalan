"""Campaign fingerprinting using scikit-learn TF-IDF and cosine similarity.

Compares incoming messages against stored scam campaign patterns.
Note: Text similarity alone NEVER classifies a message as fraudulent.
"""

import json
import re
from typing import List

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sqlalchemy.orm import Session

from backend.app.models.entities import Campaign


def _tokenize_simple(text: str) -> set[str]:
    return {t for t in re.findall(r"[a-zA-Z0-9]{3,}", (text or "").lower())}


def match_campaigns(
    db: Session,
    text: str,
    top_k: int = 3,
    min_similarity: float = 0.12,
) -> List[dict]:
    """Return top matching campaigns with cosine similarity scores."""
    cleaned = (text or "").strip()
    if len(cleaned) < 10:
        return []

    campaigns = db.query(Campaign).filter(Campaign.status != "archived").all()
    if not campaigns:
        return []

    corpus = []
    for c in campaigns:
        try:
            keywords = json.loads(c.pattern_keywords_json or "[]")
        except json.JSONDecodeError:
            keywords = []
        kw_text = " ".join(keywords)
        corpus.append(f"{c.name} {c.category} {kw_text} {c.sample_text_sanitized}")

    try:
        vectorizer = TfidfVectorizer(stop_words="english", ngram_range=(1, 2), max_features=2500)
        tfidf_matrix = vectorizer.fit_transform(corpus + [cleaned])
        similarities = cosine_similarity(tfidf_matrix[-1], tfidf_matrix[:-1]).flatten()
    except ValueError:
        return []

    input_tokens = _tokenize_simple(cleaned)
    results = []
    for idx, sim in enumerate(similarities):
        score = float(sim)
        if score < min_similarity:
            continue
        c = campaigns[idx]
        try:
            keywords = json.loads(c.pattern_keywords_json or "[]")
        except json.JSONDecodeError:
            keywords = []
        matched_kw = [
            kw for kw in keywords
            if kw.lower() in cleaned.lower() or bool(_tokenize_simple(kw) & input_tokens)
        ][:6]
        results.append({
            "campaign_id": c.id,
            "name": c.name,
            "category": c.category,
            "similarity_score": round(score, 3),
            "matching_keywords": matched_kw,
            "report_count": c.report_count,
            "is_demo": bool(c.is_demo),
            "note": "Text similarity alone does not confirm fraud. Always verify the sender and request independently.",
        })

    results.sort(key=lambda x: x["similarity_score"], reverse=True)
    return results[:top_k]
