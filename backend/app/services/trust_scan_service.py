"""KAAVAL 2.0 Trust Scan — 6 independent verification checks + payment mismatch engine.

Core honesty guarantees:
- NEVER fabricates verified merchant badges or business records.
- NEVER reverse-engineers private bank APIs or invents NPCI endpoints.
- NEVER treats "no known scam report" as "safe".
- NEVER concludes fraud solely from a GPS/address difference or an unverified report.
- Keeps any future authorised PSP / GST provider credentials strictly on the backend.
"""

import math
from abc import ABC, abstractmethod
from datetime import datetime, timezone
from typing import Optional
from sqlalchemy.orm import Session

from backend.app.models.entities import ScamReport, ThreatFingerprint
from backend.app.security.sanitizer import hash_sha256, safe_preview
from backend.app.services.qr_analyzer import analyze_qr_payload

# Allowed Trust Scan statuses (exact spec enum)
VERIFIED = "VERIFIED"
MATCHED = "MATCHED"
PARTIALLY_VERIFIED = "PARTIALLY_VERIFIED"
UNVERIFIED = "UNVERIFIED"
MISMATCH = "MISMATCH"
SUSPICIOUS = "SUSPICIOUS"
UNKNOWN = "UNKNOWN"


# ---------- Authorised External Provider Interfaces (no fake implementations) ----------

class AuthorisedBeneficiaryProvider(ABC):
    """Interface for an authorised PSP, sponsor bank, acquiring bank, or approved partner API."""

    @abstractmethod
    def verify_beneficiary(self, vpa: str) -> Optional[dict]:
        """Return authoritative beneficiary record or None when unavailable."""


class UnconfiguredBeneficiaryProvider(AuthorisedBeneficiaryProvider):
    def verify_beneficiary(self, vpa: str) -> Optional[dict]:
        return None


class BusinessRegistryProvider(ABC):
    """Interface for official/licensed GST or business registration lookup."""

    @abstractmethod
    def lookup_business(self, name: str, gstin: Optional[str] = None) -> Optional[dict]:
        """Return authoritative business registration record or None when unavailable."""


class UnconfiguredBusinessProvider(BusinessRegistryProvider):
    def lookup_business(self, name: str, gstin: Optional[str] = None) -> Optional[dict]:
        return None


# ---------- Geospatial Helper (Haversine) ----------

