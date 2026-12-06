package com.flashlens.app.widget

import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import java.util.concurrent.TimeUnit

class FlashLensWidgetHelperModule(
    reactContext: ReactApplicationContext
) : ReactContextBaseJavaModule(reactContext) {

    companion object {
        private const val REGEN_WORK_NAME = "flashlens_widget_regen_refresh"
        private const val MIDNIGHT_WORK_NAME = "flashlens_widget_midnight_refresh"
    }

    override fun getName(): String = "FlashLensWidgetHelper"

    @ReactMethod
    fun speakText(text: String, localeTag: String?) {
        val ctx = reactApplicationContext ?: return
        WidgetTtsManager.speak(ctx, text, localeTag ?: "en-US")
    }

    @ReactMethod
    fun resolveThumbnail(url: String, promise: Promise) {
        val ctx = reactApplicationContext
        if (ctx == null) {
            promise.resolve(null)
            return
        }
        WidgetImageCache.runAsync {
            val resolved = try {
                WidgetImageCache.resolveOrDownload(ctx, url)
            } catch (_: Exception) {
                null
            }
            promise.resolve(resolved)
        }
    }

    @ReactMethod
    fun prefetchThumbnails(urls: ReadableArray) {
        val ctx = reactApplicationContext ?: return
        val list = ArrayList<String>(urls.size())
        for (i in 0 until urls.size()) {
            val item = urls.getString(i)
            if (!item.isNullOrBlank()) {
                list.add(item)
            }
        }
        if (list.isNotEmpty()) {
            WidgetImageCache.prefetch(ctx, list)
        }
    }

    @ReactMethod
    fun clearThumbnailCache() {
        val ctx = reactApplicationContext ?: return
        WidgetImageCache.runAsync {
            WidgetImageCache.clearAll(ctx)
        }
    }

    @ReactMethod
    fun scheduleWidgetRefresh(nextRegenTimestampMs: Double, midnightTimestampMs: Double) {
        val ctx = reactApplicationContext ?: return
        try {
            val workManager = WorkManager.getInstance(ctx)
            val now = System.currentTimeMillis()

            val regenMs = nextRegenTimestampMs.toLong()
            if (regenMs > now) {
                val delayMs = (regenMs - now).coerceAtLeast(2000L) + 1500L
                val regenRequest = OneTimeWorkRequestBuilder<FlashLensWidgetRefreshWorker>()
                    .setInitialDelay(delayMs, TimeUnit.MILLISECONDS)
                    .build()
                workManager.enqueueUniqueWork(
                    REGEN_WORK_NAME,
                    ExistingWorkPolicy.REPLACE,
                    regenRequest
                )
            } else {
                workManager.cancelUniqueWork(REGEN_WORK_NAME)
            }

            val midnightMs = midnightTimestampMs.toLong()
            if (midnightMs > now) {
                val midnightDelay = (midnightMs - now).coerceAtLeast(10_000L) + 5000L
                val midnightRequest = OneTimeWorkRequestBuilder<FlashLensWidgetRefreshWorker>()
                    .setInitialDelay(midnightDelay, TimeUnit.MILLISECONDS)
                    .build()
                workManager.enqueueUniqueWork(
                    MIDNIGHT_WORK_NAME,
                    ExistingWorkPolicy.REPLACE,
                    midnightRequest
                )
            }
        } catch (_: Exception) {
        }
    }

    @ReactMethod
    fun cancelScheduledRefreshes() {
        val ctx = reactApplicationContext ?: return
        try {
            val workManager = WorkManager.getInstance(ctx)
            workManager.cancelUniqueWork(REGEN_WORK_NAME)
            workManager.cancelUniqueWork(MIDNIGHT_WORK_NAME)
        } catch (_: Exception) {
        }
    }
}
