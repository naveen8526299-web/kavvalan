package app.kaaval.domain.engine

import app.kaaval.domain.model.WarningIndicator
import java.net.URI

/**
 * SSRF-safe static URL analyzer.
 * NEVER performs outbound HTTP requests or DNS lookups on untrusted user URLs.
 */
object UrlStaticAnalyzer {
    private val SHORTENERS = setOf(
        "bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "rb.gy", "cutt.ly", "shorturl.at"
    )
    private val SUSPICIOUS_TLDS = setOf(
        "xyz", "top", "click", "zip", "gq", "tk", "ml", "ga", "cf", "live", "icu", "support"
    )
    private val BRAND_DOMAINS = mapOf(
        "sbi" to listOf("onlinesbi.sbi", "sbi.co.in"),
        "hdfc" to listOf("hdfcbank.com"),
        "icici" to listOf("icicibank.com"),
        "axis" to listOf("axisbank.com"),
        "paytm" to listOf("paytm.com"),
        "phonepe" to listOf("phonepe.com"),
        "npci" to listOf("npci.org.in"),
        "uidai" to listOf("uidai.gov.in")
    )
    private val IPV4_RE = Regex("^\\d{1,3}(\\.\\d{1,3}){3}$")
    private val KEYWORD_RE = Regex("(?i)(kyc|verify|update|login|refund|cashback|upi|pin|otp|blocked)")

    fun analyze(rawUrl: String): List<WarningIndicator> {
        val normalized = if (rawUrl.contains("://")) rawUrl.trim() else "http://${rawUrl.trim()}"
        val uri = try {
            URI(normalized)
        } catch (_: Exception) {
            return listOf(
                WarningIndicator(
                    "INVALID_URL", "Malformed URL", "medium", 20, rawUrl.take(60),
                    "Could not parse this text as a valid web address.",
                    "இந்த உரையைச் சரியான இணைய முகவரியாகப் படிக்க முடியவில்லை.",
                    "Indha text-ai valid URL-a read panna mudiyala."
                )
            )
        }

        val scheme = (uri.scheme ?: "").lowercase()
        val host = (uri.host ?: "").lowercase().trimEnd('.')
        val findings = mutableListOf<WarningIndicator>()

        if (host.isBlank()) {
            findings.add(
                WarningIndicator(
                    "MISSING_HOST", "Incomplete URL Hostname", "medium", 18, normalized.take(60),
                    "No valid domain name found in this link.",
                    "இந்த இணைப்பில் சரியான இணையதளப் பெயர் இல்லை.",
                    "Indha link-la valid domain name illai."
                )
            )
            return findings
        }

        if (scheme == "http") {
            findings.add(
                WarningIndicator(
                    "NO_HTTPS", "Unencrypted HTTP Link", "medium", 16, "http://",
                    "Does not use HTTPS encryption.",
                    "இந்த இணைப்பு HTTPS பாதுகாப்பைப் பயன்படுத்தவில்லை.",
                    "Indha link-la HTTPS encryption illai."
                )
            )
        } else if (scheme !in setOf("https", "http")) {
            findings.add(
                WarningIndicator(
                    "UNUSUAL_SCHEME", "Non-Standard URL Scheme ($scheme)", "high", 30, "$scheme://",
                    "Uses an unusual link scheme instead of HTTPS.",
                    "HTTPS-க்கு பதிலாக வழக்கத்திற்கு மாறான இணைப்பு வடிவம் உள்ளது.",
                    "HTTPS illaama unusual link scheme irukku."
                )
            )
        }

        if (uri.userInfo != null || normalized.substringBefore('/').contains("@")) {
            findings.add(
                WarningIndicator(
                    "AT_SYMBOL_TRICK", "Misleading '@' Redirect Pattern", "high", 34, host,
                    "Contains '@' inside the authority section to disguise the real host.",
                    "உண்மையான தளத்தை மறைக்க '@' குறியீடு பயன்படுத்தப்பட்டுள்ளது.",
                    "Real website-ai maraikka '@' trick use pannirukku."
                )
            )
        }

        if (IPV4_RE.matches(host)) {
            findings.add(
                WarningIndicator(
                    "IP_ADDRESS_URL", "Raw IP Address URL", "high", 30, host,
                    "Uses a raw IP address instead of a verified company domain.",
                    "அதிகாரப்பூர்வ டொமைனுக்குப் பதிலாக நேரடி IP முகவரி உள்ளது.",
                    "Official domain illaama raw IP address use pannudhu."
                )
            )
        }

        if (host.contains("xn--")) {
            findings.add(
                WarningIndicator(
                    "PUNYCODE_DOMAIN", "Punycode / Lookalike Domain", "high", 30, host,
                    "Contains encoded international characters sometimes used in lookalike phishing.",
                    "போலித் தோற்றம் தரப் பயன்படுத்தப்படும் சிறப்பு எழுத்துகள் உள்ளன.",
                    "Lookalike phishing-ku use panra punycode characters irukku."
                )
            )
        }

        if (SHORTENERS.any { host == it || host.endsWith(".$it") }) {
            findings.add(
                WarningIndicator(
                    "URL_SHORTENER", "Shortened / Masked Link", "medium", 18, host,
                    "Hides the true destination website. KAAVAL never auto-opens shortened links.",
                    "உண்மையான இணையதளத்தை மறைக்கும் சுருக்கப்பட்ட இணைப்பு.",
                    "Shortened link real website-ai maraikkudhu."
                )
            )
        }

        val tld = host.substringAfterLast('.', "")
        if (tld in SUSPICIOUS_TLDS) {
            findings.add(
                WarningIndicator(
                    "SUSPICIOUS_TLD", "High-Abuse Domain Ending (.$tld)", "medium", 16, ".$tld",
                    "Frequently used by disposable phishing websites.",
                    "போலித் தளங்களில் அடிக்கடி காணப்படும் டொமைன் முடிவு.",
                    "Phishing sites-la adhigama use aagura domain ending."
                )
            )
        }

        for ((brand, officialList) in BRAND_DOMAINS) {
            val isOfficial = officialList.any { host == it || host.endsWith(".$it") }
            if (!isOfficial && host.contains(brand)) {
                findings.add(
                    WarningIndicator(
                        "BRAND_LOOKALIKE", "Possible ${brand.uppercase()} Lookalike Domain", "high", 32, host,
                        "Mentions '${brand.uppercase()}' but does not match official domains (${officialList.joinToString()}).",
                        "'${brand.uppercase()}' பெயரைக் குறிப்பிட்டாலும் அதிகாரப்பூர்வ தளத்துடன் பொருந்தவில்லை.",
                        "${brand.uppercase()} peyar irukku, aana official domain illai."
                    )
                )
                break
            }
        }

        if (KEYWORD_RE.containsMatchIn(normalized)) {
            findings.add(
                WarningIndicator(
                    "SENSITIVE_KEYWORDS", "Sensitive Action Keywords in URL", "medium", 14, normalized.take(60),
                    "Contains keywords commonly used in phishing payment links.",
                    "போலி கட்டண இணைப்புகளில் அடிக்கடி காணப்படும் சொற்கள் உள்ளன.",
                    "Phishing links-la varum words indha URL-la irukku."
                )
            )
        }

        return findings
    }
}
