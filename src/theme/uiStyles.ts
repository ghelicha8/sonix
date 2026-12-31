import type { ViewStyle } from 'react-native';
import type { ThemeEffectsSettings, ThemePalette, UIStyleId } from '../types';
import { hexToRgb, mixHex } from './coverThemeEngine';

const IS_WEB_RUNTIME = typeof window !== 'undefined' && typeof document !== 'undefined';

export interface UIStyleDescriptor {
  id: UIStyleId;
  name: string;
  tagline: string;
  badge: string;
  radiusCard: number;
  radiusButton: number;
  radiusPill: number;
  borderWidth: number;
  supportsGlassBlur: boolean;
  supportsCyberGlow: boolean;
  supportsNeumorphicSoft: boolean;
  supportsRetroVinyl: boolean;
  supportsGradientFill: boolean;
  supportsLiquidFlow: boolean;
  supportsDreamyAura: boolean;
  pressScale: number;
  pressTranslateX: number;
  pressTranslateY: number;
  defaultNavStyle: 'floating-pill' | 'sleek-bar' | 'cyber-dock' | 'retro-deck';
  previewAccentColors: [string, string, string];
}

export const UI_STYLES: Record<UIStyleId, UIStyleDescriptor> = {
  minimalism: {
    id: 'minimalism',
    name: 'Minimalism',
    tagline: 'Pure Swiss geometry, airy whitespace & crisp hairlines',
    badge: 'CLEAN',
    radiusCard: 16,
    radiusButton: 12,
    radiusPill: 999,
    borderWidth: 1,
    supportsGlassBlur: false,
    supportsCyberGlow: false,
    supportsNeumorphicSoft: false,
    supportsRetroVinyl: false,
    supportsGradientFill: false,
    supportsLiquidFlow: false,
    supportsDreamyAura: false,
    pressScale: 0.98,
    pressTranslateX: 0,
    pressTranslateY: 0,
    defaultNavStyle: 'sleek-bar',
    previewAccentColors: ['#F8FAFC', '#CBD5E1', '#18181B'],
  },
  cyberpunk: {
    id: 'cyberpunk',
    name: 'Cyberpunk',
    tagline: 'Sharp angular frames, electric neon rims & HUD glow',
    badge: 'NEON HUD',
    radiusCard: 10,
    radiusButton: 8,
    radiusPill: 6,
    borderWidth: 1.75,
    supportsGlassBlur: true,
    supportsCyberGlow: true,
    supportsNeumorphicSoft: false,
    supportsRetroVinyl: false,
    supportsGradientFill: false,
    supportsLiquidFlow: false,
    supportsDreamyAura: false,
    pressScale: 0.96,
    pressTranslateX: 1,
    pressTranslateY: 1,
    defaultNavStyle: 'cyber-dock',
    previewAccentColors: ['#00E5FF', '#FF2A85', '#7C3AED'],
  },
  neumorphism: {
    id: 'neumorphism',
    name: 'Neumorphism',
    tagline: 'Tactile soft-extruded surfaces & pillowy depth',
    badge: 'SOFT 3D',
    radiusCard: 24,
    radiusButton: 18,
    radiusPill: 999,
    borderWidth: 1,
    supportsGlassBlur: false,
    supportsCyberGlow: false,
    supportsNeumorphicSoft: true,
    supportsRetroVinyl: false,
    supportsGradientFill: false,
    supportsLiquidFlow: false,
    supportsDreamyAura: false,
    pressScale: 0.97,
    pressTranslateX: 0,
    pressTranslateY: 1,
    defaultNavStyle: 'floating-pill',
    previewAccentColors: ['#E2E8F0', '#94A3B8', '#334155'],
  },
  'retro-vintage': {
    id: 'retro-vintage',
    name: 'Retro / Vintage',
    tagline: 'Warm vinyl hi-fi deck, classic bevels & analog VU',
    badge: 'VINYL',
    radiusCard: 12,
    radiusButton: 10,
    radiusPill: 10,
    borderWidth: 2,
    supportsGlassBlur: false,
    supportsCyberGlow: false,
    supportsNeumorphicSoft: false,
    supportsRetroVinyl: true,
    supportsGradientFill: false,
    supportsLiquidFlow: false,
    supportsDreamyAura: false,
    pressScale: 0.97,
    pressTranslateX: 1,
    pressTranslateY: 2,
    defaultNavStyle: 'retro-deck',
    previewAccentColors: ['#EAB308', '#D97706', '#78350F'],
  },
  'gradient-ui': {
    id: 'gradient-ui',
    name: 'Gradient UI',
    tagline: 'Vivid multi-stop chromatic depth & luminous pills',
    badge: 'PRISM',
    radiusCard: 22,
    radiusButton: 18,
    radiusPill: 999,
    borderWidth: 1.25,
    supportsGlassBlur: true,
    supportsCyberGlow: false,
    supportsNeumorphicSoft: false,
    supportsRetroVinyl: false,
    supportsGradientFill: true,
    supportsLiquidFlow: false,
    supportsDreamyAura: false,
    pressScale: 0.96,
    pressTranslateX: 0,
    pressTranslateY: 0,
    defaultNavStyle: 'floating-pill',
    previewAccentColors: ['#8B5CF6', '#EC4899', '#38BDF8'],
  },
  'liquid-ui': {
    id: 'liquid-ui',
    name: 'Liquid UI',
    tagline: 'Fluid glossy jelly capsules & organic wave flow',
    badge: 'LIQUID',
    radiusCard: 28,
    radiusButton: 24,
    radiusPill: 999,
    borderWidth: 1.35,
    supportsGlassBlur: true,
    supportsCyberGlow: false,
    supportsNeumorphicSoft: false,
    supportsRetroVinyl: false,
    supportsGradientFill: false,
    supportsLiquidFlow: true,
    supportsDreamyAura: false,
    pressScale: 0.95,
    pressTranslateX: 0,
    pressTranslateY: 1,
    defaultNavStyle: 'floating-pill',
    previewAccentColors: ['#22D3EE', '#818CF8', '#F472B6'],
  },
  'dreamy-fantasy': {
    id: 'dreamy-fantasy',
    name: 'Dreamy / Fantasy',
    tagline: 'Celestial moonlight, starlight sheen & ethereal mist',
    badge: 'COSMIC',
    radiusCard: 24,
    radiusButton: 20,
    radiusPill: 999,
    borderWidth: 1.15,
    supportsGlassBlur: true,
    supportsCyberGlow: false,
    supportsNeumorphicSoft: false,
    supportsRetroVinyl: false,
    supportsGradientFill: false,
    supportsLiquidFlow: false,
    supportsDreamyAura: true,
    pressScale: 0.96,
    pressTranslateX: 0,
    pressTranslateY: 0,
    defaultNavStyle: 'floating-pill',
    previewAccentColors: ['#C084FC', '#F472B6', '#60A5FA'],
  },
  'modern-ios': {
    id: 'modern-ios',
    name: 'Modern iOS',
    tagline: 'Frosted Cupertino glass, specular edges & fluid rhythm',
    badge: 'GLASS',
    radiusCard: 20,
    radiusButton: 14,
    radiusPill: 999,
    borderWidth: 1,
    supportsGlassBlur: true,
    supportsCyberGlow: false,
    supportsNeumorphicSoft: false,
    supportsRetroVinyl: false,
    supportsGradientFill: false,
    supportsLiquidFlow: false,
    supportsDreamyAura: false,
    pressScale: 0.965,
    pressTranslateX: 0,
    pressTranslateY: 0,
    defaultNavStyle: 'floating-pill',
    previewAccentColors: ['#38BDF8', '#A855F7', '#F8FAFC'],
  },
};

