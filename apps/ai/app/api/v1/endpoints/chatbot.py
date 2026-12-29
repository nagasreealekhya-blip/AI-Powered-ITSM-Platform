"""
AI Chatbot Endpoint — POST /api/v1/ai/chatbot

Provides first-line support by grounding responses in the knowledge base.
Escalates to a ticket when the chatbot cannot answer or confidence is low.
When AI_ENABLE_LLM=true and an LLM API key is configured, replies are
enhanced with a real LLM; otherwise the keyword-based fallback is used.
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


def _llm_available() -> bool:
    """Check if LLM enhancement is enabled and an API key is configured."""
    return (
        os.getenv("AI_ENABLE_LLM", "false").lower() == "true"
        and bool(os.getenv("LLM_API_KEY") or os.getenv("OPENAI_API_KEY"))
    )


async def _enhance_with_llm(message: str, kb_context: str) -> Optional[str]:
    """
    Optionally enhance the chatbot reply with a real LLM.

    Calls an OpenAI-compatible chat completion endpoint when
    AI_ENABLE_LLM=true and LLM_API_KEY/OPENAI_API_KEY is set.
    Returns None when LLM is not available (caller falls back to keyword reply).
    """
    if not _llm_available():
        return None

    api_key = os.getenv("LLM_API_KEY") or os.getenv("OPENAI_API_KEY")
    llm_base = os.getenv("LLM_BASE_URL", "https://api.openai.com/v1")
    model = os.getenv("LLM_MODEL", "gpt-3.5-turbo")

    try:
        import httpx

        system_prompt = (
            "You are a helpful IT service desk assistant. "
            "Answer the user's question using only the provided knowledge base context. "
            "If the context doesn't contain the answer, say so and offer to create a ticket. "
            "Keep responses concise and professional."
        )
        user_prompt = (
            f"User question: {message}\n\n"
            f"Knowledge base context:\n{kb_context or '(no matching articles)'}\n\n"
            f"Provide a helpful response:"
        )

        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                f"{llm_base}/chat/completions",
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": model,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                    "temperature": 0.3,
                    "max_tokens": 300,
                },
            )
            if resp.status_code == 200:
                data = resp.json()
                return data["choices"][0]["message"]["content"].strip()
            else:
                logger.warning(f"LLM API returned {resp.status_code}: {resp.text}")
    except Exception as exc:
        logger.warning(f"LLM enhancement failed: {exc}")

    return None


@router.post("/chatbot", response_model=ChatbotResponse, tags=["chatbot"])
async def chatbot(request: ChatbotMessage):
    """
    AI chatbot for first-line support.

    - Searches the knowledge base for relevant articles
    - Generates a grounded reply based on KB content
    - When LLM is enabled, enhances the reply with a real LLM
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

        # Search KB — calls the NestJS API /api/v1/kb/articles
        kb_matches = await _search_kb(request.tenantId, request.message)

        # Build KB context string for LLM
        kb_context = ""
        if kb_matches:
            kb_context = "\n".join(
                f"- {m.title}: {m.summary}" for m in kb_matches[:3]
            )

        # Try LLM enhancement first
        llm_reply = await _enhance_with_llm(request.message, kb_context)

        if llm_reply:
            reply = llm_reply
            if should_escalate:
                escalation_reason = "User requested escalation"
        elif kb_matches:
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