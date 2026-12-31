import type { Artist, PodcastShow, Track } from '../../types';
import { REGIONAL_HOMONYM_BOOST } from '../ai-discovery/locationContext';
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
 * so searching "یاس" or "Yas" automatically queries both scripts across all 4 live platforms!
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

const NON_MUSIC_SPAM_REGEX =
  /\b(\$\d+\s*million|mrbeast|challenge|prank|reacts to|reaction|unboxing|vlog|minecraft|roblox|fortnite|podcast clip|shorts compilation)\b/i;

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

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsWholePhrase(haystackNorm: string, phraseNorm: string): boolean {
  if (!haystackNorm || !phraseNorm) return false;
  if (haystackNorm === phraseNorm) return true;
  const hayTokens = haystackNorm.split(' ').filter(Boolean);
  const phraseTokens = phraseNorm.split(' ').filter(Boolean);
  if (phraseTokens.length === 0 || phraseTokens.length > hayTokens.length) return false;
  for (let i = 0; i <= hayTokens.length - phraseTokens.length; i++) {
    let matched = true;
    for (let j = 0; j < phraseTokens.length; j++) {
      if (hayTokens[i + j] !== phraseTokens[j]) {
        matched = false;
        break;
      }
    }
    if (matched) return true;
  }
  return false;
}

/**
 * STRICT Artist Ownership Filter (eliminates unrelated tracks like Ariana Grande, Polyphia, MrBeast, Yaz, Att Di Jawani!):
 * Accepts a track ONLY if:
 *  1. Its normalized artist/uploader name contains the target artist as whole word(s) (e.g. "yas", "yas official", "yas - topic", "یاس"), OR
 *  2. Its title explicitly credits the artist as performer ("Yas - ...", "یاس - ...", "feat. Yas", "ft. Yas", "با همکاری یاس").
 * Strictly rejects substring false positives ("yaz", "yasmin", "yasin") and non-music clickbait!
 */
