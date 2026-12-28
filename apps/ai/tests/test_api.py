"""
Integration tests — AI API endpoints
Uses FastAPI TestClient to test triage endpoint.
"""

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["service"] == "itsm-ai"


def test_triage_status_untrained():
    response = client.get("/api/v1/ai/triage/status", params={"tenantId": "new-tenant"})
    assert response.status_code == 200
    data = response.json()
    assert data["tenantId"] == "new-tenant"
    assert data["isTrained"] is False


def test_triage_endpoint_fallback_when_untrained():
    response = client.post(
        "/api/v1/ai/triage",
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
