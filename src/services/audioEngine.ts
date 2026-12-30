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
  private vocalNotchFilter: BiquadFilterNode | null = null;
  private spaceShelfFilter: BiquadFilterNode | null = null;
  private stereoPanner: StereoPannerNode | null = null;

  private htmlAudio: HTMLAudioElement | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private nativePlayer: AudioPlayer | null = null;
  private nativeConfigured = false;
  private progressListeners = new Set<ProgressListener>();

  private currentTrack: Track | null = null;
  private isPlaying = false;
  private hasRealAudioStream = false;

  // Extended DSP states
  private vocalRemoverLevel = 0; // 0..1
  private stereoBalance = 0; // -1..1
  private dspBypassed = false;
  private spatial8DTimer: ReturnType<typeof setInterval> | null = null;
  private spatial8DPhase = 0;
  private binauralMode: 'off' | '432hz' | '528hz' = 'off';
  private slowedReverbEnabled = false;
  private acousticSpace: 'flat' | 'studio' | 'hall' | 'club' | 'arena' = 'flat';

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

      this.vocalNotchFilter = this.ctx.createBiquadFilter();
      this.vocalNotchFilter.type = 'peaking';
      this.vocalNotchFilter.frequency.value = 1450;
      this.vocalNotchFilter.Q.value = 0.85;
      this.vocalNotchFilter.gain.value = -this.vocalRemoverLevel * 20;

      this.spaceShelfFilter = this.ctx.createBiquadFilter();
      this.spaceShelfFilter.type = 'highshelf';
      this.spaceShelfFilter.frequency.value = 4500;
      this.spaceShelfFilter.gain.value = 0;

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

      this.stereoPanner = typeof this.ctx.createStereoPanner === 'function' ? this.ctx.createStereoPanner() : null;
      if (this.stereoPanner) {
        this.stereoPanner.pan.value = this.stereoBalance;
      }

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
      prev.connect(this.vocalNotchFilter);
      prev = this.vocalNotchFilter;
      prev.connect(this.spaceShelfFilter);
      prev = this.spaceShelfFilter;
      prev.connect(this.fxFilter);
      prev = this.fxFilter;
      if (this.stereoPanner) {
        prev.connect(this.stereoPanner);
        prev = this.stereoPanner;
      }
      prev.connect(this.analyser);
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

  private getEffectivePlaybackRate(): number {
    let rate = this.eqState.playbackRate;
    if (this.slowedReverbEnabled) rate = Math.min(rate, 0.82);
    if (this.binauralMode === '432hz') rate *= 432 / 440;
    else if (this.binauralMode === '528hz') rate *= 1.015;
    return Math.max(0.5, Math.min(2.0, Number(rate.toFixed(3))));
  }

  private applyEffectiveRate() {
    const rate = this.dspBypassed ? 1.0 : this.getEffectivePlaybackRate();
    if (this.htmlAudio) {
      this.htmlAudio.playbackRate = rate;
    }
    if (this.nativePlayer) {
      try {
        this.nativePlayer.setPlaybackRate(rate);
      } catch {
        // ignore
      }
    }
  }

  public startTrack(track: Track) {
    this.currentTrack = track;
    this.isPlaying = true;
    this.stopInternalSources();

    const streamUrl = track.audioUrl;
    this.hasRealAudioStream = Boolean(streamUrl);

    if (!streamUrl) {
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
    audio.playbackRate = this.getEffectivePlaybackRate();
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

    if (ctx && this.masterGain) {
      try {
        this.mediaSource = ctx.createMediaElementSource(audio);
        this.mediaSource.connect(this.masterGain);
      } catch {
        this.mediaSource = null;
      }
    }

    audio.play().catch(() => {
      if (this.htmlAudio === audio && audio.crossOrigin) {
        this.stopInternalSources();
        const fallbackAudio = new Audio(url);
        fallbackAudio.playbackRate = this.getEffectivePlaybackRate();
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
      player.setPlaybackRate(this.getEffectivePlaybackRate());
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
    const active = eq.enabled && !this.dspBypassed;
    if (this.eqFilters.length === EQ_FREQUENCIES.length) {
      this.eqFilters.forEach((f, idx) => {
        f.gain.value = active ? (eq.bands[idx] ?? 0) : 0;
      });
    }
    if (this.bassFilter) {
      this.bassFilter.gain.value = active ? (eq.bassBoost / 100) * 10 : 0;
    }
    this.applyEffectiveRate();
  }

  /** Karaoke / Sing-Along mid-band vocal attenuation (0.0 = original, 1.0 = max vocal cut) */
  public setVocalRemover(level01: number) {
    this.vocalRemoverLevel = Math.max(0, Math.min(1, level01));
    if (this.vocalNotchFilter) {
      this.vocalNotchFilter.gain.value = this.dspBypassed ? 0 : -this.vocalRemoverLevel * 22;
    }
  }

  public setStereoBalance(pan: number) {
    this.stereoBalance = Math.max(-1, Math.min(1, pan));
    if (this.stereoPanner) {
      this.stereoPanner.pan.value = this.dspBypassed ? 0 : this.stereoBalance;
    }
  }

  public set8DSpatial(enabled: boolean) {
    if (this.spatial8DTimer) {
      clearInterval(this.spatial8DTimer);
      this.spatial8DTimer = null;
    }
    if (enabled) {
      this.ensureWebContext();
      this.spatial8DTimer = setInterval(() => {
        this.spatial8DPhase += 0.14;
        if (this.stereoPanner && !this.dspBypassed) {
          this.stereoPanner.pan.value = Math.sin(this.spatial8DPhase) * 0.85;
        }
      }, 90);
    } else if (this.stereoPanner) {
      this.stereoPanner.pan.value = this.stereoBalance;
    }
  }

  public setAcousticSpace(space: 'flat' | 'studio' | 'hall' | 'club' | 'arena') {
    this.acousticSpace = space;
    if (!this.spaceShelfFilter || !this.fxFilter) return;
    if (this.dspBypassed || space === 'flat') {
      this.spaceShelfFilter.gain.value = 0;
      this.fxFilter.frequency.value = 18000;
      return;
    }
    const profiles = {
      studio: { shelf: 1.5, lp: 17500 },
      hall: { shelf: 3.5, lp: 14000 },
      club: { shelf: 2.5, lp: 15500 },
      arena: { shelf: 4.5, lp: 12500 },
    };
    this.spaceShelfFilter.gain.value = profiles[space].shelf;
    this.fxFilter.frequency.value = profiles[space].lp;
  }

  public setBinauralMode(mode: 'off' | '432hz' | '528hz') {
    this.binauralMode = mode;
    this.applyEffectiveRate();
  }

  public setSlowedReverb(enabled: boolean) {
    this.slowedReverbEnabled = enabled;
    if (this.fxFilter) {
      this.fxFilter.frequency.value = enabled && !this.dspBypassed ? 8200 : 18000;
    }
    this.applyEffectiveRate();
  }

  public setBypass(bypassed: boolean) {
    this.dspBypassed = bypassed;
    this.applyEq(this.eqState);
    this.setVocalRemover(this.vocalRemoverLevel);
    this.setAcousticSpace(this.acousticSpace);
    this.setStereoBalance(this.stereoBalance);
  }

  /** Maps 4-Stem DJ toggles (Vocals/Drums/Bass/Synth) to real frequency-band filters */
  public setStemLevels(stems: { vocals: boolean; drums: boolean; bass: boolean; synth: boolean }) {
    this.ensureWebContext();
    if (this.eqFilters.length === EQ_FREQUENCIES.length) {
      // Bass -> 32, 64 Hz | Drums -> 125, 250 Hz | Vocals -> 500, 1k, 2k Hz | Synth -> 4k, 8k, 16k Hz
      const next = [
        stems.bass ? this.eqState.bands[0] : -18,
        stems.bass ? this.eqState.bands[1] : -18,
        stems.drums ? this.eqState.bands[2] : -15,
        stems.drums ? this.eqState.bands[3] : -15,
        stems.vocals ? this.eqState.bands[4] : -18,
        stems.vocals ? this.eqState.bands[5] : -18,
        stems.vocals ? this.eqState.bands[6] : -16,
        stems.synth ? this.eqState.bands[7] : -16,
        stems.synth ? this.eqState.bands[8] : -16,
        stems.synth ? this.eqState.bands[9] : -16,
      ];
      this.eqFilters.forEach((f, idx) => {
        f.gain.value = next[idx];
      });
    }
  }

  /** One-tap DJ Build-Up -> Drop resonant filter sweep */
  public triggerDropBuildUp() {
    const ctx = this.ensureWebContext();
    if (!ctx || !this.fxFilter) return;
    const now = ctx.currentTime;
    this.fxFilter.frequency.cancelScheduledValues(now);
    this.fxFilter.Q.cancelScheduledValues(now);
    this.fxFilter.frequency.setValueAtTime(16000, now);
    this.fxFilter.frequency.exponentialRampToValueAtTime(520, now + 1.4);
    this.fxFilter.Q.setValueAtTime(1.2, now);
    this.fxFilter.Q.linearRampToValueAtTime(10.5, now + 1.4);
    // Drop slam back to full spectrum!
    this.fxFilter.frequency.setValueAtTime(18000, now + 1.55);
    this.fxFilter.Q.setValueAtTime(1.1, now + 1.55);
  }

  public setXyFx(xNorm: number, yNorm: number) {
    const ctx = this.ensureWebContext();
    if (!ctx || !this.fxFilter) return;
    const freq = 300 * Math.pow(60, Math.max(0, Math.min(1, xNorm)));
    const q = 0.8 + Math.max(0, Math.min(1, yNorm)) * 12;
    this.fxFilter.frequency.setTargetAtTime(freq, ctx.currentTime, 0.03);
    this.fxFilter.Q.setTargetAtTime(q, ctx.currentTime, 0.03);
  }

  /** Crisp Musician Metronome Click */
  public triggerMetronomeTick(accent = false) {
    const ctx = this.ensureWebContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 1320 : 880, now);
    env.gain.setValueAtTime(accent ? 0.35 : 0.2, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  /** Pure Chromatic Reference Note Tone (for Guitar / Vocal Tuner) */
  public playTunerReferenceTone(freqHz: number) {
    const ctx = this.ensureWebContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freqHz, now);
    env.gain.setValueAtTime(0.24, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.15);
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
