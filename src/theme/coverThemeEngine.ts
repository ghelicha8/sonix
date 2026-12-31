import type { ThemePalette, Track } from '../types';

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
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
 * Ensures foreground text meets WCAG AA (>= 4.5:1) against any dynamically extracted background.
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

/**
 * Boosts primary accent color so it stands out vibrantly on the generated surface.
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
 * Builds a complete Full-App Dynamic Cover Theme from extracted album cover colors.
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
    ? mixHex('#06070D', dom, highContrast ? 0.12 : 0.22)
    : mixHex('#F7F8FC', dom, highContrast ? 0.06 : 0.12);

  const backgroundSecondary = isDark
    ? mixHex('#0D101B', dom, 0.28)
    : mixHex('#EDF1FA', dom, 0.16);

  const surface = isDark
    ? mixHex('#141828', dom, 0.30)
    : mixHex('#FFFFFF', dom, 0.06);

  const surfaceElevated = isDark
    ? mixHex('#1D2238', vib, 0.26)
    : mixHex('#F9FAFF', vib, 0.10);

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
    subtitle: `Morphed live from ${dom} / ${vib}`,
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
    border: `rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, ${highContrast ? 0.65 : 0.36})`,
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

/**
 * Client-side HTML5 Canvas pixel quantizer for Web cover images, with deterministic track-color fallback.
 */
export async function extractCoverColorsFromTrack(
  track: Track | null
): Promise<[string, string, string]> {
  if (!track) return ['#0EA5E9', '#8B5CF6', '#EC4899'];

  if (typeof window !== 'undefined' && typeof document !== 'undefined' && track.coverImage) {
    try {
      const sampled = await new Promise<[string, string, string] | null>((resolve) => {
        const img = new window.Image();
        img.crossOrigin = 'anonymous';
        const timer = setTimeout(() => resolve(null), 900);
        img.onload = () => {
          clearTimeout(timer);
          try {
            const canvas = document.createElement('canvas');
            canvas.width = 24;
            canvas.height = 24;
            const ctx = canvas.getContext('2d');
            if (!ctx) return resolve(null);
            ctx.drawImage(img, 0, 0, 24, 24);
            const data = ctx.getImageData(0, 0, 24, 24).data;
            let rSum = 0;
            let gSum = 0;
            let bSum = 0;
            let count = 0;
            let maxSat = -1;
            let vibHex = track.coverColors[1];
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
              if (sat > maxSat && max > 80) {
                maxSat = sat;
                vibHex = rgbToHex({ r, g, b });
              }
            }
            const domHex = rgbToHex({
              r: rSum / Math.max(1, count),
              g: gSum / Math.max(1, count),
              b: bSum / Math.max(1, count),
            });
            resolve([domHex, vibHex, track.coverColors[2]]);
          } catch {
            resolve(null);
          }
        };
        img.onerror = () => {
          clearTimeout(timer);
          resolve(null);
        };
        img.src = track.coverImage!;
      });
      if (sampled) return sampled;
    } catch {
      // Fall through to track artwork cover palette
    }
  }

  return track.coverColors;
}
