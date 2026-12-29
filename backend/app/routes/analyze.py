"""Message, URL, and QR code threat analysis endpoints."""

import json
from typing import Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile, status
from sqlalchemy.orm import Session

from backend.app.config import get_settings
from backend.app.database.session import get_db
from backend.app.models.entities import Scan, ScanIndicator, User
from backend.app.schemas.schemas import (
    AnalysisResultOut,
    CampaignMatchOut,
    IndicatorOut,
    MessageAnalyzeRequest,
    QrAnalyzeRequest,
    UrlAnalyzeRequest,
)
from backend.app.security import (
    contains_sensitive_credential,
    get_optional_user,
    hash_sha256,
    log_audit,
    safe_preview,
)
from backend.app.services import (
    SCORING_DISCLAIMER,
    analyze_message,
    analyze_qr_payload,
    analyze_url_static,
    calculate_risk_score,
    classify_tier,
    decode_qr_image_bytes,
    detect_payment_action_and_consistency,
    dispatch_guardian_alerts,
    extract_matched_phrases,
    generate_explanations,
    match_campaigns,
)

router = APIRouter(prefix="/api/analyze", tags=["Analysis"])


def _build_tanglish_summary(scan_type: str, risk_score: int, risk_level: str, indicators: list) -> tuple[str, str]:
    active = [i.label for i in indicators if i.severity != "info" and i.weight > 0][:3]
    labels = ", ".join(active)
    target = {"message": "message", "url": "link", "qr": "QR code"}.get(scan_type, "item")
    if risk_level in ("CRITICAL", "HIGH"):
        return (
            f"High caution ({risk_score}/100): Indha {target}-la suspicious signs irukku ({labels}). "
            "Panam anuppadheenga, UPI PIN / OTP yaarkittayum share pannadheenga.",
            "1. Udane stop pannunga — panam pera UPI PIN thevai illai. "
            "2. Official bank app alladhu family member kitta verify pannunga. "
            "3. Panam poiduchuna 1930 call pannunga alladhu cybercrime.gov.in-la report pannunga.",
        )
    if risk_level == "MEDIUM":
        return (
            f"Suspicious ({risk_score}/100): Indha {target}-la sila warning signs irukku ({labels or 'unusual details'}). "
            "Avasarappadaama verify pannitu mudivu edunga.",
            "1. Payee peyar, domain matrum amount-ai official app-la verify pannunga. "
            "2. Sandhegam irundha family guardian kitta kelunga.",
        )
    return (
        f"Low observable risk ({risk_score}/100): Indha {target}-la periya scam sign kandupidikkapadavillai. "
        "Aanaalum idhu 100% safe endru artham illai.",
        "1. Payment approve panradhukku munnaadi payee peyar matrum amount-ai check pannunga. "
        "2. UPI PIN, OTP, password yaarkittayum share pannadheenga.",
    )


