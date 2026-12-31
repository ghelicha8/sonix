import type { Artist, PodcastShow, Track } from '../../types';
import { fetchDeezerArtistDiscography, searchDeezerLive } from '../aggregator/deezerClient';
import { fetchPodcastEpisodesFromRss, searchPodcastShowsLive } from '../aggregator/podcastClient';
import {
  fetchSoundCloudArtistTracksLive,
  searchSoundCloudArtistsLive,
  searchSoundCloudLive,
} from '../aggregator/soundcloudClient';
import { fetchSpotifyArtistProfile, searchSpotifyAndCatalogLive } from '../aggregator/spotifyClient';
import { fetchYouTubeChannelLive, searchYouTubeMusicLive } from '../aggregator/youtubeClient';

/**
 * Bidirectional Persian <-> Finglish / Latin Artist & Query Expansion Dictionary
 * so searching "یاس" automatically queries both "یاس" AND "Yas" across Deezer, SoundCloud, YouTube, and Spotify!
 */
const PERSIAN_FINGLISH_MAP: Array<[string, string]> = [
  ['یاس', 'Yas'],
  ['شادمهر', 'Shadmehr Aghili'],
  ['شادمهر عقیلی', 'Shadmehr Aghili'],
  ['تتلو', 'Amir Tataloo'],
  ['امیر تتلو', 'Amir Tataloo'],
  ['هیچکس', 'Hichkas'],
  ['شایع', 'Shayea'],
  ['بهرام', 'Bahram'],
  ['رضا پیشرو', 'Reza Pishro'],
  ['پیشرو', 'Reza Pishro'],
  ['همایون شجریان', 'Homayoun Shajarian'],
  ['شجریان', 'Mohammadreza Shajarian'],
  ['ابی', 'Ebi'],
  ['داریوش', 'Dariush'],
  ['سیاوش قمیشی', 'Siavash Ghomayshi'],
  ['معین', 'Moein'],
  ['گوگوش', 'Googoosh'],
  ['مهراد هیدن', 'Mehrad Hidden'],
  ['سورنا', 'Ali Sorena'],
  ['علی سورنا', 'Ali Sorena'],
  ['پوتک', 'Pooria Putak'],
  ['محسن چاوشی', 'Mohsen Chavoshi'],
  ['چاوشی', 'Mohsen Chavoshi'],
  ['حامیم', 'Haamim'],
  ['سیروان خسروی', 'Sirvan Khosravi'],
  ['زانیار', 'Xaniar Khosravi'],
  ['عرفان', 'Erfan Paydar'],
  ['سپهر خلسه', 'Sepehr Khalse'],
  ['خلسه', 'Sepehr Khalse'],
  ['بهزاد لیتو', 'Behzad Leito'],
  ['لیتو', 'Behzad Leito'],
  ['علیرضا جی جی', 'Alireza JJ'],
  ['آرش', 'Arash'],
  ['تیک تاک', 'Tik Taak'],
  ['زدبازی', 'Zedbazi'],
  ['هایده', 'Hayedeh'],
  ['مهستی', 'Mahasti'],
  ['حبیب', 'Habib'],
  ['محسن یگانه', 'Mohsen Yeganeh'],
  ['رضا بهرام', 'Reza Bahram'],
  ['اشوان', 'Ashvan'],
  ['پازل بند', 'Puzzle Band'],
  ['ماکان بند', 'Macan Band'],
  ['سحر', 'Sahar'],
  ['ساسی', 'Sasy'],
  ['حصین', 'Ho3ein'],
  ['فدایی', 'Fadaei'],
  ['قاف', 'Quf'],
  ['خلوت', 'Amir Khalvat'],
  ['پارسالیپ', 'Parsalip'],
  ['سوگند', 'Sogand'],
];

