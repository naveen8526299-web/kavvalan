package app.kaaval.domain

import app.kaaval.domain.engine.TrustScanEngine
import app.kaaval.domain.model.*
import kotlinx.coroutines.runBlocking
import org.junit.Assert.*
import org.junit.Test

class TrustScanEngineTest {

    private val stubBene = object : AuthorisedBeneficiaryProvider {
        override suspend fun verifyBeneficiary(vpa: String) =
            if (vpa == "annapoorna@okaxis") AuthorisedBeneficiaryRecord("Sree Annapoorna Sweets", true, "StubPSP") else null
    }

    private val stubBiz = object : BusinessRegistryProvider {
        override suspend fun lookupBusiness(name: String, gstin: String?) =
            if (name.contains("annapoorna", ignoreCase = true)) BusinessRegistrationRecord("Sree Annapoorna Sweets Pvt Ltd", "RS Puram", "Restaurant") else null
    }

    @Test
    fun unverifiedMerchantNeverReceivesVerifiedBadge() = runBlocking {
        val report = TrustScanEngine.evaluate(
            rawPayload = "upi://pay?pa=unknown@okaxis&pn=Shop&am=200&cu=INR",
            expectedMerchantName = "Shop",
            expectedAmount = 200.0
        )
        val map = report.checks.associate { it.key to it.status }
        assertEquals(TrustStatus.UNVERIFIED, map["beneficiary_identity"])
        assertEquals(TrustStatus.UNVERIFIED, map["merchant_verification"])
        assertEquals(TrustStatus.UNVERIFIED, map["business_registration"])
        assertEquals(TrustStatus.UNVERIFIED, map["location_match"])
        assertEquals(TrustStatus.MATCHED, map["qr_integrity"])
        assertEquals(TrustStatus.UNKNOWN, map["scam_reputation"])
    }

    @Test
    fun detectsNameAmountMismatchAndCollectTrap() = runBlocking {
        val report = TrustScanEngine.evaluate(
            rawPayload = "upi://collect?pa=fraud@upi&pn=RefundDesk&am=1500&cu=INR&tn=Enter%20PIN",
            expectedMerchantName = "Coimbatore Books",
            expectedAmount = 150.0
        )
        val types = report.mismatches.map { it.type }.toSet()
        assertTrue(report.criticalWarning)
        assertTrue("name_mismatch" in types)
        assertTrue("amount_mismatch" in types)
        assertTrue("suspicious_qr_payload" in types)
    }

    @Test
    fun locationChecksRespectGpsAccuracyAndThreshold() = runBlocking {
        val matched = TrustScanEngine.evaluate(
            rawPayload = "upi://pay?pa=a@okaxis&pn=A&am=10&cu=INR",
            userLat = 11.0168, userLng = 76.9558, gpsAccuracyMeters = 12f,
            merchantLat = 11.0172, merchantLng = 76.9560
        )
        assertEquals(TrustStatus.MATCHED, matched.location.status)

        val coarse = TrustScanEngine.evaluate(
            rawPayload = "upi://pay?pa=a@okaxis&pn=A&am=10&cu=INR",
            userLat = 11.0168, userLng = 76.9558, gpsAccuracyMeters = 400f,
            merchantLat = 11.0600, merchantLng = 76.9900
        )
        assertEquals(TrustStatus.PARTIALLY_VERIFIED, coarse.location.status)
    }

    @Test
    fun authorisedProvidersProduceVerifiedStatuses() = runBlocking {
        val report = TrustScanEngine.evaluate(
            rawPayload = "upi://pay?pa=annapoorna@okaxis&pn=Annapoorna&am=420&cu=INR",
            expectedMerchantName = "Annapoorna",
            beneficiaryProvider = stubBene,
            businessProvider = stubBiz
        )
        val map = report.checks.associate { it.key to it.status }
        assertEquals(TrustStatus.VERIFIED, map["beneficiary_identity"])
        assertEquals(TrustStatus.VERIFIED, map["merchant_verification"])
        assertEquals(TrustStatus.VERIFIED, map["business_registration"])
    }
}
