"""QR code image decoding and UPI payment URI inspection.

Security guarantees:
- Validates image size and decodes purely in memory (no arbitrary file execution).
- Never initiates any UPI payment.
- Never treats a decoded QR code as proof of a legitimate merchant.
- Never claims a VPA is fraudulent merely because of an unfamiliar format.
"""

import io
import re
from typing import List, Tuple
from urllib.parse import parse_qs, urlparse

import cv2
import numpy as np
from PIL import Image, UnidentifiedImageError

from backend.app.services.message_analyzer import analyze_message
from backend.app.services.message_analyzer_types import IndicatorResult
from backend.app.services.url_analyzer import analyze_url_static

ALLOWED_IMAGE_TYPES = {"image/png", "image/jpeg", "image/jpg", "image/webp"}
MAX_DIMENSION = 4096


def decode_qr_image_bytes(image_bytes: bytes, content_type: str = "") -> str:
    """Safely decode a QR code from uploaded image bytes using OpenCV."""
    if not image_bytes:
        raise ValueError("Uploaded image is empty.")

    if content_type and content_type.lower() not in ALLOWED_IMAGE_TYPES:
        raise ValueError("Unsupported image format. Please upload PNG, JPG, or WEBP.")

    try:
        pil_img = Image.open(io.BytesIO(image_bytes))
        pil_img.verify()
        # Re-open after verify()
        pil_img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    except (UnidentifiedImageError, OSError, SyntaxError) as exc:
        raise ValueError("Invalid or corrupted image file.") from exc

    width, height = pil_img.size
    if width > MAX_DIMENSION or height > MAX_DIMENSION or width < 16 or height < 16:
        raise ValueError(f"Image dimensions ({width}x{height}) are out of allowed bounds.")

    np_img = np.array(pil_img)
    bgr_img = cv2.cvtColor(np_img, cv2.COLOR_RGB2BGR)

    detector = cv2.QRCodeDetector()
    data, _, _ = detector.detectAndDecode(bgr_img)
    if not data:
        # Retry with grayscale thresholding for low-contrast screenshots
        gray = cv2.cvtColor(bgr_img, cv2.COLOR_BGR2GRAY)
        data, _, _ = detector.detectAndDecode(gray)
    if not data:
        _, thresh = cv2.threshold(cv2.cvtColor(bgr_img, cv2.COLOR_BGR2GRAY), 127, 255, cv2.THRESH_BINARY)
        data, _, _ = detector.detectAndDecode(thresh)

    if not data or not data.strip():
        raise ValueError("No readable QR code was found in the uploaded image.")
    return data.strip()


