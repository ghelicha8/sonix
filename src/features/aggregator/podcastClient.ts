import { XMLParser } from 'fast-xml-parser';
import type { PodcastShow, Track } from '../../types';

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  trimValues: true,
});

const PODCAST_PALETTES: [string, string, string][] = [
  ['#0F766E', '#14B8A6', '#38BDF8'],
  ['#1D4ED8', '#3B82F6', '#8B5CF6'],
  ['#6D28D9', '#8B5CF6', '#EC4899'],
  ['#B45309', '#F59E0B', '#F97316'],
  ['#047857', '#10B981', '#06B6D4'],
];

function pickPodcastColors(seed: string): [string, string, string] {
  let sum = 0;
  for (let i = 0; i < seed.length; i++) sum += seed.charCodeAt(i);
  return PODCAST_PALETTES[sum % PODCAST_PALETTES.length];
}

export function stripHtmlEntities(raw: string): string {
  return String(raw || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(parseInt(dec, 10)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseDurationToSec(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return Math.max(60, Math.round(raw));
  const str = String(raw || '').trim();
  if (!str) return 1800;
  if (/^\d+$/.test(str)) return Math.max(60, parseInt(str, 10));
  const parts = str.split(':').map((p) => parseInt(p, 10) || 0);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 1800;
}

function extractChaptersFromDescription(desc: string): Array<{ title: string; timeSec: number }> {
  const chapters: Array<{ title: string; timeSec: number }> = [];
  const regex = /(?:^|\s)(\d{1,2}:\d{2}(?::\d{2})?)\s*[-–—]?\s*([^\n\r|•]{3,60})/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(desc)) !== null && chapters.length < 15) {
    const timeSec = parseDurationToSec(match[1]);
    const title = match[2].trim();
    if (title) chapters.push({ title, timeSec });
  }
  return chapters;
}

/**
 * Live Podcast Search via official Apple Podcasts / iTunes Directory (Zero API Key, Unlimited).
 */
export async function searchPodcastShowsLive(query: string, limit = 20): Promise<PodcastShow[]> {
  const q = query.trim();
  if (!q) return [];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(
      `https://itunes.apple.com/search?media=podcast&entity=podcast&limit=${limit}&term=${encodeURIComponent(q)}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (!res.ok) return [];
    const data = (await res.json()) as {
      results?: Array<{
        collectionId?: number;
        collectionName?: string;
        trackName?: string;
        artistName?: string;
        artworkUrl600?: string;
        artworkUrl100?: string;
        feedUrl?: string;
        trackCount?: number;
        primaryGenreName?: string;
      }>;
    };

    return (data.results || [])
      .filter((r) => Boolean(r.feedUrl) && Boolean(r.collectionName || r.trackName))
      .map((r, idx) => {
        const title = r.collectionName || r.trackName || 'Podcast';
        return {
          id: `pod-${r.collectionId || idx}`,
          title,
          author: r.artistName || 'Podcast Creator',
          artworkUrl: r.artworkUrl600 || r.artworkUrl100,
          feedUrl: r.feedUrl!,
          genre: r.primaryGenreName || 'Podcast',
          trackCount: r.trackCount || 0,
          subscribed: false,
          coverColors: pickPodcastColors(title),
        };
      });
  } catch {
    clearTimeout(timer);
    return [];
  }
}

/**
 * Live Top / Trending Podcasts (Zero API Key) hydrated with real RSS feedUrls via iTunes Lookup.
 */
export async function fetchTopPodcastShowsLive(countryCode = 'us', limit = 25): Promise<PodcastShow[]> {
  const rawCode = countryCode.toLowerCase().replace(/[^a-z]/g, '') || 'us';
  // If user UI is Persian (`fa` or `ir`), merge real Persian top podcasts via iTunes Search with global Top Podcasts!
  const persianShowsPromise =
    rawCode === 'fa' || rawCode === 'ir'
      ? Promise.allSettled([
          searchPodcastShowsLive('پادکست فارسی', 12),
          searchPodcastShowsLive('BPlus Radio Marz ChannelB', 8),
        ]).then((res) => {
          const out: PodcastShow[] = [];
          const seen = new Set<string>();
          for (const r of res) {
            if (r.status !== 'fulfilled') continue;
            for (const s of r.value) {
              if (seen.has(s.feedUrl)) continue;
              seen.add(s.feedUrl);
              out.push(s);
            }
          }
          return out;
        })
      : Promise.resolve([] as PodcastShow[]);

  const cc = rawCode === 'fa' || rawCode === 'ir' ? 'us' : rawCode;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const [res, persianShows] = await Promise.all([
      fetch(`https://itunes.apple.com/${cc}/rss/toppodcasts/limit=${Math.min(limit, 25)}/json`, {
        signal: controller.signal,
      }),
      persianShowsPromise,
    ]);
    clearTimeout(timer);
    if (!res.ok) return persianShows;
    const json = (await res.json()) as {
      feed?: {
        entry?: Array<{
          id?: { attributes?: { 'im:id'?: string } };
          'im:name'?: { label?: string };
          'im:artist'?: { label?: string };
          'im:image'?: Array<{ label?: string }>;
          category?: { attributes?: { label?: string } };
          summary?: { label?: string };
        }>;
      };
    };

    const entries = json.feed?.entry || [];
    const ids = entries
      .map((e) => e.id?.attributes?.['im:id'])
      .filter((id): id is string => Boolean(id));

    // Batch lookup to attach real publisher RSS feedUrls!
    const feedMap = new Map<string, { feedUrl: string; trackCount: number; artworkUrl600?: string }>();
    if (ids.length > 0) {
      try {
        const lookupRes = await fetch(`https://itunes.apple.com/lookup?id=${ids.join(',')}`);
        if (lookupRes.ok) {
          const lookupData = (await lookupRes.json()) as {
            results?: Array<{
              collectionId?: number;
              feedUrl?: string;
              trackCount?: number;
              artworkUrl600?: string;
            }>;
          };
          for (const item of lookupData.results || []) {
            if (item.collectionId && item.feedUrl) {
              feedMap.set(String(item.collectionId), {
                feedUrl: item.feedUrl,
                trackCount: item.trackCount || 0,
                artworkUrl600: item.artworkUrl600,
              });
            }
          }
        }
      } catch {
        // continue with entries that resolved
      }
    }

    const globalShows = entries
      .map((e) => {
        const id = e.id?.attributes?.['im:id'];
        if (!id) return null;
        const meta = feedMap.get(id);
        if (!meta?.feedUrl) return null;
        const title = e['im:name']?.label || 'Top Podcast';
        const imgs = e['im:image'] || [];
        return {
          id: `pod-${id}`,
          title,
          author: e['im:artist']?.label || 'Creator',
          artworkUrl: meta.artworkUrl600 || imgs[imgs.length - 1]?.label,
          feedUrl: meta.feedUrl,
          genre: e.category?.attributes?.label || 'Podcast',
          trackCount: meta.trackCount,
          description: e.summary?.label ? stripHtmlEntities(e.summary.label).slice(0, 220) : undefined,
          subscribed: false,
          coverColors: pickPodcastColors(title),
        } as PodcastShow;
      })
      .filter((s): s is PodcastShow => s !== null);

    if (persianShows.length === 0) return globalShows;
    const seenFeeds = new Set(persianShows.map((s) => s.feedUrl));
    return [...persianShows, ...globalShows.filter((s) => !seenFeeds.has(s.feedUrl))].slice(0, 28);
  } catch {
    clearTimeout(timer);
    return persianShowsPromise;
  }
}

