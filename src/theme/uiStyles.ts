import type { ViewStyle } from 'react-native';
import type { ThemePalette, UIStyleId } from '../types';

export interface UIStyleDescriptor {
  id: UIStyleId;
  name: string;
  tagline: string;
  badge: string;
  borderRadiusCard: number;
  borderRadiusButton: number;
  borderRadiusPill: number;
  borderWidth: number;
  pressScale: number;
  pressTranslateX: number;
  pressTranslateY: number;
  supportsHardwareLed: boolean;
  supportsSketchFrame: boolean;
  supportsPlasmaBloom: boolean;
  supportsBackdropBlur: boolean;
  shadowDepth: 'soft' | 'plush' | 'embossed' | 'beveled' | 'rack' | 'hard' | 'neon' | 'ink';
}

export const UI_STYLES: Record<UIStyleId, UIStyleDescriptor> = {
  glassmorphism: {
    id: 'glassmorphism',
    name: 'Glassmorphism',
    tagline: 'Frosted obsidian glass, blur(22px), luminous 1px borders',
    badge: 'Signature',
    borderRadiusCard: 22,
    borderRadiusButton: 16,
    borderRadiusPill: 999,
    borderWidth: 1,
    pressScale: 0.94,
    pressTranslateX: 0,
    pressTranslateY: 0,
    supportsHardwareLed: false,
    supportsSketchFrame: false,
    supportsPlasmaBloom: false,
    supportsBackdropBlur: true,
    shadowDepth: 'soft',
  },
  claymorphism: {
    id: 'claymorphism',
    name: 'Claymorphism',
    tagline: 'Inflated 3D clay pillows, double inner+outer plush shadows, 28px radii',
    badge: '3D Plush',
    borderRadiusCard: 28,
    borderRadiusButton: 24,
    borderRadiusPill: 999,
    borderWidth: 1.5,
    pressScale: 0.92,
    pressTranslateX: 0,
    pressTranslateY: 2,
    supportsHardwareLed: false,
    supportsSketchFrame: false,
    supportsPlasmaBloom: false,
    supportsBackdropBlur: false,
    shadowDepth: 'plush',
  },
  neumorphism: {
    id: 'neumorphism',
    name: 'Neumorphism',
    tagline: 'Extruded/debossed surfaces sculpted from the base canvas',
    badge: 'Soft Relief',
    borderRadiusCard: 24,
    borderRadiusButton: 18,
    borderRadiusPill: 999,
    borderWidth: 1,
    pressScale: 0.96,
    pressTranslateX: 0,
    pressTranslateY: 1,
    supportsHardwareLed: false,
    supportsSketchFrame: false,
    supportsPlasmaBloom: false,
    supportsBackdropBlur: false,
    shadowDepth: 'embossed',
  },
  skeuomorphism: {
    id: 'skeuomorphism',
    name: 'Skeuomorphism',
    tagline: 'Tactile beveled glass, brushed trim & realistic specular highlights',
    badge: 'Tactile',
    borderRadiusCard: 16,
    borderRadiusButton: 12,
    borderRadiusPill: 14,
    borderWidth: 1.5,
    pressScale: 0.95,
    pressTranslateX: 0,
    pressTranslateY: 2,
    supportsHardwareLed: false,
    supportsSketchFrame: false,
    supportsPlasmaBloom: false,
    supportsBackdropBlur: false,
    shadowDepth: 'beveled',
  },
  'skeuomorphic-hardware': {
    id: 'skeuomorphic-hardware',
    name: 'Skeuomorphic Hardware',
    tagline: 'Pro audio rack, brushed titanium, LCD readouts, LED VU & knobs',
    badge: 'Pro Rack',
    borderRadiusCard: 10,
    borderRadiusButton: 8,
    borderRadiusPill: 6,
    borderWidth: 2,
    pressScale: 0.96,
    pressTranslateX: 0,
    pressTranslateY: 2,
    supportsHardwareLed: true,
    supportsSketchFrame: false,
    supportsPlasmaBloom: false,
    supportsBackdropBlur: false,
    shadowDepth: 'rack',
  },
  'neo-brutalism': {
    id: 'neo-brutalism',
    name: 'Neo-Brutalism',
    tagline: 'Thick 3px crisp borders, hard 4px 4px 0 offset shadows, bold framing',
    badge: 'Bold Grid',
    borderRadiusCard: 6,
    borderRadiusButton: 4,
    borderRadiusPill: 4,
    borderWidth: 3,
    pressScale: 0.99,
    pressTranslateX: 4,
    pressTranslateY: 4,
    supportsHardwareLed: false,
    supportsSketchFrame: false,
    supportsPlasmaBloom: false,
    supportsBackdropBlur: false,
    shadowDepth: 'hard',
  },
  'plasma-glow': {
    id: 'plasma-glow',
    name: 'Plasma Glow',
    tagline: 'Ionized electric neon luminescence & bass-reactive energy bloom',
    badge: 'Ionized',
    borderRadiusCard: 24,
    borderRadiusButton: 18,
    borderRadiusPill: 999,
    borderWidth: 1.5,
    pressScale: 0.92,
    pressTranslateX: 0,
    pressTranslateY: 0,
    supportsHardwareLed: false,
    supportsSketchFrame: false,
    supportsPlasmaBloom: true,
    supportsBackdropBlur: true,
    shadowDepth: 'neon',
  },
  'hand-drawn-sketch': {
    id: 'hand-drawn-sketch',
    name: 'Hand-drawn Sketch',
    tagline: 'Organic hand-inked SVG frames, paper grain & expressive offset strokes',
    badge: 'Artisan Ink',
    borderRadiusCard: 14,
    borderRadiusButton: 12,
    borderRadiusPill: 16,
    borderWidth: 2,
    pressScale: 0.95,
    pressTranslateX: 1,
    pressTranslateY: 2,
    supportsHardwareLed: false,
    supportsSketchFrame: true,
    supportsPlasmaBloom: false,
    supportsBackdropBlur: false,
    shadowDepth: 'ink',
  },
};