def analyze_qr_payload(payload: str) -> Tuple[List[IndicatorResult], dict]:
    """Inspect a decoded QR payload (UPI payment URI, URL, or arbitrary text)."""
    raw = (payload or "").strip()
    indicators: List[IndicatorResult] = []
    lower = raw.lower()

    if lower.startswith("upi://"):
        parsed = urlparse(raw)
        action = (parsed.netloc or "").lower()  # "pay" | "collect" | etc.
        qs = parse_qs(parsed.query, keep_blank_values=False)

        def _first(key: str) -> str:
            vals = qs.get(key, [])
            return vals[0].strip() if vals else ""

        pa = _first("pa")
        pn = _first("pn")
        am = _first("am")
        cu = _first("cu") or "INR"
        tn = _first("tn")
        tr = _first("tr")
        mc = _first("mc")
        mode = _first("mode")
        orgid = _first("orgid")
        ref_url = _first("url")

        # Validate amount if present
        amount_value = None
        if am:
            try:
                amount_value = float(am)
            except ValueError:
                indicators.append(
                    IndicatorResult(
                        code="QR_INVALID_AMOUNT",
                        label="Invalid Payment Amount Field",
                        category="qr_integrity",
                        severity="medium",
                        weight=18,
                        evidence_snippet=am[:40],
                        explanation_en="The amount encoded inside the QR code is not a valid number.",
                        explanation_ta="QR குறியீட்டில் உள்ள தொகை சரியான எண்ணாக இல்லை.",
                    )
                )

        if action == "collect":
            indicators.append(
                IndicatorResult(
                    code="QR_COLLECT_ACTION",
                    label="UPI Collect Request URI",
                    category="payment_deception",
                    severity="high",
                    weight=32,
                    evidence_snippet="upi://collect",
                    explanation_en="This QR encodes a collect request rather than a standard merchant payment. Approving a collect request deducts money from your account.",
                    explanation_ta="இந்த QR பணம் வசூலிக்கும் கோரிக்கையை (collect request) கொண்டுள்ளது. இதனை ஏற்றால் உங்கள் கணக்கிலிருந்து பணம் கழிக்கப்படும்.",
                )
            )

        if not pa or "@" not in pa:
            indicators.append(
                IndicatorResult(
                    code="QR_MISSING_VPA",
                    label="Missing or Incomplete Payee VPA",
                    category="qr_integrity",
                    severity="high",
                    weight=26,
                    evidence_snippet=pa[:60] or "(empty)",
                    explanation_en="This UPI QR does not contain a valid payee address (pa parameter).",
                    explanation_ta="இந்த UPI QR-இல் சரியான பெறுநர் முகவரி (pa) இல்லை.",
                )
            )

        if not pn:
            indicators.append(
                IndicatorResult(
                    code="QR_MISSING_PAYEE_NAME",
                    label="Missing Payee Name",
                    category="qr_transparency",
                    severity="low",
                    weight=10,
                    evidence_snippet="pn parameter absent",
                    explanation_en="The QR code does not display a payee name. Confirm who receives the payment before entering your PIN.",
                    explanation_ta="QR குறியீட்டில் பெறுநரின் பெயர் இல்லை. PIN உள்ளிடும் முன்பு பணம் யாருக்குச் செல்கிறது என்பதை உறுதிப்படுத்தவும்.",
                )
            )

        if amount_value is not None:
            if amount_value <= 0:
                indicators.append(
                    IndicatorResult(
                        code="QR_ZERO_OR_NEGATIVE_AMOUNT",
                        label="Zero or Negative Pre-filled Amount",
                        category="qr_integrity",
                        severity="medium",
                        weight=16,
                        evidence_snippet=f"{cu} {am}",
                        explanation_en="Contains an unusual zero or negative amount value.",
                        explanation_ta="QR குறியீட்டில் பூஜ்ஜியம் அல்லது எதிர்மறை தொகை குறிப்பிடப்பட்டுள்ளது.",
                    )
                )
            elif amount_value >= 10000:
                indicators.append(
                    IndicatorResult(
                        code="QR_HIGH_AMOUNT",
                        label=f"High Pre-filled Amount ({cu} {amount_value:,.2f})",
                        category="payment_amount",
                        severity="medium",
                        weight=16,
                        evidence_snippet=f"{cu} {amount_value:,.2f}",
                        explanation_en="A high amount is pre-filled inside the QR code. Verify the exact amount on your UPI app screen before paying.",
                        explanation_ta="QR குறியீட்டில் அதிகத் தொகை முன்கூட்டியே நிரப்பப்பட்டுள்ளது. பணம் செலுத்தும் முன்பு UPI செயலியில் தொகையைச் சரிபார்க்கவும்.",
                    )
                )

        if cu.upper() != "INR":
            indicators.append(
                IndicatorResult(
                    code="QR_UNUSUAL_CURRENCY",
                    label=f"Unusual Currency Code ({cu})",
                    category="qr_integrity",
                    severity="medium",
                    weight=15,
                    evidence_snippet=cu[:12],
                    explanation_en="Standard domestic UPI payments use INR currency.",
                    explanation_ta="இந்தியாவில் சாதாரண UPI கட்டணங்கள் INR நாணயத்தையே பயன்படுத்தும்.",
                )
            )

        # Inspect transaction note (tn) for scam language like "refund" / "cashback" / "verify"
        if tn:
            note_indicators, _ = analyze_message(tn)
            for ni in note_indicators:
                indicators.append(ni)
            if re.search(r"(?i)\b(?:refund|cashback|prize|lottery|claim|kyc|unlock|verify)\b", tn):
                if not any(i.code == "QR_DECEPTIVE_NOTE" for i in indicators):
                    indicators.append(
                        IndicatorResult(
                            code="QR_DECEPTIVE_NOTE",
                            label="Suspicious Payment Note Inside QR",
                            category="payment_deception",
                            severity="high",
                            weight=28,
                            evidence_snippet=tn[:120],
                            explanation_en="Remember: scanning a QR code ALWAYS sends money out — it never credits a refund, prize, or cashback to your account.",
                            explanation_ta="நினைவில் கொள்ளுங்கள்: QR குறியீட்டை ஸ்கேன் செய்வது எப்போதும் பணத்தை அனுப்பவே செய்யும் — ஒருபோதும் பணத்தைத் திரும்பப் பெற உதவாது.",
                        )
                    )

        # Check optional embedded URL parameter
        if ref_url:
            url_inds, _ = analyze_url_static(ref_url)
            if url_inds:
                indicators.extend(url_inds[:3])

        # Always add gentle reminder as info indicator
        indicators.append(
            IndicatorResult(
                code="QR_VERIFY_MERCHANT_REMINDER",
                label="Verify Payee Independently",
                category="safety_notice",
                severity="info",
                weight=0,
                evidence_snippet="Decoded QR does not prove merchant legitimacy",
                explanation_en="Decoding a UPI QR code does not guarantee the payee is legitimate. Also, an unfamiliar UPI ID format alone does not mean it is fraudulent.",
                explanation_ta="QR குறியீட்டைப் படிப்பது மட்டுமே வணிகர் உண்மையானவர் என்பதை உறுதிப்படுத்தாது. அறிமுகமில்லாத UPI ID வடிவம் மட்டுமே மோசடிக்கு ஆதாரம் அல்ல.",
            )
        )

        metadata = {
            "payload_type": "upi_uri",
            "upi_action": action,
            "upi_params": {
                "pa": pa,
                "pn": pn,
                "am": am,
                "cu": cu,
                "tn": tn,
                "tr": tr,
                "mc": mc,
                "mode": mode,
                "orgid": orgid,
                "url": ref_url,
            },
            "payment_initiated": False,
        }
        return indicators, metadata

    # Non-UPI URL QR code
    if lower.startswith(("http://", "https://", "www.")):
        url_inds, url_meta = analyze_url_static(raw)
        url_inds.append(
            IndicatorResult(
                code="QR_REDIRECTS_TO_URL",
                label="QR Opens an External Website",
                category="qr_type",
                severity="low",
                weight=10,
                evidence_snippet=url_meta.get("hostname", "")[:100],
                explanation_en="This QR code contains a website link instead of a direct UPI payment URI. Confirm the website address before opening it.",
                explanation_ta="இந்த QR நேரடி UPI கட்டணத்திற்குப் பதிலாக இணையதள இணைப்பைக் கொண்டுள்ளது. திறக்கும் முன் முகவரியைச் சரிபார்க்கவும்.",
            )
        )
        return url_inds, {
            "payload_type": "url",
            "url_meta": url_meta,
            "decoded_preview": raw[:180],
            "payment_initiated": False,
        }

    # Arbitrary text QR code
    msg_inds, msg_meta = analyze_message(raw)
    return msg_inds, {
        "payload_type": "text",
        "decoded_preview": raw[:180],
        "payment_initiated": False,
        **msg_meta,
    }
