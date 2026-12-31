import type { AppearanceMode, ColorThemeId, CustomPalette, ThemePalette } from '../types';
import { ensureWcagContrast, hexToRgb, mixHex, relativeLuminance } from './coverThemeEngine';

interface PaletteSeed {
  id: ColorThemeId;
  name: string;
  subtitle: string;
  isDark: boolean;
  background: string;
  backgroundSecondary: string;
  surface: string;
  surfaceElevated: string;
  primary: string;
  secondary: string;
  accent: string;
  gradientStart: string;
  gradientEnd: string;
  auroraA: string;
  auroraB: string;
  auroraC: string;
}

function makeSemanticPalette(seed: PaletteSeed): ThemePalette {
  const sRgb = hexToRgb(seed.surface);
  const pRgb = hexToRgb(seed.primary);
  const bRgb = hexToRgb(seed.background);
  const textPrimary = ensureWcagContrast(seed.isDark ? '#F8FAFC' : '#0F172A', seed.surface, 5.2);
  const textSecondary = ensureWcagContrast(
    seed.isDark ? mixHex('#CBD5E1', seed.primary, 0.14) : mixHex('#334155', seed.primary, 0.14),
    seed.surface,
    4.5
  );
  const textOnPrimary = ensureWcagContrast(
    relativeLuminance(seed.primary) > 0.36 ? '#09090B' : '#FFFFFF',
    seed.primary,
    4.5
  );
  const primaryHover = seed.isDark
    ? mixHex(seed.primary, '#FFFFFF', 0.16)
    : mixHex(seed.primary, '#000000', 0.14);

  return {
    id: seed.id,
    name: seed.name,
    subtitle: seed.subtitle,
    isDark: seed.isDark,
    background: seed.background,
    backgroundSecondary: seed.backgroundSecondary,
    surface: seed.surface,
    surfaceElevated: seed.surfaceElevated,
    surfaceGlass: `rgba(${sRgb.r}, ${sRgb.g}, ${sRgb.b}, ${seed.isDark ? 0.72 : 0.82})`,
    primary: seed.primary,
    primaryHover,
    secondary: seed.secondary,
    accent: seed.accent,
    text: textPrimary,
    textPrimary,
    textSecondary,
    textMuted: textSecondary,
    textOnPrimary,
    border: seed.isDark
      ? `rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, 0.28)`
      : `rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, 0.24)`,
    divider: seed.isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(15, 23, 42, 0.10)',
    glow: `rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, ${seed.isDark ? 0.48 : 0.28})`,
    shadow: seed.isDark ? 'rgba(0, 0, 0, 0.62)' : 'rgba(15, 23, 42, 0.16)',
    overlay: seed.isDark ? 'rgba(3, 6, 14, 0.74)' : 'rgba(15, 23, 42, 0.42)',
    playerBackground: `rgba(${bRgb.r}, ${bRgb.g}, ${bRgb.b}, ${seed.isDark ? 0.90 : 0.94})`,
    navigationBackground: `rgba(${sRgb.r}, ${sRgb.g}, ${sRgb.b}, ${seed.isDark ? 0.88 : 0.94})`,
    gradientStart: seed.gradientStart,
    gradientEnd: seed.gradientEnd,
    gradientDirection: 'diagonal',
    auroraA: seed.auroraA,
    auroraB: seed.auroraB,
    auroraC: seed.auroraC,
    danger: '#F43F5E',
    error: '#F43F5E',
    success: '#10B981',
    warning: '#F59E0B',
  };
}

