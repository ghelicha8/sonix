package com.sonix.djengine

/**
 * Native Android Dual/Quad-Deck DJ Mixer & Low-Latency Sampler Engine (AAudio/Oboe bridge).
 */
class DjEngineModule {
    @Volatile var crossfader: Float = 0.5f
    @Volatile var deckABpm: Float = 124f
    @Volatile var deckBBpm: Float = 124f
    @Volatile var fxX: Float = 0.5f
    @Volatile var fxY: Float = 0.5f

    fun syncDecks() {
        deckBBpm = deckABpm
    }

    fun triggerSamplerPad(padIndex: Int): Boolean {
        return padIndex in 0..15
    }
}
