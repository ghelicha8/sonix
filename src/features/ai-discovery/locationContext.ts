import { Platform } from 'react-native';
import type { Track } from '../../types';

export interface RegionContext {
  countryCode: string;
  countryName: string;
  languageHint: 'fa' | 'en' | 'ar' | 'zh' | 'tr';
  detectedVia: 'gps' | 'timezone' | 'locale' | 'manual';
}

export interface RegionalMixSpec {
  id: string;
  title: string;
  subtitle: string;
  query: string;
  colors: [string, string];
  platform: 'spotify' | 'soundcloud' | 'youtube' | 'castbox';
}

export interface RegionalAiMix {
  id: string;
  title: string;
  subtitle: string;
  colors: [string, string];
  platform: 'spotify' | 'soundcloud' | 'youtube' | 'castbox';
  tracks: Track[];
  coverImage?: string;
}

const COUNTRY_NAMES: Record<string, string> = {
  IR: 'Iran',
  AE: 'UAE',
  TR: 'Turkey',
  US: 'United States',
  GB: 'United Kingdom',
  DE: 'Germany',
  NL: 'Netherlands',
  CN: 'China',
  CA: 'Canada',
  SA: 'Saudi Arabia',
  GLOBAL: 'Global',
};

const TIMEZONE_TO_COUNTRY: Array<[RegExp, string, RegionContext['languageHint']]> = [
  [/tehran/i, 'IR', 'fa'],
  [/istanbul/i, 'TR', 'tr'],
  [/dubai|muscat|riyadh|qatar|kuwait|bahrain|baghdad|amman|beirut|cairo/i, 'AE', 'ar'],
  [/shanghai|chongqing|beijing|hong_kong|taipei|urumqi/i, 'CN', 'zh'],
  [/london/i, 'GB', 'en'],
  [/amsterdam/i, 'NL', 'en'],
  [/berlin/i, 'DE', 'en'],
  [/america\//i, 'US', 'en'],
];

/**
 * Synchronous zero-permission baseline region detector from device Timezone + Locale.
 * Guarantees instant location awareness (e.g., `Asia/Tehran` -> `IR`) with zero GPS deadlock!
 */
export function detectRegionFromLocaleSync(uiLanguage?: string): RegionContext {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    for (const [pattern, code, lang] of TIMEZONE_TO_COUNTRY) {
      if (pattern.test(tz)) {
        return {
          countryCode: code,
          countryName: COUNTRY_NAMES[code] || code,
          languageHint: lang,
          detectedVia: 'timezone',
        };
      }
    }

    const locale = (Intl.DateTimeFormat().resolvedOptions().locale || '').toLowerCase();
    if (locale.startsWith('fa') || locale.includes('-ir') || uiLanguage === 'fa') {
      return { countryCode: 'IR', countryName: 'Iran', languageHint: 'fa', detectedVia: 'locale' };
    }
    if (locale.startsWith('tr') || locale.includes('-tr')) {
      return { countryCode: 'TR', countryName: 'Turkey', languageHint: 'tr', detectedVia: 'locale' };
    }
    if (locale.startsWith('ar') || uiLanguage === 'ar') {
      return { countryCode: 'AE', countryName: 'UAE', languageHint: 'ar', detectedVia: 'locale' };
    }
    if (locale.startsWith('zh') || uiLanguage === 'zh') {
      return { countryCode: 'CN', countryName: 'China', languageHint: 'zh', detectedVia: 'locale' };
    }
    const regionMatch = locale.match(/[-_]([a-z]{2})\b/i);
    if (regionMatch?.[1]) {
      const cc = regionMatch[1].toUpperCase();
      return {
        countryCode: cc,
        countryName: COUNTRY_NAMES[cc] || cc,
        languageHint: cc === 'IR' ? 'fa' : 'en',
        detectedVia: 'locale',
      };
    }
  } catch {
    // fall through
  }

  if (uiLanguage === 'fa') {
    return { countryCode: 'IR', countryName: 'Iran', languageHint: 'fa', detectedVia: 'locale' };
  }
  return { countryCode: 'GLOBAL', countryName: 'Global', languageHint: 'en', detectedVia: 'locale' };
}

