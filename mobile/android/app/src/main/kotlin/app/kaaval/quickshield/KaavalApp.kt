package app.kaaval.quickshield

import android.app.Application
import app.kaaval.data.local.KaavalDatabase
import app.kaaval.data.prefs.UserPreferencesDataStore
import app.kaaval.data.remote.KaavalNetworkClient
import app.kaaval.data.repository.KaavalRepositoryImpl
import app.kaaval.domain.repository.KaavalRepository

class KaavalApp : Application() {
    lateinit var repository: KaavalRepository
        private set
    lateinit var preferences: UserPreferencesDataStore
        private set

    override fun onCreate() {
        super.onCreate()
        val db = KaavalDatabase.getInstance(this)
        val api = KaavalNetworkClient.create(BuildConfig.API_BASE_URL)
        repository = KaavalRepositoryImpl(db.kaavalDao(), api)
        preferences = UserPreferencesDataStore(this)
    }
}
