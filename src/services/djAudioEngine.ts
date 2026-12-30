import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import type { AudioPlayer } from 'expo-audio';
import { Platform } from 'react-native';

export type DeckId = 'A' | 'B';

interface DeckChannel {
  url: string | null;
  playing: boolean;
  rate: number;
  loopStart: number | null;
  loopLengthSec: number | null;
  webAudio: HTMLAudioElement | null;
  nativePlayer: AudioPlayer | null;
}

/**
 * Real Simultaneous 2-Deck DJ Audio Engine:
 * Plays 2 real audio tracks concurrently (dual `expo-audio` players on Android/iOS,
 * dual HTMLAudioElements on Web) with real Crossfader volume blending, real playback rate (0.5x–2.0x),
 * real beat loops, and real jog-wheel scrubbing!
 */
class DjDualDeckEngine {
  private decks: Record<DeckId, DeckChannel> = {
    A: { url: null, playing: false, rate: 1.0, loopStart: null, loopLengthSec: null, webAudio: null, nativePlayer: null },
    B: { url: null, playing: false, rate: 1.0, loopStart: null, loopLengthSec: null, webAudio: null, nativePlayer: null },
  };
  private crossfader = 0.5; // 0 = full Deck A, 1 = full Deck B
  private loopTimer: ReturnType<typeof setInterval> | null = null;

  private computeVolume(deck: DeckId): number {
    // Equal-power crossfade curve
    const x = Math.max(0, Math.min(1, this.crossfader));
    return deck === 'A' ? Math.cos(x * Math.PI * 0.5) : Math.sin(x * Math.PI * 0.5);
  }

  private applyVolumes() {
    (['A', 'B'] as DeckId[]).forEach((id) => {
      const vol = this.computeVolume(id);
      const ch = this.decks[id];
      if (ch.webAudio) ch.webAudio.volume = vol;
      if (ch.nativePlayer) {
        try {
          ch.nativePlayer.volume = vol;
        } catch {
          // ignore
        }
      }
    });
  }

  private ensureLoopMonitor() {
    if (this.loopTimer) return;
    this.loopTimer = setInterval(() => {
      (['A', 'B'] as DeckId[]).forEach((id) => {
        const ch = this.decks[id];
        if (!ch.playing || ch.loopStart === null || !ch.loopLengthSec) return;
        const pos = this.getDeckPosition(id);
        if (pos >= ch.loopStart + ch.loopLengthSec) {
          this.seekDeck(id, ch.loopStart);
        }
      });
    }, 120);
  }

  public async loadDeck(deck: DeckId, audioUrl: string | undefined) {
    this.stopDeck(deck);
    if (!audioUrl) {
      this.decks[deck].url = null;
      return;
    }
    this.decks[deck].url = audioUrl;

    if (Platform.OS === 'web') {
      if (typeof Audio === 'undefined') return;
      const audio = new Audio(audioUrl);
      audio.preload = 'auto';
      audio.volume = this.computeVolume(deck);
      audio.playbackRate = this.decks[deck].rate;
      this.decks[deck].webAudio = audio;
    } else {
      try {
        await setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true });
        const player = createAudioPlayer({ uri: audioUrl });
        player.volume = this.computeVolume(deck);
        player.setPlaybackRate(this.decks[deck].rate);
        this.decks[deck].nativePlayer = player;
      } catch {
        this.decks[deck].nativePlayer = null;
      }
    }
  }

  public async playDeck(deck: DeckId, audioUrl?: string) {
    const ch = this.decks[deck];
    if (audioUrl && audioUrl !== ch.url) {
      await this.loadDeck(deck, audioUrl);
    }
    ch.playing = true;
    this.ensureLoopMonitor();
    this.applyVolumes();

    if (ch.webAudio) {
      void ch.webAudio.play().catch(() => {});
    }
    if (ch.nativePlayer) {
      try {
        ch.nativePlayer.play();
      } catch {
        // ignore
      }
    }
  }

  public pauseDeck(deck: DeckId) {
    const ch = this.decks[deck];
    ch.playing = false;
    if (ch.webAudio) ch.webAudio.pause();
    if (ch.nativePlayer) {
      try {
        ch.nativePlayer.pause();
      } catch {
        // ignore
      }
    }
  }

  public stopDeck(deck: DeckId) {
    const ch = this.decks[deck];
    ch.playing = false;
    ch.loopStart = null;
    ch.loopLengthSec = null;
    if (ch.webAudio) {
      try {
        ch.webAudio.pause();
        ch.webAudio.src = '';
      } catch {
        // ignore
      }
      ch.webAudio = null;
    }
    if (ch.nativePlayer) {
      try {
        ch.nativePlayer.pause();
        ch.nativePlayer.remove();
      } catch {
        // ignore
      }
      ch.nativePlayer = null;
    }
  }

  public setCrossfader(val: number) {
    this.crossfader = Math.max(0, Math.min(1, val));
    this.applyVolumes();
  }

  public setDeckRate(deck: DeckId, rate: number) {
    const safeRate = Math.max(0.5, Math.min(2.0, rate));
    const ch = this.decks[deck];
    ch.rate = safeRate;
    if (ch.webAudio) ch.webAudio.playbackRate = safeRate;
    if (ch.nativePlayer) {
      try {
        ch.nativePlayer.setPlaybackRate(safeRate);
      } catch {
        // ignore
      }
    }
  }

  public seekDeck(deck: DeckId, sec: number) {
    const safe = Math.max(0, sec);
    const ch = this.decks[deck];
    if (ch.webAudio) {
      try {
        ch.webAudio.currentTime = safe;
      } catch {
        // ignore
      }
    }
    if (ch.nativePlayer) {
      try {
        void ch.nativePlayer.seekTo(safe);
      } catch {
        // ignore
      }
    }
  }

  public scrubJogDelta(deck: DeckId, deltaSec: number) {
    const cur = this.getDeckPosition(deck);
    this.seekDeck(deck, Math.max(0, cur + deltaSec));
  }

  public setLoop(deck: DeckId, beats: number | null, bpm = 120) {
    const ch = this.decks[deck];
    if (!beats) {
      ch.loopStart = null;
      ch.loopLengthSec = null;
      return;
    }
    ch.loopStart = this.getDeckPosition(deck);
    ch.loopLengthSec = (60 / Math.max(60, bpm)) * beats;
    this.ensureLoopMonitor();
  }

  public getDeckPosition(deck: DeckId): number {
    const ch = this.decks[deck];
    if (ch.webAudio && Number.isFinite(ch.webAudio.currentTime)) return ch.webAudio.currentTime;
    if (ch.nativePlayer && typeof ch.nativePlayer.currentTime === 'number') return ch.nativePlayer.currentTime;
    return 0;
  }

  public releaseAll() {
    this.stopDeck('A');
    this.stopDeck('B');
    if (this.loopTimer) {
      clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
  }
}

export const djAudioEngine = new DjDualDeckEngine();
