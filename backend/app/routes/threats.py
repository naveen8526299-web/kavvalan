"""Threat intelligence reports, campaigns, and blockchain fingerprint registry endpoints."""

import json
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.app.database.session import get_db
from backend.app.models.entities import Campaign, ScamReport, ThreatFingerprint, User
from backend.app.schemas.schemas import (
    CampaignCreateRequest,
    ReportVerifyRequest,
    ScamReportCreateRequest,
)
from backend.app.security import (
    get_current_user,
    hash_sha256,
    log_audit,
    mask_identifier,
    require_admin,
    safe_preview,
)
from backend.app.services import anchor_fingerprint, verify_chain_integrity

router = APIRouter(prefix="/api", tags=["Threat Intelligence"])


@router.post("/reports", status_code=status.HTTP_201_CREATED)
def submit_scam_report(
    payload: ScamReportCreateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ind_hash = hash_sha256(f"{payload.indicator_type}:{payload.indicator_value.strip().lower()}")
    masked = (
        mask_identifier(payload.indicator_value)
        if payload.indicator_type in ("vpa", "phone")
        else safe_preview(payload.indicator_value, max_length=120, mask_pii=True)
    )
    report = ScamReport(
        reporter_user_id=current_user.id,
        category=payload.category.strip().lower(),
        title=safe_preview(payload.title, max_length=180, mask_pii=True),
        description_sanitized=safe_preview(payload.description, max_length=1200, mask_pii=True),
        indicator_type=payload.indicator_type,
        indicator_hash=ind_hash,
        indicator_preview_masked=masked,
        severity=payload.severity,
        status="pending",
        is_demo=False,
    )
    db.add(report)
    db.commit()
    db.refresh(report)

    log_audit(
        db,
        action="report_submitted",
        user_id=current_user.id,
        resource_type="scam_report",
        resource_id=str(report.id),
        ip_address=request.client.host if request.client else "",
    )

    return {
        "id": report.id,
        "status": report.status,
        "indicator_hash": report.indicator_hash,
        "indicator_preview_masked": report.indicator_preview_masked,
        "message": "Report submitted for administrator review. Personal data has been masked.",
        "created_at": report.created_at.isoformat(),
    }


@router.get("/reports")
def list_scam_reports(
    status_filter: Optional[str] = Query(None, alias="status", pattern="^(pending|verified|rejected)$"),
    category: Optional[str] = None,
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
):
    query = db.query(ScamReport)
    if status_filter:
        query = query.filter(ScamReport.status == status_filter)
    if category:
        query = query.filter(ScamReport.category == category.lower())

    reports = query.order_by(ScamReport.created_at.desc()).limit(limit).all()
    return [
        {
            "id": r.id,
            "category": r.category,
            "title": r.title,
            "description_sanitized": r.description_sanitized,
            "indicator_type": r.indicator_type,
            "indicator_hash": r.indicator_hash,
            "indicator_preview_masked": r.indicator_preview_masked,
            "severity": r.severity,
            "status": r.status,
            "is_demo": bool(r.is_demo),
            "campaign_id": r.campaign_id,
            "review_note": r.review_note,
            "blockchain_tx_hash": r.blockchain_tx_hash,
            "blockchain_mode": r.blockchain_mode,
            "verified_at": r.verified_at.isoformat() if r.verified_at else None,
            "created_at": r.created_at.isoformat(),
        }
        for r in reports
    ]


@router.post("/reports/{report_id}/verify")
def verify_scam_report(
    report_id: int,
    payload: ReportVerifyRequest,
    request: Request,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    report = db.query(ScamReport).filter(ScamReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found.")

    report.status = payload.decision
    report.review_note = (payload.review_note or "").strip()
    report.verified_by_user_id = admin_user.id
    report.verified_at = datetime.now(timezone.utc)

    if payload.campaign_id is not None:
        camp = db.query(Campaign).filter(Campaign.id == payload.campaign_id).first()
        if camp:
            report.campaign_id = camp.id
            if payload.decision == "verified":
                camp.report_count += 1

    if payload.decision == "verified" and payload.anchor_on_blockchain:
        fp = anchor_fingerprint(
            db=db,
            fingerprint_hash=report.indicator_hash,
            category=report.category,
            indicator_type=report.indicator_type,
            payload_summary=f"Verified report hash ({report.category})",
            source_report_id=report.id,
            source_campaign_id=report.campaign_id,
            is_verified=not report.is_demo,
            is_demo=report.is_demo,
        )
        report.blockchain_tx_hash = fp.tx_hash
        report.blockchain_mode = fp.chain_mode

    db.commit()
    db.refresh(report)

    log_audit(
        db,
        action=f"report_{payload.decision}",
        user_id=admin_user.id,
        resource_type="scam_report",
        resource_id=str(report.id),
        ip_address=request.client.host if request.client else "",
        details={"anchored": bool(report.blockchain_tx_hash)},
    )

    return {
        "id": report.id,
        "status": report.status,
        "blockchain_tx_hash": report.blockchain_tx_hash,
        "blockchain_mode": report.blockchain_mode,
        "verified_at": report.verified_at.isoformat() if report.verified_at else None,
    }


@router.get("/threats")
def get_threat_intelligence(db: Session = Depends(get_db)):
    total_reports = db.query(ScamReport).count()
    verified_reports = db.query(ScamReport).filter(ScamReport.status == "verified", ScamReport.is_demo.is_(False)).count()
    demo_reports = db.query(ScamReport).filter(ScamReport.is_demo.is_(True)).count()
    pending_reports = db.query(ScamReport).filter(ScamReport.status == "pending").count()

    cat_rows = (
        db.query(ScamReport.category, func.count(ScamReport.id))
        .group_by(ScamReport.category)
        .all()
    )
    categories = [{"category": c, "count": cnt} for c, cnt in cat_rows]

    fingerprints = (
        db.query(ThreatFingerprint)
        .order_by(ThreatFingerprint.block_index.desc())
        .limit(25)
        .all()
    )

    return {
        "summary": {
            "total_reports": total_reports,
            "verified_real_reports": verified_reports,
            "demo_reference_reports": demo_reports,
            "pending_reports": pending_reports,
        },
        "categories": categories,
        "blockchain_registry": verify_chain_integrity(db),
        "fingerprints": [
            {
                "id": fp.id,
                "block_index": fp.block_index,
                "fingerprint_hash": fp.fingerprint_hash,
                "category": fp.category,
                "indicator_type": fp.indicator_type,
                "payload_summary": fp.payload_summary,
                "chain_mode": fp.chain_mode,
                "tx_hash": fp.tx_hash,
                "previous_hash": fp.previous_hash,
                "is_verified": bool(fp.is_verified),
                "is_demo": bool(fp.is_demo),
                "created_at": fp.created_at.isoformat(),
            }
            for fp in fingerprints
        ],
    }


@router.get("/campaigns")
def list_campaigns(db: Session = Depends(get_db)):
    campaigns = db.query(Campaign).order_by(Campaign.report_count.desc(), Campaign.created_at.desc()).all()
    result = []
    for c in campaigns:
        try:
            keywords = json.loads(c.pattern_keywords_json or "[]")
        except json.JSONDecodeError:
            keywords = []
        result.append({
            "id": c.id,
            "name": c.name,
            "category": c.category,
            "description_en": c.description_en,
            "description_ta": c.description_ta,
            "pattern_keywords": keywords,
            "sample_text_sanitized": c.sample_text_sanitized,
            "report_count": c.report_count,
            "status": c.status,
            "is_demo": bool(c.is_demo),
            "created_at": c.created_at.isoformat(),
        })
    return result


@router.post("/campaigns", status_code=status.HTTP_201_CREATED)
def create_campaign(
    payload: CampaignCreateRequest,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    existing = db.query(Campaign).filter(Campaign.name == payload.name.strip()).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Campaign with this name already exists.")

    c = Campaign(
        name=payload.name.strip(),
        category=payload.category.strip().lower(),
        description_en=payload.description_en.strip(),
        description_ta=payload.description_ta.strip(),
        pattern_keywords_json=json.dumps([k.strip() for k in payload.pattern_keywords if k.strip()]),
        sample_text_sanitized=safe_preview(payload.sample_text, max_length=600, mask_pii=True),
        status=payload.status,
        is_demo=False,
    )
    db.add(c)
    db.commit()
    db.refresh(c)
    log_audit(db, action="campaign_created", user_id=admin_user.id, resource_type="campaign", resource_id=str(c.id))
    return {"id": c.id, "name": c.name, "status": c.status}
