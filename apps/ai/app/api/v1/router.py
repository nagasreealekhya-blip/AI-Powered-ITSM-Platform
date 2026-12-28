"""AI v1 API router — triage, predict, chatbot, KB generation, evaluation."""

from fastapi import APIRouter

router = APIRouter()

from app.api.v1.endpoints import triage as triage_endpoints

router.include_router(triage_endpoints.router, prefix="/triage", tags=["triage"])


@router.get("/health", tags=["health"])
async def ai_health():
    return {"status": "ok", "service": "ai"}
