"""
KB Generation Endpoint — POST /api/v1/ai/kb/generate

Generates AI-assisted knowledge base article drafts from resolved tickets.
Requires human review before publishing (human-in-the-loop).
"""

import logging

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field

from app.services.kb_generation_service import KBGenerationService

logger = logging.getLogger("itsm-ai.kb-endpoint")
router = APIRouter()


class TicketInput(BaseModel):
    id: str = Field(..., description="Resolved ticket ID")
    title: str = Field(..., description="Ticket title")
    description: str = Field(..., description="Ticket description")
    resolution: str = Field(..., description="How the ticket was resolved")
    category: str | None = Field(None, description="Ticket category")
    tenant_id: str = Field(..., description="Tenant ID")


class KBArticleDraft(BaseModel):
    id: str | None = None
    ticket_id: str
    tenant_id: str
    title: str
    summary: str
    content: str
    tags: list[str] = []
    category: str | None = None
    ai_generated: bool = True
    status: str = "pending_review"
    created_at: str
    reviewed_by: str | None = None
    reviewed_at: str | None = None
    source_ticket_title: str | None = None


class GenerateRequest(BaseModel):
    tickets: list[TicketInput] = Field(..., max_items=50)
    existing_kb_context: str | None = Field(
        None, description="Related KB context to avoid duplication"
    )


class ReviewRequest(BaseModel):
    draft_id: str = Field(..., description="Draft article ID")
    action: str = Field(
        ...,
        description="Review action: approve | reject | request_changes",
    )
    reviewer_id: str | None = Field(None, description="Reviewer user ID")


@router.post(
    "/kb/generate", response_model=list[KBArticleDraft], tags=["kb-generation"]
)
async def generate_kb_drafts(request: GenerateRequest):
    """
    Generate AI-assisted KB article drafts from resolved tickets.

    Each draft is created with ai_generated=True and status=pending_review.
    A human editor must approve before publishing.
    """
    service = KBGenerationService()
    ticket_dicts = [
        {
            "id": t.id,
            "title": t.title,
            "description": t.description,
            "resolution": t.resolution,
            "category": t.category,
            "tenant_id": t.tenant_id,
        }
        for t in request.tickets
    ]
    drafts = await service.generate_multiple_drafts(
        ticket_dicts, request.existing_kb_context
    )
    return drafts


@router.post("/kb/review", response_model=KBArticleDraft, tags=["kb-generation"])
async def review_kb_draft(request: ReviewRequest):
    """
    Apply a human review decision to a KB draft.

    Actions: approve (publish), reject, request_changes.
    """
    service = KBGenerationService()
    # In production, load the draft from persistent storage by draft_id.
    # Here we return a minimal acknowledged draft.
    draft = {
        "id": request.draft_id,
        "status": request.action,
        "reviewed_by": request.reviewer_id,
        "reviewed_at": __import__("datetime")
        .datetime.now(__import__("datetime").timezone.utc)
        .isoformat(),
        "ai_generated": True,
    }
    try:
        reviewed = service.review_draft(draft, request.action, request.reviewer_id)
        return reviewed
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