/**
 * Parses real RSS XML with `fast-xml-parser` into playable Track episodes streaming directly
 * from official publisher `<enclosure url="...mp3">` (preserving 100% official IAB/Podtrac monetization).
 */
export function parsePodcastRssXml(
  xmlText: string,
  feedUrl: string,
  fallbackShow?: Partial<PodcastShow>
): { show: PodcastShow; episodes: Track[] } {
  const parsed = xmlParser.parse(xmlText) as {
    rss?: {
      channel?: {
        title?: string | { '#text'?: string };
        description?: string | { '#text'?: string };
        'itunes:author'?: string;
        'itunes:image'?: { '@_href'?: string } | Array<{ '@_href'?: string }>;
        image?: { url?: string };
        item?: Array<Record<string, unknown>> | Record<string, unknown>;
      };
    };
  };

  const channel = parsed?.rss?.channel;
  const rawTitle =
    typeof channel?.title === 'string'
      ? channel.title
      : channel?.title?.['#text'] || fallbackShow?.title || 'Podcast RSS';
  const showTitle = stripHtmlEntities(rawTitle);
  const author = stripHtmlEntities(
    channel?.['itunes:author'] || fallbackShow?.author || showTitle
  );
  const itunesImg = Array.isArray(channel?.['itunes:image'])
    ? channel?.['itunes:image'][0]?.['@_href']
    : channel?.['itunes:image']?.['@_href'];
  const showArtwork = itunesImg || channel?.image?.url || fallbackShow?.artworkUrl;
  const showDesc = stripHtmlEntities(
    typeof channel?.description === 'string'
      ? channel.description
      : channel?.description?.['#text'] || fallbackShow?.description || ''
  );

  const rawItems = channel?.item
    ? Array.isArray(channel.item)
      ? channel.item
      : [channel.item]
    : [];

  const showId = fallbackShow?.id || `pod-rss-${Math.abs(feedUrl.split('').reduce((a, c) => ((a << 5) - a + c.charCodeAt(0)) | 0, 0))}`;
  const colors = fallbackShow?.coverColors || pickPodcastColors(showTitle);

  const episodes: Track[] = rawItems
    .slice(0, 25)
    .map((item, idx) => {
      const enc = item.enclosure as { '@_url'?: string } | undefined;
      const audioUrl = enc?.['@_url']?.trim();
      const rawEpTitle =
        typeof item.title === 'string'
          ? item.title
          : (item.title as { '#text'?: string } | undefined)?.['#text'] || `Episode ${idx + 1}`;
      const epTitle = stripHtmlEntities(rawEpTitle);
      const rawEpDesc =
        typeof item.description === 'string'
          ? item.description
          : typeof item['itunes:summary'] === 'string'
            ? item['itunes:summary']
            : '';
      const cleanDesc = stripHtmlEntities(rawEpDesc);
      const epImgObj = item['itunes:image'] as { '@_href'?: string } | undefined;
      const epArtwork = epImgObj?.['@_href'] || showArtwork;
      const pubDate = String(item.pubDate || '').slice(0, 16) || 'Recent';
      const durationSec = parseDurationToSec(item['itunes:duration']);
      const chapters = extractChaptersFromDescription(rawEpDesc || cleanDesc);

      if (!audioUrl) return null;
      return {
        id: `cb-ep-${showId}-${idx}-${audioUrl.slice(-10).replace(/[^a-zA-Z0-9]/g, '')}`,
        title: epTitle,
        artistId: showId,
        artistName: author,
        album: showTitle,
        durationSec,
        bpm: 100,
        genre: fallbackShow?.genre || 'Podcast',
        platform: 'castbox',
        coverColors: colors,
        coverImage: epArtwork,
        audioUrl,
        feedUrl,
        description: cleanDesc.slice(0, 320),
        chapters,
        offlineDownloaded: false,
        keepForever: false,
        inPrivateVault: false,
        playCount: 0,
        hasVideo: false,
        isPodcast: true,
        releaseDate: pubDate,
        lyrics: [],
      } as Track;
    })
    .filter((ep): ep is Track => ep !== null);

  const show: PodcastShow = {
    id: showId,
    title: showTitle,
    author,
    artworkUrl: showArtwork,
    feedUrl,
    genre: fallbackShow?.genre || 'Podcast',
    trackCount: episodes.length || fallbackShow?.trackCount || 0,
    description: showDesc.slice(0, 260),
    subscribed: Boolean(fallbackShow?.subscribed),
    coverColors: colors,
  };

  return { show, episodes };
}

