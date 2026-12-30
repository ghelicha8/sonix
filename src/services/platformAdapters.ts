import type { ContentLanguage, LyricLine, PlatformSource, Track } from '../types';

export interface CastboxEpisode {
  id: string;
  title: string;
  pubDate: string;
  audioUrl: string;
  duration: string;
  durationSec: number;
  channelTitle: string;
  artwork?: string;
}

const DEFAULT_PALETTES: [string, string, string][] = [
  ['#0284C7', '#38BDF8', '#A855F7'],
  ['#DB2777', '#FF2A85', '#F97316'],
  ['#047857', '#10B981', '#38BDF8'],
  ['#6D28D9', '#8B5CF6', '#EC4899'],
  ['#B45309', '#F59E0B', '#FDE047'],
  ['#0F766E', '#14B8A6', '#2563EB'],
];

function pickPalette(seed: string): [string, string, string] {
  let sum = 0;
  for (let i = 0; i < seed.length; i++) sum += seed.charCodeAt(i);
  return DEFAULT_PALETTES[sum % DEFAULT_PALETTES.length];
}

function parseDurationToSec(raw: string | undefined): number {
  if (!raw) return 1800;
  if (/^\d+$/.test(raw.trim())) return parseInt(raw.trim(), 10);
  const parts = raw.trim().split(':').map((p) => parseInt(p, 10) || 0);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 1800;
}

function stripHtml(text: string): string {
  return text
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(parseInt(dec, 10)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

/**
 * Parses live RSS/OPML XML feeds (Castbox / Apple Podcasts / open RSS) with real MP3 enclosures.
 */
export function parseRssFeedXml(xmlText: string, fallbackChannel = 'Castbox RSS'): CastboxEpisode[] {
  const channelTitleMatch = xmlText.match(/<channel>[\s\S]*?<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
  const channelTitle = stripHtml(channelTitleMatch?.[1] || fallbackChannel);
  const channelImgMatch = xmlText.match(/<itunes:image[^>]+href=["']([^"']+)["']/i);
  const channelImg = channelImgMatch?.[1]?.trim();

  const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
  const episodes: CastboxEpisode[] = [];
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = itemRegex.exec(xmlText)) !== null && idx < 12) {
    const block = match[1];
    const titleMatch = block.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
    const dateMatch = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i);
    const encMatch = block.match(/<enclosure[^>]+url=["']([^"']+)["']/i);
    const durMatch = block.match(/<itunes:duration>([\s\S]*?)<\/itunes:duration>/i);
    const epImgMatch = block.match(/<itunes:image[^>]+href=["']([^"']+)["']/i);

    if (titleMatch?.[1]) {
      const durText = durMatch?.[1]?.trim() || '30:00';
      episodes.push({
        id: `rss-${idx}-${encMatch?.[1]?.slice(-12) || Date.now()}`,
        title: stripHtml(titleMatch[1]),
        pubDate: dateMatch?.[1]?.trim().slice(0, 16) || 'Recent',
        audioUrl: encMatch?.[1]?.trim() || '',
        duration: durText,
        durationSec: parseDurationToSec(durText),
        channelTitle,
        artwork: epImgMatch?.[1]?.trim() || channelImg,
      });
      idx++;
    }
  }
  return episodes;
}

export async function fetchLiveCastboxRss(feedUrl: string): Promise<{
  episodes: CastboxEpisode[];
  live: boolean;
}> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    const res = await fetch(feedUrl, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const xml = await res.text();
      const parsed = parseRssFeedXml(xml);
      if (parsed.length > 0) {
        return { episodes: parsed, live: true };
      }
    }
  } catch {
    // Graceful fallback handled by caller
  }
  return { episodes: [], live: false };
}

/**
 * Live YouTube Music search via CORS-enabled Piped API (returns real YouTube videoIds, artists, thumbnails).
 */
