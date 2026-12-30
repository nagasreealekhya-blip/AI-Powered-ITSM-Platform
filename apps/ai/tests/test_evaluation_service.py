"""
Unit tests for the AI evaluation service.
Covers metric computation, calibration, and result persistence.
"""

from unittest.mock import MagicMock, patch

import numpy as np

from app.models.triage_model import TriageModel
from app.services.evaluation_service import _calibration_curve, evaluate_model


def test_calibration_curve_basic():
    """Calibration curve should bin confidences and compute accuracy per bin."""
    confidences = [0.1, 0.2, 0.3, 0.7, 0.8, 0.9]
    accuracies = [0, 0, 1, 1, 1, 1]

    bins = _calibration_curve(confidences, accuracies, n_bins=2)

    assert len(bins) == 2
    # Bin 0: 0.0-0.5 -> confidences [0.1, 0.2, 0.3], accuracies [0,0,1] -> acc 0.333
    assert bins[0]["range"] == "0.0-0.5"
    assert bins[0]["count"] == 3
    assert abs(bins[0]["accuracy"] - 0.3333) < 0.01

    # Bin 1: 0.5-1.0 -> confidences [0.7, 0.8, 0.9], accuracies [1,1,1] -> acc 1.0
    assert bins[1]["range"] == "0.5-1.0"
    assert bins[1]["count"] == 3
    assert bins[1]["accuracy"] == 1.0


def test_calibration_curve_empty_bin():
    """Empty bins should have count 0 and null accuracy."""
    confidences = [0.1, 0.2]
    accuracies = [0, 0]

    bins = _calibration_curve(confidences, accuracies, n_bins=4)

    # Some bins should be empty
    empty_bins = [b for b in bins if b["count"] == 0]
    assert len(empty_bins) > 0
    for b in empty_bins:
        assert b["accuracy"] is None


@patch("app.services.evaluation_service.generate_training_data")
def test_evaluate_model_returns_metrics(mock_generate, tmp_path):
    """evaluate_model should return accuracy, precision, recall, F1, Brier score."""
    # Create a mock trained model
    model = TriageModel(tenant_id="tenant-1")
    model.is_trained = True
    model.model_version = "1.0.test"
    model.category_encoder = MagicMock()
    model.priority_encoder = MagicMock()
    model.assignee_encoder = MagicMock()
    model.category_encoder.transform.return_value = np.array([0])
    model.priority_encoder.transform.return_value = np.array([0])
    model.assignee_encoder.transform.return_value = np.array([0])

    # Mock embeddings
    model._embed_texts = MagicMock(return_value=np.array([[0.1, 0.2, 0.3]]))

    # Mock classifiers
    model.category_clf = MagicMock()
    model.category_clf.predict.return_value = np.array([0])
    model.category_clf.predict_proba.return_value = np.array([[0.9, 0.1]])

    model.priority_clf = MagicMock()
    model.priority_clf.predict.return_value = np.array([0])
    model.priority_clf.predict_proba.return_value = np.array([[0.8, 0.2]])

    model.assignee_clf = MagicMock()
    model.assignee_clf.predict.return_value = np.array([0])
    model.assignee_clf.predict_proba.return_value = np.array([[0.7, 0.3]])

    test_data = [
        {
            "title": "t1",
            "description": "d1",
            "category": "Email",
            "priority": "P2",
            "assignee": "jen",
            "tenant_id": "tenant-1",
        },
    ]
    mock_generate.return_value = test_data

    results = evaluate_model("tenant-1", model, test_data)

    assert results["tenant_id"] == "tenant-1"
    assert results["model_version"] == "1.0.test"
    assert results["test_samples"] == 1
    assert "category" in results
    assert "priority" in results
    assert "assignee" in results
    assert "overall_accuracy" in results
    assert 0 <= results["category"]["accuracy"] <= 1
    assert 0 <= results["overall_accuracy"] <= 1
