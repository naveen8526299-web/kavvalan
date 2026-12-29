package app.kaaval.core.voice

import android.content.Context
import android.speech.tts.TextToSpeech
import app.kaaval.domain.model.AppLanguage
import java.util.Locale

/**
 * Voice Guardian — Android TextToSpeech wrapper supporting Tamil & English.
 * Accessible read-aloud helper for elderly users.
 */
class VoiceGuardian(context: Context) : TextToSpeech.OnInitListener {
    private var tts: TextToSpeech? = TextToSpeech(context.applicationContext, this)
    private var isReady = false

    override fun onInit(status: Int) {
        isReady = status == TextToSpeech.SUCCESS
    }

    fun speak(text: String, language: AppLanguage, speechRate: Float = 0.95f) {
        val engine = tts ?: return
        if (!isReady || text.isBlank()) return
        val locale = when (language) {
            AppLanguage.TAMIL -> Locale("ta", "IN")
            AppLanguage.ENGLISH, AppLanguage.TANGLISH -> Locale("en", "IN")
        }
        val res = engine.setLanguage(locale)
        if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) {
            engine.language = Locale.ENGLISH
        }
        engine.setSpeechRate(speechRate.coerceIn(0.6f, 1.4f))
        engine.speak(text, TextToSpeech.QUEUE_FLUSH, null, "kaaval_voice_msg")
    }

    fun stop() {
        tts?.stop()
    }

    fun release() {
        tts?.stop()
        tts?.shutdown()
        tts = null
    }
}