export async function searchYouTubeMusicLive(query: string, limit = 6): Promise<Track[]> {
  const endpoints = [
    `https://api.piped.private.coffee/search?q=${encodeURIComponent(query)}&filter=music_songs`,
    `https://api.piped.private.coffee/search?q=${encodeURIComponent(query)}&filter=videos`,
  ];

  for (const url of endpoints) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) continue;
      const data = (await res.json()) as {
        items?: Array<{
          url?: string;
          title?: string;
          thumbnail?: string;
          uploaderName?: string;
          duration?: number;
        }>;
      };
      const items = (data.items || [])
        .filter((it) => it.url && it.url.includes('v=') && it.title)
        .slice(0, limit);

      if (items.length > 0) {
        return items.map((it) => {
          const vidMatch = it.url!.match(/v=([a-zA-Z0-9_-]{6,15})/);
          const videoId = vidMatch?.[1] || '';
          return {
            id: `yt-${videoId}`,
            title: it.title || 'YouTube Track',
            artistId: `art-yt-${(it.uploaderName || 'yt').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12)}`,
            artistName: it.uploaderName || 'YouTube Music',
            album: 'YouTube Music Live',
            durationSec: it.duration && it.duration > 0 ? it.duration : 210,
            bpm: 120,
            genre: 'YouTube Music',
            platform: 'youtube',
            coverColors: ['#B91C1C', '#EF4444', '#F97316'],
            coverImage: videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : it.thumbnail,
            youtubeId: videoId,
            embedUrl: buildYouTubeEmbedUrl(videoId, true),
            externalUrl: `https://www.youtube.com/watch?v=${videoId}`,
            offlineDownloaded: false,
            keepForever: false,
            inPrivateVault: false,
            playCount: 150,
            hasVideo: true,
            releaseDate: new Date().toISOString().slice(0, 10),
            lyrics: [],
          };
        });
      }
    } catch {
      // try next endpoint
    }
  }
  return [];
}

/**
 * Live Global Music Catalog Search (Spotify Web API when OAuth token is set, plus open iTunes Music API
 * returning real 600x600 album art & real direct .m4a streams with zero login required).
 */
