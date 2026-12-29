"""Engine 1 (Action Detection), Engine 2 (Claim Consistency), and structured evidence builder.

Supports English, Tamil, and Tanglish instructions across messages, URLs, and QR/UPI payloads.
Clearly distinguishes:
- Detected facts
- Inferred possibilities
- Unknown information (never invents live transaction details)
"""

import re
from typing import List, Tuple
from backend.app.services.message_analyzer_types import IndicatorResult


ACTION_LABELS = {
    "sending_money": {
        "en": "Outgoing payment (sending money)",
        "ta": "பணம் அனுப்புதல் (வெளியே செல்லும் கட்டணம்)",
        "tanglish": "Panam anuppudhal (outgoing payment)",
    },
    "receiving_money_claim": {
        "en": "Claim of receiving money",
        "ta": "பணம் வருவதாகக் கூறும் செய்தி",
        "tanglish": "Panam varum endru sollum claim",
    },
    "upi_collect_request": {
        "en": "UPI collect request (pulls money on approval)",
        "ta": "UPI வசூல் கோரிக்கை (ஏற்றால் பணம் கழிக்கப்படும்)",
        "tanglish": "UPI collect request (approve panna panam pogum)",
    },
    "payment_authorisation": {
        "en": "Potential payment authorisation (PIN/OTP/mandate)",
        "ta": "சாத்தியமான கட்டண அங்கீகாரம் (PIN/OTP/mandate)",
        "tanglish": "Payment authorisation vaayppu (PIN/OTP/mandate)",
    },
    "refund_claim": {
        "en": "Refund / cashback claim",
        "ta": "பணத் திரும்பல் / கேஷ்பேக் கோரிக்கை",
        "tanglish": "Refund / cashback claim",
    },
    "unknown_action": {
        "en": "Unable to determine the actual payment action.",
        "ta": "உண்மையான கட்டணச் செயலைத் தீர்மானிக்க முடியவில்லை.",
        "tanglish": "Unmaiyana payment action enna endru urudhiyaaga solla mudiyavillai.",
    },
}


