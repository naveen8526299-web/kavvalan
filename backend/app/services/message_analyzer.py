"""Modular heuristic + ML-assisted message scam indicator analyzer.

Important:
- Never claims a transaction is blocked.
- Never treats an unfamiliar UPI ID format as fraudulent on its own.
- Does not store or forward raw PINs/OTPs/passwords.
"""

import re
from dataclasses import dataclass
from typing import List, Tuple
from urllib.parse import urlparse

from backend.app.services.message_analyzer_types import IndicatorResult
from backend.app.services.url_analyzer import analyze_url_static
from backend.app.security.sanitizer import redact_sensitive_data


_RULE_DEFINITIONS: List[dict] = [
    {
        "code": "UPI_PIN_REQUEST",
        "label": "UPI PIN Request",
        "category": "credential_theft",
        "severity": "critical",
        "weight": 42,
        "patterns": [
            r"(?i)\b(?:enter|share|send|type|give|provide|confirm|verify|input)\b.{0,35}\b(?:upi\s*pin|mpin|atm\s*pin|secret\s*pin|pin\s*number|pin)\b",
            r"(?i)\b(?:upi\s*pin|mpin)\b.{0,30}\b(?:to\s+receive|for\s+refund|to\s+get|to\s+claim|to\s+verify|immediately|required|anuppunga|podunga|sollunga|kudunga|type\s+pannunga)\b",
            r"(?i)\b(?:pin|mpin)\b.{0,15}(?:கேட்க|அனுப்ப|உள்ளிட|போடுங்க|சொல்லுங்க)",
            r"(?i)(?:upi\s*pin|pin|mpin).{0,25}(?:anuppunga|podunga|sollunga|kudunga|enter\s*pannunga)",
        ],
        "explanation_en": "The message asks for your UPI PIN or MPIN. Banks and payment apps never ask for your PIN to receive money or process a refund.",
        "explanation_ta": "இந்தச் செய்தி உங்கள் UPI PIN அல்லது MPIN ஐக் கேட்கிறது. பணம் பெறவோ பணத்தைத் திரும்பப் பெறவோ வங்கிகள் ஒருபோதும் PIN ஐக் கேட்காது.",
    },
    {
        "code": "OTP_REQUEST",
        "label": "OTP / Verification Code Request",
        "category": "credential_theft",
        "severity": "critical",
        "weight": 38,
        "patterns": [
            r"(?i)\b(?:share|send|tell|read|forward|enter|provide|give)\b.{0,35}\b(?:otp|one[\s-]?time[\s-]?password|verification\s*code|6[\s-]?digit\s*code|4[\s-]?digit\s*code)\b",
            r"(?i)\b(?:otp|cvv|password)\b.{0,25}\b(?:immediately|urgent|now|to\s+cancel|to\s+stop|to\s+verify|required|sollunga|anuppunga|share\s*pannunga)\b",
            r"(?i)(?:otp|ஓடிபி).{0,25}(?:சொல்லுங்க|அனுப்புங்க|பகிர|sollunga|anuppunga)",
        ],
        "explanation_en": "Asking for an OTP, CVV, or password is a classic account takeover sign. Never share verification codes with callers or messages.",
        "explanation_ta": "OTP, CVV அல்லது கடவுச்சொல்லைக் கேட்பது கணக்கைக் கைப்பற்றும் மோசடியின் அறிகுறியாகும். சரிபார்ப்புக் குறியீடுகளை யாருடனும் பகிராதீர்கள்.",
    },
    {
        "code": "REMOTE_ACCESS_APP",
        "label": "Remote Access App Instruction",
        "category": "device_takeover",
        "severity": "critical",
        "weight": 40,
        "patterns": [
            r"(?i)\b(?:anydesk|teamviewer|quicksupport|rustdesk|splashtop|screen\s*share|download\s+support\s+app)\b",
        ],
        "explanation_en": "Mentions a remote-access or screen-sharing app. Scammers use these tools to view your OTPs and control your phone during payments.",
        "explanation_ta": "இது ரிமோட்-அணுகல் அல்லது திரைப் பகிர்வு செயலியைக் குறிப்பிடுகிறது. மோசடியாளர்கள் உங்கள் OTP மற்றும் கட்டணத் திரையைக் காண இதைப் பயன்படுத்துவார்கள்.",
    },
    {
        "code": "ACCOUNT_BLOCK_THREAT",
        "label": "Account Block / Suspension Threat",
        "category": "threat_coercion",
        "severity": "high",
        "weight": 22,
        "patterns": [
            r"(?i)\b(?:account|bank\s*account|upi|sim|card|wallet|electricity|power|connection)\b.{0,35}\b(?:blocked|suspended|deactivated|frozen|closed|disconnected|terminated|cut\s*off|block\s+aagum|cut\s+aagum|suspend\s+aagum)\b",
            r"(?i)\b(?:legal\s*action|police\s*case|arrest\s*warrant|digital\s*arrest|penalty|fine\s+will\s+be)\b",
            r"(?:முடக்கப்படும்|துண்டிக்கப்படும்|தடை\s*செய்யப்படும்|வங்கி\s*கணக்கு)",
        ],
        "explanation_en": "Uses fear of losing access to your bank account, SIM, electricity, or facing legal action to pressure you into acting quickly.",
        "explanation_ta": "வங்கிக் கணக்கு, சிம் அல்லது மின்சாரம் துண்டிக்கப்படும் என்றோ, சட்ட நடவடிக்கை எடுக்கப்படும் என்றோ பயமுறுத்தி அவசரமாகச் செயல்படத் தூண்டுகிறது.",
    },
    {
        "code": "URGENCY_PRESSURE",
        "label": "High Urgency Language",
        "category": "social_engineering",
        "severity": "medium",
        "weight": 14,
        "patterns": [
            r"(?i)\b(?:immediately|urgent|urgently|right\s+now|within\s+\d+\s*(?:min|minute|minutes|hr|hour|hours)|today\s+only|last\s+chance|final\s+warning|act\s+now|before\s+midnight|tonight|expires?\s+today|expiring\s+soon|udane|ippo(?:dhe)?|inraikku)\b",
            r"(?:உடனடியாக|உடனே|அவசரம்|இன்று\s*இரவு)",
        ],
        "explanation_en": "Creates artificial time pressure so you pay or click before checking with your bank or family.",
        "explanation_ta": "வங்கி அல்லது குடும்பத்தினருடன் சரிபார்க்கும் முன்பே பணம் செலுத்த அல்லது இணைப்பைக் கிளிக் செய்ய அவசர அழுத்தத்தை உருவாக்குகிறது.",
    },
    {
        "code": "REFUND_CASHBACK_DECEPTION",
        "label": "Refund / Cashback Payment Trick",
        "category": "payment_deception",
        "severity": "high",
        "weight": 24,
        "patterns": [
            r"(?i)\b(?:receive|claim|accept|collect|get)\b.{0,30}\b(?:refund|cashback|reward|prize|lottery|bonus|jackpot|gift)\b",
            r"(?i)\b(?:scan\s+(?:the\s+)?qr|approve\s+(?:the\s+)?request|enter\s+amount|enter\s+pin)\b.{0,35}\b(?:to\s+receive|to\s+get|refund|cashback|prize)\b",
            r"(?i)\b(?:refund|cashback|paris[au])\b.{0,25}\b(?:varum|kidaikkum|pera|claim\s*pannunga|receive\s*pannunga)\b",
            r"(?:பணம்\s*பெற|ரீஃபண்ட்|பரிசு|கேஷ்பேக்)",
        ],
        "explanation_en": "Claims you must approve a request, scan a QR code, or enter a PIN to receive a refund, cashback, or prize. Receiving money on UPI never requires your PIN.",
        "explanation_ta": "பணத்தைத் திரும்பப் பெறவோ பரிசு பெறவோ QR குறியீட்டை ஸ்கேன் செய்யவோ PIN உள்ளிடவோ சொல்கிறது. UPI-இல் பணம் பெற PIN ஒருபோதும் தேவையில்லை.",
    },
    {
        "code": "FAKE_BANK_IMPERSONATION",
        "label": "Bank / Official Impersonation Signal",
        "category": "impersonation",
        "severity": "medium",
        "weight": 15,
        "patterns": [
            r"(?i)\b(?:dear\s+(?:valued\s+)?customer|sbi|hdfc|icici|axis\s*bank|pnb|canara|kotak|rbi|npci|uidai|aadhaar|pan\s+card|income\s+tax|tangedco|bescom|eb\s+officer)\b.{0,45}\b(?:kyc|update|verify|blocked|suspended|officer|manager|alert|refund|disconnected|pending)\b",
            r"(?i)\b(?:kyc\s+(?:update|expired|pending|verification|suspended)|re-?kyc)\b",
        ],
        "explanation_en": "Appears to impersonate a bank, utility board, or government agency demanding KYC updates or urgent action.",
        "explanation_ta": "KYC புதுப்பிப்பு அல்லது அவசர நடவடிக்கையைக் கோரி வங்கி, மின்சார வாரியம் அல்லது அரசு அதிகாரி போல நடிக்கும் அறிகுறி உள்ளது.",
    },
    {
        "code": "FAKE_CUSTOMER_CARE",
        "label": "Unverified Customer Care Number",
        "category": "impersonation",
        "severity": "medium",
        "weight": 16,
        "patterns": [
            r"(?i)\b(?:call|contact|whatsapp)\b.{0,25}\b(?:officer|helpline|customer\s*care|support|manager|executive)\b.{0,25}(?:\+?91[\s-]?)?[6-9]\d{9}",
            r"(?i)\b(?:customer\s*care|helpline)\b.{0,25}\b(?:no\.?|number|call)\b",
        ],
        "explanation_en": "Directs you to call or message an unverified personal mobile number posing as customer care. Always use numbers from the official bank app or card back.",
        "explanation_ta": "வாடிக்கையாளர் சேவை என்ற பெயரில் உறுதிப்படுத்தப்படாத மொபைல் எண்ணை அழைக்கச் சொல்கிறது. அதிகாரப்பூர்வ வங்கி செயலியின் எண்ணையே பயன்படுத்தவும்.",
    },
    {
        "code": "SUSPICIOUS_PAYMENT_INSTRUCTION",
        "label": "Suspicious Payment / Collect Instruction",
        "category": "payment_deception",
        "severity": "high",
        "weight": 22,
        "patterns": [
            r"(?i)\b(?:approve|accept|pay)\s+(?:the\s+)?(?:collect\s+request|payment\s+request|upi\s+request|mandate|autopay)\b",
            r"(?i)\b(?:send|transfer|pay)\s+(?:rs\.?|inr|₹)?\s*\d+\s*(?:to\s+verify|as\s+registration|as\s+processing\s+fee|security\s+deposit|for\s+delivery|immediately)\b",
            r"(?i)\b(?:double\s+your\s+money|guaranteed\s+return|part[\s-]?time\s+job|work\s+from\s+home\s+earn|telegram\s+task)\b",
        ],
        "explanation_en": "Instructs you to approve a collect request, pay an upfront fee, or send money to 'verify' an account or earn quick returns.",
        "explanation_ta": "பணம் வசூலிக்கும் கோரிக்கையை (collect request) ஏற்கவோ, முன்பணம் செலுத்தவோ, கணக்கை 'சரிபார்க்க' பணம் அனுப்பவோ அறிவுறுத்துகிறது.",
    },
]

