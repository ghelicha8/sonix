import {
  fetchDeezerArtistDiscography,
  searchDeezerLive,
} from '../features/aggregator/deezerClient';
import {
  clearResolvedStreamCache,
  isShortPreviewUrl,
  resolveFullTrackStream,
} from '../features/aggregator/fullStreamResolver';
import {
  fetchInstagramTrendingReelsLive,
  resolveReelAudioLinkLive,
} from '../features/aggregator/instagramTrending';
import {
  fetchPodcastEpisodesFromRss,
  fetchTopPodcastShowsLive,
  resolveCastboxOrRssUrl,
  searchPodcastShowsLive,
} from '../features/aggregator/podcastClient';
import {
  buildSoundCloudEmbedUrl,
  fetchSoundCloudArtistTracksLive,
  resolveSoundCloudOEmbed,
  searchSoundCloudArtistsLive,
  searchSoundCloudLive,
} from '../features/aggregator/soundcloudClient';
import {
  buildSpotifyEmbedUrl,
  resolveSpotifyOEmbed,
  searchSpotifyAndCatalogLive,
} from '../features/aggregator/spotifyClient';
import {
  buildYouTubeEmbedUrl,
  resolveYouTubeStreamUrls,
  searchYouTubeMusicLive,
} from '../features/aggregator/youtubeClient';
import {
  autoTranslateLyricsAll4Languages,
  fetchLiveSyncedLyrics,
  parseLrcSyncedLyrics,
  translateTextLive,
} from '../features/search-lyrics/lyricsClient';
import {
  expandMultilingualQuery,
  fetchCompleteArtistDiscography,
  runOmnisearchLive,
  searchItunesMusicDirect,
  strictMatchesArtist,
} from '../features/search-lyrics/omnisearch';
import type { Artist, PlatformSource, PodcastShow, Track } from '../types';

export {
  autoTranslateLyricsAll4Languages,
  buildSoundCloudEmbedUrl,
  buildSpotifyEmbedUrl,
  buildYouTubeEmbedUrl,
  clearResolvedStreamCache,
  expandMultilingualQuery,
  fetchCompleteArtistDiscography,
  fetchDeezerArtistDiscography,
  fetchInstagramTrendingReelsLive,
  fetchLiveSyncedLyrics,
  fetchPodcastEpisodesFromRss,
  fetchSoundCloudArtistTracksLive,
  fetchTopPodcastShowsLive,
  isShortPreviewUrl,
  parseLrcSyncedLyrics,
  resolveCastboxOrRssUrl,
  resolveFullTrackStream,
  resolveReelAudioLinkLive,
  resolveYouTubeStreamUrls,
  runOmnisearchLive,
  searchDeezerLive,
  searchItunesMusicDirect,
  searchPodcastShowsLive,
  searchSoundCloudArtistsLive,
  searchSoundCloudLive,
  searchSpotifyAndCatalogLive,
  searchYouTubeMusicLive,
  strictMatchesArtist,
  translateTextLive,
};

/**
 * Unified Live Omnisearch across ALL Real Platforms (Deezer + iTunes + Spotify + YouTube Music + SoundCloud + Podcasts + Local)
 * with Location-First Ranking, Persian <-> Finglish expansion, and Unified Top Artist Match.
 */
export async function searchAllPlatformsLive(
  query: string,
  options?: {
    platform?: 'all' | 'spotify' | 'youtube' | 'soundcloud' | 'castbox' | 'instagram';
    spotifyAccessToken?: string;
    localTracks?: Track[];
    regionCode?: string;
  }
): Promise<{ topArtist: Artist | null; tracks: Track[]; artists: Artist[]; podcasts: PodcastShow[] }> {
  const res = await runOmnisearchLive(query, options);
  return {
    topArtist: res.topArtist,
    tracks: res.tracks,
    artists: res.artists,
    podcasts: res.podcasts,
  };
}

/**
 * Resolves real metadata & playable stream via live oEmbed / RSS APIs for YouTube, SoundCloud, Spotify, and Castbox links!
 * For Spotify links (even when not logged in), resolves via `open.spotify.com/oembed` AND automatically finds a playable YouTube/SoundCloud match!
 */