def detect_payment_action_and_consistency(
    scan_type: str,
    raw_text: str,
    indicators: List[IndicatorResult],
    metadata: dict,
) -> dict:
    """Run Engine 1 (Action Detection) & Engine 2 (Claim Consistency)."""
    text = (raw_text or "").lower()
    codes = {i.code for i in indicators}

    claims_receive_or_refund = bool(
        re.search(
            r"(?i)\b(?:refund|cashback|reward|prize|lottery|credit(?:ed)?|receive|claim|bonus|return\s+money|"
            r"panam\s+varum|refund\s+varum|panam\s+pera|thirumba\s+varum|paris[au])\b|"
            r"(?:பணம்\s*பெற|பணத்தைத்\s*திரும்ப|கேஷ்பேக்|பரிசு|ரீஃபண்ட்)",
            text,
        )
    )
    claims_purchase_pay = bool(
        re.search(
            r"(?i)\b(?:shop|cafe|bill|rent|tuition|order|purchase|buy|tea|snacks|tea\s*and|bus|ticket|fees?)\b",
            text,
        )
    )
    has_pin_or_otp = bool(codes & {"UPI_PIN_REQUEST", "OTP_REQUEST", "REMOTE_ACCESS_APP"})
    has_collect = (
        "QR_COLLECT_ACTION" in codes
        or metadata.get("upi_action") == "collect"
        or bool(re.search(r"(?i)\b(?:collect\s+request|payment\s+request|approve\s+(?:the\s+)?request|autopay|mandate)\b", text))
    )
    has_outgoing_pay = (
        metadata.get("upi_action") == "pay"
        or bool(re.search(r"(?i)\b(?:pay\s+(?:rs\.?|inr|₹)?\s*\d+|send\s+money|transfer\s+(?:rs\.?|inr|₹)?\s*\d+|anuppunga|pay\s+pannunga)\b", text))
    )

    # Engine 1: Action Detection
    if has_collect:
        action_code = "upi_collect_request"
    elif has_pin_or_otp:
        action_code = "payment_authorisation"
    elif scan_type == "qr" and metadata.get("payload_type") == "upi_uri" and metadata.get("upi_action") == "pay":
        action_code = "sending_money"
    elif claims_receive_or_refund and not has_outgoing_pay:
        action_code = "refund_claim" if ("refund" in text or "cashback" in text or "ரீஃபண்ட்" in text) else "receiving_money_claim"
    elif has_outgoing_pay:
        action_code = "sending_money"
    else:
        action_code = "unknown_action"

    # Engine 2: Claim Consistency
    if action_code == "unknown_action":
        consistency = "unclear"
        consistency_en = "Insufficient payment context to compare the sender's claim with an action."
        consistency_ta = "அனுப்புநரின் கூற்றை ஒரு கட்டணச் செயலுடன் ஒப்பிடப் போதுமான விவரங்கள் இல்லை."
        consistency_tanglish = "Sender claim-ai payment action-udan compare panna podhumana vivaram illai."
    elif claims_receive_or_refund and action_code in ("upi_collect_request", "payment_authorisation", "sending_money"):
        consistency = "mismatch"
        consistency_en = (
            "Mismatch: The text claims you will receive money or a refund, but the requested action "
            "can authorise outgoing money movement. Receiving money on UPI never requires your PIN or approving a collect request."
        )
        consistency_ta = (
            "முரண்பாடு: பணம் அல்லது ரீஃபண்ட் கிடைக்கும் எனக் கூறப்படுகிறது, ஆனால் கேட்கப்படும் செயல் "
            "உங்கள் கணக்கிலிருந்து பணம் செல்ல வழிவகுக்கக்கூடும். பணம் பெற UPI PIN ஒருபோதும் தேவையில்லை."
        )
        consistency_tanglish = (
            "Mismatch: Panam alladhu refund varum endru solraanga, aana ketkura action unga account-la irundhu panam poga vaaippu irukku. "
            "Panam pera UPI PIN or collect request approve panna thevai illai."
        )
    elif claims_purchase_pay and action_code == "sending_money" and not (codes & {"QR_DECEPTIVE_NOTE", "BRAND_LOOKALIKE_DOMAIN", "UPI_PIN_REQUEST"}):
        consistency = "consistent"
        consistency_en = "Consistent: The instruction aligns with an outgoing payment for a purchase, subject to verifying the payee name and amount."
        consistency_ta = "பொருத்தமானது: இது ஒரு பொருள் வாங்கும் கட்டணத்திற்குப் பொருந்துகிறது. ஆனாலும் பெறுநர் பெயரையும் தொகையையும் சரிபார்க்கவும்."
        consistency_tanglish = "Consistent: Idhu oru purchase payment maadhiri irukku. Payee peyar matrum thogai-ai verify pannunga."
    elif action_code in ("upi_collect_request", "payment_authorisation"):
        consistency = "mismatch"
        consistency_en = "Mismatch / High Caution: Requests to enter a PIN, share an OTP, or approve an unexpected collect request conflict with safe payment flows."
        consistency_ta = "முரண்பாடு / அதிக கவனம்: PIN, OTP பகிரவோ எதிர்பாராத வசூல் கோரிக்கையை ஏற்கவோ சொல்வது பாதுகாப்பான முறைக்கு முரணானது."
        consistency_tanglish = "Mismatch / Caution: PIN/OTP kekkuradho, edhirpaaraadha collect request approve panna solradho safe payment flow illai."
    else:
        consistency = "unclear"
        consistency_en = "Cannot confirm claim consistency without verifying the payee and context independently."
        consistency_ta = "பெறுநரையும் சூழலையும் தனியாகச் சரிபார்க்காமல் கூற்றின் பொருத்தத்தை உறுதிப்படுத்த முடியாது."
        consistency_tanglish = "Payee-ai thaniya verify pannaama claim consistency-ai urudhiyaaga solla mudiyadhu."

    # Facts vs Inferred vs Unknown
    facts: List[str] = []
    inferred: List[str] = []
    unknowns: List[str] = [
        "Live bank/UPI account status and merchant registration cannot be verified without an official NPCI/bank integration.",
        "Whether the sender actually owns the claimed identity or brand.",
    ]

    if scan_type == "url":
        if metadata.get("hostname"):
            facts.append(f"Parsed domain: {metadata['hostname']} ({metadata.get('scheme', 'unknown').upper()}).")
        facts.append("No network request was made to this URL (SSRF-safe static check).")
    elif scan_type == "qr" and metadata.get("payload_type") == "upi_uri":
        p = metadata.get("upi_params", {})
        if p.get("pa"):
            facts.append(f"QR encodes payee address (pa): {p['pa']}")
        if p.get("am"):
            facts.append(f"QR pre-fills amount: {p.get('cu', 'INR')} {p['am']}")
        if p.get("pn"):
            facts.append(f"QR specifies display name: {p['pn']} (self-declared, unverified)")
        unknowns.append("A decoded QR code does not guarantee the payee is a legitimate merchant.")
    else:
        if indicators:
            facts.append(f"{len([i for i in indicators if i.weight > 0])} rule-based warning pattern(s) matched the text.")
        else:
            facts.append("No built-in scam phrasing rule matched this text.")

    for ind in indicators:
        if ind.weight > 0:
            inferred.append(f"{ind.label}: {ind.explanation_en}")

    if not inferred:
        inferred.append("Low observable risk signals — still verify payee details independently before approving any payment.")

    return {
        "action_code": action_code,
        "action_label_en": ACTION_LABELS[action_code]["en"],
        "action_label_ta": ACTION_LABELS[action_code]["ta"],
        "action_label_tanglish": ACTION_LABELS[action_code]["tanglish"],
        "claim_consistency": consistency,
        "consistency_en": consistency_en,
        "consistency_ta": consistency_ta,
        "consistency_tanglish": consistency_tanglish,
        "detected_facts": facts,
        "inferred_possibilities": inferred[:5],
        "unknown_information": unknowns,
    }


