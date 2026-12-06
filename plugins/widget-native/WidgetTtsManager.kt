package com.flashlens.app.widget

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import java.util.Locale

object WidgetTtsManager {
    @Volatile
    private var tts: TextToSpeech? = null
    @Volatile
    private var isReady: Boolean = false
    @Volatile
    private var isInitializing: Boolean = false
    @Volatile
    private var pendingText: String? = null
    @Volatile
    private var pendingLocaleTag: String = "en-US"

    private val mainHandler = Handler(Looper.getMainLooper())
    private val lock = Any()

    fun speak(context: Context, text: String, localeTag: String = "en-US") {
        val cleanText = text.trim()
        if (cleanText.isEmpty()) return

        val appCtx = context.applicationContext
        mainHandler.post {
            synchronized(lock) {
                if (tts != null && isReady) {
                    speakNow(cleanText, localeTag)
                    return@post
                }

                pendingText = cleanText
                pendingLocaleTag = localeTag

                if (!isInitializing) {
                    isInitializing = true
                    tts = TextToSpeech(appCtx) { status ->
                        synchronized(lock) {
                            isInitializing = false
                            if (status == TextToSpeech.SUCCESS) {
                                isReady = true
                                val queuedText = pendingText
                                val queuedLocale = pendingLocaleTag
                                pendingText = null
                                if (!queuedText.isNullOrEmpty()) {
                                    speakNow(queuedText, queuedLocale)
                                }
                            } else {
                                isReady = false
                                tts = null
                            }
                        }
                    }
                }
            }
        }
    }

    private fun speakNow(text: String, localeTag: String) {
        val engine = tts ?: return
        val locale = try {
            val parsed = Locale.forLanguageTag(localeTag.ifBlank { "en-US" })
            if (parsed.language.isNullOrBlank()) Locale.US else parsed
        } catch (_: Exception) {
            Locale.US
        }

        val availability = engine.setLanguage(locale)
        if (availability == TextToSpeech.LANG_MISSING_DATA ||
            availability == TextToSpeech.LANG_NOT_SUPPORTED
        ) {
            engine.setLanguage(Locale.US)
        }
        engine.setSpeechRate(0.95f)
        engine.speak(text, TextToSpeech.QUEUE_FLUSH, null, "flashlens_widget_tts")
    }
}