export async function resolveUniversalMediaLinkLive(rawUrl: string): Promise<Track | null> {
  const url = rawUrl.trim();
  if (!url) return null;

  // Instagram Reel / TikTok Link Audio Grabber
  if (/instagram\.com|tiktok\.com/i.test(url)) {
    const reelTrack = await resolveReelAudioLinkLive(url);
    if (reelTrack) return reelTrack;
  }

  // Castbox / RSS Podcast Link
  if (/castbox\.fm|\.xml|rss|feed/i.test(url)) {
    const resolved = await resolveCastboxOrRssUrl(url);
    if (resolved.episodes[0]) {
      return resolved.episodes[0];
    }
  }

  const base = parseUniversalMediaLink(url);
  if (!base) return null;

  try {
    if (base.platform === 'youtube' && base.youtubeId) {
      const [oembedRes, streams] = await Promise.all([
        fetch(
          `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${base.youtubeId}`)}&format=json`
        ).catch(() => null),
        resolveYouTubeStreamUrls(base.youtubeId),
      ]);
      const meta = oembedRes?.ok
        ? ((await oembedRes.json()) as { title?: string; author_name?: string; thumbnail_url?: string })
        : {};
      return {
        ...base,
        title: meta.title || streams.title || base.title,
        artistName: meta.author_name || streams.uploader || base.artistName,
        coverImage: meta.thumbnail_url || streams.thumbnailUrl || base.coverImage,
        audioUrl: streams.audioUrl || base.audioUrl,
        videoStreamUrl: streams.videoUrl,
        durationSec: streams.durationSec || base.durationSec,
      };
    }

    if (base.platform === 'soundcloud' && base.soundcloudUrl) {
      const meta = await resolveSoundCloudOEmbed(base.soundcloudUrl);
      const matched = meta?.title ? await searchSoundCloudLive(meta.title, 1) : [];
      return {
        ...base,
        title: meta?.title || base.title,
        artistName: meta?.authorName || base.artistName,
        coverImage: meta?.thumbnailUrl || base.coverImage,
        audioUrl: matched[0]?.audioUrl || base.audioUrl,
        embedUrl: buildSoundCloudEmbedUrl(base.soundcloudUrl, true),
      };
    }

    if (base.platform === 'spotify' && base.spotifyId) {
      const meta = await resolveSpotifyOEmbed(`https://open.spotify.com/track/${base.spotifyId}`);
      const resolvedTitle = meta?.title || base.title;
      // Zero-Login auto-stream resolution: match Spotify title via SoundCloud / YouTube so it plays immediately!
      let matchedAudio: string | undefined;
      let matchedYtId: string | undefined;
      if (meta?.title) {
        const scMatch = await searchSoundCloudLive(meta.title, 1);
        if (scMatch[0]?.audioUrl) {
          matchedAudio = scMatch[0].audioUrl;
        } else {
          const ytMatch = await searchYouTubeMusicLive(meta.title, 1);
          matchedYtId = ytMatch[0]?.youtubeId;
        }
      }
      return {
        ...base,
        title: resolvedTitle,
        coverImage: meta?.thumbnailUrl || base.coverImage,
        audioUrl: matchedAudio || base.audioUrl,
        youtubeId: matchedYtId,
        embedUrl: buildSpotifyEmbedUrl(base.spotifyId),
      };
    }
  } catch {
    // keep parsed metadata
  }

  return base;
}

/**
 * Synchronous Universal Link Parser supporting Spotify, YouTube, SoundCloud, Instagram Reels, Castbox RSS, direct MP3/M4A.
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
    youtubeId = match?.[1];
    if (youtubeId) {
      embedUrl = buildYouTubeEmbedUrl(youtubeId, true);
      title = `YouTube Music (${youtubeId})`;
    }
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
  } else if (/instagram\.com|tiktok\.com/i.test(url)) {
    platform = 'instagram';
    title = 'Instagram / TikTok Reel Audio';
    artistName = 'Reels Audio Grab';
    coverColors = ['#DB2777', '#EC4899', '#F59E0B'];
  } else if (/castbox\.fm|\.xml|rss|feed/i.test(url)) {
    platform = 'castbox';
    title = 'Castbox RSS Podcast';
    artistName = 'Castbox Podcast';
    coverColors = ['#0D9488', '#14B8A6', '#38BDF8'];
  } else if (/\.(mp3|m4a|aac|ogg|wav|opus|flac)(\?|$)/i.test(url)) {
    platform = 'local';
    audioUrl = url;
    title = decodeURIComponent(url.split('/').pop()?.split('?')[0] || 'Direct Audio Stream');
    artistName = 'Direct Audio URL';
  }

  return {
    id: `imp-${Date.now()}`,
    title,
    artistId: `art-imp-${platform}`,
    artistName,
    album: 'Universal Link Import',
    durationSec: 210,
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
    playCount: 0,
    hasVideo: Boolean(youtubeId),
    isPodcast: platform === 'castbox',
    releaseDate: new Date().toISOString().slice(0, 10),
    lyrics: [],
  };
}
