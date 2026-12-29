package com.sonix.videopip

import android.app.Activity
import android.app.PictureInPictureParams
import android.os.Build
import android.util.Rational

/**
 * Native Android Picture-in-Picture controller supporting API 26–36 resizable aspect ratios.
 */
class VideoPipModule {
    fun enterPip(activity: Activity, width: Int = 16, height: Int = 9): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return false
        val paramsBuilder = PictureInPictureParams.Builder()
            .setAspectRatio(Rational(width.coerceAtLeast(1), height.coerceAtLeast(1)))
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            paramsBuilder.setAutoEnterEnabled(true)
            paramsBuilder.setSeamlessResizeEnabled(true)
        }
        return activity.enterPictureInPictureMode(paramsBuilder.build())
    }
}
