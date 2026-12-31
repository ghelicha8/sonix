import { Platform } from 'react-native';
import type { Track } from '../types';

type RemoteControlHandlers = {
  onNext?: () => void;
  onPrevious?: () => void;
};

let remoteHandlers: RemoteControlHandlers = {};
let isServiceRegistered = false;
let isPlayerInitialized = false;
let initPromise: Promise<boolean> | null = null;

// Lazy runtime require so Web / Node verification never imports native TrackPlayer/shaka-player
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getTrackPlayerModule(): any | null {
  if (Platform.OS === 'web') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('react-native-track-player');
  } catch {
    return null;
  }
}

export function setTrackPlayerRemoteHandlers(handlers: RemoteControlHandlers) {
  remoteHandlers = handlers;
}

/**
 * Registers the headless Android/iOS background MediaSession PlaybackService.
 * Connects Notification Shade, Lock Screen, Samsung Now Bar, Bluetooth cars, and Wear OS controls!
 */
export function registerSonixPlaybackService() {
  if (Platform.OS === 'web' || isServiceRegistered) return;
  const mod = getTrackPlayerModule();
  if (!mod?.default) return;
  const TrackPlayer = mod.default;
  const { Event } = mod;

  isServiceRegistered = true;
  TrackPlayer.registerPlaybackService(() => async () => {
    TrackPlayer.addEventListener(Event.RemotePlay, () => {
      void TrackPlayer.play();
    });

    TrackPlayer.addEventListener(Event.RemotePause, () => {
      void TrackPlayer.pause();
    });

    TrackPlayer.addEventListener(Event.RemoteStop, () => {
      void TrackPlayer.pause();
    });

    TrackPlayer.addEventListener(Event.RemoteNext, () => {
      if (remoteHandlers.onNext) {
        remoteHandlers.onNext();
      } else {
        void TrackPlayer.skipToNext().catch(() => {});
      }
    });

    TrackPlayer.addEventListener(Event.RemotePrevious, () => {
      if (remoteHandlers.onPrevious) {
        remoteHandlers.onPrevious();
      } else {
        void TrackPlayer.skipToPrevious().catch(() => {});
      }
    });

    TrackPlayer.addEventListener(Event.RemoteSeek, (event: { position?: number }) => {
      if (typeof event?.position === 'number') {
        void TrackPlayer.seekTo(Math.max(0, event.position));
      }
    });

    TrackPlayer.addEventListener(Event.RemoteJumpForward, async (event: { interval?: number }) => {
      try {
        const progress = await TrackPlayer.getProgress();
        const delta = event?.interval || 10;
        await TrackPlayer.seekTo(progress.position + delta);
      } catch {
        // ignore seek race
      }
    });

    TrackPlayer.addEventListener(Event.RemoteJumpBackward, async (event: { interval?: number }) => {
      try {
        const progress = await TrackPlayer.getProgress();
        const delta = event?.interval || 10;
        await TrackPlayer.seekTo(Math.max(0, progress.position - delta));
      } catch {
        // ignore seek race
      }
    });

    TrackPlayer.addEventListener(
      Event.RemoteDuck,
      async (event: { paused?: boolean; permanent?: boolean }) => {
        try {
          if (event?.permanent || event?.paused) {
            await TrackPlayer.pause();
          } else {
            await TrackPlayer.play();
          }
        } catch {
          // ignore duck race
        }
      }
    );
  });
}

/**
 * Initializes `react-native-track-player` with full Android MediaSession options,
 * Samsung Now Bar / Lock Screen notification capabilities, and ContinuePlayback behavior.
 */
export async function ensureTrackPlayerReady(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  if (isPlayerInitialized) return true;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const mod = getTrackPlayerModule();
    if (!mod?.default) return false;
    const TrackPlayer = mod.default;
    const {
      AndroidAudioContentType,
      AppKilledPlaybackBehavior,
      Capability,
    } = mod;

    try {
      try {
        await TrackPlayer.setupPlayer({
          autoHandleInterruptions: true,
          androidAudioContentType: AndroidAudioContentType?.Music,
          waitForBuffer: true,
        });
      } catch (setupErr) {
        const msg = setupErr instanceof Error ? setupErr.message : String(setupErr);
        // Ignore "already initialized" across fast refresh
        if (!/already been initialized/i.test(msg)) {
          throw setupErr;
        }
      }

      const fullCaps = [
        Capability.Play,
        Capability.Pause,
        Capability.SkipToNext,
        Capability.SkipToPrevious,
        Capability.SeekTo,
        Capability.JumpForward,
        Capability.JumpBackward,
        Capability.Stop,
      ].filter((c) => c !== undefined);

      const compactCaps = [
        Capability.Play,
        Capability.Pause,
        Capability.SkipToNext,
        Capability.SkipToPrevious,
      ].filter((c) => c !== undefined);

      await TrackPlayer.updateOptions({
        android: {
          appKilledPlaybackBehavior:
            AppKilledPlaybackBehavior?.ContinuePlayback ?? 'continue-playback',
          alwaysPauseOnInterruption: false,
        },
        progressUpdateEventInterval: 0.5,
        forwardJumpInterval: 10,
        backwardJumpInterval: 10,
        capabilities: fullCaps,
        notificationCapabilities: fullCaps,
        compactCapabilities: compactCaps,
      });

      isPlayerInitialized = true;
      return true;
    } catch {
      initPromise = null;
      return false;
    }
  })();

  return initPromise;
}

export async function loadAndPlayTrackPlayerTrack(
  track: Track,
  streamUrl: string,
  playbackRate = 1.0
): Promise<boolean> {
  const ready = await ensureTrackPlayerReady();
  if (!ready) return false;
  const mod = getTrackPlayerModule();
  if (!mod?.default) return false;
  const TrackPlayer = mod.default;
  const { TrackType } = mod;

  const isHls = /\.m3u8(\?|$)/i.test(streamUrl) || streamUrl.includes('/playlist.m3u8');
  const artwork =
    track.coverImage && /^https?:|^file:|^content:/i.test(track.coverImage)
      ? track.coverImage
      : undefined;

  await TrackPlayer.reset();
  await TrackPlayer.add({
    id: track.id,
    url: streamUrl,
    title: track.title || 'Sonix Audio',
    artist: track.artistName || 'Unknown Artist',
    album: track.album || 'Sonix',
    artwork,
    duration: track.durationSec > 0 ? track.durationSec : undefined,
    type: isHls ? TrackType?.HLS : TrackType?.Default,
    userAgent:
      'Mozilla/5.0 (Linux; Android 14; SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.200 Mobile Safari/537.36',
  });

  if (playbackRate !== 1.0) {
    try {
      await TrackPlayer.setRate(playbackRate);
    } catch {
      // ignore rate error prior to ready
    }
  }

  await TrackPlayer.play();
  return true;
}

export function getTrackPlayerRef() {
  return getTrackPlayerModule();
}
