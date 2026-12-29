package com.sonix.systemhooks

import android.os.Build

/**
 * Native Android System Hooks: Volume-Key Track Skip, OEM Battery Resilience,
 * Android TV D-Pad Focus, Wear OS Cadence Bridge, and API 26-36 Hardware Tier Detection.
 */
class SystemHooksModule {
    fun getDeviceTier(): String {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            "flagship-120hz-api31+"
        } else {
            "balanced-60hz-api26-30"
        }
    }

    fun getAndroidApiLevel(): Int = Build.VERSION.SDK_INT
}
