"""Input sanitization, credential redaction, hashing, and PII masking helpers.

Guarantees sensitive secrets (UPI PINs, OTPs, CVVs, card numbers, passwords)
are redacted before persisting previews or calling any optional external AI API.
"""

import hashlib
import re

# Patterns that look like user-supplied secrets / credentials
_SECRET_VALUE_PATTERNS = [
    (re.compile(r"(?i)\b(upi\s*pin|mpin|atm\s*pin|pin)\s*(?:is|:|=|-)?\s*\d{4,6}\b"), r"\1 [REDACTED]"),
    (re.compile(r"(?i)\b(otp|one[\s-]?time[\s-]?password)\s*(?:is|:|=|-)?\s*\d{4,8}\b"), r"\1 [REDACTED]"),
    (re.compile(r"(?i)\b(cvv|cvc)\s*(?:is|:|=|-)?\s*\d{3,4}\b"), r"\1 [REDACTED]"),
    (re.compile(r"(?i)\b(password|passwd|pwd)\s*(?:is|:|=)\s*\S+"), r"\1 [REDACTED]"),
    # 13-19 digit card-like sequences
    (re.compile(r"\b(?:\d[ -]?){13,19}\b"), "[CARD-REDACTED]"),
]

_PHONE_PATTERN = re.compile(r"(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{9}(?!\d)")
_VPA_PATTERN = re.compile(r"\b([a-zA-Z0-9._-]{2,64})@([a-zA-Z0-9.-]{2,32})\b")
_EMAIL_PATTERN = re.compile(r"\b([a-zA-Z0-9._%+-]+)@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\b")


def hash_sha256(value: str) -> str:
    return hashlib.sha256((value or "").encode("utf-8")).hexdigest()


def contains_sensitive_credential(text: str) -> bool:
    """Return True if text appears to contain an actual numeric PIN, OTP, CVV, password, or card number."""
    if not text:
        return False
    for pattern, _ in _SECRET_VALUE_PATTERNS:
        if pattern.search(text):
            return True
    return False


def redact_sensitive_data(text: str, mask_pii: bool = False) -> str:
    """Redact credential values from text. Optionally mask phone numbers and VPAs/emails."""
    if not text:
        return ""
    cleaned = text
    for pattern, replacement in _SECRET_VALUE_PATTERNS:
        cleaned = pattern.sub(replacement, cleaned)
    if mask_pii:
        cleaned = _PHONE_PATTERN.sub("[PHONE-MASKED]", cleaned)
        cleaned = _EMAIL_PATTERN.sub("[EMAIL-MASKED]", cleaned)
        cleaned = _VPA_PATTERN.sub("[VPA-MASKED]", cleaned)
    return cleaned


def mask_identifier(value: str) -> str:
    """Mask a phone number, email, or VPA so no raw PII is published."""
    if not value:
        return ""
    v = value.strip()
    if "@" in v:
        local, domain = v.split("@", 1)
        if len(local) <= 2:
            masked_local = "*" * len(local)
        else:
            masked_local = local[:2] + "*" * min(len(local) - 2, 6)
        return f"{masked_local}@{domain}"
    digits = re.sub(r"\D", "", v)
    if len(digits) >= 8:
        return "*" * (len(digits) - 3) + digits[-3:]
    if len(v) <= 4:
        return "****"
    return v[:2] + "*" * min(len(v) - 4, 8) + v[-2:]


def safe_preview(text: str, max_length: int = 240, mask_pii: bool = True) -> str:
    """Return a single-line redacted preview safe for database storage."""
    compact = re.sub(r"\s+", " ", (text or "").strip())
    cleaned = redact_sensitive_data(compact, mask_pii=mask_pii)
    if len(cleaned) <= max_length:
        return cleaned
    return cleaned[: max_length - 3].rstrip() + "..."
