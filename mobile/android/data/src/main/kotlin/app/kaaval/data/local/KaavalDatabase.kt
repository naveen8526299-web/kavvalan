package app.kaaval.data.local

import android.content.Context
import androidx.room.*
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "scan_history")
data class ScanEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val inputKind: String,
    val rawPreviewRedacted: String,
    val riskScore: Int,
    val riskTier: String,
    val paymentAction: String,
    val claimConsistency: String,
    val summaryEn: String,
    val summaryTa: String,
    val summaryTanglish: String,
    val recommendationEn: String,
    val recommendationTa: String,
    val recommendationTanglish: String,
    val processingMode: String,
    val isSaved: Boolean = false,
    val createdAtEpochMs: Long
)

@Entity(tableName = "trusted_contacts")
data class TrustedContactEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val name: String,
    val phoneOrEmail: String,
    val relationship: String,
    val notifyOnHigh: Boolean,
    val consentSharePreview: Boolean,
    val createdAtEpochMs: Long
)

@Entity(tableName = "guardian_alerts")
data class GuardianAlertEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val contactId: Long,
    val contactName: String,
    val scanId: Long?,
    val alertType: String,
    val riskTier: String,
    val summary: String,
    val status: String,
    val isSimulated: Boolean = true,
    val createdAtEpochMs: Long
)

@Entity(tableName = "cached_fingerprints")
data class FingerprintEntity(
    @PrimaryKey val hash: String,
    val category: String,
    val expiresAtEpochMs: Long
)

@Dao
interface KaavalDao {
    @Query("SELECT * FROM scan_history ORDER BY createdAtEpochMs DESC LIMIT 200")
    fun observeScans(): Flow<List<ScanEntity>>

    @Insert
    suspend fun insertScan(entity: ScanEntity): Long

    @Query("UPDATE scan_history SET isSaved = :saved WHERE id = :id")
    suspend fun setScanSaved(id: Long, saved: Boolean)

    @Query("DELETE FROM scan_history")
    suspend fun clearScans()

    @Query("SELECT * FROM trusted_contacts ORDER BY createdAtEpochMs DESC")
    fun observeContacts(): Flow<List<TrustedContactEntity>>

    @Insert
    suspend fun insertContact(entity: TrustedContactEntity): Long

    @Query("DELETE FROM trusted_contacts WHERE id = :id")
    suspend fun deleteContact(id: Long)

    @Query("SELECT * FROM guardian_alerts ORDER BY createdAtEpochMs DESC LIMIT 100")
    fun observeAlerts(): Flow<List<GuardianAlertEntity>>

    @Insert
    suspend fun insertAlert(entity: GuardianAlertEntity): Long

    @Query("SELECT * FROM cached_fingerprints WHERE hash = :hash AND expiresAtEpochMs > :now LIMIT 1")
    suspend fun findValidFingerprint(hash: String, now: Long): FingerprintEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertFingerprints(items: List<FingerprintEntity>)

    @Query("DELETE FROM cached_fingerprints WHERE expiresAtEpochMs <= :now")
    suspend fun purgeExpiredFingerprints(now: Long)
}

@Database(
    entities = [
        ScanEntity::class,
        TrustedContactEntity::class,
        GuardianAlertEntity::class,
        FingerprintEntity::class
    ],
    version = 1,
    exportSchema = false
)
abstract class KaavalDatabase : RoomDatabase() {
    abstract fun kaavalDao(): KaavalDao

    companion object {
        @Volatile private var INSTANCE: KaavalDatabase? = null

        fun getInstance(context: Context): KaavalDatabase =
            INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    context.applicationContext,
                    KaavalDatabase::class.java,
                    "kaaval_local.db"
                ).build().also { INSTANCE = it }
            }
    }
}
