import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CheckIcon,
  ChevronIcon,
  CloseIcon,
  CopyIcon,
  CpuAiIcon,
  DevicesSyncIcon,
  DjTurntableIcon,
  DownloadIcon,
  MusicalNoteShieldIcon,
  PaletteIcon,
  PlatformIcon,
  SlidersDspIcon,
  SparklesIcon,
  TrashIcon,
  UpdateCloudIcon,
  VideoFilmIcon,
} from '../src/components/icons/MusicalNoteIcons';
import { ModalShell } from '../src/components/layout/ModalShell';
import { NetworkHealthCard } from '../src/components/settings/NetworkHealthCard';
import { CustomPaletteEditor } from '../src/components/theme/CustomPaletteEditor';
import { ThemePreviewCard } from '../src/components/theme/ThemePreviewCard';
import { AnimatedPressable } from '../src/components/ui/AnimatedPressable';
import {
  SonixButton,
  SonixCard,
  SonixPill,
  SonixSlider,
  SonixToggle,
} from '../src/components/ui/SonixPrimitives';
import { getSpotifyRedirectUri } from '../src/features/aggregator/spotifyClient';
import { formatBytesMb, getInstalledAppVersion } from '../src/features/updater/githubUpdater';
import { useSonixStore } from '../src/state/SonixStore';
import { buildThemePaletteFromCustom, COLOR_THEME_LIST } from '../src/theme/palettes';
import { useSonixTheme } from '../src/theme/ThemeContext';
import { applyWebStyle, getSurfaceTokens, UI_STYLE_LIST } from '../src/theme/uiStyles';
import type { AppearanceMode, ContentLanguage, CustomPalette, UILanguage } from '../src/types';

type SectionKey = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';
type StudioTab = 'styles' | 'palettes' | 'effects';

