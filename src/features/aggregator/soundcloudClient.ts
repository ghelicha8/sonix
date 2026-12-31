import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Artist, Track } from '../../types';

const SC_CLIENT_ID_CACHE_KEY = 'sonix.soundcloud.client_id.v2';
const DESKTOP_CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

let memoryClientId: string | null = null;

interface SoundCloudTranscoding {
  url?: string;
  snipped?: boolean;
  preset?: string;
  format?: { protocol?: string; mime_type?: string };
}

interface SoundCloudRawTrack {
  id: number;
  title?: string;
  duration?: number;
  full_duration?: number;
  genre?: string;
  artwork_url?: string | null;
  permalink_url?: string;
  playback_count?: number;
  created_at?: string;
  policy?: string;
  user?: { id?: number; username?: string; avatar_url?: string };
  media?: {
    transcodings?: SoundCloudTranscoding[];
  };
}

export function buildSoundCloudEmbedUrl(trackUrl: string, autoplay = true): string {
  return `https://w.soundcloud.com/player/?url=${encodeURIComponent(trackUrl)}&color=%2338bdf8&auto_play=${autoplay ? 'true' : 'false'}&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false&visual=true`;
}

/**
 * Discovers a valid public SoundCloud v2 `client_id` by fetching Desktop SoundCloud HTML
 * (using Desktop Chrome UA so `a-v2.sndcdn.com/assets/*.js` bundles are always included!),
 * caches it persistently, and auto-refreshes whenever API returns 401.
 */
