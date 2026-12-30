import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import { isRTLLanguage, TRANSLATIONS, TranslationDictionary } from '../i18n/translations';
import { useSonixStore } from '../state/SonixStore';
import { ThemePalette, UIStyleId } from '../types';
import { buildDynamicCoverPalette, extractCoverColorsFromTrack } from './coverThemeEngine';
import { COLOR_THEMES } from './palettes';
import { UI_STYLES, UIStyleDescriptor } from './uiStyles';
import { AndroidAdaptiveProfile, useAndroidFormFactor } from './useAndroidFormFactor';

interface ThemeContextValue {
  palette: ThemePalette;
  uiStyle: UIStyleId;
  uiStyleDesc: UIStyleDescriptor;
  t: TranslationDictionary;
  isRTL: boolean;
  formFactor: AndroidAdaptiveProfile;
  coverColors: [string, string, string];
  morphTransitionCss: Record<string, string>;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function SonixThemeProvider({ children }: { children: React.ReactNode }) {
  const { settings, currentTrack, simulatedPosture } = useSonixStore();
  const [coverColors, setCoverColors] = useState<[string, string, string]>(
    currentTrack?.coverColors ?? ['#0284C7', '#38BDF8', '#A855F7']
  );

  // Extract live dominant/vibrant/accent colors whenever track changes
  useEffect(() => {
    if (!currentTrack) return;
    let active = true;
    extractCoverColorsFromTrack(currentTrack).then((cols) => {
      if (active) setCoverColors(cols);
    });
    return () => {
      active = false;
    };
  }, [currentTrack]);

  const formFactor = useAndroidFormFactor({
    batterySaver: settings.batterySaverMode,
    forcePreviewMode: settings.previewViewport,
    simulatedPosture,
  });

  const palette = useMemo<ThemePalette>(() => {
    let base = COLOR_THEMES[settings.colorTheme] ?? COLOR_THEMES['crystal-neon'];

    // Optional Auto Theme Schedule by time of day
    if (settings.autoThemeSchedule) {
      const hour = new Date().getHours();
      if (hour >= 7 && hour < 18) {
        base = COLOR_THEMES['crisp-light'];
      } else if (hour >= 23 || hour < 5) {
        base = COLOR_THEMES['amoled-black'];
      }
    }

    // Full-App Dynamic Cover-Art Theme (Chameleon Engine with WCAG AA clamping)
    if (settings.dynamicCoverTheme) {
      return buildDynamicCoverPalette(coverColors, base, settings.highContrastMode);
    }

    if (settings.highContrastMode) {
      return {
        ...base,
        border: base.isDark ? '#FFFFFF' : '#000000',
        text: base.isDark ? '#FFFFFF' : '#000000',
      };
    }

    return base;
  }, [
    settings.colorTheme,
    settings.autoThemeSchedule,
    settings.dynamicCoverTheme,
    settings.highContrastMode,
    coverColors,
  ]);

  const isRTL = isRTLLanguage(settings.uiLanguage);
  const t = TRANSLATIONS[settings.uiLanguage];
  const uiStyle = settings.uiStyle;
  const uiStyleDesc = UI_STYLES[uiStyle];

  // Apply global smooth color-morph CSS variables & RTL dir on Web
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.dir = isRTL ? 'rtl' : 'ltr';
      document.body.style.backgroundColor = palette.background;
      document.body.style.color = palette.text;
      document.body.style.transition = settings.batterySaverMode
        ? 'none'
        : 'background-color 450ms cubic-bezier(0.22, 1, 0.36, 1), color 320ms ease';
    }
  }, [isRTL, palette.background, palette.text, settings.batterySaverMode]);

  const morphTransitionCss = useMemo<Record<string, string>>(() => {
    const css: Record<string, string> = {};
    if (Platform.OS === 'web' && !settings.batterySaverMode) {
      css.transition =
        'background-color 420ms cubic-bezier(0.22, 1, 0.36, 1), border-color 360ms ease, box-shadow 420ms ease, color 300ms ease, border-radius 320ms ease, transform 180ms cubic-bezier(0.34, 1.56, 0.64, 1)';
    }
    return css;
  }, [settings.batterySaverMode]);

  return (
    <ThemeContext.Provider
      value={{
        palette,
        uiStyle,
        uiStyleDesc,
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