export const UI_STYLE_LIST: UIStyleDescriptor[] = [
  UI_STYLES['modern-ios'],
  UI_STYLES.minimalism,
  UI_STYLES.cyberpunk,
  UI_STYLES.neumorphism,
  UI_STYLES['retro-vintage'],
  UI_STYLES['gradient-ui'],
  UI_STYLES['liquid-ui'],
  UI_STYLES['dreamy-fantasy'],
];

export interface SurfaceTokenResult {
  container: ViewStyle;
  webExtra?: Record<string, string>;
}

/**
 * Generates real cross-platform visual styling tokens for ALL 8 Design Styles,
 * respecting user Effects settings (`cornerRadiusScale`, `blurIntensity`, `shadowIntensity`, `transparencyLevel`)
 * and guaranteeing ZERO muddy Android elevation artifacts on translucent rgba() surfaces!
 */
export function getSurfaceTokens(
  styleId: UIStyleId,
  palette: ThemePalette,
  options?: {
    variant?: 'card' | 'button' | 'pill' | 'active' | 'nav';
    elevated?: boolean;
    allowHeavyBlur?: boolean;
    effects?: ThemeEffectsSettings;
  }
): SurfaceTokenResult {
  const desc = UI_STYLES[styleId] ?? UI_STYLES['modern-ios'];
  const variant = options?.variant ?? 'card';
  const elevated = options?.elevated ?? false;
  const allowBlur = options?.allowHeavyBlur ?? true;
  const fx = options?.effects;

  const radiusScale = fx?.cornerRadiusScale ?? 1.0;
  const blurPx = Math.round(((fx?.blurIntensity ?? 68) / 100) * 28);
  const shadowMult = (fx?.shadowIntensity ?? 55) / 100;
  const alphaFromTransparency = (baseOpaqueAlpha: number) => {
    if (!fx) return baseOpaqueAlpha;
    // transparencyLevel 0 = nearly solid (0.96), 100 = airy translucent (0.48)
    const t = Math.max(0, Math.min(1, fx.transparencyLevel / 100));
    return Number((0.96 - t * (0.96 - Math.max(0.46, baseOpaqueAlpha - 0.16))).toFixed(2));
  };

  const baseRadius =
    variant === 'pill'
      ? desc.radiusPill
      : variant === 'button'
        ? desc.radiusButton
        : desc.radiusCard;
  const radius = baseRadius >= 900 ? 999 : Math.max(4, Math.round(baseRadius * radiusScale));

  const isActive = variant === 'active';
  const sRgb = hexToRgb(elevated ? palette.surfaceElevated : palette.surface);
  const pRgb = hexToRgb(palette.primary);
  const bgRgb = hexToRgb(palette.background);

  // Active interactive fill across all 8 styles
  if (isActive) {
    return {
      container: {
        backgroundColor: palette.primary,
        borderColor: styleId === 'cyberpunk' ? palette.accent : palette.primary,
        borderWidth: desc.borderWidth,
        borderRadius: radius,
        shadowColor: palette.primary,
        shadowOpacity: 0.42 * shadowMult,
        shadowRadius: 14 * shadowMult,
        shadowOffset: { width: 0, height: 5 },
      },
      webExtra:
        styleId === 'gradient-ui' || styleId === 'liquid-ui' || styleId === 'dreamy-fantasy'
          ? {
              backgroundImage: `linear-gradient(135deg, ${palette.gradientStart}, ${palette.gradientEnd})`,
              boxShadow: `0 8px 24px ${palette.glow}`,
            }
          : styleId === 'cyberpunk'
            ? {
                boxShadow: `0 0 18px ${palette.glow}, inset 0 0 8px rgba(255,255,255,0.22)`,
              }
            : {
                boxShadow: `0 6px 18px ${palette.glow}`,
              },
    };
  }

  switch (styleId) {
    case 'minimalism': {
      return {
        container: {
          backgroundColor: variant === 'nav' ? palette.navigationBackground : elevated ? palette.surfaceElevated : palette.surface,
          borderColor: palette.divider,
          borderWidth: 1,
          borderRadius: radius,
        },
        webExtra: {
          boxShadow: shadowMult > 0.15 ? `0 2px 10px ${palette.shadow}` : 'none',
        },
      };
    }

    case 'cyberpunk': {
      const alpha = alphaFromTransparency(palette.isDark ? 0.84 : 0.90);
      return {
        container: {
          backgroundColor: `rgba(${sRgb.r}, ${sRgb.g}, ${sRgb.b}, ${alpha})`,
          borderColor: elevated ? palette.primary : `rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, 0.56)`,
          borderWidth: elevated ? 2 : 1.5,
          borderRadius: radius,
        },
        webExtra: {
          backdropFilter: allowBlur ? `blur(${Math.max(8, Math.round(blurPx * 0.65))}px)` : 'none',
          boxShadow: `0 0 ${Math.round(18 * shadowMult)}px rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, 0.28), inset 0 1px 0 rgba(255,255,255,0.14)`,
        },
      };
    }

    case 'neumorphism': {
      const neuBg = palette.isDark
        ? mixHex(palette.background, '#FFFFFF', elevated ? 0.08 : 0.05)
        : mixHex(palette.background, '#FFFFFF', elevated ? 0.55 : 0.35);
      const lightRim = palette.isDark ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.92)';
      const darkDrop = palette.isDark ? 'rgba(0,0,0,0.68)' : 'rgba(148,163,184,0.38)';
      return {
        container: {
          backgroundColor: neuBg,
          borderColor: lightRim,
          borderWidth: 1,
          borderRadius: radius,
          elevation: elevated ? 4 : 2,
          shadowColor: palette.isDark ? '#000000' : '#94A3B8',
          shadowOpacity: (palette.isDark ? 0.55 : 0.38) * shadowMult,
          shadowRadius: 14 * shadowMult,
          shadowOffset: { width: 5, height: 6 },
        },
        webExtra: {
          boxShadow: `${Math.round(7 * shadowMult)}px ${Math.round(7 * shadowMult)}px ${Math.round(18 * shadowMult)}px ${darkDrop}, -${Math.round(5 * shadowMult)}px -${Math.round(5 * shadowMult)}px ${Math.round(14 * shadowMult)}px ${lightRim}`,
        },
      };
    }

    case 'retro-vintage': {
      const vintageSurf = palette.isDark
        ? mixHex(palette.surface, '#2B2114', 0.34)
        : mixHex('#FAF4E8', palette.surface, 0.45);
      const vintageBorder = palette.isDark
        ? mixHex(palette.primary, '#D4A373', 0.45)
        : mixHex('#8C6A43', palette.primary, 0.30);
      return {
        container: {
          backgroundColor: vintageSurf,
          borderColor: vintageBorder,
          borderWidth: variant === 'pill' ? 1.5 : 2,
          borderRadius: radius,
          elevation: elevated ? 3 : 1,
          shadowColor: '#000000',
          shadowOpacity: 0.32 * shadowMult,
          shadowRadius: 6,
          shadowOffset: { width: 2, height: 4 },
        },
        webExtra: {
          boxShadow: `3px 4px 0px ${palette.isDark ? 'rgba(0,0,0,0.55)' : 'rgba(92,64,34,0.22)'}, inset 0 1px 0 rgba(255,244,214,0.18)`,
        },
      };
    }

    case 'gradient-ui': {
      const alpha = alphaFromTransparency(palette.isDark ? 0.78 : 0.88);
      return {
        container: {
          backgroundColor: `rgba(${sRgb.r}, ${sRgb.g}, ${sRgb.b}, ${alpha})`,
          borderColor: `rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, 0.42)`,
          borderWidth: 1.25,
          borderRadius: radius,
        },
        webExtra: {
          backgroundImage: palette.isDark
            ? `linear-gradient(135deg, rgba(${sRgb.r},${sRgb.g},${sRgb.b},${alpha}), rgba(${pRgb.r},${pRgb.g},${pRgb.b},0.22))`
            : `linear-gradient(135deg, rgba(255,255,255,0.92), rgba(${pRgb.r},${pRgb.g},${pRgb.b},0.12))`,
          backdropFilter: allowBlur ? `blur(${Math.max(10, blurPx)}px)` : 'none',
          boxShadow: `0 10px 28px ${palette.shadow}`,
        },
      };
    }

    case 'liquid-ui': {
      const alpha = alphaFromTransparency(palette.isDark ? 0.68 : 0.82);
      return {
        container: {
          backgroundColor: `rgba(${sRgb.r}, ${sRgb.g}, ${sRgb.b}, ${alpha})`,
          borderColor: palette.isDark ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.90)',
          borderWidth: 1.35,
          borderRadius: radius,
        },
        webExtra: {
          backdropFilter: allowBlur ? `blur(${Math.max(14, blurPx + 4)}px) saturate(185%)` : 'none',
          boxShadow: `0 12px 30px ${palette.shadow}, inset 0 1.5px 1px rgba(255,255,255,0.34), inset 0 -2px 6px rgba(${pRgb.r},${pRgb.g},${pRgb.b},0.16)`,
        },
      };
    }

    case 'dreamy-fantasy': {
      const alpha = alphaFromTransparency(palette.isDark ? 0.70 : 0.84);
      return {
        container: {
          backgroundColor: `rgba(${sRgb.r}, ${sRgb.g}, ${sRgb.b}, ${alpha})`,
          borderColor: `rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, ${palette.isDark ? 0.36 : 0.28})`,
          borderWidth: 1.15,
          borderRadius: radius,
        },
        webExtra: {
          backdropFilter: allowBlur ? `blur(${Math.max(12, blurPx)}px) saturate(160%)` : 'none',
          boxShadow: `0 10px 32px rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, ${0.22 * shadowMult}), inset 0 1px 0 rgba(255,255,255,0.24)`,
        },
      };
    }

    case 'modern-ios':
    default: {
      const alpha = alphaFromTransparency(palette.isDark ? 0.72 : 0.84);
      const navAlpha = alphaFromTransparency(palette.isDark ? 0.84 : 0.90);
      return {
        container: {
          backgroundColor:
            variant === 'nav'
              ? `rgba(${bgRgb.r}, ${bgRgb.g}, ${bgRgb.b}, ${navAlpha})`
              : `rgba(${sRgb.r}, ${sRgb.g}, ${sRgb.b}, ${alpha})`,
          borderColor: palette.isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(15, 23, 42, 0.08)',
          borderWidth: 1,
          borderRadius: radius,
        },
        webExtra: {
          backdropFilter: allowBlur ? `blur(${Math.max(14, blurPx)}px) saturate(180%)` : 'none',
          WebkitBackdropFilter: allowBlur ? `blur(${Math.max(14, blurPx)}px) saturate(180%)` : 'none',
          boxShadow: `0 8px 26px ${palette.shadow}, inset 0 1px 0 rgba(255,255,255,${palette.isDark ? 0.12 : 0.75})`,
        },
      };
    }
  }
}

export function applyWebStyle(base: ViewStyle, webExtra?: Record<string, string>): ViewStyle {
  if (IS_WEB_RUNTIME && webExtra) {
    return { ...base, ...(webExtra as unknown as ViewStyle) };
  }
  return base;
}
