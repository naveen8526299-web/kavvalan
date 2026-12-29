"""Safe static URL analyzer with strict SSRF prevention.

This module NEVER performs outbound HTTP requests, DNS lookups, or fetches
user-supplied URLs. All checks run purely on parsed URL strings.
"""

import ipaddress
import re
from typing import List, Tuple
from urllib.parse import urlparse

from backend.app.services.message_analyzer_types import IndicatorResult

_URL_SHORTENERS = {
    "bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "buff.ly",
    "tiny.cc", "rb.gy", "cutt.ly", "shorturl.at", "s.id", "rebrand.ly", "clk.sh",
}

_SUSPICIOUS_TLDS = {
    "xyz", "top", "click", "zip", "mov", "buzz", "rest", "gq", "tk", "ml",
    "ga", "cf", "work", "support", "help", "info", "live", "online", "site", "shop",
    "club", "monster", "quest", "icu",
}

_SENSITIVE_URL_KEYWORDS = [
    "kyc", "verify", "verification", "update", "login", "signin", "unlock",
    "blocked", "suspend", "refund", "cashback", "reward", "claim", "upi", "pin",
    "otp", "secure", "account", "bank", "pan", "aadhaar", "electricity", "bill",
]

_TRUSTED_BRAND_TOKENS = {
    "sbi": ["onlinesbi.sbi", "sbi.co.in", "statebankofindia.com"],
    "hdfc": ["hdfcbank.com"],
    "icici": ["icicibank.com"],
    "axis": ["axisbank.com"],
    "kotak": ["kotak.com"],
    "paytm": ["paytm.com"],
    "phonepe": ["phonepe.com"],
    "gpay": ["pay.google.com"],
    "googlepay": ["pay.google.com"],
    "npci": ["npci.org.in"],
    "uidai": ["uidai.gov.in"],
    "rbi": ["rbi.org.in"],
    "tangedco": ["tangedco.org", "tnebnet.org"],
    "bescom": ["bescom.co.in"],
}


def _normalize_url(raw_url: str) -> str:
    url = (raw_url or "").strip()
    if not url:
        return ""
    if "://" not in url:
        url = "http://" + url
    return url


def _is_ip_host(hostname: str) -> Tuple[bool, bool]:
    """Return (is_ip, is_private_or_loopback)."""
    if not hostname:
        return False, False
    cleaned = hostname.strip("[]")
    try:
        ip = ipaddress.ip_address(cleaned)
        return True, (ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved)
    except ValueError:
        pass
    # Detect integer/hex/octal obfuscated IPv4 like 0x7f000001 or 2130706433
    if re.fullmatch(r"(?:0x[0-9a-fA-F]+|\d+)", cleaned):
        return True, True
    return False, False


def _levenshtein(a: str, b: str) -> int:
    if len(a) < len(b):
        return _levenshtein(b, a)
    if not b:
        return len(a)
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a):
        curr = [i + 1]
        for j, cb in enumerate(b):
            ins = prev[j + 1] + 1
            dele = curr[j] + 1
            sub = prev[j] + (ca != cb)
            curr.append(min(ins, dele, sub))
        prev = curr
    return prev[-1]


