"""
Unit tests for the AI chatbot endpoint.
"""

import os

os.environ.setdefault("AI_SERVICE_TOKEN", "test-ai-service-token-0123456789")

from fastapi.testclient import TestClient

from app.api.v1.endpoints.chatbot import _search_kb
from app.main import app

client = TestClient(app)
HEADERS = {
    "X-AI-Service-Token": os.environ["AI_SERVICE_TOKEN"],
    "X-Tenant-Id": "tenant-1",
}


def test_chatbot_endpoint_structure():
    """Chatbot endpoint should return a valid response structure."""
    response = client.post(
        "/api/v1/ai/chatbot",
        headers=HEADERS,
        json={
            "message": "How do I reset my password?",
            "tenantId": "tenant-1",
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert "reply" in data
    assert "kbMatches" in data
    assert "shouldEscalate" in data
    assert "conversationId" in data
    assert isinstance(data["kbMatches"], list)
    assert isinstance(data["shouldEscalate"], bool)


def test_chatbot_escalation_keywords():
    """Messages with escalation keywords should set shouldEscalate=true."""
    response = client.post(
        "/api/v1/ai/chatbot",
        headers=HEADERS,
        json={
            "message": "I need to speak to a human agent urgently",
            "tenantId": "tenant-1",
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["shouldEscalate"] is True
    assert data["escalationReason"] is not None


def test_chatbot_rejects_unauthenticated():
    response = client.post(
        "/api/v1/ai/chatbot",
        json={"message": "How do I reset my password?", "tenantId": "tenant-1"},
    )
    assert response.status_code == 401


def test_search_kb_returns_matches():
    """_search_kb should return KBMatch-like structures."""
    import asyncio

    matches = asyncio.get_event_loop().run_until_complete(
        _search_kb("tenant-1", "password reset")
    )
    assert isinstance(matches, list)
    for m in matches:
        assert "id" in m
        assert "title" in m
        assert "summary" in m
        assert "relevance" in m
        assert 0 <= m["relevance"] <= 1


def test_chatbot_empty_message():
    """Empty message should return 422 validation error."""
    response = client.post(
        "/api/v1/ai/chatbot",
        headers=HEADERS,
        json={
            "message": "",
            "tenantId": "tenant-1",
        },
    )
    assert response.status_code == 422
