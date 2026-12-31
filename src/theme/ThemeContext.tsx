import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Platform, useColorScheme } from 'react-native';
import { isRTLLanguage, TRANSLATIONS, TranslationDictionary } from '../i18n/translations';
import { useSonixStore } from '../state/SonixStore';
import type {
  ThemeEffectsSettings,
  ThemePalette,
  TypographySettings,
  UIStyleId,
} from '../types';
import { buildDynamicCoverPalette, extractCoverColorsFromTrack } from './coverThemeEngine';
import {
  adaptPaletteForAppearanceMode,
  buildThemePaletteFromCustom,
  COLOR_THEMES,
} from './palettes';
import { UI_STYLES, UIStyleDescriptor } from './uiStyles';
import { AndroidAdaptiveProfile, useAndroidFormFactor } from './useAndroidFormFactor';

interface ThemeContextValue {
  palette: ThemePalette;
  uiStyle: UIStyleId;
  uiStyleDesc: UIStyleDescriptor;
  effects: ThemeEffectsSettings;
  typography: TypographySettings;
  t: TranslationDictionary;
  isRTL: boolean;
  formFactor: AndroidAdaptiveProfile;
  coverColors: [string, string, string];
  morphTransitionCss: Record<string, string>;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function SonixThemeProvider({ children }: { children: React.ReactNode }) {
  const { settings, currentTrack, simulatedPosture } = useSonixStore();
  const systemScheme = useColorScheme();
  const systemDark = systemScheme !== 'light';

  const [coverColors, setCoverColors] = useState<[string, string, string]>(
    ['#1E293B', '#38BDF8', '#818CF8']
  );

  // Extract REAL dominant, vibrant, and muted pixels whenever active track artwork changes
  useEffect(() => {
    if (!currentTrack) return;
    let active = true;
    extractCoverColorsFromTrack(currentTrack).then((cols) => {
      if (active) setCoverColors(cols);
    });
    return () => {
      active = false;
    };
  }, [currentTrack?.id, currentTrack?.coverImage]);

  const formFactor = useAndroidFormFactor({
    batterySaver: settings.batterySaverMode,
    forcePreviewMode: settings.previewViewport,
    simulatedPosture,
  });

  const effects = settings.themeEffects;
  const typography = settings.typography;

  const palette = useMemo<ThemePalette>(() => {
    // Layer 2: Predefined 16 Palettes OR Custom User Palette
    const customFound = settings.activeCustomPaletteId
      ? settings.customPalettes.find((c) => c.id === settings.activeCustomPaletteId)
      : undefined;

    let base: ThemePalette = customFound
      ? buildThemePaletteFromCustom(customFound)
      : COLOR_THEMES[settings.colorTheme] ?? COLOR_THEMES['cyber-neon'];

    // Optional Auto Theme Schedule by time of day
    if (settings.autoThemeSchedule) {
      const hour = new Date().getHours();
      if (hour >= 7 && hour < 18) {
        base = adaptPaletteForAppearanceMode(base, 'light', systemDark);
      } else if (hour >= 23 || hour < 5) {
        base = COLOR_THEMES['midnight-black'];
      }
    } else if (
      effects.appearanceMode !== 'dark' ||
      (!base.isDark && effects.appearanceMode === 'dark' && settings.colorTheme !== 'arctic-ice' && settings.colorTheme !== 'monochrome')
    ) {
      // Respect Dark / Light / System mode cleanly while preserving light-native Arctic Ice / Monochrome when selected
      if (
        effects.appearanceMode === 'light' ||
        effects.appearanceMode === 'system'
      ) {
        base = adaptPaletteForAppearanceMode(base, effects.appearanceMode, systemDark);
      }
    }

    // Dynamic Cover-Art Chameleon Engine
    if (settings.dynamicCoverTheme) {
      base = buildDynamicCoverPalette(coverColors, base, settings.highContrastMode);
    }

    if (settings.highContrastMode) {
      return {
        ...base,
        border: base.isDark ? '#FFFFFF' : '#000000',
        text: base.isDark ? '#FFFFFF' : '#000000',
        textPrimary: base.isDark ? '#FFFFFF' : '#000000',
      };
    }

    return base;
  }, [
    settings.colorTheme,
    settings.activeCustomPaletteId,
    settings.customPalettes,
    settings.autoThemeSchedule,
    settings.dynamicCoverTheme,
    settings.highContrastMode,
    effects.appearanceMode,
    systemDark,
    coverColors,
  ]);

  const isRTL = isRTLLanguage(settings.uiLanguage);
  const t = TRANSLATIONS[settings.uiLanguage];
  const uiStyle = settings.uiStyle;
  const uiStyleDesc = UI_STYLES[uiStyle] ?? UI_STYLES['modern-ios'];

  // Apply global smooth color-morph CSS custom properties & RTL dir on Web
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const root = document.documentElement;
      root.dir = isRTL ? 'rtl' : 'ltr';
      root.style.setProperty('--sonix-bg', palette.background);
      root.style.setProperty('--sonix-bg-secondary', palette.backgroundSecondary);
      root.style.setProperty('--sonix-surface', palette.surface);
      root.style.setProperty('--sonix-primary', palette.primary);
      root.style.setProperty('--sonix-secondary', palette.secondary);
      root.style.setProperty('--sonix-accent', palette.accent);
      root.style.setProperty('--sonix-text', palette.textPrimary);
      root.style.setProperty('--sonix-text-secondary', palette.textSecondary);
      root.style.setProperty('--sonix-border', palette.border);
      root.style.setProperty('--sonix-gradient-start', palette.gradientStart);
      root.style.setProperty('--sonix-gradient-end', palette.gradientEnd);

      document.body.style.backgroundColor = palette.background;
      document.body.style.color = palette.text;
      document.body.style.transition =
        settings.batterySaverMode || effects.animationIntensity === 'off'
          ? 'none'
          : 'background-color 450ms cubic-bezier(0.22, 1, 0.36, 1), color 320ms ease';
    }
  }, [isRTL, palette, settings.batterySaverMode, effects.animationIntensity]);

  const morphTransitionCss = useMemo<Record<string, string>>(() => {
    const css: Record<string, string> = {};
    if (Platform.OS === 'web' && !settings.batterySaverMode && effects.animationIntensity !== 'off') {
      const dur = effects.animationIntensity === 'subtle' ? '260ms' : '450ms';
      css.transition = `background-color ${dur} cubic-bezier(0.22, 1, 0.36, 1), border-color 350ms ease, box-shadow ${dur} ease, color 300ms ease, border-radius 300ms ease, transform 180ms cubic-bezier(0.34, 1.56, 0.64, 1)`;
    }
    return css;
  }, [settings.batterySaverMode, effects.animationIntensity]);

  return (
    <ThemeContext.Provider
      value={{
        palette,
        uiStyle,
        uiStyleDesc,
        effects,
        typography,
        t,
        isRTL,
        formFactor,
        coverColors,
        morphTransitionCss,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useSonixTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useSonixTheme must be used inside SonixThemeProvider');
  return ctx;
}
