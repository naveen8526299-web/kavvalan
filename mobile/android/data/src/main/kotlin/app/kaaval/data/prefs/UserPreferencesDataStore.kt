package app.kaaval.data.prefs

import android.content.Context
import androidx.datastore.preferences.core.*
import androidx.datastore.preferences.preferencesDataStore
import app.kaaval.domain.model.AppLanguage
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.dataStore by preferencesDataStore(name = "kaaval_prefs")

data class UserPrefs(
    val language: AppLanguage = AppLanguage.ENGLISH,
    val darkTheme: Boolean = false,
    val largeText: Boolean = false,
    val allowOnlineChecks: Boolean = false,
    val voiceRate: Float = 0.95f,
    val onboardingDone: Boolean = false
)

class UserPreferencesDataStore(private val context: Context) {
    private val KEY_LANG = stringPreferencesKey("language")
    private val KEY_DARK = booleanPreferencesKey("dark_theme")
    private val KEY_LARGE = booleanPreferencesKey("large_text")
    private val KEY_ONLINE = booleanPreferencesKey("allow_online")
    private val KEY_VOICE_RATE = floatPreferencesKey("voice_rate")
    private val KEY_ONBOARDED = booleanPreferencesKey("onboarding_done")

    val preferences: Flow<UserPrefs> = context.dataStore.data.map { p ->
        val lang = AppLanguage.entries.find { it.code == p[KEY_LANG] } ?: AppLanguage.ENGLISH
        UserPrefs(
            language = lang,
            darkTheme = p[KEY_DARK] ?: false,
            largeText = p[KEY_LARGE] ?: false,
            allowOnlineChecks = p[KEY_ONLINE] ?: false,
            voiceRate = p[KEY_VOICE_RATE] ?: 0.95f,
            onboardingDone = p[KEY_ONBOARDED] ?: false
        )
    }

    suspend fun setLanguage(lang: AppLanguage) { context.dataStore.edit { it[KEY_LANG] = lang.code } }
    suspend fun setDarkTheme(dark: Boolean) { context.dataStore.edit { it[KEY_DARK] = dark } }
    suspend fun setLargeText(large: Boolean) { context.dataStore.edit { it[KEY_LARGE] = large } }
    suspend fun setAllowOnline(allow: Boolean) { context.dataStore.edit { it[KEY_ONLINE] = allow } }
    suspend fun setVoiceRate(rate: Float) { context.dataStore.edit { it[KEY_VOICE_RATE] = rate } }
    suspend fun setOnboardingDone(done: Boolean) { context.dataStore.edit { it[KEY_ONBOARDED] = done } }
}