def haversine_distance_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Compute great-circle distance between two WGS-84 points in meters."""
    r = 6_371_000.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def _normalize_name(name: str) -> str:
    return " ".join("".join(ch if ch.isalnum() else " " for ch in (name or "").lower()).split())


def _is_personal_looking_vpa(vpa: str) -> bool:
    """Heuristic hint only (never treated as proof of fraud)."""
    local = (vpa or "").split("@", 1)[0].lower()
    if local.isdigit() and len(local) >= 8:
        return True
    return any(tok in local for tok in ("paytmqr", "okhdfcbank")) is False and "." in local and len(local.split(".")) >= 2


def run_trust_scan(
    db: Session,
    payload: str,
    expected_merchant_name: str = "",
    expected_amount: Optional[float] = None,
    user_lat: Optional[float] = None,
    user_lng: Optional[float] = None,
    gps_accuracy_meters: Optional[float] = None,
    merchant_lat: Optional[float] = None,
    merchant_lng: Optional[float] = None,
    merchant_address: str = "",
    distance_threshold_meters: float = 500.0,
    beneficiary_provider: Optional[AuthorisedBeneficiaryProvider] = None,
    business_provider: Optional[BusinessRegistryProvider] = None,
) -> dict:
    """Execute 6 independent verification checks and payment mismatch analysis."""
    now_iso = datetime.now(timezone.utc).isoformat()
    raw = (payload or "").strip()

    bene_provider = beneficiary_provider or UnconfiguredBeneficiaryProvider()
    biz_provider = business_provider or UnconfiguredBusinessProvider()

    # ----- 1. QR & UPI Payload Integrity -----
    indicators, qr_meta = analyze_qr_payload(raw)
    upi_params = qr_meta.get("upi_params") or {}
    payload_type = qr_meta.get("payload_type", "unknown")

    # Handle bare VPA submitted directly
    if payload_type != "upi_uri" and "@" in raw and " " not in raw and not raw.lower().startswith(("http://", "https://")):
        upi_params = {"pa": raw, "pn": "", "am": "", "cu": "INR", "tn": "", "tr": ""}
        payload_type = "bare_vpa"

    pa = (upi_params.get("pa") or "").strip()
    pn = (upi_params.get("pn") or "").strip()
    am_str = (upi_params.get("am") or "").strip()
    cu = (upi_params.get("cu") or "INR").strip().upper()
    tn = (upi_params.get("tn") or "").strip()
    tr = (upi_params.get("tr") or "").strip()
    upi_action = (qr_meta.get("upi_action") or ("pay" if payload_type == "bare_vpa" else "")).lower()

    am_num: Optional[float] = None
    if am_str:
        try:
            am_num = float(am_str)
        except ValueError:
            am_num = None

    high_qr_codes = {i.code for i in indicators if i.severity in ("high", "critical") and i.weight > 0}
    if payload_type == "upi_uri":
        if "QR_COLLECT_ACTION" in high_qr_codes or "QR_DECEPTIVE_NOTE" in high_qr_codes or "UPI_PIN_REQUEST" in high_qr_codes:
            qr_status = SUSPICIOUS
            qr_reason = "QR payload contains deceptive wording or a collect request instruction."
        elif "QR_MISSING_VPA" in high_qr_codes or (am_str and am_num is None):
            qr_status = MISMATCH
            qr_reason = "QR syntax is malformed or missing required payee fields."
        elif pn and pa:
            qr_status = MATCHED
            qr_reason = "UPI QR syntax is valid. Note: embedded display name is self-declared, not authenticated."
        else:
            qr_status = PARTIALLY_VERIFIED
            qr_reason = "UPI QR syntax parsed, but some optional fields (such as payee name) are missing."
    elif payload_type == "bare_vpa":
        if "@" in pa and len(pa) >= 5:
            qr_status = PARTIALLY_VERIFIED
            qr_reason = "UPI ID format looks structurally valid only — format does not prove ownership."
        else:
            qr_status = MISMATCH
            qr_reason = "Malformed UPI ID format."
    elif payload_type == "url":
        qr_status = SUSPICIOUS if high_qr_codes else PARTIALLY_VERIFIED
        qr_reason = "QR encodes a website URL rather than a direct UPI payment URI."
    else:
        qr_status = UNKNOWN
        qr_reason = "Payload is not a standard UPI QR or payment URI."

    # ----- 2. Authorised Beneficiary Identity -----
    bene_record = bene_provider.verify_beneficiary(pa) if pa else None
    if bene_record:
        verified_bene_name = bene_record.get("beneficiary_name", "")
        bene_status = VERIFIED
        bene_reason = f"Confirmed by authorised provider ({bene_record.get('source', 'PSP')})."
    else:
        verified_bene_name = ""
        bene_status = UNVERIFIED
        bene_reason = "Beneficiary identity could not be independently verified."

    # ----- 3. Verified Payment Merchant Status -----
    if bene_record and bene_record.get("is_verified_merchant") is True:
        merchant_status = VERIFIED
        merchant_reason = "Verified payment merchant status confirmed by authorised acquiring partner."
    elif bene_record and bene_record.get("is_verified_merchant") is False:
        merchant_status = UNVERIFIED
        merchant_reason = "Provider returned a non-merchant or unverified account."
    else:
        merchant_status = UNVERIFIED
        merchant_reason = "No authorised acquiring bank or PSP integration is connected to verify merchant status."

    # ----- 4. Business Registration (GST / Legal Entity) -----
    biz_lookup_name = expected_merchant_name or pn
    biz_record = biz_provider.lookup_business(biz_lookup_name) if biz_lookup_name else None
    if biz_record:
        biz_status = VERIFIED
        biz_reason = f"Registered business confirmed ({biz_record.get('registered_name', '')})."
    else:
        biz_status = UNVERIFIED
        biz_reason = "Business/GST registration lookup is not connected to an official provider."

    # ----- 5. Live Location Match (Consent-based) -----
    location_detail: dict = {
        "verified": False,
        "status": UNVERIFIED,
        "distance_meters": None,
        "gps_accuracy_meters": gps_accuracy_meters,
        "threshold_meters": distance_threshold_meters,
        "data_source": "none",
        "checked_at": now_iso,
        "caveat": "GPS differences can occur indoors, with multiple branches, delivery merchants, or relocated shops. Never treat distance alone as proof of fraud.",
    }
    if user_lat is not None and user_lng is not None and merchant_lat is not None and merchant_lng is not None:
        dist = round(haversine_distance_meters(user_lat, user_lng, merchant_lat, merchant_lng), 1)
        accuracy = gps_accuracy_meters if gps_accuracy_meters is not None else 0.0
        location_detail["distance_meters"] = dist
        location_detail["data_source"] = "device_gps_vs_supplied_reference"
        if accuracy > 200:
            loc_status = PARTIALLY_VERIFIED
            loc_reason = f"Distance is ~{dist:.0f} m, but GPS accuracy is coarse (±{accuracy:.0f} m). Location is inconclusive."
        elif dist <= distance_threshold_meters:
            loc_status = MATCHED
            loc_reason = f"Within {distance_threshold_meters:.0f} m threshold (~{dist:.0f} m away, ±{accuracy:.0f} m accuracy)."
            location_detail["verified"] = True
        else:
            loc_status = MISMATCH
            loc_reason = (
                f"Current location is ~{dist:.0f} m from the reference address (threshold {distance_threshold_meters:.0f} m). "
                "Could be a branch, delivery merchant, or GPS drift — verify directly."
            )
    elif user_lat is not None and user_lng is not None:
        loc_status = UNVERIFIED
        loc_reason = "Location not verified: no registered shop coordinates available to compare against."
        location_detail["data_source"] = "device_gps_only"
    else:
        loc_status = UNVERIFIED
        loc_reason = "Location not verified."
    location_detail["status"] = loc_status
    location_detail["reason"] = loc_reason

    # ----- 6. Scam Reputation (Real Stored Database Records Only) -----
    reputation_records = []
    if pa:
        vpa_hash = hash_sha256(f"vpa:{pa.lower()}")
        qr_hash = hash_sha256(f"qr:{raw.lower()}")
        matched_reports = (
            db.query(ScamReport)
            .filter(ScamReport.indicator_hash.in_([vpa_hash, qr_hash]))
            .all()
        )
        for rep in matched_reports:
            reputation_records.append({
                "source": "kaaval_demo_reference" if rep.is_demo else "kaaval_community_report",
                "verification_status": "demo_reference" if rep.is_demo else rep.status,
                "category": rep.category,
                "severity": rep.severity,
                "report_date": rep.created_at.isoformat(),
                "last_update": (rep.verified_at or rep.created_at).isoformat(),
                "reliability": "reference_only" if rep.is_demo else ("high" if rep.status == "verified" else "unverified_submission"),
                "title": rep.title,
            })

        matched_fps = (
            db.query(ThreatFingerprint)
            .filter(ThreatFingerprint.fingerprint_hash.in_([vpa_hash, qr_hash]))
            .all()
        )
        for fp in matched_fps:
            if not any(r["category"] == fp.category and fp.is_demo == (r["verification_status"] == "demo_reference") for r in reputation_records):
                reputation_records.append({
                    "source": "kaaval_hash_registry",
                    "verification_status": "demo_reference" if fp.is_demo else ("verified" if fp.is_verified else "recorded"),
                    "category": fp.category,
                    "severity": "high",
                    "report_date": fp.created_at.isoformat(),
                    "last_update": fp.created_at.isoformat(),
                    "reliability": "reference_only" if fp.is_demo else ("high" if fp.is_verified else "low"),
                    "title": fp.payload_summary,
                })

    has_verified_scam = any(r["verification_status"] == "verified" for r in reputation_records)
    has_unverified_or_demo = len(reputation_records) > 0 and not has_verified_scam
    if has_verified_scam:
        rep_status = SUSPICIOUS
        rep_reason = "Matches a verified scam report in KAAVAL's database. Do not pay without thorough independent verification."
    elif has_unverified_or_demo:
        rep_status = PARTIALLY_VERIFIED
        rep_reason = "Matches an unverified community submission or demo reference entry. Unverified reports alone do not prove fraud."
    else:
        rep_status = UNKNOWN
        rep_reason = "No matching report found in checked local sources. Remember: no known report does NOT mean safe."

    # ----- 7. Payment Mismatch Detection -----
    mismatches = []
    if expected_merchant_name and pn:
        exp_norm = _normalize_name(expected_merchant_name)
        pn_norm = _normalize_name(pn)
        if exp_norm and pn_norm and exp_norm not in pn_norm and pn_norm not in exp_norm:
            mismatches.append({
                "type": "name_mismatch",
                "severity": "high",
                "message": f"Expected shop '{expected_merchant_name}' does not match QR display name '{pn}'.",
            })
    if verified_bene_name and expected_merchant_name:
        if _normalize_name(expected_merchant_name) not in _normalize_name(verified_bene_name):
            mismatches.append({
                "type": "beneficiary_mismatch",
                "severity": "critical",
                "message": f"Authorised beneficiary '{verified_bene_name}' conflicts with expected shop '{expected_merchant_name}'.",
            })
    if expected_amount is not None and am_num is not None and abs(expected_amount - am_num) > 0.01:
        mismatches.append({
            "type": "amount_mismatch",
            "severity": "high",
            "message": f"Expected amount {cu} {expected_amount:,.2f} differs from encoded QR amount {cu} {am_num:,.2f}.",
        })
    if expected_merchant_name and pa and _is_personal_looking_vpa(pa) and merchant_status != VERIFIED:
        mismatches.append({
            "type": "unexpected_personal_account",
            "severity": "medium",
            "message": "The UPI ID format resembles an individual handle rather than a verified business handle. Confirm it belongs to the shop.",
        })
    if bene_status == UNVERIFIED:
        mismatches.append({
            "type": "unverified_recipient",
            "severity": "info",
            "message": "Beneficiary identity could not be independently verified by an authorised payment partner.",
        })
    if qr_status == SUSPICIOUS:
        mismatches.append({
            "type": "suspicious_qr_payload",
            "severity": "critical",
            "message": qr_reason,
        })
    if has_verified_scam:
        mismatches.append({
            "type": "reported_scam_identifier",
            "severity": "critical",
            "message": "Identifier matched a verified scam report.",
        })

    has_critical = any(m["severity"] == "critical" for m in mismatches) or bene_status == MISMATCH

    # Clean Merchant Profile distinguishing public/encoded vs independently verified
    merchant_profile = {
        "display_name_encoded": pn or None,
        "display_name_is_verified": False,
        "beneficiary_name_verified": verified_bene_name or None,
        "registered_business_name": biz_record.get("registered_name") if biz_record else None,
        "upi_id": pa or None,
        "amount": am_str or None,
        "currency": cu,
        "transaction_note": tn or None,
        "transaction_reference": tr or None,
        "payment_action": upi_action or "unknown",
        "address_public": merchant_address or (biz_record.get("address") if biz_record else None),
        "category": biz_record.get("category") if biz_record else None,
        "is_verified_payment_merchant": merchant_status == VERIFIED,
        "is_verified_business": biz_status == VERIFIED,
        "last_checked_at": now_iso,
    }

    checks = [
        {"key": "beneficiary_identity", "title": "Beneficiary Identity", "status": bene_status, "detail": bene_reason, "source": "authorised_psp_adapter"},
        {"key": "merchant_verification", "title": "Merchant Verification", "status": merchant_status, "detail": merchant_reason, "source": "authorised_psp_adapter"},
        {"key": "business_registration", "title": "Business Registration", "status": biz_status, "detail": biz_reason, "source": "official_registry_adapter"},
        {"key": "location_match", "title": "Location Match", "status": loc_status, "detail": loc_reason, "source": location_detail["data_source"]},
        {"key": "qr_integrity", "title": "QR Integrity", "status": qr_status, "detail": qr_reason, "source": "local_qr_validator"},
        {"key": "scam_reputation", "title": "Scam Reputation", "status": rep_status, "detail": rep_reason, "source": "kaaval_local_database"},
    ]

    return {
        "critical_warning": has_critical,
        "checks": checks,
        "merchant_profile": merchant_profile,
        "location": location_detail,
        "reputation_records": reputation_records,
        "mismatches": mismatches,
        "raw_preview_redacted": safe_preview(raw, 200, mask_pii=False),
        "upi_handoff_allowed": bool(pa and "@" in pa and upi_action in ("pay", "")),
        "handoff_warning": (
            "Before approving in Google Pay, PhonePe, Paytm, or BHIM, independently verify the "
            "final beneficiary name and exact amount on the official app confirmation screen. "
            "KAAVAL never overlays payment apps, enters PINs, or blocks transactions."
        ),
        "checked_at": now_iso,
    }
