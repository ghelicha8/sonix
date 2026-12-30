import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Artist, LyricLine, Playlist, PodcastShow, Track } from '../types';
import type { DownloadedMediaRecord, SonixDatabaseDriver } from './sqliteDriver';

const PREFIX = 'sonix.sqlmirror.v2.';

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeJson<T>(key: string, value: T): Promise<void> {
  try {
    await AsyncStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

export const sqliteDriver: SonixDatabaseDriver = {
  async init() {},

  async getPlaylists() {
    return readJson<Playlist[]>('playlists', []);
  },
  async upsertPlaylist(p) {
    const list = await readJson<Playlist[]>('playlists', []);
    const next = [p, ...list.filter((x) => x.id !== p.id)];
    await writeJson('playlists', next);
  },
  async deletePlaylist(playlistId) {
    const list = await readJson<Playlist[]>('playlists', []);
    await writeJson('playlists', list.filter((x) => x.id !== playlistId));
  },
  async setPlaylistTracks(playlistId, trackIds) {
    const list = await readJson<Playlist[]>('playlists', []);
    const next = list.map((p) => (p.id === playlistId ? { ...p, trackIds } : p));
    await writeJson('playlists', next);
  },

  async getFollowedArtists() {
    return readJson<Artist[]>('followed_artists', []);
  },
  async upsertFollowedArtist(artist) {
    const list = await readJson<Artist[]>('followed_artists', []);
    await writeJson('followed_artists', [{ ...artist, followed: true }, ...list.filter((x) => x.id !== artist.id)]);
  },
  async removeFollowedArtist(artistId) {
    const list = await readJson<Artist[]>('followed_artists', []);
    await writeJson('followed_artists', list.filter((x) => x.id !== artistId));
  },

  async getFollowedPodcasts() {
    return readJson<PodcastShow[]>('followed_podcasts', []);
  },
  async upsertFollowedPodcast(podcast) {
    const list = await readJson<PodcastShow[]>('followed_podcasts', []);
    await writeJson('followed_podcasts', [
      { ...podcast, subscribed: true },
      ...list.filter((x) => x.id !== podcast.id),
    ]);
  },
  async removeFollowedPodcast(podcastId) {
    const list = await readJson<PodcastShow[]>('followed_podcasts', []);
    await writeJson('followed_podcasts', list.filter((x) => x.id !== podcastId));
  },

  async getCachedTracks() {
    return readJson<Track[]>('cached_tracks', []);
  },
  async upsertCachedTracks(incoming) {
    const existing = await readJson<Track[]>('cached_tracks', []);
    const map = new Map<string, Track>();
    for (const t of existing) map.set(t.id, t);
    for (const t of incoming) map.set(t.id, t);
    await writeJson('cached_tracks', Array.from(map.values()).slice(0, 150));
  },

  async getCachedLyrics(trackKey) {
    const dict = await readJson<Record<string, LyricLine[]>>('cached_lyrics', {});
    return dict[trackKey] ?? null;
  },
  async saveCachedLyrics(trackKey, lines) {
    const dict = await readJson<Record<string, LyricLine[]>>('cached_lyrics', {});
    dict[trackKey] = lines;
    await writeJson('cached_lyrics', dict);
  },

  async getDownloads() {
    return readJson<DownloadedMediaRecord[]>('downloaded_media', []);
  },
  async saveDownload(rec) {
    const list = await readJson<DownloadedMediaRecord[]>('downloaded_media', []);
    await writeJson('downloaded_media', [rec, ...list.filter((x) => x.trackId !== rec.trackId)]);
  },
  async deleteDownload(trackId) {
    const list = await readJson<DownloadedMediaRecord[]>('downloaded_media', []);
    await writeJson('downloaded_media', list.filter((x) => x.trackId !== trackId));
  },

  async getKV(key) {
    try {
      return await AsyncStorage.getItem(PREFIX + 'kv.' + key);
    } catch {
      return null;
    }
  },
  async setKV(key, value) {
    try {
      await AsyncStorage.setItem(PREFIX + 'kv.' + key, value);
    } catch {
      // ignore
    }
  },
};
