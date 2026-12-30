"""
Incident Prediction Endpoint — GET /api/v1/ai/predict

Forecasts incident volume and SLA breach risk using historical ticket data.
"""

import logging

from fastapi import APIRouter, HTTPException, Request, status
from pydantic import BaseModel

from app.api.security import require_trusted_tenant

logger = logging.getLogger("itsm-ai")
router = APIRouter()


class PredictionResponse(BaseModel):
    tenantId: str
    predictedVolume: int
    riskLevel: str  # 'low', 'medium', 'high'
    breachRiskPercent: float
    topRiskCategories: list[str]
    forecastDate: str
    modelVersion: str


@router.get("/predict", response_model=PredictionResponse, tags=["prediction"])
async def predict_incidents(
    tenantId: str,
    http_request: Request,
    horizonDays: int | None = 7,
):
    """
    Predict incident volume and SLA breach risk.

    - Uses historical ticket trends to forecast volume
    - Identifies categories with highest breach risk
    - Returns risk level and breach probability
    """
    trusted_tenant_id = require_trusted_tenant(http_request, tenantId)
    try:
        import datetime

        import httpx

        # Fetch historical tickets from NestJS API
        ai_service_url = os_getenv("NESTJS_API_URL", "http://localhost:3000")
        historical = []
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                resp = await client.get(
                    f"{ai_service_url}/api/v1/incidents",
                    params={"tenantId": trusted_tenant_id, "limit": 500},
                )
                if resp.status_code == 200:
                    data = resp.json()
                    historical = (
                        data.get("data", data) if isinstance(data, dict) else data
                    )
        except Exception:
            logger.debug(f"Could not fetch historical tickets for {trusted_tenant_id}")

        # Simple time-series prediction
        recent_count = len([t for t in historical if _is_recent(t, days=30)])
        avg_daily = recent_count / 30 if recent_count else 5
        predicted_volume = int(avg_daily * horizonDays)

        # Breach risk based on recent breach rate
        breached = len([t for t in historical if t.get("slaBreached")])
        breach_rate = (breached / len(historical)) if historical else 0.1
        breach_risk_percent = round(breach_rate * 100, 1)

        # Risk categories from recent data
        category_counts: dict[str, int] = {}
        for t in historical:
            cat = (t.get("category") or {}).get("name", "Unknown")
            category_counts[cat] = category_counts.get(cat, 0) + 1
        top_risk = sorted(category_counts, key=category_counts.get, reverse=True)[:3]

        # Risk level
        if predicted_volume > 50 or breach_risk_percent > 30:
            risk_level = "high"
        elif predicted_volume > 20 or breach_risk_percent > 15:
            risk_level = "medium"
        else:
            risk_level = "low"

        forecast_date = (
            datetime.datetime.utcnow() + datetime.timedelta(days=horizonDays)
        ).isoformat()

        return PredictionResponse(
            tenantId=trusted_tenant_id,
            predictedVolume=predicted_volume,
            riskLevel=risk_level,
            breachRiskPercent=breach_risk_percent,
            topRiskCategories=top_risk,
            forecastDate=forecast_date,
            modelVersion="prediction-v1.0",
        )

    except Exception as exc:
        logger.exception(f"Prediction error: {exc}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Prediction service temporarily unavailable",
        )


def _is_recent(ticket: dict, days: int = 30) -> bool:
    try:
        import datetime

        created = ticket.get("createdAt")
        if not created:
            return False
        dt = datetime.datetime.fromisoformat(created)
        cutoff = datetime.datetime.now(datetime.UTC) - datetime.timedelta(days=days)
        return dt > cutoff
    except Exception:
        return False


def os_getenv(key: str, default: str) -> str:
    import os

    return os.getenv(key, default)
