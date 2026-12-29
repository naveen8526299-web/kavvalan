"""Seed clearly labeled demo campaigns, reports, and optional demo admin account."""

import json
from datetime import datetime, timezone
from sqlalchemy.orm import Session

from backend.app.config import get_settings
from backend.app.models.entities import Campaign, ScamReport, ThreatFingerprint, User
from backend.app.security.auth import hash_password
from backend.app.security.sanitizer import hash_sha256, safe_preview
from backend.app.services.blockchain_service import anchor_fingerprint

DEMO_CAMPAIGNS = [
    {
        "name": "Fake KYC Account Suspension",
        "category": "kyc_phishing",
        "description_en": "Messages claiming a bank account or SIM will be blocked today unless KYC is updated via an unverified link.",
        "description_ta": "உறுதிப்படுத்தப்படாத இணைப்பு மூலம் KYC புதுப்பிக்காவிட்டால் வங்கிக் கணக்கு அல்லது சிம் முடக்கப்படும் எனும் போலிச் செய்திகள்.",
        "pattern_keywords": ["kyc", "account", "blocked", "suspended", "verify", "pan", "aadhaar", "link", "immediately"],
        "sample_text_sanitized": "Dear customer your bank account will be blocked today. Update KYC immediately using the verification link to avoid suspension.",
        "report_count": 4,
    },
    {
        "name": "Refund & Cashback UPI PIN Trap",
        "category": "refund_deception",
        "description_en": "Deceptive messages or QR instructions claiming you must enter your UPI PIN or approve a collect request to receive money.",
        "description_ta": "பணம் திரும்பப் பெறவோ பரிசு பெறவோ UPI PIN உள்ளிடவோ கோரிக்கையை ஏற்கவோ தூண்டும் மோசடிச் செய்திகள்.",
        "pattern_keywords": ["refund", "cashback", "upi pin", "receive", "scan qr", "approve", "collect request", "prize"],
        "sample_text_sanitized": "Congratulations you are eligible for a refund cashback. Approve the UPI collect request and enter your UPI PIN immediately to receive money.",
        "report_count": 3,
    },
    {
        "name": "Fake Electricity Bill Disconnection",
        "category": "utility_scam",
        "description_en": "Urgent SMS threats warning power will be disconnected tonight unless you call a personal mobile number or pay via a link.",
        "description_ta": "இன்று இரவு மின்சாரம் துண்டிக்கப்படும் என மிரட்டி தனிப்பட்ட எண்ணை அழைக்கச் சொல்லும் போலி மின்கட்டணச் செய்திகள்.",
        "pattern_keywords": ["electricity", "power", "disconnected", "tonight", "previous month bill", "officer", "call immediately"],
        "sample_text_sanitized": "Dear consumer your electricity power will be disconnected tonight because your previous month bill was not updated. Immediately call the EB officer.",
        "report_count": 3,
    },
    {
        "name": "Remote Access Customer Care Scam",
        "category": "remote_access",
        "description_en": "Scammers posing as bank support who instruct victims to install screen-sharing apps such as AnyDesk or TeamViewer.",
        "description_ta": "வங்கி வாடிக்கையாளர் சேவை அதிகாரி போல நடித்து AnyDesk, TeamViewer போன்ற செயலிகளை நிறுவச் சொல்லும் மோசடி.",
        "pattern_keywords": ["anydesk", "teamviewer", "quicksupport", "customer care", "helpline", "screen share", "otp"],
        "sample_text_sanitized": "Bank customer care alert: download AnyDesk QuickSupport app immediately and share the OTP verification code to fix your pending UPI failure.",
        "report_count": 2,
    },
]

