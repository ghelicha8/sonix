import type { Artist, Track } from '../../types';

export const PIPED_INSTANCES = [
  'https://pipedapi.kavin.rocks',
  'https://pipedapi.adminforge.de',
  'https://api.piped.private.coffee',
  'https://pipedapi.leptons.xyz',
];

export const INVIDIOUS_INSTANCES = [
  'https://inv.nadeko.net/api/v1',
  'https://yewtu.be/api/v1',
];

export interface ResolvedYouTubeStreams {
  videoId: string;
  audioUrl?: string;
  videoUrl?: string;
  title?: string;
  uploader?: string;
  channelId?: string;
  thumbnailUrl?: string;
  durationSec?: number;
}

export function buildYouTubeEmbedUrl(youtubeId: string, autoplay = true): string {
  const cleanId = youtubeId.replace(/[^a-zA-Z0-9_-]/g, '');
  return `https://www.youtube.com/embed/${cleanId}?autoplay=${autoplay ? 1 : 0}&rel=0&modestbranding=1&playsinline=1&enablejsapi=1`;
}

function parseClockDuration(label?: string): number {
  if (!label) return 210;
  const parts = label.split(':').map((n) => parseInt(n, 10) || 0);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 210;
}

async function fetchJsonWithTimeout<T>(
  url: string,
  init?: RequestInit,
  timeoutMs = 5500
): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    clearTimeout(timer);
    return null;
  }
}

/**
 * Direct Zero-Key YouTube InnerTube WEB search (works cleanly on Android native & Node with zero rate-limit).
 */
async function searchYouTubeInnerTube(query: string, limit = 10): Promise<Track[]> {
  const data = await fetchJsonWithTimeout<Record<string, unknown>>(
    'https://www.youtube.com/youtubei/v1/search?prettyPrint=false',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36',
      },
      body: JSON.stringify({
        context: {
          client: {
            clientName: 'WEB',
            clientVersion: '2.20250201.00.00',
            hl: 'en',
            gl: 'US',
          },
        },
        query,
      }),
    },
    6500
  );

  if (!data) return [];

  const tracks: Track[] = [];
  const seen = new Set<string>();

  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object' || tracks.length >= limit) return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    const obj = node as Record<string, unknown>;
    if (obj.videoRenderer && typeof obj.videoRenderer === 'object') {
      const vr = obj.videoRenderer as Record<string, unknown>;
      const videoId = typeof vr.videoId === 'string' ? vr.videoId : '';
      if (videoId && !seen.has(videoId)) {
        seen.add(videoId);
        const titleRuns = (vr.title as { runs?: Array<{ text?: string }> } | undefined)?.runs;
        const title = titleRuns?.map((r) => r.text || '').join('').trim() || 'YouTube Track';
        const ownerRuns = (vr.ownerText as { runs?: Array<{ text?: string; navigationEndpoint?: { browseEndpoint?: { browseId?: string } } }> } | undefined)?.runs;
        const artistName = ownerRuns?.[0]?.text || 'YouTube Music';
        const channelId = ownerRuns?.[0]?.navigationEndpoint?.browseEndpoint?.browseId;
        const lengthText = (vr.lengthText as { simpleText?: string } | undefined)?.simpleText;
        const dur = parseClockDuration(lengthText);

        tracks.push({
          id: `yt-${videoId}`,
          title,
          artistId: channelId ? `art-yt-${channelId}` : `art-yt-${artistName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14) || 'channel'}`,
          artistName,
          album: 'YouTube Music',
          durationSec: dur,
          bpm: 120,
          genre: 'YouTube Music',
          platform: 'youtube',
          coverColors: ['#B91C1C', '#EF4444', '#F97316'],
          coverImage: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          youtubeId: videoId,
          channelId,
          embedUrl: buildYouTubeEmbedUrl(videoId, true),
          externalUrl: `https://www.youtube.com/watch?v=${videoId}`,
          offlineDownloaded: false,
          keepForever: false,
          inPrivateVault: false,
          playCount: 0,
          hasVideo: true,
          releaseDate: new Date().toISOString().slice(0, 10),
          lyrics: [],
        });
      }
      return;
    }
    for (const val of Object.values(obj)) walk(val);
  };

  walk(data);
  return tracks;
}

/**
 * Real Multi-Instance YouTube & YouTube Music Search:
 * Failover across Piped API -> Invidious API -> YouTube InnerTube WEB API (zero API key required).
 */