export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    settings,
    updateSettings,
    saveCustomPalette,
    deleteCustomPalette,
    duplicateCustomPalette,
    resetThemeToDefaults,
    currentTrack,
    refreshLiveCatalog,
    connectSpotifyPKCE,
    syncSpotifyAccount,
    updateInfo,
    checkingUpdate,
    updateDownloading,
    updateProgress,
    updateStatusMsg,
    checkAppUpdate,
    installAppUpdate,
    cancelAppUpdateDownload,
    exportFullSonixBackup,
    restoreFullSonixBackup,
  } = useSonixStore();
  const { palette, uiStyle, effects, typography, t, isRTL, formFactor } = useSonixTheme();
  const [openSections, setOpenSections] = useState<Record<SectionKey, boolean>>({
    A: true,
    B: true,
    C: true,
    D: false,
    E: true,
    F: true,
    G: true,
  });
  const [studioTab, setStudioTab] = useState<StudioTab>('styles');
  const [editingCustomPalette, setEditingCustomPalette] = useState<CustomPalette | null>(null);
  const [showCustomEditor, setShowCustomEditor] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [restoreBoxOpen, setRestoreBoxOpen] = useState(false);
  const [restoreJsonInput, setRestoreJsonInput] = useState('');
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const installedVersion = getInstalledAppVersion();

  // Remember initial theme when opening Settings so "Compare" toggle in Live Preview compares current vs starting!
  const initialSnapshot = useMemo(() => ({ style: uiStyle, pal: palette }), []);

  const toggleSec = (key: SectionKey) =>
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));

  const uiLangs: Array<{ key: UILanguage; label: string }> = [
    { key: 'en', label: 'English (LTR)' },
    { key: 'fa', label: 'فارسی (RTL)' },
    { key: 'ar', label: 'العربية (RTL)' },
    { key: 'zh', label: '中文 (LTR)' },
  ];

  const contentLangs: Array<{ key: ContentLanguage; label: string }> = [
    { key: 'original', label: 'Original' },
    { key: 'en', label: 'English' },
    { key: 'fa', label: 'فارسی' },
    { key: 'ar', label: 'العربية' },
    { key: 'zh', label: '中文' },
  ];

  const studios = [
    {
      label: 'Note Shield',
      route: '/note-shield' as const,
      icon: <MusicalNoteShieldIcon size={15} color={palette.success} accent={palette.primary} />,
    },
    {
      label: 'Audio Lab DSP',
      route: '/audio-lab' as const,
      icon: <SlidersDspIcon size={15} color={palette.primary} />,
    },
    {
      label: 'Sonix DJ Studio',
      route: '/dj-studio' as const,
      icon: <DjTurntableIcon size={15} color={palette.primary} />,
    },
    {
      label: 'Story / Reel Studio',
      route: '/story-maker' as const,
      icon: <VideoFilmIcon size={15} color={palette.primary} />,
    },
    {
      label: 'AR Visualizer',
      route: '/ar-visualizer' as const,
      icon: <SparklesIcon size={15} color={palette.primary} />,
    },
    {
      label: 'AI & Android Sync',
      route: '/ai-social' as const,
      icon: <DevicesSyncIcon size={15} color={palette.primary} />,
    },
    {
      label: 'Power Utilities',
      route: '/utilities' as const,
      icon: <CpuAiIcon size={15} color={palette.primary} />,
    },
  ];

  return (
    <ModalShell
      title={t.settings.title}
      subtitle={`${uiStyle} • ${settings.dynamicCoverTheme ? 'Dynamic Cover ON' : palette.name}`}
      showSettingsButton={false}
    >
      <ScrollView
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="always"
        contentContainerStyle={[
          styles.container,
          { paddingBottom: Math.max(insets.bottom, 24) + 48 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* A. Languages & Offline Auto-Translation */}
        <SonixCard>
          <AnimatedPressable onPress={() => toggleSec('A')} style={styles.secHeader}>
            <Text style={[styles.secTitle, { color: palette.primary }]}>
              {t.settings.secLanguages}
            </Text>
            <ChevronIcon size={16} color={palette.textMuted} open={openSections.A} />
          </AnimatedPressable>

          {openSections.A && (
            <View style={styles.secBody}>
              <Text style={[styles.label, { color: palette.text }]}>{t.settings.uiLanguage}</Text>
              <View style={styles.wrapRow}>
                {uiLangs.map((item) => (
                  <SonixPill
                    key={item.key}
                    label={item.label}
                    active={settings.uiLanguage === item.key}
                    onPress={() => updateSettings({ uiLanguage: item.key })}
                  />
                ))}
              </View>

              <Text style={[styles.label, { color: palette.text, marginTop: 8 }]}>
                {t.settings.contentLanguage}
              </Text>
              <View style={styles.wrapRow}>
                {contentLangs.map((item) => (
                  <SonixPill
                    key={item.key}
                    label={item.label}
                    active={settings.contentLanguage === item.key}
                    onPress={() => updateSettings({ contentLanguage: item.key })}
                  />
                ))}
              </View>

              <ToggleRow
                label={t.settings.dualLine}
                value={settings.dualLineLyrics}
                onChange={(v) => updateSettings({ dualLineLyrics: v })}
                textColor={palette.text}
                isRTL={isRTL}
              />
              <ToggleRow
                label={t.settings.pinyin}
                value={settings.showPinyinRomanization}
                onChange={(v) => updateSettings({ showPinyinRomanization: v })}
                textColor={palette.text}
                isRTL={isRTL}
              />
              <ToggleRow
                label={t.settings.autoTranslateDownload}
                value={settings.autoTranslate4OnDownload}
                onChange={(v) => updateSettings({ autoTranslate4OnDownload: v })}
                textColor={palette.text}
                isRTL={isRTL}
              />
            </View>
          )}
        </SonixCard>

        {/* B. 3-LAYER MULTI-STYLE THEME ENGINE & APPEARANCE STUDIO */}
        <SonixCard elevated>
          <AnimatedPressable onPress={() => toggleSec('B')} style={styles.secHeader}>
            <Text style={[styles.secTitle, { color: palette.primary }]}>
              {t.settings.secDesignStudio} (8 Styles × 16+ Palettes)
            </Text>
            <ChevronIcon size={16} color={palette.textMuted} open={openSections.B} />
          </AnimatedPressable>

          {openSections.B && (
            <View style={styles.secBody}>
              {/* Live Interactive Miniature App Preview */}
              <ThemePreviewCard
                previewStyle={uiStyle}
                previewPalette={palette}
                currentStyle={initialSnapshot.style}
                currentPalette={initialSnapshot.pal}
                effects={effects}
                hasUnsavedChanges={false}
                onReset={resetThemeToDefaults}
              />

              {/* 3-Layer Appearance Studio Selector Tabs */}
              <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
                <SonixButton
                  label="Styles (8)"
                  active={studioTab === 'styles'}
                  compact
                  onPress={() => setStudioTab('styles')}
                  style={{ flex: 1 }}
                />
                <SonixButton
                  label="Palettes (16)"
                  active={studioTab === 'palettes'}
                  compact
                  onPress={() => setStudioTab('palettes')}
                  style={{ flex: 1 }}
                />
                <SonixButton
                  label="Effects"
                  active={studioTab === 'effects'}
                  compact
                  onPress={() => setStudioTab('effects')}
                  style={{ flex: 1 }}
                />
              </View>

              {/* LAYER 1: 8 DESIGN STYLES GRID */}
              {studioTab === 'styles' && (
                <View style={{ gap: 10 }}>
                  <Text style={[styles.subHeading, { color: palette.text }]}>
                    Design Style Architecture (Independent of Color Palette)
                  </Text>
                  <View style={styles.styleGrid}>
                    {UI_STYLE_LIST.map((desc) => {
                      const selected = settings.uiStyle === desc.id;
                      const previewTokens = getSurfaceTokens(desc.id, palette, {
                        variant: selected ? 'active' : 'card',
                        allowHeavyBlur: formFactor.allowRealtimeBlur,
                        effects,
                      });
                      return (
                        <AnimatedPressable
                          key={desc.id}
                          haptic
                          onPress={() => updateSettings({ uiStyle: desc.id })}
                          style={[
                            styles.styleCard,
                            applyWebStyle(previewTokens.container, previewTokens.webExtra),
                          ]}
                        >
                          <View style={styles.styleCardTop}>
                            <View style={{ flexDirection: 'row', gap: 4 }}>
                              {desc.previewAccentColors.map((col, idx) => (
                                <View
                                  key={idx}
                                  style={{
                                    width: 8,
                                    height: 8,
                                    borderRadius: 4,
                                    backgroundColor: col,
                                    borderWidth: 0.6,
                                    borderColor: 'rgba(255,255,255,0.5)',
                                  }}
                                />
                              ))}
                            </View>
                            {selected ? (
                              <CheckIcon size={13} color={palette.textOnPrimary} />
                            ) : (
                              <Text
                                style={{
                                  color: palette.primary,
                                  fontSize: 9,
                                  fontWeight: '900',
                                }}
                              >
                                {desc.badge}
                              </Text>
                            )}
                          </View>
                          <Text
                            style={{
                              color: selected ? palette.textOnPrimary : palette.text,
                              fontSize: 13.5,
                              fontWeight: '900',
                              marginTop: 6,
                            }}
                          >
                            {desc.name}
                          </Text>
                          <Text
                            style={{
                              color: selected ? palette.textOnPrimary : palette.textMuted,
                              fontSize: 10.5,
                              marginTop: 3,
                              opacity: selected ? 0.92 : 0.85,
                            }}
                            numberOfLines={2}
                          >
                            {desc.tagline}
                          </Text>
                        </AnimatedPressable>
                      );
                    })}
                  </View>
                </View>
              )}

              {/* LAYER 2: 16 PREDEFINED PALETTES + CUSTOM PALETTE EDITOR + DYNAMIC COVER */}
              {studioTab === 'palettes' && (
                <View style={{ gap: 12 }}>
                  {/* Dynamic Cover Chameleon Banner */}
                  <View
                    style={[
                      styles.coverThemeBanner,
                      {
                        backgroundColor: palette.surfaceElevated,
                        borderColor: settings.dynamicCoverTheme ? palette.primary : palette.border,
                      },
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <PaletteIcon size={16} color={palette.primary} />
                        <Text style={{ color: palette.text, fontWeight: '900', fontSize: 13.5, flex: 1 }}>
                          {t.settings.dynamicCoverToggle}
                        </Text>
                      </View>
                      <Text style={{ color: palette.textMuted, fontSize: 11, marginTop: 2 }}>
                        {t.settings.dynamicCoverDesc}
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 6, marginTop: 6, alignItems: 'center' }}>
                        {(currentTrack?.coverColors ?? ['#0284C7', '#38BDF8', '#A855F7']).map((col, idx) => (
                          <View
                            key={idx}
                            style={{
                              width: 13,
                              height: 13,
                              borderRadius: 7,
                              backgroundColor: col,
                              borderWidth: 1,
                              borderColor: '#FFF',
                            }}
                          />
                        ))}
                        <Text style={{ color: palette.primary, fontSize: 11, fontWeight: '800' }} numberOfLines={1}>
                          {currentTrack?.title || 'Active Cover Art'}
                        </Text>
                      </View>
                    </View>
                    <SonixToggle
                      value={settings.dynamicCoverTheme}
                      onValueChange={(v) => updateSettings({ dynamicCoverTheme: v })}
                    />
                  </View>

                  {/* 16 Predefined Semantic Palettes */}
                  <Text style={[styles.subHeading, { color: palette.text }]}>
                    16 Predefined Semantic Palettes
                  </Text>
                  <View style={styles.swatchGrid}>
                    {COLOR_THEME_LIST.map((theme) => {
                      const active =
                        !settings.dynamicCoverTheme &&
                        !settings.activeCustomPaletteId &&
                        settings.colorTheme === theme.id;
                      return (
                        <AnimatedPressable
                          key={theme.id}
                          haptic
                          onPress={() =>
                            updateSettings({
                              colorTheme: theme.id as typeof settings.colorTheme,
                              activeCustomPaletteId: null,
                              dynamicCoverTheme: false,
                            })
                          }
                          style={[
                            styles.swatchCard,
                            {
                              backgroundColor: theme.surface,
                              borderColor: active ? theme.primary : theme.border,
                              borderWidth: active ? 2.5 : 1,
                            },
                          ]}
                        >
                          <View style={{ flexDirection: 'row', gap: 5, marginBottom: 6 }}>
                            <View style={[styles.swatchDot, { backgroundColor: theme.primary }]} />
                            <View style={[styles.swatchDot, { backgroundColor: theme.secondary }]} />
                            <View style={[styles.swatchDot, { backgroundColor: theme.accent }]} />
                          </View>
                          <Text style={{ color: theme.text, fontWeight: '900', fontSize: 12 }} numberOfLines={1}>
                            {theme.name}
                          </Text>
                          <Text style={{ color: theme.textMuted, fontSize: 10 }} numberOfLines={1}>
                            {theme.isDark ? 'Dark' : 'Light'}
                          </Text>
                        </AnimatedPressable>
                      );
                    })}
                  </View>

                  {/* Saved Custom Palettes Manager + Editor */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                    <Text style={[styles.subHeading, { color: palette.text }]}>
                      Custom User Palettes ({settings.customPalettes.length})
                    </Text>
                    <SonixButton
                      label={showCustomEditor ? 'Close Editor' : '+ Create Custom'}
                      active={!showCustomEditor}
                      compact
                      onPress={() => {
                        setEditingCustomPalette(null);
                        setShowCustomEditor((v) => !v);
                      }}
                    />
                  </View>

                  {showCustomEditor && (
                    <CustomPaletteEditor
                      initialPalette={editingCustomPalette}
                      onSave={(cp) => {
                        saveCustomPalette(cp, true);
                        setShowCustomEditor(false);
                        setEditingCustomPalette(null);
                      }}
                      onCancel={() => {
                        setShowCustomEditor(false);
                        setEditingCustomPalette(null);
                      }}
                    />
                  )}

                  {settings.customPalettes.length > 0 && (
                    <View style={{ gap: 8 }}>
                      {settings.customPalettes.map((cp) => {
                        const resolvedCp = buildThemePaletteFromCustom(cp);
                        const isActive =
                          !settings.dynamicCoverTheme && settings.activeCustomPaletteId === cp.id;
                        return (
                          <View
                            key={cp.id}
                            style={[
                              styles.customPaletteRow,
                              {
                                backgroundColor: resolvedCp.surface,
                                borderColor: isActive ? resolvedCp.primary : resolvedCp.border,
                                borderWidth: isActive ? 2 : 1,
                              },
                            ]}
                          >
                            <Pressable
                              onPress={() =>
                                updateSettings({
                                  activeCustomPaletteId: cp.id,
                                  dynamicCoverTheme: false,
                                })
                              }
                              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}
                            >
                              <View style={{ flexDirection: 'row', gap: 4 }}>
                                <View style={[styles.swatchDot, { backgroundColor: cp.primary }]} />
                                <View style={[styles.swatchDot, { backgroundColor: cp.secondary }]} />
                                <View style={[styles.swatchDot, { backgroundColor: cp.accent }]} />
                              </View>
                              <View style={{ flex: 1 }}>
                                <Text style={{ color: resolvedCp.textPrimary, fontWeight: '900', fontSize: 13 }} numberOfLines={1}>
                                  {cp.name}
                                </Text>
                                <Text style={{ color: resolvedCp.textSecondary, fontSize: 10.5 }}>
                                  {cp.isDark ? 'Dark' : 'Light'} • {cp.gradientDirection}
                                </Text>
                              </View>
                            </Pressable>
                            <Pressable
                              onPress={() => {
                                setEditingCustomPalette(cp);
                                setShowCustomEditor(true);
                              }}
                              style={{ padding: 6 }}
                              accessibilityLabel="Edit palette"
                            >
                              <PaletteIcon size={15} color={resolvedCp.primary} />
                            </Pressable>
                            <Pressable
                              onPress={() => duplicateCustomPalette(cp.id)}
                              style={{ padding: 6 }}
                              accessibilityLabel="Duplicate palette"
                            >
                              <CopyIcon size={15} color={resolvedCp.textSecondary} />
                            </Pressable>
                            <Pressable
                              onPress={() => deleteCustomPalette(cp.id)}
                              style={{ padding: 6 }}
                              accessibilityLabel="Delete palette"
                            >
                              <TrashIcon size={15} color={palette.danger} />
                            </Pressable>
                          </View>
                        );
                      })}
                    </View>
                  )}
                </View>
              )}

              {/* LAYER 3: MODE, EFFECTS & TYPOGRAPHY CONTROLS */}
              {studioTab === 'effects' && (
                <View style={{ gap: 12 }}>
                  <Text style={[styles.subHeading, { color: palette.text }]}>
                    Appearance Mode
                  </Text>
                  <View style={styles.wrapRow}>
                    {(['dark', 'light', 'system'] as AppearanceMode[]).map((m) => (
                      <SonixPill
                        key={m}
                        label={m === 'dark' ? 'Dark Mode' : m === 'light' ? 'Light Mode' : 'System Auto'}
                        active={effects.appearanceMode === m}
                        onPress={() => updateSettings({ themeEffects: { ...effects, appearanceMode: m } })}
                      />
                    ))}
                  </View>

                  <SonixSlider
                    label="Blur Intensity (Glass / Liquid / Dreamy)"
                    valueLabel={`${effects.blurIntensity}%`}
                    min={0}
                    max={100}
                    step={5}
                    value={effects.blurIntensity}
                    onChange={(v) => updateSettings({ themeEffects: { ...effects, blurIntensity: v } })}
                  />
                  <SonixSlider
                    label="Shadow & Glow Intensity"
                    valueLabel={`${effects.shadowIntensity}%`}
                    min={0}
                    max={100}
                    step={5}
                    value={effects.shadowIntensity}
                    onChange={(v) => updateSettings({ themeEffects: { ...effects, shadowIntensity: v } })}
                  />
                  <SonixSlider
                    label="Corner Radius Scale"
                    valueLabel={`${effects.cornerRadiusScale.toFixed(2)}x`}
                    min={0.5}
                    max={1.5}
                    step={0.05}
                    value={effects.cornerRadiusScale}
                    onChange={(v) =>
                      updateSettings({
                        themeEffects: { ...effects, cornerRadiusScale: Number(v.toFixed(2)) },
                      })
                    }
                  />
                  <SonixSlider
                    label="Surface Transparency Level"
                    valueLabel={`${effects.transparencyLevel}%`}
                    min={0}
                    max={100}
                    step={5}
                    value={effects.transparencyLevel}
                    onChange={(v) => updateSettings({ themeEffects: { ...effects, transparencyLevel: v } })}
                  />

                  <Text style={[styles.label, { color: palette.text }]}>Animation Intensity</Text>
                  <View style={styles.wrapRow}>
                    {(['off', 'subtle', 'rich'] as const).map((lvl) => (
                      <SonixPill
                        key={lvl}
                        label={lvl.toUpperCase()}
                        active={effects.animationIntensity === lvl}
                        onPress={() => updateSettings({ themeEffects: { ...effects, animationIntensity: lvl } })}
                      />
                    ))}
                  </View>

                  <Text style={[styles.subHeading, { color: palette.text, marginTop: 4 }]}>
                    Typography Customization
                  </Text>
                  <View style={styles.wrapRow}>
                    {(['System', 'Serif', 'Monospace'] as const).map((fam) => (
                      <SonixPill
                        key={fam}
                        label={fam}
                        active={typography.fontFamily === fam}
                        onPress={() => updateSettings({ typography: { ...typography, fontFamily: fam } })}
                      />
                    ))}
                  </View>
                  <SonixSlider
                    label="Global Font Scale"
                    valueLabel={`${Math.round(typography.fontScale * 100)}%`}
                    min={0.9}
                    max={1.15}
                    step={0.05}
                    value={typography.fontScale}
                    onChange={(v) =>
                      updateSettings({
                        typography: { ...typography, fontScale: Number(v.toFixed(2)) },
                      })
                    }
                  />
                  <View style={styles.wrapRow}>
                    {(['compact', 'comfortable', 'spacious'] as const).map((den) => (
                      <SonixPill
                        key={den}
                        label={`Density: ${den}`}
                        active={typography.textDensity === den}
                        onPress={() => updateSettings({ typography: { ...typography, textDensity: den } })}
                      />
                    ))}
                  </View>

                  <ToggleRow
                    label="Dynamic Accent Effects"
                    value={effects.dynamicAccentEffects}
                    onChange={(v) => updateSettings({ themeEffects: { ...effects, dynamicAccentEffects: v } })}
                    textColor={palette.text}
                    isRTL={isRTL}
                  />
                  <ToggleRow
                    label="Background Animations"
                    value={effects.backgroundAnimations}
                    onChange={(v) => updateSettings({ themeEffects: { ...effects, backgroundAnimations: v } })}
                    textColor={palette.text}
                    isRTL={isRTL}
                  />
                  <ToggleRow
                    label="Auto Theme Schedule (Daylight / Midnight OLED)"
                    value={settings.autoThemeSchedule}
                    onChange={(v) => updateSettings({ autoThemeSchedule: v })}
                    textColor={palette.text}
                    isRTL={isRTL}
                  />
                  <ToggleRow
                    label="High-Contrast Mode (WCAG AAA)"
                    value={settings.highContrastMode}
                    onChange={(v) => updateSettings({ highContrastMode: v })}
                    textColor={palette.text}
                    isRTL={isRTL}
                  />
                  <ToggleRow
                    label="Battery Saver (<20% — Pauses Heavy Blur/Shaders)"
                    value={settings.batterySaverMode}
                    onChange={(v) => updateSettings({ batterySaverMode: v })}
                    textColor={palette.text}
                    isRTL={isRTL}
                  />
                  <ToggleRow
                    label="One-Hand Mode (Android Compact Ergonomics)"
                    value={settings.oneHandMode}
                    onChange={(v) => updateSettings({ oneHandMode: v })}
                    textColor={palette.text}
                    isRTL={isRTL}
                  />
                  <ToggleRow
                    label="Android Material You / Monet Sync"
                    value={settings.materialYouSync}
                    onChange={(v) => updateSettings({ materialYouSync: v })}
                    textColor={palette.text}
                    isRTL={isRTL}
                  />

                  <Text style={[styles.label, { color: palette.text, marginTop: 4 }]}>
                    Custom App Icon (Android 13+ Monochrome Ready)
                  </Text>
                  <View style={styles.wrapRow}>
                    {(['crystal-3d', 'monochrome', 'obsidian-gold', 'cyber-neon'] as const).map((iconVar) => (
                      <SonixPill
                        key={iconVar}
                        label={iconVar}
                        active={settings.appIconVariant === iconVar}
                        onPress={() => updateSettings({ appIconVariant: iconVar })}
                      />
                    ))}
                  </View>
                </View>
              )}
            </View>
          )}
        </SonixCard>

        {/* C. Accounts, Live Platform Bridges & Artist Monetization */}
        <SonixCard>
          <AnimatedPressable onPress={() => toggleSec('C')} style={styles.secHeader}>
            <Text style={[styles.secTitle, { color: palette.primary }]}>
              {t.settings.secAccounts}
            </Text>
            <ChevronIcon size={16} color={palette.textMuted} open={openSections.C} />
          </AnimatedPressable>
          {openSections.C && (
            <View style={styles.secBody}>
              <ToggleRow
                label="Zero-Login Open Streaming Mode"
                value={settings.zeroLoginMode}
                onChange={(v) => updateSettings({ zeroLoginMode: v })}
                textColor={palette.text}
                isRTL={isRTL}
              />
              <SonixButton
                label={settings.googleConnected ? 'Connected with Google' : 'Continue with Google (Optional)'}
                active={settings.googleConnected}
                icon={settings.googleConnected ? <CheckIcon size={15} color={palette.textOnPrimary} /> : undefined}
                onPress={() =>
                  updateSettings({
                    googleConnected: !settings.googleConnected,
                    zeroLoginMode: settings.googleConnected,
                  })
                }
              />

              <Text style={[styles.label, { color: palette.text, marginTop: 6 }]}>
                Active 4-Platform Bridges (Spotify, YouTube Music, SoundCloud, Castbox)
              </Text>
              <View style={styles.wrapRow}>
                {(['spotify', 'youtube', 'soundcloud', 'castbox'] as const).map((plat) => (
                  <SonixPill
                    key={plat}
                    label={plat.toUpperCase()}
                    active={settings.oauthConnections[plat]}
                    icon={
                      <PlatformIcon
                        platform={plat}
                        size={14}
                        color={settings.oauthConnections[plat] ? palette.textOnPrimary : undefined}
                      />
                    }
                    onPress={() => {
                      updateSettings({
                        oauthConnections: {
                          ...settings.oauthConnections,
                          [plat]: !settings.oauthConnections[plat],
                        },
                      });
                    }}
                  />
                ))}
              </View>

              {/* Zero-Server Official Spotify OAuth 2.0 PKCE Setup */}
              <Text style={[styles.label, { color: palette.text, marginTop: 6 }]}>
                Spotify OAuth 2.0 PKCE (Zero-Server — No Client Secret Needed)
              </Text>
              <Text style={{ color: palette.textMuted, fontSize: 11.5, lineHeight: 17 }}>
                1) Create a free app at developer.spotify.com/dashboard{'\n'}
                2) Add Redirect URI: {getSpotifyRedirectUri()} (or sonix://spotify-callback){'\n'}
                3) Paste Client ID below and tap Connect Spotify (PKCE).
              </Text>
              <TextInput
                value={settings.spotifyClientId}
                onChangeText={(txt) => updateSettings({ spotifyClientId: txt })}
                placeholder="Spotify Developer Client ID (32-char hex)"
                placeholderTextColor={palette.textMuted}
                autoCapitalize="none"
                style={[
                  styles.textInput,
                  {
                    color: palette.text,
                    borderColor: palette.border,
                    backgroundColor: palette.backgroundSecondary,
                  },
                ]}
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <SonixButton
                  label="Connect Spotify (PKCE)"
                  active
                  compact
                  onPress={async () => {
                    const res = await connectSpotifyPKCE(settings.spotifyClientId);
                    setSyncNotice(res.message);
                  }}
                  style={{ flex: 1 }}
                />
                <SonixButton
                  label="Sync Playlists & Likes"
                  compact
                  onPress={async () => {
                    const msg = await syncSpotifyAccount();
                    setSyncNotice(msg);
                  }}
                  style={{ flex: 1 }}
                />
              </View>

              <Text style={[styles.label, { color: palette.text, marginTop: 4 }]}>
                Or Paste Spotify Access Token Directly (Optional)
              </Text>
              <TextInput
                value={settings.spotifyAccessToken}
                onChangeText={(txt) => updateSettings({ spotifyAccessToken: txt })}
                placeholder="Bearer token (open catalog works without login)"
                placeholderTextColor={palette.textMuted}
                secureTextEntry
                style={[
                  styles.textInput,
                  {
                    color: palette.text,
                    borderColor: palette.border,
                    backgroundColor: palette.backgroundSecondary,
                  },
                ]}
              />

              {/* Real Castbox / Podcast RSS Feed URL */}
              <Text style={[styles.label, { color: palette.text }]}>
                Custom Castbox / Podcast RSS Feed URL
              </Text>
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <TextInput
                  value={settings.customPodcastRssUrl}
                  onChangeText={(txt) => updateSettings({ customPodcastRssUrl: txt })}
                  placeholder="https://feeds.megaphone.fm/..."
                  placeholderTextColor={palette.textMuted}
                  style={[
                    styles.textInput,
                    {
                      flex: 1,
                      color: palette.text,
                      borderColor: palette.border,
                      backgroundColor: palette.backgroundSecondary,
                    },
                  ]}
                />
                <SonixButton
                  label="Sync"
                  active
                  compact
                  onPress={async () => {
                    await refreshLiveCatalog();
                    setSyncNotice('Live 4-platform streams synced.');
                    setTimeout(() => setSyncNotice(null), 2600);
                  }}
                />
              </View>
              {syncNotice && (
                <Text style={{ color: palette.success, fontSize: 12, fontWeight: '700' }}>
                  {syncNotice}
                </Text>
              )}

              <Text style={[styles.label, { color: palette.text, marginTop: 6 }]}>
                Artist Revenue-Priority Mode
              </Text>
              <View style={styles.wrapRow}>
                {(['artist-first', 'balanced', 'direct-tip'] as const).map((mode) => (
                  <SonixPill
                    key={mode}
                    label={mode}
                    active={settings.revenuePriorityMode === mode}
                    onPress={() => updateSettings({ revenuePriorityMode: mode })}
                  />
                ))}
              </View>
              <ToggleRow
                label="Active Artist Support Indicator Badge"
                value={settings.activeSupportIndicator}
                onChange={(v) => updateSettings({ activeSupportIndicator: v })}
                textColor={palette.text}
                isRTL={isRTL}
              />
            </View>
          )}
        </SonixCard>

        {/* D. Player, Video PiP & Subtitles */}
        <SonixCard>
          <AnimatedPressable onPress={() => toggleSec('D')} style={styles.secHeader}>
            <Text style={[styles.secTitle, { color: palette.primary }]}>
              {t.settings.secPlayerPip}
            </Text>
            <ChevronIcon size={16} color={palette.textMuted} open={openSections.D} />
          </AnimatedPressable>
          {openSections.D && (
            <View style={styles.secBody}>
              <Text style={[styles.label, { color: palette.text }]}>Video Background Mode</Text>
              <View style={styles.wrapRow}>
                <SonixPill
                  label="Resizable Translucent PiP"
                  active={settings.videoPlaybackMode === 'resizable-pip'}
                  onPress={() => updateSettings({ videoPlaybackMode: 'resizable-pip' })}
                />
                <SonixPill
                  label="Background / Lock-Screen Video"
                  active={settings.videoPlaybackMode === 'background-lockscreen'}
                  onPress={() => updateSettings({ videoPlaybackMode: 'background-lockscreen' })}
                />
              </View>

              <Text style={[styles.label, { color: palette.text, marginTop: 4 }]}>PiP Data Saver Quality</Text>
              <View style={styles.wrapRow}>
                {(['360p', '480p', '1080p'] as const).map((q) => (
                  <SonixPill
                    key={q}
                    label={q}
                    active={settings.pipDataSaverQuality === q}
                    onPress={() => updateSettings({ pipDataSaverQuality: q })}
                  />
                ))}
              </View>

              <SonixSlider
                label="Subtitle Font Size"
                value={settings.subtitle.fontSize}
                min={12}
                max={26}
                valueLabel={`${Math.round(settings.subtitle.fontSize)}px`}
                onChange={(val) =>
                  updateSettings({ subtitle: { ...settings.subtitle, fontSize: Math.round(val) } })
                }
              />

              <View style={styles.rowBetween}>
                <Text style={{ color: palette.text, fontWeight: '700', fontSize: 12.5 }}>
                  Subtitle Sync Offset ({settings.subtitle.syncOffsetSec >= 0 ? '+' : ''}
                  {settings.subtitle.syncOffsetSec.toFixed(1)}s)
                </Text>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <SonixButton
                    label="-0.5s"
                    compact
                    onPress={() =>
                      updateSettings({
                        subtitle: {
                          ...settings.subtitle,
                          syncOffsetSec: +(settings.subtitle.syncOffsetSec - 0.5).toFixed(1),
                        },
                      })
                    }
                  />
                  <SonixButton
                    label="+0.5s"
                    compact
                    onPress={() =>
                      updateSettings({
                        subtitle: {
                          ...settings.subtitle,
                          syncOffsetSec: +(settings.subtitle.syncOffsetSec + 0.5).toFixed(1),
                        },
                      })
                    }
                  />
                </View>
              </View>

              <ToggleRow
                label="Air Gestures (Wave to Skip / Pause)"
                value={settings.airGestures}
                onChange={(v) => updateSettings({ airGestures: v })}
                textColor={palette.text}
                isRTL={isRTL}
              />
              <ToggleRow
                label="Volume-Key Long-Press Track Skip"
                value={settings.volumeKeyTrackSkip}
                onChange={(v) => updateSettings({ volumeKeyTrackSkip: v })}
                textColor={palette.text}
                isRTL={isRTL}
              />
            </View>
          )}
        </SonixCard>

        {/* E. Storage, Downloads, Privacy & Health */}
        <SonixCard>
          <AnimatedPressable onPress={() => toggleSec('E')} style={styles.secHeader}>
            <Text style={[styles.secTitle, { color: palette.primary }]}>
              {t.settings.secStoragePrivacy}
            </Text>
            <ChevronIcon size={16} color={palette.textMuted} open={openSections.E} />
          </AnimatedPressable>
          {openSections.E && (
            <View style={styles.secBody}>
              <ToggleRow
                label="Permanent Offline Storage Default"
                value={settings.permanentStorageDefault}
                onChange={(v) => updateSettings({ permanentStorageDefault: v })}
                textColor={palette.text}
                isRTL={isRTL}
              />
              <Text style={[styles.label, { color: palette.text }]}>Storage Location</Text>
              <View style={styles.wrapRow}>
                {(['internal', 'sd-card', 'custom-folder'] as const).map((loc) => (
                  <SonixPill
                    key={loc}
                    label={loc}
                    active={settings.storageLocation === loc}
                    onPress={() => updateSettings({ storageLocation: loc })}
                  />
                ))}
              </View>
              <Text style={[styles.label, { color: palette.text }]}>Codec Optimizer</Text>
              <View style={styles.wrapRow}>
                {(['opus-160', 'aac-256', 'flac-lossless'] as const).map((codec) => (
                  <SonixPill
                    key={codec}
                    label={codec.toUpperCase()}
                    active={settings.audioCodecOptimizer === codec}
                    onPress={() => updateSettings({ audioCodecOptimizer: codec })}
                  />
                ))}
              </View>
              <ToggleRow
                label="Data Saver Mode"
                value={settings.dataSaver}
                onChange={(v) => updateSettings({ dataSaver: v })}
                textColor={palette.text}
                isRTL={isRTL}
              />
              <ToggleRow
                label="Weekly Encrypted Auto-Backup"
                value={settings.weeklyAutoBackup}
                onChange={(v) => updateSettings({ weeklyAutoBackup: v })}
                textColor={palette.text}
                isRTL={isRTL}
              />
              <ToggleRow
                label="Zero-Tracker Privacy Shield"
                value={settings.zeroTrackerShield}
                onChange={(v) => updateSettings({ zeroTrackerShield: v })}
                textColor={palette.text}
                isRTL={isRTL}
              />
              <ToggleRow
                label="Zero-Bloat Engine (Lean Native Runtime)"
                value={settings.zeroBloatEngine}
                onChange={(v) => updateSettings({ zeroBloatEngine: v })}
                textColor={palette.text}
                isRTL={isRTL}
              />
              <ToggleRow
                label={`Hearing Health Guard (Max ${settings.hearingMaxDb} dB)`}
                value={settings.hearingHealthGuard}
                onChange={(v) => updateSettings({ hearingHealthGuard: v })}
                textColor={palette.text}
                isRTL={isRTL}
              />

              {/* One-Tap Portable .sonixbackup File Export & Restore */}
              <View style={{ height: 1, backgroundColor: palette.border, marginVertical: 4 }} />
              <Text style={[styles.label, { color: palette.primary }]}>
                Portable Backup (.sonixbackup) — Playlists, Artists & Favorites
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <SonixButton
                  label="Export .sonixbackup"
                  active
                  compact
                  onPress={async () => {
                    const msg = await exportFullSonixBackup();
                    setBackupNotice(msg);
                  }}
                  style={{ flex: 1 }}
                />
                <SonixButton
                  label={restoreBoxOpen ? 'Close Restore' : 'Restore Backup'}
                  compact
                  onPress={() => setRestoreBoxOpen((v) => !v)}
                  style={{ flex: 1 }}
                />
              </View>
              {restoreBoxOpen && (
                <View style={{ gap: 6 }}>
                  <TextInput
                    value={restoreJsonInput}
                    onChangeText={setRestoreJsonInput}
                    multiline
                    placeholder="Paste .sonixbackup JSON content here..."
                    placeholderTextColor={palette.textMuted}
                    style={[
                      styles.textInput,
                      {
                        color: palette.text,
                        borderColor: palette.border,
                        backgroundColor: palette.backgroundSecondary,
                        minHeight: 72,
                      },
                    ]}
                  />
                  <SonixButton
                    label="Apply Restore to SQLite"
                    active
                    compact
                    onPress={async () => {
                      const msg = await restoreFullSonixBackup(restoreJsonInput);
                      setBackupNotice(msg);
                      setRestoreJsonInput('');
                      setRestoreBoxOpen(false);
                    }}
                  />
                </View>
              )}
              {backupNotice ? (
                <Text style={{ color: palette.success, fontSize: 11.5, fontWeight: '700' }}>
                  {backupNotice}
                </Text>
              ) : null}
            </View>
          )}
        </SonixCard>

        {/* Live Network & Stream Health Diagnostic Badge */}
        <NetworkHealthCard />

        {/* F. Quick Access to Dedicated Studios */}
        <SonixCard>
          <AnimatedPressable onPress={() => toggleSec('F')} style={styles.secHeader}>
            <Text style={[styles.secTitle, { color: palette.primary }]}>
              {t.settings.secQuickStudios}
            </Text>
            <ChevronIcon size={16} color={palette.textMuted} open={openSections.F} />
          </AnimatedPressable>
          {openSections.F && (
            <View style={[styles.wrapRow, { marginTop: 10 }]}>
              {studios.map((s) => (
                <SonixButton
                  key={s.route}
                  label={s.label}
                  icon={s.icon}
                  compact
                  onPress={() => router.push(s.route)}
                />
              ))}
            </View>
          )}
        </SonixCard>

        {/* G. About & In-App GitHub Auto-Updater (Zero Uninstall / Zero Data Loss) */}
        <SonixCard style={{ borderColor: updateInfo?.hasUpdate ? palette.primary : palette.border }}>
          <AnimatedPressable onPress={() => toggleSec('G')} style={styles.secHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1 }}>
              <UpdateCloudIcon size={17} color={palette.primary} />
              <Text style={[styles.secTitle, { color: palette.primary }]}>
                G. About & App Updates (GitHub)
              </Text>
            </View>
            <ChevronIcon size={16} color={palette.textMuted} open={openSections.G} />
          </AnimatedPressable>
          {openSections.G && (
            <View style={styles.secBody}>
              <View style={styles.rowBetween}>
                <Text style={{ color: palette.textMuted, fontSize: 12.5, fontWeight: '700' }}>
                  Installed Version
                </Text>
                <Text style={{ color: palette.text, fontSize: 13, fontWeight: '900' }}>
                  v{installedVersion} (Persistent Release Key)
                </Text>
              </View>

              <View style={styles.rowBetween}>
                <Text style={{ color: palette.textMuted, fontSize: 12.5, fontWeight: '700' }}>
                  Latest on GitHub (ghelicha8/sonix)
                </Text>
                <Text
                  style={{
                    color: updateInfo?.hasUpdate ? palette.success : palette.primary,
                    fontSize: 13,
                    fontWeight: '900',
                  }}
                >
                  {updateInfo ? `${updateInfo.tagName} (${formatBytesMb(updateInfo.apkSizeBytes)})` : 'Not checked yet'}
                </Text>
              </View>

              <ToggleRow
                label="Auto-Check on App Launch"
                value={settings.autoCheckUpdates}
                onChange={(v) => updateSettings({ autoCheckUpdates: v })}
                textColor={palette.text}
                isRTL={isRTL}
              />

              {updateStatusMsg && (
                <Text style={{ color: palette.primary, fontSize: 12, fontWeight: '700', lineHeight: 17 }}>
                  {updateStatusMsg}
                </Text>
              )}

              {updateInfo?.changelog ? (
                <View
                  style={{
                    padding: 10,
                    borderRadius: 11,
                    borderWidth: 1,
                    borderColor: palette.border,
                    backgroundColor: palette.backgroundSecondary,
                    gap: 4,
                  }}
                >
                  <Text style={{ color: palette.text, fontWeight: '900', fontSize: 12 }}>
                    {updateInfo.releaseTitle} ({updateInfo.publishedAt})
                  </Text>
                  <Text style={{ color: palette.textMuted, fontSize: 11.5, lineHeight: 17 }} numberOfLines={6}>
                    {updateInfo.changelog}
                  </Text>
                </View>
              ) : null}

              {updateDownloading && updateProgress && (
                <View style={{ gap: 6 }}>
                  <View style={styles.rowBetween}>
                    <Text style={{ color: palette.primary, fontWeight: '800', fontSize: 12 }}>
                      Downloading APK... {updateProgress.percent}%
                    </Text>
                    <Text style={{ color: palette.textMuted, fontSize: 11.5, fontWeight: '700' }}>
                      {formatBytesMb(updateProgress.downloadedBytes)} /{' '}
                      {formatBytesMb(updateProgress.totalBytes || updateInfo?.apkSizeBytes || 0)}
                    </Text>
                  </View>
                  <View
                    style={{
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: 'rgba(148,163,184,0.22)',
                      overflow: 'hidden',
                    }}
                  >
                    <View
                      style={{
                        height: 8,
                        borderRadius: 4,
                        width: `${Math.max(3, updateProgress.percent)}%` as unknown as number,
                        backgroundColor: palette.primary,
                      }}
                    />
                  </View>
                </View>
              )}

              <View style={{ flexDirection: 'row', gap: 8 }}>
                <SonixButton
                  label={checkingUpdate ? 'Checking...' : 'Check for Updates'}
                  active={!updateInfo?.hasUpdate}
                  compact
                  icon={<UpdateCloudIcon size={14} color={!updateInfo?.hasUpdate ? palette.textOnPrimary : palette.primary} />}
                  onPress={() => void checkAppUpdate(false)}
                  style={{ flex: 1 }}
                />
                {updateDownloading ? (
                  <SonixButton
                    label="Cancel"
                    compact
                    icon={<CloseIcon size={14} color={palette.danger} />}
                    onPress={cancelAppUpdateDownload}
                    style={{ flex: 1 }}
                  />
                ) : updateInfo?.apkDownloadUrl ? (
                  <SonixButton
                    label={updateInfo.hasUpdate ? 'Download & Install' : 'Reinstall Latest'}
                    active={updateInfo.hasUpdate}
                    compact
                    icon={
                      <DownloadIcon
                        size={14}
                        color={updateInfo.hasUpdate ? palette.textOnPrimary : palette.primary}
                      />
                    }
                    onPress={() => void installAppUpdate()}
                    style={{ flex: 1 }}
                  />
                ) : null}
              </View>

              <Text style={{ color: palette.textMuted, fontSize: 11, lineHeight: 16 }}>
                In-place updates use a persistent Sonix release signing key (FileProvider + Android Package Installer) so SQLite playlists, followed artists, downloads, and settings stay 100% intact.
              </Text>
            </View>
          )}
        </SonixCard>
      </ScrollView>
    </ModalShell>
  );
}

function ToggleRow({
  label,
  value,
  onChange,
  textColor,
  isRTL,
}: {
  label: string;
  value: boolean;
  onChange: (val: boolean) => void;
  textColor: string;
  isRTL: boolean;
}) {
  return (
    <View style={[styles.toggleRow, isRTL && { flexDirection: 'row-reverse' }]}>
      <Text style={{ color: textColor, fontWeight: '700', fontSize: 13, flex: 1 }}>{label}</Text>
      <SonixToggle value={value} onValueChange={onChange} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 14,
    gap: 14,
    paddingBottom: 46,
  },
  secHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  secTitle: {
    fontSize: 14.5,
    fontWeight: '900',
    flex: 1,
  },
  secBody: {
    marginTop: 12,
    gap: 12,
  },
  subHeading: {
    fontSize: 13.5,
    fontWeight: '900',
  },
  label: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  textInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12.5,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  styleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  styleCard: {
    width: '48.5%' as unknown as number,
    padding: 12,
  },
  styleCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  coverThemeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  swatchGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 8,
  },
  swatchCard: {
    width: '31.8%' as unknown as number,
    padding: 10,
    borderRadius: 14,
  },
  swatchDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  customPaletteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
});
