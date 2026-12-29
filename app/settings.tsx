import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ModalShell } from '../src/components/layout/ModalShell';
import { AnimatedPressable } from '../src/components/ui/AnimatedPressable';
import {
  SonixButton,
  SonixCard,
  SonixPill,
  SonixSlider,
  SonixToggle,
} from '../src/components/ui/SonixPrimitives';
import { buildPlatformOAuthUrl } from '../src/services/platformAdapters';
import { useSonixStore } from '../src/state/SonixStore';
import { COLOR_THEME_LIST } from '../src/theme/palettes';
import { useSonixTheme } from '../src/theme/ThemeContext';
import { applyWebStyle, getSurfaceTokens, UI_STYLE_LIST } from '../src/theme/uiStyles';
import { ContentLanguage, UILanguage } from '../src/types';

type SectionKey = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

/**
 * SETTINGS SCREEN — THE SINGLE AUTHORITATIVE HOME FOR ALL SETTINGS (Pillar 1 & 2):
 * Clean styled accordion/section cards A–F including:
 * - Layer 1: 8 Full Structural UI Design Systems (live visual preview cards)
 * - Layer 2: 9 Artistic Color Themes + Dedicated Full-App Dynamic Cover Theme Toggle
 * - Independent App UI Language (RTL/LTR) & Content/Lyrics Language
 */
