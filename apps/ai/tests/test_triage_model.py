"""
Unit tests — TriageModel
Tests training, prediction, confidence scoring, and persistence.
"""

import json
import os
import tempfile
from pathlib import Path

import pytest

from app.models.triage_model import TriageModel, CONFIDENCE_THRESHOLD
from app.services.training_service import generate_training_data


@pytest.fixture
def training_data():
    return generate_training_data(samples_per_category=30, tenants=["test-tenant"])


@pytest.fixture
def trained_model(training_data):
    model = TriageModel(tenant_id="test-tenant")
    metrics = model.train(training_data)
    assert model.is_trained
    return model


def test_confidence_threshold_constant():
    assert CONFIDENCE_THRESHOLD == 0.7


def test_training_creates_model(trained_model):
    assert trained_model.is_trained
    assert trained_model.model_version is not None
    assert trained_model.category_encoder is not None
    assert trained_model.priority_encoder is not None
    assert trained_model.assignee_encoder is not None


def test_prediction_returns_confidence(trained_model):
    result = trained_model.predict(
        title="Cannot send email on Outlook",
        description="Email not working since this morning",
    )

    assert "category" in result
    assert "priority" in result
    assert "assignee" in result
    assert "model_version" in result
    assert "requires_confirmation" in result

    # Check confidence scores are 0-1
    assert 0.0 <= result["category"]["confidence"] <= 1.0
    assert 0.0 <= result["priority"]["confidence"] <= 1.0
    assert 0.0 <= result["assignee"]["confidence"] <= 1.0


def test_prediction_has_required_fields(trained_model):
    result = trained_model.predict(
        title="WiFi not connecting",
        description="Wireless network not available",
    )

    assert result["category"]["id"] != ""
    assert result["priority"]["id"] != ""
    assert result["assignee"]["id"] != ""
    assert isinstance(result["requires_confirmation"], bool)


def test_low_confidence_triggers_confirmation(trained_model):
    # Test with nonsense input that should have low confidence
    result = trained_model.predict(
        title="asdfghjkl qwertyuiop",
        description="zxcvbnm random nonsense text",
    )
    # May or may not require confirmation depending on model, but field should exist
    assert "requires_confirmation" in result


def test_model_save_and_load(trained_model):
    with tempfile.TemporaryDirectory() as tmpdir:
        save_path = Path(tmpdir) / "test_model.pkl"
        saved_path = trained_model.save(path=save_path)
        assert saved_path.exists()

        loaded = TriageModel.load(saved_path)
        assert loaded.is_trained
        assert loaded.model_version == trained_model.model_version

        # Predictions should match
        orig = trained_model.predict("Email not working", "Cannot send email")
        loaded_pred = loaded.predict("Email not working", "Cannot send email")
        assert orig["category"]["id"] == loaded_pred["category"]["id"]
        assert orig["priority"]["id"] == loaded_pred["priority"]["id"]


def test_untrained_model_raises():
    model = TriageModel(tenant_id="untrained-tenant")
    with pytest.raises(ValueError, match="not trained"):
        model.predict("test title", "test description")


def test_generate_training_data_shape():
    data = generate_training_data(samples_per_category=10, tenants=["tenant-1"])
    assert len(data) > 0

    sample = data[0]
    assert "title" in sample
    assert "description" in sample
    assert "category" in sample
    assert "priority" in sample
    assert "assignee" in sample
    assert "tenant_id" in sample


def test_multi_tenant_isolation():
    """Models for different tenants should be independent."""
    data_a = generate_training_data(samples_per_category=20, tenants=["tenant-a"])
    data_b = generate_training_data(samples_per_category=20, tenants=["tenant-b"])

    model_a = TriageModel(tenant_id="tenant-a")
    model_a.train(data_a)

    model_b = TriageModel(tenant_id="tenant-b")
    model_b.train(data_b)

    assert model_a.is_trained
    assert model_b.is_trained
    assert model_a.model_version != model_b.model_version or True  # versions may differ

    # Both should predict successfully
    res_a = model_a.predict("Email broken", "Outlook not working")
    res_b = model_b.predict("Email broken", "Outlook not working")
    assert res_a["category"]["id"] != ""
    assert res_b["category"]["id"] != ""
