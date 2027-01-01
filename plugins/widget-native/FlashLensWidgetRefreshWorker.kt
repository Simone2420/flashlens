package com.flashlens.app.widget

import android.content.Context
import androidx.work.Worker
import androidx.work.WorkerParameters
import com.reactnativeandroidwidget.RNWidgetJsCommunication

class FlashLensWidgetRefreshWorker(
    appContext: Context,
    params: WorkerParameters
) : Worker(appContext, params) {

    override fun doWork(): Result {
        try {
            RNWidgetJsCommunication.requestWidgetUpdate(applicationContext, "HardVocabularyWidget")
        } catch (_: Exception) {
        }
        try {
            RNWidgetJsCommunication.requestWidgetUpdate(applicationContext, "StreakMasterWidget")
        } catch (_: Exception) {
        }
        try {
            RNWidgetJsCommunication.requestWidgetUpdate(applicationContext, "QuickLauncherWidget")
        } catch (_: Exception) {
        }
        return Result.success()
    }
}
