import json
import logging
import os
from datetime import datetime
from pathlib import Path
from typing import Dict, Any, List

import httpx
import numpy as np

from app.models.triage_model import TriageModel
from app.services.model_registry import ModelRegistry

logger = logging.getLogger("itsm-ai")

API_BASE_URL = os.getenv("NESTJS_API_URL", "http://localhost:3000")
DISPARITY_THRESHOLD = 0.05


async def fetch_tickets_for_bias(
    tenant_id: str, limit: int = 5000
) -> List[Dict[str, Any]]:
    async with httpx.AsyncClient(timeout=30.0) as client:
        resp = await client.get(
            f"{API_BASE_URL}/api/v1/incidents",
            params={"tenantId": tenant_id, "limit": limit},
        )
        if resp.status_code != 200:
            return []
        data = resp.json()
        return data.get("data", data) if isinstance(data, dict) else data


def evaluate_bias(
    tenant_id: str,
    model: TriageModel,
    tickets: List[Dict[str, Any]],
) -> Dict[str, Any]:
    if not model.is_trained:
        return {"error": "model_not_trained"}

    by_category: Dict[str, List[Dict[str, Any]]] = {}
    for t in tickets:
        cat = (t.get("category") or {}).get("name", "Unknown")
        by_category.setdefault(cat, []).append(t)

    category_results = {}
    accuracies = []

    for cat, samples in by_category.items():
        if len(samples) < 5:
            continue

        correct = 0
        total = 0
        for s in samples:
            try:
                result = model.predict(
                    title=s.get("title", ""),
                    description=s.get("description", ""),
                    confidence_threshold=0.7,
                )
                predicted_cat = result["category"]["id"]
                actual_cat = (s.get("category") or {}).get("name", "unknown")
                if predicted_cat == actual_cat:
                    correct += 1
                total += 1
            except Exception:
                continue

        if total > 0:
            acc = correct / total
            category_results[cat] = {
                "accuracy": round(float(acc), 4),
                "samples": total,
            }
            accuracies.append(acc)

    if not accuracies:
        return {"error": "insufficient_data"}

    max_acc = max(accuracies)
    min_acc = min(accuracies)
    disparity = max_acc - min_acc
    biased = disparity > DISPARITY_THRESHOLD

    return {
        "tenant_id": tenant_id,
        "evaluated_at": datetime.utcnow().isoformat(),
        "categories_evaluated": len(category_results),
        "category_results": category_results,
        "max_accuracy": round(float(max_acc), 4),
        "min_accuracy": round(float(min_acc), 4),
        "disparity": round(float(disparity), 4),
        "disparity_threshold": DISPARITY_THRESHOLD,
        "biased": biased,
    }


async def run_bias_audit(tenant_id: str) -> Dict[str, Any]:
    registry = ModelRegistry.get_instance()
    model = registry.get_or_train(tenant_id)

    if not model.is_trained:
        return {"status": "model_not_trained", "tenant_id": tenant_id}

    tickets = await fetch_tickets_for_bias(tenant_id)
    if len(tickets) < 50:
        return {
            "status": "insufficient_data",
            "tenant_id": tenant_id,
            "count": len(tickets),
        }

    results = evaluate_bias(tenant_id, model, tickets)

    if "error" in results:
        return results

    if results["biased"]:
        logger.warning(
            f"BIAS DETECTED for tenant {tenant_id}: "
            f"disparity {results['disparity']:.2%} > threshold {DISPARITY_THRESHOLD:.2%}"
        )
    else:
        logger.info(
            f"No significant bias for tenant {tenant_id}: "
            f"disparity {results['disparity']:.2%}"
        )

    audit_dir = Path(__file__).resolve().parent.parent / "data" / "bias"
    audit_dir.mkdir(parents=True, exist_ok=True)
    report_file = (
        audit_dir
        / f"bias_{tenant_id}_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}.json"
    )
    with open(report_file, "w") as f:
        json.dump(results, f, indent=2)

    return results


if __name__ == "__main__":
    import asyncio

    asyncio.run(run_bias_audit("00000000-0000-0000-0000-000000000001"))