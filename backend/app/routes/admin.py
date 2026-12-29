"""Admin analytics, user management, and audit log endpoints."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.app.database.session import get_db
from backend.app.models.entities import AuditLog, Campaign, Scan, ScamReport, ThreatFingerprint, User
from backend.app.schemas.schemas import UserStatusUpdateRequest
from backend.app.security import log_audit, require_admin

router = APIRouter(prefix="/api/admin", tags=["Administration"])


@router.get("/analytics")
def get_admin_analytics(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    total_users = db.query(User).count()
    total_scans = db.query(Scan).count()
    high_risk_detections = db.query(Scan).filter(Scan.risk_level.in_(["HIGH", "CRITICAL"])).count()
    submitted_reports = db.query(ScamReport).count()
    pending_reports = db.query(ScamReport).filter(ScamReport.status == "pending").count()
    verified_indicators = db.query(ThreatFingerprint).filter(ThreatFingerprint.is_verified.is_(True)).count()
    demo_indicators = db.query(ThreatFingerprint).filter(ThreatFingerprint.is_demo.is_(True)).count()
    total_campaigns = db.query(Campaign).count()

    dist_rows = db.query(Scan.risk_level, func.count(Scan.id)).group_by(Scan.risk_level).all()
    risk_distribution = {"LOW": 0, "MEDIUM": 0, "HIGH": 0, "CRITICAL": 0}
    for level, cnt in dist_rows:
        if level in risk_distribution:
            risk_distribution[level] = cnt

    type_rows = db.query(Scan.scan_type, func.count(Scan.id)).group_by(Scan.scan_type).all()
    scan_types = {"message": 0, "url": 0, "qr": 0}
    for st, cnt in type_rows:
        if st in scan_types:
            scan_types[st] = cnt

    return {
        "total_registered_users": total_users,
        "total_scans": total_scans,
        "high_risk_detections": high_risk_detections,
        "submitted_reports": submitted_reports,
        "pending_reports": pending_reports,
        "verified_scam_indicators": verified_indicators,
        "demo_reference_indicators": demo_indicators,
        "total_campaigns": total_campaigns,
        "risk_distribution": risk_distribution,
        "scan_types": scan_types,
    }


@router.get("/users")
def list_users(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    users = db.query(User).order_by(User.created_at.desc()).all()
    return [
        {
            "id": u.id,
            "full_name": u.full_name,
            "email": u.email,
            "role": u.role,
            "language_preference": u.language_preference,
            "is_active": u.is_active,
            "created_at": u.created_at.isoformat(),
        }
        for u in users
    ]


@router.patch("/users/{user_id}")
def update_user_status(
    user_id: int,
    payload: UserStatusUpdateRequest,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    if target.id == admin_user.id and payload.is_active is False:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot deactivate your own admin account.")

    if payload.is_active is not None:
        target.is_active = payload.is_active
    if payload.role is not None:
        target.role = payload.role
    db.commit()

    log_audit(
        db,
        action="admin_updated_user",
        user_id=admin_user.id,
        resource_type="user",
        resource_id=str(target.id),
        details={"is_active": target.is_active, "role": target.role},
    )
    return {"id": target.id, "is_active": target.is_active, "role": target.role}


@router.get("/audit-logs")
def get_audit_logs(
    limit: int = Query(50, ge=1, le=200),
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    logs = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit).all()
    return [
        {
            "id": l.id,
            "user_id": l.user_id,
            "action": l.action,
            "resource_type": l.resource_type,
            "resource_id": l.resource_id,
            "ip_address": l.ip_address,
            "details_json": l.details_json,
            "created_at": l.created_at.isoformat(),
        }
        for l in logs
    ]
