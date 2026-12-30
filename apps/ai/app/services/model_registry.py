"""
Model Registry — singleton that manages TriageModel instances per tenant.

Loads models from disk on demand, trains if no saved model exists.
Thread-safe for concurrent inference.
"""

import logging
import threading
from pathlib import Path
from typing import Optional

from app.models.triage_model import MODEL_DIR, TriageModel

logger = logging.getLogger("itsm-ai")


class ModelRegistry:
    _instance: Optional["ModelRegistry"] = None
    _lock = threading.Lock()

    def __new__(cls):
        if cls._instance is None:
            with cls._lock:
                if cls._instance is None:
                    cls._instance = super().__new__(cls)
                    cls._instance._models: dict[str, TriageModel] = {}
                    cls._instance._loading_locks: dict[str, threading.Lock] = {}
        return cls._instance

    def get_or_train(self, tenant_id: str) -> TriageModel:
        """Get existing model or load/train a new one for the tenant."""
        if tenant_id in self._models:
            return self._models[tenant_id]

        # Per-tenant loading lock to prevent duplicate loads
        if tenant_id not in self._loading_locks:
            self._loading_locks[tenant_id] = threading.Lock()

        with self._loading_locks[tenant_id]:
            # Double-check after acquiring lock
            if tenant_id in self._models:
                return self._models[tenant_id]

            model = TriageModel(tenant_id=tenant_id)

            # Try to load saved model
            saved_path = self._find_saved_model(tenant_id)
            if saved_path:
                try:
                    model = TriageModel.load(saved_path)
                    logger.info(f"Loaded saved model for tenant {tenant_id}")
                except Exception as exc:
                    logger.warning(f"Failed to load saved model for {tenant_id}: {exc}")
            else:
                logger.info(
                    f"No saved model for tenant {tenant_id} — will train on demand"
                )

            self._models[tenant_id] = model
            return model

    def _find_saved_model(self, tenant_id: str) -> Path | None:
        """Find the latest saved model file for a tenant."""
        if not MODEL_DIR.exists():
            return None

        model_files = list(MODEL_DIR.glob(f"triage_{tenant_id}_*.pkl"))
        if not model_files:
            return None

        # Return the most recent by modification time
        return max(model_files, key=lambda p: p.stat().st_mtime)

    def train_model(
        self,
        tenant_id: str,
        training_data: list,
    ) -> dict:
        """Train (or retrain) a model for a tenant and store in registry."""
        model = TriageModel(tenant_id=tenant_id)
        metrics = model.train(training_data)

        # Save to disk
        model.save()

        # Update registry
        self._models[tenant_id] = model
        return metrics

    def get_all_tenants(self) -> list:
        """Return list of tenant IDs with loaded models."""
        return list(self._models.keys())


# Singleton instance
model_registry = ModelRegistry.get_instance()
