package com.sonix.audiodsp

import android.media.audiofx.BassBoost
import android.media.audiofx.Equalizer
import android.media.audiofx.Virtualizer

/**
 * Native Android 10-Band Audio DSP engine wrapping Android AudioEffect APIs
 * (API 26–36) with DynamicsProcessing / Equalizer / BassBoost / Spatial Virtualizer.
 */
class AudioDspModule(audioSessionId: Int) {
    private val equalizer = runCatching { Equalizer(0, audioSessionId) }.getOrNull()
    private val bassBoost = runCatching { BassBoost(0, audioSessionId) }.getOrNull()
    private val virtualizer = runCatching { Virtualizer(0, audioSessionId) }.getOrNull()

    fun setEnabled(enabled: Boolean) {
        equalizer?.enabled = enabled
        bassBoost?.enabled = enabled
        virtualizer?.enabled = enabled
    }

    fun setBandLevelDb(bandIndex: Short, db: Float) {
        val eq = equalizer ?: return
        if (bandIndex < eq.numberOfBands) {
            val millibels = (db * 100f).toInt().coerceIn(
                eq.bandLevelRange[0].toInt(),
                eq.bandLevelRange[1].toInt()
            ).toShort()
            eq.setBandLevel(bandIndex, millibels)
        }
    }

    fun setBassStrength(percent: Int) {
        bassBoost?.setStrength((percent.coerceIn(0, 100) * 10).toShort())
    }

    fun setSpatialStrength(percent: Int) {
        virtualizer?.setStrength((percent.coerceIn(0, 100) * 10).toShort())
    }

    fun release() {
        equalizer?.release()
        bassBoost?.release()
        virtualizer?.release()
    }
}
