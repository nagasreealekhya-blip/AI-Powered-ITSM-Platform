"""
Unit tests for the KB generation endpoint.

Tests POST /api/v1/ai/kb/generate and POST /api/v1/ai/kb/review.
LLM is disabled by default (AI_ENABLE_LLM=false), so generation returns
empty drafts and falls back gracefully.
"""

import os

os.environ.setdefault("AI_SERVICE_TOKEN", "test-ai-service-token-0123456789")

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)
HEADERS = {
    "X-AI-Service-Token": os.environ["AI_SERVICE_TOKEN"],
    "X-Tenant-Id": "tenant-1",
}


def test_kb_generate_disabled_llm_returns_empty():
    """When LLM is disabled, KB generation returns empty list (graceful fallback)."""
    response = client.post(
        "/api/v1/ai/kb/generate",
        headers=HEADERS,
        json={
            "tickets": [
                {
                    "id": "ticket-1",
                    "title": "Email not working",
                    "description": "User cannot send email",
                    "resolution": "Reset SMTP credentials",
                    "category": "email",
                    "tenant_id": "tenant-1",
                }
            ],
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert isinstance(data, list)
    assert len(data) == 0  # LLM disabled -> no drafts generated


def test_kb_generate_empty_tickets():
    """Empty tickets array returns empty list."""
    response = client.post(
        "/api/v1/ai/kb/generate",
        headers=HEADERS,
        json={
            "tickets": [],
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert isinstance(data, list)
    assert len(data) == 0


def test_kb_generate_rejects_unauthenticated():
    response = client.post(
        "/api/v1/ai/kb/generate",
        json={"tickets": []},
    )
    assert response.status_code == 401


def test_kb_review_rejects_unauthenticated():
    response = client.post(
        "/api/v1/ai/kb/review",
        json={"draft_id": "draft-1", "action": "approve"},
    )
    assert response.status_code == 401


def test_kb_generate_rejects_cross_tenant_ticket():
    response = client.post(
        "/api/v1/ai/kb/generate",
        headers=HEADERS,
        json={
            "tickets": [
                {
                    "id": "ticket-1",
                    "title": "Email not working",
                    "description": "User cannot send email",
                    "resolution": "Reset SMTP credentials",
                    "tenant_id": "other-tenant",
                }
            ],
        },
    )
    assert response.status_code == 403


def test_kb_generate_missing_required_fields():
    """Missing required ticket fields returns 422 validation error."""
    response = client.post(
        "/api/v1/ai/kb/generate",
        headers=HEADERS,
        json={
            "tickets": [
                {
                    "id": "ticket-1",
                    # missing title, description, resolution, tenant_id
                }
            ],
        },
    )
    assert response.status_code == 422


def test_kb_review_approve():
    """Approving a draft publishes it."""
    response = client.post(
        "/api/v1/ai/kb/review",
        headers=HEADERS,
        json={
            "draft_id": "draft-1",
            "action": "approve",
            "reviewer_id": "editor-1",
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["id"] == "draft-1"
    assert data["status"] == "published"
    assert data["tenant_id"] == "tenant-1"
    assert data["reviewed_by"] == "editor-1"


def test_kb_review_reject():
    """Rejecting a draft sets status to 'rejected'."""
    response = client.post(
        "/api/v1/ai/kb/review",
        headers=HEADERS,
        json={
            "draft_id": "draft-2",
            "action": "reject",
            "reviewer_id": "editor-1",
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "rejected"


def test_kb_review_request_changes():
    """Requesting changes sets status to 'revision_requested'."""
    response = client.post(
        "/api/v1/ai/kb/review",
        headers=HEADERS,
        json={
            "draft_id": "draft-3",
            "action": "request_changes",
            "reviewer_id": "editor-1",
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "revision_requested"


def test_kb_review_invalid_action():
    """Invalid review action returns 400."""
    response = client.post(
        "/api/v1/ai/kb/review",
        headers=HEADERS,
        json={
            "draft_id": "draft-4",
            "action": "publish",  # not a valid action
            "reviewer_id": "editor-1",
        },
    )
    assert response.status_code == 400


def test_kb_review_missing_draft_id():
    """Missing draft_id returns 422 validation error."""
    response = client.post(
        "/api/v1/ai/kb/review",
        headers=HEADERS,
        json={
            "action": "approve",
        },
    )
    assert response.status_code == 422
