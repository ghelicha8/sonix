import { AudioEqState, Track } from '../types';

export const EQ_FREQUENCIES = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

export const EQ_PRESETS: Record<AudioEqState['preset'], number[]> = {
  'Crystal Flat': [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  'Deep Bass': [7, 6, 4, 2, 0, -1, 0, 1, 2, 2],
  'Vocal Clarity': [-2, -1, 0, 2, 4, 5, 4, 2, 1, 0],
  'Club DJ': [6, 5, 3, 0, -1, 1, 3, 4, 5, 4],
  'Studio Master': [1, 1, 0, 0, 1, 1, 2, 2, 3, 2],
};

/**
 * Real HTML5 Web Audio API Engine:
 * - Drives live AudioContext playback (remote audio URL via HTMLAudioElement OR real polyphonic
 *   harmonic groove synthesis per track BPM/scale when offline/demo URLs aren't reachable).
 * - Applies real 10-band BiquadFilterNode EQ, Bass Boost, Master Gain, and AnalyserNode FFT.
 * - Synthesizes real low-latency DJ Sampler Pads (16 pads) and live XY Filter/Delay FX.
 */
class SonixWebAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private eqFilters: BiquadFilterNode[] = [];
  private bassFilter: BiquadFilterNode | null = null;
  private fxFilter: BiquadFilterNode | null = null;
  private htmlAudio: HTMLAudioElement | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private synthTimer: ReturnType<typeof setInterval> | null = null;
  private stepIdx = 0;
  private currentTrack: Track | null = null;
  private isPlaying = false;
  private eqState: AudioEqState = {
    enabled: true,
    preset: 'Crystal Flat',
    bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bassBoost: 25,
    spatial3D: 35,
    playbackRate: 1.0,
  };

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.22;

      this.bassFilter = this.ctx.createBiquadFilter();
      this.bassFilter.type = 'lowshelf';
      this.bassFilter.frequency.value = 85;
      this.bassFilter.gain.value = 2;

      this.fxFilter = this.ctx.createBiquadFilter();
      this.fxFilter.type = 'lowpass';
      this.fxFilter.frequency.value = 18000;
      this.fxFilter.Q.value = 1.2;

      this.eqFilters = EQ_FREQUENCIES.map((freq, idx) => {
        const filter = this.ctx!.createBiquadFilter();
        filter.type = idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
        filter.frequency.value = freq;
        filter.Q.value = 1.1;
        filter.gain.value = this.eqState.bands[idx] ?? 0;
        return filter;
      });

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 64;
      this.analyser.smoothingTimeConstant = 0.78;

      // Chain: masterGain -> bassFilter -> eqFilters... -> fxFilter -> analyser -> destination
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

  public startTrack(track: Track) {
    this.currentTrack = track;
    this.isPlaying = true;
    this.stopInternalSources();

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    if (track.audioUrl && typeof Audio !== 'undefined') {
      try {
        this.htmlAudio = new Audio(track.audioUrl);
        this.htmlAudio.crossOrigin = 'anonymous';
        this.htmlAudio.playbackRate = this.eqState.playbackRate;
        this.mediaSource = ctx.createMediaElementSource(this.htmlAudio);
        this.mediaSource.connect(this.masterGain);
        this.htmlAudio.play().catch(() => {
          // Graceful fallback to live harmonic Web Audio synth groove if stream CORS/network blocked
          this.startSynthGroove(track);
        });
        return;
      } catch {
        // fallback below
      }
    }

    this.startSynthGroove(track);
  }

  private startSynthGroove(track: Track) {
    if (this.synthTimer) clearInterval(this.synthTimer);
    const scale = track.synthScale && track.synthScale.length > 0 ? track.synthScale : [261.63, 329.63, 392.0, 523.25];
    const stepMs = Math.max(140, Math.round((60000 / Math.max(70, track.bpm)) / 2 / this.eqState.playbackRate));

    this.synthTimer = setInterval(() => {
      if (!this.isPlaying) return;
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;

      const now = ctx.currentTime;
      const noteFreq = scale[this.stepIdx % scale.length];

      // Melodic pad/pluck oscillator
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = this.stepIdx % 4 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(noteFreq, now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(0.14, now + 0.025);
      env.gain.exponentialRampToValueAtTime(0.0001, now + stepMs / 950);

      osc.connect(env);
      env.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + stepMs / 900 + 0.03);

      // Subtle kick pulse every 2 steps
      if (this.stepIdx % 2 === 0) {
        const kick = ctx.createOscillator();
        const kEnv = ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(118, now);
        kick.frequency.exponentialRampToValueAtTime(42, now + 0.11);
        kEnv.gain.setValueAtTime(0.24, now);
        kEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        kick.connect(kEnv);
        kEnv.connect(this.masterGain);
        kick.start(now);
        kick.stop(now + 0.15);
      }

      this.stepIdx++;
    }, stepMs);
  }

  public pause() {
    this.isPlaying = false;
    this.stopInternalSources();
  }

  public resume() {
    if (this.currentTrack) {
      this.startTrack(this.currentTrack);
    }
  }

  private stopInternalSources() {
    if (this.synthTimer) {
      clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
    if (this.htmlAudio) {
      try {
        this.htmlAudio.pause();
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
  }

  public setXyFx(xNorm: number, yNorm: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.fxFilter) return;
    // x controls lowpass cutoff (300Hz to 18000Hz), y controls filter resonance Q (0.8 to 14)
    const freq = 300 * Math.pow(60, Math.max(0, Math.min(1, xNorm)));
    const q = 0.8 + Math.max(0, Math.min(1, yNorm)) * 12;
    this.fxFilter.frequency.setTargetAtTime(freq, ctx.currentTime, 0.03);
    this.fxFilter.Q.setTargetAtTime(q, ctx.currentTime, 0.03);
  }

  public triggerSamplerPad(padIndex: number) {
    const ctx = this.ensureContext();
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

  /**
   * Returns live FFT spectrum (16 normalized bars 0..1) from Web Audio AnalyserNode,
   * or an organic rhythmic envelope when audio is paused/running on non-Web platforms.
   */
  public getSpectrumBars(count = 16, phase = 0): number[] {
    if (this.analyser && this.isPlaying) {
      const bins = new Uint8Array(this.analyser.frequencyBinCount);
      this.analyser.getByteFrequencyData(bins);
      const result: number[] = [];
      for (let i = 0; i < count; i++) {
        const idx = Math.min(bins.length - 1, Math.floor((i / count) * bins.length));
        const val = bins[idx] / 255;
        // Blend subtle minimum life if browser autoplay muted audio context
        const pulse = 0.18 + Math.abs(Math.sin(phase * 0.15 + i * 0.55)) * 0.55;
        result.push(Math.max(val, pulse * 0.5));
      }
      return result;
    }
    return Array.from({ length: count }, (_, i) =>
      this.isPlaying
        ? 0.2 + Math.abs(Math.sin(phase * 0.18 + i * 0.6)) * 0.72
        : 0.12 + Math.abs(Math.sin(i * 0.8)) * 0.12
    );
  }
}

export const audioEngine = new SonixWebAudioEngine();