const PALETTE_SEEDS: PaletteSeed[] = [
  {
    id: 'midnight-black',
    name: 'Midnight Black',
    subtitle: 'True OLED obsidian with electric silver-cyan',
    isDark: true,
    background: '#050508',
    backgroundSecondary: '#0C0D12',
    surface: '#11131A',
    surfaceElevated: '#1A1D28',
    primary: '#38BDF8',
    secondary: '#818CF8',
    accent: '#22D3EE',
    gradientStart: '#0F172A',
    gradientEnd: '#1E293B',
    auroraA: '#0284C7',
    auroraB: '#4F46E5',
    auroraC: '#0891B2',
  },
  {
    id: 'ocean-blue',
    name: 'Ocean Blue',
    subtitle: 'Deep abyssal navy with marine turquoise',
    isDark: true,
    background: '#051122',
    backgroundSecondary: '#0A1C36',
    surface: '#0F2544',
    surfaceElevated: '#16335A',
    primary: '#0EA5E9',
    secondary: '#38BDF8',
    accent: '#2DD4BF',
    gradientStart: '#0369A1',
    gradientEnd: '#0D9488',
    auroraA: '#0284C7',
    auroraB: '#0EA5E9',
    auroraC: '#14B8A6',
  },
  {
    id: 'electric-purple',
    name: 'Electric Purple',
    subtitle: 'Ultraviolet studio night with neon orchid',
    isDark: true,
    background: '#0D061D',
    backgroundSecondary: '#160B30',
    surface: '#1F1142',
    surfaceElevated: '#2B1859',
    primary: '#A855F7',
    secondary: '#6366F1',
    accent: '#E879F9',
    gradientStart: '#7C3AED',
    gradientEnd: '#EC4899',
    auroraA: '#7C3AED',
    auroraB: '#C026D3',
    auroraC: '#4F46E5',
  },
  {
    id: 'cyber-neon',
    name: 'Cyber Neon',
    subtitle: 'Synthwave hot magenta & electric cyan',
    isDark: true,
    background: '#070514',
    backgroundSecondary: '#110A26',
    surface: '#181036',
    surfaceElevated: '#24184E',
    primary: '#00E5FF',
    secondary: '#FF2A85',
    accent: '#A855F7',
    gradientStart: '#FF2A85',
    gradientEnd: '#00E5FF',
    auroraA: '#FF2A85',
    auroraB: '#00E5FF',
    auroraC: '#9333EA',
  },
  {
    id: 'sunset-orange',
    name: 'Sunset Orange',
    subtitle: 'Warm golden-hour amber & coral horizon',
    isDark: true,
    background: '#160B07',
    backgroundSecondary: '#22120C',
    surface: '#2C1810',
    surfaceElevated: '#3C2217',
    primary: '#FB923C',
    secondary: '#F43F5E',
    accent: '#FBBF24',
    gradientStart: '#EA580C',
    gradientEnd: '#E11D48',
    auroraA: '#F97316',
    auroraB: '#EC4899',
    auroraC: '#F59E0B',
  },
  {
    id: 'rose-pink',
    name: 'Rose Pink',
    subtitle: 'Velvet blush plum with luminous rose',
    isDark: true,
    background: '#180914',
    backgroundSecondary: '#250F20',
    surface: '#31152B',
    surfaceElevated: '#421E3A',
    primary: '#F472B6',
    secondary: '#FB7185',
    accent: '#FDE047',
    gradientStart: '#DB2777',
    gradientEnd: '#F472B6',
    auroraA: '#EC4899',
    auroraB: '#F43F5E',
    auroraC: '#A855F7',
  },
  {
    id: 'emerald-green',
    name: 'Emerald Green',
    subtitle: 'Crystal jade depth with vivid mint highlights',
    isDark: true,
    background: '#051510',
    backgroundSecondary: '#0A221B',
    surface: '#102F25',
    surfaceElevated: '#174033',
    primary: '#10B981',
    secondary: '#34D399',
    accent: '#22D3EE',
    gradientStart: '#059669',
    gradientEnd: '#0EA5E9',
    auroraA: '#10B981',
    auroraB: '#06B6D4',
    auroraC: '#34D399',
  },
  {
    id: 'champagne-gold',
    name: 'Champagne Gold',
    subtitle: 'Audiophile brushed gold on warm espresso',
    isDark: true,
    background: '#0E0C08',
    backgroundSecondary: '#18140D',
    surface: '#221D14',
    surfaceElevated: '#30291D',
    primary: '#EAB308',
    secondary: '#F59E0B',
    accent: '#FDE68A',
    gradientStart: '#B45309',
    gradientEnd: '#EAB308',
    auroraA: '#D97706',
    auroraB: '#CA8A04',
    auroraC: '#92400E',
  },
  {
    id: 'lavender-dream',
    name: 'Lavender Dream',
    subtitle: 'Celestial lilac mist & soft moonlit violet',
    isDark: true,
    background: '#110E22',
    backgroundSecondary: '#1A1634',
    surface: '#241F47',
    surfaceElevated: '#312B5E',
    primary: '#C084FC',
    secondary: '#818CF8',
    accent: '#F472B6',
    gradientStart: '#8B5CF6',
    gradientEnd: '#F472B6',
    auroraA: '#A78BFA',
    auroraB: '#F472B6',
    auroraC: '#60A5FA',
  },
  {
    id: 'arctic-ice',
    name: 'Arctic Ice',
    subtitle: 'Crisp glacier daylight with frosted azure',
    isDark: false,
    background: '#F0F6FC',
    backgroundSecondary: '#E4EEF8',
    surface: '#FFFFFF',
    surfaceElevated: '#F7FBFF',
    primary: '#0284C7',
    secondary: '#2563EB',
    accent: '#06B6D4',
    gradientStart: '#0284C7',
    gradientEnd: '#38BDF8',
    auroraA: '#38BDF8',
    auroraB: '#60A5FA',
    auroraC: '#22D3EE',
  },
  {
    id: 'cherry-red',
    name: 'Cherry Red',
    subtitle: 'High-impact crimson studio concert energy',
    isDark: true,
    background: '#160609',
    backgroundSecondary: '#240B10',
    surface: '#301017',
    surfaceElevated: '#421721',
    primary: '#EF4444',
    secondary: '#FB7185',
    accent: '#F97316',
    gradientStart: '#DC2626',
    gradientEnd: '#F43F5E',
    auroraA: '#EF4444',
    auroraB: '#F43F5E',
    auroraC: '#FB923C',
  },
  {
    id: 'forest-green',
    name: 'Forest Green',
    subtitle: 'Botanical pine canopy & organic sage',
    isDark: true,
    background: '#08140C',
    backgroundSecondary: '#102116',
    surface: '#172E1F',
    surfaceElevated: '#213F2B',
    primary: '#22C55E',
    secondary: '#84CC16',
    accent: '#14B8A6',
    gradientStart: '#15803D',
    gradientEnd: '#65A30D',
    auroraA: '#16A34A',
    auroraB: '#65A30D',
    auroraC: '#0D9488',
  },
  {
    id: 'monochrome',
    name: 'Monochrome',
    subtitle: 'Gallery Swiss editorial ink on alabaster',
    isDark: false,
    background: '#F5F5F7',
    backgroundSecondary: '#EAEAEF',
    surface: '#FFFFFF',
    surfaceElevated: '#FAFAFC',
    primary: '#18181B',
    secondary: '#52525B',
    accent: '#3F3F46',
    gradientStart: '#18181B',
    gradientEnd: '#52525B',
    auroraA: '#A1A1AA',
    auroraB: '#71717A',
    auroraC: '#D4D4D8',
  },
  {
    id: 'solar-yellow',
    name: 'Solar Yellow',
    subtitle: 'Radiant sunbeam amber over charcoal',
    isDark: true,
    background: '#141106',
    backgroundSecondary: '#201B0A',
    surface: '#2B240E',
    surfaceElevated: '#3A3114',
    primary: '#FACC15',
    secondary: '#FB923C',
    accent: '#FDE047',
    gradientStart: '#EAB308',
    gradientEnd: '#F97316',
    auroraA: '#FACC15',
    auroraB: '#F97316',
    auroraC: '#CA8A04',
  },
  {
    id: 'deep-burgundy',
    name: 'Deep Burgundy',
    subtitle: 'Vintage velvet wine with rose gold highlights',
    isDark: true,
    background: '#18070E',
    backgroundSecondary: '#260C16',
    surface: '#34121F',
    surfaceElevated: '#47192B',
    primary: '#E11D48',
    secondary: '#BE123C',
    accent: '#FDA4AF',
    gradientStart: '#881337',
    gradientEnd: '#E11D48',
    auroraA: '#BE123C',
    auroraB: '#9F1239',
    auroraC: '#F472B6',
  },
  {
    id: 'aurora',
    name: 'Aurora',
    subtitle: 'Northern lights teal, indigo & prism rose',
    isDark: true,
    background: '#06121C',
    backgroundSecondary: '#0C1F2E',
    surface: '#132A3E',
    surfaceElevated: '#1C3A54',
    primary: '#2DD4BF',
    secondary: '#818CF8',
    accent: '#F472B6',
    gradientStart: '#14B8A6',
    gradientEnd: '#8B5CF6',
    auroraA: '#2DD4BF',
    auroraB: '#818CF8',
    auroraC: '#EC4899',
  },
];

