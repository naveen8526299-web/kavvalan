package app.kaaval.domain.engine

import app.kaaval.domain.model.ParsedUpiPayload
import java.net.URLDecoder
import java.nio.charset.StandardCharsets

/**
 * Pure Kotlin/JVM UPI URI parser (no android.net.Uri dependency so unit tests run everywhere).
 *
 * Security guarantees:
 * - Never initiates payments.
 * - Never collects UPI PINs, OTPs, or banking credentials.
 * - Clearly treats decoded fields as self-declared payload data, not verified merchant identity.
 */
object UpiUriParser {
    private val KNOWN_KEYS = setOf("pa", "pn", "am", "cu", "tn", "tr", "mc", "mode", "orgid", "url")
    private val DECEPTIVE_NOTE_RE =
        Regex("(?i)(refund|cashback|prize|lottery|claim|enter\\s+pin|verify\\s+pin|kyc|unlock)")

    fun parse(raw: String): ParsedUpiPayload? {
        val trimmed = raw.trim()
        if (!trimmed.startsWith("upi://", ignoreCase = true)) return null

        val afterScheme = trimmed.substring(6)
        val qIdx = afterScheme.indexOf('?')
        val action = (if (qIdx >= 0) afterScheme.substring(0, qIdx) else afterScheme).lowercase()
        val queryString = if (qIdx >= 0) afterScheme.substring(qIdx + 1) else ""

        val params = linkedMapOf<String, String>()
        if (queryString.isNotBlank()) {
            queryString.split('&').forEach { pair ->
                val eq = pair.indexOf('=')
                if (eq > 0) {
                    val key = pair.substring(0, eq).lowercase()
                    val value = try {
                        URLDecoder.decode(pair.substring(eq + 1), StandardCharsets.UTF_8.name()).trim()
                    } catch (_: Exception) {
                        pair.substring(eq + 1).trim()
                    }
                    params[key] = value
                }
            }
        }

        val pa = params["pa"]?.takeIf { it.isNotBlank() }
        val pn = params["pn"]?.takeIf { it.isNotBlank() }
        val am = params["am"]?.takeIf { it.isNotBlank() }
        val cu = params["cu"]?.takeIf { it.isNotBlank() }?.uppercase() ?: "INR"
        val tn = params["tn"]?.takeIf { it.isNotBlank() }
        val tr = params["tr"]?.takeIf { it.isNotBlank() }
        val unknowns = params.filterKeys { it !in KNOWN_KEYS }

        val warnings = mutableListOf<String>()
        if (action == "collect") {
            warnings.add("Collect request URI: approving deducts money from your account.")
        }
        if (pa == null || !pa.contains("@")) {
            warnings.add("Missing or malformed payee VPA (pa parameter).")
        }
        if (pn == null) {
            warnings.add("Payee display name (pn) is missing; verify recipient before paying.")
        }
        if (cu != "INR") {
            warnings.add("Unusual currency code ($cu); domestic UPI payments use INR.")
        }
        if (am != null) {
            val numeric = am.toDoubleOrNull()
            if (numeric == null || numeric <= 0.0) {
                warnings.add("Invalid or non-positive amount ($am).")
            } else if (numeric >= 10000.0) {
                warnings.add("High pre-filled amount ($cu $am).")
            }
        }
        if (tn != null && DECEPTIVE_NOTE_RE.containsMatchIn(tn)) {
            warnings.add("Deceptive wording inside payment note: scanning a QR never credits a refund or prize.")
        }

        return ParsedUpiPayload(
            action = action,
            payeeVpa = pa,
            payeeName = pn,
            amount = am,
            currency = cu,
            note = tn,
            reference = tr,
            unknownParams = unknowns,
            isOutgoingLike = action == "pay" || action == "collect",
            warnings = warnings
        )
    }

    fun isValidVpaFormat(raw: String): Boolean =
        Regex("^[a-zA-Z0-9._-]{2,64}@[a-zA-Z][a-zA-Z0-9.-]{1,30}$").matches(raw.trim())
}
