import * as SQLite from 'expo-sqlite';
import type { Artist, LyricLine, Playlist, PodcastShow, Track } from '../types';
import type { DownloadedMediaRecord, SonixDatabaseDriver } from './sqliteDriver';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;
let initialized = false;

async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync('sonix_real_v2.db');
  }
  const db = await dbPromise;
  if (!initialized) {
    initialized = true;
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS playlists (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        description TEXT DEFAULT '',
        cover_color TEXT DEFAULT '#0EA5E9',
        cover_image TEXT,
        is_time_capsule INTEGER DEFAULT 0,
        unlock_date TEXT,
        pinned INTEGER DEFAULT 0,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS playlist_tracks (
        playlist_id TEXT NOT NULL,
        track_id TEXT NOT NULL,
        position INTEGER NOT NULL,
        added_at TEXT NOT NULL,
        PRIMARY KEY (playlist_id, track_id)
      );
      CREATE TABLE IF NOT EXISTS followed_artists (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        platform TEXT NOT NULL,
        json_data TEXT NOT NULL,
        followed_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS followed_podcasts (
        id TEXT PRIMARY KEY NOT NULL,
        title TEXT NOT NULL,
        author TEXT NOT NULL,
        feed_url TEXT NOT NULL,
        json_data TEXT NOT NULL,
        subscribed_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS cached_tracks (
        id TEXT PRIMARY KEY NOT NULL,
        json_data TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS cached_lyrics (
        track_key TEXT PRIMARY KEY NOT NULL,
        json_data TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS downloaded_media (
        track_id TEXT PRIMARY KEY NOT NULL,
        local_uri TEXT NOT NULL,
        size_bytes INTEGER DEFAULT 0,
        keep_forever INTEGER DEFAULT 0,
        downloaded_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS kv_store (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );
    `);
  }
  return db;
}

export const sqliteDriver: SonixDatabaseDriver = {
  async init() {
    await getDb();
  },

  async getPlaylists(): Promise<Playlist[]> {
    const db = await getDb();
    const rows = await db.getAllAsync<{
      id: string;
      name: string;
      description: string;
      cover_color: string | null;
      cover_image: string | null;
      is_time_capsule: number;
      unlock_date: string | null;
      pinned: number;
      created_at: string;
    }>('SELECT * FROM playlists ORDER BY created_at DESC');

    const trackRows = await db.getAllAsync<{
      playlist_id: string;
      track_id: string;
      position: number;
    }>('SELECT playlist_id, track_id, position FROM playlist_tracks ORDER BY position ASC');

    const byPl = new Map<string, string[]>();
    for (const tr of trackRows) {
      const list = byPl.get(tr.playlist_id) ?? [];
      list.push(tr.track_id);
      byPl.set(tr.playlist_id, list);
    }

    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description || '',
      coverColor: r.cover_color || '#0EA5E9',
      coverImage: r.cover_image || undefined,
      isTimeCapsule: Boolean(r.is_time_capsule),
      unlockDate: r.unlock_date || undefined,
      pinned: Boolean(r.pinned),
      createdAt: r.created_at,
      trackIds: byPl.get(r.id) ?? [],
    }));
  },

  async upsertPlaylist(p: Playlist) {
    const db = await getDb();
    await db.runAsync(
      `INSERT INTO playlists (id, name, description, cover_color, cover_image, is_time_capsule, unlock_date, pinned, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name=excluded.name,
         description=excluded.description,
         cover_color=excluded.cover_color,
         cover_image=excluded.cover_image,
         is_time_capsule=excluded.is_time_capsule,
         unlock_date=excluded.unlock_date,
         pinned=excluded.pinned`,
      [
        p.id,
        p.name,
        p.description || '',
        p.coverColor || '#0EA5E9',
        p.coverImage || null,
        p.isTimeCapsule ? 1 : 0,
        p.unlockDate || null,
        p.pinned ? 1 : 0,
        p.createdAt || new Date().toISOString(),
      ]
    );
    await this.setPlaylistTracks(p.id, p.trackIds);
  },

  async deletePlaylist(playlistId: string) {
    const db = await getDb();
    await db.runAsync('DELETE FROM playlist_tracks WHERE playlist_id = ?', [playlistId]);
    await db.runAsync('DELETE FROM playlists WHERE id = ?', [playlistId]);
  },

  async setPlaylistTracks(playlistId: string, trackIds: string[]) {
    const db = await getDb();
    await db.runAsync('DELETE FROM playlist_tracks WHERE playlist_id = ?', [playlistId]);
    const now = new Date().toISOString();
    for (let i = 0; i < trackIds.length; i++) {
      await db.runAsync(
        'INSERT OR REPLACE INTO playlist_tracks (playlist_id, track_id, position, added_at) VALUES (?, ?, ?, ?)',
        [playlistId, trackIds[i], i, now]
      );
    }
  },

  async getFollowedArtists(): Promise<Artist[]> {
    const db = await getDb();
    const rows = await db.getAllAsync<{ json_data: string }>(
      'SELECT json_data FROM followed_artists ORDER BY followed_at DESC'
    );
    return rows
      .map((r) => {
        try {
          return JSON.parse(r.json_data) as Artist;
        } catch {
          return null;
        }
      })
      .filter((x): x is Artist => x !== null);
  },

  async upsertFollowedArtist(artist: Artist) {
    const db = await getDb();
    await db.runAsync(
      `INSERT OR REPLACE INTO followed_artists (id, name, platform, json_data, followed_at)
       VALUES (?, ?, ?, ?, ?)`,
      [artist.id, artist.name, artist.platformPrimary, JSON.stringify({ ...artist, followed: true }), new Date().toISOString()]
    );
  },

  async removeFollowedArtist(artistId: string) {
    const db = await getDb();
    await db.runAsync('DELETE FROM followed_artists WHERE id = ?', [artistId]);
  },

  async getFollowedPodcasts(): Promise<PodcastShow[]> {
    const db = await getDb();
    const rows = await db.getAllAsync<{ json_data: string }>(
      'SELECT json_data FROM followed_podcasts ORDER BY subscribed_at DESC'
    );
    return rows
      .map((r) => {
        try {
          return JSON.parse(r.json_data) as PodcastShow;
        } catch {
          return null;
        }
      })
      .filter((x): x is PodcastShow => x !== null);
  },

  async upsertFollowedPodcast(podcast: PodcastShow) {
    const db = await getDb();
    const now = podcast.subscribedAt || new Date().toISOString();
    await db.runAsync(
      `INSERT OR REPLACE INTO followed_podcasts (id, title, author, feed_url, json_data, subscribed_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [podcast.id, podcast.title, podcast.author, podcast.feedUrl, JSON.stringify({ ...podcast, subscribed: true, subscribedAt: now }), now]
    );
  },

  async removeFollowedPodcast(podcastId: string) {
    const db = await getDb();
    await db.runAsync('DELETE FROM followed_podcasts WHERE id = ?', [podcastId]);
  },

  async getCachedTracks(): Promise<Track[]> {
    const db = await getDb();
    const rows = await db.getAllAsync<{ json_data: string }>(
      'SELECT json_data FROM cached_tracks ORDER BY updated_at DESC LIMIT 250'
    );
    return rows
      .map((r) => {
        try {
          return JSON.parse(r.json_data) as Track;
        } catch {
          return null;
        }
      })
      .filter((x): x is Track => x !== null);
  },

  async upsertCachedTracks(tracks: Track[]) {
    const db = await getDb();
    const now = Date.now();
    for (const tr of tracks.slice(0, 80)) {
      await db.runAsync(
        'INSERT OR REPLACE INTO cached_tracks (id, json_data, updated_at) VALUES (?, ?, ?)',
        [tr.id, JSON.stringify(tr), now]
      );
    }
  },

  async getCachedLyrics(trackKey: string): Promise<LyricLine[] | null> {
    const db = await getDb();
    const row = await db.getFirstAsync<{ json_data: string }>(
      'SELECT json_data FROM cached_lyrics WHERE track_key = ?',
      [trackKey]
    );
    if (!row) return null;
    try {
      return JSON.parse(row.json_data) as LyricLine[];
    } catch {
      return null;
    }
  },

  async saveCachedLyrics(trackKey: string, lines: LyricLine[]) {
    const db = await getDb();
    await db.runAsync(
      'INSERT OR REPLACE INTO cached_lyrics (track_key, json_data, updated_at) VALUES (?, ?, ?)',
      [trackKey, JSON.stringify(lines), Date.now()]
    );
  },

  async getDownloads(): Promise<DownloadedMediaRecord[]> {
    const db = await getDb();
    const rows = await db.getAllAsync<{
      track_id: string;
      local_uri: string;
      size_bytes: number;
      keep_forever: number;
      downloaded_at: string;
    }>('SELECT * FROM downloaded_media ORDER BY downloaded_at DESC');
    return rows.map((r) => ({
      trackId: r.track_id,
      localUri: r.local_uri,
      sizeBytes: r.size_bytes,
      keepForever: Boolean(r.keep_forever),
      downloadedAt: r.downloaded_at,
    }));
  },

  async saveDownload(rec: DownloadedMediaRecord) {
    const db = await getDb();
    await db.runAsync(
      `INSERT OR REPLACE INTO downloaded_media (track_id, local_uri, size_bytes, keep_forever, downloaded_at)
       VALUES (?, ?, ?, ?, ?)`,
      [rec.trackId, rec.localUri, rec.sizeBytes, rec.keepForever ? 1 : 0, rec.downloadedAt]
    );
  },

  async deleteDownload(trackId: string) {
    const db = await getDb();
    await db.runAsync('DELETE FROM downloaded_media WHERE track_id = ?', [trackId]);
  },

  async getKV(key: string): Promise<string | null> {
    const db = await getDb();
    const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM kv_store WHERE key = ?', [key]);
    return row?.value ?? null;
  },

  async setKV(key: string, value: string) {
    const db = await getDb();
    await db.runAsync('INSERT OR REPLACE INTO kv_store (key, value) VALUES (?, ?)', [key, value]);
  },
};
