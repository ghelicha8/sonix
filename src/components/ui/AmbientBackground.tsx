import React, { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useSonixStore } from '../../state/SonixStore';
import { useSonixTheme } from '../../theme/ThemeContext';

/**
 * Style-Aware Multi-Architecture Atmospheric Background (Android & Web safe — ZERO CSS blur bugs!):
 * Renders a genuinely distinct visual canvas for each of the 8 Design Styles:
 * - Dreamy / Fantasy: celestial crescent moon, shimmering starfield & pastel cosmic haze
 * - Liquid UI: layered translucent organic flowing SVG liquid waves
 * - Gradient UI: rich diagonal prismatic gradient canvas with ambient orbs
 * - Cyberpunk: neon electric radial horizon + subtle cyber synth grid lines
 * - Retro / Vintage: warm analog turntable concentric vinyl grooves + amber glow
 * - Minimalism / Neumorphism: ultra-clean calm canvas with restrained subtle glow
 * - Modern iOS: refined frosted Cupertino multi-stop aurora mist
 */
export function AmbientBackground() {
  const { palette, uiStyle, effects } = useSonixTheme();
  const { settings, isPlaying } = useSonixStore();
  const pulse = useRef(new Animated.Value(0)).current;

  const animateEnabled =
    !settings.batterySaverMode &&
    effects.backgroundAnimations &&
    effects.animationIntensity !== 'off';

  useEffect(() => {
    if (!animateEnabled) {
      pulse.setValue(0);
      return;
    }
    const baseMs = effects.animationIntensity === 'subtle' ? 11000 : 6200;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: isPlaying ? baseMs : Math.round(baseMs * 1.45),
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: isPlaying ? baseMs : Math.round(baseMs * 1.45),
          useNativeDriver: Platform.OS !== 'web',
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [animateEnabled, effects.animationIntensity, isPlaying, pulse]);

  // Minimalism & Neumorphism keep the background ultra-clean and distraction-free
  if (uiStyle === 'minimalism' || uiStyle === 'neumorphism') {
    return (
      <View
        style={[StyleSheet.absoluteFill, { backgroundColor: palette.background }]}
        pointerEvents="none"
      >
        {effects.dynamicAccentEffects && (
          <Svg width="100%" height="100%" viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice">
            <Defs>
              <RadialGradient id="calmGlow" cx="50%" cy="50%" r="50%">
                <Stop offset="0%" stopColor={palette.primary} stopOpacity={uiStyle === 'minimalism' ? 0.08 : 0.12} />
                <Stop offset="100%" stopColor={palette.primary} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx="320" cy="95" r="210" fill="url(#calmGlow)" />
          </Svg>
        )}
      </View>
    );
  }

  const peakOpacity =
    uiStyle === 'cyberpunk'
      ? 0.42
      : uiStyle === 'gradient-ui' || uiStyle === 'dreamy-fantasy'
        ? 0.36
        : uiStyle === 'liquid-ui'
          ? 0.34
          : palette.isDark
            ? 0.28
            : 0.20;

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
                  outputRange: [1, uiStyle === 'liquid-ui' || uiStyle === 'cyberpunk' ? 1.07 : 1.04],
                }),
              },
            ],
          },
        ]}
      >
        <Svg width="100%" height="100%" viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice">
          <Defs>
            <LinearGradient id="prismGrad" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor={palette.gradientStart} stopOpacity={0.34} />
              <Stop offset="55%" stopColor={palette.background} stopOpacity={0.05} />
              <Stop offset="100%" stopColor={palette.gradientEnd} stopOpacity={0.30} />
            </LinearGradient>
            <LinearGradient id="liquidWave1" x1="0" y1="0" x2="1" y2="0.6">
              <Stop offset="0%" stopColor={palette.gradientStart} stopOpacity={0.36} />
              <Stop offset="100%" stopColor={palette.gradientEnd} stopOpacity={0.14} />
            </LinearGradient>
            <LinearGradient id="liquidWave2" x1="1" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={palette.accent} stopOpacity={0.30} />
              <Stop offset="100%" stopColor={palette.primary} stopOpacity={0.08} />
            </LinearGradient>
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

          {uiStyle === 'gradient-ui' && <Rect x="0" y="0" width="400" height="800" fill="url(#prismGrad)" />}

          <Circle cx="65" cy="95" r="220" fill="url(#nebulaA)" />
          <Circle cx="355" cy="360" r="230" fill="url(#nebulaB)" />
          <Circle cx="165" cy="720" r="215" fill="url(#nebulaC)" />

          {/* Liquid UI flowing organic wave ribbons */}
          {uiStyle === 'liquid-ui' && (
            <>
              <Path
                d="M-20 180 C 90 110, 210 260, 420 150 L 420 340 C 260 410, 120 270, -20 350 Z"
                fill="url(#liquidWave1)"
              />
              <Path
                d="M-20 560 C 120 480, 270 630, 420 530 L 420 820 L -20 820 Z"
                fill="url(#liquidWave2)"
              />
            </>
          )}

          {/* Cyberpunk neon horizon grid */}
          {uiStyle === 'cyberpunk' && (
            <>
              {[120, 220, 320, 420, 520, 620, 720].map((y) => (
                <Line
                  key={`cy-h-${y}`}
                  x1="0"
                  y1={y}
                  x2="400"
                  y2={y}
                  stroke={palette.primary}
                  strokeOpacity={0.09}
                  strokeWidth={1}
                />
              ))}
              {[50, 125, 200, 275, 350].map((x) => (
                <Line
                  key={`cy-v-${x}`}
                  x1={x}
                  y1="0"
                  x2={x}
                  y2="800"
                  stroke={palette.secondary}
                  strokeOpacity={0.07}
                  strokeWidth={1}
                />
              ))}
            </>
          )}

          {/* Retro / Vintage warm vinyl turntable grooves */}
          {uiStyle === 'retro-vintage' && (
            <>
              {[110, 155, 200, 245, 290].map((r) => (
                <Circle
                  key={`rv-${r}`}
                  cx="330"
                  cy="160"
                  r={r}
                  fill="none"
                  stroke={palette.primary}
                  strokeOpacity={0.10}
                  strokeWidth={1.1}
                />
              ))}
            </>
          )}

          {/* Dreamy / Fantasy celestial crescent moon & starfield */}
          {uiStyle === 'dreamy-fantasy' && (
            <>
              <Path
                d="M326 68 A 28 28 0 1 0 356 106 A 22 22 0 1 1 326 68 Z"
                fill={palette.accent}
                fillOpacity={0.34}
              />
              {[
                [48, 72, 2.2],
                [118, 124, 1.5],
                [210, 64, 2.0],
                [272, 138, 1.4],
                [84, 260, 1.8],
                [348, 248, 2.1],
                [160, 390, 1.5],
                [302, 510, 1.9],
                [64, 610, 2.0],
                [245, 690, 1.6],
              ].map(([cx, cy, r], idx) => (
                <Circle
                  key={`star-${idx}`}
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill={idx % 2 === 0 ? '#FFFFFF' : palette.accent}
                  fillOpacity={0.45}
                />
              ))}
            </>
          )}
        </Svg>
      </Animated.View>
    </View>
  );
}
