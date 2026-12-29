package app.kaaval.domain.repository

import app.kaaval.domain.model.AnalysisResult
import app.kaaval.domain.model.GuardianAlert
import app.kaaval.domain.model.InputKind
import app.kaaval.domain.model.TrustedContact
import kotlinx.coroutines.flow.Flow

interface KaavalRepository {
    fun observeHistory(): Flow<List<AnalysisResult>>
    fun observeContacts(): Flow<List<TrustedContact>>
    fun observeAlerts(): Flow<List<GuardianAlert>>

    suspend fun analyze(input: String, kind: InputKind, allowOnline: Boolean): AnalysisResult
    suspend fun toggleSaved(scanId: Long, saved: Boolean)
    suspend fun clearHistory()

    suspend fun addContact(contact: TrustedContact)
    suspend fun removeContact(id: Long)
    suspend fun sendSimulatedAlert(contact: TrustedContact, scanId: Long?, alertType: String, summary: String)

    suspend fun refreshFingerprintCache(): Int
    suspend fun checkBackendHealth(): Boolean
}