const PERSIAN_CHAR_MAP: Record<string, string> = {
  آ: 'a', ا: 'a', ب: 'b', پ: 'p', ت: 't', ث: 's', ج: 'j', چ: 'ch', ح: 'h', خ: 'kh',
  د: 'd', ذ: 'z', ر: 'r', ز: 'z', ژ: 'zh', س: 's', ش: 'sh', ص: 's', ض: 'z', ط: 't',
  ظ: 'z', ع: 'a', غ: 'gh', ف: 'f', ق: 'gh', ک: 'k', ك: 'k', گ: 'g', ل: 'l', م: 'm',
  ن: 'n', و: 'o', ه: 'h', ی: 'y', ي: 'y', ة: 'h',
};

export function normalizeQueryText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[ي]/g, 'ی')
    .replace(/[ك]/g, 'ک')
    .replace(/[\u200c\u200f]/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function transliteratePersianToLatin(text: string): string {
  return text
    .split('')
    .map((ch) => PERSIAN_CHAR_MAP[ch] ?? ch)
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Expands a query into primary + cross-script alias (e.g. `"یاس"` -> `{ primary: "یاس", latinQuery: "Yas", persianQuery: "یاس" }`).
 */
export function expandMultilingualQuery(rawQuery: string): {
  original: string;
  latinQuery: string;
  persianQuery?: string;
  aliases: string[];
} {
  const original = rawQuery.trim();
  const norm = normalizeQueryText(original);
  const hasPersian = /[\u0600-\u06FF]/.test(original);

  for (const [fa, en] of PERSIAN_FINGLISH_MAP) {
    if (normalizeQueryText(fa) === norm || normalizeQueryText(en) === norm) {
      return {
        original,
        latinQuery: en,
        persianQuery: fa,
        aliases: Array.from(new Set([original, en, fa])),
      };
    }
  }

  if (hasPersian) {
    const translit = transliteratePersianToLatin(norm);
    return {
      original,
      latinQuery: translit || original,
      persianQuery: original,
      aliases: Array.from(new Set([original, translit].filter(Boolean))),
    };
  }

  return {
    original,
    latinQuery: original,
    aliases: [original],
  };
}

function trackDedupKey(track: Track): string {
  const cleanTitle = normalizeQueryText(
    track.title
      .replace(/\(.*?\)|\[.*?\]/g, '')
      .replace(/\b(official|video|audio|lyrics|music|hd|4k|hq|mv)\b/gi, '')
  ).slice(0, 28);
  const cleanArtist = normalizeQueryText(track.artistName).slice(0, 16);
  return `${cleanTitle}::${cleanArtist}`;
}

export function deduplicateTracks(tracks: Track[]): Track[] {
  const seen = new Set<string>();
  const out: Track[] = [];
  for (const tr of tracks) {
    const key = trackDedupKey(tr);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(tr);
  }
  return out;
}

/**
 * Merges matching artist records across Deezer, SoundCloud, Spotify, and YouTube into ONE unified Artist entity
 * carrying `deezerArtistId`, `soundcloudUserId`, `spotifyArtistId`, and `channelId` simultaneously!
 */
function buildUnifiedArtists(allArtists: Artist[], queryAliases: string[]): {
  topArtist: Artist | null;
  artists: Artist[];
} {
  const aliasNorms = queryAliases.map(normalizeQueryText).filter(Boolean);
  const byNorm = new Map<string, Artist>();

  const isExactAlias = (name: string) => {
    const n = normalizeQueryText(name);
    return aliasNorms.some((a) => n === a || n.startsWith(`${a} `) || a.startsWith(`${n} `));
  };

  for (const art of allArtists) {
    const key = normalizeQueryText(art.name);
    if (!key) continue;
    // Merge exact alias variants (e.g. "YAS" and "Yas" and "یاس") under the primary Latin key when matched
    const mergeKey = isExactAlias(art.name) && aliasNorms[1] ? `alias::${aliasNorms[1]}` : key;
    const existing = byNorm.get(mergeKey);
    if (!existing) {
      byNorm.set(mergeKey, { ...art });
    } else {
      byNorm.set(mergeKey, {
        ...existing,
        // Prefer high-res portrait & richer follower count
        avatarImage: existing.avatarImage || art.avatarImage,
        deezerArtistId: existing.deezerArtistId || art.deezerArtistId,
        soundcloudUserId: existing.soundcloudUserId || art.soundcloudUserId,
        spotifyArtistId: existing.spotifyArtistId || art.spotifyArtistId,
        channelId: existing.channelId || art.channelId,
        monthlyListeners:
          existing.monthlyListeners.includes('followers') || existing.monthlyListeners.includes('fans')
            ? existing.monthlyListeners
            : art.monthlyListeners,
        bio: existing.bio.length >= art.bio.length ? existing.bio : art.bio,
      });
    }
  }

  const scored = Array.from(byNorm.values()).sort((a, b) => {
    const an = normalizeQueryText(a.name);
    const bn = normalizeQueryText(b.name);
    const scoreOf = (art: Artist, normName: string) => {
      let s = 0;
      if (aliasNorms.includes(normName)) s += 100;
      else if (aliasNorms.some((al) => normName.startsWith(al))) s += 60;
      if (art.deezerArtistId) s += 20;
      if (art.soundcloudUserId) s += 20;
      if (art.spotifyArtistId) s += 20;
      if (art.channelId) s += 10;
      if (art.avatarImage) s += 10;
      return s;
    };
    return scoreOf(b, bn) - scoreOf(a, an);
  });

  const topCandidate = scored[0] || null;
  const topNorm = topCandidate ? normalizeQueryText(topCandidate.name) : '';
  const hasStrongTopArtist =
    topCandidate !== null &&
    (aliasNorms.some((al) => topNorm === al || topNorm.includes(al) || al.includes(topNorm)) ||
      Boolean(topCandidate.deezerArtistId || topCandidate.soundcloudUserId || topCandidate.spotifyArtistId));

  return {
    topArtist: hasStrongTopArtist ? topCandidate : null,
    artists: scored,
  };
}

export interface OmnisearchResult {
  topArtist: Artist | null;
  tracks: Track[];
  artists: Artist[];
  podcasts: PodcastShow[];
  expandedQuery: string;
}

/**
 * True Parallel Multi-Platform Omnisearch:
 * Searches Deezer + SoundCloud v2 (tracks & users) + YouTube Music + Spotify + Podcasts + Local/Telegram
 * simultaneously with Persian <-> Finglish expansion, ranking exact Artist Match as a Unified Top Artist Card!
 */
export async function runOmnisearchLive(
  query: string,
  options?: {
    platform?: 'all' | 'spotify' | 'youtube' | 'soundcloud' | 'castbox' | 'instagram';
    spotifyAccessToken?: string;
    localTracks?: Track[];
  }
): Promise<OmnisearchResult> {
  const q = query.trim();
  if (!q) {
    return { topArtist: null, tracks: [], artists: [], podcasts: [], expandedQuery: '' };
  }

  const expanded = expandMultilingualQuery(q);
  const plat = options?.platform || 'all';

  if (plat === 'instagram') {
    const [ytReels, scReels] = await Promise.allSettled([
      searchYouTubeMusicLive(`${expanded.latinQuery} reels trending`, 10),
      searchSoundCloudLive(`${expanded.latinQuery} remix reels`, 10),
    ]);
    const reelsTracks: Track[] = [];
    if (scReels.status === 'fulfilled') {
      reelsTracks.push(
        ...scReels.value.map((t) => ({ ...t, platform: 'instagram' as const, genre: 'Reels Trending' }))
      );
    }
    if (ytReels.status === 'fulfilled') {
      reelsTracks.push(
        ...ytReels.value.map((t) => ({ ...t, platform: 'instagram' as const, genre: 'Reels Trending' }))
      );
    }
    return {
      topArtist: null,
      tracks: deduplicateTracks(reelsTracks),
      artists: [],
      podcasts: [],
      expandedQuery: expanded.latinQuery,
    };
  }

  const localMatches = (options?.localTracks || []).filter((t) => {
    const hay = normalizeQueryText(`${t.title} ${t.artistName} ${t.album}`);
    return expanded.aliases.some((al) => hay.includes(normalizeQueryText(al)));
  });

  const runDeezer = plat === 'all' || plat === 'spotify';
  const runSpotify = plat === 'all' || plat === 'spotify';
  const runYoutube = plat === 'all' || plat === 'youtube';
  const runSoundCloud = plat === 'all' || plat === 'soundcloud';
  const runPodcasts = plat === 'all' || plat === 'castbox';

  const [dzRes, spRes, ytRes, ytLatinRes, scRes, scArtRes, podRes] = await Promise.allSettled([
    runDeezer ? searchDeezerLive(expanded.latinQuery, plat === 'all' ? 12 : 20) : Promise.resolve({ tracks: [], artists: [] }),
    runSpotify
      ? searchSpotifyAndCatalogLive(expanded.latinQuery, options?.spotifyAccessToken, plat === 'all' ? 8 : 16)
      : Promise.resolve({ tracks: [], artists: [] }),
    runYoutube
      ? searchYouTubeMusicLive(expanded.original, plat === 'all' ? 10 : 18)
      : Promise.resolve([]),
    runYoutube && expanded.latinQuery.toLowerCase() !== expanded.original.toLowerCase()
      ? searchYouTubeMusicLive(expanded.latinQuery, 8)
      : Promise.resolve([]),
    runSoundCloud
      ? searchSoundCloudLive(expanded.original, plat === 'all' ? 12 : 20)
      : Promise.resolve([]),
    runSoundCloud
      ? searchSoundCloudArtistsLive(expanded.latinQuery, 8)
      : Promise.resolve([]),
    runPodcasts
      ? searchPodcastShowsLive(expanded.original, plat === 'all' ? 8 : 18)
      : Promise.resolve([]),
  ]);

  const collectedTracks: Track[] = [...localMatches];
  const collectedArtists: Artist[] = [];
  let podcasts: PodcastShow[] = [];

  if (dzRes.status === 'fulfilled') {
    collectedTracks.push(...dzRes.value.tracks);
    collectedArtists.push(...dzRes.value.artists);
  }
  if (scRes.status === 'fulfilled') {
    collectedTracks.push(...scRes.value);
  }
  if (scArtRes.status === 'fulfilled') {
    collectedArtists.push(...scArtRes.value);
  }
  if (ytRes.status === 'fulfilled') {
    collectedTracks.push(...ytRes.value);
  }
  if (ytLatinRes.status === 'fulfilled') {
    collectedTracks.push(...ytLatinRes.value);
  }
  if (spRes.status === 'fulfilled') {
    collectedTracks.push(...spRes.value.tracks);
    collectedArtists.push(...spRes.value.artists);
  }
  if (podRes.status === 'fulfilled') {
    podcasts = podRes.value;
    if (podcasts[0]?.feedUrl && plat === 'castbox') {
      const topRss = await fetchPodcastEpisodesFromRss(podcasts[0].feedUrl, podcasts[0]);
      if (topRss.episodes.length > 0) {
        collectedTracks.push(...topRss.episodes.slice(0, 6));
      }
    }
  }

  // Synthesize artist entries from YouTube results when needed
  for (const tr of collectedTracks) {
    if (tr.platform === 'youtube' && tr.artistName && tr.artistName !== 'YouTube Music') {
      collectedArtists.push({
        id: tr.artistId,
        name: tr.artistName,
        handle: `@${tr.artistName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'artist'}`,
        isPodcastCreator: false,
        platformPrimary: 'youtube',
        avatarColors: ['#B91C1C', '#F97316'],
        avatarImage: tr.coverImage,
        initials: tr.artistName.slice(0, 2).toUpperCase(),
        bio: 'YouTube Music verified artist channel.',
        monthlyListeners: 'YouTube Music',
        region: 'Global',
        followed: false,
        channelId: tr.channelId,
        dnaGenres: [{ label: 'YouTube Music', weight: 100 }],
        liveEvents: [],
        fanCovers: [],
        directSupportUrl: tr.externalUrl || 'https://music.youtube.com',
      });
    }
  }

  const unified = buildUnifiedArtists(collectedArtists, expanded.aliases);
  const dedupedTracks = deduplicateTracks(collectedTracks);

  // Link matching tracks to topArtist ID so tapping artist card immediately displays rich catalog
  const topArtist = unified.topArtist;
  const normalizedTracks = topArtist
    ? dedupedTracks.map((tr) => {
        const ta = normalizeQueryText(tr.artistName);
        const matchesTop = expanded.aliases.some((al) => {
          const na = normalizeQueryText(al);
          return ta === na || ta.includes(na);
        });
        return matchesTop ? { ...tr, artistId: topArtist.id } : tr;
      })
    : dedupedTracks;

  return {
    topArtist,
    tracks: normalizedTracks,
    artists: unified.artists,
    podcasts,
    expandedQuery: expanded.latinQuery,
  };
}

/**
 * Fetches an artist's COMPLETE multi-platform discography (30–80+ songs!)
 * by merging:
 *  1. Deezer Top 50 + Artist Albums -> All Album Tracks
 *  2. SoundCloud v2 `/users/{id}/tracks?limit=50` (auto-discovering userId if missing)
 *  3. YouTube Music Songs + Official Music Videos
 *  4. Spotify Official Top Tracks (if user connected Spotify)
 */
export async function fetchCompleteArtistDiscography(
  artist: Artist,
  spotifyAccessToken?: string
): Promise<{
  enrichedArtist: Artist;
  allTracks: Track[];
  topTracks: Track[];
  musicVideos: Track[];
  sourcesLoaded: string[];
}> {
  const expanded = expandMultilingualQuery(artist.name);
  const primarySearchName = expanded.latinQuery || artist.name;

  // Resolve missing platform IDs in parallel first if we don't have them yet
  let deezerArtistId = artist.deezerArtistId;
  let soundcloudUserId = artist.soundcloudUserId;

  if (!deezerArtistId || !soundcloudUserId) {
    const [dzSearch, scUsers] = await Promise.allSettled([
      !deezerArtistId ? searchDeezerLive(primarySearchName, 5) : Promise.resolve({ tracks: [], artists: [] }),
      !soundcloudUserId ? searchSoundCloudArtistsLive(primarySearchName, 5) : Promise.resolve([]),
    ]);
    if (!deezerArtistId && dzSearch.status === 'fulfilled') {
      const exactDz = dzSearch.value.artists[0];
      if (exactDz?.deezerArtistId) deezerArtistId = exactDz.deezerArtistId;
    }
    if (!soundcloudUserId && scUsers.status === 'fulfilled') {
      const exactSc = scUsers.value[0];
      if (exactSc?.soundcloudUserId) soundcloudUserId = exactSc.soundcloudUserId;
    }
  }

  const [dzDiscog, scArtistTracks, scSearchTracks, ytSongs, ytVideos, ytChannel, spProfile] =
    await Promise.allSettled([
      deezerArtistId
        ? fetchDeezerArtistDiscography(deezerArtistId)
        : Promise.resolve({ artist: null, tracks: [] }),
      soundcloudUserId
        ? fetchSoundCloudArtistTracksLive(soundcloudUserId, 50)
        : Promise.resolve([]),
      searchSoundCloudLive(primarySearchName, 16),
      searchYouTubeMusicLive(`${primarySearchName} songs`, 18, 'music_songs'),
      searchYouTubeMusicLive(`${primarySearchName} official music video`, 10, 'videos'),
      artist.channelId
        ? fetchYouTubeChannelLive(artist.channelId)
        : Promise.resolve({ artist: null, tracks: [] }),
      artist.spotifyArtistId && spotifyAccessToken
        ? fetchSpotifyArtistProfile(artist.spotifyArtistId, spotifyAccessToken)
        : Promise.resolve({ artist: null, tracks: [] }),
    ]);

  const sourcesLoaded: string[] = [];
  const mergedTracks: Track[] = [];
  let enrichedArtist: Artist = {
    ...artist,
    deezerArtistId,
    soundcloudUserId,
  };

  if (dzDiscog.status === 'fulfilled') {
    if (dzDiscog.value.artist) {
      enrichedArtist = {
        ...enrichedArtist,
        avatarImage: enrichedArtist.avatarImage || dzDiscog.value.artist.avatarImage,
        monthlyListeners:
          dzDiscog.value.artist.monthlyListeners !== 'Deezer Catalog'
            ? dzDiscog.value.artist.monthlyListeners
            : enrichedArtist.monthlyListeners,
        bio: dzDiscog.value.artist.bio || enrichedArtist.bio,
      };
    }
    if (dzDiscog.value.tracks.length > 0) {
      sourcesLoaded.push(`Deezer (${dzDiscog.value.tracks.length})`);
      mergedTracks.push(...dzDiscog.value.tracks.map((t) => ({ ...t, artistId: artist.id })));
    }
  }

  if (scArtistTracks.status === 'fulfilled' && scArtistTracks.value.length > 0) {
    sourcesLoaded.push(`SoundCloud (${scArtistTracks.value.length})`);
    mergedTracks.push(...scArtistTracks.value.map((t) => ({ ...t, artistId: artist.id })));
  } else if (scSearchTracks.status === 'fulfilled' && scSearchTracks.value.length > 0) {
    const filteredSc = scSearchTracks.value.filter((t) => {
      const hay = normalizeQueryText(`${t.artistName} ${t.title}`);
      return expanded.aliases.some((al) => hay.includes(normalizeQueryText(al)));
    });
    if (filteredSc.length > 0) {
      sourcesLoaded.push(`SoundCloud (${filteredSc.length})`);
      mergedTracks.push(...filteredSc.map((t) => ({ ...t, artistId: artist.id })));
    }
  }

  if (spProfile.status === 'fulfilled' && spProfile.value.tracks.length > 0) {
    sourcesLoaded.push(`Spotify (${spProfile.value.tracks.length})`);
    mergedTracks.push(...spProfile.value.tracks.map((t) => ({ ...t, artistId: artist.id })));
  }

  if (ytChannel.status === 'fulfilled' && ytChannel.value.tracks.length > 0) {
    sourcesLoaded.push(`YouTube Channel (${ytChannel.value.tracks.length})`);
    mergedTracks.push(...ytChannel.value.tracks.map((t) => ({ ...t, artistId: artist.id })));
  }

  if (ytSongs.status === 'fulfilled' && ytSongs.value.length > 0) {
    sourcesLoaded.push(`YouTube Music (${ytSongs.value.length})`);
    mergedTracks.push(...ytSongs.value.map((t) => ({ ...t, artistId: artist.id })));
  }

  const dedupedAll = deduplicateTracks(mergedTracks);
  const topTracks = dedupedAll.slice(0, 12);

  const musicVideosRaw: Track[] = [];
  if (ytVideos.status === 'fulfilled') {
    musicVideosRaw.push(...ytVideos.value.map((t) => ({ ...t, artistId: artist.id, hasVideo: true })));
  }
  const musicVideos = deduplicateTracks([
    ...musicVideosRaw,
    ...dedupedAll.filter((t) => t.hasVideo || Boolean(t.youtubeId)),
  ]).slice(0, 12);

  return {
    enrichedArtist,
    allTracks: dedupedAll,
    topTracks,
    musicVideos,
    sourcesLoaded,
  };
}
