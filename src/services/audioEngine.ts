import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import type { AudioPlayer } from 'expo-audio';
import { Platform } from 'react-native';
import type { AudioEqState, Track } from '../types';

export const EQ_FREQUENCIES = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

export const EQ_PRESETS: Record<AudioEqState['preset'], number[]> = {
  'Crystal Flat': [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  'Deep Bass': [7, 6, 4, 2, 0, -1, 0, 1, 2, 2],
  'Vocal Clarity': [-2, -1, 0, 2, 4, 5, 4, 2, 1, 0],
  'Club DJ': [6, 5, 3, 0, -1, 1, 3, 4, 5, 4],
  'Studio Master': [1, 1, 0, 0, 1, 1, 2, 2, 3, 2],
};

type ProgressListener = (posSec: number, durationSec: number, playing: boolean) => void;

/**
 * Dual-Platform Real Audio Engine:
 * - On Web: Plays REAL audio streams (Audius full-length MP3, iTunes M4A, Castbox RSS MP3) through
 *   HTMLAudioElement + Web Audio API 10-band BiquadFilterNode EQ + BassBoost + XY FX + AnalyserNode FFT.
 * - On Android / iOS: Plays REAL audio streams natively via `expo-audio` (ExoPlayer / AVPlayer) with
 *   background playback enabled, live seeking, and real playbackRate!
 * - For embedded-only tracks (YouTube / SoundCloud Widget / Spotify Embed), yields cleanly to the
 *   embedded player without playing competing synthetic tones.
 */
class SonixAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private eqFilters: BiquadFilterNode[] = [];
  private bassFilter: BiquadFilterNode | null = null;
  private fxFilter: BiquadFilterNode | null = null;

  private htmlAudio: HTMLAudioElement | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private nativePlayer: AudioPlayer | null = null;
  private nativeConfigured = false;
  private progressListeners = new Set<ProgressListener>();

  private currentTrack: Track | null = null;
  private isPlaying = false;
  private hasRealAudioStream = false;

  private eqState: AudioEqState = {
    enabled: true,
    preset: 'Crystal Flat',
    bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bassBoost: 25,
    spatial3D: 35,
    playbackRate: 1.0,
  };

  public subscribeProgress(fn: ProgressListener): () => void {
    this.progressListeners.add(fn);
    return () => this.progressListeners.delete(fn);
  }

  private emitProgress(pos: number, dur: number, playing: boolean) {
    this.progressListeners.forEach((fn) => fn(pos, dur, playing));
  }

  private ensureWebContext(): AudioContext | null {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;

      this.bassFilter = this.ctx.createBiquadFilter();
      this.bassFilter.type = 'lowshelf';
      this.bassFilter.frequency.value = 85;
      this.bassFilter.gain.value = (this.eqState.bassBoost / 100) * 10;

      this.fxFilter = this.ctx.createBiquadFilter();
      this.fxFilter.type = 'lowpass';
      this.fxFilter.frequency.value = 18000;
      this.fxFilter.Q.value = 1.1;

      this.eqFilters = EQ_FREQUENCIES.map((freq, idx) => {
        const filter = this.ctx!.createBiquadFilter();
        filter.type = idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
        filter.frequency.value = freq;
        filter.Q.value = 1.1;
        filter.gain.value = this.eqState.enabled ? (this.eqState.bands[idx] ?? 0) : 0;
        return filter;
      });

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 64;
      this.analyser.smoothingTimeConstant = 0.78;

      let prev: AudioNode = this.masterGain;
      prev.connect(this.bassFilter);
      prev = this.bassFilter;
      for (const f of this.eqFilters) {
        prev.connect(f);
        prev = f;
      }
      prev.connect(this.fxFilter);
      this.fxFilter.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private async ensureNativeAudioMode() {
    if (Platform.OS === 'web' || this.nativeConfigured) return;
    this.nativeConfigured = true;
    try {
      await setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: true,
      });
    } catch {
      // ignore if unsupported
    }
  }

  public startTrack(track: Track) {
    this.currentTrack = track;
    this.isPlaying = true;
    this.stopInternalSources();

    const streamUrl = track.audioUrl;
    this.hasRealAudioStream = Boolean(streamUrl);

    if (!streamUrl) {
      // Embedded-only track (YouTube IFrame / SoundCloud Widget / Spotify Embed):
      // Let EmbeddedPlatformPlayer drive audio cleanly with zero synthetic noise.
      return;
    }

    if (Platform.OS === 'web') {
      this.startWebAudioStream(streamUrl, track.durationSec);
    } else {
      void this.startNativeAudioStream(streamUrl);
    }
  }

  private startWebAudioStream(url: string, fallbackDuration: number) {
    if (typeof Audio === 'undefined') return;
    const ctx = this.ensureWebContext();

    const audio = new Audio();
    audio.crossOrigin = 'anonymous';
    audio.preload = 'auto';
    audio.src = url;
    audio.playbackRate = this.eqState.playbackRate;
    this.htmlAudio = audio;

    audio.ontimeupdate = () => {
      if (this.htmlAudio !== audio) return;
      const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : fallbackDuration;
      this.emitProgress(audio.currentTime || 0, dur, !audio.paused);
    };

    audio.onended = () => {
      if (this.htmlAudio !== audio) return;
      this.isPlaying = false;
      this.emitProgress(0, fallbackDuration, false);
    };

    // Route through Web Audio 10-band EQ + FFT when CORS permits; fall back gracefully to direct HTMLAudio playback if a third-party RSS host omits CORS on MP3
    if (ctx && this.masterGain) {
      try {
        this.mediaSource = ctx.createMediaElementSource(audio);
        this.mediaSource.connect(this.masterGain);
      } catch {
        this.mediaSource = null;
      }
    }

    audio.play().catch(() => {
      // Retry without crossOrigin if an external podcast host blocks anonymous CORS on <audio>
      if (this.htmlAudio === audio && audio.crossOrigin) {
        this.stopInternalSources();
        const fallbackAudio = new Audio(url);
        fallbackAudio.playbackRate = this.eqState.playbackRate;
        this.htmlAudio = fallbackAudio;
        fallbackAudio.ontimeupdate = () => {
          if (this.htmlAudio !== fallbackAudio) return;
          const dur =
            Number.isFinite(fallbackAudio.duration) && fallbackAudio.duration > 0
              ? fallbackAudio.duration
              : fallbackDuration;
          this.emitProgress(fallbackAudio.currentTime || 0, dur, !fallbackAudio.paused);
        };
        void fallbackAudio.play().catch(() => {});
      }
    });
  }

  private async startNativeAudioStream(url: string) {
    await this.ensureNativeAudioMode();
    try {
      const player = createAudioPlayer({ uri: url });
      player.setPlaybackRate(this.eqState.playbackRate);
      player.play();
      this.nativePlayer = player;
    } catch {
      this.nativePlayer = null;
    }
  }

  public pause() {
    this.isPlaying = false;
    if (this.htmlAudio) {
      try {
        this.htmlAudio.pause();
      } catch {
        // ignore
      }
    }
    if (this.nativePlayer) {
      try {
        this.nativePlayer.pause();
      } catch {
        // ignore
      }
    }
  }

  public resume() {
    if (!this.currentTrack) return;
    this.isPlaying = true;
    if (Platform.OS === 'web') {
      this.ensureWebContext();
      if (this.htmlAudio) {
        void this.htmlAudio.play().catch(() => {});
        return;
      }
    } else if (this.nativePlayer) {
      try {
        this.nativePlayer.play();
        return;
      } catch {
        // restart below
      }
    }
    this.startTrack(this.currentTrack);
  }

  public seekTo(sec: number) {
    const safeSec = Math.max(0, sec);
    if (this.htmlAudio) {
      try {
        this.htmlAudio.currentTime = safeSec;
      } catch {
        // ignore
      }
    }
    if (this.nativePlayer) {
      try {
        void this.nativePlayer.seekTo(safeSec);
      } catch {
        // ignore
      }
    }
  }

  public getCurrentNativeTime(): { currentTime: number; duration: number } | null {
    if (this.htmlAudio && Number.isFinite(this.htmlAudio.currentTime)) {
      return {
        currentTime: this.htmlAudio.currentTime,
        duration:
          Number.isFinite(this.htmlAudio.duration) && this.htmlAudio.duration > 0
            ? this.htmlAudio.duration
            : this.currentTrack?.durationSec || 180,
      };
    }
    if (this.nativePlayer && typeof this.nativePlayer.currentTime === 'number') {
      return {
        currentTime: this.nativePlayer.currentTime,
        duration:
          this.nativePlayer.duration > 0
            ? this.nativePlayer.duration
            : this.currentTrack?.durationSec || 180,
      };
    }
    return null;
  }

  public isUsingRealStream(): boolean {
    return this.hasRealAudioStream;
  }

  private stopInternalSources() {
    if (this.htmlAudio) {
      try {
        this.htmlAudio.pause();
        this.htmlAudio.ontimeupdate = null;
        this.htmlAudio.onended = null;
        this.htmlAudio.src = '';
      } catch {
        // ignore
      }
      this.htmlAudio = null;
    }
    if (this.mediaSource) {
      try {
        this.mediaSource.disconnect();
      } catch {
        // ignore
      }
      this.mediaSource = null;
    }
    if (this.nativePlayer) {
      try {
        this.nativePlayer.pause();
        this.nativePlayer.remove();
      } catch {
        // ignore
      }
      this.nativePlayer = null;
    }
  }

  public applyEq(eq: AudioEqState) {
    this.eqState = eq;
    if (this.eqFilters.length === EQ_FREQUENCIES.length) {
      this.eqFilters.forEach((f, idx) => {
        f.gain.value = eq.enabled ? (eq.bands[idx] ?? 0) : 0;
      });
    }
    if (this.bassFilter) {
      this.bassFilter.gain.value = eq.enabled ? (eq.bassBoost / 100) * 10 : 0;
    }
    if (this.htmlAudio) {
      this.htmlAudio.playbackRate = eq.playbackRate;
    }
    if (this.nativePlayer) {
      try {
        this.nativePlayer.setPlaybackRate(eq.playbackRate);
      } catch {
        // ignore
      }
    }
  }

  public setXyFx(xNorm: number, yNorm: number) {
    const ctx = this.ensureWebContext();
    if (!ctx || !this.fxFilter) return;
    const freq = 300 * Math.pow(60, Math.max(0, Math.min(1, xNorm)));
    const q = 0.8 + Math.max(0, Math.min(1, yNorm)) * 12;
    this.fxFilter.frequency.setTargetAtTime(freq, ctx.currentTime, 0.03);
    this.fxFilter.Q.setTargetAtTime(q, ctx.currentTime, 0.03);
  }

  /** Low-latency Web Audio Synthesizer for DJ Studio 16 Sampler Pads */
  public triggerSamplerPad(padIndex: number) {
    const ctx = this.ensureWebContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const baseFreqs = [
      65, 98, 130.8, 196,
      261.6, 293.7, 329.6, 392,
      440, 523.3, 587.3, 659.3,
      784, 880, 1046.5, 1318.5,
    ];
    const freq = baseFreqs[padIndex % baseFreqs.length];
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = padIndex < 4 ? 'triangle' : padIndex < 8 ? 'sawtooth' : padIndex < 12 ? 'square' : 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (padIndex < 4) {
      osc.frequency.exponentialRampToValueAtTime(freq * 0.45, now + 0.16);
    }
    env.gain.setValueAtTime(0.32, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public getSpectrumBars(count = 16, phase = 0): number[] {
    if (this.analyser && this.isPlaying) {
      const bins = new Uint8Array(this.analyser.frequencyBinCount);
      this.analyser.getByteFrequencyData(bins);
      const hasSignal = bins.some((v) => v > 4);
      if (hasSignal) {
        const result: number[] = [];
        for (let i = 0; i < count; i++) {
          const idx = Math.min(bins.length - 1, Math.floor((i / count) * bins.length));
          result.push(Math.max(0.12, bins[idx] / 255));
        }
        return result;
      }
    }
    return Array.from({ length: count }, (_, i) =>
      this.isPlaying
        ? 0.2 + Math.abs(Math.sin(phase * 0.18 + i * 0.6)) * 0.7
        : 0.12 + Math.abs(Math.sin(i * 0.8)) * 0.1
    );
  }
}

export const audioEngine = new SonixAudioEngine();
