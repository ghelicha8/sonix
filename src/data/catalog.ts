import type { Artist, NotificationItem, Playlist, SyncedDevice, Track } from '../types';

/**
 * ZERO-MOCK CATALOG:
 * All tracks, artists, podcasts, lyrics, and proxy nodes are populated 100% live from
 * real external APIs (YouTube Music, Spotify/iTunes, SoundCloud/Audius, Castbox RSS, LRCLIB, GitHub)
 * and persisted in the local SQLite database (`sonix_real_v2.db`).
 */
export const INITIAL_TRACKS: Track[] = [];
export const INITIAL_ARTISTS: Artist[] = [];
export const INITIAL_PLAYLISTS: Playlist[] = [];
export const INITIAL_NOTIFICATIONS: NotificationItem[] = [];

export const INITIAL_SYNCED_DEVICES: SyncedDevice[] = [
  {
    id: 'dev-this-device',
    name: 'This Device (Sonix v2.1.0)',
    formFactor: 'phone',
    androidVersion: 'Android 14–16',
    ipAddress: '127.0.0.1',
    connected: true,
    eqProfile: 'Crystal Flat',
    dpiDensity: 'comfortable',
    refreshCapHz: 120,
    lastSeenMs: Date.now(),
  },
];
