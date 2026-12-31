import { usePathname, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { audioEngine } from '../../services/audioEngine';
import { useSonixStore } from '../../state/SonixStore';
import { useSonixTheme } from '../../theme/ThemeContext';
import { PlayPauseIcon, SkipIcon } from '../icons/MusicalNoteIcons';
import { AnimatedPressable } from '../ui/AnimatedPressable';
import { HeartBeatButton, TrackCoverArt } from '../ui/SonixPrimitives';

const TAB_ROUTES = new Set(['/', '/index', '/artists', '/search', '/podcasts', '/library']);
const HIDDEN_ROUTES = new Set(['/player', '/dj-studio', '/ar-visualizer']);

/**
 * Global Persistent Floating Mini-Player mounted at the Root Layout (`app/_layout.tsx`)
 * so it stays visible across ALL screens (including Artist Profile `/artist/[id]`, Podcasts, Library, Search),
 * hiding ONLY on full-screen Player / DJ Studio / AR Visualizer.
 */
export function FloatingMiniPlayer() {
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
    settings,
    queueToast,
  } = useSonixStore();
  const { palette, isRTL, formFactor } = useSonixTheme();

  const [eqBars, setEqBars] = useState<number[]>([0.4, 0.7, 0.5, 0.85, 0.35]);
  const haloAnim = useRef(new Animated.Value(0)).current;
  const phaseRef = useRef(0);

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

  if (!currentTrack || HIDDEN_ROUTES.has(pathname)) {
    return null;
  }

  const isWebWideScreen = Platform.OS === 'web' && rawWidth >= 900;
  const showMobileFrame = isWebWideScreen && settings.previewViewport === 'mobile';
  const showDesktopSidebar =
    (isWebWideScreen && settings.previewViewport === 'desktop') ||
    (Platform.OS !== 'web' && formFactor.useNavigationRail);

  const isOnTabScreen = TAB_ROUTES.has(pathname);
  const bottomOffset = isOnTabScreen
    ? showDesktopSidebar
      ? 14
      : Math.max(76, 70 + insets.bottom)
    : Math.max(14, insets.bottom + 12);

  const isLiked = favoriteIds.includes(currentTrack.id);
  const progressPct = Math.min(100, (positionSec / Math.max(1, currentTrack.durationSec)) * 100);
  const obsidianSurface = palette.playerBackground;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.miniPlayerWrap,
        {
          bottom: bottomOffset,
          left: showDesktopSidebar && isOnTabScreen ? 248 : 10,
          right: 10,
        },
        showMobileFrame
          ? {
              left: '50%' as unknown as number,
              right: undefined,
              width: 392,
              transform: [{ translateX: -196 }],
            }
          : null,
      ]}
    >
      {queueToast && (
        <View
          pointerEvents="none"
          style={{
            alignSelf: 'center',
            marginBottom: 8,
            paddingHorizontal: 14,
            paddingVertical: 7,
            borderRadius: 999,
            backgroundColor: palette.primary,
            elevation: 8,
          }}
        >
          <Text style={{ color: palette.textOnPrimary, fontSize: 11.5, fontWeight: '900' }} numberOfLines={1}>
            Queued Play Next: {queueToast.title}
          </Text>
        </View>
      )}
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
              accessibilityLabel="Mini Player Play Pause"
            >
              {isBuffering ? (
                <ActivityIndicator size="small" color="#0F172A" />
              ) : (
                <PlayPauseIcon playing={isPlaying} size={17} color={palette.textOnPrimary} />
              )}
            </AnimatedPressable>
            <AnimatedPressable
              onPress={nextTrack}
              haptic
              stopPropagation
              style={{ padding: 6 }}
              accessibilityLabel="Mini Player Next"
            >
              <SkipIcon direction="next" size={17} color={palette.text} />
            </AnimatedPressable>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  miniPlayerWrap: {
    position: 'absolute',
    zIndex: 45,
  },
  miniPlayer: {
    overflow: 'hidden',
    elevation: 10,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
  },
  miniProgressBg: {
    height: 3,
    width: '100%',
  },
  miniProgressFill: {
    height: 3,
  },
  miniRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
  },
  miniTrackInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  miniTitle: {
    fontSize: 13,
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
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
