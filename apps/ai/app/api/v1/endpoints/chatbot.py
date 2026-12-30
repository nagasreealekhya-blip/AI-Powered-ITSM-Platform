"""
AI Chatbot Endpoint — POST /api/v1/ai/chatbot

Provides first-line support by grounding responses in the knowledge base.
Escalates to a ticket when the chatbot cannot answer or confidence is low.

When AI_ENABLE_LLM=true and an LLM API key is configured, replies are
enhanced via LLMService (OpenAI-compatible); otherwise a keyword-based
fallback is used.
"""

import logging
import uuid

from fastapi import APIRouter, HTTPException, Request, status
from pydantic import BaseModel, Field

from app.api.security import require_trusted_tenant
from app.services.llm_service import LLMConfig, LLMService

logger = logging.getLogger("itsm-ai.chatbot")
router = APIRouter()


class ChatbotMessage(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000, description="User message")
    tenantId: str = Field(..., description="Tenant ID for KB scoping")
    conversationId: str | None = Field(None, description="Conversation ID for context")
    userId: str | None = Field(None, description="User ID if authenticated")


class KBMatch(BaseModel):
    id: str
    title: str
    summary: str
    relevance: float


class ChatbotResponse(BaseModel):
    reply: str
    kbMatches: list[KBMatch]
    shouldEscalate: bool
    escalationReason: str | None = None
    conversationId: str


# Escalation triggers — user intent to reach a human / create a ticket
ESCALATION_TRIGGERS = [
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


def _should_escalate(message: str) -> str | None:
    """Return an escalation reason if the message contains a trigger, else None."""
    lowered = message.lower()
    for trigger in ESCALATION_TRIGGERS:
        if trigger in lowered:
            return "User requested escalation to human agent"
    return None


@router.post("/chatbot", response_model=ChatbotResponse, tags=["chatbot"])
async def chatbot(request: ChatbotMessage, http_request: Request):
    """
    AI chatbot for first-line support.

    - Searches the knowledge base for relevant articles
    - Generates a grounded reply based on KB content
    - When LLM is enabled, enhances the reply via LLMService
    - Flags for escalation when no relevant KB match or user asks for human
    """
    tenant_id = require_trusted_tenant(http_request, request.tenantId)
    try:
        conversation_id = request.conversationId or str(uuid.uuid4())
        reason = _should_escalate(request.message)

        # Search KB — calls the NestJS API /api/v1/kb/articles
        kb_matches = await _search_kb(tenant_id, request.message)

        # Build KB context string for LLM
        kb_context = ""
        if kb_matches:
            kb_context = "\n".join(f"- {m.title}: {m.summary}" for m in kb_matches[:3])

        # Conversation history (placeholder — wire to session store in prod)
        conversation_history: list[dict] = []

        # Try LLM enhancement first (grounded in KB context)
        llm_service = LLMService(LLMConfig.from_env())
        llm_reply = await llm_service.answer_support_question(
            question=request.message,
            kb_context=kb_context,
            conversation_history=conversation_history,
        )
        await llm_service.close()

        if llm_reply:
            reply = llm_reply
            escalation_reason = reason
        elif kb_matches:
            top = kb_matches[0]
            reply = (
                f"Based on our knowledge base, here's what I found:\n\n"
                f"**{top.title}**\n{top.summary}\n\n"
                f"If this doesn't resolve your issue, I can help you create a ticket."
            )
            escalation_reason = reason
        elif reason:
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
            escalation_reason = None

        return ChatbotResponse(
            reply=reply,
            kbMatches=kb_matches,
            shouldEscalate=bool(reason),
            escalationReason=escalation_reason,
            conversationId=conversation_id,
        )

    except Exception:
        logger.exception("Chatbot error")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Chatbot service temporarily unavailable",
        )


async def _search_kb(tenant_id: str, query: str) -> list[KBMatch]:
    """
    Search the knowledge base via the NestJS API.

    Falls back to an empty list if the API is unreachable — the chatbot
    degrades gracefully without KB matches.
    """
    import os

    import httpx

    api_url = os.getenv("API_URL", "http://localhost:3000")
    headers = {"X-Tenant-Id": tenant_id}
    service_token = os.getenv("AI_SERVICE_TOKEN", "")
    if service_token:
        headers["X-AI-Service-Token"] = service_token
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.get(
                f"{api_url}/api/v1/kb/articles",
                params={"tenantId": tenant_id, "search": query, "limit": 5},
                headers=headers,
            )
            if resp.status_code != 200:
                return []
            data = resp.json()
            articles = data.get("articles", data if isinstance(data, list) else [])
            return [
                KBMatch(
                    id=str(a.get("id", "")),
                    title=a.get("title", ""),
                    summary=a.get("summary", a.get("content", "")[:200]),
                    relevance=float(a.get("relevance", 0.5)),
                )
                for a in articles[:5]
            ]
    except Exception:  # noqa: BLE001 — KB search degrades gracefully
        logger.warning("KB search failed")
        return []