export async function searchYouTubeMusicLive(
  query: string,
  limit = 10,
  filter: 'music_songs' | 'videos' = 'music_songs'
): Promise<Track[]> {
  const q = query.trim();
  if (!q) return [];

  // 1. Try Piped multi-instance failover array
  for (const instance of PIPED_INSTANCES) {
    const data = await fetchJsonWithTimeout<{
      items?: Array<{
        url?: string;
        title?: string;
        thumbnail?: string;
        uploaderName?: string;
        uploaderUrl?: string;
        duration?: number;
      }>;
    }>(`${instance}/search?q=${encodeURIComponent(q)}&filter=${filter}`, undefined, 4500);

    const items = (data?.items || [])
      .filter((it) => it.url && it.url.includes('v=') && it.title)
      .slice(0, limit);

    if (items.length > 0) {
      return items.map((it) => {
        const vidMatch = it.url!.match(/v=([a-zA-Z0-9_-]{6,15})/);
        const videoId = vidMatch?.[1] || '';
        const chMatch = it.uploaderUrl?.match(/\/channel\/([a-zA-Z0-9_-]+)/);
        const channelId = chMatch?.[1];
        return {
          id: `yt-${videoId}`,
          title: it.title || 'YouTube Track',
          artistId: channelId
            ? `art-yt-${channelId}`
            : `art-yt-${(it.uploaderName || 'yt').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14)}`,
          artistName: it.uploaderName || 'YouTube Music',
          album: 'YouTube Music',
          durationSec: it.duration && it.duration > 0 ? it.duration : 210,
          bpm: 120,
          genre: 'YouTube Music',
          platform: 'youtube',
          coverColors: ['#B91C1C', '#EF4444', '#F97316'],
          coverImage: videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : it.thumbnail,
          youtubeId: videoId,
          channelId,
          embedUrl: buildYouTubeEmbedUrl(videoId, true),
          externalUrl: `https://www.youtube.com/watch?v=${videoId}`,
          offlineDownloaded: false,
          keepForever: false,
          inPrivateVault: false,
          playCount: 0,
          hasVideo: true,
          releaseDate: new Date().toISOString().slice(0, 10),
          lyrics: [],
        };
      });
    }
  }

  // 2. Try Invidious API failover
  for (const instance of INVIDIOUS_INSTANCES) {
    const items = await fetchJsonWithTimeout<
      Array<{
        videoId?: string;
        title?: string;
        author?: string;
        authorId?: string;
        lengthSeconds?: number;
      }>
    >(`${instance}/search?q=${encodeURIComponent(q)}&type=video`, undefined, 4500);

    if (Array.isArray(items) && items.length > 0) {
      const valid = items.filter((it) => it.videoId && it.title).slice(0, limit);
      if (valid.length > 0) {
        return valid.map((it) => ({
          id: `yt-${it.videoId}`,
          title: it.title!,
          artistId: it.authorId ? `art-yt-${it.authorId}` : `art-yt-${(it.author || 'yt').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14)}`,
          artistName: it.author || 'YouTube Music',
          album: 'YouTube Music',
          durationSec: it.lengthSeconds && it.lengthSeconds > 0 ? it.lengthSeconds : 210,
          bpm: 120,
          genre: 'YouTube Music',
          platform: 'youtube',
          coverColors: ['#B91C1C', '#EF4444', '#F97316'],
          coverImage: `https://i.ytimg.com/vi/${it.videoId}/hqdefault.jpg`,
          youtubeId: it.videoId,
          channelId: it.authorId,
          embedUrl: buildYouTubeEmbedUrl(it.videoId!, true),
          externalUrl: `https://www.youtube.com/watch?v=${it.videoId}`,
          offlineDownloaded: false,
          keepForever: false,
          inPrivateVault: false,
          playCount: 0,
          hasVideo: true,
          releaseDate: new Date().toISOString().slice(0, 10),
          lyrics: [],
        }));
      }
    }
  }

  // 3. Direct YouTube InnerTube WEB API fallback (works cleanly on Android native without CORS)
  return searchYouTubeInnerTube(q, limit);
}

/**
 * Resolves real highest-bitrate playable Opus/M4A audio stream + 360p-1080p video stream for a YouTube videoId.
 */
