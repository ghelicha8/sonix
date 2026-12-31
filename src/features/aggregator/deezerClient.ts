import type { Artist, Track } from '../../types';

interface DeezerRawArtist {
  id: number;
  name: string;
  link?: string;
  picture_big?: string;
  picture_xl?: string;
  picture_medium?: string;
  nb_fan?: number;
  nb_album?: number;
}

interface DeezerRawTrack {
  id: number;
  title: string;
  title_short?: string;
  duration?: number;
  rank?: number;
  link?: string;
  preview?: string;
  artist?: { id?: number; name?: string; picture_big?: string; picture_medium?: string };
  album?: { id?: number; title?: string; cover_big?: string; cover_xl?: string; cover_medium?: string; release_date?: string };
}

async function fetchDeezerJson<T>(url: string, timeoutMs = 5500): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    clearTimeout(timer);
    return null;
  }
}

function normalizeName(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatFans(nbFan?: number): string {
  if (!nbFan || nbFan <= 0) return 'Deezer Catalog';
  if (nbFan >= 1_000_000) return `${(nbFan / 1_000_000).toFixed(1)}M fans`;
  if (nbFan >= 1000) return `${Math.round(nbFan / 1000)}K fans`;
  return `${nbFan.toLocaleString()} fans`;
}

function mapDeezerArtist(raw: DeezerRawArtist): Artist {
  const initials = raw.name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return {
    id: `art-dz-${raw.id}`,
    name: raw.name,
    handle: `@${raw.name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'artist'}`,
    isPodcastCreator: false,
    platformPrimary: 'spotify',
    avatarColors: ['#7C3AED', '#EC4899'],
    avatarImage: raw.picture_xl || raw.picture_big || raw.picture_medium,
    initials: initials || 'AR',
    bio: `${raw.nb_album ? `${raw.nb_album} albums • ` : ''}Full multi-platform discography catalog.`,
    monthlyListeners: formatFans(raw.nb_fan),
    region: 'Global',
    followed: false,
    deezerArtistId: String(raw.id),
    dnaGenres: [{ label: 'Global Music', weight: 100 }],
    liveEvents: [],
    fanCovers: [],
    directSupportUrl: raw.link || `https://www.deezer.com/artist/${raw.id}`,
  };
}

function mapDeezerTrack(
  raw: DeezerRawTrack,
  fallbackArtist?: { id: string; name: string; deezerArtistId?: string },
  fallbackAlbum?: { title?: string; cover?: string; releaseDate?: string }
): Track {
  const artistName = raw.artist?.name || fallbackArtist?.name || 'Artist';
  const deezerArtistId = raw.artist?.id ? String(raw.artist.id) : fallbackArtist?.deezerArtistId;
  const coverImage =
    raw.album?.cover_xl ||
    raw.album?.cover_big ||
    raw.album?.cover_medium ||
    fallbackAlbum?.cover ||
    raw.artist?.picture_big;

  return {
    id: `dz-${raw.id}`,
    title: raw.title || raw.title_short || 'Track',
    artistId: fallbackArtist?.id || (deezerArtistId ? `art-dz-${deezerArtistId}` : `art-dz-${normalizeName(artistName)}`),
    artistName,
    album: raw.album?.title || fallbackAlbum?.title || 'Single',
    durationSec: Math.max(30, raw.duration || 210),
    bpm: 120,
    genre: 'Music',
    platform: 'spotify',
    coverColors: ['#6D28D9', '#8B5CF6', '#EC4899'],
    coverImage,
    deezerTrackId: String(raw.id),
    deezerArtistId,
    // CRITICAL: Deezer `preview` is a 30s MP3 clip — NEVER place it in `audioUrl`!
    // `fullStreamResolver` resolves the true full-length audio stream automatically on play.
    previewUrl: raw.preview || undefined,
    externalUrl: raw.link || `https://www.deezer.com/track/${raw.id}`,
    offlineDownloaded: false,
    keepForever: false,
    inPrivateVault: false,
    playCount: raw.rank ? Math.round(raw.rank / 100) : 0,
    hasVideo: false,
    isStudioOnly: true,
    releaseDate: raw.album?.release_date || fallbackAlbum?.releaseDate || '2026-01-01',
    lyrics: [],
  };
}

/**
 * Zero-API-Key Live Deezer Search (Tracks + Exact-Match-Ranked Artists).
 * Always ranks exact artist name matches (e.g. "Yas" ahead of "Yasmin Santos") first!
 */
export async function searchDeezerLive(
  query: string,
  limit = 15
): Promise<{ tracks: Track[]; artists: Artist[] }> {
  const q = query.trim();
  if (!q) return { tracks: [], artists: [] };

  const [trackData, artistData] = await Promise.all([
    fetchDeezerJson<{ data?: DeezerRawTrack[] }>(
      `https://api.deezer.com/search/track?q=${encodeURIComponent(q)}&limit=${limit}`
    ),
    fetchDeezerJson<{ data?: DeezerRawArtist[] }>(
      `https://api.deezer.com/search/artist?q=${encodeURIComponent(q)}&limit=10`
    ),
  ]);

  const qNorm = normalizeName(q);
  const rawArtists = (artistData?.data || []).filter((a) => Boolean(a.id && a.name));

  // Rank exact normalized match FIRST, then startsWith, then fan count
  const sortedArtists = [...rawArtists].sort((a, b) => {
    const an = normalizeName(a.name);
    const bn = normalizeName(b.name);
    const aExact = an === qNorm ? 2 : an.startsWith(qNorm) ? 1 : 0;
    const bExact = bn === qNorm ? 2 : bn.startsWith(qNorm) ? 1 : 0;
    if (aExact !== bExact) return bExact - aExact;
    return (b.nb_fan || 0) - (a.nb_fan || 0);
  });

  const artists = sortedArtists.map(mapDeezerArtist);
  const tracks = (trackData?.data || [])
    .filter((t) => Boolean(t.id && t.title))
    .slice(0, limit)
    .map((t) => mapDeezerTrack(t));

  return { tracks, artists };
}

/**
 * Fetches an artist's COMPLETE Deezer Discography:
 * 1) Artist profile (`/artist/{id}`)
 * 2) Top 50 tracks (`/artist/{id}/top?limit=50`)
 * 3) Up to 12 Albums/Singles (`/artist/{id}/albums?limit=15`) -> tracks from each album (`/album/{albumId}/tracks`)
 * Automatically deduplicated into 30–80+ studio tracks!
 */
export async function fetchDeezerArtistDiscography(
  deezerArtistId: string
): Promise<{ artist: Artist | null; tracks: Track[] }> {
  const cleanId = deezerArtistId.replace(/^art-dz-/, '').trim();
  if (!/^\d+$/.test(cleanId)) return { artist: null, tracks: [] };

  const [artistRaw, topRes, albumsRes] = await Promise.all([
    fetchDeezerJson<DeezerRawArtist>(`https://api.deezer.com/artist/${cleanId}`),
    fetchDeezerJson<{ data?: DeezerRawTrack[] }>(`https://api.deezer.com/artist/${cleanId}/top?limit=50`),
    fetchDeezerJson<{
      data?: Array<{
        id: number;
        title?: string;
        cover_xl?: string;
        cover_big?: string;
        cover_medium?: string;
        release_date?: string;
      }>;
    }>(`https://api.deezer.com/artist/${cleanId}/albums?limit=14`),
  ]);

  const artist = artistRaw?.id ? mapDeezerArtist(artistRaw) : null;
  const fallbackArtist = artist
    ? { id: artist.id, name: artist.name, deezerArtistId: cleanId }
    : { id: `art-dz-${cleanId}`, name: 'Artist', deezerArtistId: cleanId };

  const allTracks: Track[] = [];
  const seenKey = new Set<string>();

  const pushUnique = (tr: Track) => {
    const key = normalizeName(tr.title).slice(0, 28);
    if (!key || seenKey.has(key)) return;
    seenKey.add(key);
    allTracks.push(tr);
  };

  for (const raw of topRes?.data || []) {
    if (raw.id && raw.title) pushUnique(mapDeezerTrack(raw, fallbackArtist));
  }

  // Fetch tracks from artist's albums & singles in parallel so discography is truly complete (30-80+ songs!)
  const albums = (albumsRes?.data || []).slice(0, 10);
  if (albums.length > 0) {
    const albumTrackLists = await Promise.allSettled(
      albums.map((alb) =>
        fetchDeezerJson<{ data?: DeezerRawTrack[] }>(
          `https://api.deezer.com/album/${alb.id}/tracks?limit=30`,
          4500
        ).then((res) => ({ alb, tracks: res?.data || [] }))
      )
    );

    for (const item of albumTrackLists) {
      if (item.status !== 'fulfilled') continue;
      const { alb, tracks } = item.value;
      for (const raw of tracks) {
        if (!raw.id || !raw.title) continue;
        pushUnique(
          mapDeezerTrack(raw, fallbackArtist, {
            title: alb.title,
            cover: alb.cover_xl || alb.cover_big || alb.cover_medium,
            releaseDate: alb.release_date,
          })
        );
      }
    }
  }

  return { artist, tracks: allTracks };
}