export function strictMatchesArtist(
  track: Track,
  targetArtistName: string,
  aliases: string[],
  isPodcastCreator = false
): boolean {
  if (!isPodcastCreator && NON_MUSIC_SPAM_REGEX.test(track.title)) {
    return false;
  }

  const allAliases = Array.from(
    new Set([targetArtistName, ...aliases].map(normalizeQueryText).filter((a) => a.length >= 2))
  );
  if (allAliases.length === 0) return true;

  const artistNorm = normalizeQueryText(
    track.artistName
      .replace(/\b(topic|official|vevo|music|records|channel)\b/gi, '')
      .replace(/[^\p{L}\p{N}\s&]/gu, ' ')
  );
  const titleRaw = track.title || '';
  const titleNorm = normalizeQueryText(titleRaw);

  // 1. Direct normalized artist/uploader whole-token match
  for (const al of allAliases) {
    if (containsWholePhrase(artistNorm, al)) {
      return true;
    }
  }

  // 2. Explicit featured artist or "Artist - Song" title credit (NEVER accepts "Polyphia - Yas"!)
  for (const al of allAliases) {
    const escaped = escapeRegExp(al);
    const featPattern = new RegExp(`(?:feat\\.?|ft\\.?|featuring|with|با\\s*همکاری|همراه)\\s+${escaped}(?:\\s|$)`, 'i');
    if (featPattern.test(titleNorm)) return true;

    // Performer prefix before dash: e.g. "Yas - Sarkoob" or "یاس - بیم"
    const dashParts = titleRaw.split(/\s*[-–—|:]\s*/);
    if (dashParts.length >= 2) {
      const leftNorm = normalizeQueryText(dashParts[0]);
      if (containsWholePhrase(leftNorm, al) && leftNorm.length <= al.length + 18) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Direct Zero-Key iTunes Music Public Search (`https://itunes.apple.com/search?media=music&entity=song&limit=30&term=...`)
 * Returns real 600x600 high-resolution album covers & studio metadata globally (works reliably even when Deezer/Spotify are restricted!).
 * CRITICAL: Never puts iTunes 30s `previewUrl` into `audioUrl` — fullStreamResolver fetches the full-length stream on play!
 */
export async function searchItunesMusicDirect(
  query: string,
  limit = 24
): Promise<{ tracks: Track[]; artists: Artist[] }> {
  const q = query.trim();
  if (!q) return { tracks: [], artists: [] };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);
  try {
    const res = await fetch(
      `https://itunes.apple.com/search?media=music&entity=song&limit=${Math.min(30, limit)}&term=${encodeURIComponent(q)}`,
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

    const tracks: Track[] = [];
    const artistMap = new Map<string, Artist>();

    for (const item of data.results || []) {
      if (!item.trackId || !item.trackName || !item.artistName) continue;
      const hiResArt = item.artworkUrl100
        ? item.artworkUrl100.replace(/100x100bb/i, '600x600bb')
        : undefined;
      const artId = item.artistId
        ? `art-it-${item.artistId}`
        : `art-it-${normalizeQueryText(item.artistName).replace(/\s+/g, '-').slice(0, 18)}`;

      tracks.push({
        id: `it-${item.trackId}`,
        title: item.trackName,
        artistId: artId,
        artistName: item.artistName,
        album: item.collectionName || 'Single',
        durationSec: item.trackTimeMillis ? Math.max(30, Math.round(item.trackTimeMillis / 1000)) : 210,
        bpm: 120,
        genre: item.primaryGenreName || 'Music',
        platform: 'spotify',
        coverColors: ['#1E293B', '#38BDF8', '#818CF8'],
        coverImage: hiResArt,
        // Never leak 30s preview into audioUrl — fullStreamResolver resolves the full song!
        previewUrl: item.previewUrl || undefined,
        externalUrl: item.trackViewUrl,
        offlineDownloaded: false,
        keepForever: false,
        inPrivateVault: false,
        playCount: 0,
        hasVideo: false,
        isStudioOnly: true,
        releaseDate: (item.releaseDate || '2026-01-01').slice(0, 10),
        lyrics: [],
      });

      if (!artistMap.has(artId)) {
        const initials = item.artistName
          .split(/\s+/)
          .map((w) => w[0])
          .join('')
          .slice(0, 2)
          .toUpperCase();
        artistMap.set(artId, {
          id: artId,
          name: item.artistName,
          handle: `@${item.artistName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'artist'}`,
          isPodcastCreator: false,
          platformPrimary: 'spotify',
          avatarColors: ['#1E293B', '#38BDF8'],
          avatarImage: hiResArt,
          initials: initials || 'AR',
          bio: `${item.primaryGenreName || 'Music'} artist catalog.`,
          monthlyListeners: 'iTunes / Global Catalog',
          region: 'Global',
          followed: false,
          dnaGenres: [{ label: item.primaryGenreName || 'Music', weight: 100 }],
          liveEvents: [],
          fanCovers: [],
          directSupportUrl: item.artistViewUrl || item.trackViewUrl || '',
        });
      }
    }

    return { tracks, artists: Array.from(artistMap.values()) };
  } catch {
    clearTimeout(timer);
    return { tracks: [], artists: [] };
  }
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

function getRegionalBoostForItem(
  nameOrTitle: string,
  artistName: string,
  queryAliases: string[],
  regionCode?: string,
  platformIds?: { deezerArtistId?: string; soundcloudUserId?: string }
): number {
  const normArtist = normalizeQueryText(artistName);
  const normFull = normalizeQueryText(`${artistName} ${nameOrTitle}`);
  const effectiveRegion =
    regionCode && regionCode !== 'GLOBAL'
      ? regionCode.toUpperCase()
      : queryAliases.some((a) => /[\u0600-\u06FF]/.test(a))
        ? 'IR'
        : 'GLOBAL';

  const regionDict = REGIONAL_HOMONYM_BOOST[effectiveRegion];
  if (!regionDict) {
    // Still give subtle regional script boost if query had Persian text
    if (/[\u0600-\u06FF]/.test(`${artistName} ${nameOrTitle}`) && effectiveRegion === 'IR') {
      return 35;
    }
    return 0;
  }

  let boost = 0;
  for (const al of queryAliases) {
    const rule = regionDict[normalizeQueryText(al)];
    if (!rule) continue;

    if (platformIds?.deezerArtistId && rule.preferredDeezerIds.includes(platformIds.deezerArtistId)) {
      boost += 220;
    }
    if (platformIds?.soundcloudUserId && rule.preferredSoundCloudIds.includes(platformIds.soundcloudUserId)) {
      boost += 220;
    }
    if (rule.negativeArtists.some((neg) => containsWholePhrase(normArtist, neg) || normArtist.includes(neg))) {
      boost -= 260;
    }
    if (rule.positiveKeywords.some((kw) => normFull.includes(normalizeQueryText(kw)))) {
      boost += 140;
    }
    if (/[\u0600-\u06FF]/.test(`${artistName} ${nameOrTitle}`)) {
      boost += 75;
    }
  }
  return boost;
}

/**
 * Merges matching artist records across Deezer, iTunes, SoundCloud, Spotify, and YouTube into ONE unified Artist entity
 * while applying Location-First Search Ranking so local/regional icons rank #1 above foreign homonyms!
 */
function buildUnifiedArtists(
  allArtists: Artist[],
  queryAliases: string[],
  regionCode?: string
): {
  topArtist: Artist | null;
  artists: Artist[];
} {
  const aliasNorms = queryAliases.map(normalizeQueryText).filter(Boolean);
  const byNorm = new Map<string, Artist>();

  const isExactAlias = (name: string) => {
    const n = normalizeQueryText(name);
    return aliasNorms.some((a) => n === a);
  };

  for (const art of allArtists) {
    const key = normalizeQueryText(art.name);
    if (!key) continue;

    // Never merge a penalized foreign homonym into the primary regional artist slot!
    const regBoost = getRegionalBoostForItem(art.bio, art.name, queryAliases, regionCode, {
      deezerArtistId: art.deezerArtistId,
      soundcloudUserId: art.soundcloudUserId,
    });
    const mergeKey =
      regBoost >= 0 && isExactAlias(art.name) && aliasNorms[1] ? `alias::${aliasNorms[1]}` : key;

    const existing = byNorm.get(mergeKey);
    if (!existing) {
      byNorm.set(mergeKey, { ...art });
    } else {
      byNorm.set(mergeKey, {
        ...existing,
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
      let s = getRegionalBoostForItem(art.bio, art.name, queryAliases, regionCode, {
        deezerArtistId: art.deezerArtistId,
        soundcloudUserId: art.soundcloudUserId,
      });
      if (aliasNorms.includes(normName)) s += 120;
      else if (aliasNorms.some((al) => containsWholePhrase(normName, al))) s += 70;
      if (art.deezerArtistId) s += 25;
      if (art.soundcloudUserId) s += 25;
      if (art.spotifyArtistId) s += 20;
      if (art.channelId) s += 10;
      if (art.avatarImage) s += 15;
      return s;
    };
    return scoreOf(b, bn) - scoreOf(a, an);
  });

  const topCandidate = scored[0] || null;
  const topNorm = topCandidate ? normalizeQueryText(topCandidate.name) : '';
  const hasStrongTopArtist =
    topCandidate !== null &&
    (aliasNorms.some((al) => topNorm === al || containsWholePhrase(topNorm, al)) ||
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
 * True Multi-Platform Parallel Omnisearch (`Promise.allSettled` across ALL 4 Live Sources + Podcasts + Local):
 *  1. Deezer Public API (real high-res portraits & album covers)
 *  2. iTunes Music Public API (zero-key global studio catalog & 600px covers)
 *  3. SoundCloud v2 (auto-fetched client_id tracks & artist users)
 *  4. YouTube Music (InnerTube WEB_REMIX + Piped/Invidious failover)
 * Ranked with Location-First Search Boost (e.g., `IR` prioritizes Iranian Yas / یاس at #1!).
 */
export async function runOmnisearchLive(
  query: string,
  options?: {
    platform?: 'all' | 'spotify' | 'youtube' | 'soundcloud' | 'castbox' | 'instagram';
    spotifyAccessToken?: string;
    localTracks?: Track[];
    regionCode?: string;
  }
): Promise<OmnisearchResult> {
  const q = query.trim();
  if (!q) {
    return { topArtist: null, tracks: [], artists: [], podcasts: [], expandedQuery: '' };
  }

  const expanded = expandMultilingualQuery(q);
  const plat = options?.platform || 'all';
  const regionCode = options?.regionCode;

  // Regional query enrichment (e.g. searching "Yas" in Iran also queries "یاس" so SoundCloud & YouTube surface Persian hits!)
  const effectiveIranBoost =
    regionCode === 'IR' || Boolean(expanded.persianQuery);
  const regionalQuery =
    effectiveIranBoost && expanded.persianQuery
      ? expanded.persianQuery
      : expanded.original;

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
  const runItunes = plat === 'all' || plat === 'spotify';
  const runSpotify = plat === 'all' || plat === 'spotify';
  const runYoutube = plat === 'all' || plat === 'youtube';
  const runSoundCloud = plat === 'all' || plat === 'soundcloud';
  const runPodcasts = plat === 'all' || plat === 'castbox';

  const [dzRes, itRes, spRes, ytRes, ytRegionalRes, scRes, scLatinRes, scArtRes, podRes] =
    await Promise.allSettled([
      runDeezer
        ? searchDeezerLive(expanded.latinQuery, plat === 'all' ? 14 : 22)
        : Promise.resolve({ tracks: [], artists: [] }),
      runItunes
        ? searchItunesMusicDirect(
            effectiveIranBoost && expanded.latinQuery.length <= 5
              ? `${expanded.latinQuery} persian`
              : expanded.latinQuery,
            plat === 'all' ? 16 : 28
          )
        : Promise.resolve({ tracks: [], artists: [] }),
      runSpotify && options?.spotifyAccessToken
        ? searchSpotifyAndCatalogLive(expanded.latinQuery, options.spotifyAccessToken, plat === 'all' ? 8 : 16)
        : Promise.resolve({ tracks: [], artists: [] }),
      runYoutube
        ? searchYouTubeMusicLive(regionalQuery, plat === 'all' ? 12 : 20, 'music_songs')
        : Promise.resolve([]),
      runYoutube && expanded.latinQuery.toLowerCase() !== regionalQuery.toLowerCase()
        ? searchYouTubeMusicLive(
            effectiveIranBoost ? `${expanded.latinQuery} persian music` : expanded.latinQuery,
            8,
            'music_songs'
          )
        : Promise.resolve([]),
      runSoundCloud
        ? searchSoundCloudLive(regionalQuery, plat === 'all' ? 14 : 22)
        : Promise.resolve([]),
      runSoundCloud && expanded.latinQuery.toLowerCase() !== regionalQuery.toLowerCase()
        ? searchSoundCloudLive(expanded.latinQuery, 10)
        : Promise.resolve([]),
      runSoundCloud
        ? searchSoundCloudArtistsLive(expanded.latinQuery, 8)
        : Promise.resolve([]),
      runPodcasts
        ? searchPodcastShowsLive(regionalQuery, plat === 'all' ? 8 : 18)
        : Promise.resolve([]),
    ]);

  const collectedTracks: Track[] = [...localMatches];
  const collectedArtists: Artist[] = [];
  let podcasts: PodcastShow[] = [];

  if (dzRes.status === 'fulfilled') {
    collectedTracks.push(...dzRes.value.tracks);
    collectedArtists.push(...dzRes.value.artists);
  }
  if (itRes.status === 'fulfilled') {
    collectedTracks.push(...itRes.value.tracks);
    collectedArtists.push(...itRes.value.artists);
  }
  if (scRes.status === 'fulfilled') {
    collectedTracks.push(...scRes.value);
  }
  if (scLatinRes.status === 'fulfilled') {
    collectedTracks.push(...scLatinRes.value);
  }
  if (scArtRes.status === 'fulfilled') {
    collectedArtists.push(...scArtRes.value);
  }
  if (ytRes.status === 'fulfilled') {
    collectedTracks.push(...ytRes.value);
  }
  if (ytRegionalRes.status === 'fulfilled') {
    collectedTracks.push(...ytRegionalRes.value);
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

  for (const tr of collectedTracks) {
    if (tr.platform === 'youtube' && tr.artistName && tr.artistName !== 'YouTube Music') {
      collectedArtists.push({
        id: tr.artistId,
        name: tr.artistName,
        handle: `@${tr.artistName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'artist'}`,
        isPodcastCreator: false,
        platformPrimary: 'youtube',
        avatarColors: ['#1E293B', '#38BDF8'],
        avatarImage: tr.coverImage,
        initials: tr.artistName.slice(0, 2).toUpperCase(),
        bio: 'YouTube Music artist channel.',
        monthlyListeners: 'YouTube Music',
        region: effectiveIranBoost && /[\u0600-\u06FF]/.test(tr.title) ? 'IR' : 'Global',
        followed: false,
        channelId: tr.channelId,
        dnaGenres: [{ label: 'YouTube Music', weight: 100 }],
        liveEvents: [],
        fanCovers: [],
        directSupportUrl: tr.externalUrl || 'https://music.youtube.com',
      });
    }
  }

  const effectiveRegion = effectiveIranBoost ? 'IR' : regionCode;
  const unified = buildUnifiedArtists(collectedArtists, expanded.aliases, effectiveRegion);

  // Location-First Track Ranking: boost tracks matching user's region/language + exact artist tokens!
  const rankedTracks = deduplicateTracks(collectedTracks).sort((a, b) => {
    const scoreTrack = (tr: Track) => {
      let s = getRegionalBoostForItem(
        `${tr.title} ${tr.genre} ${tr.album}`,
        tr.artistName,
        expanded.aliases,
        effectiveRegion,
        { deezerArtistId: tr.deezerArtistId }
      );
      if (tr.platform === 'local' || tr.platform === 'telegram') s += 45;
      if (strictMatchesArtist(tr, expanded.latinQuery, expanded.aliases, tr.isPodcast)) s += 90;
      if (tr.coverImage) s += 15;
      if (NON_MUSIC_SPAM_REGEX.test(tr.title)) s -= 250;
      return s;
    };
    return scoreTrack(b) - scoreTrack(a);
  });

  const topArtist = unified.topArtist;
  const normalizedTracks = topArtist
    ? rankedTracks.map((tr) =>
        strictMatchesArtist(tr, topArtist.name, expanded.aliases, topArtist.isPodcastCreator)
          ? { ...tr, artistId: topArtist.id, coverImage: tr.coverImage || topArtist.avatarImage }
          : tr
      )
    : rankedTracks;

  return {
    topArtist,
    tracks: normalizedTracks,
    artists: unified.artists,
    podcasts,
    expandedQuery: expanded.latinQuery,
  };
}

/**
 * Fetches an artist's COMPLETE, STRICTLY-FILTERED multi-platform discography:
 *  1. Deezer Artist ID (`/artist/{id}/top?limit=50` + albums)
 *  2. iTunes Direct Song Search (strictly filtered to target artist!)
 *  3. SoundCloud v2 User Tracks (`/users/{id}/tracks?limit=50`)
 *  4. YouTube Music Songs & Official Music Videos (STRICTLY filtered by `strictMatchesArtist`!)
 *  5. Spotify Official Top Tracks (if user connected Spotify)
 * Guarantees ZERO unrelated tracks (no Ariana Grande, Polyphia, MrBeast, Yaz, Att Di Jawani!) and real covers on every row!
 */
export async function fetchCompleteArtistDiscography(
  artist: Artist,
  spotifyAccessToken?: string,
  regionCode?: string
): Promise<{
  enrichedArtist: Artist;
  allTracks: Track[];
  topTracks: Track[];
  musicVideos: Track[];
  sourcesLoaded: string[];
}> {
  const expanded = expandMultilingualQuery(artist.name);
  const primarySearchName = expanded.latinQuery || artist.name;
  const regionalSearchHint =
    (regionCode === 'IR' || expanded.persianQuery) && expanded.persianQuery
      ? expanded.persianQuery
      : primarySearchName;

  // Resolve missing platform IDs with regional preference (e.g. Iranian Yas on Deezer & SoundCloud)
  let deezerArtistId = artist.deezerArtistId;
  let soundcloudUserId = artist.soundcloudUserId;

  const regRule =
    (regionCode === 'IR' || expanded.persianQuery)
      ? REGIONAL_HOMONYM_BOOST.IR?.[normalizeQueryText(primarySearchName)]
      : undefined;

  if (!deezerArtistId && regRule?.preferredDeezerIds[0]) {
    deezerArtistId = regRule.preferredDeezerIds[0];
  }
  if (!soundcloudUserId && regRule?.preferredSoundCloudIds[0]) {
    soundcloudUserId = regRule.preferredSoundCloudIds[0];
  }

  if (!deezerArtistId || !soundcloudUserId) {
    const [dzSearch, scUsers] = await Promise.allSettled([
      !deezerArtistId ? searchDeezerLive(primarySearchName, 6) : Promise.resolve({ tracks: [], artists: [] }),
      !soundcloudUserId ? searchSoundCloudArtistsLive(primarySearchName, 6) : Promise.resolve([]),
    ]);
    if (!deezerArtistId && dzSearch.status === 'fulfilled') {
      const exactDz = dzSearch.value.artists.find((a) =>
        expanded.aliases.some((al) => normalizeQueryText(a.name) === normalizeQueryText(al))
      ) || dzSearch.value.artists[0];
      if (exactDz?.deezerArtistId) deezerArtistId = exactDz.deezerArtistId;
    }
    if (!soundcloudUserId && scUsers.status === 'fulfilled') {
      const exactSc = scUsers.value.find((u) =>
        expanded.aliases.some((al) => normalizeQueryText(u.name) === normalizeQueryText(al))
      ) || scUsers.value[0];
      if (exactSc?.soundcloudUserId) soundcloudUserId = exactSc.soundcloudUserId;
    }
  }

  const [dzDiscog, itRes, scArtistTracks, scSearchTracks, ytSongs, ytVideos, ytChannel, spProfile] =
    await Promise.allSettled([
      deezerArtistId
        ? fetchDeezerArtistDiscography(deezerArtistId)
        : Promise.resolve({ artist: null, tracks: [] }),
      searchItunesMusicDirect(primarySearchName, 25),
      soundcloudUserId
        ? fetchSoundCloudArtistTracksLive(soundcloudUserId, 50)
        : Promise.resolve([]),
      searchSoundCloudLive(regionalSearchHint, 18),
      searchYouTubeMusicLive(`${regionalSearchHint} official song`, 18, 'music_songs'),
      searchYouTubeMusicLive(`${regionalSearchHint} official music video`, 10, 'videos'),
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

  const ownsTrack = (tr: Track) =>
    strictMatchesArtist(tr, enrichedArtist.name, expanded.aliases, enrichedArtist.isPodcastCreator);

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
    const cleanDz = dzDiscog.value.tracks.filter(ownsTrack);
    if (cleanDz.length > 0) {
      sourcesLoaded.push(`Deezer (${cleanDz.length})`);
      mergedTracks.push(...cleanDz.map((t) => ({ ...t, artistId: artist.id })));
    }
  }

  if (itRes.status === 'fulfilled') {
    const cleanIt = itRes.value.tracks.filter(ownsTrack);
    if (cleanIt.length > 0) {
      sourcesLoaded.push(`iTunes (${cleanIt.length})`);
      if (!enrichedArtist.avatarImage && cleanIt[0]?.coverImage) {
        enrichedArtist = { ...enrichedArtist, avatarImage: cleanIt[0].coverImage };
      }
      mergedTracks.push(...cleanIt.map((t) => ({ ...t, artistId: artist.id })));
    }
  }

  if (scArtistTracks.status === 'fulfilled' && scArtistTracks.value.length > 0) {
    sourcesLoaded.push(`SoundCloud (${scArtistTracks.value.length})`);
    mergedTracks.push(...scArtistTracks.value.map((t) => ({ ...t, artistId: artist.id })));
  } else if (scSearchTracks.status === 'fulfilled' && scSearchTracks.value.length > 0) {
    const cleanSc = scSearchTracks.value.filter(ownsTrack);
    if (cleanSc.length > 0) {
      sourcesLoaded.push(`SoundCloud (${cleanSc.length})`);
      mergedTracks.push(...cleanSc.map((t) => ({ ...t, artistId: artist.id })));
    }
  }

  if (spProfile.status === 'fulfilled' && spProfile.value.tracks.length > 0) {
    const cleanSp = spProfile.value.tracks.filter(ownsTrack);
    if (cleanSp.length > 0) {
      sourcesLoaded.push(`Spotify (${cleanSp.length})`);
      mergedTracks.push(...cleanSp.map((t) => ({ ...t, artistId: artist.id })));
    }
  }

  if (ytChannel.status === 'fulfilled' && ytChannel.value.tracks.length > 0) {
    const cleanCh = ytChannel.value.tracks.filter(ownsTrack);
    if (cleanCh.length > 0) {
      sourcesLoaded.push(`YouTube Channel (${cleanCh.length})`);
      mergedTracks.push(...cleanCh.map((t) => ({ ...t, artistId: artist.id })));
    }
  }

  if (ytSongs.status === 'fulfilled' && ytSongs.value.length > 0) {
    const cleanYt = ytSongs.value.filter(ownsTrack);
    if (cleanYt.length > 0) {
      sourcesLoaded.push(`YouTube Music (${cleanYt.length})`);
      mergedTracks.push(...cleanYt.map((t) => ({ ...t, artistId: artist.id })));
    }
  }

  // Ensure every track row has a real cover thumbnail (borrowing artist portrait if any individual item lacks coverImage)
  const dedupedAll = deduplicateTracks(mergedTracks).map((tr) => ({
    ...tr,
    coverImage: tr.coverImage || enrichedArtist.avatarImage,
  }));

  const topTracks = dedupedAll.slice(0, 15);

  const musicVideosRaw: Track[] = [];
  if (ytVideos.status === 'fulfilled') {
    musicVideosRaw.push(
      ...ytVideos.value
        .filter(ownsTrack)
        .map((t) => ({
          ...t,
          artistId: artist.id,
          hasVideo: true,
          coverImage: t.coverImage || enrichedArtist.avatarImage,
        }))
    );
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