export async function searchSpotifyAndCatalogLive(
  query: string,
  spotifyAccessToken?: string,
  limit = 6
): Promise<Track[]> {
  // 1. If user connected real Spotify OAuth token in Settings, query api.spotify.com directly!
  if (spotifyAccessToken && spotifyAccessToken.trim().length > 16) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5500);
      const res = await fetch(
        `https://api.spotify.com/v1/search?q=${encodeURIComponent(query)}&type=track&limit=${limit}`,
        {
          headers: { Authorization: `Bearer ${spotifyAccessToken.trim()}` },
          signal: controller.signal,
        }
      );
      clearTimeout(timer);
      if (res.ok) {
        const json = (await res.json()) as {
          tracks?: {
            items?: Array<{
              id: string;
              name: string;
              duration_ms: number;
              preview_url?: string | null;
              external_urls?: { spotify?: string };
              artists?: Array<{ id: string; name: string }>;
              album?: { name?: string; release_date?: string; images?: Array<{ url: string }> };
            }>;
          };
        };
        const items = json.tracks?.items || [];
        if (items.length > 0) {
          return items.map((item) => ({
            id: `sp-${item.id}`,
            title: item.name,
            artistId: `art-sp-${item.artists?.[0]?.id || 'spotify'}`,
            artistName: item.artists?.map((a) => a.name).join(', ') || 'Spotify Artist',
            album: item.album?.name || 'Spotify',
            durationSec: Math.round((item.duration_ms || 180000) / 1000),
            bpm: 120,
            genre: 'Spotify Live',
            platform: 'spotify',
            coverColors: ['#047857', '#1DB954', '#38BDF8'],
            coverImage: item.album?.images?.[0]?.url,
            spotifyId: item.id,
            audioUrl: item.preview_url || undefined,
            embedUrl: buildSpotifyEmbedUrl(item.id),
            externalUrl: item.external_urls?.spotify || `https://open.spotify.com/track/${item.id}`,
            offlineDownloaded: false,
            keepForever: false,
            inPrivateVault: false,
            playCount: 320,
            hasVideo: false,
            isStudioOnly: true,
            releaseDate: item.album?.release_date || '2026',
            lyrics: [],
          }));
        }
      }
    } catch {
      // fall through to open iTunes live catalog
    }
  }

  // 2. Open zero-login live music catalog via iTunes API (CORS * + real 600x600 art + direct .m4a stream)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&entity=song&limit=${limit}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (!res.ok) return [];
    const data = (await res.json()) as {
      results?: Array<{
        trackId?: number;
        artistId?: number;
        trackName?: string;
        artistName?: string;
        collectionName?: string;
        artworkUrl100?: string;
        previewUrl?: string;
        trackTimeMillis?: number;
        primaryGenreName?: string;
        releaseDate?: string;
        trackViewUrl?: string;
      }>;
    };

    return (data.results || [])
      .filter((r) => r.trackId && r.trackName)
      .map((r) => ({
        id: `sp-cat-${r.trackId}`,
        title: r.trackName!,
        artistId: `art-cat-${r.artistId || 'artist'}`,
        artistName: r.artistName || 'Artist',
        album: r.collectionName || 'Single',
        durationSec: Math.max(30, Math.round((r.trackTimeMillis || 180000) / 1000)),
        bpm: 118,
        genre: r.primaryGenreName || 'Music',
        platform: 'spotify',
        coverColors: pickPalette(r.trackName || ''),
        coverImage: r.artworkUrl100 ? r.artworkUrl100.replace('100x100bb', '600x600bb') : undefined,
        audioUrl: r.previewUrl || undefined,
        externalUrl: r.trackViewUrl,
        offlineDownloaded: false,
        keepForever: false,
        inPrivateVault: false,
        playCount: 240,
        hasVideo: false,
        isStudioOnly: true,
        releaseDate: (r.releaseDate || '2026-01-01').slice(0, 10),
        lyrics: [],
      }));
  } catch {
    return [];
  }
}

/**
 * Live Full-Length SoundCloud / Independent Streaming Search via Audius Discovery API
 * (Returns REAL full-length audio/mpeg streams + high-res cover art with CORS *).
 */
export async function searchSoundCloudIndieLive(query?: string, limit = 6): Promise<Track[]> {
  try {
    const endpoint = query && query.trim()
      ? `https://discoveryprovider.audius.co/v1/tracks/search?query=${encodeURIComponent(query)}&limit=${limit}&app_name=Sonix`
      : `https://discoveryprovider.audius.co/v1/tracks/trending?limit=${limit}&app_name=Sonix`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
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
      .filter((t) => t.id && t.title)
      .slice(0, limit)
      .map((t) => ({
        id: `sc-aud-${t.id}`,
        title: t.title,
        artistId: `art-sc-${t.user?.id || 'indie'}`,
        artistName: t.user?.name || 'SoundCloud / Indie Creator',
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
        playCount: Math.max(1, Math.round((t.play_count || 15000) / 1000)),
        hasVideo: false,
        releaseDate: (t.release_date || new Date().toISOString()).slice(0, 10),
        lyrics: [],
      }));
  } catch {
    return [];
  }
}

/**
 * Live Castbox / Podcast Search via iTunes Podcast Directory + Live RSS XML episode resolution.
 */
