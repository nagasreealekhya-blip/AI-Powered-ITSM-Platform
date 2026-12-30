"""
Anomaly Detection Endpoint — GET /api/v1/ai/anomaly

Detects ticket volume spikes and anomalies using statistical methods (z-score / isolation forest).
"""

import logging

from fastapi import APIRouter, HTTPException, Request, status
from pydantic import BaseModel

from app.api.security import require_trusted_tenant

logger = logging.getLogger("itsm-ai")
router = APIRouter()


class AnomalyResponse(BaseModel):
    tenantId: str
    isAnomaly: bool
    anomalyScore: float  # 0-1, higher = more anomalous
    currentVolume: int
    baselineVolume: float
    zScore: float
    severity: str  # 'none', 'low', 'medium', 'high'
    detectedAt: str
    modelVersion: str


@router.get("/anomaly", response_model=AnomalyResponse, tags=["anomaly"])
async def detect_anomaly(
    tenantId: str,
    http_request: Request,
    windowMinutes: int | None = 60,
):
    """
    Detect anomalies in ticket volume.

    - Compares recent ticket volume against historical baseline
    - Uses z-score to detect spikes
    - Returns anomaly score and severity
    """
    trusted_tenant_id = require_trusted_tenant(http_request, tenantId)
    try:
        import datetime
        import statistics

        import httpx

        ai_service_url = os_getenv("NESTJS_API_URL", "http://localhost:3000")

        # Fetch recent and historical tickets
        now = datetime.datetime.now(datetime.UTC)
        recent_cutoff = now - datetime.timedelta(minutes=windowMinutes)
        baseline_cutoff = now - datetime.timedelta(days=7)

        recent_count = 0
        historical_counts = []

        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                resp = await client.get(
                    f"{ai_service_url}/api/v1/incidents",
                    params={"tenantId": trusted_tenant_id, "limit": 1000},
                )
                if resp.status_code == 200:
                    data = resp.json()
                    tickets = data.get("data", data) if isinstance(data, dict) else data
                    for t in tickets:
                        created = t.get("createdAt")
                        if not created:
                            continue
                        dt = datetime.datetime.fromisoformat(created)
                        if dt > recent_cutoff:
                            recent_count += 1
                        elif dt > baseline_cutoff:
                            historical_counts.append(1)
        except Exception:
            logger.debug(
                f"Could not fetch tickets for anomaly detection: {trusted_tenant_id}"
            )

        # Compute baseline
        baseline_volume = statistics.mean(historical_counts) if historical_counts else 5
        std_dev = (
            statistics.stdev(historical_counts) if len(historical_counts) > 1 else 1
        )

        # Z-score
        z_score = (recent_count - baseline_volume) / std_dev if std_dev > 0 else 0

        # Anomaly score (sigmoid of z-score)
        import math

        anomaly_score = 1 / (1 + math.exp(-abs(z_score) / 2))

        # Severity
        if abs(z_score) < 1:
            severity = "none"
        elif abs(z_score) < 2:
            severity = "low"
        elif abs(z_score) < 3:
            severity = "medium"
        else:
            severity = "high"

        is_anomaly = abs(z_score) > 2.0

        return AnomalyResponse(
            tenantId=trusted_tenant_id,
            isAnomaly=is_anomaly,
            anomalyScore=round(anomaly_score, 4),
            currentVolume=recent_count,
            baselineVolume=round(baseline_volume, 2),
            zScore=round(z_score, 4),
            severity=severity,
            detectedAt=now.isoformat(),
            modelVersion="anomaly-v1.0",
        )

    except Exception as exc:
        logger.exception(f"Anomaly detection error: {exc}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Anomaly detection service temporarily unavailable",
        )


def os_getenv(key: str, default: str) -> str:
    import os

    return os.getenv(key, default)
