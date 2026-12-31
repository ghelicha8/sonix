import type { ThemePalette, Track } from '../types';

function getRuntimeOS(): string {
  if (typeof process !== 'undefined' && Boolean((process as { versions?: { node?: string } }).versions?.node)) {
    return 'node';
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const rn = require('react-native') as { Platform?: { OS?: string } };
    return rn?.Platform?.OS ?? 'web';
  } catch {
    return 'web';
  }
}

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export function hexToRgb(hex: string): RGB {
  const clean = (hex || '#38BDF8').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (!Number.isFinite(num)) return { r: 56, g: 189, b: 248 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex({ r, g, b }: RGB): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

export function mixHex(a: string, b: string, weightB: number): string {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const w = Math.max(0, Math.min(1, weightB));
  return rgbToHex({
    r: ca.r * (1 - w) + cb.r * w,
    g: ca.g * (1 - w) + cb.g * w,
    b: ca.b * (1 - w) + cb.b * w,
  });
}

export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const linear = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

export function contrastRatio(hexA: string, hexB: string): number {
  const la = relativeLuminance(hexA);
  const lb = relativeLuminance(hexB);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Ensures foreground text meets WCAG AA (>= 4.5:1) against any dynamically extracted cover-art background.
 */
export function ensureWcagContrast(
  fgHex: string,
  bgHex: string,
  minRatio = 4.5
): string {
  if (contrastRatio(fgHex, bgHex) >= minRatio) return fgHex;

  const whiteRatio = contrastRatio('#F8FAFC', bgHex);
  const blackRatio = contrastRatio('#09090B', bgHex);
  const target = whiteRatio >= blackRatio ? '#F8FAFC' : '#09090B';

  for (let step = 0.2; step <= 1.0; step += 0.15) {
    const candidate = mixHex(fgHex, target, step);
    if (contrastRatio(candidate, bgHex) >= minRatio) {
      return candidate;
    }
  }
  return target;
}

function isValidHex(val?: string | null): val is string {
  return typeof val === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(val.trim());
}

function colorSaturation(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return max === 0 ? 0 : (max - min) / max;
}

/**
 * Boosts primary accent color so it stands out vibrantly on the generated cover surface.
 */
function clampAccentVibrancy(colorHex: string, backgroundHex: string, isDark: boolean): string {
  let candidate = colorHex;
  if (isDark && relativeLuminance(candidate) < 0.18) {
    candidate = mixHex(candidate, '#FFFFFF', 0.36);
  } else if (!isDark && relativeLuminance(candidate) > 0.55) {
    candidate = mixHex(candidate, '#0F172A', 0.35);
  }
  if (contrastRatio(candidate, backgroundHex) < 3.2) {
    candidate = ensureWcagContrast(candidate, backgroundHex, 3.6);
  }
  return candidate;
}

/**
 * Neutral artistic palette fallback derived solely from track title/artist hash when a track has NO cover artwork.
 * NEVER maps platforms (youtube -> red, spotify -> green, soundcloud -> orange)!
 */
function deriveNeutralFallbackFromTitle(track: Track): [string, string, string] {
  const seed = `${track.title}::${track.album || ''}`;
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const presets: Array<[string, string, string]> = [
    ['#1E293B', '#38BDF8', '#818CF8'],
    ['#1E1B4B', '#A855F7', '#38BDF8'],
    ['#132A2E', '#2DD4BF', '#60A5FA'],
    ['#27193A', '#C084FC', '#F472B6'],
    ['#172554', '#60A5FA', '#34D399'],
    ['#231942', '#9F86C0', '#E0B1CB'],
  ];
  return presets[Math.abs(h) % presets.length];
}

/**
 * Builds a complete Full-App Dynamic Cover Theme from REAL extracted album cover pixels.
 * Automatically clamps text & interactive contrast to WCAG AA.
 */
export function buildDynamicCoverPalette(
  coverColors: [string, string, string],
  basePalette: ThemePalette,
  highContrast = false
): ThemePalette {
  const [dom, vib, acc] = coverColors;
  const isDark = basePalette.isDark;

  const background = isDark
    ? mixHex('#06070D', dom, highContrast ? 0.14 : 0.28)
    : mixHex('#F7F8FC', dom, highContrast ? 0.06 : 0.14);

  const backgroundSecondary = isDark
    ? mixHex('#0D101B', dom, 0.34)
    : mixHex('#EDF1FA', dom, 0.18);

  const surface = isDark
    ? mixHex('#141828', dom, 0.36)
    : mixHex('#FFFFFF', dom, 0.08);

  const surfaceElevated = isDark
    ? mixHex('#1D2238', vib, 0.30)
    : mixHex('#F9FAFF', vib, 0.12);

  const primary = clampAccentVibrancy(vib, surface, isDark);
  const secondary = clampAccentVibrancy(acc, surface, isDark);
  const accent = clampAccentVibrancy(mixHex(vib, acc, 0.5), background, isDark);

  const rawText = isDark ? '#F8FAFC' : '#0F172A';
  const text = ensureWcagContrast(rawText, surface, highContrast ? 7.0 : 4.6);
  const textMuted = ensureWcagContrast(
    isDark ? mixHex('#CBD5E1', vib, 0.16) : mixHex('#334155', dom, 0.14),
    surface,
    4.5
  );
  const textOnPrimary = ensureWcagContrast('#0B101B', primary, 4.5);

  const pRgb = hexToRgb(primary);
  const sRgb = hexToRgb(surface);
  const bRgb = hexToRgb(background);

  return {
    id: 'dynamic-cover',
    name: 'Dynamic Cover Chameleon',
    subtitle: `Sampled live from cover art (${dom} • ${vib})`,
    isDark,
    background,
    backgroundSecondary,
    surface,
    surfaceElevated,
    surfaceGlass: `rgba(${sRgb.r}, ${sRgb.g}, ${sRgb.b}, ${isDark ? 0.74 : 0.80})`,
    primary,
    primaryHover: isDark ? mixHex(primary, '#FFFFFF', 0.16) : mixHex(primary, '#000000', 0.14),
    secondary,
    accent,
    text,
    textPrimary: text,
    textSecondary: textMuted,
    textMuted,
    textOnPrimary,
    border: `rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, ${highContrast ? 0.65 : 0.38})`,
    divider: isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(15, 23, 42, 0.10)',
    glow: `rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, 0.55)`,
    shadow: isDark ? 'rgba(0, 0, 0, 0.62)' : 'rgba(15, 23, 42, 0.16)',
    overlay: isDark ? 'rgba(3, 6, 14, 0.74)' : 'rgba(15, 23, 42, 0.42)',
    playerBackground: `rgba(${bRgb.r}, ${bRgb.g}, ${bRgb.b}, ${isDark ? 0.90 : 0.94})`,
    navigationBackground: `rgba(${sRgb.r}, ${sRgb.g}, ${sRgb.b}, ${isDark ? 0.88 : 0.94})`,
    gradientStart: dom,
    gradientEnd: vib,
    gradientDirection: 'diagonal',
    auroraA: dom,
    auroraB: vib,
    auroraC: acc,
    danger: '#FB7185',
    error: '#FB7185',
    success: '#34D399',
    warning: '#FBBF24',
  };
}

const COVER_COLOR_CACHE = new Map<string, [string, string, string]>();

/**
 * REAL Cover-Art Pixel Color Extractor (ZERO platform-color hardcoding!):
 * - On Android & iOS: uses `react-native-image-colors` (Android native `Palette` API) directly on `track.coverImage`
 *   to extract real `dominant`, `vibrant`, and `muted`/`lightVibrant` pixel swatches.
 * - On Web: samples real cover pixels via HTML5 Canvas (`crossOrigin = 'anonymous'`).
 * - NEVER falls back to YouTube=Red / Spotify=Green / SoundCloud=Orange platform tints!
 */
export async function extractCoverColorsFromTrack(
  track: Track | null
): Promise<[string, string, string]> {
  if (!track) return ['#1E293B', '#38BDF8', '#818CF8'];

  const artworkUrl = track.coverImage?.trim();
  if (!artworkUrl) {
    return deriveNeutralFallbackFromTitle(track);
  }

  const cached = COVER_COLOR_CACHE.get(artworkUrl);
  if (cached) return cached;

  // 1. Native Android / iOS: REAL pixel extraction via `react-native-image-colors` (Android Palette API)
  const runtimeOS = getRuntimeOS();
  if (runtimeOS === 'android' || runtimeOS === 'ios') {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const imageColors = require('react-native-image-colors') as {
        getColors: (
          url: string,
          config?: { fallback?: string; cache?: boolean; key?: string; pixelSpacing?: number }
        ) => Promise<Record<string, string | undefined>>;
      };

      const res = await imageColors.getColors(artworkUrl, {
        fallback: '#38BDF8',
        cache: true,
        key: artworkUrl,
        pixelSpacing: 4,
      });

      if (res) {
        if (res.platform === 'android') {
          const dom =
            (isValidHex(res.darkMuted) && res.darkMuted !== '#38BDF8' ? res.darkMuted : null) ||
            (isValidHex(res.dominant) ? res.dominant : null) ||
            (isValidHex(res.average) ? res.average : '#1E293B');

          const candidates = [res.vibrant, res.lightVibrant, res.dominant, res.muted, res.darkVibrant].filter(
            isValidHex
          );
          const vib =
            candidates.sort((a, b) => colorSaturation(b) - colorSaturation(a))[0] || '#38BDF8';

          const mutedAccent =
            (isValidHex(res.lightVibrant) && res.lightVibrant !== vib ? res.lightVibrant : null) ||
            (isValidHex(res.muted) && res.muted !== dom ? res.muted : null) ||
            (isValidHex(res.darkVibrant) && res.darkVibrant !== vib ? res.darkVibrant : null) ||
            mixHex(dom, vib, 0.5);

          const extracted: [string, string, string] = [dom, vib, mutedAccent];
          COVER_COLOR_CACHE.set(artworkUrl, extracted);
          return extracted;
        }

        if (res.platform === 'ios') {
          const dom = isValidHex(res.background) ? res.background : '#1E293B';
          const vib = isValidHex(res.primary) ? res.primary : '#38BDF8';
          const acc = isValidHex(res.secondary) ? res.secondary : isValidHex(res.detail) ? res.detail : mixHex(dom, vib, 0.5);
          const extracted: [string, string, string] = [dom, vib, acc];
          COVER_COLOR_CACHE.set(artworkUrl, extracted);
          return extracted;
        }
      }
    } catch {
      // Fall through cleanly to neutral title-hash fallback (NEVER platform color!)
    }
    return deriveNeutralFallbackFromTitle(track);
  }

  // 2. Web: HTML5 Canvas real pixel quantizer
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    try {
      const sampled = await new Promise<[string, string, string] | null>((resolve) => {
        const img = new window.Image();
        img.crossOrigin = 'anonymous';
        const timer = setTimeout(() => resolve(null), 1200);
        img.onload = () => {
          clearTimeout(timer);
          try {
            const canvas = document.createElement('canvas');
            canvas.width = 28;
            canvas.height = 28;
            const ctx = canvas.getContext('2d');
            if (!ctx) return resolve(null);
            ctx.drawImage(img, 0, 0, 28, 28);
            const data = ctx.getImageData(0, 0, 28, 28).data;
            let rSum = 0;
            let gSum = 0;
            let bSum = 0;
            let count = 0;
            let maxSat = -1;
            let secondSat = -1;
            let vibHex = '#38BDF8';
            let mutedHex = '#818CF8';
            for (let i = 0; i < data.length; i += 4) {
              const r = data[i];
              const g = data[i + 1];
              const b = data[i + 2];
              rSum += r;
              gSum += g;
              bSum += b;
              count++;
              const max = Math.max(r, g, b);
              const min = Math.min(r, g, b);
              const sat = max === 0 ? 0 : (max - min) / max;
              if (sat > maxSat && max > 70) {
                secondSat = maxSat;
                mutedHex = vibHex;
                maxSat = sat;
                vibHex = rgbToHex({ r, g, b });
              } else if (sat > secondSat && max > 60) {
                secondSat = sat;
                mutedHex = rgbToHex({ r, g, b });
              }
            }
            const domHex = rgbToHex({
              r: rSum / Math.max(1, count),
              g: gSum / Math.max(1, count),
              b: bSum / Math.max(1, count),
            });
            resolve([domHex, vibHex, mutedHex]);
          } catch {
            resolve(null);
          }
        };
        img.onerror = () => {
          clearTimeout(timer);
          resolve(null);
        };
        img.src = artworkUrl;
      });
      if (sampled) {
        COVER_COLOR_CACHE.set(artworkUrl, sampled);
        return sampled;
      }
    } catch {
      // fall through to neutral fallback
    }
  }

  return deriveNeutralFallbackFromTitle(track);
}
