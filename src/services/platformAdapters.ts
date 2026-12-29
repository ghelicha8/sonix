import type { PlatformSource, Track } from '../types';

export interface CastboxEpisode {
  id: string;
  title: string;
  pubDate: string;
  audioUrl: string;
  duration: string;
  channelTitle: string;
}

/**
 * Parses live RSS/OPML XML feeds (Castbox / Apple Podcasts / open RSS) without external XML dependencies.
 */
export function parseRssFeedXml(xmlText: string, fallbackChannel = 'Castbox RSS'): CastboxEpisode[] {
  const channelTitleMatch = xmlText.match(/<channel>[\s\S]*?<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
  const channelTitle = channelTitleMatch?.[1]?.trim() || fallbackChannel;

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

    if (titleMatch?.[1]) {
      episodes.push({
        id: `rss-${idx}-${Date.now()}`,
        title: titleMatch[1].trim(),
        pubDate: dateMatch?.[1]?.trim() || 'Recent',
        audioUrl: encMatch?.[1]?.trim() || '',
        duration: durMatch?.[1]?.trim() || '24:00',
        channelTitle,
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
    const timer = setTimeout(() => controller.abort(), 4500);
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
    // Graceful offline cache fallback
  }

  return {
    episodes: [
      {
        id: 'cb-cached-1',
        title: 'Ep. 43 — Zero-Server Audio Sync & Open RSS Future',
        pubDate: 'Dec 27, 2026',
        audioUrl: '',
        duration: '31:15',
        channelTitle: 'Sound Architects FM (Offline RSS Cache)',
      },
    ],
    live: false,
  };
}

export function buildYouTubeEmbedUrl(youtubeId: string, autoplay = true): string {
  const cleanId = youtubeId.replace(/[^a-zA-Z0-9_-]/g, '');
  return `https://www.youtube.com/embed/${cleanId}?autoplay=${autoplay ? 1 : 0}&rel=0&modestbranding=1&playsinline=1`;
}

export function buildPlatformOAuthUrl(platform: 'spotify' | 'youtube' | 'soundcloud' | 'castbox'): string {
  switch (platform) {
    case 'spotify':
      return 'https://accounts.spotify.com/authorize?response_type=code&client_id=sonix_pkce_client&scope=user-library-read%20playlist-read-private&redirect_uri=sonix://oauth/spotify';
    case 'youtube':
      return 'https://accounts.google.com/o/oauth2/v2/auth?response_type=code&client_id=sonix_yt_client&scope=https://www.googleapis.com/auth/youtube.readonly&redirect_uri=sonix://oauth/youtube';
    case 'soundcloud':
      return 'https://secure.soundcloud.com/authorize?response_type=code&client_id=sonix_sc_client&redirect_uri=sonix://oauth/soundcloud';
    case 'castbox':
      return 'https://castbox.fm/oauth/authorize?client_id=sonix_cb_client&redirect_uri=sonix://oauth/castbox';
  }
}

/**
 * Universal Link / Reels Audio Importer:
 * Parses Spotify, YouTube, SoundCloud, Instagram Reels, TikTok, or RSS URLs into an immediately playable Track.
 */
export function parseUniversalMediaLink(rawUrl: string): Track | null {
  const url = rawUrl.trim();
  if (!url) return null;

  let platform: PlatformSource = 'local';
  let youtubeId: string | undefined;
  let title = 'Imported Stream Track';
  let artistName = 'Universal Import';
  let coverColors: [string, string, string] = ['#0EA5E9', '#8B5CF6', '#EC4899'];

  if (/youtube\.com|youtu\.be/i.test(url)) {
    platform = 'youtube';
    const match = url.match(/(?:v=|youtu\.be\/|shorts\/)([a-zA-Z0-9_-]{6,15})/);
    youtubeId = match?.[1] || 'jfKfPfyJRdk';
    title = `YouTube Audio (${youtubeId})`;
    artistName = 'YouTube Music';
    coverColors = ['#DC2626', '#EF4444', '#F97316'];
  } else if (/spotify\.com/i.test(url)) {
    platform = 'spotify';
    title = 'Spotify Imported Track';
    artistName = 'Spotify Unified Bridge';
    coverColors = ['#059669', '#10B981', '#34D399'];
  } else if (/soundcloud\.com/i.test(url)) {
    platform = 'soundcloud';
    title = 'SoundCloud Stream Import';
    artistName = 'SoundCloud Creator';
    coverColors = ['#EA580C', '#F97316', '#FACC15'];
  } else if (/castbox\.fm|\.xml|rss/i.test(url)) {
    platform = 'castbox';
    title = 'Castbox RSS Episode';
    artistName = 'Castbox Podcast';
    coverColors = ['#0D9488', '#14B8A6', '#38BDF8'];
  } else if (/instagram\.com|tiktok\.com/i.test(url)) {
    platform = 'local';
    title = 'Reels / Short Extracted Audio';
    artistName = 'Reels Audio Extractor';
    coverColors = ['#DB2777', '#EC4899', '#8B5CF6'];
  }

  return {
    id: `imp-${Date.now()}`,
    title,
    artistId: 'art-aria-nova',
    artistName,
    album: 'Universal Link Import',
    durationSec: 185,
    bpm: 120,
    genre: 'Imported',
    platform,
    coverColors,
    youtubeId,
    synthScale: [261.63, 293.66, 349.23, 392.0, 440.0],
    offlineDownloaded: true,
    keepForever: false,
    inPrivateVault: false,
    playCount: 1,
    hasVideo: Boolean(youtubeId),
    isPodcast: platform === 'castbox',
    releaseDate: new Date().toISOString().slice(0, 10),
    lyrics: [
      {
        timeSec: 0,
        original: `Imported live from ${url.slice(0, 48)}`,
        en: `Imported live from ${url.slice(0, 48)}`,
        fa: `وارد شده از لینک: ${url.slice(0, 40)}`,
        ar: `تم الاستيراد من الرابط: ${url.slice(0, 40)}`,
        zh: `已从链接导入: ${url.slice(0, 40)}`,
      },
    ],
  };
}
