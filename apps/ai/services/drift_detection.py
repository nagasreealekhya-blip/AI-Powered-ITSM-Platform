import json
import logging
import os
from datetime import datetime, timedelta
from pathlib import Path
from typing import Dict, Any, List

import httpx
import numpy as np

from app.models.triage_model import TriageModel
from app.services.model_registry import ModelRegistry

logger = logging.getLogger("itsm-ai")

API_BASE_URL = os.getenv("NESTJS_API_URL", "http://localhost:3000")
DRIFT_THRESHOLD = 0.05  # 5% accuracy drop triggers alert


async def fetch_recent_tickets(
    tenant_id: str, days: int = 7, limit: int = 1000
) -> List[Dict[str, Any]]:
    """Fetch recently resolved tickets for drift evaluation."""
    async with httpx.AsyncClient(timeout=30.0) as client:
        resp = await client.get(
            f"{API_BASE_URL}/api/v1/incidents",
            params={"tenantId": tenant_id, "limit": limit},
        )
        if resp.status_code != 200:
            return []
        data = resp.json()
        tickets = data.get("data", data) if isinstance(data, dict) else data
        cutoff = datetime.utcnow() - timedelta(days=days)
        recent = []
        for t in tickets:
            resolved = t.get("resolvedAt")
            if resolved:
                try:
                    dt = datetime.fromisoformat(resolved.replace("Z", "+00:00"))
                    if dt.replace(tzinfo=None) > cutoff:
                        recent.append(t)
                except Exception:
                    pass
        return recent


def evaluate_drift(
    tenant_id: str,
    model: TriageModel,
    test_data: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """Evaluate model on recent data and compare to baseline accuracy."""
    if not model.is_trained:
        return {"error": "model_not_trained"}

    cat_true, cat_pred = [], []
    pri_true, pri_pred = [], []
    ass_true, ass_pred = [], []

    for sample in test_data:
        try:
            result = model.predict(
                title=sample.get("title", ""),
                description=sample.get("description", ""),
                confidence_threshold=0.7,
            )
            cat_pred.append(result["category"]["id"])
            pri_pred.append(result["priority"]["id"])
            ass_pred.append(result["assignee"]["id"])

            cat_true.append(
                (sample.get("category") or {}).get("name", "unknown")
            )
            pri_true.append(
                (sample.get("priority") or {}).get("name", "unknown")
            )
            ass_true.append(sample.get("assignee", {}).get("email", "unknown"))
        except Exception as e:
            logger.debug(f"Prediction failed for sample: {e}")
            continue

    if not cat_true:
        return {"error": "no_valid_predictions"}

    cat_acc = np.mean([t == p for t, p in zip(cat_true, cat_pred)])
    pri_acc = np.mean([t == p for t, p in zip(pri_true, pri_pred)])
    ass_acc = np.mean([t == p for t, p in zip(ass_true, ass_pred)])
    overall = (cat_acc + pri_acc + ass_acc) / 3

    return {
        "tenant_id": tenant_id,
        "evaluated_at": datetime.utcnow().isoformat(),
        "test_samples": len(test_data),
        "category_accuracy": float(cat_acc),
        "priority_accuracy": float(pri_acc),
        "assignee_accuracy": float(ass_acc),
        "overall_accuracy": float(overall),
    }


async def detect_drift(
    tenant_id: str, baseline_accuracy: float = 0.85
) -> Dict[str, Any]:
    """Run drift detection for a tenant."""
    registry = ModelRegistry.get_instance()
    model = registry.get_or_train(tenant_id)

    if not model.is_trained:
        return {"status": "model_not_trained", "tenant_id": tenant_id}

    test_data = await fetch_recent_tickets(tenant_id)
    if len(test_data) < 10:
        return {
            "status": "insufficient_data",
            "tenant_id": tenant_id,
            "count": len(test_data),
        }

    results = evaluate_drift(tenant_id, model, test_data)

    if "error" in results:
        return results

    accuracy_drop = baseline_accuracy - results["overall_accuracy"]
    drift_detected = accuracy_drop > DRIFT_THRESHOLD

    results["drift_detected"] = drift_detected
    results["accuracy_drop"] = round(float(accuracy_drop), 4)
    results["baseline_accuracy"] = baseline_accuracy
    results["drift_threshold"] = DRIFT_THRESHOLD

    if drift_detected:
        logger.warning(
            f"DRIFT DETECTED for tenant {tenant_id}: "
            f"accuracy dropped {accuracy_drop:.2%} vs baseline"
        )
    else:
        logger.info(
            f"No drift for tenant {tenant_id}: "
            f"accuracy {results['overall_accuracy']:.2%}"
        )

    eval_dir = Path(__file__).resolve().parent.parent / "data" / "drift"
    eval_dir.mkdir(parents=True, exist_ok=True)
    report_file = (
        eval_dir
        / f"drift_{tenant_id}_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}.json"
    )
    with open(report_file, "w") as f:
        json.dump(results, f, indent=2)

    return results


if __name__ == "__main__":
    import asyncio

    asyncio.run(
        detect_drift("00000000-0000-0000-0000-000000000001")
    )