export const COLOR_THEMES: Record<ColorThemeId, ThemePalette> = PALETTE_SEEDS.reduce(
  (acc, seed) => {
    acc[seed.id] = makeSemanticPalette(seed);
    return acc;
  },
  {} as Record<ColorThemeId, ThemePalette>
);

export const COLOR_THEME_LIST: ThemePalette[] = PALETTE_SEEDS.map((s) => COLOR_THEMES[s.id]);

/**
 * Converts a user-authored CustomPalette into a full WCAG-AA-compliant ThemePalette.
 */
export function buildThemePaletteFromCustom(custom: CustomPalette): ThemePalette {
  const isDark = custom.isDark;
  const bg = custom.background || (isDark ? '#0B0E18' : '#F4F6FB');
  const surf = custom.surface || (isDark ? '#141928' : '#FFFFFF');
  const primary = custom.primary || '#38BDF8';
  const secondary = custom.secondary || '#A855F7';
  const accent = custom.accent || '#F472B6';
  const gradStart = custom.gradientStart || primary;
  const gradEnd = custom.gradientEnd || secondary;

  const sRgb = hexToRgb(surf);
  const pRgb = hexToRgb(primary);
  const bRgb = hexToRgb(bg);

  const textPrimary = ensureWcagContrast(
    custom.text || (isDark ? '#F8FAFC' : '#0F172A'),
    surf,
    4.8
  );
  const textSecondary = ensureWcagContrast(
    mixHex(textPrimary, surf, 0.34),
    surf,
    4.5
  );
  const textOnPrimary = ensureWcagContrast(
    relativeLuminance(primary) > 0.36 ? '#09090B' : '#FFFFFF',
    primary,
    4.5
  );

  return {
    id: custom.id,
    name: custom.name || 'Custom Palette',
    subtitle: 'User-crafted custom palette',
    isDark,
    background: bg,
    backgroundSecondary: isDark ? mixHex(bg, '#FFFFFF', 0.05) : mixHex(bg, '#000000', 0.04),
    surface: surf,
    surfaceElevated: isDark ? mixHex(surf, '#FFFFFF', 0.08) : mixHex(surf, primary, 0.05),
    surfaceGlass: `rgba(${sRgb.r}, ${sRgb.g}, ${sRgb.b}, ${isDark ? 0.74 : 0.84})`,
    primary,
    primaryHover: isDark ? mixHex(primary, '#FFFFFF', 0.16) : mixHex(primary, '#000000', 0.14),
    secondary,
    accent,
    text: textPrimary,
    textPrimary,
    textSecondary,
    textMuted: textSecondary,
    textOnPrimary,
    border: `rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, ${isDark ? 0.32 : 0.25})`,
    divider: isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(15, 23, 42, 0.10)',
    glow: `rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, ${isDark ? 0.48 : 0.28})`,
    shadow: isDark ? 'rgba(0, 0, 0, 0.60)' : 'rgba(15, 23, 42, 0.16)',
    overlay: isDark ? 'rgba(3, 6, 14, 0.74)' : 'rgba(15, 23, 42, 0.42)',
    playerBackground: `rgba(${bRgb.r}, ${bRgb.g}, ${bRgb.b}, ${isDark ? 0.90 : 0.94})`,
    navigationBackground: `rgba(${sRgb.r}, ${sRgb.g}, ${sRgb.b}, ${isDark ? 0.88 : 0.94})`,
    gradientStart: gradStart,
    gradientEnd: gradEnd,
    gradientDirection: custom.gradientDirection || 'diagonal',
    auroraA: gradStart,
    auroraB: gradEnd,
    auroraC: accent,
    danger: '#F43F5E',
    error: '#F43F5E',
    success: '#10B981',
    warning: '#F59E0B',
  };
}

