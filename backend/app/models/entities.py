"""Relational database models for KAAVAL.

Security guarantee: No UPI PINs, OTPs, banking passwords, CVVs, or raw
sensitive credentials are stored in any table.
"""

from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from backend.app.database.session import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, nullable=False, index=True)
    full_name = Column(String(120), nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(20), nullable=False, default="user", index=True)  # "user" | "admin"
    language_preference = Column(String(5), nullable=False, default="en")  # "en" | "ta"
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    scans = relationship("Scan", back_populates="user", cascade="all, delete-orphan")
    guardian_links = relationship(
        "Guardian",
        foreign_keys="Guardian.owner_user_id",
        back_populates="owner",
        cascade="all, delete-orphan",
    )
    invitations_sent = relationship(
        "GuardianInvitation",
        foreign_keys="GuardianInvitation.owner_user_id",
        back_populates="owner",
        cascade="all, delete-orphan",
    )
    reports = relationship(
        "ScamReport",
        foreign_keys="ScamReport.reporter_user_id",
        back_populates="reporter",
    )


class Scan(Base):
    __tablename__ = "scans"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    scan_type = Column(String(20), nullable=False, index=True)  # "message" | "url" | "qr"
    content_hash = Column(String(64), nullable=False, index=True)
    sanitized_preview = Column(String(320), nullable=False, default="")
    content_length = Column(Integer, nullable=False, default=0)
    risk_score = Column(Integer, nullable=False, index=True)  # 0-100 deterministic score
    risk_level = Column(String(16), nullable=False, index=True)  # LOW | MEDIUM | HIGH | CRITICAL
    scoring_method = Column(String(40), nullable=False, default="deterministic_heuristic")
    summary_en = Column(Text, nullable=False)
    summary_ta = Column(Text, nullable=False)
    recommendation_en = Column(Text, nullable=False)
    recommendation_ta = Column(Text, nullable=False)
    explanation_source = Column(String(20), nullable=False, default="rule_based")  # rule_based | gemini
    metadata_json = Column(Text, nullable=False, default="{}")
    is_demo = Column(Boolean, nullable=False, default=False, index=True)
    is_saved = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, index=True)

    user = relationship("User", back_populates="scans")
    indicators = relationship("ScanIndicator", back_populates="scan", cascade="all, delete-orphan")


class ScanIndicator(Base):
    __tablename__ = "scan_indicators"

    id = Column(Integer, primary_key=True, index=True)
    scan_id = Column(Integer, ForeignKey("scans.id", ondelete="CASCADE"), nullable=False, index=True)
    code = Column(String(64), nullable=False, index=True)
    label = Column(String(160), nullable=False)
    category = Column(String(64), nullable=False)
    severity = Column(String(16), nullable=False)  # info | low | medium | high | critical
    weight = Column(Integer, nullable=False, default=0)
    evidence_snippet = Column(String(200), nullable=False, default="")
    explanation_en = Column(Text, nullable=False)
    explanation_ta = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    scan = relationship("Scan", back_populates="indicators")


class GuardianInvitation(Base):
    __tablename__ = "guardian_invitations"

    id = Column(Integer, primary_key=True, index=True)
    owner_user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    guardian_email = Column(String(255), nullable=False, index=True)
    guardian_name = Column(String(120), nullable=False)
    relationship_label = Column(String(60), nullable=False, default="Family Member")
    invite_token = Column(String(128), unique=True, nullable=False, index=True)
    status = Column(String(20), nullable=False, default="pending", index=True)  # pending|accepted|declined|revoked
    notify_on_high = Column(Boolean, nullable=False, default=True)
    notify_on_critical = Column(Boolean, nullable=False, default=True)
    consent_share_preview = Column(Boolean, nullable=False, default=True)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    accepted_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    owner = relationship("User", foreign_keys=[owner_user_id], back_populates="invitations_sent")


