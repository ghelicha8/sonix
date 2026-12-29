import React, { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';
import { useSonixStore } from '../../state/SonixStore';
import { useSonixTheme } from '../../theme/ThemeContext';

/**
 * Live Ambient Aurora / Plasma Background:
 * Fluidly drifts and breathes using the active color theme or Dynamic Cover-Art colors.
 * Automatically pauses animations when Battery Saver (<20%) is enabled.
 */
export function AmbientBackground() {
  const { palette, uiStyle } = useSonixTheme();
  const { settings, isPlaying } = useSonixStore();
  const driftA = useRef(new Animated.Value(0)).current;
  const driftB = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (settings.batterySaverMode) {
      driftA.setValue(0);
      driftB.setValue(0);
      return;
    }

    const animA = Animated.loop(
      Animated.sequence([
        Animated.timing(driftA, {
          toValue: 1,
          duration: isPlaying ? 5200 : 8800,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(driftA, {
          toValue: 0,
          duration: isPlaying ? 5200 : 8800,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ])
    );

    const animB = Animated.loop(
      Animated.sequence([
        Animated.timing(driftB, {
          toValue: 1,
          duration: isPlaying ? 6800 : 11200,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(driftB, {
          toValue: 0,
          duration: isPlaying ? 6800 : 11200,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ])
    );

    animA.start();
    animB.start();
    return () => {
      animA.stop();
      animB.stop();
    };
  }, [settings.batterySaverMode, isPlaying, driftA, driftB]);

  const blobOpacity =
    uiStyle === 'plasma-glow'
      ? 0.42
      : uiStyle === 'neo-brutalism'
        ? 0.08
        : palette.isDark
          ? 0.26
          : 0.24;

  const webBlur = Platform.OS === 'web' ? ({ filter: 'blur(72px)' } as object) : {};

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: palette.background }]} pointerEvents="none">
      <Animated.View
        style={[
          styles.blob,
          webBlur,
          {
            top: -80,
            left: -70,
            width: 280,
            height: 280,
            backgroundColor: palette.auroraA,
            opacity: blobOpacity,
            transform: [
              {
                translateX: driftA.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-12, 48],
                }),
              },
              {
                translateY: driftA.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, 34],
                }),
              },
              {
                scale: driftA.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 1.18],
                }),
              },
            ],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.blob,
          webBlur,
          {
            top: '36%',
            right: -90,
            width: 300,
            height: 300,
            backgroundColor: palette.auroraB,
            opacity: blobOpacity * 0.95,
            transform: [
              {
                translateX: driftB.interpolate({
                  inputRange: [0, 1],
                  outputRange: [10, -45],
                }),
              },
              {
                translateY: driftB.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-18, 28],
                }),
              },
            ],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.blob,
          webBlur,
          {
            bottom: -90,
            left: '22%',
            width: 260,
            height: 260,
            backgroundColor: palette.auroraC,
            opacity: blobOpacity * 0.85,
            transform: [
              {
                scale: driftB.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.95, 1.16],
                }),
              },
            ],
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  blob: {
    position: 'absolute',
    borderRadius: 999,
  },
});