export async function searchCastboxPodcastsLive(query: string, limit = 5): Promise<Track[]> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=podcast&limit=${limit}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (!res.ok) return [];
    const json = (await res.json()) as {
      results?: Array<{
        collectionId?: number;
        trackName?: string;
        artistName?: string;
        feedUrl?: string;
        artworkUrl600?: string;
        artworkUrl100?: string;
        primaryGenreName?: string;
        releaseDate?: string;
      }>;
    };

    const podcasts = (json.results || []).filter((p) => p.feedUrl && p.trackName).slice(0, limit);
    const tracks: Track[] = [];

    // Try resolving the top matching podcast's live RSS feed for direct MP3 episodes
    for (let i = 0; i < podcasts.length; i++) {
      const p = podcasts[i];
      let epAudio: string | undefined;
      let epTitle = p.trackName!;
      let epDuration = 1800;

      if (i === 0 && p.feedUrl) {
        const rss = await fetchLiveCastboxRss(p.feedUrl);
        if (rss.live && rss.episodes[0]) {
          epAudio = rss.episodes[0].audioUrl || undefined;
          epTitle = `${p.trackName}: ${rss.episodes[0].title}`;
          epDuration = rss.episodes[0].durationSec;
        }
      }

      tracks.push({
        id: `cb-${p.collectionId || i}`,
        title: epTitle,
        artistId: `pod-${p.collectionId || i}`,
        artistName: p.artistName || 'Castbox Creator',
        album: p.trackName || 'Castbox Podcast',
        durationSec: epDuration,
        bpm: 100,
        genre: p.primaryGenreName || 'Podcast',
        platform: 'castbox',
        coverColors: ['#0F766E', '#14B8A6', '#2563EB'],
        coverImage: p.artworkUrl600 || p.artworkUrl100,
        audioUrl: epAudio,
        feedUrl: p.feedUrl,
        offlineDownloaded: false,
        keepForever: false,
        inPrivateVault: false,
        playCount: 95,
        hasVideo: false,
        isPodcast: true,
        releaseDate: (p.releaseDate || '2026-01-01').slice(0, 10),
        lyrics: [],
      });
    }
    return tracks;
  } catch {
    return [];
  }
}

/**
 * Fetches live podcast episodes directly from a verified CORS-enabled RSS feed on startup.
 */
export async function fetchFeaturedCastboxEpisodes(
  rssUrl = 'https://lexfridman.com/feed/podcast/'
): Promise<Track[]> {
  const rss = await fetchLiveCastboxRss(rssUrl);
  if (!rss.live || rss.episodes.length === 0) return [];
  return rss.episodes.slice(0, 4).map((ep, idx) => ({
    id: `cb-live-${idx}-${ep.id.slice(-8)}`,
    title: ep.title,
    artistId: 'pod-lex-castbox',
    artistName: ep.channelTitle,
    album: 'Castbox Live RSS',
    durationSec: ep.durationSec,
    bpm: 100,
    genre: 'Podcast • Live RSS',
    platform: 'castbox',
    coverColors: ['#0F766E', '#14B8A6', '#38BDF8'],
    coverImage: ep.artwork,
    audioUrl: ep.audioUrl || undefined,
    feedUrl: rssUrl,
    offlineDownloaded: false,
    keepForever: false,
    inPrivateVault: false,
    playCount: 120 - idx * 10,
    hasVideo: false,
    isPodcast: true,
    releaseDate: ep.pubDate,
    lyrics: [
      {
        timeSec: 0,
        original: `${ep.channelTitle} — ${ep.title}`,
        en: `${ep.channelTitle} — ${ep.title}`,
        fa: `${ep.channelTitle} — ${ep.title}`,
        ar: `${ep.channelTitle} — ${ep.title}`,
        zh: `${ep.channelTitle} — ${ep.title}`,
      },
    ],
  }));
}

/**
 * Unified Live Search across ALL 4 Platforms (Spotify/Catalog, YouTube Music, SoundCloud/Audius, Castbox Podcasts).
 */
