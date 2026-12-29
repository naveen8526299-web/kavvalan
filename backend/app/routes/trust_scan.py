"""KAAVAL 2.0 Trust Scan REST API endpoints."""

from typing import Optional
from fastapi import APIRouter, Depends, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from backend.app.database.session import get_db
from backend.app.models.entities import ScamReport, User
from backend.app.security import get_optional_user, hash_sha256, safe_preview
from backend.app.services.trust_scan_service import run_trust_scan

router = APIRouter(prefix="/api/trust-scan", tags=["Trust Scan 2.0"])


class TrustScanRequest(BaseModel):
    payload: str = Field(..., min_length=3, max_length=4096)
    expected_merchant_name: str = Field("", max_length=160)
    expected_amount: Optional[float] = Field(None, ge=0)
    user_lat: Optional[float] = Field(None, ge=-90, le=90)
    user_lng: Optional[float] = Field(None, ge=-180, le=180)
    gps_accuracy_meters: Optional[float] = Field(None, ge=0)
    merchant_lat: Optional[float] = Field(None, ge=-90, le=90)
    merchant_lng: Optional[float] = Field(None, ge=-180, le=180)
    merchant_address: str = Field("", max_length=300)
    distance_threshold_meters: float = Field(500.0, ge=50, le=50000)


class ReputationAppealRequest(BaseModel):
    identifier: str = Field(..., min_length=3, max_length=255)
    reason: str = Field(..., min_length=10, max_length=1000)


@router.get("/providers")
def get_provider_status():
    """Honest status of authorised external verification providers."""
    return {
        "beneficiary_verification": {
            "configured": False,
            "status": "UNAVAILABLE",
            "note": "Requires an authorised PSP, sponsor bank, or acquiring bank partner API.",
        },
        "business_gst_registration": {
            "configured": False,
            "status": "UNAVAILABLE",
            "note": "Requires an official or licensed GST/business registry API.",
        },
        "scam_reputation_db": {
            "configured": True,
            "status": "ACTIVE_LOCAL",
            "note": "Checks KAAVAL's local database (distinguishing verified vs unverified vs demo entries).",
        },
        "location_distance_engine": {
            "configured": True,
            "status": "ACTIVE_CONSENT_BASED",
            "note": "Computes Haversine distance when user consents and reference coordinates are supplied.",
        },
    }


@router.post("/verify")
def verify_merchant_qr(
    req: TrustScanRequest,
    db: Session = Depends(get_db),
):
    return run_trust_scan(
        db=db,
        payload=req.payload,
        expected_merchant_name=req.expected_merchant_name,
        expected_amount=req.expected_amount,
        user_lat=req.user_lat,
        user_lng=req.user_lng,
        gps_accuracy_meters=req.gps_accuracy_meters,
        merchant_lat=req.merchant_lat,
        merchant_lng=req.merchant_lng,
        merchant_address=req.merchant_address,
        distance_threshold_meters=req.distance_threshold_meters,
    )


@router.post("/appeal", status_code=status.HTTP_201_CREATED)
def submit_false_report_appeal(
    req: ReputationAppealRequest,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    """Queue a false-report appeal for moderator review."""
    appeal = ScamReport(
        reporter_user_id=current_user.id if current_user else None,
        category="false_report_appeal",
        title="Trust Scan False-Report Appeal",
        description_sanitized=safe_preview(req.reason, 800, mask_pii=True),
        indicator_type="vpa",
        indicator_hash=hash_sha256(f"appeal:{req.identifier.strip().lower()}"),
        indicator_preview_masked=safe_preview(req.identifier, 80, mask_pii=True),
        severity="low",
        status="pending",
        is_demo=False,
    )
    db.add(appeal)
    db.commit()
    db.refresh(appeal)
    return {
        "appeal_id": appeal.id,
        "status": "pending",
        "message": "Appeal queued for moderation review. Personal details were masked.",
    }
