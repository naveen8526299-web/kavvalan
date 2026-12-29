package app.kaaval.domain.engine

import app.kaaval.domain.model.*
import kotlin.math.*

/**
 * KAAVAL 2.0 Trust Scan — 6 independent verification checks + mismatch detector.
 * Never fabricates verified badges, NPCI endpoints, or business records.
 */
object TrustScanEngine {

    fun haversineMeters(lat1: Double, lng1: Double, lat2: Double, lng2: Double): Double {
        val r = 6_371_000.0
        val phi1 = Math.toRadians(lat1)
        val phi2 = Math.toRadians(lat2)
        val dPhi = Math.toRadians(lat2 - lat1)
        val dLambda = Math.toRadians(lng2 - lng1)
        val a = sin(dPhi / 2).pow(2) + cos(phi1) * cos(phi2) * sin(dLambda / 2).pow(2)
        return 2 * r * atan2(sqrt(a), sqrt(1 - a))
    }

    private fun normalize(value: String): String =
        value.lowercase().replace(Regex("[^a-z0-9]+"), " ").trim()

    suspend fun evaluate(
        rawPayload: String,
        expectedMerchantName: String = "",
        expectedAmount: Double? = null,
        userLat: Double? = null,
        userLng: Double? = null,
        gpsAccuracyMeters: Float? = null,
        merchantLat: Double? = null,
        merchantLng: Double? = null,
        merchantAddress: String? = null,
        distanceThresholdMeters: Double = 500.0,
        hasVerifiedScamReport: Boolean = false,
        hasUnverifiedScamReport: Boolean = false,
        beneficiaryProvider: AuthorisedBeneficiaryProvider? = null,
        businessProvider: BusinessRegistryProvider? = null
    ): MerchantTrustReport {
        val now = System.currentTimeMillis()
        val trimmed = rawPayload.trim()
        val parsed = UpiUriParser.parse(trimmed)

        val pa = parsed?.payeeVpa ?: trimmed.takeIf { UpiUriParser.isValidVpaFormat(it) }
        val pn = parsed?.payeeName
        val amStr = parsed?.amount
        val amNum = amStr?.toDoubleOrNull()
        val cu = parsed?.currency ?: "INR"
        val tn = parsed?.note
        val action = parsed?.action ?: if (pa != null) "pay" else "unknown"

        // 1. QR Integrity
        val (qrStatus, qrReason) = when {
            parsed != null && parsed.action == "collect" ->
                TrustStatus.SUSPICIOUS to "QR encodes a collect request (pulls money on approval)."
            parsed != null && parsed.warnings.any { it.contains("Deceptive wording") } ->
                TrustStatus.SUSPICIOUS to "Deceptive wording found inside QR payment note."
            parsed != null && (parsed.payeeVpa == null || (amStr != null && amNum == null)) ->
                TrustStatus.MISMATCH to "QR payload is malformed or missing required payee details."
            parsed != null && pn != null ->
                TrustStatus.MATCHED to "UPI QR syntax valid. Display name is self-declared, not authenticated."
            pa != null ->
                TrustStatus.PARTIALLY_VERIFIED to "UPI ID format valid only; format does not prove ownership."
            else ->
                TrustStatus.UNKNOWN to "Payload is not a standard UPI QR or VPA."
        }

        // 2. Authorised Beneficiary Identity
        val bene = if (pa != null && beneficiaryProvider != null) beneficiaryProvider.verifyBeneficiary(pa) else null
        val beneStatus = if (bene != null) TrustStatus.VERIFIED else TrustStatus.UNVERIFIED
        val beneReason = if (bene != null) {
            "Confirmed by authorised provider (${bene.source})."
        } else {
            "Beneficiary identity could not be independently verified."
        }

        // 3. Merchant Verification
        val merchantStatus = if (bene?.isVerifiedMerchant == true) TrustStatus.VERIFIED else TrustStatus.UNVERIFIED
        val merchantReason = when {
            bene?.isVerifiedMerchant == true -> "Authorised partner confirmed verified payment merchant status."
            bene != null -> "Authorised partner returned a non-merchant or unverified account."
            else -> "No authorised acquiring bank or PSP integration connected."
        }

        // 4. Business Registration
        val bizName = expectedMerchantName.ifBlank { pn.orEmpty() }
        val biz = if (bizName.isNotBlank() && businessProvider != null) businessProvider.lookupBusiness(bizName) else null
        val bizStatus = if (biz != null) TrustStatus.VERIFIED else TrustStatus.UNVERIFIED
        val bizReason = if (biz != null) {
            "Registered business confirmed (${biz.registeredName})."
        } else {
            "No official GST or business registry integration connected."
        }

        // 5. Location Match
        val locComparison = if (userLat != null && userLng != null && merchantLat != null && merchantLng != null) {
            val dist = haversineMeters(userLat, userLng, merchantLat, merchantLng)
            val acc = gpsAccuracyMeters ?: 0f
            when {
                acc > 200f -> LocationComparison(
                    TrustStatus.PARTIALLY_VERIFIED, dist, gpsAccuracyMeters, distanceThresholdMeters,
                    "GPS accuracy is coarse (±${acc.toInt()} m); distance ~${dist.toInt()} m is inconclusive."
                )
                dist <= distanceThresholdMeters -> LocationComparison(
                    TrustStatus.MATCHED, dist, gpsAccuracyMeters, distanceThresholdMeters,
                    "Within ${distanceThresholdMeters.toInt()} m threshold (~${dist.toInt()} m away)."
                )
                else -> LocationComparison(
                    TrustStatus.MISMATCH, dist, gpsAccuracyMeters, distanceThresholdMeters,
                    "Current location is ~${dist.toInt()} m away from reference address. Could be a branch or GPS drift."
                )
            }
        } else {
            LocationComparison(TrustStatus.UNVERIFIED, null, gpsAccuracyMeters, distanceThresholdMeters, "Location not verified.")
        }

        // 6. Scam Reputation
        val (repStatus, repReason) = when {
            hasVerifiedScamReport ->
                TrustStatus.SUSPICIOUS to "Matched a verified scam report. Do not pay without thorough independent verification."
            hasUnverifiedScamReport ->
                TrustStatus.PARTIALLY_VERIFIED to "Matched an unverified community report. Unverified reports alone do not confirm fraud."
            else ->
                TrustStatus.UNKNOWN to "No known scam report found in checked sources. No report does NOT mean safe."
        }

        // Payment Mismatch Detection
        val mismatches = mutableListOf<PaymentMismatch>()
        if (expectedMerchantName.isNotBlank() && !pn.isNullOrBlank()) {
            val e = normalize(expectedMerchantName)
            val p = normalize(pn)
            if (e.isNotEmpty() && p.isNotEmpty() && !p.contains(e) && !e.contains(p)) {
                mismatches.add(PaymentMismatch("name_mismatch", "high", "Expected shop '$expectedMerchantName' conflicts with QR display name '$pn'."))
            }
        }
        if (bene != null && expectedMerchantName.isNotBlank() && !normalize(bene.beneficiaryName).contains(normalize(expectedMerchantName))) {
            mismatches.add(PaymentMismatch("beneficiary_mismatch", "critical", "Authorised beneficiary '${bene.beneficiaryName}' conflicts with '$expectedMerchantName'."))
        }
        if (expectedAmount != null && amNum != null && abs(expectedAmount - amNum) > 0.01) {
            mismatches.add(PaymentMismatch("amount_mismatch", "high", "Expected amount $cu $expectedAmount differs from QR amount $cu $amNum."))
        }
        if (beneStatus == TrustStatus.UNVERIFIED) {
            mismatches.add(PaymentMismatch("unverified_recipient", "info", "Beneficiary identity could not be independently verified."))
        }
        if (qrStatus == TrustStatus.SUSPICIOUS) {
            mismatches.add(PaymentMismatch("suspicious_qr_payload", "critical", qrReason))
        }
        if (hasVerifiedScamReport) {
            mismatches.add(PaymentMismatch("reported_scam_identifier", "critical", repReason))
        }

        val checks = listOf(
            TrustCheckItem("beneficiary_identity", "Beneficiary Identity", beneStatus, beneReason, bene?.source ?: "unconfigured_psp"),
            TrustCheckItem("merchant_verification", "Merchant Verification", merchantStatus, merchantReason, bene?.source ?: "unconfigured_psp"),
            TrustCheckItem("business_registration", "Business Registration", bizStatus, bizReason, if (biz != null) "official_registry" else "unconfigured_registry"),
            TrustCheckItem("location_match", "Location Match", locComparison.status, locComparison.reason, "device_gps"),
            TrustCheckItem("qr_integrity", "QR Integrity", qrStatus, qrReason, "local_qr_validator"),
            TrustCheckItem("scam_reputation", "Scam Reputation", repStatus, repReason, "kaaval_reputation_db")
        )

        val profile = MerchantTrustProfile(
            encodedDisplayName = pn,
            encodedDisplayNameVerified = false,
            verifiedBeneficiaryName = bene?.beneficiaryName,
            registeredBusinessName = biz?.registeredName,
            upiId = pa,
            amount = amStr,
            currency = cu,
            note = tn,
            paymentAction = action,
            publicAddress = merchantAddress ?: biz?.address,
            isVerifiedPaymentMerchant = merchantStatus == TrustStatus.VERIFIED,
            isVerifiedBusiness = bizStatus == TrustStatus.VERIFIED,
            lastCheckedEpochMs = now
        )

        return MerchantTrustReport(
            criticalWarning = mismatches.any { it.severity == "critical" },
            checks = checks,
            profile = profile,
            location = locComparison,
            mismatches = mismatches,
            handoffAllowed = pa != null && action == "pay",
            handoffWarning = "Independently check the final beneficiary name and exact amount inside your official UPI app confirmation screen. KAAVAL never overlays payment apps or enters PINs."
        )
    }
}
