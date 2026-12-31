import { sonixDb } from '../../db/sonixDatabase';
import type { ContentLanguage, LyricLine } from '../../types';

const translateMemoryCache = new Map<string, string>();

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
 * Real Live Synced Lyrics via LRCLIB (Zero API Key):
 * 1) Checks SQLite offline cache first.
 * 2) Calls `GET https://lrclib.net/api/get?artist_name={artist}&track_name={title}`.
 * 3) Falls back to `GET https://lrclib.net/api/search?q={artist} {title}`.
 * 4) Persists result to SQLite for instant offline playback!
 */
export async function fetchLiveSyncedLyrics(
  title: string,
  artist: string
): Promise<LyricLine[]> {
  const cleanTitle = title.replace(/\([^)]*\)|\[[^\]]*\]/g, '').trim();
  const cleanArtist = artist.split(',')[0].trim();
  const cacheKey = `${cleanArtist.toLowerCase()}::${cleanTitle.toLowerCase()}`;

  // 1. Check SQLite offline cache first
  const cached = await sonixDb.getCachedLyrics(cacheKey);
  if (cached && cached.length > 0) {
    return cached;
  }

  // 2. Exact LRCLIB `/api/get` lookup
  try {
    const c1 = new AbortController();
    const t1 = setTimeout(() => c1.abort(), 5500);
    const getRes = await fetch(
      `https://lrclib.net/api/get?artist_name=${encodeURIComponent(cleanArtist)}&track_name=${encodeURIComponent(cleanTitle)}`,
      { signal: c1.signal }
    );
    clearTimeout(t1);
    if (getRes.ok) {
      const item = (await getRes.json()) as {
        syncedLyrics?: string | null;
        plainLyrics?: string | null;
      };
      if (item.syncedLyrics && item.syncedLyrics.trim().length > 15) {
        const parsed = parseLrcSyncedLyrics(item.syncedLyrics);
        if (parsed.length > 0) {
          void sonixDb.saveCachedLyrics(cacheKey, parsed);
          return parsed;
        }
      }
      if (item.plainLyrics && item.plainLyrics.trim().length > 15) {
        const plain = item.plainLyrics
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean)
          .slice(0, 60)
          .map((text, idx) => ({
            timeSec: idx * 4,
            original: text,
            en: text,
            fa: '',
            ar: '',
            zh: '',
          }));
        if (plain.length > 0) {
          void sonixDb.saveCachedLyrics(cacheKey, plain);
          return plain;
        }
      }
    }
  } catch {
    // proceed to search fallback
  }

  // 3. Fallback `GET https://lrclib.net/api/search?q={artist} {title}`
  try {
    const q = `${cleanArtist} ${cleanTitle}`.trim();
    const c2 = new AbortController();
    const t2 = setTimeout(() => c2.abort(), 5500);
    const res = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(q)}`, {
      signal: c2.signal,
    });
    clearTimeout(t2);
    if (!res.ok) return [];
    const items = (await res.json()) as Array<{
      syncedLyrics?: string | null;
      plainLyrics?: string | null;
    }>;

    const synced = items.find((it) => it.syncedLyrics && it.syncedLyrics.trim().length > 15);
    if (synced?.syncedLyrics) {
      const parsed = parseLrcSyncedLyrics(synced.syncedLyrics);
      if (parsed.length > 0) {
        void sonixDb.saveCachedLyrics(cacheKey, parsed);
        return parsed;
      }
    }

    const plain = items.find((it) => it.plainLyrics && it.plainLyrics.trim().length > 15);
    if (plain?.plainLyrics) {
      const lines = plain.plainLyrics
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .slice(0, 60)
        .map((text, idx) => ({
          timeSec: idx * 4,
          original: text,
          en: text,
          fa: '',
          ar: '',
          zh: '',
        }));
      if (lines.length > 0) {
        void sonixDb.saveCachedLyrics(cacheKey, lines);
        return lines;
      }
    }
  } catch {
    // proceed to lyrics.ovh fallback
  }

  // 4. Fallback `GET https://api.lyrics.ovh/v1/{artist}/{title}` (zero API key!)
  if (cleanArtist && cleanTitle) {
    try {
      const c3 = new AbortController();
      const t3 = setTimeout(() => c3.abort(), 5000);
      const ovhRes = await fetch(
        `https://api.lyrics.ovh/v1/${encodeURIComponent(cleanArtist)}/${encodeURIComponent(cleanTitle)}`,
        { signal: c3.signal }
      );
      clearTimeout(t3);
      if (ovhRes.ok) {
        const data = (await ovhRes.json()) as { lyrics?: string };
        if (data.lyrics && data.lyrics.trim().length > 20) {
          const lines = data.lyrics
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter((l) => Boolean(l) && !/^Paroles de la chanson/i.test(l))
            .slice(0, 80)
            .map((text, idx) => ({
              timeSec: idx * 4,
              original: text,
              en: text,
              fa: '',
              ar: '',
              zh: '',
            }));
          if (lines.length > 0) {
            void sonixDb.saveCachedLyrics(cacheKey, lines);
            return lines;
          }
        }
      }
    } catch {
      // offline
    }
  }
  return [];
}

