package app.kaaval.data.repository

import app.kaaval.data.local.*
import app.kaaval.data.remote.*
import app.kaaval.domain.engine.KaavalIntelligenceEngine
import app.kaaval.domain.model.*
import app.kaaval.domain.repository.KaavalRepository
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import java.security.MessageDigest

class KaavalRepositoryImpl(
    private val dao: KaavalDao,
    private val api: KaavalApiService
) : KaavalRepository {

    override fun observeHistory(): Flow<List<AnalysisResult>> =
        dao.observeScans().map { rows -> rows.map { it.toDomain() } }

    override fun observeContacts(): Flow<List<TrustedContact>> =
        dao.observeContacts().map { rows ->
            rows.map {
                TrustedContact(it.id, it.name, it.phoneOrEmail, it.relationship, it.notifyOnHigh, it.consentSharePreview, it.createdAtEpochMs)
            }
        }

    override fun observeAlerts(): Flow<List<GuardianAlert>> =
        dao.observeAlerts().map { rows ->
            rows.map {
                GuardianAlert(
                    it.id, it.contactId, it.contactName, it.scanId, it.alertType,
                    runCatching { RiskTier.valueOf(it.riskTier) }.getOrDefault(RiskTier.LOW),
                    it.summary, it.status, it.isSimulated, it.createdAtEpochMs
                )
            }
        }

    override suspend fun analyze(input: String, kind: InputKind, allowOnline: Boolean): AnalysisResult {
        val now = System.currentTimeMillis()
        dao.purgeExpiredFingerprints(now)
        val digest = sha256("${kind.name.lowercase()}:${input.trim().lowercase()}")
        val cachedHit = dao.findValidFingerprint(digest, now)?.category

        // Primary deterministic offline pipeline always executes first
        var result = KaavalIntelligenceEngine.analyze(input, kind, cachedFingerprintHit = cachedHit)

        if (allowOnline) {
            runCatching {
                val remote = when (kind) {
                    InputKind.MESSAGE -> api.analyzeMessage(MessageReqDto(input))
                    InputKind.URL -> api.analyzeUrl(UrlReqDto(input))
                    InputKind.UPI_VPA -> api.analyzeVpa(PayloadReqDto(input))
                    InputKind.UPI_URI, InputKind.QR_IMAGE -> api.analyzeQr(PayloadReqDto(input))
                }
                result = result.copy(
                    processingMode = ProcessingMode.ONLINE_BACKEND,
                    onlineChecksAvailable = true,
                    summaryEn = remote.summary_en,
                    summaryTa = remote.summary_ta,
                    summaryTanglish = remote.summary_tanglish ?: result.summaryTanglish,
                    recommendationEn = remote.recommendation_en,
                    recommendationTa = remote.recommendation_ta,
                    recommendationTanglish = remote.recommendation_tanglish ?: result.recommendationTanglish
                )
            }
        }

        val id = dao.insertScan(
            ScanEntity(
                inputKind = kind.name,
                rawPreviewRedacted = result.rawPreviewRedacted,
                riskScore = result.riskScore,
                riskTier = result.riskTier.name,
                paymentAction = result.paymentAction.name,
                claimConsistency = result.claimConsistency.name,
                summaryEn = result.summaryEn,
                summaryTa = result.summaryTa,
                summaryTanglish = result.summaryTanglish,
                recommendationEn = result.recommendationEn,
                recommendationTa = result.recommendationTa,
                recommendationTanglish = result.recommendationTanglish,
                processingMode = result.processingMode.name,
                createdAtEpochMs = result.createdAtEpochMs
            )
        )
        return result.copy(id = id)
    }

    override suspend fun toggleSaved(scanId: Long, saved: Boolean) = dao.setScanSaved(scanId, saved)
    override suspend fun clearHistory() = dao.clearScans()

    override suspend fun addContact(contact: TrustedContact) {
        dao.insertContact(
            TrustedContactEntity(
                name = contact.name,
                phoneOrEmail = contact.phoneOrEmail,
                relationship = contact.relationship,
                notifyOnHigh = contact.notifyOnHigh,
                consentSharePreview = contact.consentSharePreview,
                createdAtEpochMs = contact.createdAtEpochMs
            )
        )
    }

    override suspend fun removeContact(id: Long) = dao.deleteContact(id)

    override suspend fun sendSimulatedAlert(
        contact: TrustedContact,
        scanId: Long?,
        alertType: String,
        summary: String
    ) {
        dao.insertAlert(
            GuardianAlertEntity(
                contactId = contact.id,
                contactName = contact.name,
                scanId = scanId,
                alertType = alertType,
                riskTier = RiskTier.HIGH.name,
                summary = if (contact.consentSharePreview) summary else "Alert sent without message preview (per consent).",
                status = "SIMULATED_SENT",
                isSimulated = true,
                createdAtEpochMs = System.currentTimeMillis()
            )
        )
    }

    override suspend fun refreshFingerprintCache(): Int {
        val dto = api.threats()
        val expires = System.currentTimeMillis() + 24L * 60L * 60L * 1000L
        val entities = dto.fingerprints.map { FingerprintEntity(it.fingerprint_hash, it.category, expires) }
        dao.upsertFingerprints(entities)
        return entities.size
    }

    override suspend fun checkBackendHealth(): Boolean = runCatching {
        api.health().status == "ok"
    }.getOrDefault(false)

    private fun sha256(value: String): String =
        MessageDigest.getInstance("SHA-256")
            .digest(value.toByteArray(Charsets.UTF_8))
            .joinToString("") { "%02x".format(it) }

    private fun ScanEntity.toDomain(): AnalysisResult = AnalysisResult(
        id = id,
        inputKind = runCatching { InputKind.valueOf(inputKind) }.getOrDefault(InputKind.MESSAGE),
        rawPreviewRedacted = rawPreviewRedacted,
        riskScore = riskScore,
        riskTier = runCatching { RiskTier.valueOf(riskTier) }.getOrDefault(RiskTier.LOW),
        paymentAction = runCatching { PaymentAction.valueOf(paymentAction) }.getOrDefault(PaymentAction.UNKNOWN),
        claimConsistency = runCatching { ClaimConsistency.valueOf(claimConsistency) }.getOrDefault(ClaimConsistency.UNCLEAR),
        consistencyEn = "", consistencyTa = "", consistencyTanglish = "",
        summaryEn = summaryEn, summaryTa = summaryTa, summaryTanglish = summaryTanglish,
        recommendationEn = recommendationEn, recommendationTa = recommendationTa, recommendationTanglish = recommendationTanglish,
        indicators = emptyList(), matchedPhrases = emptyList(),
        detectedFacts = emptyList(), inferredPossibilities = emptyList(), unknownInformation = emptyList(),
        processingMode = runCatching { ProcessingMode.valueOf(processingMode) }.getOrDefault(ProcessingMode.OFFLINE_LOCAL),
        onlineChecksAvailable = processingMode == ProcessingMode.ONLINE_BACKEND.name,
        credentialWarning = false, isSaved = isSaved, createdAtEpochMs = createdAtEpochMs
    )
}