export async function getSoundCloudClientId(forceRefresh = false): Promise<string | null> {
  if (!forceRefresh && memoryClientId) return memoryClientId;

  if (!forceRefresh) {
    try {
      const cached = await AsyncStorage.getItem(SC_CLIENT_ID_CACHE_KEY);
      if (cached && /^[a-zA-Z0-9]{32}$/.test(cached)) {
        memoryClientId = cached;
        return cached;
      }
    } catch {
      // continue to live discovery
    }
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7500);
    const homeRes = await fetch('https://soundcloud.com', {
      signal: controller.signal,
      headers: {
        'User-Agent': DESKTOP_CHROME_UA,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
    });
    clearTimeout(timer);
    if (!homeRes.ok) return null;
    const html = await homeRes.text();
    const scriptMatches = Array.from(
      new Set(Array.from(html.matchAll(/https:\/\/a-v2\.sndcdn\.com\/assets\/[^"'\s>]+\.js/g)).map((m) => m[0]))
    );

    for (const scriptUrl of scriptMatches.reverse().slice(0, 10)) {
      try {
        const jsCtrl = new AbortController();
        const jsTimer = setTimeout(() => jsCtrl.abort(), 5000);
        const jsRes = await fetch(scriptUrl, {
          signal: jsCtrl.signal,
          headers: { 'User-Agent': DESKTOP_CHROME_UA },
        });
        clearTimeout(jsTimer);
        if (!jsRes.ok) continue;
        const jsText = await jsRes.text();
        const match = jsText.match(/client_id["']?\s*[:=]\s*["']([a-zA-Z0-9]{32})["']/);
        if (match?.[1]) {
          memoryClientId = match[1];
          void AsyncStorage.setItem(SC_CLIENT_ID_CACHE_KEY, match[1]).catch(() => {});
          return match[1];
        }
      } catch {
        // try next bundle
      }
    }
  } catch {
    // Web browser CORS may block soundcloud.com directly; handled gracefully by caller fallback
  }
  return null;
}

/**
 * Picks the best full-length (non-snipped, non-preview) SoundCloud transcoding endpoint.
 * Prefers progressive MP3 when `preferProgressive` is true (required for HTML5 <audio> on Web),
 * and accepts HLS `.m3u8` natively on Android ExoPlayer!
 */
export function pickBestSoundCloudTranscoding(
  transcodings: SoundCloudTranscoding[] | undefined,
  preferProgressive = false
): SoundCloudTranscoding | null {
  if (!transcodings || transcodings.length === 0) return null;
  // Filter out 30-second Go+ snippets!
  const fullOnly = transcodings.filter(
    (t) => Boolean(t.url) && !t.snipped && !t.url!.includes('/preview/')
  );
  if (fullOnly.length === 0) return null;

  const progressive = fullOnly.find((t) => t.format?.protocol === 'progressive');
  const hlsMp3 = fullOnly.find(
    (t) => t.format?.protocol === 'hls' && t.format?.mime_type?.includes('mpeg')
  );
  const hlsAny = fullOnly.find((t) => t.format?.protocol === 'hls');

  if (preferProgressive) {
    return progressive ?? hlsMp3 ?? hlsAny ?? fullOnly[0];
  }
  return progressive ?? hlsMp3 ?? hlsAny ?? fullOnly[0];
}

/**
 * Resolves a real playable full-length audio stream URL from a SoundCloud transcoding endpoint.
 */
export async function resolveSoundCloudStreamUrl(
  transcodingUrl: string,
  clientId?: string | null
): Promise<string | null> {
  const cid = clientId || (await getSoundCloudClientId());
  if (!cid || !transcodingUrl || transcodingUrl.includes('/preview/')) return null;

  try {
    const sep = transcodingUrl.includes('?') ? '&' : '?';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);
    let res = await fetch(`${transcodingUrl}${sep}client_id=${encodeURIComponent(cid)}`, {
      signal: controller.signal,
      headers: { 'User-Agent': DESKTOP_CHROME_UA },
    });
    clearTimeout(timer);
    if (res.status === 401) {
      const freshCid = await getSoundCloudClientId(true);
      if (!freshCid) return null;
      res = await fetch(`${transcodingUrl}${sep}client_id=${encodeURIComponent(freshCid)}`, {
        headers: { 'User-Agent': DESKTOP_CHROME_UA },
      });
    }
    if (!res.ok) return null;
    const json = (await res.json()) as { url?: string };
    return json.url || null;
  } catch {
    return null;
  }
}

function mapRawSoundCloudTrack(item: SoundCloudRawTrack, preferProgressive = false): Track {
  const bestTranscoding = pickBestSoundCloudTranscoding(item.media?.transcodings, preferProgressive);
  const art = (item.artwork_url || item.user?.avatar_url || '').replace('-large', '-t500x500');
  const durMs = item.full_duration || item.duration || 180000;
  return {
    id: `sc-${item.id}`,
    title: item.title || 'SoundCloud Track',
    artistId: `art-sc-${item.user?.id || 'user'}`,
    artistName: item.user?.username || 'SoundCloud Artist',
    album: 'SoundCloud Live',
    durationSec: Math.max(30, Math.round(durMs / 1000)),
    bpm: 122,
    genre: item.genre || 'SoundCloud',
    platform: 'soundcloud',
    coverColors: ['#EA580C', '#F97316', '#FACC15'],
    coverImage: art || undefined,
    soundcloudTrackId: String(item.id),
    soundcloudUrl: item.permalink_url,
    soundcloudTranscodingUrl: bestTranscoding?.url,
    embedUrl: item.permalink_url ? buildSoundCloudEmbedUrl(item.permalink_url, true) : undefined,
    externalUrl: item.permalink_url,
    offlineDownloaded: false,
    keepForever: false,
    inPrivateVault: false,
    playCount: item.playback_count || 0,
    hasVideo: false,
    releaseDate: (item.created_at || new Date().toISOString()).slice(0, 10),
    lyrics: [],
  };
}

/**
 * Live SoundCloud Track Search via official `api-v2.soundcloud.com/search/tracks`
 * (with transparent Audius full-length MP3 failover if browser CORS blocks SoundCloud on Web).
 */
export async function searchSoundCloudLive(query?: string, limit = 15): Promise<Track[]> {
  const q = (query || '').trim();

  // 1. Real SoundCloud v2 API (works 100% natively on Android & Node!)
  if (q) {
    let clientId = await getSoundCloudClientId();
    if (clientId) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 6500);
        let res = await fetch(
          `https://api-v2.soundcloud.com/search/tracks?q=${encodeURIComponent(q)}&client_id=${encodeURIComponent(clientId)}&limit=${limit}`,
          {
            signal: controller.signal,
            headers: { 'User-Agent': DESKTOP_CHROME_UA },
          }
        );
        clearTimeout(timer);
        if (res.status === 401) {
          clientId = await getSoundCloudClientId(true);
          if (clientId) {
            res = await fetch(
              `https://api-v2.soundcloud.com/search/tracks?q=${encodeURIComponent(q)}&client_id=${encodeURIComponent(clientId)}&limit=${limit}`,
              { headers: { 'User-Agent': DESKTOP_CHROME_UA } }
            );
          }
        }
        if (res.ok) {
          const data = (await res.json()) as { collection?: SoundCloudRawTrack[] };
          const items = (data.collection || [])
            .filter((t) => Boolean(t.id && t.title) && t.policy !== 'SNIP')
            .slice(0, limit);
          if (items.length > 0) {
            return items.map((item) => mapRawSoundCloudTrack(item, false));
          }
        }
      } catch {
        // Fallback below if browser CORS rejects SoundCloud direct fetch
      }
    }
  }

  // 2. Full-length real independent streaming failover via Audius Discovery API (CORS * on Web + Android)
  return searchAudiusFullTracks(q, limit);
}