/**
 * Adapts ANY palette seamlessly to Dark or Light mode while preserving its exact Primary / Secondary / Accent brand colors!
 */
export function adaptPaletteForAppearanceMode(
  base: ThemePalette,
  mode: AppearanceMode,
  systemDark: boolean
): ThemePalette {
  const wantDark = mode === 'system' ? systemDark : mode === 'dark';
  if (wantDark === base.isDark) return base;

  const bg = wantDark
    ? mixHex('#080910', base.primary, 0.08)
    : mixHex('#F6F8FC', base.primary, 0.05);
  const bgSec = wantDark
    ? mixHex('#101320', base.primary, 0.10)
    : mixHex('#EBF0F8', base.primary, 0.07);
  const surf = wantDark
    ? mixHex('#151929', base.primary, 0.10)
    : '#FFFFFF';
  const surfElev = wantDark
    ? mixHex('#1E2438', base.primary, 0.12)
    : mixHex('#F8FAFF', base.primary, 0.06);

  // Ensure primary remains vivid & legible on the flipped polarity
  const adjustedPrimary = wantDark
    ? relativeLuminance(base.primary) < 0.12
      ? mixHex(base.primary, '#FFFFFF', 0.42)
      : base.primary
    : relativeLuminance(base.primary) > 0.62
      ? mixHex(base.primary, '#0F172A', 0.36)
      : base.primary;

  const sRgb = hexToRgb(surf);
  const pRgb = hexToRgb(adjustedPrimary);
  const bRgb = hexToRgb(bg);
  const textPrimary = ensureWcagContrast(wantDark ? '#F8FAFC' : '#0F172A', surf, 5.2);
  const textSecondary = ensureWcagContrast(
    wantDark ? '#CBD5E1' : '#334155',
    surf,
    4.5
  );
  const textOnPrimary = ensureWcagContrast(
    relativeLuminance(adjustedPrimary) > 0.36 ? '#09090B' : '#FFFFFF',
    adjustedPrimary,
    4.5
  );

  return {
    ...base,
    isDark: wantDark,
    background: bg,
    backgroundSecondary: bgSec,
    surface: surf,
    surfaceElevated: surfElev,
    surfaceGlass: `rgba(${sRgb.r}, ${sRgb.g}, ${sRgb.b}, ${wantDark ? 0.74 : 0.84})`,
    primary: adjustedPrimary,
    primaryHover: wantDark
      ? mixHex(adjustedPrimary, '#FFFFFF', 0.16)
      : mixHex(adjustedPrimary, '#000000', 0.14),
    text: textPrimary,
    textPrimary,
    textSecondary,
    textMuted: textSecondary,
    textOnPrimary,
    border: `rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, ${wantDark ? 0.30 : 0.24})`,
    divider: wantDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(15, 23, 42, 0.10)',
    glow: `rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, ${wantDark ? 0.48 : 0.26})`,
    shadow: wantDark ? 'rgba(0, 0, 0, 0.62)' : 'rgba(15, 23, 42, 0.16)',
    overlay: wantDark ? 'rgba(3, 6, 14, 0.74)' : 'rgba(15, 23, 42, 0.42)',
    playerBackground: `rgba(${bRgb.r}, ${bRgb.g}, ${bRgb.b}, ${wantDark ? 0.90 : 0.95})`,
    navigationBackground: `rgba(${sRgb.r}, ${sRgb.g}, ${sRgb.b}, ${wantDark ? 0.88 : 0.95})`,
  };
}
