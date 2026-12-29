"""Scan history, scan details, and user dashboard overview endpoints."""

import json
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.app.database.session import get_db
from backend.app.models.entities import Guardian, Scan, User
from backend.app.schemas.schemas import IndicatorOut, ScanDetailOut, ScanSummaryOut
from backend.app.security import get_current_user

router = APIRouter(prefix="/api", tags=["Scans & Dashboard"])


@router.get("/scans/history", response_model=list[ScanSummaryOut])
def get_scan_history(
    scan_type: Optional[str] = Query(None, pattern="^(message|url|qr)$"),
    risk_level: Optional[str] = Query(None, pattern="^(LOW|MEDIUM|HIGH|CRITICAL)$"),
    saved_only: bool = False,
    limit: int = Query(50, ge=1, le=200),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Scan).filter(Scan.user_id == current_user.id)
    if scan_type:
        query = query.filter(Scan.scan_type == scan_type)
    if risk_level:
        query = query.filter(Scan.risk_level == risk_level)
    if saved_only:
        query = query.filter(Scan.is_saved.is_(True))

    scans = query.order_by(Scan.created_at.desc()).limit(limit).all()
    return [
        ScanSummaryOut(
            id=s.id,
            scan_type=s.scan_type,
            sanitized_preview=s.sanitized_preview,
            risk_score=s.risk_score,
            risk_level=s.risk_level,
            explanation_source=s.explanation_source,
            is_demo=bool(s.is_demo),
            is_saved=bool(s.is_saved),
            indicator_count=len(s.indicators),
            created_at=s.created_at,
        )
        for s in scans
    ]


@router.get("/scans/{scan_id}", response_model=ScanDetailOut)
def get_scan_detail(
    scan_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    scan = db.query(Scan).filter(Scan.id == scan_id).first()
    if not scan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scan not found.")
    if scan.user_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to view this scan.")

    try:
        metadata = json.loads(scan.metadata_json or "{}")
    except json.JSONDecodeError:
        metadata = {}

    return ScanDetailOut(
        id=scan.id,
        scan_type=scan.scan_type,
        content_hash=scan.content_hash,
        sanitized_preview=scan.sanitized_preview,
        content_length=scan.content_length,
        risk_score=scan.risk_score,
        risk_level=scan.risk_level,
        scoring_method=scan.scoring_method,
        summary_en=scan.summary_en,
        summary_ta=scan.summary_ta,
        recommendation_en=scan.recommendation_en,
        recommendation_ta=scan.recommendation_ta,
        explanation_source=scan.explanation_source,
        metadata=metadata,
        is_demo=bool(scan.is_demo),
        is_saved=bool(scan.is_saved),
        indicators=[
            IndicatorOut(
                code=i.code,
                label=i.label,
                category=i.category,
                severity=i.severity,
                weight=i.weight,
                evidence_snippet=i.evidence_snippet,
                explanation_en=i.explanation_en,
                explanation_ta=i.explanation_ta,
            )
            for i in scan.indicators
        ],
        created_at=scan.created_at,
    )


@router.post("/scans/{scan_id}/save")
def toggle_save_scan(
    scan_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    scan = db.query(Scan).filter(Scan.id == scan_id, Scan.user_id == current_user.id).first()
    if not scan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scan not found.")
    scan.is_saved = not scan.is_saved
    db.commit()
    return {"scan_id": scan.id, "is_saved": scan.is_saved}


@router.get("/dashboard/overview")
def get_dashboard_overview(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_scans = db.query(Scan).filter(Scan.user_id == current_user.id)
    total_scans = user_scans.count()
    high_risk = user_scans.filter(Scan.risk_level.in_(["HIGH", "CRITICAL"])).count()
    demo_scans = user_scans.filter(Scan.is_demo.is_(True)).count()

    dist_rows = (
        db.query(Scan.risk_level, func.count(Scan.id))
        .filter(Scan.user_id == current_user.id)
        .group_by(Scan.risk_level)
        .all()
    )
    risk_distribution = {"LOW": 0, "MEDIUM": 0, "HIGH": 0, "CRITICAL": 0}
    for level, cnt in dist_rows:
        if level in risk_distribution:
            risk_distribution[level] = cnt

    type_rows = (
        db.query(Scan.scan_type, func.count(Scan.id))
        .filter(Scan.user_id == current_user.id)
        .group_by(Scan.scan_type)
        .all()
    )
    scan_type_breakdown = {"message": 0, "url": 0, "qr": 0}
    for st, cnt in type_rows:
        if st in scan_type_breakdown:
            scan_type_breakdown[st] = cnt

    recent = (
        user_scans.order_by(Scan.created_at.desc()).limit(6).all()
    )

    active_guardians = (
        db.query(Guardian)
        .filter(Guardian.owner_user_id == current_user.id, Guardian.is_active.is_(True))
        .count()
    )

    return {
        "total_scans": total_scans,
        "high_risk_warnings": high_risk,
        "demo_scans": demo_scans,
        "active_guardians": active_guardians,
        "risk_distribution": risk_distribution,
        "scan_type_breakdown": scan_type_breakdown,
        "recent_scans": [
            {
                "id": s.id,
                "scan_type": s.scan_type,
                "sanitized_preview": s.sanitized_preview,
                "risk_score": s.risk_score,
                "risk_level": s.risk_level,
                "is_demo": bool(s.is_demo),
                "created_at": s.created_at.isoformat(),
            }
            for s in recent
        ],
    }