_URL_EXTRACT_RE = re.compile(r"https?://[^\s<>\"'()]+|www\.[^\s<>\"'()]+", re.IGNORECASE)
_VPA_EXTRACT_RE = re.compile(r"\b([a-zA-Z0-9._-]{2,64}@[a-zA-Z][a-zA-Z0-9.-]{1,30})\b")
_COMMON_EMAIL_DOMAINS = (
    ".com", ".org", ".net", ".edu", ".in", ".gov", ".ac.in", ".edu.in", ".co.in", ".io",
)


def _extract_snippet(text: str, match: re.Match) -> str:
    start = max(0, match.start() - 12)
    end = min(len(text), match.end() + 12)
    snippet = redact_sensitive_data(text[start:end].replace("\n", " ").strip(), mask_pii=True)
    return snippet[:160]


def _extract_urls(text: str) -> List[str]:
    urls = _URL_EXTRACT_RE.findall(text)
    cleaned = []
    for u in urls:
        u = u.rstrip(".,;:!?)")
        if u.lower().startswith("www."):
            u = "http://" + u
        if u not in cleaned:
            cleaned.append(u)
    return cleaned[:5]


def _extract_vpas(text: str) -> List[str]:
    candidates = _VPA_EXTRACT_RE.findall(text)
    vpas = []
    for c in candidates:
        domain = c.split("@", 1)[1].lower()
        if any(domain.endswith(ext) for ext in _COMMON_EMAIL_DOMAINS):
            continue
        if c not in vpas:
            vpas.append(c)
    return vpas[:5]


