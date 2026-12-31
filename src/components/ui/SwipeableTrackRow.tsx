import * as Haptics from 'expo-haptics';
import React, { useMemo, useRef } from 'react';
import { Animated, PanResponder, Platform, StyleSheet, Text, View } from 'react-native';
import { useSonixStore } from '../../state/SonixStore';
import { useSonixTheme } from '../../theme/ThemeContext';
import type { Track } from '../../types';
import { QueueListIcon } from '../icons/MusicalNoteIcons';

const TRIGGER_THRESHOLD = 62;
const MAX_PULL = 112;

/**
 * Swipe-Right "Play Next" wrapper for Track Rows (Search, Artist Profile, Library, Home):
 * Uses native PanResponder + Animated for butter-smooth horizontal swipe-right detection
 * without interfering with vertical ScrollView scrolling or RNGH version differences.
 */
export function SwipeableTrackRow({
  track,
  children,
}: {
  track: Track;
  children: React.ReactNode;
}) {
  const { playNextInQueue } = useSonixStore();
  const { palette } = useSonixTheme();
  const translateX = useRef(new Animated.Value(0)).current;
  const triggeredRef = useRef(false);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_evt, gs) =>
          gs.dx > 14 && Math.abs(gs.dx) > Math.abs(gs.dy) * 1.6,
        onPanResponderGrant: () => {
          triggeredRef.current = false;
        },
        onPanResponderMove: (_evt, gs) => {
          const clamped = Math.max(0, Math.min(MAX_PULL, gs.dx));
          translateX.setValue(clamped);
          if (clamped >= TRIGGER_THRESHOLD && !triggeredRef.current) {
            triggeredRef.current = true;
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
          }
        },
        onPanResponderRelease: (_evt, gs) => {
          if (gs.dx >= TRIGGER_THRESHOLD || triggeredRef.current) {
            playNextInQueue(track);
          }
          triggeredRef.current = false;
          Animated.spring(translateX, {
            toValue: 0,
            useNativeDriver: true,
            friction: 7,
            tension: 90,
          }).start();
        },
        onPanResponderTerminate: () => {
          triggeredRef.current = false;
          Animated.spring(translateX, {
            toValue: 0,
            useNativeDriver: true,
            friction: 7,
            tension: 90,
          }).start();
        },
      }),
    [playNextInQueue, track, translateX]
  );

  if (Platform.OS === 'web') {
    return <View>{children}</View>;
  }

  const badgeOpacity = translateX.interpolate({
    inputRange: [0, 24, TRIGGER_THRESHOLD],
    outputRange: [0, 0.7, 1],
    extrapolate: 'clamp',
  });

  const badgeScale = translateX.interpolate({
    inputRange: [0, TRIGGER_THRESHOLD],
    outputRange: [0.8, 1],
    extrapolate: 'clamp',
  });

  return (
    <View style={styles.outer}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.leftAction,
          {
            backgroundColor: palette.primary,
            opacity: badgeOpacity,
          },
        ]}
      >
        <Animated.View style={[styles.actionInner, { transform: [{ scale: badgeScale }] }]}>
          <QueueListIcon size={17} color={palette.textOnPrimary} />
          <Text style={{ color: palette.textOnPrimary, fontSize: 12, fontWeight: '900' }}>
            Play Next
          </Text>
        </Animated.View>
      </Animated.View>
      <Animated.View
        {...panResponder.panHandlers}
        style={{ transform: [{ translateX }] }}
      >
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    position: 'relative',
    justifyContent: 'center',
  },
  leftAction: {
    position: 'absolute',
    left: 0,
    top: 2,
    bottom: 2,
    width: 112,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'flex-start',
    paddingHorizontal: 14,
  },
  actionInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
});