/**
 * Fetches live episodes directly from a podcast's official publisher RSS feedUrl.
 */
export async function fetchPodcastEpisodesFromRss(
  feedUrl: string,
  fallbackShow?: Partial<PodcastShow>
): Promise<{ show: PodcastShow | null; episodes: Track[]; live: boolean }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(feedUrl, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return { show: null, episodes: [], live: false };
    const xml = await res.text();
    const result = parsePodcastRssXml(xml, feedUrl, fallbackShow);
    return { ...result, live: result.episodes.length > 0 };
  } catch {
    clearTimeout(timer);
    return { show: null, episodes: [], live: false };
  }
}

/**
 * Resolves either a direct RSS URL or a Castbox/website share page (extracting `<link rel="alternate" type="application/rss+xml">`).
 */
export async function resolveCastboxOrRssUrl(rawUrl: string): Promise<{
  show: PodcastShow | null;
  episodes: Track[];
  resolvedFeedUrl: string;
}> {
  const url = rawUrl.trim();
  if (!url) return { show: null, episodes: [], resolvedFeedUrl: '' };

  const direct = await fetchPodcastEpisodesFromRss(url);
  if (direct.live && direct.show) {
    return { show: direct.show, episodes: direct.episodes, resolvedFeedUrl: url };
  }

  // Try fetching webpage HTML (e.g. castbox.fm share URL) to discover `<link rel="alternate" type="application/rss+xml">`
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const html = await res.text();
      const rssLinkMatch = html.match(
        /<link[^>]+type=["']application\/rss\+xml["'][^>]+href=["']([^"']+)["']/i
      ) ?? html.match(
        /<link[^>]+href=["']([^"']+)["'][^>]+type=["']application\/rss\+xml["']/i
      );
      if (rssLinkMatch?.[1]) {
        const rssUrl = rssLinkMatch[1].trim();
        const fetched = await fetchPodcastEpisodesFromRss(rssUrl);
        if (fetched.live && fetched.show) {
          return { show: fetched.show, episodes: fetched.episodes, resolvedFeedUrl: rssUrl };
        }
      }
    }
  } catch {
    // ignore HTML fetch errors
  }

  return { show: null, episodes: [], resolvedFeedUrl: url };
}

/**
 * Real OPML XML Importer (Castbox / Apple Podcasts / Pocket Casts OPML export files).
 */
export function parseOpmlPodcasts(opmlXml: string): PodcastShow[] {
  try {
    const parsed = xmlParser.parse(opmlXml) as Record<string, unknown>;
    const shows: PodcastShow[] = [];
    const seen = new Set<string>();

    const walk = (node: unknown) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) {
        node.forEach(walk);
        return;
      }
      const obj = node as Record<string, unknown>;
      const xmlUrl = typeof obj['@_xmlUrl'] === 'string' ? obj['@_xmlUrl'].trim() : '';
      if (xmlUrl && !seen.has(xmlUrl)) {
        seen.add(xmlUrl);
        const title = stripHtmlEntities(String(obj['@_text'] || obj['@_title'] || 'Imported Podcast'));
        shows.push({
          id: `pod-opml-${shows.length}-${Math.abs(xmlUrl.split('').reduce((a, c) => ((a << 5) - a + c.charCodeAt(0)) | 0, 0))}`,
          title,
          author: stripHtmlEntities(String(obj['@_author'] || 'OPML Feed')),
          feedUrl: xmlUrl,
          genre: 'Podcast',
          trackCount: 0,
          subscribed: true,
          coverColors: pickPodcastColors(title),
        });
      }
      for (const val of Object.values(obj)) walk(val);
    };

    walk(parsed);
    return shows;
  } catch {
    return [];
  }
}

/**
 * Real OPML 2.0 XML Exporter for all subscribed podcasts.
 */
export function exportPodcastsToOpml(shows: PodcastShow[]): string {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const outlines = shows
    .map(
      (s) =>
        `      <outline type="rss" text="${esc(s.title)}" title="${esc(s.title)}" xmlUrl="${esc(s.feedUrl)}" />`
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<opml version="2.0">\n  <head>\n    <title>Sonix Subscribed Podcasts</title>\n    <dateCreated>${new Date().toUTCString()}</dateCreated>\n  </head>\n  <body>\n    <outline text="Sonix Podcasts">\n${outlines}\n    </outline>\n  </body>\n</opml>`;
}
