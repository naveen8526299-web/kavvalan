package app.kaaval.domain.model

/**
 * Exact allowed independent statuses for KAAVAL 2.0 Trust Scan.
 * Never collapse these into a single misleading trust score.
 */
enum class TrustStatus {
    VERIFIED,
    MATCHED,
    PARTIALLY_VERIFIED,
    UNVERIFIED,
    MISMATCH,
    SUSPICIOUS,
    UNKNOWN
}

data class TrustCheckItem(
    val key: String,
    val title: String,
    val status: TrustStatus,
    val detail: String,
    val source: String
)

data class LocationComparison(
    val status: TrustStatus,
    val distanceMeters: Double?,
    val gpsAccuracyMeters: Float?,
    val thresholdMeters: Double,
    val reason: String,
    val caveat: String = "GPS drift, indoor reception, multiple branches, and delivery merchants can cause differences. Distance alone never proves fraud."
)

data class PaymentMismatch(
    val type: String,
    val severity: String, // "info" | "medium" | "high" | "critical"
    val message: String
)

data class MerchantTrustProfile(
    val encodedDisplayName: String?,
    val encodedDisplayNameVerified: Boolean = false,
    val verifiedBeneficiaryName: String?,
    val registeredBusinessName: String?,
    val upiId: String?,
    val amount: String?,
    val currency: String,
    val note: String?,
    val paymentAction: String,
    val publicAddress: String?,
    val isVerifiedPaymentMerchant: Boolean,
    val isVerifiedBusiness: Boolean,
    val lastCheckedEpochMs: Long
)

data class MerchantTrustReport(
    val criticalWarning: Boolean,
    val checks: List<TrustCheckItem>,
    val profile: MerchantTrustProfile,
    val location: LocationComparison,
    val mismatches: List<PaymentMismatch>,
    val handoffAllowed: Boolean,
    val handoffWarning: String
)

data class AuthorisedBeneficiaryRecord(
    val beneficiaryName: String,
    val isVerifiedMerchant: Boolean,
    val source: String
)

data class BusinessRegistrationRecord(
    val registeredName: String,
    val address: String?,
    val category: String?
)

interface AuthorisedBeneficiaryProvider {
    suspend fun verifyBeneficiary(vpa: String): AuthorisedBeneficiaryRecord?
}

interface BusinessRegistryProvider {
    suspend fun lookupBusiness(name: String, gstin: String? = null): BusinessRegistrationRecord?
}