def analyze_message(message: str, sender: str = "") -> Tuple[List[IndicatorResult], dict]:
    """Analyze a text message (SMS, WhatsApp, email, or payment note) for scam indicators.

    Returns (indicators, metadata).
    """
    text = (message or "").strip()
    combined = f"{sender}\n{text}".strip() if sender else text
    indicators: List[IndicatorResult] = []
    seen_codes: set[str] = set()

    for rule in _RULE_DEFINITIONS:
        for pat in rule["patterns"]:
            match = re.search(pat, combined)
            if match:
                if rule["code"] not in seen_codes:
                    seen_codes.add(rule["code"])
                    indicators.append(
                        IndicatorResult(
                            code=rule["code"],
                            label=rule["label"],
                            category=rule["category"],
                            severity=rule["severity"],
                            weight=rule["weight"],
                            evidence_snippet=_extract_snippet(combined, match),
                            explanation_en=rule["explanation_en"],
                            explanation_ta=rule["explanation_ta"],
                        )
                    )
                break

    # Inspect embedded URLs statically (zero outbound requests / SSRF-safe)
    urls = _extract_urls(text)
    url_summaries = []
    for u in urls:
        url_indicators, url_meta = analyze_url_static(u)
        url_summaries.append({
            "hostname": url_meta.get("hostname", ""),
            "scheme": url_meta.get("scheme", ""),
            "indicator_count": len(url_indicators),
        })
        if url_indicators:
            max_url_weight = min(30, sum(i.weight for i in url_indicators if i.severity in ("medium", "high", "critical")))
            if max_url_weight >= 12 and "EMBEDDED_SUSPICIOUS_URL" not in seen_codes:
                seen_codes.add("EMBEDDED_SUSPICIOUS_URL")
                reasons = ", ".join(i.label for i in url_indicators[:3])
                indicators.append(
                    IndicatorResult(
                        code="EMBEDDED_SUSPICIOUS_URL",
                        label="Suspicious Embedded Link",
                        category="phishing_link",
                        severity="high" if max_url_weight >= 20 else "medium",
                        weight=max_url_weight,
                        evidence_snippet=url_meta.get("hostname", urlparse(u).hostname or "")[:120],
                        explanation_en=f"The message includes a link showing warning signs: {reasons}. Do not open it directly.",
                        explanation_ta=f"இந்தச் செய்தியில் எச்சரிக்கை அறிகுறிகள் உள்ள இணைப்பு உள்ளது ({reasons}). அதை நேரடியாகத் திறக்க வேண்டாம்.",
                    )
                )

    # Note any UPI VPAs neutrally — never mark as fraudulent solely for unfamiliar format
    vpas = _extract_vpas(text)
    if vpas and any(i.severity in ("high", "critical") for i in indicators):
        indicators.append(
            IndicatorResult(
                code="VPA_IN_SUSPICIOUS_CONTEXT",
                label="Payment ID in Risky Context",
                category="payment_context",
                severity="info",
                weight=0,
                evidence_snippet=f"{len(vpas)} UPI ID(s) detected (masked for privacy)",
                explanation_en="A UPI ID appears alongside other warning signs. Remember: an unfamiliar UPI ID format alone does not mean it is fraudulent; always verify the recipient independently.",
                explanation_ta="மற்ற எச்சரிக்கை அறிகுறிகளுடன் ஒரு UPI ID காணப்படுகிறது. அறிமுகமில்லாத UPI ID வடிவம் மட்டுமே மோசடிக்கு ஆதாரம் அல்ல; பெறுநரைத் தனியாகச் சரிபார்க்கவும்.",
            )
        )

    metadata = {
        "extracted_url_count": len(urls),
        "extracted_url_summaries": url_summaries,
        "extracted_vpa_count": len(vpas),
        "has_sender_field": bool(sender),
    }
    return indicators, metadata
