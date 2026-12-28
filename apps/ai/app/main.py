"""
AI Service — FastAPI microservice for the ITSM Platform.

Capabilities:
- POST /api/v1/ai/triage      — categorize, prioritize, suggest assignee
- GET  /api/v1/ai/triage/status — model training status per tenant
- POST /api/v1/ai/train       — train/retrain models (admin)
- GET  /api/v1/ai/evaluate    — offline model evaluation metrics
- GET  /health                 — health check

Design: decision support, not decision maker. Every prediction carries a
confidence score; low-confidence results require human confirmation.
"""

import os
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1.router import router as v1_router
from app.services.model_registry import model_registry
from app.services.training_service import seed_and_train
from app.services.evaluation_service import evaluate_all_tenants

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("itsm-ai")

TRAIN_ON_STARTUP = os.getenv("AI_TRAIN_ON_STARTUP", "true").lower() == "true"


@asynccontextmanager
async def lifespan(app: FastAPI):
    global model_registry
    logger.info("🧠 AI Service starting up — loading models...")

    if TRAIN_ON_STARTUP:
        try:
            logger.info("📚 Seeding training data and training models...")
            results = seed_and_train(samples_per_category=50)
            for tenant, metrics in results.items():
                logger.info(
                    f"   Tenant {tenant}: {metrics.get('status', 'trained')} "
                    f"(v{metrics.get('model_version', 'n/a')})"
                )
        except Exception as exc:
            logger.error(f"Startup training failed: {exc}")

    logger.info("✅ AI models loaded successfully")
    yield
    logger.info("🛑 AI Service shutting down")


app = FastAPI(
    title="ITSM AI Service",
    description="AI triage, prediction, chatbot, and KB generation for the ITSM Platform",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("CORS_ORIGINS", "*").split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(v1_router, prefix="/api/v1")


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "service": "itsm-ai",
        "version": "1.0.0",
        "models_loaded": len(model_registry.get_all_tenants()),
        "tenants": model_registry.get_all_tenants(),
    }


@app.get("/")
async def root():
    return {
        "service": "itsm-ai",
        "version": "1.0.0",
        "docs": "/docs",
        "health": "/health",
    }


# ------------------------------------------------------------------
# Admin endpoints — training & evaluation
# ------------------------------------------------------------------
@app.post("/api/v1/ai/train", tags=["admin"])
async def train_models():
    """Trigger retraining of all tenant models."""
    try:
        results = seed_and_train(samples_per_category=100, force_retrain=True)
        return {"status": "trained", "results": results}
    except Exception as exc:
        logger.exception(f"Training failed: {exc}")
        raise HTTPException(status_code=500, detail=str(exc))


@app.get("/api/v1/ai/evaluate", tags=["admin"])
async def evaluate_models():
    """Run offline evaluation on all trained models."""
    try:
        results = evaluate_all_tenants()
        return {"status": "evaluated", "results": results}
    except Exception as exc:
        logger.exception(f"Evaluation failed: {exc}")
        raise HTTPException(status_code=500, detail=str(exc))


@app.exception_handler(Exception)
async def unhandled_exception(request: Request, exc: Exception):
    logger.exception(f"Unhandled error: {exc}")
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error", "type": "server-error"},
    )