/**
 * Full Region Detector:
 * 1) Uses instant Timezone/Locale baseline (zero blocking).
 * 2) On Android/iOS, gently probes `expo-location` reverse geocoding (never blocks or deadlocks if GPS denied!).
 */
export async function detectUserRegionLive(
  uiLanguage?: string,
  manualCountryCode?: string
): Promise<RegionContext> {
  if (manualCountryCode && manualCountryCode !== 'AUTO') {
    const cc = manualCountryCode.toUpperCase();
    return {
      countryCode: cc,
      countryName: COUNTRY_NAMES[cc] || cc,
      languageHint: cc === 'IR' ? 'fa' : cc === 'AE' ? 'ar' : cc === 'CN' ? 'zh' : cc === 'TR' ? 'tr' : 'en',
      detectedVia: 'manual',
    };
  }

  const baseline = detectRegionFromLocaleSync(uiLanguage);
  if (Platform.OS === 'web') return baseline;

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Location = require('expo-location') as typeof import('expo-location');
    const current = await Location.getForegroundPermissionsAsync();
    let granted = current.granted;
    if (!granted && current.canAskAgain) {
      const req = await Location.requestForegroundPermissionsAsync();
      granted = req.granted;
    }
    if (!granted) return baseline;

    const pos =
      (await Location.getLastKnownPositionAsync()) ||
      (await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Lowest }),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 3500)),
      ]));

    if (pos?.coords) {
      const geo = await Location.reverseGeocodeAsync({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      });
      const cc = geo?.[0]?.isoCountryCode?.toUpperCase();
      if (cc) {
        return {
          countryCode: cc,
          countryName: geo?.[0]?.country || COUNTRY_NAMES[cc] || cc,
          languageHint: cc === 'IR' ? 'fa' : cc === 'AE' || cc === 'SA' ? 'ar' : cc === 'CN' ? 'zh' : cc === 'TR' ? 'tr' : 'en',
          detectedVia: 'gps',
        };
      }
    }
  } catch {
    // Never deadlock if GPS/Geocoder is unavailable
  }

  return baseline;
}

/**
 * First-launch automatic regional AI Mix definitions tailored per detected country!
 */
