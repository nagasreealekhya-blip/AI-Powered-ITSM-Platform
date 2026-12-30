"""
AI Triage Endpoint — POST /api/v1/ai/triage

Accepts ticket title + description + tenant_id and returns AI-suggested
category, priority, and assignee with confidence scores.

Human-in-the-loop: predictions below confidence threshold require confirmation.
"""

import logging
import os

from fastapi import APIRouter, HTTPException, Request, status
from pydantic import BaseModel, Field

from app.api.security import require_trusted_tenant
from app.services.model_registry import ModelRegistry

logger = logging.getLogger("itsm-ai")
router = APIRouter()

# Default thresholds (overridable via request)
DEFAULT_THRESHOLDS = {
    "category": float(os.getenv("AI_TRIAGE_CONFIDENCE_THRESHOLD", "0.7")),
    "priority": float(os.getenv("AI_PRIORITY_CONFIDENCE_THRESHOLD", "0.7")),
    "assignment": float(os.getenv("AI_ASSIGNMENT_CONFIDENCE_THRESHOLD", "0.7")),
}


class TriageRequest(BaseModel):
    ticketId: str | None = Field(None, description="Ticket ID (if already created)")
    title: str = Field(..., min_length=3, max_length=500, description="Ticket title")
    description: str | None = Field(
        None, max_length=10000, description="Ticket description"
    )
    tenantId: str = Field(..., description="Tenant ID for multi-tenant model isolation")
    thresholds: dict | None = Field(
        None,
        description="Per-task confidence thresholds {category, priority, assignment}",
    )


class ConfidenceScore(BaseModel):
    category: float
    priority: float
    assignee: float


class TriageSuggestion(BaseModel):
    categoryId: str
    priorityId: str
    assigneeId: str
    confidence: ConfidenceScore
    modelVersion: str


class TriageResponse(BaseModel):
    suggestions: TriageSuggestion
    requiresConfirmation: bool
    fallback: bool = False


@router.post("/triage", response_model=TriageResponse, tags=["triage"])
async def triage(request: TriageRequest, http_request: Request):
    """
    AI triage: suggest category, priority, and assignee for a ticket.

    - Uses sentence-transformers embeddings + calibrated scikit-learn classifiers
    - Returns confidence scores (0-1) for each prediction
    - If any confidence < threshold, requires_confirmation = true (human-in-the-loop)
    - Falls back gracefully if model not trained for the tenant
    """
    tenant_id = require_trusted_tenant(http_request, request.tenantId)
    try:
        thresholds = request.thresholds or DEFAULT_THRESHOLDS

        registry = ModelRegistry.get_instance()
        model = registry.get_or_train(tenant_id)

        if not model.is_trained:
            # Return fallback — no model trained for this tenant yet
            logger.warning(f"No trained model for tenant {tenant_id} — fallback")
            return TriageResponse(
                suggestions=TriageSuggestion(
                    categoryId="",
                    priorityId="",
                    assigneeId="",
                    confidence=ConfidenceScore(
                        category=0.0, priority=0.0, assignee=0.0
                    ),
                    modelVersion="fallback",
                ),
                requiresConfirmation=True,
                fallback=True,
            )

        result = model.predict(
            title=request.title,
            description=request.description or "",
            confidence_threshold=thresholds.get(
                "category", DEFAULT_THRESHOLDS["category"]
            ),
        )

        # Apply per-task thresholds for confirmation logic
        requires_confirmation = (
            result["category"]["confidence"] < thresholds.get("category", 0.7)
            or result["priority"]["confidence"] < thresholds.get("priority", 0.7)
            or result["assignee"]["confidence"] < thresholds.get("assignment", 0.7)
        )

        return TriageResponse(
            suggestions=TriageSuggestion(
                categoryId=result["category"]["id"],
                priorityId=result["priority"]["id"],
                assigneeId=result["assignee"]["id"],
                confidence=ConfidenceScore(
                    category=result["category"]["confidence"],
                    priority=result["priority"]["confidence"],
                    assignee=result["assignee"]["confidence"],
                ),
                modelVersion=result["model_version"],
            ),
            requiresConfirmation=requires_confirmation,
            fallback=False,
        )

    except Exception as exc:
        logger.exception(f"Triage endpoint error: {exc}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Triage service temporarily unavailable",
        )


@router.get("/triage/status", tags=["triage"])
async def triage_status(tenantId: str, http_request: Request):
    """Check if a triage model is trained for a tenant."""
    trusted_tenant_id = require_trusted_tenant(http_request, tenantId)
    registry = ModelRegistry.get_instance()
    model = registry.get_or_train(trusted_tenant_id)
    return {
        "tenantId": trusted_tenant_id,
        "isTrained": model.is_trained,
        "modelVersion": model.model_version if model.is_trained else None,
        "trainedAt": model.trained_at.isoformat() if model.trained_at else None,
    }