export default function SettingsScreen() {
  const router = useRouter();
  const { settings, updateSettings, currentTrack } = useSonixStore();
  const { palette, uiStyle, t, isRTL, formFactor } = useSonixTheme();
  const [openSections, setOpenSections] = useState<Record<SectionKey, boolean>>({
    A: true,
    B: true,
    C: false,
    D: false,
    E: false,
    F: true,
  });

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
    { label: '🛡 Note Shield', route: '/note-shield' as const },
    { label: '🎚 Audio Lab DSP', route: '/audio-lab' as const },
    { label: '🎛 Sonix DJ Studio', route: '/dj-studio' as const },
    { label: '🎬 Story / Reel Studio', route: '/story-maker' as const },
    { label: '✨ AR Visualizer', route: '/ar-visualizer' as const },
    { label: '🤝 AI & Social Hub', route: '/ai-social' as const },
    { label: '🧰 Power Utilities', route: '/utilities' as const },
  ];

  return (
    <ModalShell
      title={t.settings.title}
      subtitle={`${uiStyle} • ${settings.dynamicCoverTheme ? 'Dynamic Cover ON' : palette.name}`}
      showSettingsButton={false}
    >
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {/* SECTION B FIRST OR IN ORDER A -> F: Keep exact alphabetical order A -> F with B open by default */}
        {/* A. Languages & Offline Auto-Translation */}
        <SonixCard>
          <AnimatedPressable onPress={() => toggleSec('A')} style={styles.secHeader}>
            <Text style={[styles.secTitle, { color: palette.primary }]}>
              {t.settings.secLanguages}
            </Text>
            <Text style={{ color: palette.textMuted, fontWeight: '900' }}>
              {openSections.A ? '▾' : '▸'}
            </Text>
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

        {/* B. UI Design Style & Artistic Theme Studio (Dual-Layer Engine) */}
        <SonixCard elevated>
          <AnimatedPressable onPress={() => toggleSec('B')} style={styles.secHeader}>
            <Text style={[styles.secTitle, { color: palette.primary }]}>
              {t.settings.secDesignStudio}
            </Text>
            <Text style={{ color: palette.textMuted, fontWeight: '900' }}>
              {openSections.B ? '▾' : '▸'}
            </Text>
          </AnimatedPressable>

          {openSections.B && (
            <View style={styles.secBody}>
              {/* Layer 1: 8 Full Structural UI Design Systems */}
              <Text style={[styles.subHeading, { color: palette.text }]}>
                {t.settings.uiStyleTitle}
              </Text>
              <View style={styles.styleGrid}>
                {UI_STYLE_LIST.map((desc) => {
                  const selected = settings.uiStyle === desc.id;
                  const previewTokens = getSurfaceTokens(desc.id, palette, {
                    variant: selected ? 'active' : 'card',
                    allowHeavyBlur: formFactor.allowRealtimeBlur,
                  });
                  return (
                    <AnimatedPressable
                      key={desc.id}
                      haptic
                      onPress={() => updateSettings({ uiStyle: desc.id })}
                      pressedWebExtra={previewTokens.pressedWebExtra}
                      style={[
                        styles.styleCard,
                        applyWebStyle(previewTokens.container, previewTokens.webExtra),
                      ]}
                    >
                      <View style={styles.styleCardTop}>
                        <Text
                          style={{
                            color: selected ? palette.textOnPrimary : palette.primary,
                            fontSize: 10,
                            fontWeight: '900',
                            textTransform: 'uppercase',
                          }}
                        >
                          {desc.badge}
                        </Text>
                        {selected && (
                          <Text style={{ color: palette.textOnPrimary, fontSize: 11, fontWeight: '900' }}>
                            ✓ ACTIVE
                          </Text>
                        )}
                      </View>
                      <Text
                        style={{
                          color: selected ? palette.textOnPrimary : palette.text,
                          fontSize: 13.5,
                          fontWeight: '900',
                          marginTop: 4,
                        }}
                      >
                        {desc.name}
                      </Text>
                      <Text
                        style={{
                          color: selected ? palette.textOnPrimary : palette.textMuted,
                          fontSize: 10.5,
                          marginTop: 3,
                          opacity: selected ? 0.9 : 0.85,
                        }}
                        numberOfLines={2}
                      >
                        {desc.tagline}
                      </Text>
                    </AnimatedPressable>
                  );
                })}
              </View>

              {/* Dedicated Full-App Dynamic Cover Theme Toggle */}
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
                  <Text style={{ color: palette.text, fontWeight: '900', fontSize: 14 }}>
                    🎨 {t.settings.dynamicCoverToggle}
                  </Text>
                  <Text style={{ color: palette.textMuted, fontSize: 11.5, marginTop: 2 }}>
                    {t.settings.dynamicCoverDesc}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 6, marginTop: 6, alignItems: 'center' }}>
                    {currentTrack.coverColors.map((col, idx) => (
                      <View
                        key={idx}
                        style={{
                          width: 14,
                          height: 14,
                          borderRadius: 7,
                          backgroundColor: col,
                          borderWidth: 1,
                          borderColor: '#FFF',
                        }}
                      />
                    ))}
                    <Text style={{ color: palette.primary, fontSize: 11, fontWeight: '800' }}>
                      Active: {currentTrack.title}
                    </Text>
                  </View>
                </View>
                <SonixToggle
                  value={settings.dynamicCoverTheme}
                  onValueChange={(v) => updateSettings({ dynamicCoverTheme: v })}
                />
              </View>

              {/* Layer 2: 9 Artistic Color Themes */}
              <Text style={[styles.subHeading, { color: palette.text, marginTop: 6 }]}>
                {t.settings.colorThemesTitle}
              </Text>
              <View style={styles.swatchGrid}>
                {COLOR_THEME_LIST.map((theme) => {
                  const active = !settings.dynamicCoverTheme && settings.colorTheme === theme.id;
                  return (
                    <AnimatedPressable
                      key={theme.id}
                      haptic
                      onPress={() =>
                        updateSettings({
                          colorTheme: theme.id as typeof settings.colorTheme,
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

              {/* Extra Theme Studio Controls */}
              <Text style={[styles.label, { color: palette.text, marginTop: 8 }]}>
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

              <ToggleRow
                label="Auto Theme Schedule (Daylight / AMOLED Night)"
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
            </View>
          )}
        </SonixCard>

        {/* C. Accounts & Artist Monetization */}
        <SonixCard>
          <AnimatedPressable onPress={() => toggleSec('C')} style={styles.secHeader}>
            <Text style={[styles.secTitle, { color: palette.primary }]}>
              {t.settings.secAccounts}
            </Text>
            <Text style={{ color: palette.textMuted, fontWeight: '900' }}>
              {openSections.C ? '▾' : '▸'}
            </Text>
          </AnimatedPressable>
          {openSections.C && (
            <View style={styles.secBody}>
              <ToggleRow
                label="Zero-Login Anonymous Mode (No Forced Account)"
                value={settings.zeroLoginMode}
                onChange={(v) => updateSettings({ zeroLoginMode: v })}
                textColor={palette.text}
                isRTL={isRTL}
              />
              <SonixButton
                label={settings.googleConnected ? '✓ Connected with Google' : 'Continue with Google (Optional)'}
                active={settings.googleConnected}
                onPress={() =>
                  updateSettings({
                    googleConnected: !settings.googleConnected,
                    zeroLoginMode: settings.googleConnected,
                  })
                }
              />
              <Text style={[styles.label, { color: palette.text, marginTop: 6 }]}>
                Per-Platform OAuth Bridges
              </Text>
              <View style={styles.wrapRow}>
                {(['spotify', 'youtube', 'soundcloud', 'castbox'] as const).map((plat) => (
                  <SonixPill
                    key={plat}
                    label={`${settings.oauthConnections[plat] ? '✓ ' : '+ '}${plat.toUpperCase()}`}
                    active={settings.oauthConnections[plat]}
                    onPress={() => {
                      const next = !settings.oauthConnections[plat];
                      updateSettings({
                        oauthConnections: { ...settings.oauthConnections, [plat]: next },
                      });
                      if (next) {
                        void Linking.canOpenURL(buildPlatformOAuthUrl(plat)).catch(() => {});
                      }
                    }}
                  />
                ))}
              </View>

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
            <Text style={{ color: palette.textMuted, fontWeight: '900' }}>
              {openSections.D ? '▾' : '▸'}
            </Text>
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
                  label="Background / Lock-Screen Audio-Video"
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
            <Text style={{ color: palette.textMuted, fontWeight: '900' }}>
              {openSections.E ? '▾' : '▸'}
            </Text>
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
            </View>
          )}
        </SonixCard>

        {/* F. Quick Access to Dedicated Studios */}
        <SonixCard>
          <AnimatedPressable onPress={() => toggleSec('F')} style={styles.secHeader}>
            <Text style={[styles.secTitle, { color: palette.primary }]}>
              {t.settings.secQuickStudios}
            </Text>
            <Text style={{ color: palette.textMuted, fontWeight: '900' }}>
              {openSections.F ? '▾' : '▸'}
            </Text>
          </AnimatedPressable>
          {openSections.F && (
            <View style={[styles.wrapRow, { marginTop: 10 }]}>
              {studios.map((s) => (
                <SonixButton
                  key={s.route}
                  label={s.label}
                  compact
                  onPress={() => router.push(s.route)}
                />
              ))}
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
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  styleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  styleCard: {
    width: '48%' as unknown as number,
    minWidth: 152,
    flexGrow: 1,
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
    gap: 8,
  },
  swatchCard: {
    width: '31%' as unknown as number,
    minWidth: 104,
    flexGrow: 1,
    padding: 10,
    borderRadius: 14,
  },
  swatchDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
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