export async function resolveYouTubeStreamUrls(videoId: string): Promise<ResolvedYouTubeStreams> {
  const cleanId = videoId.replace(/[^a-zA-Z0-9_-]/g, '');
  for (const instance of PIPED_INSTANCES) {
    const data = await fetchJsonWithTimeout<{
      title?: string;
      uploader?: string;
      uploaderUrl?: string;
      thumbnailUrl?: string;
      duration?: number;
      audioStreams?: Array<{ url?: string; bitrate?: number; mimeType?: string }>;
      videoStreams?: Array<{ url?: string; quality?: string; videoOnly?: boolean }>;
    }>(`${instance}/streams/${cleanId}`, undefined, 5000);

    if (data && Array.isArray(data.audioStreams) && data.audioStreams.length > 0) {
      const sortedAudio = [...data.audioStreams]
        .filter((s) => Boolean(s.url))
        .sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
      const bestVideo = (data.videoStreams || []).find((v) => !v.videoOnly && Boolean(v.url))
        ?? (data.videoStreams || []).find((v) => Boolean(v.url));

      return {
        videoId: cleanId,
        audioUrl: sortedAudio[0]?.url,
        videoUrl: bestVideo?.url,
        title: data.title,
        uploader: data.uploader,
        channelId: data.uploaderUrl?.match(/\/channel\/([a-zA-Z0-9_-]+)/)?.[1],
        thumbnailUrl: data.thumbnailUrl || `https://i.ytimg.com/vi/${cleanId}/hqdefault.jpg`,
        durationSec: data.duration,
      };
    }
  }

  for (const instance of INVIDIOUS_INSTANCES) {
    const data = await fetchJsonWithTimeout<{
      title?: string;
      author?: string;
      authorId?: string;
      lengthSeconds?: number;
      adaptiveFormats?: Array<{ url?: string; type?: string; bitrate?: string }>;
      formatStreams?: Array<{ url?: string; qualityLabel?: string }>;
    }>(`${instance}/videos/${cleanId}`, undefined, 5000);

    if (data) {
      const bestAudio = (data.adaptiveFormats || [])
        .filter((f) => f.type?.startsWith('audio/') && Boolean(f.url))
        .sort((a, b) => parseInt(b.bitrate || '0', 10) - parseInt(a.bitrate || '0', 10))[0];
      const bestVideo = (data.formatStreams || []).find((f) => Boolean(f.url));
      if (bestAudio?.url || bestVideo?.url) {
        return {
          videoId: cleanId,
          audioUrl: bestAudio?.url,
          videoUrl: bestVideo?.url,
          title: data.title,
          uploader: data.author,
          channelId: data.authorId,
          thumbnailUrl: `https://i.ytimg.com/vi/${cleanId}/hqdefault.jpg`,
          durationSec: data.lengthSeconds,
        };
      }
    }
  }

  return {
    videoId: cleanId,
    thumbnailUrl: `https://i.ytimg.com/vi/${cleanId}/hqdefault.jpg`,
  };
}

/**
 * Fetches live YouTube artist/channel profile and top videos via Piped / Invidious failover.
 */
export async function fetchYouTubeChannelLive(channelId: string): Promise<{
  artist: Artist | null;
  tracks: Track[];
}> {
  for (const instance of PIPED_INSTANCES) {
    const data = await fetchJsonWithTimeout<{
      name?: string;
      avatarUrl?: string;
      description?: string;
      subscriberCount?: number;
      relatedStreams?: Array<{
        url?: string;
        title?: string;
        thumbnail?: string;
        duration?: number;
      }>;
    }>(`${instance}/channel/${encodeURIComponent(channelId)}`, undefined, 5000);

    if (data?.name) {
      const subs = data.subscriberCount
        ? data.subscriberCount >= 1_000_000
          ? `${(data.subscriberCount / 1_000_000).toFixed(1)}M subs`
          : `${Math.round(data.subscriberCount / 1000)}K subs`
        : 'YouTube Artist';
      const initials = data.name
        .split(/\s+/)
        .map((w) => w[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();

      const artist: Artist = {
        id: `art-yt-${channelId}`,
        name: data.name,
        handle: `@${data.name.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
        isPodcastCreator: false,
        platformPrimary: 'youtube',
        avatarColors: ['#B91C1C', '#F97316'],
        avatarImage: data.avatarUrl,
        initials: initials || 'YT',
        bio: data.description?.slice(0, 240) || 'Official YouTube Music artist channel.',
        monthlyListeners: subs,
        region: 'YouTube Music',
        followed: false,
        channelId,
        dnaGenres: [{ label: 'YouTube Music', weight: 100 }],
        liveEvents: [],
        fanCovers: [],
        directSupportUrl: `https://www.youtube.com/channel/${channelId}`,
      };

      const tracks: Track[] = (data.relatedStreams || [])
        .filter((s) => s.url && s.url.includes('v=') && s.title)
        .slice(0, 12)
        .map((s) => {
          const vid = s.url!.match(/v=([a-zA-Z0-9_-]{6,15})/)?.[1] || '';
          return {
            id: `yt-${vid}`,
            title: s.title!,
            artistId: artist.id,
            artistName: data.name!,
            album: 'YouTube Channel',
            durationSec: s.duration && s.duration > 0 ? s.duration : 210,
            bpm: 120,
            genre: 'YouTube Music',
            platform: 'youtube',
            coverColors: ['#B91C1C', '#EF4444', '#F97316'],
            coverImage: vid ? `https://i.ytimg.com/vi/${vid}/hqdefault.jpg` : s.thumbnail,
            youtubeId: vid,
            channelId,
            embedUrl: buildYouTubeEmbedUrl(vid, true),
            externalUrl: `https://www.youtube.com/watch?v=${vid}`,
            offlineDownloaded: false,
            keepForever: false,
            inPrivateVault: false,
            playCount: 0,
            hasVideo: true,
            releaseDate: new Date().toISOString().slice(0, 10),
            lyrics: [],
          };
        });

      return { artist, tracks };
    }
  }
  return { artist: null, tracks: [] };
}