export async function searchAllPlatformsLive(
  query: string,
  options?: {
    platform?: 'all' | 'spotify' | 'youtube' | 'soundcloud' | 'castbox';
    spotifyAccessToken?: string;
  }
): Promise<Track[]> {
  const q = query.trim();
  if (!q) return [];
  const plat = options?.platform || 'all';

  const jobs: Promise<Track[]>[] = [];
  if (plat === 'all' || plat === 'spotify') {
    jobs.push(searchSpotifyAndCatalogLive(q, options?.spotifyAccessToken, plat === 'all' ? 5 : 10));
  }
  if (plat === 'all' || plat === 'youtube') {
    jobs.push(searchYouTubeMusicLive(q, plat === 'all' ? 5 : 10));
  }
  if (plat === 'all' || plat === 'soundcloud') {
    jobs.push(searchSoundCloudIndieLive(q, plat === 'all' ? 5 : 10));
  }
  if (plat === 'all' || plat === 'castbox') {
    jobs.push(searchCastboxPodcastsLive(q, plat === 'all' ? 4 : 8));
  }

  const settled = await Promise.allSettled(jobs);
  const merged: Track[] = [];
  for (const res of settled) {
    if (res.status === 'fulfilled') merged.push(...res.value);
  }
  return merged;
}

/**
 * Parses standard `.lrc` synced timestamps (`[00:14.52] Line text`) into LyricLine[].
 */
export function parseLrcSyncedLyrics(lrcText: string): LyricLine[] {
  const lines: LyricLine[] = [];
  const regex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.+)/;

  for (const raw of lrcText.split(/\r?\n/)) {
    const match = raw.match(regex);
    if (!match) continue;
    const min = parseInt(match[1], 10);
    const sec = parseInt(match[2], 10);
    const text = match[4].trim();
    if (!text) continue;
    lines.push({
      timeSec: min * 60 + sec,
      original: text,
      en: text,
      fa: '',
      ar: '',
      zh: '',
    });
  }
  return lines;
}

/**
 * Real Live Synced Lyrics via LRCLIB (https://lrclib.net/api/search — HTTP 200 + CORS *).
 */
export async function fetchLiveSyncedLyrics(
  title: string,
  artist: string
): Promise<LyricLine[]> {
  try {
    const cleanTitle = title.replace(/\([^)]*\)|\[[^\]]*\]/g, '').trim();
    const q = `${cleanTitle} ${artist}`.trim();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);
    const res = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(q)}`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const items = (await res.json()) as Array<{
      syncedLyrics?: string | null;
      plainLyrics?: string | null;
    }>;

    const synced = items.find((it) => it.syncedLyrics && it.syncedLyrics.trim().length > 20);
    if (synced?.syncedLyrics) {
      const parsed = parseLrcSyncedLyrics(synced.syncedLyrics);
      if (parsed.length > 0) return parsed;
    }

    const plain = items.find((it) => it.plainLyrics && it.plainLyrics.trim().length > 20);
    if (plain?.plainLyrics) {
      return plain.plainLyrics
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .slice(0, 40)
        .map((text, idx) => ({
          timeSec: idx * 5,
          original: text,
          en: text,
          fa: '',
          ar: '',
          zh: '',
        }));
    }
  } catch {
    // offline fallback
  }
  return [];
}

const translateCache = new Map<string, string>();

/**
 * Real Live Translation via Google Translate public endpoint (HTTP 200 + CORS *), with caching.
 */
export async function translateTextLive(
  text: string,
  targetLang: ContentLanguage
): Promise<string> {
  if (!text.trim() || targetLang === 'original') return text;
  const tl = targetLang === 'zh' ? 'zh-CN' : targetLang;
  const key = `${tl}::${text}`;
  const cached = translateCache.get(key);
  if (cached) return cached;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(tl)}&dt=t&q=${encodeURIComponent(text)}`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const data = (await res.json()) as Array<Array<[string]>>;
      const translated = (data?.[0] || []).map((chunk) => chunk?.[0] || '').join('').trim();
      if (translated) {
        translateCache.set(key, translated);
        return translated;
      }
    }
  } catch {
    // offline fallback
  }
  return text;
}

