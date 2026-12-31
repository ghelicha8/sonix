import { usePathname, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { audioEngine } from '../../services/audioEngine';
import { useSonixStore } from '../../state/SonixStore';
import { useSonixTheme } from '../../theme/ThemeContext';
import { applyWebStyle, getSurfaceTokens } from '../../theme/uiStyles';
import {
  BellIcon,
  BoltIcon,
  CloseIcon,
  MusicalNoteIcon,
  MusicalNoteShieldIcon,
  PlayPauseIcon,
  SettingsGearIcon,
  SkipIcon,
  SonixCrystalLogo,
  TabArtistsNoteIcon,
  TabHomeNoteIcon,
  TabLibraryNoteIcon,
  TabPodcastsNoteIcon,
  TabSearchNoteIcon,
} from '../icons/MusicalNoteIcons';
import { AddToPlaylistModal } from '../ui/AddToPlaylistModal';
import { AmbientBackground } from '../ui/AmbientBackground';
import { AnimatedPressable } from '../ui/AnimatedPressable';
import { HeartBeatButton, TrackCoverArt } from '../ui/SonixPrimitives';

export const SAFE_SCROLL_PADDING_BOTTOM = 196;

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { width: rawWidth } = useWindowDimensions();

  const {
    currentTrack,
    isPlaying,
    isBuffering,
    positionSec,
    togglePlayPause,
    nextTrack,
    favoriteIds,
    toggleFavorite,
    noteShieldConnected,
    activeNode,
    emergencySwitchNode,
    notifications,
    unreadNotificationCount,
    markAllNotificationsRead,
    settings,
    updateSettings,
    floatingLyricsOpen,
    setFloatingLyricsOpen,
  } = useSonixStore();

  const { palette, uiStyle, effects, t, isRTL, formFactor, morphTransitionCss } = useSonixTheme();
  const [notifOpen, setNotifOpen] = useState(false);
  const [shieldToast, setShieldToast] = useState<string | null>(null);
  const [eqBars, setEqBars] = useState<number[]>([0.4, 0.7, 0.5, 0.85, 0.35]);

  const haloAnim = useRef(new Animated.Value(0)).current;
  const phaseRef = useRef<number>(0);

  useEffect(() => {
    const interval = setInterval(() => {
      phaseRef.current += 1;
      setEqBars(audioEngine.getSpectrumBars(5, phaseRef.current));
    }, settings.batterySaverMode ? 450 : 120);
    return () => clearInterval(interval);
  }, [settings.batterySaverMode]);

  useEffect(() => {
    if (!isPlaying || settings.batterySaverMode) {
      haloAnim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(haloAnim, {
          toValue: 1,
          duration: 1100,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(haloAnim, {
          toValue: 0,
          duration: 1100,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isPlaying, settings.batterySaverMode, haloAnim]);

  const isWebWideScreen = Platform.OS === 'web' && rawWidth >= 900;
  const showMobileFrame = isWebWideScreen && settings.previewViewport === 'mobile';
  const showDesktopSidebar =
    (isWebWideScreen && settings.previewViewport === 'desktop') ||
    (Platform.OS !== 'web' && formFactor.useNavigationRail);

  const activeTabKey: 'home' | 'artists' | 'search' | 'podcasts' | 'library' =
    pathname.startsWith('/artists')
      ? 'artists'
      : pathname.startsWith('/search')
        ? 'search'
        : pathname.startsWith('/podcasts')
          ? 'podcasts'
          : pathname.startsWith('/library')
            ? 'library'
            : 'home';

  const currentTabTitle = t.tabs[activeTabKey];

  const handleNoteShieldOpen = () => {
    router.push('/note-shield');
  };

  const handleNoteShieldEmergencySwitch = () => {
    emergencySwitchNode();
    setShieldToast('Emergency Switch -> Next Healthy Relay');
    setTimeout(() => setShieldToast(null), 1800);
  };

  const navTokens = getSurfaceTokens(uiStyle, palette, {
    variant: 'nav',
    elevated: false,
    allowHeavyBlur: formFactor.allowRealtimeBlur,
    effects,
  });

  const activeLyricLine = (() => {
    if (!currentTrack) return '';
    const lines = currentTrack.lyrics;
    if (!lines.length) return currentTrack.title;
    let chosen = lines[0];
    for (const line of lines) {
      if (positionSec >= line.timeSec) chosen = line;
    }
    const lang = settings.contentLanguage;
    return lang === 'original' ? chosen.original : chosen[lang] || chosen.original;
  })();

  // New Strict 5-Tab Musical-Note Architecture: Home | Artists | Search | Podcasts | Library
  const navItems: Array<{
    key: 'home' | 'artists' | 'search' | 'podcasts' | 'library';
    label: string;
    href: '/' | '/artists' | '/search' | '/podcasts' | '/library';
    renderIcon: (active: boolean, color: string) => React.ReactNode;
    isCenter?: boolean;
  }> = [
    {
      key: 'home',
      label: t.tabs.home,
      href: '/',
      renderIcon: (active, color) => <TabHomeNoteIcon size={23} color={color} filled={active} />,
    },
    {
      key: 'artists',
      label: t.tabs.artists,
      href: '/artists',
      renderIcon: (active, color) => <TabArtistsNoteIcon size={23} color={color} filled={active} />,
    },
    {
      key: 'search',
      label: t.tabs.search,
      href: '/search',
      isCenter: true,
      renderIcon: (_active, color) => <TabSearchNoteIcon size={27} color={color} />,
    },
    {
      key: 'podcasts',
      label: t.tabs.podcasts,
      href: '/podcasts',
      renderIcon: (active, color) => <TabPodcastsNoteIcon size={23} color={color} filled={active} />,
    },
    {
      key: 'library',
      label: t.tabs.library,
      href: '/library',
      renderIcon: (active, color) => <TabLibraryNoteIcon size={23} color={color} filled={active} />,
    },
  ];

  const isLiked = currentTrack ? favoriteIds.includes(currentTrack.id) : false;
  const progressPct = currentTrack
    ? Math.min(100, (positionSec / Math.max(1, currentTrack.durationSec)) * 100)
    : 0;
  const shieldColor = noteShieldConnected ? palette.success : palette.danger;
  const pingLabel =
    noteShieldConnected && activeNode
      ? activeNode.verified && activeNode.pingMs > 0
        ? `${activeNode.pingMs}ms`
        : 'LIVE'
      : 'OFF';

  const obsidianSurface = palette.playerBackground;
  const headerSurface = palette.navigationBackground;

  const appViewportContent = (
    <View style={[styles.viewportRoot, { backgroundColor: palette.background }]}>
      <AmbientBackground />

      <View style={[styles.mainRow, isRTL && { flexDirection: 'row-reverse' }]}>
        {showDesktopSidebar && (
          <View
            style={[
              styles.sidebar,
              applyWebStyle(navTokens.container, {
                ...(navTokens.webExtra || {}),
                ...morphTransitionCss,
              }),
              { borderRadius: 0, borderTopWidth: 0, borderBottomWidth: 0 },
            ]}
          >
            <View style={[styles.sidebarBrand, isRTL && { flexDirection: 'row-reverse' }]}>
              <SonixCrystalLogo size={38} />
              <View>
                <Text style={[styles.brandName, { color: palette.text }]}>SONIX</Text>
                <Text style={{ fontSize: 10, fontWeight: '700', color: palette.primary }}>
                  REAL AUDIO • v2.3
                </Text>
              </View>
            </View>

            <View style={{ gap: 8, marginTop: 18, flex: 1 }}>
              {navItems.map((item) => {
                const active = activeTabKey === item.key;
                return (
                  <AnimatedPressable
                    key={item.key}
                    onPress={() => router.replace(item.href)}
                    style={[
                      styles.sidebarNavItem,
                      isRTL && { flexDirection: 'row-reverse' },
                      active && {
                        backgroundColor: palette.primary,
                        borderRadius: 14,
                      },
                    ]}
                  >
                    {item.renderIcon(active, active ? palette.textOnPrimary : palette.textMuted)}
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: active ? '800' : '600',
                        color: active ? palette.textOnPrimary : palette.text,
                      }}
                    >
                      {item.label}
                    </Text>
                  </AnimatedPressable>
                );
              })}

              <View style={{ height: 1, backgroundColor: palette.border, marginVertical: 10 }} />
              <AnimatedPressable
                onPress={() => router.push('/settings')}
                style={[
                  styles.sidebarNavItem,
                  isRTL && { flexDirection: 'row-reverse' },
                  {
                    backgroundColor: palette.surfaceElevated,
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: palette.primary,
                  },
                ]}
              >
                <SettingsGearIcon size={21} color={palette.primary} />
                <Text style={{ fontSize: 14, fontWeight: '800', color: palette.text }}>
                  {t.header.settings}
                </Text>
              </AnimatedPressable>

              <AnimatedPressable
                onPress={handleNoteShieldOpen}
                onLongPress={handleNoteShieldEmergencySwitch}
                style={[styles.sidebarNavItem, isRTL && { flexDirection: 'row-reverse' }]}
              >
                <MusicalNoteShieldIcon size={21} color={shieldColor} accent={palette.primary} />
                <Text style={{ fontSize: 13, fontWeight: '700', color: palette.textMuted }}>
                  {t.header.noteShield} ({pingLabel})
                </Text>
              </AnimatedPressable>
            </View>
          </View>
        )}

        <View style={{ flex: 1, position: 'relative' }}>
          {/* Clean Persistent Top Header Bar (No debug subtitle, full Safe-Area insets) */}
          <View
            style={[
              styles.topHeader,
              {
                paddingTop: Math.max(12, insets.top + 8),
                borderBottomColor: palette.border,
                backgroundColor: headerSurface,
              },
              Platform.OS === 'web'
                ? ({
                    backdropFilter: formFactor.allowRealtimeBlur ? 'blur(20px)' : 'none',
                    ...morphTransitionCss,
                  } as unknown as ViewStyle)
                : null,
              isRTL && { flexDirection: 'row-reverse' },
            ]}
          >
            <View style={[styles.headerStart, isRTL && { flexDirection: 'row-reverse' }]}>
              <SonixCrystalLogo size={32} />
              <Text style={[styles.headerTitle, { color: palette.text }]} numberOfLines={1}>
                {currentTabTitle}
              </Text>
            </View>

            <View style={[styles.headerActions, isRTL && { flexDirection: 'row-reverse' }]}>
              {isWebWideScreen && !showMobileFrame && (
                <View
                  style={[
                    styles.inlineViewportToggle,
                    {
                      backgroundColor: palette.surfaceElevated,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  <AnimatedPressable
                    onPress={() => updateSettings({ previewViewport: 'mobile' })}
                    style={[
                      styles.viewportToggleBtn,
                      settings.previewViewport === 'mobile' && { backgroundColor: palette.primary },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '800',
                        color: settings.previewViewport === 'mobile' ? palette.textOnPrimary : palette.text,
                      }}
                    >
                      {t.header.mobileView}
                    </Text>
                  </AnimatedPressable>
                  <AnimatedPressable
                    onPress={() => updateSettings({ previewViewport: 'desktop' })}
                    style={[
                      styles.viewportToggleBtn,
                      settings.previewViewport === 'desktop' && { backgroundColor: palette.primary },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '800',
                        color: settings.previewViewport === 'desktop' ? palette.textOnPrimary : palette.text,
                      }}
                    >
                      {t.header.desktopWide}
                    </Text>
                  </AnimatedPressable>
                </View>
              )}

              <AnimatedPressable
                onPress={handleNoteShieldOpen}
                onLongPress={handleNoteShieldEmergencySwitch}
                haptic
                style={[
                  styles.shieldPill,
                  {
                    borderColor: shieldColor,
                    backgroundColor: palette.surfaceElevated,
                  },
                ]}
                accessibilityLabel="Note Shield Status"
              >
                <MusicalNoteShieldIcon size={18} color={shieldColor} accent={palette.primary} />
                <Text style={[styles.pingText, { color: shieldColor }]}>{pingLabel}</Text>
              </AnimatedPressable>

              <AnimatedPressable
                onPress={() => {
                  setNotifOpen((prev) => !prev);
                  markAllNotificationsRead();
                }}
                haptic
                style={[styles.iconBtn, { backgroundColor: palette.surfaceElevated, borderColor: palette.border }]}
                accessibilityLabel="Notifications"
              >
                <BellIcon size={19} color={palette.text} />
                {unreadNotificationCount > 0 && <View style={styles.redDot} />}
              </AnimatedPressable>

              <AnimatedPressable
                onPress={() => router.push('/settings')}
                haptic
                style={[
                  styles.iconBtn,
                  { backgroundColor: palette.surfaceElevated, borderColor: palette.primary },
                ]}
                accessibilityLabel="Settings"
              >
                <SettingsGearIcon size={19} color={palette.primary} />
              </AnimatedPressable>
            </View>
          </View>

          {shieldToast && (
            <View pointerEvents="none" style={[styles.toastBanner, { backgroundColor: palette.primary }]}>
              <BoltIcon size={14} color={palette.textOnPrimary} />
              <Text style={{ color: palette.textOnPrimary, fontWeight: '800', fontSize: 12 }}>
                {shieldToast}
              </Text>
            </View>
          )}

          {notifOpen && (
            <View
              style={[
                styles.notifPopover,
                {
                  backgroundColor: obsidianSurface,
                  borderColor: palette.primary,
                  borderWidth: 1,
                  borderRadius: 18,
                },
              ]}
            >
              <View style={styles.notifHeader}>
                <Text style={{ color: palette.text, fontWeight: '800', fontSize: 14 }}>
                  {t.header.notifications}
                </Text>
                <AnimatedPressable onPress={() => setNotifOpen(false)}>
                  <CloseIcon size={16} color={palette.primary} />
                </AnimatedPressable>
              </View>
              <ScrollView style={{ maxHeight: 220 }} keyboardShouldPersistTaps="always">
                {notifications.length === 0 ? (
                  <Text style={{ color: palette.textMuted, fontSize: 12, paddingVertical: 10 }}>
                    Follow any artist or subscribe to a podcast to receive live release & episode alerts here.
                  </Text>
                ) : (
                  notifications.map((n) => (
                    <AnimatedPressable
                      key={n.id}
                      onPress={() => {
                        setNotifOpen(false);
                        if (n.artistId) router.push(`/artist/${n.artistId}`);
                      }}
                      style={[styles.notifItem, { borderBottomColor: palette.border }]}
                    >
                      <Text style={{ color: palette.text, fontWeight: '700', fontSize: 13 }}>
                        {n.title}
                      </Text>
                      <Text style={{ color: palette.textMuted, fontSize: 11.5, marginTop: 2 }}>
                        {n.subtitle} • {n.timestamp}
                      </Text>
                    </AnimatedPressable>
                  ))
                )}
              </ScrollView>
            </View>
          )}

          {floatingLyricsOpen && currentTrack && (
            <View
              style={[
                styles.floatingLyricsBar,
                {
                  backgroundColor: obsidianSurface,
                  borderColor: palette.primary,
                },
              ]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <MusicalNoteIcon size={13} color={palette.primary} />
                <Text style={{ color: palette.primary, fontWeight: '800', fontSize: 11 }}>
                  FLOATING LYRICS
                </Text>
              </View>
              <Text style={{ color: palette.text, fontWeight: '700', fontSize: 13, marginTop: 2 }} numberOfLines={2}>
                {activeLyricLine}
              </Text>
              <AnimatedPressable
                onPress={() => setFloatingLyricsOpen(false)}
                style={{ position: 'absolute', top: 8, right: 10 }}
              >
                <CloseIcon size={14} color={palette.textMuted} />
              </AnimatedPressable>
            </View>
          )}

          <View style={{ flex: 1 }}>{children}</View>

          {/* High-Opacity Obsidian Floating Mini-Player (pointerEvents="box-none" wrapper, zero bleed) */}
          {currentTrack && (
            <View
              pointerEvents="box-none"
              style={[
                styles.miniPlayerWrap,
                {
                  bottom: showDesktopSidebar ? 14 : Math.max(76, 70 + insets.bottom),
                },
              ]}
            >
              <View
                style={[
                  styles.miniPlayer,
                  {
                    backgroundColor: obsidianSurface,
                    borderColor: palette.primary,
                    borderWidth: 1.2,
                    borderRadius: 18,
                  },
                ]}
              >
                <View style={[styles.miniProgressBg, { backgroundColor: palette.border }]}>
                  <View
                    style={[
                      styles.miniProgressFill,
                      { width: `${progressPct}%`, backgroundColor: palette.primary },
                    ]}
                  />
                </View>

                <View style={[styles.miniRow, isRTL && { flexDirection: 'row-reverse' }]}>
                  <AnimatedPressable
                    onPress={() => router.push('/player')}
                    style={[styles.miniTrackInfo, isRTL && { flexDirection: 'row-reverse' }]}
                  >
                    <Animated.View
                      style={{
                        borderRadius: 14,
                        padding: 2,
                        borderWidth: 1.5,
                        borderColor: palette.primary,
                        opacity: haloAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0.85, 1],
                        }),
                        transform: [
                          {
                            scale: haloAnim.interpolate({
                              inputRange: [0, 1],
                              outputRange: [1, 1.05],
                            }),
                          },
                        ],
                      }}
                    >
                      <TrackCoverArt track={currentTrack} size={42} radius={11} />
                    </Animated.View>

                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[styles.miniTitle, { color: palette.text }]} numberOfLines={1}>
                        {currentTrack.title}
                      </Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 0 }}>
                        <Text style={{ color: palette.textMuted, fontSize: 11.5, flexShrink: 1 }} numberOfLines={1}>
                          {currentTrack.artistName}
                        </Text>
                        <View style={styles.miniEqRow}>
                          {eqBars.map((val, i) => (
                            <View
                              key={i}
                              style={{
                                width: 2.5,
                                height: Math.max(4, Math.round(val * 14)),
                                borderRadius: 2,
                                backgroundColor: i % 2 === 0 ? palette.primary : palette.secondary,
                              }}
                            />
                          ))}
                        </View>
                      </View>
                    </View>
                  </AnimatedPressable>

                  <View style={styles.miniControls}>
                    <HeartBeatButton
                      liked={isLiked}
                      onPress={() => toggleFavorite(currentTrack.id)}
                      size={21}
                    />
                    <AnimatedPressable
                      onPress={togglePlayPause}
                      haptic
                      stopPropagation
                      style={[styles.miniPlayBtn, { backgroundColor: palette.primary }]}
                    >
                      {isBuffering ? (
                        <ActivityIndicator size="small" color={palette.textOnPrimary} />
                      ) : (
                        <PlayPauseIcon playing={isPlaying} size={17} color={palette.textOnPrimary} />
                      )}
                    </AnimatedPressable>
                    <AnimatedPressable onPress={nextTrack} haptic stopPropagation style={{ padding: 6 }}>
                      <SkipIcon direction="next" size={17} color={palette.text} />
                    </AnimatedPressable>
                  </View>
                </View>
              </View>
            </View>
          )}

          {!showDesktopSidebar && (
            <View
              pointerEvents="box-none"
              style={[
                styles.bottomNavOuter,
                {
                  paddingBottom: Math.max(12, insets.bottom + 4),
                  backgroundColor: palette.background,
                },
              ]}
            >
              <View
                style={[
                  styles.bottomNavBar,
                  {
                    backgroundColor: obsidianSurface,
                    borderColor: palette.border,
                    borderWidth: 1,
                    borderRadius: 22,
                  },
                  isRTL && { flexDirection: 'row-reverse' },
                ]}
              >
                {navItems.map((item) => {
                  const active = activeTabKey === item.key;
                  if (item.isCenter) {
                    return (
                      <AnimatedPressable
                        key={item.key}
                        onPress={() => router.replace(item.href)}
                        haptic
                        style={[
                          styles.centerSearchBtn,
                          {
                            backgroundColor: palette.primary,
                            borderColor: palette.background,
                          },
                          Platform.OS === 'web'
                            ? ({
                                boxShadow: `0 0 24px ${palette.glow}, 0 6px 18px rgba(0,0,0,0.45)`,
                              } as unknown as ViewStyle)
                            : null,
                        ]}
                        accessibilityLabel={item.label}
                      >
                        {item.renderIcon(active, palette.textOnPrimary)}
                      </AnimatedPressable>
                    );
                  }

                  return (
                    <AnimatedPressable
                      key={item.key}
                      onPress={() => router.replace(item.href)}
                      haptic
                      style={styles.tabItem}
                      accessibilityLabel={item.label}
                    >
                      {item.renderIcon(active, active ? palette.primary : palette.textMuted)}
                      <Text
                        style={[
                          styles.tabLabel,
                          {
                            color: active ? palette.primary : palette.textMuted,
                            fontWeight: active ? '800' : '600',
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {item.label}
                      </Text>
                    </AnimatedPressable>
                  );
                })}
              </View>
            </View>
          )}
        </View>
      </View>

      <AddToPlaylistModal />
    </View>
  );

  if (isWebWideScreen) {
    return (
      <View style={[styles.webOuterStage, { backgroundColor: palette.isDark ? '#03040A' : '#DDE3F0' }]}>
        {showMobileFrame && (
          <View
            style={[
              styles.viewportToggleBar,
              {
                backgroundColor: palette.surfaceElevated,
                borderColor: palette.border,
              },
            ]}
          >
            <AnimatedPressable
              onPress={() => updateSettings({ previewViewport: 'mobile' })}
              style={[
                styles.viewportToggleBtn,
                settings.previewViewport === 'mobile' && { backgroundColor: palette.primary },
              ]}
            >
              <Text
                style={{
                  fontSize: 11.5,
                  fontWeight: '800',
                  color: settings.previewViewport === 'mobile' ? palette.textOnPrimary : palette.text,
                }}
              >
                {t.header.mobileView}
              </Text>
            </AnimatedPressable>
            <AnimatedPressable
              onPress={() => updateSettings({ previewViewport: 'desktop' })}
              style={[
                styles.viewportToggleBtn,
                settings.previewViewport === 'desktop' && { backgroundColor: palette.primary },
              ]}
            >
              <Text
                style={{
                  fontSize: 11.5,
                  fontWeight: '800',
                  color: settings.previewViewport === 'desktop' ? palette.textOnPrimary : palette.text,
                }}
              >
                {t.header.desktopWide}
              </Text>
            </AnimatedPressable>
          </View>
        )}

        {showMobileFrame ? (
          <View
            style={[
              styles.phoneFrame,
              {
                borderColor: palette.border,
                shadowColor: palette.primary,
              },
            ]}
          >
            {appViewportContent}
          </View>
        ) : (
          <View style={styles.desktopFullFrame}>{appViewportContent}</View>
        )}
      </View>
    );
  }

  return appViewportContent;
}

const styles = StyleSheet.create({
  webOuterStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  inlineViewportToggle: {
    flexDirection: 'row',
    borderRadius: 999,
    borderWidth: 1,
    padding: 3,
    gap: 3,
    marginRight: 4,
  },
  viewportToggleBar: {
    position: 'absolute',
    top: 10,
    right: 14,
    zIndex: 999,
    flexDirection: 'row',
    borderRadius: 999,
    borderWidth: 1,
    padding: 3,
    gap: 4,
  },
  viewportToggleBtn: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  phoneFrame: {
    width: 402,
    height: '94%' as unknown as number,
    maxHeight: 856,
    borderRadius: 34,
    overflow: 'hidden',
    borderWidth: 2,
    shadowOpacity: 0.35,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 14 },
  },
  desktopFullFrame: {
    width: '100%',
    height: '100%',
    flex: 1,
  },
  viewportRoot: {
    flex: 1,
    overflow: 'hidden',
  },
  mainRow: {
    flex: 1,
    flexDirection: 'row',
  },
  sidebar: {
    width: 236,
    paddingTop: 22,
    paddingHorizontal: 14,
    paddingBottom: 18,
  },
  sidebarBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 6,
  },
  brandName: {
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: 1.4,
  },
  sidebarNavItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    paddingHorizontal: 12,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    zIndex: 20,
  },
  headerStart: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
  },
  headerTitle: {
    fontSize: 17.5,
    fontWeight: '900',
    letterSpacing: 0.2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  shieldPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1.2,
  },
  pingText: {
    fontSize: 11,
    fontWeight: '800',
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  redDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
  },
  toastBanner: {
    position: 'absolute',
    top: 68,
    alignSelf: 'center',
    zIndex: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  notifPopover: {
    position: 'absolute',
    top: 66,
    right: 12,
    width: 296,
    zIndex: 60,
    padding: 12,
  },
  notifHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  notifItem: {
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  floatingLyricsBar: {
    position: 'absolute',
    top: 68,
    left: 14,
    right: 14,
    zIndex: 45,
    borderRadius: 14,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  miniPlayerWrap: {
    position: 'absolute',
    left: 10,
    right: 10,
    zIndex: 30,
  },
  miniPlayer: {
    padding: 8,
    paddingTop: 6,
    overflow: 'hidden',
  },
  miniProgressBg: {
    height: 2.5,
    borderRadius: 2,
    marginBottom: 6,
    overflow: 'hidden',
  },
  miniProgressFill: {
    height: '100%',
  },
  miniRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  miniTrackInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
    flexShrink: 1,
  },
  miniTitle: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  miniEqRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
    height: 14,
  },
  miniControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  miniPlayBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomNavOuter: {
    position: 'absolute',
    left: 8,
    right: 8,
    bottom: 0,
    zIndex: 35,
  },
  bottomNavBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    height: 60,
    paddingHorizontal: 4,
    overflow: 'visible',
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    minWidth: 56,
    paddingVertical: 4,
  },
  tabLabel: {
    fontSize: 10.5,
  },
  centerSearchBtn: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -22,
    borderWidth: 3,
  },
});
