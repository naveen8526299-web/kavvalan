"""Bilingual (English + Tamil) explanation generator.

Separation of concerns:
- Detection and scoring are purely deterministic in message/url/qr analyzers & risk_scorer.
- This module only turns the structured indicators into plain-language guidance.
- Optional Gemini API enhancement NEVER receives raw PINs, OTPs, CVVs, or passwords.
"""

from typing import List, Tuple
import httpx

from backend.app.config import get_settings
from backend.app.security.sanitizer import redact_sensitive_data
from backend.app.services.message_analyzer_types import IndicatorResult


def _rule_based_explanations(
    scan_type: str,
    risk_score: int,
    risk_level: str,
    indicators: List[IndicatorResult],
) -> Tuple[str, str, str, str]:
    active = [i for i in indicators if i.severity != "info" and i.weight > 0]
    labels = [i.label for i in active[:3]]
    label_text = ", ".join(labels)

    target_en = {"message": "message", "url": "website link", "qr": "QR code"}.get(scan_type, "item")
    target_ta = {"message": "செய்தி", "url": "இணைய இணைப்பு", "qr": "QR குறியீடு"}.get(scan_type, "உள்ளீடு")

    if risk_level == "CRITICAL":
        summary_en = (
            f"Critical warning ({risk_score}/100): This {target_en} shows strong scam patterns "
            f"including {label_text}. Do NOT pay, click links, or share any PIN/OTP."
        )
        summary_ta = (
            f"தீவிர எச்சரிக்கை ({risk_score}/100): இந்த {target_ta} வலுவான மோசடி அறிகுறிகளைக் கொண்டுள்ளது "
            f"({label_text}). பணம் செலுத்த வேண்டாம், இணைப்புகளைத் திறக்க வேண்டாம், PIN/OTP ஐப் பகிர வேண்டாம்."
        )
        rec_en = (
            "1. Stop immediately and do not enter your UPI PIN or OTP. "
            "2. Do not tap links or install remote-access apps. "
            "3. Alert your Family Guardian or call your bank using its official number. "
            "4. If money was already lost, report immediately at cybercrime.gov.in or dial 1930."
        )
        rec_ta = (
            "1. உடனடியாக நிறுத்தி, UPI PIN அல்லது OTP ஐ உள்ளிடாதீர்கள். "
            "2. இணைப்புகளைத் திறக்கவோ ரிமோட் செயலிகளை நிறுவவோ வேண்டாம். "
            "3. உங்கள் குடும்பக் காவலருக்கு (Family Guardian) தகவல் தெரிவித்து, வங்கியின் அதிகாரப்பூர்வ எண்ணில் சரிபார்க்கவும். "
            "4. பணம் இழந்திருந்தால் உடனே 1930 என்ற எண்ணிலோ cybercrime.gov.in தளத்திலோ புகாரளிக்கவும்."
        )
    elif risk_level == "HIGH":
        summary_en = (
            f"High risk ({risk_score}/100): This {target_en} contains multiple suspicious indicators "
            f"({label_text}). Pause before taking any payment or account action."
        )
        summary_ta = (
            f"அதிக ஆபத்து ({risk_score}/100): இந்த {target_ta} பல சந்தேகத்திற்கிடமான அறிகுறிகளைக் கொண்டுள்ளது "
            f"({label_text}). எந்தக் கட்டணமும் செலுத்தும் முன்பு சற்று நிறுத்திச் சரிபார்க்கவும்."
        )
        rec_en = (
            "1. Pause and verify the sender through an official app or known phone number. "
            "2. Remember: receiving money never requires entering your UPI PIN. "
            "3. Ask a trusted family member or Family Guardian to review this warning before proceeding."
        )
        rec_ta = (
            "1. அதிகாரப்பூர்வ செயலி அல்லது தெரிந்த தொலைபேசி எண் மூலம் அனுப்புநரை உறுதிப்படுத்தவும். "
            "2. பணம் பெற ஒருபோதும் UPI PIN தேவையில்லை என்பதை நினைவில் கொள்ளவும். "
            "3. தொடர்வதற்கு முன் நம்பகமான குடும்ப உறுப்பினர் அல்லது குடும்பக் காவலரிடம் ஆலோசிக்கவும்."
        )
    elif risk_level == "MEDIUM":
        summary_en = (
            f"Caution ({risk_score}/100): This {target_en} shows some warning signs "
            f"({label_text or 'unusual details'}). Verify independently before acting."
        )
        summary_ta = (
            f"கவனம் ({risk_score}/100): இந்த {target_ta} சில எச்சரிக்கை அறிகுறிகளைக் கொண்டுள்ளது "
            f"({label_text or 'வழக்கத்திற்கு மாறான விவரங்கள்'}). செயல்படும் முன் தனியாகச் சரிபார்க்கவும்."
        )
        rec_en = (
            "1. Do not rush. Double-check the domain, payee name, and amount directly inside your official app. "
            "2. If unsure, consult a family member before sending any payment or clicking links."
        )
        rec_ta = (
            "1. அவசரப்பட வேண்டாம். இணைய முகவரி, பெறுநரின் பெயர் மற்றும் தொகையை உங்கள் அதிகாரப்பூர்வ செயலியில் சரிபார்க்கவும். "
            "2. சந்தேகம் இருந்தால், பணம் அனுப்பும் முன் குடும்பத்தினரிடம் கேட்கவும்."
        )
    else:
        summary_en = (
            f"Low risk ({risk_score}/100): No strong scam indicators were detected in this {target_en}. "
            "Still, always verify payee name and amount before completing any payment."
        )
        summary_ta = (
            f"குறைந்த ஆபத்து ({risk_score}/100): இந்த {target_ta}-இல் வலுவான மோசடி அறிகுறிகள் எதுவும் கண்டறியப்படவில்லை. "
            "ஆனாலும், பணம் செலுத்தும் முன் பெறுநர் பெயர் மற்றும் தொகையைச் சரிபார்க்கவும்."
        )
        rec_en = (
            "1. Even for low-risk results, verify the recipient name and exact amount on your UPI app. "
            "2. Never share your UPI PIN, OTP, or bank password with anyone."
        )
        rec_ta = (
            "1. குறைந்த ஆபத்து என்றாலும், UPI செயலியில் பெறுநர் பெயரையும் சரியான தொகையையும் சரிபார்க்கவும். "
            "2. UPI PIN, OTP அல்லது வங்கிக் கடவுச்சொல்லை யாருடனும் பகிர வேண்டாம்."
        )

    return summary_en, summary_ta, rec_en, rec_ta