export function getRegionalMixSpecs(countryCode: string): RegionalMixSpec[] {
  if (countryCode === 'IR') {
    return [
      {
        id: 'mix-ir-rap',
        title: 'Persian Rap & Hip-Hop Mix',
        subtitle: 'Yas, Shayea, Hichkas & Bahram',
        query: 'Yas Persian Rap',
        colors: ['#0F172A', '#38BDF8'],
        platform: 'soundcloud',
      },
      {
        id: 'mix-ir-chill',
        title: 'Tehran Chill & Night Drive',
        subtitle: 'Shadmehr Aghili & Mohsen Chavoshi',
        query: 'Shadmehr Aghili',
        colors: ['#311068', '#EC4899'],
        platform: 'spotify',
      },
      {
        id: 'mix-ir-pop',
        title: 'Persian Pop Hits',
        subtitle: 'Haamim, Reza Bahram & Sirvan',
        query: 'Reza Bahram Persian Pop',
        colors: ['#065F46', '#10B981'],
        platform: 'spotify',
      },
      {
        id: 'mix-ir-top50',
        title: 'Iran Local Top 50',
        subtitle: 'Ebi, Siavash Ghomayshi & Shajarian',
        query: 'Ebi Siavash Ghomayshi',
        colors: ['#9A3412', '#F59E0B'],
        platform: 'youtube',
      },
      {
        id: 'mix-ir-sc',
        title: 'Tehran Underground',
        subtitle: 'SoundCloud Persian Indie & Beats',
        query: 'Shayea Ho3ein',
        colors: ['#EA580C', '#DB2777'],
        platform: 'soundcloud',
      },
      {
        id: 'mix-ir-global',
        title: 'Global Trending Mix',
        subtitle: 'International Pop, Electronic & Spatial',
        query: 'The Weeknd',
        colors: ['#1D4ED8', '#7C3AED'],
        platform: 'spotify',
      },
    ];
  }

  if (countryCode === 'TR') {
    return [
      {
        id: 'mix-tr-rap',
        title: 'Istanbul Rap & Drill Mix',
        subtitle: 'Ezhel, Ceza & Lvbel C5',
        query: 'Ezhel Ceza',
        colors: ['#991B1B', '#F97316'],
        platform: 'spotify',
      },
      {
        id: 'mix-tr-pop',
        title: 'Turkish Pop Essentials',
        subtitle: 'Tarkan, Mabel Matiz & Sezen Aksu',
        query: 'Tarkan Mabel Matiz',
        colors: ['#0F766E', '#38BDF8'],
        platform: 'spotify',
      },
      {
        id: 'mix-tr-night',
        title: 'Bosphorus Night Drive',
        subtitle: 'Anatolian Electronic & Indie',
        query: 'Mahmut Orhan',
        colors: ['#312E81', '#EC4899'],
        platform: 'soundcloud',
      },
      {
        id: 'mix-tr-top50',
        title: 'Turkey Local Top 50',
        subtitle: 'Most Played Across Platforms',
        query: 'Turkish Top Hits',
        colors: ['#B91C1C', '#7C3AED'],
        platform: 'youtube',
      },
      {
        id: 'mix-tr-global',
        title: 'Global Trending Mix',
        subtitle: 'Worldwide Spatial Audio Hits',
        query: 'The Weeknd',
        colors: ['#047857', '#0EA5E9'],
        platform: 'spotify',
      },
      {
        id: 'mix-tr-pod',
        title: 'Podcasts & Live RSS',
        subtitle: 'Direct Publisher Episodes',
        query: 'podcast',
        colors: ['#1E3A8A', '#06B6D4'],
        platform: 'castbox',
      },
    ];
  }

  if (countryCode === 'AE' || countryCode === 'SA') {
    return [
      {
        id: 'mix-ar-hits',
        title: 'Arabic Pop & Khaliji Hits',
        subtitle: 'Amr Diab, Nancy Ajram & Hussain Al Jassmi',
        query: 'Amr Diab',
        colors: ['#92400E', '#F59E0B'],
        platform: 'spotify',
      },
      {
        id: 'mix-ar-night',
        title: 'Dubai Night Drive',
        subtitle: 'Deep House, Afro & Chill',
        query: 'Arabic Deep House',
        colors: ['#1E1B4B', '#38BDF8'],
        platform: 'soundcloud',
      },
      {
        id: 'mix-ar-rap',
        title: 'MENA Hip-Hop Mix',
        subtitle: 'Wegz, Marwan Pablo & Shabjdeed',
        query: 'Wegz Marwan Pablo',
        colors: ['#065F46', '#10B981'],
        platform: 'youtube',
      },
      {
        id: 'mix-ar-global',
        title: 'Global Trending Mix',
        subtitle: 'International Pop & Electronic',
        query: 'The Weeknd',
        colors: ['#4C1D95', '#EC4899'],
        platform: 'spotify',
      },
      {
        id: 'mix-ar-sc',
        title: 'SoundCloud Live Beats',
        subtitle: 'Full-Length Club & Indie',
        query: 'Electronic Chill',
        colors: ['#EA580C', '#DB2777'],
        platform: 'soundcloud',
      },
      {
        id: 'mix-ar-pod',
        title: 'Podcasts & Live RSS',
        subtitle: 'Direct Publisher Episodes',
        query: 'podcast',
        colors: ['#0F766E', '#2563EB'],
        platform: 'castbox',
      },
    ];
  }

  return [
    {
      id: 'mix-gl-pop',
      title: 'Global Hits & Spatial',
      subtitle: 'The Weeknd, Billie Eilish & Daft Punk',
      query: 'The Weeknd',
      colors: ['#047857', '#0EA5E9'],
      platform: 'spotify',
    },
    {
      id: 'mix-gl-night',
      title: 'Midnight Electronic & Chill',
      subtitle: 'Synthwave, Lo-Fi & Night Drive',
      query: 'Daft Punk',
      colors: ['#312E81', '#A855F7'],
      platform: 'youtube',
    },
    {
      id: 'mix-gl-rap',
      title: 'Hip-Hop & Rap Essentials',
      subtitle: 'Top Rap Anthems Across Platforms',
      query: 'Eminem Kendrick Lamar',
      colors: ['#9A3412', '#F59E0B'],
      platform: 'spotify',
    },
    {
      id: 'mix-gl-sc',
      title: 'Full-Length Club & Indie',
      subtitle: 'SoundCloud Live Streams',
      query: 'Electronic Mix',
      colors: ['#EA580C', '#DB2777'],
      platform: 'soundcloud',
    },
    {
      id: 'mix-gl-top50',
      title: 'Local Top 50 Chart',
      subtitle: 'Multi-Platform Live Trending',
      query: 'Top Hits 2026',
      colors: ['#B91C1C', '#7C3AED'],
      platform: 'youtube',
    },
    {
      id: 'mix-gl-castbox',
      title: 'Podcasts & Live RSS',
      subtitle: 'Direct Publisher Episodes',
      query: 'podcast',
      colors: ['#0F766E', '#2563EB'],
      platform: 'castbox',
    },
  ];
}

