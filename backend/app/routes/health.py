"""Health check endpoint."""

from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from backend.app.config import get_settings
from backend.app.database.session import get_db

router = APIRouter(prefix="/api", tags=["Health"])


@router.get("/health")
def health_check(db: Session = Depends(get_db)):
    settings = get_settings()
    db_ok = False
    try:
        db.execute(text("SELECT 1"))
        db_ok = True
    except Exception:
        db_ok = False

    return {
        "status": "ok" if db_ok else "degraded",
        "service": settings.APP_NAME,
        "database": "connected" if db_ok else "unavailable",
        "ai_explanation_mode": "gemini_configured" if settings.GEMINI_API_KEY else "rule_based_fallback",
        "blockchain_mode": "mock" if settings.BLOCKCHAIN_MODE.lower() != "web3" else "web3_configured",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
