#!/usr/bin/env python3
"""
Run offline AI model evaluation and commit results.

Usage:
    python scripts/run_evaluation.py

This loads trained models for all tenants, evaluates on a holdout set,
and writes evaluation artifacts to apps/ai/data/eval/.

Required: sentence-transformers, scikit-learn, numpy (from requirements.txt)
"""
import json
import logging
import sys
from datetime import datetime, timezone
from pathlib import Path

# Add the app directory to the path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "app"))

from app.services.evaluation_service import evaluate_all_tenants, EVAL_DIR
from app.services.training_service import generate_training_data, seed_and_train
from app.services.model_registry import model_registry

logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
logger = logging.getLogger("run_evaluation")


def main():
    """Train models (if needed), evaluate all tenants, and save results."""
    logger.info("🔍 Starting AI model evaluation...")

    # Ensure models are trained
    logger.info("📚 Training models (if not already trained)...")
    train_results = seed_and_train(samples_per_category=50, force_retrain=False)
    for tenant, result in train_results.items():
        logger.info(f"   Tenant {tenant}: {result.get('status', 'trained')}")

    # Run evaluation on all tenants
    logger.info("🧪 Running evaluation on all tenants...")
    eval_results = evaluate_all_tenants()

    # Write combined evaluation report
    report = {
        "evaluated_at": datetime.now(timezone.utc).isoformat(),
        "tenants": eval_results,
        "summary": {
            "tenant_count": len(eval_results),
            "overall_accuracy": (
                sum(r.get("overall_accuracy", 0) for r in eval_results.values())
                / len(eval_results)
                if eval_results
                else 0
            ),
        },
    }

    report_path = EVAL_DIR / "evaluation_report.json"
    with open(report_path, "w") as f:
        json.dump(report, f, indent=2)

    logger.info(f"✅ Evaluation report written to {report_path}")
    logger.info(
        f"   Overall accuracy: {report['summary']['overall_accuracy']:.3f}"
    )
    logger.info(f"   Tenants evaluated: {report['summary']['tenant_count']}")


if __name__ == "__main__":
    main()
