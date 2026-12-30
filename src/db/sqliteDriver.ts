import type { Artist, LyricLine, Playlist, PodcastShow, Track } from '../types';

export interface DownloadedMediaRecord {
  trackId: string;
  localUri: string;
  sizeBytes: number;
  keepForever: boolean;
  downloadedAt: string;
}

export interface SonixDatabaseDriver {
  init(): Promise<void>;
  getPlaylists(): Promise<Playlist[]>;
  upsertPlaylist(playlist: Playlist): Promise<void>;
  deletePlaylist(playlistId: string): Promise<void>;
  setPlaylistTracks(playlistId: string, trackIds: string[]): Promise<void>;

  getFollowedArtists(): Promise<Artist[]>;
  upsertFollowedArtist(artist: Artist): Promise<void>;
  removeFollowedArtist(artistId: string): Promise<void>;

  getFollowedPodcasts(): Promise<PodcastShow[]>;
  upsertFollowedPodcast(podcast: PodcastShow): Promise<void>;
  removeFollowedPodcast(podcastId: string): Promise<void>;

  getCachedTracks(): Promise<Track[]>;
  upsertCachedTracks(tracks: Track[]): Promise<void>;

  getCachedLyrics(trackKey: string): Promise<LyricLine[] | null>;
  saveCachedLyrics(trackKey: string, lines: LyricLine[]): Promise<void>;

  getDownloads(): Promise<DownloadedMediaRecord[]>;
  saveDownload(rec: DownloadedMediaRecord): Promise<void>;
  deleteDownload(trackId: string): Promise<void>;

  getKV(key: string): Promise<string | null>;
  setKV(key: string, value: string): Promise<void>;
}

// Default in-memory/AsyncStorage driver for Node/SSR fallback; Metro loads .native.ts on Android/iOS and .web.ts on Web.
const memoryKv = new Map<string, string>();
const memoryPlaylists = new Map<string, Playlist>();
const memoryArtists = new Map<string, Artist>();
const memoryPodcasts = new Map<string, PodcastShow>();
const memoryTracks = new Map<string, Track>();
const memoryLyrics = new Map<string, LyricLine[]>();
const memoryDownloads = new Map<string, DownloadedMediaRecord>();

export const sqliteDriver: SonixDatabaseDriver = {
  async init() {},
  async getPlaylists() {
    return Array.from(memoryPlaylists.values());
  },
  async upsertPlaylist(p) {
    memoryPlaylists.set(p.id, p);
  },
  async deletePlaylist(id) {
    memoryPlaylists.delete(id);
  },
  async setPlaylistTracks(playlistId, trackIds) {
    const existing = memoryPlaylists.get(playlistId);
    if (existing) memoryPlaylists.set(playlistId, { ...existing, trackIds });
  },
  async getFollowedArtists() {
    return Array.from(memoryArtists.values());
  },
  async upsertFollowedArtist(a) {
    memoryArtists.set(a.id, a);
  },
  async removeFollowedArtist(id) {
    memoryArtists.delete(id);
  },
  async getFollowedPodcasts() {
    return Array.from(memoryPodcasts.values());
  },
  async upsertFollowedPodcast(p) {
    memoryPodcasts.set(p.id, p);
  },
  async removeFollowedPodcast(id) {
    memoryPodcasts.delete(id);
  },
  async getCachedTracks() {
    return Array.from(memoryTracks.values());
  },
  async upsertCachedTracks(list) {
    list.forEach((t) => memoryTracks.set(t.id, t));
  },
  async getCachedLyrics(key) {
    return memoryLyrics.get(key) ?? null;
  },
  async saveCachedLyrics(key, lines) {
    memoryLyrics.set(key, lines);
  },
  async getDownloads() {
    return Array.from(memoryDownloads.values());
  },
  async saveDownload(rec) {
    memoryDownloads.set(rec.trackId, rec);
  },
  async deleteDownload(trackId) {
    memoryDownloads.delete(trackId);
  },
  async getKV(key) {
    return memoryKv.get(key) ?? null;
  },
  async setKV(key, val) {
    memoryKv.set(key, val);
  },
};