class Guardian(Base):
    __tablename__ = "guardians"

    id = Column(Integer, primary_key=True, index=True)
    owner_user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    guardian_user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    guardian_email = Column(String(255), nullable=False, index=True)
    guardian_name = Column(String(120), nullable=False)
    relationship_label = Column(String(60), nullable=False, default="Family Member")
    notify_on_high = Column(Boolean, nullable=False, default=True)
    notify_on_critical = Column(Boolean, nullable=False, default=True)
    consent_share_preview = Column(Boolean, nullable=False, default=True)
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    owner = relationship("User", foreign_keys=[owner_user_id], back_populates="guardian_links")


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    recipient_user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    recipient_email = Column(String(255), nullable=False, index=True)
    sender_user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    scan_id = Column(Integer, ForeignKey("scans.id", ondelete="SET NULL"), nullable=True, index=True)
    guardian_id = Column(Integer, ForeignKey("guardians.id", ondelete="SET NULL"), nullable=True, index=True)
    channel = Column(String(20), nullable=False, default="in_app")  # in_app | email
    delivery_status = Column(String(24), nullable=False, default="delivered")  # delivered|fallback_in_app|failed
    title = Column(String(200), nullable=False)
    message = Column(Text, nullable=False)
    decision = Column(String(20), nullable=False, default="pending")  # pending|stop|proceed|reviewed
    decision_note = Column(String(300), nullable=False, default="")
    is_read = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, index=True)


class Campaign(Base):
    __tablename__ = "campaigns"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(160), unique=True, nullable=False, index=True)
    category = Column(String(64), nullable=False, index=True)
    description_en = Column(Text, nullable=False)
    description_ta = Column(Text, nullable=False)
    pattern_keywords_json = Column(Text, nullable=False, default="[]")
    sample_text_sanitized = Column(Text, nullable=False)
    report_count = Column(Integer, nullable=False, default=0)
    status = Column(String(24), nullable=False, default="active")  # active|monitoring|archived
    is_demo = Column(Boolean, nullable=False, default=False, index=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class ScamReport(Base):
    __tablename__ = "scam_reports"

    id = Column(Integer, primary_key=True, index=True)
    reporter_user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    campaign_id = Column(Integer, ForeignKey("campaigns.id", ondelete="SET NULL"), nullable=True, index=True)
    category = Column(String(64), nullable=False, index=True)
    title = Column(String(180), nullable=False)
    description_sanitized = Column(Text, nullable=False)
    indicator_type = Column(String(20), nullable=False, index=True)  # message|url|vpa|qr|phone
    indicator_hash = Column(String(64), nullable=False, index=True)
    indicator_preview_masked = Column(String(160), nullable=False, default="")
    severity = Column(String(16), nullable=False, default="medium")
    status = Column(String(20), nullable=False, default="pending", index=True)  # pending|verified|rejected
    is_demo = Column(Boolean, nullable=False, default=False, index=True)
    verified_by_user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    verified_at = Column(DateTime(timezone=True), nullable=True)
    review_note = Column(String(300), nullable=False, default="")
    blockchain_tx_hash = Column(String(128), nullable=False, default="")
    blockchain_mode = Column(String(20), nullable=False, default="")  # "" | "mock" | "web3"
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, index=True)

    reporter = relationship("User", foreign_keys=[reporter_user_id], back_populates="reports")


class ThreatFingerprint(Base):
    __tablename__ = "threat_fingerprints"

    id = Column(Integer, primary_key=True, index=True)
    fingerprint_hash = Column(String(64), unique=True, nullable=False, index=True)
    category = Column(String(64), nullable=False, index=True)
    indicator_type = Column(String(20), nullable=False)
    source_report_id = Column(Integer, ForeignKey("scam_reports.id", ondelete="SET NULL"), nullable=True)
    source_campaign_id = Column(Integer, ForeignKey("campaigns.id", ondelete="SET NULL"), nullable=True)
    payload_summary = Column(String(240), nullable=False)
    chain_mode = Column(String(20), nullable=False, default="mock")  # mock | web3
    tx_hash = Column(String(128), nullable=False, index=True)
    block_index = Column(Integer, nullable=False, default=0)
    previous_hash = Column(String(64), nullable=False, default="0" * 64)
    is_verified = Column(Boolean, nullable=False, default=False)
    is_demo = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    action = Column(String(80), nullable=False, index=True)
    resource_type = Column(String(50), nullable=False, default="")
    resource_id = Column(String(64), nullable=False, default="")
    ip_address = Column(String(64), nullable=False, default="")
    details_json = Column(Text, nullable=False, default="{}")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, index=True)


Index("ix_scans_user_created", Scan.user_id, Scan.created_at)
Index("ix_reports_status_created", ScamReport.status, ScamReport.created_at)
