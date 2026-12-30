"""
LLM Service — OpenAI-compatible chat completion client for the ITSM AI chatbot.

Provides grounded, tenant-scoped LLM responses for first-line support and
AI-assisted knowledge base article generation. Falls back gracefully when
AI_ENABLE_LLM=false or no API key is configured.
"""

import logging
import os
from dataclasses import dataclass
from typing import Any

import httpx

logger = logging.getLogger("itsm-ai.llm")


@dataclass
class LLMConfig:
    """Configuration for the LLM client, loaded from environment variables."""

    enabled: bool
    api_key: str | None
    base_url: str
    model: str
    temperature: float
    max_tokens: int
    timeout_seconds: float

    @classmethod
    def from_env(cls) -> "LLMConfig":
        return cls(
            enabled=os.getenv("AI_ENABLE_LLM", "false").lower() == "true",
            api_key=os.getenv("LLM_API_KEY") or os.getenv("OPENAI_API_KEY"),
            base_url=os.getenv("LLM_BASE_URL", "https://api.openai.com/v1"),
            model=os.getenv("LLM_MODEL", "gpt-3.5-turbo"),
            temperature=float(os.getenv("LLM_TEMPERATURE", "0.3")),
            max_tokens=int(os.getenv("LLM_MAX_TOKENS", "500")),
            timeout_seconds=float(os.getenv("LLM_TIMEOUT_SECONDS", "15.0")),
        )

    @property
    def is_available(self) -> bool:
        return self.enabled and bool(self.api_key)


class LLMService:
    """
    Thin client over an OpenAI-compatible /chat/completions endpoint.

    Usage:
        config = LLMConfig.from_env()
        llm = LLMService(config)
        reply = await llm.chat(messages, system_prompt)
    """

    def __init__(self, config: LLMConfig | None = None):
        self.config = config or LLMConfig.from_env()
        self._client: httpx.AsyncClient | None = None

    async def _get_client(self) -> httpx.AsyncClient:
        if self._client is None:
            self._client = httpx.AsyncClient(
                timeout=self.config.timeout_seconds,
                headers={
                    "Authorization": f"Bearer {self.config.api_key}",
                    "Content-Type": "application/json",
                },
            )
        return self._client

    async def close(self) -> None:
        if self._client is not None:
            await self._client.aclose()
            self._client = None

    async def chat(
        self,
        messages: list[dict[str, str]],
        system_prompt: str | None = None,
        temperature: float | None = None,
        max_tokens: int | None = None,
    ) -> str | None:
        """
        Send a chat completion request and return the assistant's reply.

        Returns None if the LLM is unavailable or the call fails — callers
        should fall back to keyword/rule-based replies.
        """
        if not self.config.is_available:
            logger.debug("LLM not available (disabled or no API key)")
            return None

        try:
            client = await self._get_client()
            payload: dict[str, Any] = {
                "model": self.config.model,
                "messages": messages,
                "temperature": (
                    temperature if temperature is not None else self.config.temperature
                ),
                "max_tokens": (
                    max_tokens if max_tokens is not None else self.config.max_tokens
                ),
            }

            if system_prompt:
                # Insert system prompt as the first message
                payload["messages"] = [
                    {"role": "system", "content": system_prompt}
                ] + messages

            resp = await client.post(
                f"{self.config.base_url}/chat/completions", json=payload
            )

            if resp.status_code != 200:
                logger.warning(
                    f"LLM API returned {resp.status_code}: {resp.text[:200]}"
                )
                return None

            data = resp.json()
            return data["choices"][0]["message"]["content"].strip()

        except Exception as exc:  # noqa: BLE001 — LLM call degrades gracefully
            logger.warning(f"LLM chat failed: {exc}")
            return None

    async def generate_kb_article(
        self,
        ticket_title: str,
        ticket_description: str,
        resolution: str,
        category: str | None = None,
        existing_kb_context: str | None = None,
    ) -> dict[str, str] | None:
        """
        Generate a draft knowledge base article from a resolved ticket.

        Returns a dict with keys: title, content, summary, tags — or None
        if the LLM is unavailable.
        """
        system_prompt = (
            "You are an expert knowledge-base writer for an IT service desk. "
            "Write a professional, self-service KB article from a resolved "
            "support ticket. Use clear headings, bullet steps, and plain "
            "language. Do not include customer-identifiable information."
        )
        user_prompt = (
            f"Ticket title: {ticket_title}\n"
            f"Ticket description: {ticket_description}\n"
            f"Resolution: {resolution}\n"
            f"Category: {category or '(unspecified)'}\n"
        )
        if existing_kb_context:
            user_prompt += (
                f"\nRelated existing KB context (avoid duplication):\n"
                f"{existing_kb_context}\n"
            )
        user_prompt += (
            "\n\nOutput the article with these sections:\n"
            "Title: <article title>\n"
            "Summary: <2-3 sentence summary>\n"
            "Content: <full article body>\n"
            "Tags: <comma-separated tags>"
        )

        reply = await self.chat(
            [{"role": "user", "content": user_prompt}],
            system_prompt=system_prompt,
            temperature=0.4,
            max_tokens=800,
        )
        if not reply:
            return None

        return self._parse_article(reply)

    @staticmethod
    def _parse_article(reply: str) -> dict[str, str]:
        """Parse the LLM's structured article output into fields."""
        fields = {"title": "", "summary": "", "content": "", "tags": ""}
        current: str | None = None
        for line in reply.splitlines():
            stripped = line.strip()
            if stripped.lower().startswith("title:"):
                current = "title"
                fields["title"] = stripped.split(":", 1)[1].strip()
            elif stripped.lower().startswith("summary:"):
                current = "summary"
                fields["summary"] = stripped.split(":", 1)[1].strip()
            elif stripped.lower().startswith("content:"):
                current = "content"
                fields["content"] = stripped.split(":", 1)[1].strip()
            elif stripped.lower().startswith("tags:"):
                current = "tags"
                fields["tags"] = stripped.split(":", 1)[1].strip()
            elif current and stripped:
                fields[current] += ("\n" if fields[current] else "") + stripped
        return fields

    async def answer_support_question(
        self,
        question: str,
        kb_context: str,
        conversation_history: list[dict[str, str]] | None = None,
    ) -> str | None:
        """
        Answer a user support question grounded in KB context.

        Returns None if the LLM is unavailable — callers fall back to
        keyword-based replies.
        """
        system_prompt = (
            "You are a helpful IT service desk assistant. Answer the user's "
            "question using only the provided knowledge base context. If the "
            "context does not contain the answer, say so and offer to create "
            "a ticket. Keep responses concise, professional, and empathetic. "
            "Do not invent policies, phone numbers, or procedures."
        )
        messages = [
            {
                "role": "user",
                "content": f"Knowledge base context:\n{kb_context}\n\nUser question: {question}",
            }
        ]
        if conversation_history:
            # Prepend recent history (last 4 turns) for context
            messages = conversation_history[-4:] + messages
        return await self.chat(messages, system_prompt=system_prompt)
