import React, { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { useSonixStore } from '../../state/SonixStore';
import { useSonixTheme } from '../../theme/ThemeContext';

/**
 * Real-Android & Web Ambient Nebula Background:
 * Uses smooth multi-stop SVG `<RadialGradient>` glows fading seamlessly to `stopOpacity="0"`
 * instead of CSS `filter: blur()` views (which Android ignores and renders as flat hard-edged circles).
 * Always `pointerEvents="none"` so it never intercepts touches.
 */
export function AmbientBackground() {
  const { palette, uiStyle } = useSonixTheme();
  const { settings, isPlaying } = useSonixStore();
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (settings.batterySaverMode) {
      pulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: isPlaying ? 5600 : 9400,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: isPlaying ? 5600 : 9400,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [settings.batterySaverMode, isPlaying, pulse]);

  const peakOpacity =
    uiStyle === 'plasma-glow'
      ? 0.42
      : uiStyle === 'neo-brutalism'
        ? 0.1
        : palette.isDark
          ? 0.28
          : 0.22;

  return (
    <View
      style={[StyleSheet.absoluteFill, { backgroundColor: palette.background }]}
      pointerEvents="none"
    >
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            transform: [
              {
                scale: pulse.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 1.06],
                }),
              },
            ],
          },
        ]}
      >
        <Svg width="100%" height="100%" viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice">
          <Defs>
            <RadialGradient id="nebulaA" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={palette.auroraA} stopOpacity={peakOpacity} />
              <Stop offset="45%" stopColor={palette.auroraA} stopOpacity={peakOpacity * 0.42} />
              <Stop offset="100%" stopColor={palette.auroraA} stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id="nebulaB" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={palette.auroraB} stopOpacity={peakOpacity * 0.92} />
              <Stop offset="48%" stopColor={palette.auroraB} stopOpacity={peakOpacity * 0.36} />
              <Stop offset="100%" stopColor={palette.auroraB} stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id="nebulaC" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={palette.auroraC} stopOpacity={peakOpacity * 0.78} />
              <Stop offset="50%" stopColor={palette.auroraC} stopOpacity={peakOpacity * 0.28} />
              <Stop offset="100%" stopColor={palette.auroraC} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx="65" cy="95" r="220" fill="url(#nebulaA)" />
          <Circle cx="355" cy="360" r="230" fill="url(#nebulaB)" />
          <Circle cx="165" cy="720" r="215" fill="url(#nebulaC)" />
        </Svg>
      </Animated.View>
    </View>
  );
}
