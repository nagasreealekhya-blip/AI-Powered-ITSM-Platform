"""
KB Generation Service — AI-assisted knowledge base article creation.

Generates draft KB articles from resolved tickets using the LLM service,
with human-in-the-loop review required before publishing. Each draft is
flagged ai_generated=True and requires editor approval.
"""

import logging
from datetime import UTC, datetime
from typing import Any

from app.services.llm_service import LLMConfig, LLMService

logger = logging.getLogger("itsm-ai.kb-generation")


class KBGenerationService:
    """
    Orchestrates AI-assisted KB article generation from resolved tickets.

    Responsibilities:
    - Generate draft articles (title, content, summary, tags) via LLM
    - Mark drafts as ai_generated + pending_review
    - Provide review/approve/reject workflow hooks
    """

    def __init__(self, llm_service: LLMService | None = None):
        self.llm = llm_service or LLMService(LLMConfig.from_env())

    async def generate_draft_from_ticket(
        self,
        ticket: dict[str, Any],
        existing_kb_context: str | None = None,
    ) -> dict[str, Any] | None:
        """
        Generate a draft KB article from a resolved support ticket.

        ticket dict keys expected:
            id, title, description, resolution, category, tenant_id

        Returns a draft dict with ai_generated=True and status='pending_review',
        or None if LLM is unavailable.
        """
        llm_result = await self.llm.generate_kb_article(
            ticket_title=ticket.get("title", ""),
            ticket_description=ticket.get("description", ""),
            resolution=ticket.get("resolution", ""),
            category=ticket.get("category"),
            existing_kb_context=existing_kb_context,
        )

        if not llm_result:
            logger.warning("LLM unavailable — cannot generate KB draft")
            return None

        draft: dict[str, Any] = {
            "id": None,  # Assigned on save
            "ticket_id": ticket.get("id"),
            "tenant_id": ticket.get("tenant_id"),
            "title": llm_result.get("title", ""),
            "summary": llm_result.get("summary", ""),
            "content": llm_result.get("content", ""),
            "tags": [
                t.strip() for t in llm_result.get("tags", "").split(",") if t.strip()
            ],
            "category": ticket.get("category"),
            "ai_generated": True,
            "status": "pending_review",
            "created_at": datetime.now(UTC).isoformat(),
            "reviewed_by": None,
            "reviewed_at": None,
            "source_ticket_title": ticket.get("title"),
        }
        logger.info(
            f"Generated KB draft from ticket {ticket.get('id')} "
            f"(ai_generated=True, status=pending_review)"
        )
        return draft

    async def generate_multiple_drafts(
        self,
        tickets: list[dict[str, Any]],
        existing_kb_context: str | None = None,
    ) -> list[dict[str, Any]]:
        """Generate drafts for multiple resolved tickets (batch)."""
        drafts: list[dict[str, Any]] = []
        for ticket in tickets:
            try:
                draft = await self.generate_draft_from_ticket(
                    ticket, existing_kb_context
                )
                if draft:
                    drafts.append(draft)
            except Exception as exc:  # noqa: BLE001 — batch draft degrades per-ticket
                logger.warning(
                    f"Failed to generate KB draft for ticket {ticket.get('id')}: {exc}"
                )
        return drafts

    def review_draft(
        self,
        draft: dict[str, Any],
        action: str,
        reviewer_id: str | None = None,
    ) -> dict[str, Any]:
        """
        Apply a human review decision to a draft.

        action: 'approve' | 'reject' | 'request_changes'
        Returns the updated draft dict.
        """
        now = datetime.now(UTC).isoformat()
        if action == "approve":
            draft["status"] = "published"
            draft["reviewed_by"] = reviewer_id
            draft["reviewed_at"] = now
            draft["ai_generated"] = True  # keep provenance
        elif action == "reject":
            draft["status"] = "rejected"
            draft["reviewed_by"] = reviewer_id
            draft["reviewed_at"] = now
        elif action == "request_changes":
            draft["status"] = "revision_requested"
            draft["reviewed_by"] = reviewer_id
            draft["reviewed_at"] = now
        else:
            raise ValueError(f"Unknown review action: {action}")
        logger.info(f"KB draft {draft.get('id')} reviewed: {action} by {reviewer_id}")
        return draft