def generate_explanations(
    scan_type: str,
    risk_score: int,
    risk_level: str,
    indicators: List[IndicatorResult],
    use_ai: bool = False,
) -> Tuple[str, str, str, str, str]:
    """Generate English & Tamil explanations and recommendations.

    Returns (summary_en, summary_ta, recommendation_en, recommendation_ta, source).
    Uses deterministic rule-based text by default or as an automatic fallback.
    """
    s_en, s_ta, r_en, r_ta = _rule_based_explanations(scan_type, risk_score, risk_level, indicators)

    settings = get_settings()
    if not use_ai or not settings.GEMINI_API_KEY:
        return s_en, s_ta, r_en, r_ta, "rule_based"

    # Build strictly credential-free indicator summary for optional Gemini phrasing
    safe_labels = [redact_sensitive_data(f"{i.label} ({i.severity})", mask_pii=True) for i in indicators if i.weight > 0]
    prompt = (
        "You are KAAVAL, a calm, plain-language UPI payment safety assistant for elderly and everyday users.\n"
        f"Scan type: {scan_type}. Heuristic risk score: {risk_score}/100 ({risk_level}).\n"
        f"Detected indicator labels: {', '.join(safe_labels) if safe_labels else 'None'}.\n"
        "Never claim a bank transaction was blocked. Never treat the score as a probability.\n"
        "Return strict JSON with keys: summary_en, summary_ta, recommendation_en, recommendation_ta."
    )
    try:
        endpoint = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{settings.GEMINI_MODEL}:generateContent"
        )
        with httpx.Client(timeout=6.0) as client:
            resp = client.post(
                endpoint,
                params={"key": settings.GEMINI_API_KEY},
                json={"contents": [{"parts": [{"text": prompt}]}]},
            )
            resp.raise_for_status()
            data = resp.json()
            text = (
                data.get("candidates", [{}])[0]
                .get("content", {})
                .get("parts", [{}])[0]
                .get("text", "")
            )
            import json
            cleaned = text.strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip()
            parsed = json.loads(cleaned)
            return (
                str(parsed.get("summary_en") or s_en),
                str(parsed.get("summary_ta") or s_ta),
                str(parsed.get("recommendation_en") or r_en),
                str(parsed.get("recommendation_ta") or r_ta),
                "gemini",
            )
    except Exception:
        return s_en, s_ta, r_en, r_ta, "rule_based"