def extract_matched_phrases(raw_text: str, indicators: List[IndicatorResult]) -> List[dict]:
    """Return deduplicated phrase highlights present in raw_text for inline UI highlighting."""
    if not raw_text:
        return []
    highlights = []
    seen = set()
    lower_raw = raw_text.lower()

    phrase_patterns = [
        (r"(?i)(?:enter|share|send|type|give|anuppunga|podunga|sollunga)\b.{0,30}\b(?:upi\s*pin|mpin|pin|otp|cvv|password)\b", "critical", "Credential / PIN Request"),
        (r"(?i)\b(?:upi\s*pin|mpin|otp|one[\s-]?time[\s-]?password)\b", "critical", "Sensitive Credential Mention"),
        (r"(?i)\b(?:anydesk|teamviewer|quicksupport|screen\s*share)\b", "critical", "Remote Access App"),
        (r"(?i)\b(?:blocked|suspended|deactivated|disconnected|block\s+aagum|freeze|arrest|legal\s*action)\b", "high", "Threat / Fear Pressure"),
        (r"(?i)\b(?:immediately|urgent|urgently|right\s+now|udane|within\s+\d+\s*(?:min|minute|minutes|hr|hour|hours)|tonight|expires?\s+today)\b", "medium", "Urgency Pressure"),
        (r"(?i)\b(?:refund|cashback|lottery|prize|claim|receive\s+money|panam\s+varum|refund\s+varum)\b", "high", "Refund / Prize Bait"),
        (r"(?i)\b(?:collect\s+request|approve\s+(?:the\s+)?request|registration\s+fee|processing\s+fee)\b", "high", "Suspicious Payment Instruction"),
        (r"(?i)\b(?:kyc\s+(?:update|expired|pending)|re-?kyc|eb\s+officer|customer\s*care)\b", "medium", "Impersonation / KYC Bait"),
        (r"https?://[^\s<>\"'()]+", "high", "Embedded Link"),
        (r"(?:பணம்\s*பெற|UPI\s*PIN|உடனடியாக|துண்டிக்கப்படும்|முடக்கப்படும்|ரீஃபண்ட்)", "high", "Tamil Warning Phrase"),
    ]

    for pat, severity, label in phrase_patterns:
        for m in re.finditer(pat, raw_text):
            phrase = m.group(0).strip()
            key = phrase.lower()
            if len(phrase) >= 3 and key not in seen and key in lower_raw:
                seen.add(key)
                highlights.append({
                    "phrase": phrase,
                    "start": m.start(),
                    "end": m.end(),
                    "severity": severity,
                    "label": label,
                })
    highlights.sort(key=lambda x: x["start"])
    return highlights[:12]
