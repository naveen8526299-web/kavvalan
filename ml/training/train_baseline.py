"""Train an optional baseline scikit-learn TF-IDF + LogisticRegression classifier.

Note: KAAVAL's live detection engine uses transparent deterministic weighted
indicators (never presenting heuristic scores as ML probabilities). This script
demonstrates a reproducible ML training pipeline using the bundled sample dataset.
"""

import csv
from pathlib import Path

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report
from sklearn.pipeline import Pipeline
import joblib

ROOT = Path(__file__).resolve().parents[2]
DATA_PATH = ROOT / "ml" / "dataset" / "sample_messages.csv"
MODEL_OUT = ROOT / "ml" / "models" / "baseline_scam_clf.joblib"


def main() -> None:
    texts, labels = [], []
    with DATA_PATH.open("r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            texts.append(row["text"])
            labels.append(1 if row["label"] == "scam" else 0)

    X_train, X_test, y_train, y_test = train_test_split(
        texts, labels, test_size=0.25, random_state=42, stratify=labels
    )

    pipe = Pipeline([
        ("tfidf", TfidfVectorizer(stop_words="english", ngram_range=(1, 2))),
        ("clf", LogisticRegression(max_iter=500, random_state=42)),
    ])
    pipe.fit(X_train, y_train)
    preds = pipe.predict(X_test)
    print("Baseline KAAVAL Classifier Evaluation (synthetic sample dataset):")
    print(classification_report(y_test, preds, target_names=["benign", "scam"], zero_division=0))

    MODEL_OUT.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(pipe, MODEL_OUT)
    print(f"Saved model artifact to {MODEL_OUT}")


if __name__ == "__main__":
    main()