def _persist_and_respond(
    db: Session,
    user: Optional[User],
    request: Request,
    scan_type: str,
    raw_content: str,
    indicators: list,
    metadata: dict,
    campaign_matches: list,
    is_demo: bool,
    use_ai: bool,
) -> AnalysisResultOut:
    max_sim = max((m["similarity_score"] for m in campaign_matches), default=0.0)
    risk_score, risk_level, scoring_method = calculate_risk_score(indicators, max_campaign_similarity=max_sim)
    risk_tier = classify_tier(risk_score)
    action_detection = detect_payment_action_and_consistency(scan_type, raw_content, indicators, metadata)
    matched_phrases = extract_matched_phrases(raw_content, indicators)
    summary_en, summary_ta, rec_en, rec_ta, exp_source = generate_explanations(
        scan_type=scan_type,
        risk_score=risk_score,
        risk_level=risk_level,
        indicators=indicators,
        use_ai=use_ai,
    )
    summary_tanglish, rec_tanglish = _build_tanglish_summary(scan_type, risk_score, risk_level, indicators)

    cred_warning = contains_sensitive_credential(raw_content)
    preview = safe_preview(raw_content, max_length=260, mask_pii=True)

    scan = Scan(
        user_id=user.id if user else None,
        scan_type=scan_type,
        content_hash=hash_sha256(raw_content),
        sanitized_preview=preview,
        content_length=len(raw_content),
        risk_score=risk_score,
        risk_level=risk_level,
        scoring_method=scoring_method,
        summary_en=summary_en,
        summary_ta=summary_ta,
        recommendation_en=rec_en,
        recommendation_ta=rec_ta,
        explanation_source=exp_source,
        metadata_json=json.dumps({**metadata, "action_code": action_detection["action_code"], "claim_consistency": action_detection["claim_consistency"]}, ensure_ascii=False),
        is_demo=is_demo,
    )
    db.add(scan)
    db.commit()
    db.refresh(scan)

    for ind in indicators:
        db.add(
            ScanIndicator(
                scan_id=scan.id,
                code=ind.code,
                label=ind.label,
                category=ind.category,
                severity=ind.severity,
                weight=ind.weight,
                evidence_snippet=ind.evidence_snippet[:200],
                explanation_en=ind.explanation_en,
                explanation_ta=ind.explanation_ta,
            )
        )
    db.commit()

    guardian_sent = False
    guardian_status = ""
    if user and risk_level in ("HIGH", "CRITICAL") and not is_demo:
        count, status_str = dispatch_guardian_alerts(db, user, scan)
        guardian_sent = count > 0
        guardian_status = status_str

    log_audit(
        db,
        action=f"scan_{scan_type}",
        user_id=user.id if user else None,
        resource_type="scan",
        resource_id=str(scan.id),
        ip_address=request.client.host if request.client else "",
        details={"risk_level": risk_level, "risk_tier": risk_tier, "risk_score": risk_score, "is_demo": is_demo},
    )

    return AnalysisResultOut(
        scan_id=scan.id,
        scan_type=scan_type,
        risk_score=risk_score,
        risk_level=risk_level,
        risk_tier=risk_tier,
        scoring_method=scoring_method,
        scoring_disclaimer=SCORING_DISCLAIMER,
        summary_en=summary_en,
        summary_ta=summary_ta,
        summary_tanglish=summary_tanglish,
        recommendation_en=rec_en,
        recommendation_ta=rec_ta,
        recommendation_tanglish=rec_tanglish,
        explanation_source=exp_source,
        indicators=[IndicatorOut(**i.to_dict()) for i in indicators],
        campaign_matches=[CampaignMatchOut(**m) for m in campaign_matches],
        action_detection=action_detection,
        matched_phrases=matched_phrases,
        processing_mode="online_backend",
        metadata=metadata,
        guardian_alert_sent=guardian_sent,
        guardian_alert_status=guardian_status,
        credential_warning=cred_warning,
        created_at=scan.created_at,
    )


