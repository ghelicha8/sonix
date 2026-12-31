import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import type { AudioPlayer, AudioStatus } from 'expo-audio';
import { Platform } from 'react-native';
import type { AudioEqState, Track } from '../types';
import {
  getTrackPlayerRef,
  loadAndPlayTrackPlayerTrack,
  setTrackPlayerRemoteHandlers,
} from './trackPlayerService';

export const EQ_FREQUENCIES = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

export const EQ_PRESETS: Record<AudioEqState['preset'], number[]> = {
  'Crystal Flat': [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  'Deep Bass': [7, 6, 4, 2, 0, -1, 0, 1, 2, 2],
  'Vocal Clarity': [-2, -1, 0, 2, 4, 5, 4, 2, 1, 0],
  'Club DJ': [6, 5, 3, 0, -1, 1, 3, 4, 5, 4],
  'Studio Master': [1, 1, 0, 0, 1, 1, 2, 2, 3, 2],
};

export interface PlaybackStatusEvent {
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  isBuffering: boolean;
  didJustFinish: boolean;
  error?: string | null;
  timedOut?: boolean;
  isPreview?: boolean;
}

type StatusListener = (event: PlaybackStatusEvent) => void;

const STREAM_LOAD_TIMEOUT_MS = 8000;

/**
 * Dual-Platform Real Audio Engine (100% Real Callbacks — ZERO Fake Timers!):
 * - On Android / iOS: Routes ALL playback (Local, Telegram, YouTube direct audio, SoundCloud, Podcasts)
 *   through `react-native-track-player` for full Android Media Notification, Lock Screen,
 *   Samsung Now Bar / Dynamic Island, Bluetooth car, and Wear OS controls (with `expo-audio` fallback
 *   only if TrackPlayer fails to bind).
 * - Strict 8-second stream buffering watchdog emits `timedOut: true` so `SonixStore` automatically
 *   fails over to the next stream source and NEVER hangs on `Loading...`!
 * - On Web: Plays full-length audio via HTMLAudioElement + Web Audio API 10-band EQ + AnalyserNode FFT.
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
  private nativeStatusSub: { remove: () => void } | null = null;
  private nativeConfigured = false;
  private usingTrackPlayer = false;
  private tpSubs: Array<{ remove: () => void }> = [];
  private tpLastPos = 0;
  private tpLastDur = 0;
  private loadTimeoutTimer: ReturnType<typeof setTimeout> | null = null;

  private statusListeners = new Set<StatusListener>();

  private currentTrack: Track | null = null;
  private isPlaying = false;
  private isBuffering = false;
  private hasRealAudioStream = false;
  private isPreviewActive = false;
  private previewStopTimer: ReturnType<typeof setTimeout> | null = null;
  private loadSequence = 0;

  // Extended DSP states
  private vocalRemoverLevel = 0;
  private stereoBalance = 0;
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

  public setRemoteControlHandlers(handlers: { onNext?: () => void; onPrevious?: () => void }) {
    setTrackPlayerRemoteHandlers(handlers);
  }

  public subscribeStatus(fn: StatusListener): () => void {
    this.statusListeners.add(fn);
    return () => this.statusListeners.delete(fn);
  }

  private clearLoadWatchdog() {
    if (this.loadTimeoutTimer) {
      clearTimeout(this.loadTimeoutTimer);
      this.loadTimeoutTimer = null;
    }
  }

  private armLoadWatchdog(seq: number, fallbackDuration: number, isPreview: boolean) {
    this.clearLoadWatchdog();
    this.loadTimeoutTimer = setTimeout(() => {
      if (this.loadSequence !== seq) return;
      if (!this.isPlaying && this.isBuffering) {
        this.stopInternalSources();
        this.emitStatus({
          currentTime: 0,
          duration: fallbackDuration,
          isPlaying: false,
          isBuffering: false,
          didJustFinish: false,
          timedOut: true,
          error: 'Stream source timed out (8s). Switching to next mirror...',
          isPreview,
        });
      }
    }, STREAM_LOAD_TIMEOUT_MS);
  }

  private emitStatus(evt: PlaybackStatusEvent) {
    this.isPlaying = evt.isPlaying;
    this.isBuffering = evt.isBuffering;
    if (evt.isPlaying || evt.error || evt.didJustFinish) {
      this.clearLoadWatchdog();
    }
    this.statusListeners.forEach((fn) => fn(evt));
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
    if (this.usingTrackPlayer) {
      const mod = getTrackPlayerRef();
      if (mod?.default) {
        void mod.default.setRate(rate).catch(() => {});
      }
    }
    if (this.nativePlayer) {
      try {
        this.nativePlayer.setPlaybackRate(rate);
      } catch {
        // ignore
      }
    }
  }

  /**
   * Starts playing a resolved full-length stream URL for `track`.
   * On Android/iOS, routes through `react-native-track-player` for full Notification Shade,
   * Lock Screen, and Samsung Now Bar controls, with strict 8-second load timeout failover.
   */
  public startTrack(track: Track, resolvedAudioUrl?: string, startPositionSec = 0) {
    this.loadSequence += 1;
    const seq = this.loadSequence;
    this.currentTrack = track;
    this.isPreviewActive = false;
    this.stopInternalSources();

    const streamUrl = resolvedAudioUrl || track.localFileUri || track.audioUrl;
    this.hasRealAudioStream = Boolean(streamUrl);

    if (!streamUrl) {
      this.emitStatus({
        currentTime: 0,
        duration: track.durationSec || 0,
        isPlaying: false,
        isBuffering: false,
        didJustFinish: false,
        error: 'No full-length audio stream available. Tap Auto-Heal to try another source.',
      });
      return;
    }

    this.emitStatus({
      currentTime: startPositionSec,
      duration: track.durationSec || 0,
      isPlaying: false,
      isBuffering: true,
      didJustFinish: false,
      error: null,
    });

    this.armLoadWatchdog(seq, track.durationSec || 0, false);

    if (Platform.OS === 'web') {
      this.startWebAudioStream(streamUrl, track.durationSec || 0, seq, false, startPositionSec);
    } else {
      void this.startNativeTrackPlayerOrFallback(track, streamUrl, track.durationSec || 0, seq, false, startPositionSec);
    }
  }

  /**
   * Strictly isolated 15-second Hold-to-Preview player (uses `track.previewUrl` ONLY).
   */
  public playPreviewUrl(url: string, maxSec = 15) {
    if (!url) return;
    this.loadSequence += 1;
    const seq = this.loadSequence;
    this.isPreviewActive = true;
    this.stopInternalSources();
    this.hasRealAudioStream = true;

    this.emitStatus({
      currentTime: 0,
      duration: maxSec,
      isPlaying: false,
      isBuffering: true,
      didJustFinish: false,
      error: null,
      isPreview: true,
    });

    this.armLoadWatchdog(seq, maxSec, true);

    if (Platform.OS === 'web') {
      this.startWebAudioStream(url, maxSec, seq, true, 0);
    } else {
      void this.startExpoAudioFallback(url, maxSec, seq, true, 0);
    }

    this.previewStopTimer = setTimeout(() => {
      if (this.loadSequence === seq && this.isPreviewActive) {
        this.pause();
        this.isPreviewActive = false;
      }
    }, maxSec * 1000);
  }

  private attachTrackPlayerListeners(fallbackDuration: number, seq: number, isPreview: boolean) {
    this.detachTrackPlayerListeners();
    const mod = getTrackPlayerRef();
    if (!mod?.default) return;
    const TrackPlayer = mod.default;
    const { Event, State } = mod;

    const subState = TrackPlayer.addEventListener(Event.PlaybackState, (evt: { state?: string }) => {
      if (!this.usingTrackPlayer || this.loadSequence !== seq) return;
      const st = evt?.state;
      const playing = st === State.Playing;
      const buffering = st === State.Buffering || st === State.Loading;
      const ended = st === State.Ended;
      if (playing) {
        this.clearLoadWatchdog();
      }
      this.emitStatus({
        currentTime: this.tpLastPos,
        duration: this.tpLastDur > 0 ? this.tpLastDur : fallbackDuration,
        isPlaying: playing,
        isBuffering: buffering,
        didJustFinish: ended,
        error: null,
        isPreview,
      });
    });

    const subProgress = TrackPlayer.addEventListener(
      Event.PlaybackProgressUpdated,
      (evt: { position?: number; duration?: number }) => {
        if (!this.usingTrackPlayer || this.loadSequence !== seq) return;
        const pos = typeof evt?.position === 'number' && Number.isFinite(evt.position) ? evt.position : 0;
        const dur =
          typeof evt?.duration === 'number' && Number.isFinite(evt.duration) && evt.duration > 0
            ? evt.duration
            : fallbackDuration;
        this.tpLastPos = pos;
        this.tpLastDur = dur;
        this.emitStatus({
          currentTime: pos,
          duration: dur,
          isPlaying: this.isPlaying || pos > 0,
          isBuffering: false,
          didJustFinish: false,
          error: null,
          isPreview,
        });
      }
    );

    const subEnded = TrackPlayer.addEventListener(Event.PlaybackQueueEnded, () => {
      if (!this.usingTrackPlayer || this.loadSequence !== seq) return;
      const dur = this.tpLastDur > 0 ? this.tpLastDur : fallbackDuration;
      this.emitStatus({
        currentTime: dur,
        duration: dur,
        isPlaying: false,
        isBuffering: false,
        didJustFinish: true,
        error: null,
        isPreview,
      });
    });

    const subError = TrackPlayer.addEventListener(Event.PlaybackError, (evt: { message?: string; code?: string }) => {
      if (!this.usingTrackPlayer || this.loadSequence !== seq) return;
      this.emitStatus({
        currentTime: 0,
        duration: fallbackDuration,
        isPlaying: false,
        isBuffering: false,
        didJustFinish: false,
        timedOut: true,
        error: `Stream error (${evt?.message || evt?.code || 'unreachable'}). Auto-switching source...`,
        isPreview,
      });
    });

    this.tpSubs = [subState, subProgress, subEnded, subError];
  }

  private detachTrackPlayerListeners() {
    for (const sub of this.tpSubs) {
      try {
        sub.remove();
      } catch {
        // ignore
      }
    }
    this.tpSubs = [];
  }

  private async startNativeTrackPlayerOrFallback(
    track: Track,
    url: string,
    fallbackDuration: number,
    seq: number,
    isPreview: boolean,
    startPositionSec: number
  ) {
    try {
      this.tpLastPos = startPositionSec;
      this.tpLastDur = fallbackDuration;
      this.usingTrackPlayer = true;
      this.attachTrackPlayerListeners(fallbackDuration, seq, isPreview);

      const ok = await loadAndPlayTrackPlayerTrack(track, url, this.getEffectivePlaybackRate());
      if (this.loadSequence !== seq) return;
      if (ok) {
        if (startPositionSec > 1) {
          const mod = getTrackPlayerRef();
          if (mod?.default) {
            void mod.default.seekTo(startPositionSec).catch(() => {});
          }
        }
        return;
      }
    } catch {
      // Fall through gracefully to expo-audio if TrackPlayer cannot bind
    }

    this.usingTrackPlayer = false;
    this.detachTrackPlayerListeners();
    if (this.loadSequence !== seq) return;
    await this.startExpoAudioFallback(url, fallbackDuration, seq, isPreview, startPositionSec);
  }

  private attachWebAudioListeners(
    audio: HTMLAudioElement,
    fallbackDuration: number,
    seq: number,
    isPreview: boolean,
    allowNoCorsRetry: boolean,
    startPositionSec: number
  ) {
    const getDur = () =>
      Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : fallbackDuration;

    let seekApplied = startPositionSec <= 1;

    audio.onloadedmetadata = () => {
      if (this.htmlAudio !== audio || this.loadSequence !== seq) return;
      if (!seekApplied && startPositionSec > 1) {
        seekApplied = true;
        try {
          audio.currentTime = startPositionSec;
        } catch {
          // ignore
        }
      }
    };

    audio.onloadstart = () => {
      if (this.htmlAudio !== audio || this.loadSequence !== seq) return;
      this.emitStatus({
        currentTime: audio.currentTime || startPositionSec,
        duration: getDur(),
        isPlaying: false,
        isBuffering: true,
        didJustFinish: false,
        error: null,
        isPreview,
      });
    };

    audio.onwaiting = () => {
      if (this.htmlAudio !== audio || this.loadSequence !== seq) return;
      this.emitStatus({
        currentTime: audio.currentTime || 0,
        duration: getDur(),
        isPlaying: !audio.paused,
        isBuffering: true,
        didJustFinish: false,
        error: null,
        isPreview,
      });
    };

    audio.onplaying = () => {
      if (this.htmlAudio !== audio || this.loadSequence !== seq) return;
      this.emitStatus({
        currentTime: audio.currentTime || 0,
        duration: getDur(),
        isPlaying: true,
        isBuffering: false,
        didJustFinish: false,
        error: null,
        isPreview,
      });
    };

    audio.ontimeupdate = () => {
      if (this.htmlAudio !== audio || this.loadSequence !== seq) return;
      this.emitStatus({
        currentTime: audio.currentTime || 0,
        duration: getDur(),
        isPlaying: !audio.paused,
        isBuffering: false,
        didJustFinish: false,
        error: null,
        isPreview,
      });
    };

    audio.onpause = () => {
      if (this.htmlAudio !== audio || this.loadSequence !== seq) return;
      if (audio.ended) return;
      this.emitStatus({
        currentTime: audio.currentTime || 0,
        duration: getDur(),
        isPlaying: false,
        isBuffering: false,
        didJustFinish: false,
        error: null,
        isPreview,
      });
    };

    audio.onended = () => {
      if (this.htmlAudio !== audio || this.loadSequence !== seq) return;
      this.emitStatus({
        currentTime: getDur(),
        duration: getDur(),
        isPlaying: false,
        isBuffering: false,
        didJustFinish: true,
        error: null,
        isPreview,
      });
    };

    audio.onerror = () => {
      if (this.htmlAudio !== audio || this.loadSequence !== seq) return;
      if (allowNoCorsRetry && audio.crossOrigin) {
        const src = audio.src;
        this.stopInternalSources();
        const plain = new Audio();
        plain.preload = 'auto';
        plain.src = src;
        plain.playbackRate = this.getEffectivePlaybackRate();
        this.htmlAudio = plain;
        this.attachWebAudioListeners(plain, fallbackDuration, seq, isPreview, false, startPositionSec);
        void plain.play().catch((err) => {
          if (this.htmlAudio !== plain || this.loadSequence !== seq) return;
          this.emitStatus({
            currentTime: 0,
            duration: fallbackDuration,
            isPlaying: false,
            isBuffering: false,
            didJustFinish: false,
            timedOut: true,
            error: `Stream failed to load (${err instanceof Error ? err.message : 'Network/CORS error'}).`,
            isPreview,
          });
        });
        return;
      }
      this.emitStatus({
        currentTime: 0,
        duration: fallbackDuration,
        isPlaying: false,
        isBuffering: false,
        didJustFinish: false,
        timedOut: true,
        error: 'Audio stream could not be played. Tap Auto-Heal to switch source.',
        isPreview,
      });
    };
  }

  private startWebAudioStream(
    url: string,
    fallbackDuration: number,
    seq: number,
    isPreview: boolean,
    startPositionSec: number
  ) {
    if (typeof Audio === 'undefined') return;
    const ctx = this.ensureWebContext();

    const audio = new Audio();
    audio.crossOrigin = 'anonymous';
    audio.preload = 'auto';
    audio.src = url;
    audio.playbackRate = this.getEffectivePlaybackRate();
    this.htmlAudio = audio;

    this.attachWebAudioListeners(audio, fallbackDuration, seq, isPreview, true, startPositionSec);

    if (ctx && this.masterGain) {
      try {
        this.mediaSource = ctx.createMediaElementSource(audio);
        this.mediaSource.connect(this.masterGain);
      } catch {
        this.mediaSource = null;
      }
    }

    audio.play().catch((err) => {
      if (this.htmlAudio !== audio || this.loadSequence !== seq) return;
      if (audio.crossOrigin) {
        this.stopInternalSources();
        const fallbackAudio = new Audio();
        fallbackAudio.preload = 'auto';
        fallbackAudio.src = url;
        fallbackAudio.playbackRate = this.getEffectivePlaybackRate();
        this.htmlAudio = fallbackAudio;
        this.attachWebAudioListeners(fallbackAudio, fallbackDuration, seq, isPreview, false, startPositionSec);
        void fallbackAudio.play().catch((innerErr) => {
          if (this.htmlAudio !== fallbackAudio || this.loadSequence !== seq) return;
          const isAutoplay =
            innerErr instanceof Error && /notallowed|gesture|autoplay/i.test(innerErr.message);
          this.emitStatus({
            currentTime: 0,
            duration: fallbackDuration,
            isPlaying: false,
            isBuffering: false,
            didJustFinish: false,
            timedOut: !isAutoplay,
            error: isAutoplay
              ? 'Tap Play to start audio (browser autoplay protection).'
              : 'Audio stream failed to start. Tap Auto-Heal to switch source.',
            isPreview,
          });
        });
      } else {
        const isAutoplay = err instanceof Error && /notallowed|gesture|autoplay/i.test(err.message);
        this.emitStatus({
          currentTime: 0,
          duration: fallbackDuration,
          isPlaying: false,
          isBuffering: false,
          didJustFinish: false,
          timedOut: !isAutoplay,
          error: isAutoplay
            ? 'Tap Play to start audio (browser autoplay protection).'
            : 'Audio stream failed to start. Tap Auto-Heal to switch source.',
          isPreview,
        });
      }
    });
  }

  private async startExpoAudioFallback(
    url: string,
    fallbackDuration: number,
    seq: number,
    isPreview: boolean,
    startPositionSec: number
  ) {
    await this.ensureNativeAudioMode();
    if (this.loadSequence !== seq) return;

    try {
      const player = createAudioPlayer({ uri: url }, { updateInterval: 250 });
      this.nativePlayer = player;
      let soughtInitial = startPositionSec <= 1;

      this.nativeStatusSub = player.addListener('playbackStatusUpdate', (status: AudioStatus) => {
        if (this.nativePlayer !== player || this.loadSequence !== seq) return;
        if (!soughtInitial && status.isLoaded && startPositionSec > 1) {
          soughtInitial = true;
          try {
            void player.seekTo(startPositionSec);
          } catch {
            // ignore
          }
        }
        const dur =
          typeof status.duration === 'number' && Number.isFinite(status.duration) && status.duration > 0
            ? status.duration
            : fallbackDuration;
        const pos =
          typeof status.currentTime === 'number' && Number.isFinite(status.currentTime)
            ? status.currentTime
            : 0;
        const buffering = Boolean(status.isBuffering || (!status.isLoaded && !status.didJustFinish));

        this.emitStatus({
          currentTime: pos,
          duration: dur,
          isPlaying: Boolean(status.playing),
          isBuffering: buffering,
          didJustFinish: Boolean(status.didJustFinish),
          error: null,
          isPreview,
        });
      });

      try {
        player.setPlaybackRate(this.getEffectivePlaybackRate());
      } catch {
        // ignore rate failure prior to load
      }
      player.play();
    } catch (err) {
      if (this.loadSequence !== seq) return;
      this.nativePlayer = null;
      this.emitStatus({
        currentTime: 0,
        duration: fallbackDuration,
        isPlaying: false,
        isBuffering: false,
        didJustFinish: false,
        timedOut: true,
        error: `Native audio failed: ${err instanceof Error ? err.message : 'Stream unreachable'}`,
        isPreview,
      });
    }
  }

  public pause() {
    this.clearLoadWatchdog();
    this.isPlaying = false;
    this.isBuffering = false;
    if (this.previewStopTimer) {
      clearTimeout(this.previewStopTimer);
      this.previewStopTimer = null;
    }
    if (this.htmlAudio) {
      try {
        this.htmlAudio.pause();
      } catch {
        // ignore
      }
    }
    if (this.usingTrackPlayer) {
      const mod = getTrackPlayerRef();
      if (mod?.default) {
        void mod.default.pause().catch(() => {});
      }
    }
    if (this.nativePlayer) {
      try {
        this.nativePlayer.pause();
      } catch {
        // ignore
      }
    }
    const snap = this.getCurrentNativeTime();
    this.emitStatus({
      currentTime: snap?.currentTime ?? 0,
      duration: snap?.duration ?? this.currentTrack?.durationSec ?? 0,
      isPlaying: false,
      isBuffering: false,
      didJustFinish: false,
      error: null,
    });
  }

  public resume() {
    if (!this.currentTrack) return;
    if (Platform.OS === 'web') {
      this.ensureWebContext();
      if (this.htmlAudio && this.htmlAudio.src) {
        void this.htmlAudio.play().catch(() => {
          this.emitStatus({
            currentTime: this.htmlAudio?.currentTime || 0,
            duration: this.currentTrack?.durationSec || 0,
            isPlaying: false,
            isBuffering: false,
            didJustFinish: false,
            error: 'Tap Play again or use Auto-Heal to reload stream.',
          });
        });
        return;
      }
    } else if (this.usingTrackPlayer) {
      const mod = getTrackPlayerRef();
      if (mod?.default) {
        void mod.default.play().catch(() => {
          if (this.currentTrack) this.startTrack(this.currentTrack);
        });
        return;
      }
    } else if (this.nativePlayer) {
      try {
        this.nativePlayer.play();
        return;
      } catch {
        // fall through to full restart below
      }
    }
    this.startTrack(this.currentTrack);
  }

  public stop() {
    this.loadSequence += 1;
    this.clearLoadWatchdog();
    this.stopInternalSources();
    this.emitStatus({
      currentTime: 0,
      duration: this.currentTrack?.durationSec || 0,
      isPlaying: false,
      isBuffering: false,
      didJustFinish: false,
      error: null,
    });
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
    if (this.usingTrackPlayer) {
      this.tpLastPos = safeSec;
      const mod = getTrackPlayerRef();
      if (mod?.default) {
        void mod.default.seekTo(safeSec).catch(() => {});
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
            : this.currentTrack?.durationSec || 0,
      };
    }
    if (this.usingTrackPlayer) {
      return {
        currentTime: this.tpLastPos,
        duration: this.tpLastDur > 0 ? this.tpLastDur : this.currentTrack?.durationSec || 0,
      };
    }
    if (this.nativePlayer && typeof this.nativePlayer.currentTime === 'number') {
      return {
        currentTime: this.nativePlayer.currentTime,
        duration:
          this.nativePlayer.duration > 0
            ? this.nativePlayer.duration
            : this.currentTrack?.durationSec || 0,
      };
    }
    return null;
  }

  public isUsingRealStream(): boolean {
    return this.hasRealAudioStream;
  }

  public isCurrentlyBuffering(): boolean {
    return this.isBuffering;
  }

  private stopInternalSources() {
    this.clearLoadWatchdog();
    if (this.previewStopTimer) {
      clearTimeout(this.previewStopTimer);
      this.previewStopTimer = null;
    }
    if (this.htmlAudio) {
      try {
        this.htmlAudio.pause();
        this.htmlAudio.onloadedmetadata = null;
        this.htmlAudio.onloadstart = null;
        this.htmlAudio.onwaiting = null;
        this.htmlAudio.onplaying = null;
        this.htmlAudio.ontimeupdate = null;
        this.htmlAudio.onpause = null;
        this.htmlAudio.onended = null;
        this.htmlAudio.onerror = null;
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
    if (this.usingTrackPlayer) {
      this.detachTrackPlayerListeners();
      const mod = getTrackPlayerRef();
      if (mod?.default) {
        void mod.default.pause().catch(() => {});
      }
      this.usingTrackPlayer = false;
    }
    if (this.nativeStatusSub) {
      try {
        this.nativeStatusSub.remove();
      } catch {
        // ignore
      }
      this.nativeStatusSub = null;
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

  public setStemLevels(stems: { vocals: boolean; drums: boolean; bass: boolean; synth: boolean }) {
    this.ensureWebContext();
    if (this.eqFilters.length === EQ_FREQUENCIES.length) {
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
