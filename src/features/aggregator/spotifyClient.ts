import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import type { Artist, Playlist, Track } from '../../types';

WebBrowser.maybeCompleteAuthSession();

export const SPOTIFY_DISCOVERY: AuthSession.DiscoveryDocument = {
  authorizationEndpoint: 'https://accounts.spotify.com/authorize',
  tokenEndpoint: 'https://accounts.spotify.com/api/token',
};

export const SPOTIFY_SCOPES = [
  'user-read-email',
  'user-library-read',
  'user-library-modify',
  'user-follow-read',
  'user-follow-modify',
  'playlist-read-private',
  'playlist-read-collaborative',
];

export function getSpotifyRedirectUri(): string {
  return AuthSession.makeRedirectUri({
    scheme: 'sonix',
    path: 'spotify-callback',
  });
}

export function buildSpotifyEmbedUrl(spotifyId: string): string {
  const cleanId = spotifyId.replace(/[^a-zA-Z0-9]/g, '');
  return `https://open.spotify.com/embed/track/${cleanId}?utm_source=generator&theme=0`;
}

/**
 * Zero-Server Official Spotify OAuth 2.0 Authorization Code Flow with PKCE!
 * Requires ONLY a free Spotify Developer App Client ID (no backend server, no client secret).
 */
export async function loginSpotifyPKCE(clientId: string): Promise<{
  accessToken: string;
  refreshToken?: string;
  expiresIn?: number;
} | null> {
  const cleanId = clientId.trim();
  if (!cleanId) return null;

  const redirectUri = getSpotifyRedirectUri();
  const request = new AuthSession.AuthRequest({
    clientId: cleanId,
    scopes: SPOTIFY_SCOPES,
    usePKCE: true,
    redirectUri,
  });

  const result = await request.promptAsync(SPOTIFY_DISCOVERY);
  if (result.type !== 'success' || !result.params.code || !request.codeVerifier) {
    return null;
  }

  const tokenRes = await AuthSession.exchangeCodeAsync(
    {
      clientId: cleanId,
      code: result.params.code,
      redirectUri,
      extraParams: {
        code_verifier: request.codeVerifier,
      },
    },
    SPOTIFY_DISCOVERY
  );

  if (!tokenRes.accessToken) return null;
  return {
    accessToken: tokenRes.accessToken,
    refreshToken: tokenRes.refreshToken,
    expiresIn: tokenRes.expiresIn,
  };
}

/**
 * Live Spotify Search (`api.spotify.com/v1/search?type=track,artist`) when connected,
 * with open zero-login iTunes Music API catalog fallback returning real 600x600 art + direct .m4a previews.
 */