/**
 * Queries Audius Discovery API for true full-length direct MP3 streams (CORS * works everywhere!).
 */
export async function searchAudiusFullTracks(query?: string, limit = 12): Promise<Track[]> {
  const q = (query || '').trim();
  try {
    const endpoint = q
      ? `https://discoveryprovider.audius.co/v1/tracks/search?query=${encodeURIComponent(q)}&limit=${limit}&app_name=Sonix`
      : `https://discoveryprovider.audius.co/v1/tracks/trending?limit=${limit}&app_name=Sonix`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(endpoint, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return [];
    const json = (await res.json()) as {
      data?: Array<{
        id: string;
        title: string;
        duration: number;
        genre?: string;
        play_count?: number;
        release_date?: string;
        permalink?: string;
        artwork?: { '480x480'?: string; '150x150'?: string };
        user?: { id?: string; name?: string; handle?: string };
      }>;
    };

    return (json.data || [])
      .filter((t) => Boolean(t.id && t.title) && (t.duration || 0) >= 45)
      .slice(0, limit)
      .map((t) => ({
        id: `sc-aud-${t.id}`,
        title: t.title,
        artistId: `art-sc-${t.user?.id || 'indie'}`,
        artistName: t.user?.name || 'Indie Artist',
        album: 'Full-Length Live Stream',
        durationSec: t.duration && t.duration > 0 ? t.duration : 210,
        bpm: 124,
        genre: t.genre || 'Electronic',
        platform: 'soundcloud',
        coverColors: ['#EA580C', '#F97316', '#FACC15'],
        coverImage: t.artwork?.['480x480'] || t.artwork?.['150x150'],
        audioUrl: `https://discoveryprovider.audius.co/v1/tracks/${t.id}/stream?app_name=Sonix`,
        externalUrl: t.permalink ? `https://audius.co${t.permalink}` : undefined,
        offlineDownloaded: false,
        keepForever: false,
        inPrivateVault: false,
        playCount: t.play_count || 0,
        hasVideo: false,
        releaseDate: (t.release_date || new Date().toISOString()).slice(0, 10),
        lyrics: [],
      }));
  } catch {
    return [];
  }
}

/**
 * Finds and resolves the best matching full-length (>60s, non-SNIP) SoundCloud stream URL for any query.
 */
export async function findBestSoundCloudFullStream(
  query: string,
  preferProgressive = false
): Promise<{ audioUrl: string; durationSec: number; soundcloudUrl?: string; transcodingUrl?: string } | null> {
  const clientId = await getSoundCloudClientId();
  if (!clientId || !query.trim()) return null;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(
      `https://api-v2.soundcloud.com/search/tracks?q=${encodeURIComponent(query.trim())}&client_id=${encodeURIComponent(clientId)}&limit=8`,
      {
        signal: controller.signal,
        headers: { 'User-Agent': DESKTOP_CHROME_UA },
      }
    );
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as { collection?: SoundCloudRawTrack[] };
    const candidates = (data.collection || []).filter((item) => {
      const durSec = Math.round((item.full_duration || item.duration || 0) / 1000);
      return item.policy !== 'SNIP' && durSec >= 55;
    });

    for (const item of candidates) {
      const best = pickBestSoundCloudTranscoding(item.media?.transcodings, preferProgressive);
      if (!best?.url) continue;
      // On Web HTML5 <audio>, skip HLS `.m3u8` if we require progressive MP3
      if (preferProgressive && best.format?.protocol !== 'progressive') continue;
      const resolved = await resolveSoundCloudStreamUrl(best.url, clientId);
      if (resolved) {
        return {
          audioUrl: resolved,
          durationSec: Math.round((item.full_duration || item.duration || 180000) / 1000),
          soundcloudUrl: item.permalink_url,
          transcodingUrl: best.url,
        };
      }
    }
  } catch {
    // caller handles failover
  }
  return null;
}

