"""
Unit tests for the AI triage model.
Covers training, prediction, confidence scoring, and persistence.
"""

import tempfile
from pathlib import Path
from unittest.mock import MagicMock, patch

import numpy as np
import pytest

from app.models.triage_model import CONFIDENCE_THRESHOLD, TriageModel

# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------


@pytest.fixture
def training_data():
    """Small synthetic dataset for fast unit tests."""
    return [
        {
            "title": "Cannot send email",
            "description": "Outlook not working",
            "category": "Email/Exchange",
            "priority": "P2 - High",
            "assignee": "jen@corp.com",
            "tenant_id": "tenant-1",
        },
        {
            "title": "Email not receiving",
            "description": "No new emails",
            "category": "Email/Exchange",
            "priority": "P3 - Medium",
            "assignee": "jen@corp.com",
            "tenant_id": "tenant-1",
        },
        {
            "title": "Laptop screen cracked",
            "description": "Screen broken after drop",
            "category": "Hardware",
            "priority": "P3 - Medium",
            "assignee": "mike@corp.com",
            "tenant_id": "tenant-1",
        },
        {
            "title": "Keyboard not typing",
            "description": "Keys stuck",
            "category": "Hardware",
            "priority": "P4 - Low",
            "assignee": "mike@corp.com",
            "tenant_id": "tenant-1",
        },
        {
            "title": "WiFi not connecting",
            "description": "No internet access",
            "category": "Network",
            "priority": "P1 - Critical",
            "assignee": "steve@corp.com",
            "tenant_id": "tenant-1",
        },
        {
            "title": "VPN timeout",
            "description": "Cannot connect to VPN",
            "category": "Network",
            "priority": "P2 - High",
            "assignee": "steve@corp.com",
            "tenant_id": "tenant-1",
        },
        {
            "title": "App crashes on startup",
            "description": "Software crashes",
            "category": "Software",
            "priority": "P3 - Medium",
            "assignee": "sarah@corp.com",
            "tenant_id": "tenant-1",
        },
        {
            "title": "License expired",
            "description": "Software license invalid",
            "category": "Software",
            "priority": "P2 - High",
            "assignee": "sarah@corp.com",
            "tenant_id": "tenant-1",
        },
        {
            "title": "Cannot log in",
            "description": "Invalid credentials",
            "category": "Access",
            "priority": "P2 - High",
            "assignee": "alex@corp.com",
            "tenant_id": "tenant-1",
        },
        {
            "title": "Password reset needed",
            "description": "Forgot password",
            "category": "Access",
            "priority": "P3 - Medium",
            "assignee": "alex@corp.com",
            "tenant_id": "tenant-1",
        },
    ]


# ---------------------------------------------------------------------------
# Tests
# ---------------------------------------------------------------------------


def test_confidence_threshold_default():
    """Default confidence threshold should be 0.7."""
    assert CONFIDENCE_THRESHOLD == 0.7


def test_model_initial_state():
    """Model should start untrained."""
    model = TriageModel(tenant_id="tenant-test")
    assert model.is_trained is False
    assert model.category_clf is None
    assert model.embedding_model is None


@patch("app.models.triage_model.SentenceTransformer")
def test_train_and_predict(mock_embedding_cls, training_data):
    """Train on synthetic data and verify predictions return valid structure."""
    # Mock the embedding model to return deterministic vectors
    mock_embedding = MagicMock()
    mock_embedding.encode.return_value = np.array(
        [
            [0.1, 0.2, 0.3, 0.4],
            [0.1, 0.2, 0.3, 0.4],
            [0.5, 0.6, 0.7, 0.8],
            [0.5, 0.6, 0.7, 0.8],
            [0.9, 1.0, 1.1, 1.2],
            [0.9, 1.0, 1.1, 1.2],
            [0.2, 0.3, 0.4, 0.5],
            [0.2, 0.3, 0.4, 0.5],
            [0.3, 0.4, 0.5, 0.6],
            [0.3, 0.4, 0.5, 0.6],
        ]
    )
    mock_embedding_cls.return_value = mock_embedding

    model = TriageModel(tenant_id="tenant-1")
    metrics = model.train(training_data)

    assert model.is_trained is True
    assert model.model_version is not None
    assert "category_accuracy" in metrics
    assert "priority_accuracy" in metrics
    assert "assignee_accuracy" in metrics
    assert metrics["category_accuracy"] > 0
    assert metrics["priority_accuracy"] > 0

    # Predict
    result = model.predict(
        title="Cannot send email on Outlook",
        description="Outlook is not connecting to the server",
        confidence_threshold=0.7,
    )

    assert "category" in result
    assert "priority" in result
    assert "assignee" in result
    assert "model_version" in result
    assert "requires_confirmation" in result
    assert 0 <= result["category"]["confidence"] <= 1
    assert 0 <= result["priority"]["confidence"] <= 1
    assert 0 <= result["assignee"]["confidence"] <= 1
    assert isinstance(result["requires_confirmation"], bool)


def test_predict_untrained_raises():
    """Prediction on untrained model should raise ValueError."""
    model = TriageModel(tenant_id="tenant-test")
    with pytest.raises(ValueError, match="not trained"):
        model.predict(title="test", description="test")


@patch("app.models.triage_model.SentenceTransformer")
def test_model_save_and_load(mock_embedding_cls, training_data):
    """Model should save to disk and load correctly."""
    mock_embedding = MagicMock()
    mock_embedding.encode.return_value = np.array(
        [
            [0.1, 0.2, 0.3, 0.4],
            [0.1, 0.2, 0.3, 0.4],
            [0.5, 0.6, 0.7, 0.8],
            [0.5, 0.6, 0.7, 0.8],
            [0.9, 1.0, 1.1, 1.2],
            [0.9, 1.0, 1.1, 1.2],
            [0.2, 0.3, 0.4, 0.5],
            [0.2, 0.3, 0.4, 0.5],
            [0.3, 0.4, 0.5, 0.6],
            [0.3, 0.4, 0.5, 0.6],
        ]
    )
    mock_embedding_cls.return_value = mock_embedding

    model = TriageModel(tenant_id="tenant-1")
    model.train(training_data)

    with tempfile.TemporaryDirectory() as tmpdir:
        save_path = Path(tmpdir) / "test_model.pkl"
        model.save(path=save_path)
        assert save_path.exists()

        loaded = TriageModel.load(save_path)
        assert loaded.is_trained is True
        assert loaded.model_version == model.model_version
        assert loaded.tenant_id == "tenant-1"

        # Predictions should match
        r1 = model.predict(title="test ticket", description="test desc")
        r2 = loaded.predict(title="test ticket", description="test desc")
        assert r1["category"]["id"] == r2["category"]["id"]
        assert r1["priority"]["id"] == r2["priority"]["id"]