DEMO_SCAM_REPORTS = [
    {
        "category": "kyc_phishing",
        "title": "[Demo] Fake SBI KYC Expiry SMS",
        "description": "Sample scenario representing a typical KYC suspension phishing message with an urgent link. Clearly labeled demo entry, not a verified real-world incident.",
        "indicator_type": "url",
        "indicator_value": "http://sbi-kyc-verify-alert.xyz/update",
        "severity": "critical",
        "campaign_name": "Fake KYC Account Suspension",
    },
    {
        "category": "refund_deception",
        "title": "[Demo] QR Refund Cashback Collect Trick",
        "description": "Sample scenario illustrating a fake refund instruction claiming users must enter UPI PIN after scanning a QR. Clearly labeled demo entry.",
        "indicator_type": "qr",
        "indicator_value": "upi://pay?pa=demo-refund@fakeupi&pn=RefundDesk&am=4999&tn=Enter%20PIN%20to%20claim%20refund",
        "severity": "high",
        "campaign_name": "Refund & Cashback UPI PIN Trap",
    },
    {
        "category": "utility_scam",
        "title": "[Demo] Electricity Bill Tonight Disconnect SMS",
        "description": "Sample scenario warning of immediate power disconnection and asking the recipient to call an unverified number. Clearly labeled demo entry.",
        "indicator_type": "message",
        "indicator_value": "Dear user your electricity power will be disconnected tonight. Call officer immediately.",
        "severity": "high",
        "campaign_name": "Fake Electricity Bill Disconnection",
    },
]


def seed_initial_data(db: Session) -> None:
    settings = get_settings()
    if not settings.SEED_DEMO_DATA:
        return

    # 1. Seed demo admin account if missing
    admin = db.query(User).filter(User.email == settings.DEMO_ADMIN_EMAIL.lower()).first()
    if not admin:
        admin = User(
            email=settings.DEMO_ADMIN_EMAIL.lower(),
            full_name="KAAVAL Demo Admin",
            password_hash=hash_password(settings.DEMO_ADMIN_PASSWORD),
            role="admin",
            language_preference="en",
            is_active=True,
        )
        db.add(admin)
        db.commit()
        db.refresh(admin)

    # 2. Seed demo reference campaigns for TF-IDF similarity matching
    campaign_map: dict[str, Campaign] = {}
    for item in DEMO_CAMPAIGNS:
        existing = db.query(Campaign).filter(Campaign.name == item["name"]).first()
        if not existing:
            c = Campaign(
                name=item["name"],
                category=item["category"],
                description_en=item["description_en"],
                description_ta=item["description_ta"],
                pattern_keywords_json=json.dumps(item["pattern_keywords"]),
                sample_text_sanitized=item["sample_text_sanitized"],
                report_count=item["report_count"],
                status="active",
                is_demo=True,
            )
            db.add(c)
            db.commit()
            db.refresh(c)
            campaign_map[c.name] = c
        else:
            campaign_map[existing.name] = existing

    # 3. Seed demo reference reports (strictly marked is_demo=True)
    if db.query(ScamReport).count() == 0:
        for r in DEMO_SCAM_REPORTS:
            ind_hash = hash_sha256(f"{r['indicator_type']}:{r['indicator_value'].lower()}")
            campaign = campaign_map.get(r["campaign_name"])
            fp = anchor_fingerprint(
                db=db,
                fingerprint_hash=ind_hash,
                category=r["category"],
                indicator_type=r["indicator_type"],
                payload_summary=f"Demo reference pattern ({r['category']})",
                source_campaign_id=campaign.id if campaign else None,
                is_verified=False,
                is_demo=True,
            )
            report = ScamReport(
                reporter_user_id=admin.id,
                campaign_id=campaign.id if campaign else None,
                category=r["category"],
                title=r["title"],
                description_sanitized=safe_preview(r["description"], 500, mask_pii=True),
                indicator_type=r["indicator_type"],
                indicator_hash=ind_hash,
                indicator_preview_masked=safe_preview(r["indicator_value"], 90, mask_pii=True),
                severity=r["severity"],
                status="verified",
                is_demo=True,
                verified_by_user_id=admin.id,
                verified_at=datetime.now(timezone.utc),
                review_note="Seeded demo reference scenario for hackathon demonstration.",
                blockchain_tx_hash=fp.tx_hash,
                blockchain_mode=fp.chain_mode,
            )
            db.add(report)
        db.commit()