export const UI_STYLE_LIST: UIStyleDescriptor[] = Object.values(UI_STYLES);

export interface SurfaceStyleBundle {
  container: ViewStyle;
  pressedOverride?: ViewStyle;
  webExtra?: Record<string, string>;
  pressedWebExtra?: Record<string, string>;
}

/**
 * Generates unmistakable structural surface tokens for any of the 8 UI Design Systems.
 * Supports both native React Native shadow props and rich GPU CSS properties on Web.
 */
export function getSurfaceTokens(
  styleId: UIStyleId,
  palette: ThemePalette,
  options?: {
    variant?: 'card' | 'button' | 'pill' | 'active';
    elevated?: boolean;
    allowHeavyBlur?: boolean;
  }
): SurfaceStyleBundle {
  const desc = UI_STYLES[styleId];
  const variant = options?.variant ?? 'card';
  const allowBlur = options?.allowHeavyBlur ?? true;

  const radius =
    variant === 'pill'
      ? desc.borderRadiusPill
      : variant === 'button'
        ? desc.borderRadiusButton
        : desc.borderRadiusCard;

  const isActive = variant === 'active';
  const dark = palette.isDark;

  switch (styleId) {
    case 'glassmorphism': {
      const bg = isActive ? palette.primary : palette.surfaceGlass;
      return {
        container: {
          backgroundColor: bg,
          borderRadius: radius,
          borderWidth: 1,
          borderColor: isActive ? palette.primary : palette.border,
          shadowColor: palette.primary,
          shadowOpacity: dark ? 0.22 : 0.12,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 8 },
          elevation: 6,
        },
        webExtra: {
          backdropFilter: allowBlur ? 'blur(22px) saturate(165%)' : 'none',
          WebkitBackdropFilter: allowBlur ? 'blur(22px) saturate(165%)' : 'none',
          boxShadow: isActive
            ? `0 8px 28px ${palette.glow}, inset 0 1px 0 rgba(255,255,255,0.4)`
            : `0 10px 30px rgba(0,0,0,${dark ? 0.35 : 0.1}), inset 0 1px 0 rgba(255,255,255,${dark ? 0.16 : 0.7})`,
        },
      };
    }

    case 'claymorphism': {
      const bg = isActive ? palette.primary : options?.elevated ? palette.surfaceElevated : palette.surface;
      const innerHi = dark ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.92)';
      const innerLo = dark ? 'rgba(0,0,0,0.45)' : 'rgba(15,23,42,0.16)';
      const outer = dark ? 'rgba(0,0,0,0.52)' : 'rgba(30,41,59,0.20)';
      return {
        container: {
          backgroundColor: bg,
          borderRadius: radius,
          borderWidth: 1.5,
          borderColor: isActive ? 'rgba(255,255,255,0.38)' : innerHi,
          shadowColor: '#000000',
          shadowOpacity: dark ? 0.45 : 0.22,
          shadowRadius: 20,
          shadowOffset: { width: 0, height: 12 },
          elevation: 10,
        },
        webExtra: {
          boxShadow: `10px 14px 26px ${outer}, inset -6px -8px 14px ${innerLo}, inset 6px 8px 14px ${innerHi}`,
        },
        pressedWebExtra: {
          boxShadow: `3px 4px 10px ${outer}, inset 6px 8px 14px ${innerLo}, inset -4px -4px 10px ${innerHi}`,
        },
      };
    }

    case 'neumorphism': {
      const bg = isActive ? palette.primary : palette.backgroundSecondary;
      const lightEdge = dark ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.95)';
      const darkEdge = dark ? 'rgba(0,0,0,0.72)' : 'rgba(148,163,184,0.45)';
      return {
        container: {
          backgroundColor: bg,
          borderRadius: radius,
          borderWidth: 1,
          borderColor: isActive ? palette.primary : dark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.7)',
          shadowColor: '#000000',
          shadowOpacity: dark ? 0.55 : 0.2,
          shadowRadius: 14,
          shadowOffset: { width: 6, height: 6 },
          elevation: 8,
        },
        webExtra: {
          boxShadow: isActive
            ? `inset 4px 4px 10px rgba(0,0,0,0.35), inset -4px -4px 10px rgba(255,255,255,0.22), 0 0 18px ${palette.glow}`
            : `7px 7px 16px ${darkEdge}, -6px -6px 14px ${lightEdge}`,
        },
        pressedWebExtra: {
          boxShadow: `inset 5px 5px 12px ${darkEdge}, inset -5px -5px 12px ${lightEdge}`,
        },
      };
    }

    case 'skeuomorphism': {
      const bg = isActive ? palette.primary : palette.surfaceElevated;
      return {
        container: {
          backgroundColor: bg,
          borderRadius: radius,
          borderWidth: 1.5,
          borderTopColor: dark ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.95)',
          borderLeftColor: dark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.8)',
          borderRightColor: dark ? 'rgba(0,0,0,0.55)' : 'rgba(15,23,42,0.22)',
          borderBottomColor: dark ? 'rgba(0,0,0,0.75)' : 'rgba(15,23,42,0.32)',
          shadowColor: '#000',
          shadowOpacity: 0.4,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 6 },
          elevation: 8,
        },
        webExtra: {
          backgroundImage: isActive
            ? `linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.02) 48%, rgba(0,0,0,0.18) 100%)`
            : `linear-gradient(180deg, rgba(255,255,255,${dark ? 0.14 : 0.85}) 0%, rgba(255,255,255,0) 45%, rgba(0,0,0,${dark ? 0.28 : 0.08}) 100%)`,
          boxShadow: `0 6px 14px rgba(0,0,0,${dark ? 0.55 : 0.18}), inset 0 1px 1px rgba(255,255,255,0.35), inset 0 -2px 4px rgba(0,0,0,0.3)`,
        },
        pressedWebExtra: {
          boxShadow: `0 2px 4px rgba(0,0,0,0.45), inset 0 3px 8px rgba(0,0,0,0.45)`,
        },
      };
    }

    case 'skeuomorphic-hardware': {
      const rackBase = dark ? '#1C1F26' : '#D4D8E0';
      const bg = isActive ? palette.primary : rackBase;
      return {
        container: {
          backgroundColor: bg,
          borderRadius: radius,
          borderWidth: 2,
          borderTopColor: dark ? '#475569' : '#FFFFFF',
          borderLeftColor: dark ? '#334155' : '#E2E8F0',
          borderRightColor: dark ? '#090B0E' : '#94A3B8',
          borderBottomColor: dark ? '#050608' : '#64748B',
          shadowColor: '#000',
          shadowOpacity: 0.6,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 5 },
          elevation: 9,
        },
        webExtra: {
          backgroundImage: isActive
            ? `linear-gradient(180deg, rgba(255,255,255,0.25) 0%, rgba(0,0,0,0.22) 100%)`
            : `repeating-linear-gradient(90deg, rgba(255,255,255,${dark ? 0.03 : 0.2}) 0px, rgba(255,255,255,${dark ? 0.03 : 0.2}) 2px, transparent 2px, transparent 5px), linear-gradient(180deg, rgba(255,255,255,${dark ? 0.09 : 0.45}) 0%, rgba(0,0,0,${dark ? 0.28 : 0.12}) 100%)`,
          boxShadow: `0 5px 12px rgba(0,0,0,0.58), inset 0 1px 0 rgba(255,255,255,0.22), inset 0 -2px 3px rgba(0,0,0,0.6)`,
        },
        pressedWebExtra: {
          boxShadow: `0 1px 2px rgba(0,0,0,0.6), inset 0 3px 8px rgba(0,0,0,0.7)`,
        },
      };
    }

    case 'neo-brutalism': {
      const ink = dark ? '#FFFFFF' : '#09090B';
      const shadowCol = isActive ? ink : palette.primary;
      const bg = isActive ? palette.primary : palette.surface;
      return {
        container: {
          backgroundColor: bg,
          borderRadius: radius,
          borderWidth: 3,
          borderColor: ink,
          shadowColor: shadowCol,
          shadowOpacity: 1,
          shadowRadius: 0,
          shadowOffset: { width: 4, height: 4 },
          elevation: 6,
        },
        webExtra: {
          boxShadow: `4px 4px 0px ${shadowCol}`,
        },
        pressedWebExtra: {
          boxShadow: `0px 0px 0px ${shadowCol}`,
        },
      };
    }

    case 'plasma-glow': {
      const bg = isActive ? palette.primary : dark ? 'rgba(14, 12, 34, 0.84)' : 'rgba(255,255,255,0.86)';
      return {
        container: {
          backgroundColor: bg,
          borderRadius: radius,
          borderWidth: 1.5,
          borderColor: isActive ? palette.accent : palette.primary,
          shadowColor: palette.primary,
          shadowOpacity: 0.78,
          shadowRadius: 22,
          shadowOffset: { width: 0, height: 0 },
          elevation: 12,
        },
        webExtra: {
          backdropFilter: allowBlur ? 'blur(18px)' : 'none',
          WebkitBackdropFilter: allowBlur ? 'blur(18px)' : 'none',
          boxShadow: isActive
            ? `0 0 26px ${palette.primary}, 0 0 46px ${palette.secondary}, inset 0 0 14px rgba(255,255,255,0.45)`
            : `0 0 18px ${palette.glow}, inset 0 0 14px rgba(255,255,255,0.08)`,
        },
      };
    }

    case 'hand-drawn-sketch': {
      const ink = dark ? '#F8FAFC' : '#1E293B';
      const bg = isActive ? palette.primary : dark ? '#1B1D26' : '#FFFDF7';
      return {
        container: {
          backgroundColor: bg,
          borderRadius: radius,
          borderWidth: 2,
          borderStyle: 'dashed',
          borderColor: isActive ? ink : palette.textMuted,
          shadowColor: ink,
          shadowOpacity: 0.35,
          shadowRadius: 0,
          shadowOffset: { width: 3, height: 3 },
          elevation: 4,
        },
        webExtra: {
          borderRadius: '18px 10px 20px 12px / 12px 18px 10px 20px',
          boxShadow: `3px 3px 0px ${dark ? 'rgba(248,250,252,0.32)' : 'rgba(30,41,59,0.28)'}`,
          backgroundImage: `radial-gradient(${dark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.035)'} 1px, transparent 0)`,
          backgroundSize: '12px 12px',
        },
      };
    }
  }
}

export function applyWebStyle(
  base: ViewStyle,
  webExtra?: Record<string, string>
): ViewStyle {
  if (typeof document === 'undefined' || !webExtra) return base;
  return {
    ...base,
    ...(webExtra as unknown as ViewStyle),
  };
}
