package app.kaaval.domain.model

enum class AppLanguage(val code: String, val label: String) {
    ENGLISH("en", "English"),
    TAMIL("ta", "தமிழ்"),
    TANGLISH("tanglish", "Tanglish")
}

enum class RiskTier(val displayLabel: String) {
    LOW("LOW RISK"),
    SUSPICIOUS("SUSPICIOUS"),
    HIGH("HIGH RISK")
}

enum class PaymentAction(
    val labelEn: String,
    val labelTa: String,
    val labelTanglish: String
) {
    OUTGOING_PAYMENT(
        "Outgoing payment (sending money)",
        "பணம் அனுப்புதல் (வெளியே செல்லும் கட்டணம்)",
        "Panam anuppudhal (outgoing payment)"
    ),
    COLLECT_REQUEST(
        "UPI collect request (pulls money on approval)",
        "UPI வசூல் கோரிக்கை (ஏற்றால் பணம் கழிக்கப்படும்)",
        "UPI collect request (approve panna panam pogum)"
    ),
    PAYMENT_AUTHORISATION(
        "Potential payment authorisation (PIN/OTP/mandate)",
        "சாத்தியமான கட்டண அங்கீகாரம் (PIN/OTP/mandate)",
        "Payment authorisation vaayppu (PIN/OTP/mandate)"
    ),
    REFUND_CLAIM(
        "Refund / cashback claim",
        "பணத் திரும்பல் / கேஷ்பேக் கோரிக்கை",
        "Refund / cashback claim"
    ),
    UNKNOWN(
        "Unable to determine the actual payment action.",
        "உண்மையான கட்டணச் செயலைத் தீர்மானிக்க முடியவில்லை.",
        "Unmaiyana payment action enna endru solla mudiyavillai."
    )
}

enum class ClaimConsistency {
    CONSISTENT,
    MISMATCH,
    UNCLEAR
}

enum class ProcessingMode {
    OFFLINE_LOCAL,
    ONLINE_BACKEND
}

enum class InputKind {
    MESSAGE,
    URL,
    UPI_URI,
    UPI_VPA,
    QR_IMAGE
}

data class WarningIndicator(
    val code: String,
    val label: String,
    val severity: String,
    val weight: Int,
    val evidenceSnippet: String,
    val explanationEn: String,
    val explanationTa: String,
    val explanationTanglish: String
)

data class MatchedPhrase(
    val phrase: String,
    val start: Int,
    val end: Int,
    val severity: String,
    val label: String
)

data class ParsedUpiPayload(
    val action: String,
    val payeeVpa: String?,
    val payeeName: String?,
    val amount: String?,
    val currency: String,
    val note: String?,
    val reference: String?,
    val unknownParams: Map<String, String>,
    val isOutgoingLike: Boolean,
    val warnings: List<String>
)

data class AnalysisResult(
    val id: Long = 0,
    val inputKind: InputKind,
    val rawPreviewRedacted: String,
    val riskScore: Int,
    val riskTier: RiskTier,
    val paymentAction: PaymentAction,
    val claimConsistency: ClaimConsistency,
    val consistencyEn: String,
    val consistencyTa: String,
    val consistencyTanglish: String,
    val summaryEn: String,
    val summaryTa: String,
    val summaryTanglish: String,
    val recommendationEn: String,
    val recommendationTa: String,
    val recommendationTanglish: String,
    val indicators: List<WarningIndicator>,
    val matchedPhrases: List<MatchedPhrase>,
    val detectedFacts: List<String>,
    val inferredPossibilities: List<String>,
    val unknownInformation: List<String>,
    val parsedUpi: ParsedUpiPayload? = null,
    val processingMode: ProcessingMode,
    val onlineChecksAvailable: Boolean,
    val credentialWarning: Boolean,
    val measuredLatencyMs: Long = 0L,
    val isSaved: Boolean = false,
    val createdAtEpochMs: Long = System.currentTimeMillis()
)

data class TrustedContact(
    val id: Long = 0,
    val name: String,
    val phoneOrEmail: String,
    val relationship: String,
    val notifyOnHigh: Boolean = true,
    val consentSharePreview: Boolean = false,
    val createdAtEpochMs: Long = System.currentTimeMillis()
)

data class GuardianAlert(
    val id: Long = 0,
    val contactId: Long,
    val contactName: String,
    val scanId: Long?,
    val alertType: String, // "STOP" | "VERIFY"
    val riskTier: RiskTier,
    val summary: String,
    val status: String, // "SIMULATED_SENT" | "ACKNOWLEDGED"
    val isSimulated: Boolean = true,
    val createdAtEpochMs: Long = System.currentTimeMillis()
)
