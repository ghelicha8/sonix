import { Platform } from 'react-native';
import type { Track } from '../../types';
import {
  findBestSoundCloudFullStream,
  resolveSoundCloudStreamUrl,
  searchAudiusFullTracks,
} from './soundcloudClient';
import {
  buildYouTubeEmbedUrl,
  resolveYouTubeStreamUrls,
  searchYouTubeMusicLive,
} from './youtubeClient';

export interface ResolvedFullStream {
  audioUrl: string;
  videoStreamUrl?: string;
  youtubeId?: string;
  embedUrl?: string;
  soundcloudUrl?: string;
  durationSec?: number;
  source: 'local' | 'podcast-rss' | 'youtube-innertube' | 'youtube-piped' | 'soundcloud-v2' | 'audius-full' | 'direct';
}

interface CacheEntry {
  resolved: ResolvedFullStream;
  expiresAt: number;
}

const STREAM_CACHE = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 45 * 60 * 1000;

/**
 * Detects 30-second sample preview clips (iTunes/Apple, Spotify, Deezer, SoundCloud SNIP).
 * These URLs MUST NEVER be used for full-track playback — only for 15s Hold-to-Preview!
 */
export function isShortPreviewUrl(url?: string | null): boolean {
  if (!url) return false;
  const lower = url.toLowerCase();
  return (
    lower.includes('audio-ssl.itunes.apple.com') ||
    lower.includes('mzstatic.com') ||
    lower.includes('itunes-assets') ||
    lower.includes('p.scdn.co/mp3-preview') ||
    lower.includes('cdns-preview-') ||
    lower.includes('cdnt-preview.') ||
    lower.includes('dzcdn.net/stream/c-') ||
    lower.includes('/preview/')
  );
}

function isWebHlsIncompatible(url: string): boolean {
  return Platform.OS === 'web' && (url.includes('.m3u8') || url.includes('/playlist.m3u8'));
}

function scoreMatch(candidateTitle: string, candidateArtist: string, targetTitle: string, targetArtist: string): number {
  const ct = candidateTitle.toLowerCase();
  const ca = candidateArtist.toLowerCase();
  const tt = targetTitle.toLowerCase().replace(/\(.*?\)|\[.*?\]/g, '').trim();
  const ta = targetArtist.toLowerCase().trim();
  let score = 0;
  if (tt && ct.includes(tt)) score += 50;
  if (ta && (ca.includes(ta) || ct.includes(ta))) score += 40;
  if (ct.includes('official') || ct.includes('audio')) score += 10;
  if (ct.includes('cover') || ct.includes('karaoke') || ct.includes('8d') || ct.includes('slowed')) score -= 18;
  return score;
}

/**
 * Full-Length Audio Stream Resolver:
 * Guarantees that EVERY song plays its complete full-length duration (never freezing at 0:30!).
 *
 * Resolution waterfall:
 *  1. Offline/Local/Telegram file URI (`file://`, `content://`, `localFileUri`)
 *  2. Podcast full RSS `<enclosure>` direct stream
 *  3. Existing non-preview direct full stream (`track.audioUrl` if not `isShortPreviewUrl` and not `forceRefresh`)
 *  4. Native SoundCloud v2 transcoding endpoint (`track.soundcloudTranscodingUrl`)
 *  5. Native YouTube InnerTube (`ANDROID_VR` / `IOS`) + Piped / Invidious stream resolution (`track.youtubeId`)
 *  6. Cross-platform full-length match across:
 *     - YouTube Music (`"${artist} ${title} official audio"`) -> InnerTube / Piped / Invidious
 *     - SoundCloud v2 full non-SNIP track (`"${artist} ${title}"`, duration > 55s)
 *     - Audius full-length MP3 stream (`"${artist} ${title}"`, duration > 45s)
 */
