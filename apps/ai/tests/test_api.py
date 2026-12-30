"""
Integration tests — AI API endpoints
Uses FastAPI TestClient to test triage endpoint.
"""

import os

os.environ.setdefault("AI_SERVICE_TOKEN", "test-ai-service-token-0123456789")

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)
SERVICE_TOKEN = os.environ["AI_SERVICE_TOKEN"]


def auth_headers(tenant_id: str = "tenant-1") -> dict[str, str]:
    return {
        "X-AI-Service-Token": SERVICE_TOKEN,
        "X-Tenant-Id": tenant_id,
    }


def test_health():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["service"] == "itsm-ai"


def test_api_v1_health_is_public():
    response = client.get("/api/v1/health")
    assert response.status_code == 200


def test_triage_rejects_unauthenticated():
    response = client.post(
        "/api/v1/ai/triage",
        json={
            "title": "Email not working",
            "description": "Cannot send email",
            "tenantId": "t1",
        },
    )
    assert response.status_code == 401


def test_triage_rejects_missing_tenant_header():
    response = client.post(
        "/api/v1/ai/triage",
        headers={"X-AI-Service-Token": SERVICE_TOKEN},
        json={
            "title": "Email not working",
            "description": "Cannot send email",
            "tenantId": "t1",
        },
    )
    assert response.status_code == 401


def test_triage_rejects_tenant_mismatch():
    response = client.post(
        "/api/v1/ai/triage",
        headers=auth_headers("tenant-a"),
        json={
            "title": "Email not working",
            "description": "Cannot send email",
            "tenantId": "tenant-b",
        },
    )
    assert response.status_code == 403


def test_triage_status_untrained():
    response = client.get(
        "/api/v1/ai/triage/status",
        params={"tenantId": "new-tenant"},
        headers=auth_headers("new-tenant"),
    )
    assert response.status_code == 200
    data = response.json()
    assert data["tenantId"] == "new-tenant"
    assert data["isTrained"] is False


def test_triage_endpoint_fallback_when_untrained():
    response = client.post(
        "/api/v1/ai/triage",
        headers=auth_headers("brand-new-tenant"),
        json={
            "title": "Email not working",
            "description": "Cannot send email",
            "tenantId": "brand-new-tenant",
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["fallback"] is True
    assert data["requiresConfirmation"] is True
    assert data["suggestions"]["modelVersion"] == "fallback"
