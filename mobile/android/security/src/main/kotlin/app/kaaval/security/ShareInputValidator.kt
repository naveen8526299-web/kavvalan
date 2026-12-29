package app.kaaval.security

/**
 * Input validation & MIME allow-listing for Android Sharesheet intents.
 */
object ShareInputValidator {
    const val MAX_TEXT_LENGTH = 5000
    const val MAX_IMAGE_BYTES = 5L * 1024L * 1024L

    val ALLOWED_IMAGE_MIME_TYPES = setOf("image/png", "image/jpeg", "image/jpg", "image/webp")
    val ALLOWED_TEXT_MIME_TYPES = setOf("text/plain", "text/uri-list")

    fun sanitizeSharedText(raw: String?): String =
        raw?.trim()?.take(MAX_TEXT_LENGTH).orEmpty()

    fun isSupportedMime(mime: String?): Boolean {
        val lower = mime?.lowercase()?.trim() ?: return false
        return lower in ALLOWED_TEXT_MIME_TYPES || lower in ALLOWED_IMAGE_MIME_TYPES
    }

    fun isSupportedImageMime(mime: String?): Boolean {
        val lower = mime?.lowercase()?.trim() ?: return false
        return lower in ALLOWED_IMAGE_MIME_TYPES
    }

    fun isWithinImageSizeLimit(sizeBytes: Long): Boolean =
        sizeBytes in 1..MAX_IMAGE_BYTES

    fun containsSensitiveCredential(text: String): Boolean =
        Regex("(?i)\\b(upi\\s*pin|mpin|otp|cvv|password)\\s*(?:is|:|=|-)?\\s*\\d{3,8}\\b")
            .containsMatchIn(text)

    fun redactCredentials(text: String): String = text
        .replace(Regex("(?i)(upi\\s*pin|mpin|pin)\\s*(?:is|:|=|-)?\\s*\\d{4,6}"), "$1 [REDACTED]")
        .replace(Regex("(?i)(otp|cvv)\\s*(?:is|:|=|-)?\\s*\\d{3,8}"), "$1 [REDACTED]")
        .replace(Regex("\\b(?:\\d[ -]?){13,19}\\b"), "[CARD-REDACTED]")
}
