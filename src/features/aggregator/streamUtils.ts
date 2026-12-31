/**
 * Pure zero-dependency stream & multilingual query helpers (runs identically on Android, Web, and Node).
 */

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