export async function resolveFullTrackStream(
  track: Track,
  options?: {
    forceRefresh?: boolean;
    skipSource?: ResolvedFullStream['source'];
    excludeSources?: ResolvedFullStream['source'][];
    preferredSource?: 'youtube' | 'soundcloud' | 'local';
    preferProgressive?: boolean;
  }
): Promise<ResolvedFullStream | null> {
  const forceRefresh = Boolean(options?.forceRefresh);
  const excluded = new Set<ResolvedFullStream['source']>(options?.excludeSources || []);
  if (options?.skipSource) excluded.add(options.skipSource);
  const preferred = options?.preferredSource;
  const preferProgressive = options?.preferProgressive ?? Platform.OS === 'web';

  // 1. Local / Offline / Telegram audio file
  if ((!preferred || preferred === 'local') && !excluded.has('local')) {
    if (track.localFileUri) {
      return {
        audioUrl: track.localFileUri,
        durationSec: track.durationSec,
        source: 'local',
      };
    }
    if (track.audioUrl && (track.audioUrl.startsWith('file://') || track.audioUrl.startsWith('content://'))) {
      return {
        audioUrl: track.audioUrl,
        durationSec: track.durationSec,
        source: 'local',
      };
    }
  }

  // 2. Podcast RSS full-length episode audio
  if (!preferred && track.isPodcast && track.audioUrl && !isShortPreviewUrl(track.audioUrl)) {
    return {
      audioUrl: track.audioUrl,
      durationSec: track.durationSec,
      source: 'podcast-rss',
    };
  }

  // 3. Cache check (45 min TTL)
  const cacheKey = `${track.id}::${preferred || 'auto'}::${preferProgressive ? 'prog' : 'any'}`;
  if (!forceRefresh) {
    const cached = STREAM_CACHE.get(cacheKey);
    if (cached && cached.expiresAt > Date.now() && !excluded.has(cached.resolved.source)) {
      return cached.resolved;
    }
  }

  // 4. Already-valid full-length direct stream
  if (
    !forceRefresh &&
    !preferred &&
    track.audioUrl &&
    !isShortPreviewUrl(track.audioUrl) &&
    !isWebHlsIncompatible(track.audioUrl) &&
    !excluded.has('direct') &&
    !excluded.has('audius-full')
  ) {
    const direct: ResolvedFullStream = {
      audioUrl: track.audioUrl,
      videoStreamUrl: track.videoStreamUrl,
      youtubeId: track.youtubeId,
      embedUrl: track.embedUrl,
      durationSec: track.durationSec,
      source: track.audioUrl.includes('audius.co') ? 'audius-full' : 'direct',
    };
    STREAM_CACHE.set(cacheKey, { resolved: direct, expiresAt: Date.now() + CACHE_TTL_MS });
    return direct;
  }

  // Helper: SoundCloud v2 direct transcoding or search
  const trySoundCloud = async (): Promise<ResolvedFullStream | null> => {
    if (excluded.has('soundcloud-v2')) return null;
    if (track.soundcloudTranscodingUrl) {
      const scUrl = await resolveSoundCloudStreamUrl(track.soundcloudTranscodingUrl);
      if (scUrl && !isWebHlsIncompatible(scUrl)) {
        return {
          audioUrl: scUrl,
          soundcloudUrl: track.soundcloudUrl,
          durationSec: track.durationSec,
          source: 'soundcloud-v2',
        };
      }
    }
    const cleanTitle = track.title.replace(/\(feat\..*?\)|\[.*?\]/gi, '').trim();
    const baseQuery = `${track.artistName} ${cleanTitle}`.trim();
    const scBest = await findBestSoundCloudFullStream(baseQuery, preferProgressive);
    if (scBest?.audioUrl && !isWebHlsIncompatible(scBest.audioUrl)) {
      return {
        audioUrl: scBest.audioUrl,
        soundcloudUrl: scBest.soundcloudUrl,
        durationSec: scBest.durationSec || track.durationSec,
        source: 'soundcloud-v2',
      };
    }
    return null;
  };

  // Helper: YouTube Direct Audio (InnerTube ANDROID_VR / IOS -> Piped -> Invidious)
  const tryYouTube = async (): Promise<ResolvedFullStream | null> => {
    const skipYtAll = excluded.has('youtube-innertube') && excluded.has('youtube-piped');
    if (skipYtAll) return null;

    if (track.youtubeId) {
      const ytStreams = await resolveYouTubeStreamUrls(track.youtubeId);
      const srcTag: ResolvedFullStream['source'] = ytStreams.source?.startsWith('innertube')
        ? 'youtube-innertube'
        : 'youtube-piped';
      if (
        ytStreams.audioUrl &&
        !isShortPreviewUrl(ytStreams.audioUrl) &&
        !isWebHlsIncompatible(ytStreams.audioUrl) &&
        !excluded.has(srcTag)
      ) {
        return {
          audioUrl: ytStreams.audioUrl,
          videoStreamUrl: ytStreams.videoUrl,
          youtubeId: track.youtubeId,
          embedUrl: buildYouTubeEmbedUrl(track.youtubeId, true),
          durationSec: ytStreams.durationSec || track.durationSec,
          source: srcTag,
        };
      }
    }

    const cleanTitle = track.title.replace(/\(feat\..*?\)|\[.*?\]/gi, '').trim();
    const baseQuery = `${track.artistName} ${cleanTitle}`.trim();
    const ytCandidates = await searchYouTubeMusicLive(`${baseQuery} official audio`, 4, 'music_songs');
    const ranked = [...ytCandidates].sort(
      (a, b) =>
        scoreMatch(b.title, b.artistName, cleanTitle, track.artistName) -
        scoreMatch(a.title, a.artistName, cleanTitle, track.artistName)
    );
    for (const cand of ranked.slice(0, 2)) {
      if (!cand.youtubeId) continue;
      const resolved = await resolveYouTubeStreamUrls(cand.youtubeId);
      const srcTag: ResolvedFullStream['source'] = resolved.source?.startsWith('innertube')
        ? 'youtube-innertube'
        : 'youtube-piped';
      if (
        resolved.audioUrl &&
        !isShortPreviewUrl(resolved.audioUrl) &&
        !isWebHlsIncompatible(resolved.audioUrl) &&
        !excluded.has(srcTag)
      ) {
        return {
          audioUrl: resolved.audioUrl,
          videoStreamUrl: resolved.videoUrl,
          youtubeId: cand.youtubeId,
          embedUrl: buildYouTubeEmbedUrl(cand.youtubeId, true),
          durationSec: resolved.durationSec || cand.durationSec || track.durationSec,
          source: srcTag,
        };
      }
    }
    return null;
  };

  // Explicit preferred source order (1-Tap Source Switcher in Player)
  if (preferred === 'soundcloud') {
    const sc = await trySoundCloud();
    if (sc) {
      STREAM_CACHE.set(cacheKey, { resolved: sc, expiresAt: Date.now() + CACHE_TTL_MS });
      return sc;
    }
  } else if (preferred === 'youtube') {
    const yt = await tryYouTube();
    if (yt) {
      STREAM_CACHE.set(cacheKey, { resolved: yt, expiresAt: Date.now() + CACHE_TTL_MS });
      return yt;
    }
  }

  // Automatic parallel waterfall: YouTube Direct Audio -> SoundCloud v2 -> Audius full MP3
  const cleanTitle = track.title.replace(/\(feat\..*?\)|\[.*?\]/gi, '').trim();
  const baseQuery = `${track.artistName} ${cleanTitle}`.trim();

  const [ytRes, scRes, audiusRes] = await Promise.allSettled([
    tryYouTube(),
    trySoundCloud(),
    !excluded.has('audius-full') ? searchAudiusFullTracks(baseQuery, 4) : Promise.resolve([]),
  ]);

  if (ytRes.status === 'fulfilled' && ytRes.value) {
    STREAM_CACHE.set(cacheKey, { resolved: ytRes.value, expiresAt: Date.now() + CACHE_TTL_MS });
    return ytRes.value;
  }

  if (scRes.status === 'fulfilled' && scRes.value) {
    STREAM_CACHE.set(cacheKey, { resolved: scRes.value, expiresAt: Date.now() + CACHE_TTL_MS });
    return scRes.value;
  }

  if (audiusRes.status === 'fulfilled' && audiusRes.value.length > 0) {
    const rankedAudius = [...audiusRes.value].sort(
      (a, b) =>
        scoreMatch(b.title, b.artistName, cleanTitle, track.artistName) -
        scoreMatch(a.title, a.artistName, cleanTitle, track.artistName)
    );
    const top = rankedAudius[0];
    if (top?.audioUrl && !isShortPreviewUrl(top.audioUrl)) {
      const res: ResolvedFullStream = {
        audioUrl: top.audioUrl,
        durationSec: top.durationSec || track.durationSec,
        source: 'audius-full',
      };
      STREAM_CACHE.set(cacheKey, { resolved: res, expiresAt: Date.now() + CACHE_TTL_MS });
      return res;
    }
  }

  return null;
}

export function clearResolvedStreamCache(trackId?: string) {
  if (!trackId) {
    STREAM_CACHE.clear();
    return;
  }
  for (const key of STREAM_CACHE.keys()) {
    if (key.startsWith(`${trackId}::`)) STREAM_CACHE.delete(key);
  }
}