export async function searchSpotifyAndCatalogLive(
  query: string,
  spotifyAccessToken?: string,
  limit = 10
): Promise<{ tracks: Track[]; artists: Artist[] }> {
  const q = query.trim();
  if (!q) return { tracks: [], artists: [] };

  // 1. Official Spotify Web API when user connected via PKCE / Bearer token
  if (spotifyAccessToken && spotifyAccessToken.trim().length > 16) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(
        `https://api.spotify.com/v1/search?q=${encodeURIComponent(q)}&type=track,artist&limit=${limit}`,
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
          artists?: {
            items?: Array<{
              id: string;
              name: string;
              genres?: string[];
              followers?: { total?: number };
              images?: Array<{ url: string }>;
              external_urls?: { spotify?: string };
            }>;
          };
        };

        const tracks: Track[] = (json.tracks?.items || []).map((item) => ({
          id: `sp-${item.id}`,
          title: item.name,
          artistId: `art-sp-${item.artists?.[0]?.id || 'spotify'}`,
          artistName: item.artists?.map((a) => a.name).join(', ') || 'Spotify Artist',
          album: item.album?.name || 'Spotify',
          durationSec: Math.max(30, Math.round((item.duration_ms || 180000) / 1000)),
          bpm: 120,
          genre: 'Spotify',
          platform: 'spotify',
          coverColors: ['#047857', '#1DB954', '#38BDF8'],
          coverImage: item.album?.images?.[0]?.url,
          spotifyId: item.id,
          previewUrl: item.preview_url || undefined,
          embedUrl: buildSpotifyEmbedUrl(item.id),
          externalUrl: item.external_urls?.spotify || `https://open.spotify.com/track/${item.id}`,
          offlineDownloaded: false,
          keepForever: false,
          inPrivateVault: false,
          playCount: 0,
          hasVideo: false,
          isStudioOnly: true,
          releaseDate: item.album?.release_date || '2026',
          lyrics: [],
        }));

        const artists: Artist[] = (json.artists?.items || []).map((a) => {
          const total = a.followers?.total || 0;
          const followersLabel =
            total >= 1_000_000
              ? `${(total / 1_000_000).toFixed(1)}M followers`
              : total >= 1000
                ? `${Math.round(total / 1000)}K followers`
                : 'Spotify Artist';
          const initials = a.name
            .split(/\s+/)
            .map((w) => w[0])
            .join('')
            .slice(0, 2)
            .toUpperCase();
          return {
            id: `art-sp-${a.id}`,
            name: a.name,
            handle: `@${a.name.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
            isPodcastCreator: false,
            platformPrimary: 'spotify',
            avatarColors: ['#047857', '#1DB954'],
            avatarImage: a.images?.[0]?.url,
            initials: initials || 'SP',
            bio: a.genres?.length ? `Genres: ${a.genres.slice(0, 4).join(', ')}` : 'Official Spotify Artist',
            monthlyListeners: followersLabel,
            region: 'Spotify Global',
            followed: false,
            spotifyArtistId: a.id,
            dnaGenres: (a.genres || ['Pop']).slice(0, 4).map((g, i) => ({ label: g, weight: Math.max(20, 90 - i * 18) })),
            liveEvents: [],
            fanCovers: [],
            directSupportUrl: a.external_urls?.spotify || `https://open.spotify.com/artist/${a.id}`,
          };
        });

        if (tracks.length > 0 || artists.length > 0) {
          return { tracks, artists };
        }
      }
    } catch {
      // Fall through to zero-login iTunes catalog
    }
  }

  // 2. Open Zero-Login Global Music Catalog (real 600x600 art + direct .m4a streams + real artist IDs)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    const res = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=music&entity=song&limit=${limit}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (!res.ok) return { tracks: [], artists: [] };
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
        artistViewUrl?: string;
      }>;
    };

    const artistMap = new Map<string, Artist>();
    const tracks: Track[] = (data.results || [])
      .filter((r) => Boolean(r.trackId && r.trackName))
      .map((r) => {
        const artUrl = r.artworkUrl100 ? r.artworkUrl100.replace('100x100bb', '600x600bb') : undefined;
        const aId = `art-cat-${r.artistId || (r.artistName || 'artist').toLowerCase().replace(/[^a-z0-9]/g, '')}`;
        if (r.artistName && !artistMap.has(aId)) {
          const initials = r.artistName
            .split(/\s+/)
            .map((w) => w[0])
            .join('')
            .slice(0, 2)
            .toUpperCase();
          artistMap.set(aId, {
            id: aId,
            name: r.artistName,
            handle: `@${r.artistName.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
            isPodcastCreator: false,
            platformPrimary: 'spotify',
            avatarColors: ['#047857', '#1DB954'],
            avatarImage: artUrl,
            initials: initials || 'AR',
            bio: `${r.primaryGenreName || 'Music'} artist — catalog verified live.`,
            monthlyListeners: r.primaryGenreName || 'Global Catalog',
            region: 'Global',
            followed: false,
            dnaGenres: [{ label: r.primaryGenreName || 'Music', weight: 100 }],
            liveEvents: [],
            fanCovers: [],
            directSupportUrl: r.artistViewUrl || 'https://open.spotify.com',
          });
        }

        return {
          id: `sp-cat-${r.trackId}`,
          title: r.trackName!,
          artistId: aId,
          artistName: r.artistName || 'Artist',
          album: r.collectionName || 'Single',
          durationSec: Math.max(30, Math.round((r.trackTimeMillis || 180000) / 1000)),
          bpm: 118,
          genre: r.primaryGenreName || 'Music',
          platform: 'spotify',
          coverColors: ['#047857', '#1DB954', '#38BDF8'],
          coverImage: artUrl,
          previewUrl: r.previewUrl || undefined,
          externalUrl: r.trackViewUrl,
          offlineDownloaded: false,
          keepForever: false,
          inPrivateVault: false,
          playCount: 0,
          hasVideo: false,
          isStudioOnly: true,
          releaseDate: (r.releaseDate || '2026-01-01').slice(0, 10),
          lyrics: [],
        };
      });

    return { tracks, artists: Array.from(artistMap.values()) };
  } catch {
    return { tracks: [], artists: [] };
  }
}

/**
 * Fetches official Spotify Artist portrait, followers, and top tracks when Spotify token is connected.
 */
export async function fetchSpotifyArtistProfile(
  spotifyArtistId: string,
  accessToken: string
): Promise<{ artist: Artist | null; tracks: Track[] }> {
  if (!accessToken.trim()) return { artist: null, tracks: [] };
  try {
    const headers = { Authorization: `Bearer ${accessToken.trim()}` };
    const [aRes, tRes] = await Promise.all([
      fetch(`https://api.spotify.com/v1/artists/${encodeURIComponent(spotifyArtistId)}`, { headers }),
      fetch(`https://api.spotify.com/v1/artists/${encodeURIComponent(spotifyArtistId)}/top-tracks?market=US`, { headers }),
    ]);

    if (!aRes.ok) return { artist: null, tracks: [] };
    const a = (await aRes.json()) as {
      id: string;
      name: string;
      genres?: string[];
      followers?: { total?: number };
      images?: Array<{ url: string }>;
      external_urls?: { spotify?: string };
    };
    const total = a.followers?.total || 0;
    const artist: Artist = {
      id: `art-sp-${a.id}`,
      name: a.name,
      handle: `@${a.name.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
      isPodcastCreator: false,
      platformPrimary: 'spotify',
      avatarColors: ['#047857', '#1DB954'],
      avatarImage: a.images?.[0]?.url,
      initials: a.name.slice(0, 2).toUpperCase(),
      bio: a.genres?.join(' • ') || 'Official Spotify Artist',
      monthlyListeners: total >= 1_000_000 ? `${(total / 1_000_000).toFixed(1)}M followers` : `${total.toLocaleString()} followers`,
      region: 'Spotify',
      followed: false,
      spotifyArtistId: a.id,
      dnaGenres: (a.genres || ['Music']).slice(0, 4).map((g, i) => ({ label: g, weight: Math.max(20, 95 - i * 18) })),
      liveEvents: [],
      fanCovers: [],
      directSupportUrl: a.external_urls?.spotify || `https://open.spotify.com/artist/${a.id}`,
    };

    let tracks: Track[] = [];
    if (tRes.ok) {
      const tj = (await tRes.json()) as {
        tracks?: Array<{
          id: string;
          name: string;
          duration_ms: number;
          preview_url?: string | null;
          external_urls?: { spotify?: string };
          album?: { name?: string; release_date?: string; images?: Array<{ url: string }> };
        }>;
      };
      tracks = (tj.tracks || []).map((it) => ({
        id: `sp-${it.id}`,
        title: it.name,
        artistId: artist.id,
        artistName: a.name,
        album: it.album?.name || 'Top Tracks',
        durationSec: Math.max(30, Math.round((it.duration_ms || 180000) / 1000)),
        bpm: 120,
        genre: a.genres?.[0] || 'Spotify',
        platform: 'spotify',
        coverColors: ['#047857', '#1DB954', '#38BDF8'],
        coverImage: it.album?.images?.[0]?.url,
        spotifyId: it.id,
        previewUrl: it.preview_url || undefined,
        embedUrl: buildSpotifyEmbedUrl(it.id),
        externalUrl: it.external_urls?.spotify,
        offlineDownloaded: false,
        keepForever: false,
        inPrivateVault: false,
        playCount: 0,
        hasVideo: false,
        releaseDate: it.album?.release_date || '2026',
        lyrics: [],
      }));
    }
    return { artist, tracks };
  } catch {
    return { artist: null, tracks: [] };
  }
}

/**
 * Syncs the signed-in user's real Spotify playlists (`/v1/me/playlists`) and saved tracks (`/v1/me/tracks`).
 */
export async function syncSpotifyUserLibrary(accessToken: string): Promise<{
  playlists: Playlist[];
  likedTracks: Track[];
}> {
  if (!accessToken.trim()) return { playlists: [], likedTracks: [] };
  const headers = { Authorization: `Bearer ${accessToken.trim()}` };
  try {
    const [plRes, trRes] = await Promise.all([
      fetch('https://api.spotify.com/v1/me/playlists?limit=20', { headers }),
      fetch('https://api.spotify.com/v1/me/tracks?limit=30', { headers }),
    ]);

    const playlists: Playlist[] = [];
    if (plRes.ok) {
      const pj = (await plRes.json()) as {
        items?: Array<{ id: string; name: string; description?: string; images?: Array<{ url: string }> }>;
      };
      for (const p of pj.items || []) {
        playlists.push({
          id: `sp-pl-${p.id}`,
          name: p.name,
          description: p.description || 'Synced from Spotify',
          coverColor: '#1DB954',
          coverImage: p.images?.[0]?.url,
          trackIds: [],
          createdAt: new Date().toISOString(),
        });
      }
    }

    const likedTracks: Track[] = [];
    if (trRes.ok) {
      const tj = (await trRes.json()) as {
        items?: Array<{
          track?: {
            id: string;
            name: string;
            duration_ms: number;
            preview_url?: string | null;
            external_urls?: { spotify?: string };
            artists?: Array<{ id: string; name: string }>;
            album?: { name?: string; release_date?: string; images?: Array<{ url: string }> };
          };
        }>;
      };
      for (const wrap of tj.items || []) {
        const item = wrap.track;
        if (!item?.id) continue;
        likedTracks.push({
          id: `sp-${item.id}`,
          title: item.name,
          artistId: `art-sp-${item.artists?.[0]?.id || 'spotify'}`,
          artistName: item.artists?.map((a) => a.name).join(', ') || 'Spotify Artist',
          album: item.album?.name || 'Spotify Likes',
          durationSec: Math.max(30, Math.round((item.duration_ms || 180000) / 1000)),
          bpm: 120,
          genre: 'Spotify',
          platform: 'spotify',
          coverColors: ['#047857', '#1DB954', '#38BDF8'],
          coverImage: item.album?.images?.[0]?.url,
          spotifyId: item.id,
          previewUrl: item.preview_url || undefined,
          embedUrl: buildSpotifyEmbedUrl(item.id),
          externalUrl: item.external_urls?.spotify,
          offlineDownloaded: false,
          keepForever: false,
          inPrivateVault: false,
          playCount: 0,
          hasVideo: false,
          releaseDate: item.album?.release_date || '2026',
          lyrics: [],
        });
      }
    }
    return { playlists, likedTracks };
  } catch {
    return { playlists: [], likedTracks: [] };
  }
}

export async function syncSpotifyLikeTrack(spotifyId: string, accessToken: string, like: boolean): Promise<boolean> {
  if (!accessToken.trim() || !spotifyId) return false;
  try {
    const res = await fetch(`https://api.spotify.com/v1/me/tracks?ids=${encodeURIComponent(spotifyId)}`, {
      method: like ? 'PUT' : 'DELETE',
      headers: { Authorization: `Bearer ${accessToken.trim()}` },
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function syncSpotifyFollowArtist(
  spotifyArtistId: string,
  accessToken: string,
  follow: boolean
): Promise<boolean> {
  if (!accessToken.trim() || !spotifyArtistId) return false;
  try {
    const res = await fetch(
      `https://api.spotify.com/v1/me/following?type=artist&ids=${encodeURIComponent(spotifyArtistId)}`,
      {
        method: follow ? 'PUT' : 'DELETE',
        headers: { Authorization: `Bearer ${accessToken.trim()}` },
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Zero-Login Spotify Link Resolution via `open.spotify.com/oembed`.
 */
export async function resolveSpotifyOEmbed(spotifyUrl: string): Promise<{
  title?: string;
  thumbnailUrl?: string;
} | null> {
  try {
    const res = await fetch(
      `https://open.spotify.com/oembed?url=${encodeURIComponent(spotifyUrl)}`
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { title?: string; thumbnail_url?: string };
    return { title: data.title, thumbnailUrl: data.thumbnail_url };
  } catch {
    return null;
  }
}