/**
 * Live SoundCloud Artist Search (`/search/users`) prioritizing exact name & high follower count.
 */
export async function searchSoundCloudArtistsLive(query: string, limit = 8): Promise<Artist[]> {
  const clientId = await getSoundCloudClientId();
  if (!clientId || !query.trim()) return [];
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(
      `https://api-v2.soundcloud.com/search/users?q=${encodeURIComponent(query.trim())}&client_id=${encodeURIComponent(clientId)}&limit=${limit}`,
      {
        signal: controller.signal,
        headers: { 'User-Agent': DESKTOP_CHROME_UA },
      }
    );
    clearTimeout(timer);
    if (!res.ok) return [];
    const data = (await res.json()) as {
      collection?: Array<{
        id: number;
        username?: string;
        permalink?: string;
        permalink_url?: string;
        avatar_url?: string;
        description?: string;
        followers_count?: number;
        track_count?: number;
        city?: string;
      }>;
    };
    const qLower = query.trim().toLowerCase();
    return (data.collection || [])
      .filter((u) => Boolean(u.id && u.username))
      .sort((a, b) => {
        const aExact = (a.username || '').toLowerCase() === qLower ? 1 : 0;
        const bExact = (b.username || '').toLowerCase() === qLower ? 1 : 0;
        if (aExact !== bExact) return bExact - aExact;
        return (b.followers_count || 0) - (a.followers_count || 0);
      })
      .map((u) => {
        const name = u.username!;
        const initials = name
          .split(/\s+/)
          .map((w) => w[0])
          .join('')
          .slice(0, 2)
          .toUpperCase();
        const followers = u.followers_count
          ? u.followers_count >= 1_000_000
            ? `${(u.followers_count / 1_000_000).toFixed(1)}M followers`
            : u.followers_count >= 1000
              ? `${Math.round(u.followers_count / 1000)}K followers`
              : `${u.followers_count} followers`
          : 'SoundCloud Creator';
        return {
          id: `art-sc-${u.id}`,
          name,
          handle: `@${u.permalink || name.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
          isPodcastCreator: false,
          platformPrimary: 'soundcloud',
          avatarColors: ['#EA580C', '#F59E0B'],
          avatarImage: u.avatar_url?.replace('-large', '-t500x500'),
          initials: initials || 'SC',
          bio: u.description?.slice(0, 220) || 'Verified SoundCloud creator.',
          monthlyListeners: followers,
          region: u.city || 'SoundCloud',
          followed: false,
          soundcloudUserId: String(u.id),
          dnaGenres: [{ label: 'SoundCloud', weight: 100 }],
          liveEvents: [],
          fanCovers: [],
          directSupportUrl: u.permalink_url || 'https://soundcloud.com',
        };
      });
  } catch {
    return [];
  }
}

/**
 * Fetches an artist's full SoundCloud discography (`/users/{userId}/tracks?limit=50`).
 */
export async function fetchSoundCloudArtistTracksLive(
  soundcloudUserId: string,
  limit = 50
): Promise<Track[]> {
  const clientId = await getSoundCloudClientId();
  const cleanUserId = soundcloudUserId.replace(/^art-sc-/, '').trim();
  if (!clientId || !/^\d+$/.test(cleanUserId)) return [];

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(
      `https://api-v2.soundcloud.com/users/${cleanUserId}/tracks?client_id=${encodeURIComponent(clientId)}&limit=${limit}`,
      {
        signal: controller.signal,
        headers: { 'User-Agent': DESKTOP_CHROME_UA },
      }
    );
    clearTimeout(timer);
    if (!res.ok) return [];
    const data = (await res.json()) as { collection?: SoundCloudRawTrack[] };
    return (data.collection || [])
      .filter((t) => Boolean(t.id && t.title) && t.policy !== 'SNIP')
      .map((item) => mapRawSoundCloudTrack(item, false));
  } catch {
    return [];
  }
}

/**
 * SoundCloud oEmbed Link Importer fallback.
 */
export async function resolveSoundCloudOEmbed(url: string): Promise<{
  title?: string;
  authorName?: string;
  thumbnailUrl?: string;
} | null> {
  try {
    const res = await fetch(`https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(url)}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { title?: string; author_name?: string; thumbnail_url?: string };
    return {
      title: data.title,
      authorName: data.author_name,
      thumbnailUrl: data.thumbnail_url,
    };
  } catch {
    return null;
  }
}
