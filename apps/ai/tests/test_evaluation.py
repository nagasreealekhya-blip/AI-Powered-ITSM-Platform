"""
Unit tests — Evaluation Service
Tests offline model evaluation metrics.
"""

from app.services.evaluation_service import evaluate_model, _calibration_curve
from app.models.triage_model import TriageModel
from app.services.training_service import generate_training_data


def test_calibration_curve():
    confidences = [0.1, 0.2, 0.5, 0.8, 0.9]
    accuracies = [0, 0, 1, 1, 1]
    bins = _calibration_curve(confidences, accuracies, n_bins=5)
    assert len(bins) == 5
    for bin_item in bins:
        assert "range" in bin_item
        assert "count" in bin_item
        if bin_item["count"] > 0:
            assert bin_item["accuracy"] is not None
            assert bin_item["avg_confidence"] is not None


def test_evaluate_model_requires_trained():
    model = TriageModel(tenant_id="eval-tenant")
    data = generate_training_data(samples_per_category=10, tenants=["eval-tenant"])
    result = evaluate_model("eval-tenant", model, data)
    assert result.get("error") == "model_not_trained"


def test_evaluate_model_produces_metrics():
    data = generate_training_data(samples_per_category=30, tenants=["eval-tenant"])

    # Train model
    model = TriageModel(tenant_id="eval-tenant")
    model.train(data)

    # Evaluate on holdout (different data)
    test_data = generate_training_data(samples_per_category=10, tenants=["eval-tenant"])
    result = evaluate_model("eval-tenant", model, test_data)

    assert "error" not in result
    assert "overall_accuracy" in result
    assert "category" in result
    assert "priority" in result
    assert "assignee" in result
    assert "test_samples" in result
    assert "model_version" in result
    assert 0.0 <= result["overall_accuracy"] <= 1.0
    assert result["category"]["accuracy"] >= 0.0
    assert result["priority"]["accuracy"] >= 0.0
    assert result["assignee"]["accuracy"] >= 0.0