export function buildYouTubeEmbedUrl(youtubeId: string, autoplay = true): string {
  const cleanId = youtubeId.replace(/[^a-zA-Z0-9_-]/g, '');
  return `https://www.youtube.com/embed/${cleanId}?autoplay=${autoplay ? 1 : 0}&rel=0&modestbranding=1&playsinline=1&enablejsapi=1`;
}

export function buildSpotifyEmbedUrl(spotifyId: string): string {
  const cleanId = spotifyId.replace(/[^a-zA-Z0-9]/g, '');
  return `https://open.spotify.com/embed/track/${cleanId}?utm_source=generator&theme=0`;
}

export function buildSoundCloudEmbedUrl(trackUrl: string, autoplay = true): string {
  return `https://w.soundcloud.com/player/?url=${encodeURIComponent(trackUrl)}&color=%2338bdf8&auto_play=${autoplay ? 'true' : 'false'}&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false&visual=true`;
}

export function buildPlatformOAuthUrl(
  platform: 'spotify' | 'youtube' | 'soundcloud' | 'castbox',
  clientId?: string
): string {
  switch (platform) {
    case 'spotify':
      return `https://accounts.spotify.com/authorize?response_type=token&client_id=${encodeURIComponent(clientId || 'sonix_pkce_client')}&scope=user-library-read%20playlist-read-private&redirect_uri=sonix://oauth/spotify`;
    case 'youtube':
      return 'https://accounts.google.com/o/oauth2/v2/auth?response_type=code&client_id=sonix_yt_client&scope=https://www.googleapis.com/auth/youtube.readonly&redirect_uri=sonix://oauth/youtube';
    case 'soundcloud':
      return 'https://secure.soundcloud.com/authorize?response_type=code&client_id=sonix_sc_client&redirect_uri=sonix://oauth/soundcloud';
    case 'castbox':
      return 'https://castbox.fm/oauth/authorize?client_id=sonix_cb_client&redirect_uri=sonix://oauth/castbox';
  }
}

/**
 * Resolves real metadata via live oEmbed APIs for YouTube, SoundCloud, and Spotify URLs!
 */
export async function resolveUniversalMediaLinkLive(rawUrl: string): Promise<Track | null> {
  const base = parseUniversalMediaLink(rawUrl);
  if (!base) return null;

  try {
    if (base.platform === 'youtube' && base.youtubeId) {
      const res = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${base.youtubeId}`)}&format=json`
      );
      if (res.ok) {
        const meta = (await res.json()) as { title?: string; author_name?: string; thumbnail_url?: string };
        return {
          ...base,
          title: meta.title || base.title,
          artistName: meta.author_name || base.artistName,
          coverImage: meta.thumbnail_url || `https://i.ytimg.com/vi/${base.youtubeId}/hqdefault.jpg`,
        };
      }
    } else if (base.platform === 'soundcloud' && base.soundcloudUrl) {
      const res = await fetch(
        `https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(base.soundcloudUrl)}`
      );
      if (res.ok) {
        const meta = (await res.json()) as { title?: string; author_name?: string; thumbnail_url?: string };
        return {
          ...base,
          title: meta.title || base.title,
          artistName: meta.author_name || base.artistName,
          coverImage: meta.thumbnail_url || base.coverImage,
          embedUrl: buildSoundCloudEmbedUrl(base.soundcloudUrl, true),
        };
      }
    } else if (base.platform === 'spotify' && base.spotifyId) {
      const res = await fetch(
        `https://open.spotify.com/oembed?url=${encodeURIComponent(`https://open.spotify.com/track/${base.spotifyId}`)}`
      );
      if (res.ok) {
        const meta = (await res.json()) as { title?: string; thumbnail_url?: string };
        return {
          ...base,
          title: meta.title || base.title,
          coverImage: meta.thumbnail_url || base.coverImage,
          embedUrl: buildSpotifyEmbedUrl(base.spotifyId),
        };
      }
    }
  } catch {
    // keep synchronous parsed metadata
  }
  return base;
}