/**
 * Country-specific priority artist keywords for Location-First Search Ranking!
 * Example: When region is `IR`, searching `"Yas"` strictly boosts Iranian rapper `Yas (یاس)`
 * and Persian songs above foreign homonyms like `Polyphia` or `Yas Mayou`.
 */
export const REGIONAL_HOMONYM_BOOST: Record<
  string,
  Record<
    string,
    {
      persianName: string;
      preferredDeezerIds: string[];
      preferredSoundCloudIds: string[];
      positiveKeywords: string[];
      negativeArtists: string[];
    }
  >
> = {
  IR: {
    yas: {
      persianName: 'یاس',
      preferredDeezerIds: ['49748302', '480786'],
      preferredSoundCloudIds: ['2040725'],
      positiveKeywords: [
        'یاس', 'persian', 'iran', 'farsi', 'sarkoob', 'beem', 'bim', 'lal', 'lala', 'esalat',
        'sefareshi', 'boghz', 'sarbaz', 'barcode', 'man edame midam', 'bad shodam',
        'az chi begam', 'namei be farzand', 'nameyi', 'moosh', 'faryas', 'hichkas', 'shayea',
        'hip-hop', 'hip hop', 'rap', 'radio javan',
      ],
      negativeArtists: [
        'polyphia', 'ariana grande', 'yas mayou', 'mrbeast', 'att di jawani',
        'phumelela', 'yaz', 'yasmin', 'yasin', 'yasmeen', 'yassine', 'yasir',
        'empty crown',
      ],
    },
    bahram: {
      persianName: 'بهرام',
      preferredDeezerIds: [],
      preferredSoundCloudIds: [],
      positiveKeywords: ['بهرام', 'bahram nouraei', 'eshtebah khoob', 'sokoot', 'persian', 'iran'],
      negativeArtists: ['bahrami'],
    },
    sorena: {
      persianName: 'علی سورنا',
      preferredDeezerIds: [],
      preferredSoundCloudIds: [],
      positiveKeywords: ['سورنا', 'ali sorena', 'mard tanha', 'avar', 'negar', 'persian'],
      negativeArtists: [],
    },
    sahar: {
      persianName: 'سحر',
      preferredDeezerIds: [],
      preferredSoundCloudIds: [],
      positiveKeywords: ['سحر', 'persian', 'iran', 'farsi', 'radio javan'],
      negativeArtists: [],
    },
  },
};