/**
 * Real Live Translation via Google Translate endpoint with MyMemory fallback + memory cache.
 */
export async function translateTextLive(
  text: string,
  targetLang: ContentLanguage
): Promise<string> {
  if (!text.trim() || targetLang === 'original') return text;
  const tl = targetLang === 'zh' ? 'zh-CN' : targetLang;
  const key = `${tl}::${text}`;
  const cached = translateMemoryCache.get(key);
  if (cached) return cached;

  // Primary: Google Translate public endpoint
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(tl)}&dt=t&q=${encodeURIComponent(text)}`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const data = (await res.json()) as Array<Array<[string]>>;
      const translated = (data?.[0] || []).map((chunk) => chunk?.[0] || '').join('').trim();
      if (translated) {
        translateMemoryCache.set(key, translated);
        return translated;
      }
    }
  } catch {
    // try MyMemory fallback
  }

  // Fallback: MyMemory API
  try {
    const mmLang = targetLang === 'zh' ? 'zh-CN' : targetLang;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text.slice(0, 480))}&langpair=auto|${encodeURIComponent(mmLang)}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (res.ok) {
      const json = (await res.json()) as { responseData?: { translatedText?: string } };
      const translated = json.responseData?.translatedText?.trim();
      if (translated) {
        translateMemoryCache.set(key, translated);
        return translated;
      }
    }
  } catch {
    // offline
  }

  return text;
}

/**
 * Real 4-Language Offline Auto-Translation (EN / FA / AR / ZH) executed when downloading a track/podcast
 * and persisted directly into SQLite (`cached_lyrics`) for 100% offline reading!
 */
export async function autoTranslateLyricsAll4Languages(
  title: string,
  artist: string,
  lines: LyricLine[]
): Promise<LyricLine[]> {
  if (lines.length === 0) return [];
  const cleanTitle = title.replace(/\([^)]*\)|\[[^\]]*\]/g, '').trim();
  const cleanArtist = artist.split(',')[0].trim();
  const cacheKey = `${cleanArtist.toLowerCase()}::${cleanTitle.toLowerCase()}`;

  const joined = lines.slice(0, 24).map((l) => l.original).join('\n');
  const langs: Array<'en' | 'fa' | 'ar' | 'zh'> = ['en', 'fa', 'ar', 'zh'];

  const results = await Promise.all(
    langs.map(async (lang) => {
      const translatedBlock = await translateTextLive(joined, lang);
      return [lang, translatedBlock.split('\n')] as const;
    })
  );

  const byLang = new Map<'en' | 'fa' | 'ar' | 'zh', string[]>(results);
  const enriched = lines.map((line, idx) => ({
    ...line,
    en: byLang.get('en')?.[idx]?.trim() || line.en || line.original,
    fa: byLang.get('fa')?.[idx]?.trim() || line.fa,
    ar: byLang.get('ar')?.[idx]?.trim() || line.ar,
    zh: byLang.get('zh')?.[idx]?.trim() || line.zh,
  }));

  await sonixDb.saveCachedLyrics(cacheKey, enriched);
  return enriched;
}
