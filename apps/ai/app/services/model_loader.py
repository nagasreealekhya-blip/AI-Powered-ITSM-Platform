"""Model loader — loads AI models at startup (Sprint 3+ implementation)."""

import logging

logger = logging.getLogger("itsm-ai")


class ModelLoader:
    def __init__(self):
        self.models = {}

    async def load_all(self):
        """Load all AI models. Placeholder until Sprint 3 ML implementation."""
        logger.info("Loading AI models (placeholder — Sprint 3)...")
        self.models["triage"] = {"version": "placeholder", "loaded": True}
        self.models["priority"] = {"version": "placeholder", "loaded": True}
        self.models["assignment"] = {"version": "placeholder", "loaded": True}
        logger.info("✅ All models loaded")

    def get(self, name: str):
        return self.models.get(name)
