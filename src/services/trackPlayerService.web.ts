import type { Track } from '../types';

type RemoteControlHandlers = {
  onNext?: () => void;
  onPrevious?: () => void;
};

/**
 * Web platform shim for TrackPlayer service so Metro web bundles never pull
 * native-only `react-native-track-player` / `shaka-player`.
 * Web playback uses HTML5 Audio + navigator.mediaSession directly in `audioEngine.ts`.
 */
export function setTrackPlayerRemoteHandlers(_handlers: RemoteControlHandlers) {
  // Handled by navigator.mediaSession on Web
}

export function registerSonixPlaybackService() {
  // Native Android/iOS only
}

export async function ensureTrackPlayerReady(): Promise<boolean> {
  return false;
}

export async function loadAndPlayTrackPlayerTrack(
  _track: Track,
  _streamUrl: string,
  _playbackRate = 1.0
): Promise<boolean> {
  return false;
}

export function getTrackPlayerRef() {
  return null;
}
