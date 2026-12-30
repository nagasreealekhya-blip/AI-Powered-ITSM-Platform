"""
Triage Model — AI-powered ticket categorization, prioritization, and assignment.

Architecture:
- sentence-transformers (all-MiniLM-L6-v2) for text embeddings
- scikit-learn LogisticRegression / RandomForest classifiers per task
- Multi-tenant aware: trains separate models per tenant or a global model

Every prediction returns a confidence score (0-1) from predict_proba.
Low-confidence results require human confirmation (human-in-the-loop).
"""

import logging
import os
import pickle
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
from sentence_transformers import SentenceTransformer
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    brier_score_loss,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder

logger = logging.getLogger("itsm-ai")

MODEL_DIR = Path(os.getenv("MODEL_PATH", "./models"))
EMBEDDING_MODEL_NAME = "all-MiniLM-L6-v2"
CONFIDENCE_THRESHOLD = 0.7


class TriageModel:
    """
    Multi-task triage model: category, priority, assignee prediction.

    Uses sentence embeddings + calibrated classifiers for confidence scores.
    """

    def __init__(self, tenant_id: str = "default"):
        self.tenant_id = tenant_id
        self.embedding_model: SentenceTransformer | None = None
        self.category_clf: CalibratedClassifierCV | None = None
        self.priority_clf: CalibratedClassifierCV | None = None
        self.assignee_clf: CalibratedClassifierCV | None = None
        self.category_encoder: LabelEncoder | None = None
        self.priority_encoder: LabelEncoder | None = None
        self.assignee_encoder: LabelEncoder | None = None
        self.is_trained = False
        self.model_version = "1.0.0"
        self.trained_at: datetime | None = None
        self.feature_names: list[str] = []

    # ------------------------------------------------------------------
    # Embedding
    # ------------------------------------------------------------------
    def _load_embedding_model(self) -> SentenceTransformer:
        if self.embedding_model is None:
            logger.info(f"Loading sentence-transformers: {EMBEDDING_MODEL_NAME}")
            self.embedding_model = SentenceTransformer(EMBEDDING_MODEL_NAME)
        return self.embedding_model

    def _embed_texts(self, texts: list[str]) -> np.ndarray:
        model = self._load_embedding_model()
        return model.encode(texts, convert_to_numpy=True, show_progress_bar=False)

    # ------------------------------------------------------------------
    # Training
    # ------------------------------------------------------------------
    def train(
        self,
        training_data: list[dict[str, Any]],
        test_size: float = 0.2,
    ) -> dict[str, Any]:
        """
        Train category, priority, and assignee classifiers.

        training_data items:
            { title, description, category, priority, assignee, tenant_id }
        """
        logger.info(f"🧠 Training triage model for tenant: {self.tenant_id}")
        logger.info(f"Training samples: {len(training_data)}")

        # Filter by tenant
        tenant_data = [d for d in training_data if d.get("tenant_id") == self.tenant_id]
        if len(tenant_data) < 10:
            logger.warning(
                f"Insufficient training data for tenant {self.tenant_id}: {len(tenant_data)} samples"
            )
            return {"error": "insufficient_data", "count": len(tenant_data)}

        # Prepare texts
        texts = [f"{d['title']} {d.get('description', '')}" for d in tenant_data]
        X = self._embed_texts(texts)

        # Encode labels
        self.category_encoder = LabelEncoder()
        self.priority_encoder = LabelEncoder()
        self.assignee_encoder = LabelEncoder()

        y_category = self.category_encoder.fit_transform(
            [d["category"] for d in tenant_data]
        )
        y_priority = self.priority_encoder.fit_transform(
            [d["priority"] for d in tenant_data]
        )
        y_assignee = self.assignee_encoder.fit_transform(
            [d["assignee"] for d in tenant_data]
        )

        # Split
        X_train, X_test, y_cat_train, y_cat_test = train_test_split(
            X, y_category, test_size=test_size, random_state=42, stratify=y_category
        )
        _, _, y_pri_train, y_pri_test = train_test_split(
            X, y_priority, test_size=test_size, random_state=42, stratify=y_priority
        )
        _, _, y_ass_train, y_ass_test = train_test_split(
            X, y_assignee, test_size=test_size, random_state=42, stratify=y_assignee
        )

        # Train calibrated classifiers (for reliable confidence scores)
        self.category_clf = CalibratedClassifierCV(
            LogisticRegression(max_iter=1000, class_weight="balanced"), cv=3
        )
        self.priority_clf = CalibratedClassifierCV(
            LogisticRegression(max_iter=1000, class_weight="balanced"), cv=3
        )
        self.assignee_clf = CalibratedClassifierCV(
            RandomForestClassifier(
                n_estimators=100, class_weight="balanced", random_state=42
            ),
            cv=3,
        )

        self.category_clf.fit(X_train, y_cat_train)
        self.priority_clf.fit(X_train, y_pri_train)
        self.assignee_clf.fit(X_train, y_ass_train)

        # Evaluate
        metrics = self._evaluate(X_test, y_cat_test, y_pri_test, y_ass_test)

        self.is_trained = True
        self.trained_at = datetime.now(timezone.utc)
        self.model_version = f"1.0.{int(self.trained_at.timestamp())}"

        logger.info(
            f"✅ Training complete. Version {self.model_version}. "
            f"Cat acc: {metrics['category_accuracy']:.3f}, "
            f"Pri acc: {metrics['priority_accuracy']:.3f}, "
            f"Ass acc: {metrics['assignee_accuracy']:.3f}"
        )

        return {
            "model_version": self.model_version,
            "trained_at": self.trained_at.isoformat(),
            "tenant_id": self.tenant_id,
            "training_samples": len(tenant_data),
            "test_samples": len(X_test),
            **metrics,
        }

    def _evaluate(
        self,
        X_test: np.ndarray,
        y_cat_test: np.ndarray,
        y_pri_test: np.ndarray,
        y_ass_test: np.ndarray,
    ) -> dict[str, Any]:
        """Compute evaluation metrics for all three tasks."""

        def metrics_for(y_true, y_pred, y_proba):
            acc = accuracy_score(y_true, y_pred)
            prec = precision_score(y_true, y_pred, average="macro", zero_division=0)
            rec = recall_score(y_true, y_pred, average="macro", zero_division=0)
            f1 = f1_score(y_true, y_pred, average="macro", zero_division=0)

            # Brier score for calibration (multi-class)
            try:
                brier = brier_score_loss(
                    y_true,
                    y_proba,
                    labels=np.arange(len(self.category_encoder.classes_)),
                )
            except Exception:
                brier = None

            cm = confusion_matrix(y_true, y_pred).tolist()

            return {
                "accuracy": round(acc, 4),
                "precision": round(prec, 4),
                "recall": round(rec, 4),
                "f1": round(f1, 4),
                "brier_score": round(brier, 4) if brier is not None else None,
                "confusion_matrix": cm,
            }

        cat_pred = self.category_clf.predict(X_test)
        cat_proba = self.category_clf.predict_proba(X_test)
        cat_metrics = metrics_for(y_cat_test, cat_pred, cat_proba)

        pri_pred = self.priority_clf.predict(X_test)
        pri_proba = self.priority_clf.predict_proba(X_test)
        pri_metrics = metrics_for(y_pri_test, pri_pred, pri_proba)

        ass_pred = self.assignee_clf.predict(X_test)
        ass_proba = self.assignee_clf.predict_proba(X_test)
        ass_metrics = metrics_for(y_ass_test, ass_pred, ass_proba)

        return {
            "category_accuracy": cat_metrics["accuracy"],
            "category_precision": cat_metrics["precision"],
            "category_recall": cat_metrics["recall"],
            "category_f1": cat_metrics["f1"],
            "category_brier_score": cat_metrics["brier_score"],
            "category_confusion_matrix": cat_metrics["confusion_matrix"],
            "priority_accuracy": pri_metrics["accuracy"],
            "priority_precision": pri_metrics["precision"],
            "priority_recall": pri_metrics["recall"],
            "priority_f1": pri_metrics["f1"],
            "priority_brier_score": pri_metrics["brier_score"],
            "priority_confusion_matrix": pri_metrics["confusion_matrix"],
            "assignee_accuracy": ass_metrics["accuracy"],
            "assignee_precision": ass_metrics["precision"],
            "assignee_recall": ass_metrics["recall"],
            "assignee_f1": ass_metrics["f1"],
            "assignee_brier_score": ass_metrics["brier_score"],
            "assignee_confusion_matrix": ass_metrics["confusion_matrix"],
        }

    # ------------------------------------------------------------------
    # Prediction
    # ------------------------------------------------------------------
    def predict(
        self,
        title: str,
        description: str,
        confidence_threshold: float = CONFIDENCE_THRESHOLD,
    ) -> dict[str, Any]:
        """
        Predict category, priority, assignee with confidence scores.

        Returns:
            {
              category: { id, name, confidence },
              priority: { id, name, confidence },
              assignee: { id, name, confidence },
              model_version: str,
              requires_confirmation: bool,
            }
        """
        if not self.is_trained:
            raise ValueError(f"Model not trained for tenant: {self.tenant_id}")

        text = f"{title} {description or ''}"
        X = self._embed_texts([text])

        # Category
        cat_proba = self.category_clf.predict_proba(X)[0]
        cat_idx = int(np.argmax(cat_proba))
        cat_confidence = float(cat_proba[cat_idx])
        cat_label = self.category_encoder.inverse_transform([cat_idx])[0]

        # Priority
        pri_proba = self.priority_clf.predict_proba(X)[0]
        pri_idx = int(np.argmax(pri_proba))
        pri_confidence = float(pri_proba[pri_idx])
        pri_label = self.priority_encoder.inverse_transform([pri_idx])[0]

        # Assignee
        ass_proba = self.assignee_clf.predict_proba(X)[0]
        ass_idx = int(np.argmax(ass_proba))
        ass_confidence = float(ass_proba[ass_idx])
        ass_label = self.assignee_encoder.inverse_transform([ass_idx])[0]

        requires_confirmation = (
            cat_confidence < confidence_threshold
            or pri_confidence < confidence_threshold
            or ass_confidence < confidence_threshold
        )

        return {
            "category": {
                "id": cat_label,
                "name": cat_label,
                "confidence": round(cat_confidence, 4),
            },
            "priority": {
                "id": pri_label,
                "name": pri_label,
                "confidence": round(pri_confidence, 4),
            },
            "assignee": {
                "id": ass_label,
                "name": ass_label,
                "confidence": round(ass_confidence, 4),
            },
            "model_version": self.model_version,
            "requires_confirmation": requires_confirmation,
            "confidence_threshold": confidence_threshold,
        }

    # ------------------------------------------------------------------
    # Persistence
    # ------------------------------------------------------------------
    def save(self, path: Path | None = None) -> Path:
        """Save model to disk (pickle)."""
        save_path = (
            path or MODEL_DIR / f"triage_{self.tenant_id}_{self.model_version}.pkl"
        )
        save_path.parent.mkdir(parents=True, exist_ok=True)

        payload = {
            "tenant_id": self.tenant_id,
            "model_version": self.model_version,
            "trained_at": self.trained_at.isoformat() if self.trained_at else None,
            "is_trained": self.is_trained,
            "category_encoder": self.category_encoder,
            "priority_encoder": self.priority_encoder,
            "assignee_encoder": self.assignee_encoder,
            "category_clf": self.category_clf,
            "priority_clf": self.priority_clf,
            "assignee_clf": self.assignee_clf,
            "embedding_model_name": EMBEDDING_MODEL_NAME,
        }

        with open(save_path, "wb") as f:
            pickle.dump(payload, f)

        logger.info(f"💾 Model saved to {save_path}")
        return save_path

    @classmethod
    def load(cls, path: Path) -> "TriageModel":
        """Load model from disk."""
        with open(path, "rb") as f:
            payload = pickle.load(f)

        model = cls(tenant_id=payload["tenant_id"])
        model.model_version = payload["model_version"]
        model.trained_at = (
            datetime.fromisoformat(payload["trained_at"])
            if payload["trained_at"]
            else None
        )
        model.is_trained = payload["is_trained"]
        model.category_encoder = payload["category_encoder"]
        model.priority_encoder = payload["priority_encoder"]
        model.assignee_encoder = payload["assignee_encoder"]
        model.category_clf = payload["category_clf"]
        model.priority_clf = payload["priority_clf"]
        model.assignee_clf = payload["assignee_clf"]

        # Load embedding model (separate, not pickled)
        model._load_embedding_model()

        logger.info(f"📂 Model loaded from {path} (version {model.model_version})")
        return model
