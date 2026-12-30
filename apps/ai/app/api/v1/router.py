"""AI v1 API router — triage, predict, chatbot, KB generation, evaluation."""

from fastapi import APIRouter

router = APIRouter()

from app.api.v1.endpoints import anomaly as anomaly_endpoints
from app.api.v1.endpoints import chatbot as chatbot_endpoints
from app.api.v1.endpoints import kb_generation as kb_generation_endpoints
from app.api.v1.endpoints import prediction as prediction_endpoints
from app.api.v1.endpoints import triage as triage_endpoints

router.include_router(chatbot_endpoints.router, prefix="/chatbot", tags=["chatbot"])
router.include_router(
    kb_generation_endpoints.router, prefix="/kb", tags=["kb-generation"]
)
router.include_router(triage_endpoints.router, prefix="/triage", tags=["triage"])
router.include_router(
    prediction_endpoints.router, prefix="/predict", tags=["prediction"]
)
router.include_router(anomaly_endpoints.router, prefix="/anomaly", tags=["anomaly"])


@router.get("/health", tags=["health"])
async def ai_health():
    return {"status": "ok", "service": "ai"}
