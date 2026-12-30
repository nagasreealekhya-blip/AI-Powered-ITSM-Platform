"""
AI Service — FastAPI microservice for the ITSM Platform.

Capabilities:
- POST /api/v1/ai/triage        — categorize, prioritize, suggest assignee
- GET  /api/v1/ai/triage/status — model training status per tenant
- POST /api/v1/ai/chatbot       — first-line support with KB grounding + LLM
- POST /api/v1/ai/kb/generate   — AI-assisted KB drafts from resolved tickets
- POST /api/v1/ai/kb/review     — human review (approve/reject/request_changes)
- POST /api/v1/ai/train         — train/retrain models (admin)
- GET  /api/v1/ai/evaluate      — offline model evaluation metrics
- GET  /health                   — health check

Design: decision support, not decision maker. Every prediction carries a
confidence score; low-confidence results require human confirmation.
"""

import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

# Prometheus metrics
from prometheus_client import (
    CONTENT_TYPE_LATEST,
    Counter,
    Gauge,
    Histogram,
    generate_latest,
)
from starlette.responses import Response

from app.api.security import authenticate_service_request
from app.api.v1.router import router as v1_router
from app.services.evaluation_service import evaluate_all_tenants
from app.services.model_registry import model_registry
from app.services.training_service import seed_and_train

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("itsm-ai")

# AI metrics
AI_TRIAGE_REQUESTS = Counter(
    "itsm_ai_triage_requests_total", "Total AI triage requests"
)
AI_TRIAGE_DURATION = Histogram("itsm_ai_triage_duration_seconds", "AI triage duration")
AI_TRIAGE_CONFIDENCE = Histogram(
    "itsm_ai_triage_confidence", "AI triage confidence scores"
)
AI_FALLBACK_TOTAL = Counter("itsm_ai_fallback_total", "Total AI fallback events")
AI_PREDICTION_ACCURACY = Gauge("itsm_ai_prediction_accuracy", "AI prediction accuracy")
AI_ANOMALY_SCORE = Gauge("itsm_ai_anomaly_score", "AI anomaly score")


# OpenTelemetry tracing setup
def init_tracing():
    if os.getenv("NODE_ENV") == "development":
        return
    try:
        from opentelemetry import trace
        from opentelemetry.exporter.otlp.proto.http.trace_exporter import (
            OTLPSpanExporter,
        )
        from opentelemetry.sdk.resources import Resource
        from opentelemetry.sdk.trace import TracerProvider
        from opentelemetry.sdk.trace.export import BatchSpanProcessor

        resource = Resource.create(
            {
                "service.name": "itsm-ai",
                "service.version": "1.0.0",
                "deployment.environment": os.getenv("NODE_ENV", "development"),
            }
        )

        provider = TracerProvider(resource=resource)
        exporter = OTLPSpanExporter(
            endpoint=os.getenv(
                "OTEL_EXPORTER_OTLP_ENDPOINT", "http://localhost:4318/v1/traces"
            )
        )
        provider.add_span_processor(BatchSpanProcessor(exporter))
        trace.set_tracer_provider(provider)
        logger.info("📡 OpenTelemetry tracing initialized for AI service")
    except Exception as exc:
        logger.warning(f"OpenTelemetry tracing not available: {exc}")


init_tracing()

TRAIN_ON_STARTUP = os.getenv("AI_TRAIN_ON_STARTUP", "false").lower() == "true"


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


def _cors_origins() -> list[str]:
    raw = os.getenv("CORS_ORIGINS", "http://localhost:5173")
    origins = [origin.strip() for origin in raw.split(",") if origin.strip()]
    # Never allow wildcard origins together with credentials.
    origins = [origin for origin in origins if origin != "*"]
    return origins or ["http://localhost:5173"]


app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins(),
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "X-AI-Service-Token", "X-Tenant-Id"],
)


@app.middleware("http")
async def service_auth_middleware(request: Request, call_next):
    rejection = authenticate_service_request(request)
    if rejection is not None:
        return rejection
    return await call_next(request)


app.include_router(v1_router, prefix="/api/v1/ai")


@app.get("/api/v1/health", tags=["health"])
async def api_health():
    return {"status": "ok", "service": "ai"}


# Instrument FastAPI for OpenTelemetry
try:
    from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor

    FastAPIInstrumentor.instrument_app(app)
except Exception as exc:
    logger.warning(f"FastAPI instrumentation not available: {exc}")


@app.get("/health")
async def health():
    # Keep tenant identifiers out of public health responses.
    return {
        "status": "ok",
        "service": "itsm-ai",
        "version": "1.0.0",
        "models_loaded": len(model_registry.get_all_tenants()),
    }


@app.get("/")
async def root():
    return {
        "service": "itsm-ai",
        "version": "1.0.0",
        "docs": "/docs",
        "health": "/health",
        "metrics": "/metrics",
    }


@app.get("/metrics")
async def metrics():
    return Response(
        content=generate_latest(),
        media_type=CONTENT_TYPE_LATEST,
    )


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
