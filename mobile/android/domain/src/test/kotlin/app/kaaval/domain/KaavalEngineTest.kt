package app.kaaval.domain

import app.kaaval.domain.engine.KaavalIntelligenceEngine
import app.kaaval.domain.engine.UpiUriParser
import app.kaaval.domain.engine.UrlStaticAnalyzer
import app.kaaval.domain.model.ClaimConsistency
import app.kaaval.domain.model.InputKind
import app.kaaval.domain.model.PaymentAction
import app.kaaval.domain.model.RiskTier
import org.junit.Assert.*
import org.junit.Test

class KaavalEngineTest {

    @Test
    fun refundUpiPinMessageTriggersHighRiskAndMismatch() {
        val result = KaavalIntelligenceEngine.analyze(
            "Your bank refund is pending. Enter your UPI PIN to receive ₹5,000 immediately.",
            InputKind.MESSAGE
        )
        assertEquals(RiskTier.HIGH, result.riskTier)
        assertTrue(result.riskScore >= 75)
        assertEquals(PaymentAction.PAYMENT_AUTHORISATION, result.paymentAction)
        assertEquals(ClaimConsistency.MISMATCH, result.claimConsistency)
        assertTrue(result.matchedPhrases.isNotEmpty())
        assertTrue(result.summaryTa.isNotBlank())
    }

    @Test
    fun tanglishAndTamilScamMessagesDetected() {
        val tanglish = KaavalIntelligenceEngine.analyze(
            "Unga bank account block aagum udane! Refund varum UPI PIN anuppunga.",
            InputKind.MESSAGE
        )
        assertEquals(RiskTier.HIGH, tanglish.riskTier)
        assertEquals(ClaimConsistency.MISMATCH, tanglish.claimConsistency)

        val tamil = KaavalIntelligenceEngine.analyze(
            "உங்கள் வங்கி கணக்கு முடக்கப்படும். உடனடியாக பணம் பெற UPI PIN அனுப்புங்க.",
            InputKind.MESSAGE
        )
        assertEquals(RiskTier.HIGH, tamil.riskTier)
    }

    @Test
    fun genuinePurchaseAndUnknownActionHandledAccurately() {
        val shop = KaavalIntelligenceEngine.analyze(
            "Please pay ₹200 to Fresh Mart for your grocery purchase.",
            InputKind.MESSAGE
        )
        assertEquals(RiskTier.LOW, shop.riskTier)
        assertEquals(PaymentAction.OUTGOING_PAYMENT, shop.paymentAction)
        assertEquals(ClaimConsistency.CONSISTENT, shop.claimConsistency)

        val unclear = KaavalIntelligenceEngine.analyze(
            "Hello, let us meet at 4 PM near the library.",
            InputKind.MESSAGE
        )
        assertEquals(PaymentAction.UNKNOWN, unclear.paymentAction)
        assertEquals(ClaimConsistency.UNCLEAR, unclear.claimConsistency)
    }

    @Test
    fun upiUriParserExtractsParametersAndFlagsCollect() {
        val collect = UpiUriParser.parse("upi://collect?pa=fraud@upi&pn=Desk&am=15000&cu=INR&tn=Claim%20refund&custom=xyz")
        assertNotNull(collect)
        assertEquals("collect", collect!!.action)
        assertEquals("fraud@upi", collect.payeeVpa)
        assertEquals("15000", collect.amount)
        assertEquals("xyz", collect.unknownParams["custom"])
        assertTrue(collect.warnings.isNotEmpty())
    }

    @Test
    fun urlStaticAnalyzerFlagsPhishingWithoutFetching() {
        val findings = UrlStaticAnalyzer.analyze("http://sbi-kyc-verify-alert.xyz/update")
        val codes = findings.map { it.code }.toSet()
        assertTrue("NO_HTTPS" in codes)
        assertTrue("SUSPICIOUS_TLD" in codes)
        assertTrue("BRAND_LOOKALIKE" in codes)

        val official = UrlStaticAnalyzer.analyze("https://www.hdfcbank.com/")
        assertTrue(official.isEmpty())
    }

    @Test
    fun credentialRedactorMasksPinAndOtp() {
        val redacted = KaavalIntelligenceEngine.redactSecrets("My UPI PIN is 4829 and OTP is 918273")
        assertFalse(redacted.contains("4829"))
        assertFalse(redacted.contains("918273"))
    }
}
