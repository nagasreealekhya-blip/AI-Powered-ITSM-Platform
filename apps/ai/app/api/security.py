"""Service-to-service authentication and trusted tenant helpers for the AI API."""

import hmac
import os

from fastapi import HTTPException, Request, status
from fastapi.responses import JSONResponse

ADMIN_AI_PATHS = {"/api/v1/ai/train", "/api/v1/ai/evaluate"}
PUBLIC_AI_PATHS = {
    "/",
    "/health",
    "/metrics",
    "/api/v1/health",
    "/api/v1/ai/health",
}


def _provided_service_token(request: Request) -> str:
    token = request.headers.get("X-AI-Service-Token", "")
    if token:
        return token
    authorization = request.headers.get("Authorization", "")
    if authorization.lower().startswith("bearer "):
        return authorization[7:].strip()
    return ""


def authenticate_service_request(request: Request) -> JSONResponse | None:
    """Reject unauthenticated /api/v1 calls, except the public health endpoint.

    Tenant-scoped endpoints also require the trusted ``X-Tenant-Id`` header set
    by the NestJS API. Admin endpoints (train/evaluate) require the service
    token but are global operations and therefore do not require a tenant.
    """
    path = request.url.path
    if (
        request.method == "OPTIONS"
        or not path.startswith("/api/v1/")
        or path in PUBLIC_AI_PATHS
    ):
        return None

    expected_token = os.getenv("AI_SERVICE_TOKEN", "")
    provided_token = _provided_service_token(request)
    if (
        not expected_token
        or not provided_token
        or not hmac.compare_digest(provided_token, expected_token)
    ):
        return JSONResponse(status_code=401, content={"detail": "Unauthorized"})

    if (
        path not in ADMIN_AI_PATHS
        and not request.headers.get("X-Tenant-Id", "").strip()
    ):
        return JSONResponse(
            status_code=401, content={"detail": "Missing trusted tenant context"}
        )

    return None


def require_trusted_tenant(
    request: Request, claimed_tenant_id: str | None = None
) -> str:
    """Return the trusted tenant from the service-authenticated request header.

    If the request body/query also carries a tenant id, it must match the header.
    This prevents a trusted caller from accidentally or maliciously accessing a
    different tenant by changing the body/query value.
    """
    trusted = request.headers.get("X-Tenant-Id", "").strip()
    if not trusted:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing trusted tenant context",
        )
    if claimed_tenant_id is not None and not hmac.compare_digest(
        trusted, str(claimed_tenant_id)
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tenant mismatch",
        )
    return trusted
