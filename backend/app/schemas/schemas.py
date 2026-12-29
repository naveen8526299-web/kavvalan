from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator
from typing import Any, Literal, Optional
from datetime import datetime


# ---------- Auth & Profile ----------

class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=72)
    language_preference: Literal["en", "ta"] = "en"

    @field_validator("full_name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        s = v.strip()
        if len(s) < 2:
            raise ValueError("Full name must be at least 2 characters.")
        return s


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=72)


class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=120)
    language_preference: Optional[Literal["en", "ta"]] = None


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    full_name: str
    role: str
    language_preference: str
    is_active: bool
    created_at: datetime


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---------- Analysis ----------

class MessageAnalyzeRequest(BaseModel):
    message: str = Field(..., min_length=3, max_length=5000)
    sender: Optional[str] = Field(None, max_length=120)
    is_demo: bool = False
    use_ai_explanation: bool = False


class UrlAnalyzeRequest(BaseModel):
    url: str = Field(..., min_length=4, max_length=2048)
    is_demo: bool = False
    use_ai_explanation: bool = False


class QrAnalyzeRequest(BaseModel):
    payload: str = Field(..., min_length=3, max_length=4096)
    is_demo: bool = False
    use_ai_explanation: bool = False


class IndicatorOut(BaseModel):
    code: str
    label: str
    category: str
    severity: str
    weight: int
    evidence_snippet: str = ""
    explanation_en: str
    explanation_ta: str


class CampaignMatchOut(BaseModel):
    campaign_id: int
    name: str
    category: str
    similarity_score: float
    matching_keywords: list[str]
    report_count: int
    is_demo: bool
    note: str = "Similarity alone does not confirm fraud."


class AnalysisResultOut(BaseModel):
    scan_id: int
    scan_type: str
    risk_score: int
    risk_level: str
    risk_tier: str = "LOW"
    scoring_method: str
    scoring_disclaimer: str
    summary_en: str
    summary_ta: str
    summary_tanglish: str = ""
    recommendation_en: str
    recommendation_ta: str
    recommendation_tanglish: str = ""
    explanation_source: str
    indicators: list[IndicatorOut]
    campaign_matches: list[CampaignMatchOut] = []
    action_detection: dict[str, Any] = {}
    matched_phrases: list[dict[str, Any]] = []
    processing_mode: str = "online_backend"
    metadata: dict[str, Any] = {}
    guardian_alert_sent: bool = False
    guardian_alert_status: str = ""
    credential_warning: bool = False
    created_at: datetime


class ScanSummaryOut(BaseModel):
    id: int
    scan_type: str
    sanitized_preview: str
    risk_score: int
    risk_level: str
    explanation_source: str
    is_demo: bool
    is_saved: bool
    indicator_count: int
    created_at: datetime


class ScanDetailOut(BaseModel):
    id: int
    scan_type: str
    content_hash: str
    sanitized_preview: str
    content_length: int
    risk_score: int
    risk_level: str
    scoring_method: str
    summary_en: str
    summary_ta: str
    recommendation_en: str
    recommendation_ta: str
    explanation_source: str
    metadata: dict[str, Any]
    is_demo: bool
    is_saved: bool
    indicators: list[IndicatorOut]
    created_at: datetime


# ---------- Guardian ----------

class GuardianInviteRequest(BaseModel):
    guardian_email: EmailStr
    guardian_name: str = Field(..., min_length=2, max_length=120)
    relationship_label: str = Field("Family Member", min_length=2, max_length=60)
    notify_on_high: bool = True
    notify_on_critical: bool = True
    consent_share_preview: bool = True


class GuardianRespondInviteRequest(BaseModel):
    action: Literal["accept", "decline"]


class GuardianAlertTriggerRequest(BaseModel):
    scan_id: int
    note: Optional[str] = Field("", max_length=300)


class GuardianDecisionRequest(BaseModel):
    decision: Literal["stop", "proceed", "reviewed"]
    decision_note: Optional[str] = Field("", max_length=300)


class GuardianPreferencesUpdate(BaseModel):
    notify_on_high: Optional[bool] = None
    notify_on_critical: Optional[bool] = None
    consent_share_preview: Optional[bool] = None


# ---------- Reports & Threat Intel ----------

class ScamReportCreateRequest(BaseModel):
    category: str = Field(..., min_length=2, max_length=64)
    title: str = Field(..., min_length=4, max_length=180)
    description: str = Field(..., min_length=10, max_length=2000)
    indicator_type: Literal["message", "url", "vpa", "qr", "phone"]
    indicator_value: str = Field(..., min_length=3, max_length=1000)
    severity: Literal["low", "medium", "high", "critical"] = "medium"


class ReportVerifyRequest(BaseModel):
    decision: Literal["verified", "rejected"] = "verified"
    review_note: Optional[str] = Field("", max_length=300)
    campaign_id: Optional[int] = None
    anchor_on_blockchain: bool = True


class CampaignCreateRequest(BaseModel):
    name: str = Field(..., min_length=3, max_length=160)
    category: str = Field(..., min_length=2, max_length=64)
    description_en: str = Field(..., min_length=10, max_length=1000)
    description_ta: str = Field(..., min_length=5, max_length=1000)
    pattern_keywords: list[str] = Field(default_factory=list)
    sample_text: str = Field(..., min_length=10, max_length=1000)
    status: Literal["active", "monitoring", "archived"] = "active"


class UserStatusUpdateRequest(BaseModel):
    is_active: Optional[bool] = None
    role: Optional[Literal["user", "admin"]] = None
