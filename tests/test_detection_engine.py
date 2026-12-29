"""Unit tests for KAAVAL's modular detection engine."""

import io
import qrcode

from backend.app.services.message_analyzer import analyze_message
from backend.app.services.url_analyzer import analyze_url_static
from backend.app.services.qr_analyzer import analyze_qr_payload, decode_qr_image_bytes
from backend.app.services.risk_scorer import calculate_risk_score
from backend.app.services.explanation_generator import generate_explanations
from backend.app.security.sanitizer import contains_sensitive_credential, redact_sensitive_data, mask_identifier


def test_critical_refund_upi_pin_message():
    msg = "Your bank account will be blocked today. Enter your UPI PIN immediately to receive your refund."
    indicators, _ = analyze_message(msg)
    codes = {i.code for i in indicators}
    assert "UPI_PIN_REQUEST" in codes
    assert "ACCOUNT_BLOCK_THREAT" in codes
    assert "URGENCY_PRESSURE" in codes
    assert "REFUND_CASHBACK_DECEPTION" in codes

    score, level, _ = calculate_risk_score(indicators)
    assert score >= 75
    assert level == "CRITICAL"

    s_en, s_ta, r_en, r_ta, source = generate_explanations("message", score, level, indicators)
    assert "Critical" in s_en
    assert "தீவிர எச்சரிக்கை" in s_ta
    assert "1930" in r_en and "1930" in r_ta
    assert source == "rule_based"


def test_remote_access_otp_scam():
    msg = "Download AnyDesk QuickSupport immediately and share the 6 digit OTP with customer care helpline."
    indicators, _ = analyze_message(msg)
    codes = {i.code for i in indicators}
    assert "REMOTE_ACCESS_APP" in codes
    assert "OTP_REQUEST" in codes
    score, level, _ = calculate_risk_score(indicators)
    assert level == "CRITICAL"


def test_benign_college_message_is_low_risk():
    msg = "Reminder: College seminar on AI and Cybersecurity starts tomorrow at 10 AM in Main Auditorium."
    indicators, _ = analyze_message(msg)
    score, level, _ = calculate_risk_score(indicators)
    assert score < 25
    assert level == "LOW"


def test_url_analyzer_flags_phishing_indicators_without_fetching():
    url = "http://sbi-kyc-update.xyz/verify/refund"
    indicators, meta = analyze_url_static(url)
    codes = {i.code for i in indicators}
    assert meta["ssrf_safe_mode"] is True
    assert meta["fetched_externally"] is False
    assert "NO_HTTPS" in codes
    assert "SUSPICIOUS_TLD" in codes
    assert "BRAND_LOOKALIKE_DOMAIN" in codes
    score, level, _ = calculate_risk_score(indicators)
    assert level in ("HIGH", "CRITICAL")


def test_url_analyzer_flags_ip_and_shortener_and_at_trick():
    ip_inds, _ = analyze_url_static("http://192.168.1.10/login")
    assert any(i.code == "IP_ADDRESS_URL" for i in ip_inds)

    short_inds, _ = analyze_url_static("https://bit.ly/3xyzabc")
    assert any(i.code == "URL_SHORTENER" for i in short_inds)

    at_inds, _ = analyze_url_static("https://hdfcbank.com@evil.click/pay")
    assert any(i.code == "URL_AT_SYMBOL_TRICK" for i in at_inds)


def test_url_analyzer_official_https_bank_is_low_risk():
    inds, meta = analyze_url_static("https://www.hdfcbank.com/")
    assert meta["matched_official_brand"] == "HDFC"
    score, level, _ = calculate_risk_score(inds)
    assert level == "LOW"


def test_qr_analyzer_upi_uri_and_image_decoding():
    upi_uri = "upi://pay?pa=refund-desk@fakebank&pn=RefundSupport&am=15000&cu=INR&tn=Claim%20your%20refund%20enter%20UPI%20PIN"
    img = qrcode.make(upi_uri)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    decoded = decode_qr_image_bytes(buf.getvalue(), "image/png")
    assert decoded == upi_uri

    inds, meta = analyze_qr_payload(decoded)
    assert meta["payload_type"] == "upi_uri"
    assert meta["payment_initiated"] is False
    assert meta["upi_params"]["pa"] == "refund-desk@fakebank"
    assert meta["upi_params"]["am"] == "15000"
    codes = {i.code for i in inds}
    assert "UPI_PIN_REQUEST" in codes or "QR_DECEPTIVE_NOTE" in codes
    assert "QR_HIGH_AMOUNT" in codes
    score, level, _ = calculate_risk_score(inds)
    assert level in ("HIGH", "CRITICAL")


def test_qr_analyzer_rejects_corrupt_image():
    try:
        decode_qr_image_bytes(b"not an image at all", "image/png")
        assert False, "Expected ValueError for corrupt image"
    except ValueError:
        pass


def test_sanitizer_redacts_secrets_and_masks_pii():
    raw = "My UPI PIN is 4829 and OTP is 918273 and phone 9876543210"
    assert contains_sensitive_credential(raw) is True
    redacted = redact_sensitive_data(raw, mask_pii=True)
    assert "4829" not in redacted
    assert "918273" not in redacted
    assert "9876543210" not in redacted
    assert mask_identifier("ramesh.kumar@okaxis") == "ra******@okaxis"


def test_tanglish_and_tamil_scam_detection_and_action_engine():
    from backend.app.services.action_engine import detect_payment_action_and_consistency, extract_matched_phrases

    tanglish = "Unga bank account block aagum udane! Refund varum, UPI PIN anuppunga."
    inds, meta = analyze_message(tanglish)
    codes = {i.code for i in inds}
    assert "UPI_PIN_REQUEST" in codes
    assert "ACCOUNT_BLOCK_THREAT" in codes
    assert "REFUND_CASHBACK_DECEPTION" in codes

    engine_out = detect_payment_action_and_consistency("message", tanglish, inds, meta)
    assert engine_out["action_code"] == "payment_authorisation"
    assert engine_out["claim_consistency"] == "mismatch"

    highlights = extract_matched_phrases(tanglish, inds)
    assert len(highlights) >= 2

    # Tamil scam message
    tamil = "உங்கள் வங்கி கணக்கு முடக்கப்படும். உடனடியாக பணம் பெற UPI PIN அனுப்புங்க."
    ta_inds, _ = analyze_message(tamil)
    ta_score, ta_level, _ = calculate_risk_score(ta_inds)
    assert ta_level in ("HIGH", "CRITICAL")
    assert ta_score >= 50

    # Unknown / insufficient evidence action
    benign = "Hi, let us meet near the library at 4 PM."
    b_inds, b_meta = analyze_message(benign)
    b_engine = detect_payment_action_and_consistency("message", benign, b_inds, b_meta)
    assert b_engine["action_code"] == "unknown_action"
    assert "Unable to determine" in b_engine["action_label_en"]
