package com.flashlens.app.widget

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.reactnativeandroidwidget.RNWidgetJsCommunication

class FlashLensWidgetBootReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action ?: return
        if (action == Intent.ACTION_BOOT_COMPLETED ||
            action == Intent.ACTION_MY_PACKAGE_REPLACED ||
            action == Intent.ACTION_TIME_CHANGED ||
            action == Intent.ACTION_TIMEZONE_CHANGED
        ) {
            try {
                RNWidgetJsCommunication.requestWidgetUpdate(context, "HardVocabularyWidget")
            } catch (_: Exception) {
            }
            try {
                RNWidgetJsCommunication.requestWidgetUpdate(context, "StreakMasterWidget")
            } catch (_: Exception) {
            }
            try {
                RNWidgetJsCommunication.requestWidgetUpdate(context, "QuickLauncherWidget")
            } catch (_: Exception) {
            }
        }
    }
}