/**
 * Synchronous Universal Link / Reels Audio Importer supporting Spotify, YouTube, SoundCloud, Castbox RSS, direct MP3/M4A.
 */
export function parseUniversalMediaLink(rawUrl: string): Track | null {
  const url = rawUrl.trim();
  if (!url) return null;

  let platform: PlatformSource = 'local';
  let youtubeId: string | undefined;
  let spotifyId: string | undefined;
  let soundcloudUrl: string | undefined;
  let embedUrl: string | undefined;
  let audioUrl: string | undefined;
  let title = 'Imported Stream Track';
  let artistName = 'Universal Import';
  let coverColors: [string, string, string] = ['#0EA5E9', '#8B5CF6', '#EC4899'];

  if (/youtube\.com|youtu\.be|music\.youtube\.com/i.test(url)) {
    platform = 'youtube';
    const match = url.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([a-zA-Z0-9_-]{6,15})/);
    youtubeId = match?.[1] || '4NRXx6U8ABQ';
    embedUrl = buildYouTubeEmbedUrl(youtubeId, true);
    title = `YouTube Music (${youtubeId})`;
    artistName = 'YouTube Music';
    coverColors = ['#B91C1C', '#EF4444', '#F97316'];
  } else if (/spotify\.com\/(?:intl-[a-z]+\/)?track\/([a-zA-Z0-9]+)/i.test(url)) {
    platform = 'spotify';
    const match = url.match(/track\/([a-zA-Z0-9]+)/i);
    spotifyId = match?.[1];
    embedUrl = spotifyId ? buildSpotifyEmbedUrl(spotifyId) : undefined;
    title = `Spotify Track (${spotifyId?.slice(0, 8) || 'Live'})`;
    artistName = 'Spotify';
    coverColors = ['#047857', '#1DB954', '#34D399'];
  } else if (/soundcloud\.com/i.test(url)) {
    platform = 'soundcloud';
    soundcloudUrl = url;
    embedUrl = buildSoundCloudEmbedUrl(url, true);
    title = decodeURIComponent(url.split('/').filter(Boolean).pop() || 'SoundCloud Track').replace(/-/g, ' ');
    artistName = 'SoundCloud';
    coverColors = ['#EA580C', '#F97316', '#FACC15'];
  } else if (/castbox\.fm|\.xml|rss|feed/i.test(url)) {
    platform = 'castbox';
    title = 'Castbox RSS Podcast';
    artistName = 'Castbox Podcast';
    coverColors = ['#0D9488', '#14B8A6', '#38BDF8'];
  } else if (/\.(mp3|m4a|aac|ogg|wav|opus)(\?|$)/i.test(url)) {
    platform = 'local';
    audioUrl = url;
    title = decodeURIComponent(url.split('/').pop()?.split('?')[0] || 'Direct Audio Stream');
    artistName = 'Direct Audio URL';
  } else if (/instagram\.com|tiktok\.com/i.test(url)) {
    platform = 'local';
    title = 'Reels / Short Audio Stream';
    artistName = 'Reels Audio Importer';
    coverColors = ['#DB2777', '#EC4899', '#8B5CF6'];
  }

  return {
    id: `imp-${Date.now()}`,
    title,
    artistId: 'art-imported',
    artistName,
    album: 'Universal Link Import',
    durationSec: 200,
    bpm: 120,
    genre: platform.toUpperCase(),
    platform,
    coverColors,
    coverImage: youtubeId ? `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg` : undefined,
    youtubeId,
    spotifyId,
    soundcloudUrl,
    embedUrl,
    audioUrl,
    externalUrl: url,
    offlineDownloaded: false,
    keepForever: false,
    inPrivateVault: false,
    playCount: 1,
    hasVideo: Boolean(youtubeId),
    isPodcast: platform === 'castbox',
    releaseDate: new Date().toISOString().slice(0, 10),
    lyrics: [],
  };
}
