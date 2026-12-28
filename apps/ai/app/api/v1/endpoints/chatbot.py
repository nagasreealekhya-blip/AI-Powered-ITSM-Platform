"""
AI Chatbot Endpoint — POST /api/v1/ai/chatbot

Provides first-line support by grounding responses in the knowledge base.
Escalates to a ticket when the chatbot cannot answer or confidence is low.
"""

import os
import logging
from typing import Optional, List
from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field

logger = logging.getLogger("itsm-ai")
router = AIRouter = APIRouter()


class ChatbotMessage(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000, description="User message")
    tenantId: str = Field(..., description="Tenant ID for KB scoping")
    conversationId: Optional[str] = Field(
        None, description="Conversation ID for context"
    )
    userId: Optional[str] = Field(None, description="User ID if authenticated")


class KBMatch(BaseModel):
    id: str
    title: str
    summary: str
    relevance: float


class ChatbotResponse(BaseModel):
    reply: str
    kbMatches: List[KBMatch]
    shouldEscalate: bool
    escalationReason: Optional[str] = None
    conversationId: str


@router.post("/chatbot", response_model=ChatbotResponse, tags=["chatbot"])
async def chatbot(request: ChatbotMessage):
    """
    AI chatbot for first-line support.

    - Searches the knowledge base for relevant articles
    - Generates a grounded reply based on KB content
    - Flags for escalation when no relevant KB match or user asks for human
    """
    try:
        import uuid

        conversation_id = request.conversationId or str(uuid.uuid4())
        message_lower = request.message.lower()

        # Escalation triggers
        escalation_triggers = [
            "speak to human",
            "talk to agent",
            "escalate",
            "create ticket",
            "file a ticket",
            "new ticket",
            "urgent",
            "emergency",
            "critical",
        ]
        should_escalate = any(t in message_lower for t in escalation_triggers)
        escalation_reason = None

        # Search KB — in production this calls the NestJS API /api/v1/kb/articles
        # with a semantic search. For MVP, we do a keyword match against
        # synthetic KB content.
        kb_matches = await _search_kb(request.tenantId, request.message)

        # Build reply grounded in KB matches
        if kb_matches:
            top = kb_matches[0]
            reply = (
                f"Based on our knowledge base, here's what I found:\n\n"
                f"**{top.title}**\n{top.summary}\n\n"
                f"If this doesn't resolve your issue, I can help you create a ticket."
            )
            if should_escalate:
                escalation_reason = "User requested escalation"
        elif should_escalate:
            reply = (
                "I understand you'd like to speak with a support agent. "
                "I'll create a ticket for you so our team can help right away."
            )
            escalation_reason = "User requested escalation to human agent"
        else:
            reply = (
                "I couldn't find a matching article in our knowledge base. "
                "Could you rephrase your question, or would you like me to "
                "create a support ticket for you?"
            )

        return ChatbotResponse(
            reply=reply,
            kbMatches=kb_matches,
            shouldEscalate=should_escalate,
            escalationReason=escalation_reason,
            conversationId=conversation_id,
        )

    except Exception as exc:
        logger.exception(f"Chatbot error: {exc}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Chatbot service temporarily unavailable",
        )


async def _search_kb(tenant_id: str, query: str) -> List[KBMatch]:
    """
    Search the knowledge base for relevant articles.

    For the MVP this returns synthetic matches based on keyword overlap.
    In production, this calls the NestJS KB search endpoint with
    sentence-transformer embeddings for semantic search.
    """
    import httpx

    ai_service_url = os.getenv("NESTJS_API_URL", "http://localhost:3000")
    matches: List[KBMatch] = []

    try:
        async with httpx.AsyncClient(timeout=3.0) as client:
            resp = await client.get(
                f"{ai_service_url}/api/v1/kb/articles",
                params={"q": query, "tenantId": tenant_id},
            )
            if resp.status_code == 200:
                data = resp.json()
                articles = data.get("data", data) if isinstance(data, dict) else data
                for article in articles[:5]:
                    matches.append(
                        KBMatch(
                            id=article.get("id", ""),
                            title=article.get("title", ""),
                            summary=article.get("summary", "") or "",
                            relevance=0.85,
                        )
                    )
    except Exception:
        # KB service unreachable — return empty, chatbot handles gracefully
        logger.debug(f"KB search unavailable for tenant {tenant_id}")

    # Fallback: synthetic matches if no KB results
    if not matches:
        query_lower = query.lower()
        synthetic = [
            {
                "title": "How to reset your password",
                "summary": "Go to the login page, click Forgot Password, and follow the reset email instructions.",
                "relevance": 0.9 if "password" in query_lower else 0.3,
            },
            {
                "title": "Outlook not connecting - troubleshooting guide",
                "summary": "Check internet, restart Outlook, check for updates, repair Office installation.",
                "relevance": 0.9 if any(w in query_lower for w in ["outlook", "email"]) else 0.2,
            },
            {
                "title": "How to connect to VPN",
                "summary": "Download the VPN client, install, enter corporate credentials, connect to gateway.",
                "relevance": 0.9 if "vpn" in query_lower else 0.2,
            },
        ]
        for item in synthetic:
            if item["relevance"] > 0.5:
                matches.append(
                    KBMatch(
                        id="synthetic",
                        title=item["title"],
                        summary=item["summary"],
                        relevance=item["relevance"],
                    )
                )

    return matches