"""KAAVAL FastAPI application entrypoint."""

from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from backend.app.config import get_settings
from backend.app.database.session import SessionLocal, init_db
from backend.app.routes import (
    admin_router,
    analyze_router,
    auth_router,
    guardian_router,
    health_router,
    scans_router,
    threats_router,
    trust_scan_router,
)
from backend.app.security.rate_limiter import RateLimitMiddleware
from backend.app.services.seed_data import seed_initial_data


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    db = SessionLocal()
    try:
        seed_initial_data(db)
    finally:
        db.close()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="KAAVAL (காவல்) API",
        description=(
            "AI-powered UPI scam detection and prevention assistant API. "
            "Provides explainable deterministic risk scoring, bilingual English/Tamil "
            "explanations, SSRF-safe URL inspection, QR/UPI URI analysis, Family Guardian "
            "workflows, TF-IDF campaign fingerprinting, and an optional simulated tamper-evident "
            "hash-chain registry."
        ),
        version="1.0.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )
    app.add_middleware(RateLimitMiddleware)

    @app.middleware("http")
    async def add_security_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        return response

    @app.exception_handler(Exception)
    async def safe_global_exception_handler(_request: Request, _exc: Exception):
        return JSONResponse(
            status_code=500,
            content={"detail": "An unexpected internal error occurred. Please try again."},
        )

    app.include_router(health_router)
    app.include_router(auth_router)
    app.include_router(analyze_router)
    app.include_router(scans_router)
    app.include_router(guardian_router)
    app.include_router(threats_router)
    app.include_router(trust_scan_router)
    app.include_router(admin_router)

    return app


app = create_app()