def analyze_url_static(raw_url: str) -> Tuple[List[IndicatorResult], dict]:
    """Statically analyze a URL without visiting it. Returns (indicators, metadata)."""
    normalized = _normalize_url(raw_url)
    parsed = urlparse(normalized)
    scheme = (parsed.scheme or "").lower()
    hostname = (parsed.hostname or "").lower().rstrip(".")
    path_and_query = f"{parsed.path or ''}?{parsed.query or ''}".lower()

    indicators: List[IndicatorResult] = []
    if not hostname:
        indicators.append(
            IndicatorResult(
                code="INVALID_URL_FORMAT",
                label="Malformed or Unparseable URL",
                category="url_structure",
                severity="medium",
                weight=20,
                evidence_snippet=raw_url[:80],
                explanation_en="The submitted text could not be parsed as a valid web address.",
                explanation_ta="வழங்கப்பட்ட உரையைச் சரியான இணைய முகவரியாகப் படிக்க முடியவில்லை.",
            )
        )
        return indicators, {"scheme": scheme, "hostname": "", "is_valid_url": False, "ssrf_safe_mode": True}

    # 1. Dangerous non-HTTP scheme
    if scheme not in ("http", "https"):
        indicators.append(
            IndicatorResult(
                code="UNUSUAL_URL_SCHEME",
                label=f"Non-Standard Scheme ({scheme})",
                category="url_structure",
                severity="high",
                weight=32,
                evidence_snippet=f"{scheme}://",
                explanation_en="Uses a non-standard link scheme instead of HTTPS, which can be used to hide malicious targets.",
                explanation_ta="பாதுகாப்பான HTTPS-க்கு பதிலாக வழக்கத்திற்கு மாறான இணைப்பு வடிவத்தைப் பயன்படுத்துகிறது.",
            )
        )
    elif scheme == "http":
        indicators.append(
            IndicatorResult(
                code="NO_HTTPS",
                label="Unencrypted HTTP Connection",
                category="transport_security",
                severity="medium",
                weight=16,
                evidence_snippet="http://",
                explanation_en="This link does not use HTTPS encryption. Never enter bank details or personal data on HTTP pages.",
                explanation_ta="இந்த இணைப்பு HTTPS பாதுகாப்பைப் பயன்படுத்தவில்லை. இத்தகைய பக்கங்களில் வங்கி விவரங்களை உள்ளிடாதீர்கள்.",
            )
        )

    # 2. Userinfo @ trick (https://bank.com@evil.xyz)
    if parsed.username or parsed.password or "@" in (parsed.netloc or ""):
        indicators.append(
            IndicatorResult(
                code="URL_AT_SYMBOL_TRICK",
                label="Misleading '@' Redirect Pattern",
                category="phishing_structure",
                severity="high",
                weight=34,
                evidence_snippet=hostname,
                explanation_en="Contains an '@' symbol inside the address, a common trick that disguises the real destination website.",
                explanation_ta="இணைய முகவரியில் '@' குறியீடு உள்ளது. இது உண்மையான இணையதளத்தை மறைக்கப் பயன்படுத்தப்படும் தந்திரமாகும்.",
            )
        )

    # 3. IP-address-based URL
    is_ip, is_private_ip = _is_ip_host(hostname)
    if is_ip:
        indicators.append(
            IndicatorResult(
                code="IP_ADDRESS_URL",
                label="Private/Local IP Address URL" if is_private_ip else "Raw IP Address URL",
                category="url_structure",
                severity="high",
                weight=34 if is_private_ip else 28,
                evidence_snippet=hostname,
                explanation_en="Uses a raw IP address instead of a bank or company domain name. Legitimate payment services use verified domain names.",
                explanation_ta="சரியான நிறுவன இணையதளப் பெயருக்கு பதிலாக நேரடி IP முகவரியைப் பயன்படுத்துகிறது. உண்மையான வங்கிகள் அதிகாரப்பூர்வ பெயர்களையே பயன்படுத்தும்.",
            )
        )

    # 4. Punycode / IDN homograph indicator
    if "xn--" in hostname:
        indicators.append(
            IndicatorResult(
                code="PUNYCODE_HOMOGRAPH",
                label="Punycode / Lookalike Character Domain",
                category="lookalike_domain",
                severity="high",
                weight=30,
                evidence_snippet=hostname,
                explanation_en="Uses encoded international characters (punycode) which scammers sometimes use to visually imitate trusted websites.",
                explanation_ta="நம்பகமான தளங்கள் போலத் தோற்றமளிக்கப் பயன்படுத்தப்படும் சிறப்பு குறியாக்க எழுத்துகளை (punycode) இந்த முகவரி கொண்டுள்ளது.",
            )
        )

    # 5. URL shortener
    if hostname in _URL_SHORTENERS or any(hostname.endswith("." + s) for s in _URL_SHORTENERS):
        indicators.append(
            IndicatorResult(
                code="URL_SHORTENER",
                label="Shortened / Masked Link",
                category="obfuscation",
                severity="medium",
                weight=18,
                evidence_snippet=hostname,
                explanation_en="Uses a URL shortening service that hides the true destination website. KAAVAL does not auto-visit shortened links for safety.",
                explanation_ta="உண்மையான இணையதளத்தை மறைக்கும் சுருக்கப்பட்ட இணைப்பு (shortened link) இது. பாதுகாப்பிற்காக KAAVAL இதனைத் தானாகத் திறக்காது.",
            )
        )

    # 6. Suspicious TLD
    parts = hostname.split(".") if not is_ip else []
    tld = parts[-1] if len(parts) >= 2 else ""
    if tld in _SUSPICIOUS_TLDS:
        indicators.append(
            IndicatorResult(
                code="SUSPICIOUS_TLD",
                label=f"High-Abuse Domain Ending (.{tld})",
                category="domain_reputation",
                severity="medium",
                weight=16,
                evidence_snippet=f".{tld}",
                explanation_en=f"The domain ending '.{tld}' is frequently used in disposable phishing sites. Verify the official domain before trusting it.",
                explanation_ta=f"'.{tld}' போன்ற டொமைன் முடிவுகள் போலி இணையதளங்களில் அடிக்கடி பயன்படுத்தப்படுகின்றன. நம்பும் முன் அதிகாரப்பூர்வ முகவரியைச் சரிபார்க்கவும்.",
            )
        )

    # 7. Excessive subdomains / hyphens / length
    subdomain_count = max(0, len(parts) - 2) if len(parts) >= 3 else 0
    if subdomain_count >= 3 or hostname.count("-") >= 3 or len(normalized) > 120:
        indicators.append(
            IndicatorResult(
                code="COMPLEX_DOMAIN_STRUCTURE",
                label="Unusually Complex Domain Structure",
                category="url_structure",
                severity="medium",
                weight=14,
                evidence_snippet=hostname[:90],
                explanation_en="Contains excessive subdomains, hyphens, or length often used to imitate official portals.",
                explanation_ta="அதிகப்படியான துணைப் பெயர்கள் (subdomains) அல்லது கோடுகள் (-) உள்ளன. இவை அதிகாரப்பூர்வ தளங்களைப் போல ஏமாற்றப் பயன்படுத்தப்படலாம்.",
            )
        )

    # 8. Brand lookalike / impersonation detection
    for brand, official_domains in _TRUSTED_BRAND_TOKENS.items():
        is_official = any(hostname == od or hostname.endswith("." + od) for od in official_domains)
        if is_official:
            continue
        domain_core = parts[-2] if len(parts) >= 2 else hostname
        contains_brand = brand in hostname
        near_match = (
            len(brand) >= 4
            and not is_ip
            and abs(len(domain_core) - len(brand)) <= 2
            and _levenshtein(domain_core, brand) == 1
        )
        if contains_brand or near_match:
            indicators.append(
                IndicatorResult(
                    code="BRAND_LOOKALIKE_DOMAIN",
                    label=f"Possible {brand.upper()} Lookalike Domain",
                    category="lookalike_domain",
                    severity="high",
                    weight=32,
                    evidence_snippet=hostname,
                    explanation_en=f"This domain references or resembles '{brand.upper()}', but does not match its known official domain ({', '.join(official_domains)}).",
                    explanation_ta=f"இந்த முகவரி '{brand.upper()}' என்ற பெயரைப் போலத் தோன்றுகிறது, ஆனால் அதன் அதிகாரப்பூர்வ டொமைனுடன் ({', '.join(official_domains)}) பொருந்தவில்லை.",
                )
            )
            break

    # 9. Suspicious keywords in domain or path
    matched_kw = [kw for kw in _SENSITIVE_URL_KEYWORDS if kw in hostname or kw in path_and_query]
    if matched_kw:
        weight = min(22, 8 + 4 * len(matched_kw))
        indicators.append(
            IndicatorResult(
                code="SUSPICIOUS_URL_KEYWORDS",
                label="Payment / Verification Keywords in Link",
                category="phishing_structure",
                severity="medium" if len(matched_kw) >= 2 else "low",
                weight=weight,
                evidence_snippet=", ".join(matched_kw[:5]),
                explanation_en=f"The URL contains sensitive action words ({', '.join(matched_kw[:5])}) frequently seen in phishing links.",
                explanation_ta=f"இந்த இணைப்பில் போலித் தளங்களில் அடிக்கடி காணப்படும் சொற்கள் ({', '.join(matched_kw[:5])}) உள்ளன.",
            )
        )

    # 10. Non-standard port
    if parsed.port and parsed.port not in (80, 443):
        indicators.append(
            IndicatorResult(
                code="NON_STANDARD_PORT",
                label=f"Non-Standard Port (:{parsed.port})",
                category="url_structure",
                severity="medium",
                weight=14,
                evidence_snippet=f":{parsed.port}",
                explanation_en="Links using unusual network ports are rarely used by official banks or payment providers.",
                explanation_ta="வழக்கத்திற்கு மாறான போர்ட் (port) எண்களை அதிகாரப்பூர்வ வங்கி இணையதளங்கள் பயன்படுத்துவது அரிது.",
            )
        )

    # Check if matches known official domain cleanly
    matched_official = None
    for brand, official_domains in _TRUSTED_BRAND_TOKENS.items():
        if any(hostname == od or hostname.endswith("." + od) for od in official_domains):
            matched_official = brand.upper()
            break

    metadata = {
        "is_valid_url": True,
        "scheme": scheme,
        "hostname": hostname,
        "tld": tld,
        "subdomain_count": subdomain_count,
        "url_length": len(raw_url),
        "is_ip_address": is_ip,
        "is_https": scheme == "https",
        "matched_official_brand": matched_official,
        "ssrf_safe_mode": True,
        "fetched_externally": False,
    }
    return indicators, metadata