@router.post("/message", response_model=AnalysisResultOut)
def analyze_message_endpoint(
    payload: MessageAnalyzeRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    indicators, metadata = analyze_message(payload.message, sender=payload.sender or "")
    matches = match_campaigns(db, payload.message)
    return _persist_and_respond(
        db=db,
        user=current_user,
        request=request,
        scan_type="message",
        raw_content=payload.message,
        indicators=indicators,
        metadata=metadata,
        campaign_matches=matches,
        is_demo=payload.is_demo,
        use_ai=payload.use_ai_explanation,
    )


@router.post("/url", response_model=AnalysisResultOut)
def analyze_url_endpoint(
    payload: UrlAnalyzeRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    indicators, metadata = analyze_url_static(payload.url)
    matches = match_campaigns(db, payload.url)
    return _persist_and_respond(
        db=db,
        user=current_user,
        request=request,
        scan_type="url",
        raw_content=payload.url,
        indicators=indicators,
        metadata=metadata,
        campaign_matches=matches,
        is_demo=payload.is_demo,
        use_ai=payload.use_ai_explanation,
    )


@router.post("/qr", response_model=AnalysisResultOut)
def analyze_qr_payload_endpoint(
    payload: QrAnalyzeRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    indicators, metadata = analyze_qr_payload(payload.payload)
    matches = match_campaigns(db, payload.payload)
    return _persist_and_respond(
        db=db,
        user=current_user,
        request=request,
        scan_type="qr",
        raw_content=payload.payload,
        indicators=indicators,
        metadata=metadata,
        campaign_matches=matches,
        is_demo=payload.is_demo,
        use_ai=payload.use_ai_explanation,
    )


@router.post("/vpa", response_model=AnalysisResultOut)
def analyze_vpa_endpoint(
    payload: QrAnalyzeRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    raw = payload.payload.strip()
    if raw.lower().startswith("upi://"):
        indicators, metadata = analyze_qr_payload(raw)
        scan_type = "qr"
    else:
        import re
        from backend.app.services.message_analyzer_types import IndicatorResult
        vpa_ok = bool(re.fullmatch(r"[a-zA-Z0-9._-]{2,64}@[a-zA-Z][a-zA-Z0-9.-]{1,30}", raw))
        indicators = []
        if not vpa_ok:
            indicators.append(
                IndicatorResult(
                    code="MALFORMED_VPA",
                    label="Malformed UPI ID Format",
                    category="vpa_format",
                    severity="low",
                    weight=12,
                    evidence_snippet=raw[:60],
                    explanation_en="This does not follow the standard name@bankhandle format for a UPI ID.",
                    explanation_ta="இது சாதாரண name@bankhandle என்ற UPI ID வடிவத்தில் இல்லை.",
                )
            )
        else:
            indicators.append(
                IndicatorResult(
                    code="VPA_FORMAT_INFO",
                    label="Valid Format Only — Identity Unverified",
                    category="safety_notice",
                    severity="info",
                    weight=0,
                    evidence_snippet="Format check passed (identity not verified)",
                    explanation_en="An unfamiliar UPI ID format alone does not indicate fraud, and a valid format does not confirm who owns it. Verify the recipient's registered name inside your UPI app before paying.",
                    explanation_ta="அறிமுகமில்லாத UPI ID வடிவம் மட்டுமே மோசடி அல்ல; சரியான வடிவம் மட்டுமே உரிமையாளரை உறுதிப்படுத்தாது. உங்கள் UPI செயலியில் பெயரைச் சரிபார்க்கவும்.",
                )
            )
        metadata = {"payload_type": "vpa", "vpa_format_valid": vpa_ok, "payment_initiated": False}
        scan_type = "qr"
    matches = match_campaigns(db, raw)
    return _persist_and_respond(
        db=db,
        user=current_user,
        request=request,
        scan_type=scan_type,
        raw_content=raw,
        indicators=indicators,
        metadata=metadata,
        campaign_matches=matches,
        is_demo=payload.is_demo,
        use_ai=payload.use_ai_explanation,
    )


@router.post("/qr/upload", response_model=AnalysisResultOut)
async def analyze_qr_image_endpoint(
    request: Request,
    file: UploadFile = File(...),
    is_demo: bool = Form(False),
    use_ai_explanation: bool = Form(False),
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    settings = get_settings()
    if file.content_type and file.content_type.lower() not in {
        "image/png", "image/jpeg", "image/jpg", "image/webp"
    }:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file type. Please upload a PNG, JPG, or WEBP image.",
        )

    image_bytes = await file.read(settings.MAX_QR_UPLOAD_BYTES + 1)
    if len(image_bytes) > settings.MAX_QR_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Image exceeds maximum allowed size ({settings.MAX_QR_UPLOAD_BYTES // (1024 * 1024)} MB).",
        )

    try:
        decoded_payload = decode_qr_image_bytes(image_bytes, file.content_type or "")
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    indicators, metadata = analyze_qr_payload(decoded_payload)
    metadata["decoded_via"] = "server_image_upload"
    matches = match_campaigns(db, decoded_payload)
    return _persist_and_respond(
        db=db,
        user=current_user,
        request=request,
        scan_type="qr",
        raw_content=decoded_payload,
        indicators=indicators,
        metadata=metadata,
        campaign_matches=matches,
        is_demo=is_demo,
        use_ai=use_ai_explanation,
    )
