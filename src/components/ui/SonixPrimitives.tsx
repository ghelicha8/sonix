import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  Platform,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useSonixStore } from '../../state/SonixStore';
import { useSonixTheme } from '../../theme/ThemeContext';
import { applyWebStyle, getSurfaceTokens } from '../../theme/uiStyles';
import type { Track } from '../../types';
import {
  MusicalNoteHeartIcon,
  MusicalNoteIcon,
  PodcastMicIcon,
} from '../icons/MusicalNoteIcons';
import { AnimatedPressable } from './AnimatedPressable';

/**
 * SonixCard — Consumes the active 8-Style UI Design System so switching styles
 * visibly transforms geometry, borders, shadows, hardware rack rivets/LEDs, plasma bloom, or hand-drawn ink frames.
 */
export function SonixCard({
  children,
  style,
  elevated = false,
  onPress,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  elevated?: boolean;
  onPress?: () => void;
}) {
  const { palette, uiStyle, uiStyleDesc, effects, formFactor, morphTransitionCss } = useSonixTheme();
  const tokens = getSurfaceTokens(uiStyle, palette, {
    variant: 'card',
    elevated,
    allowHeavyBlur: formFactor.allowRealtimeBlur,
    effects,
  });

  const combined = [
    styles.cardBase,
    applyWebStyle(tokens.container, {
      ...(tokens.webExtra || {}),
      ...morphTransitionCss,
    }),
    style,
  ];

  const innerContent = (
    <>
      {uiStyleDesc.supportsRetroVinyl && (
        <View style={styles.hardwareHeaderStrip} pointerEvents="none">
          <View style={styles.rackScrew} />
          <View style={styles.ledBar}>
            <View style={[styles.ledDot, { backgroundColor: palette.success }]} />
            <View style={[styles.ledDot, { backgroundColor: palette.primary }]} />
            <View style={[styles.ledDot, { backgroundColor: palette.accent }]} />
          </View>
          <View style={styles.rackScrew} />
        </View>
      )}
      {uiStyleDesc.supportsCyberGlow && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            left: 14,
            right: 14,
            height: 2,
            backgroundColor: palette.primary,
            opacity: 0.65,
          }}
        />
      )}
      {uiStyleDesc.supportsDreamyAura && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width="100%" height="100%" viewBox="0 0 300 120" preserveAspectRatio="none">
            <Path
              d="M0 10 Q 150 28 300 6"
              fill="none"
              stroke={palette.accent}
              strokeOpacity={0.22}
              strokeWidth={1.5}
            />
          </Svg>
        </View>
      )}
      {children}
    </>
  );

  if (onPress) {
    return (
      <AnimatedPressable onPress={onPress} style={combined} haptic>
        {innerContent}
      </AnimatedPressable>
    );
  }

  return <View style={combined}>{innerContent}</View>;
}

/**
 * SonixButton — Tactile single-tap spring button adapting to all 8 UI Design Systems.
 */
export function SonixButton({
  label,
  onPress,
  onLongPress,
  active = false,
  compact = false,
  icon,
  style,
  textStyle,
  stopPropagation = true,
}: {
  label?: string;
  onPress: () => void;
  onLongPress?: () => void;
  active?: boolean;
  compact?: boolean;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  stopPropagation?: boolean;
}) {
  const { palette, uiStyle, effects, typography, formFactor, morphTransitionCss } = useSonixTheme();
  const tokens = getSurfaceTokens(uiStyle, palette, {
    variant: active ? 'active' : 'button',
    allowHeavyBlur: formFactor.allowRealtimeBlur,
    effects,
  });

  return (
    <AnimatedPressable
      onPress={onPress}
      onLongPress={onLongPress}
      haptic
      stopPropagation={stopPropagation}
      style={[
        styles.buttonBase,
        compact && styles.buttonCompact,
        applyWebStyle(tokens.container, {
          ...(tokens.webExtra || {}),
          ...morphTransitionCss,
        }),
        style,
      ]}
    >
      {icon}
      {label ? (
        <Text
          style={[
            styles.buttonLabel,
            {
              fontSize: Math.round((compact ? 12 : 13.5) * typography.fontScale),
              fontFamily:
                typography.fontFamily === 'Serif'
                  ? 'serif'
                  : typography.fontFamily === 'Monospace'
                    ? 'monospace'
                    : undefined,
            },
            { color: active ? palette.textOnPrimary : palette.text },
            textStyle,
          ]}
          numberOfLines={1}
        >
          {label}
        </Text>
      ) : null}
    </AnimatedPressable>
  );
}

/**
 * SonixPill — Filter / Tag / Launch pill with smooth color-morph animation and graphical SVG icon slot.
 */
export function SonixPill({
  label,
  active = false,
  onPress,
  icon,
  style,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { palette, uiStyle, effects, typography, formFactor, morphTransitionCss } = useSonixTheme();
  const tokens = getSurfaceTokens(uiStyle, palette, {
    variant: active ? 'active' : 'pill',
    allowHeavyBlur: formFactor.allowRealtimeBlur,
    effects,
  });

  return (
    <AnimatedPressable
      onPress={onPress}
      haptic
      stopPropagation
      style={[
        styles.pillBase,
        applyWebStyle(tokens.container, {
          ...(tokens.webExtra || {}),
          ...morphTransitionCss,
        }),
        style,
      ]}
    >
      {icon}
      <Text
        style={[
          styles.pillLabel,
          {
            fontSize: Math.round(12.5 * typography.fontScale),
            color: active ? palette.textOnPrimary : palette.text,
          },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </AnimatedPressable>
  );
}

/**
 * SonixToggle — Smooth color-morphing tactile toggle switch.
 */
export function SonixToggle({
  value,
  onValueChange,
}: {
  value: boolean;
  onValueChange: (next: boolean) => void;
}) {
  const { palette, uiStyle, morphTransitionCss } = useSonixTheme();
  const { settings } = useSonixStore();
  const knobPos = useRef(new Animated.Value(value ? 1 : 0)).current;

  useEffect(() => {
    if (settings.batterySaverMode) {
      knobPos.setValue(value ? 1 : 0);
      return;
    }
    Animated.spring(knobPos, {
      toValue: value ? 1 : 0,
      friction: 6,
      tension: 210,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [value, settings.batterySaverMode, knobPos]);

  const translateX = knobPos.interpolate({
    inputRange: [0, 1],
    outputRange: [2, 24],
  });

  const isSharp = uiStyle === 'cyberpunk' || uiStyle === 'retro-vintage';

  return (
    <AnimatedPressable
      onPress={() => onValueChange(!value)}
      haptic
      stopPropagation
      style={[
        styles.toggleTrack,
        Platform.OS === 'web' ? (morphTransitionCss as unknown as ViewStyle) : null,
        {
          backgroundColor: value ? palette.primary : palette.surfaceElevated,
          borderColor: value ? palette.primary : palette.border,
          borderWidth: uiStyle === 'cyberpunk' ? 2 : 1.5,
          borderRadius: isSharp ? 6 : 999,
        },
      ]}
    >
      <Animated.View
        style={[
          styles.toggleKnob,
          {
            backgroundColor: value ? palette.textOnPrimary : palette.text,
            borderRadius: isSharp ? 4 : 999,
            transform: [{ translateX }],
          },
        ]}
      />
    </AnimatedPressable>
  );
}

/**
 * SonixSlider — Interactive tap-and-drag slider styled for all 8 UI Systems.
 */
export function SonixSlider({
  value,
  min = 0,
  max = 100,
  step,
  onChange,
  label,
  valueLabel,
}: {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (val: number) => void;
  label?: string;
  valueLabel?: string;
}) {
  const { palette, uiStyle } = useSonixTheme();
  const pct = Math.max(0, Math.min(1, (value - min) / Math.max(0.0001, max - min)));
  const [barWidth, setBarWidth] = useState(220);

  const handleTouch = (locX: number) => {
    const ratio = Math.max(0, Math.min(1, locX / Math.max(1, barWidth)));
    const raw = min + ratio * (max - min);
    const next = step && step > 0 ? Math.round((raw - min) / step) * step + min : raw;
    onChange(Math.max(min, Math.min(max, next)));
  };

  const isSharp = uiStyle === 'cyberpunk' || uiStyle === 'retro-vintage';

  return (
    <View style={{ width: '100%' }}>
      {(label || valueLabel) && (
        <View style={styles.sliderHeader}>
          <Text style={[styles.sliderLabel, { color: palette.textMuted }]}>{label}</Text>
          <Text style={[styles.sliderValue, { color: palette.primary }]}>{valueLabel}</Text>
        </View>
      )}
      <View
        onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onResponderGrant={(e) => handleTouch(e.nativeEvent.locationX)}
        onResponderMove={(e) => handleTouch(e.nativeEvent.locationX)}
        style={[
          styles.sliderTrack,
          {
            backgroundColor: palette.surfaceElevated,
            borderColor: palette.border,
            borderRadius: isSharp ? 4 : 999,
          },
        ]}
      >
        <View
          style={[
            styles.sliderFill,
            {
              width: `${pct * 100}%`,
              backgroundColor: palette.primary,
              borderRadius: isSharp ? 3 : 999,
            },
          ]}
        />
        <View
          style={[
            styles.sliderThumb,
            {
              left: `${pct * 100}%`,
              backgroundColor: palette.text,
              borderColor: palette.primary,
            },
          ]}
        />
      </View>
    </View>
  );
}

/**
 * Signature Musical Note Heart Button:
 * Double-beat heartbeat pulse + rising glowing vector SVG musical-note particles!
 */
export function HeartBeatButton({
  liked,
  onPress,
  size = 24,
}: {
  liked: boolean;
  onPress: () => void;
  size?: number;
}) {
  const { palette } = useSonixTheme();
  const { settings } = useSonixStore();
  const beatScale = useRef(new Animated.Value(1)).current;
  const particleProgress = useRef(new Animated.Value(0)).current;
  const [bursting, setBursting] = useState(false);

  const handleTap = () => {
    onPress();
    if (settings.batterySaverMode) return;
    setBursting(true);
    particleProgress.setValue(0);

    Animated.parallel([
      Animated.sequence([
        Animated.spring(beatScale, {
          toValue: 1.38,
          friction: 3,
          tension: 320,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.spring(beatScale, {
          toValue: 0.94,
          friction: 4,
          tension: 260,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.spring(beatScale, {
          toValue: 1.24,
          friction: 3,
          tension: 300,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.spring(beatScale, {
          toValue: 1,
          friction: 5,
          tension: 220,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]),
      Animated.timing(particleProgress, {
        toValue: 1,
        duration: 650,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start(() => setBursting(false));
  };

  const particles = [
    { dx: -18, dy: -28 },
    { dx: 16, dy: -32 },
    { dx: -6, dy: -38 },
    { dx: 22, dy: -20 },
  ];

  return (
    <View style={{ position: 'relative', alignItems: 'center', justifyContent: 'center' }}>
      {bursting &&
        particles.map((p, idx) => (
          <Animated.View
            key={idx}
            pointerEvents="none"
            style={{
              position: 'absolute',
              opacity: particleProgress.interpolate({
                inputRange: [0, 0.2, 1],
                outputRange: [0, 1, 0],
              }),
              transform: [
                {
                  translateX: particleProgress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, p.dx],
                  }),
                },
                {
                  translateY: particleProgress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, p.dy],
                  }),
                },
                {
                  scale: particleProgress.interpolate({
                    inputRange: [0, 0.5, 1],
                    outputRange: [0.5, 1.15, 0.7],
                  }),
                },
              ],
            }}
          >
            <MusicalNoteIcon size={12} color={idx % 2 === 0 ? '#FF2A85' : palette.primary} />
          </Animated.View>
        ))}

      <AnimatedPressable onPress={handleTap} haptic stopPropagation style={{ padding: 6 }}>
        <Animated.View style={{ transform: [{ scale: beatScale }] }}>
          <MusicalNoteHeartIcon
            size={size}
            color={liked ? '#FF2A85' : palette.textMuted}
            accent="#FB7185"
            filled={liked}
          />
        </Animated.View>
      </AnimatedPressable>
    </View>
  );
}

/**
 * Real Album Cover Art renderer:
 * Displays high-resolution album cover images from Spotify/iTunes/YouTube/SoundCloud/Castbox
 * with an automatic faceted crystal gradient + vector icon fallback when offline.
 */
export function TrackCoverArt({
  track,
  size = 56,
  radius = 14,
}: {
  track: Track;
  size?: number;
  radius?: number;
}) {
  const [fallbackStep, setFallbackStep] = useState(0);

  useEffect(() => {
    setFallbackStep(0);
  }, [track.coverImage, track.youtubeId]);

  const resolvedUri =
    fallbackStep === 0
      ? track.coverImage
      : fallbackStep === 1 && track.youtubeId
        ? `https://i.ytimg.com/vi/${track.youtubeId}/mqdefault.jpg`
        : undefined;

  if (resolvedUri) {
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.28)',
          backgroundColor: track.coverColors[0],
        }}
      >
        <Image
          source={{ uri: resolvedUri }}
          style={{ width: size, height: size, resizeMode: 'cover' }}
          onError={() => setFallbackStep((s) => s + 1)}
        />
      </View>
    );
  }

  return (
    <LinearGradient
      colors={track.coverColors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.28)',
      }}
    >
      <View
        style={{
          position: 'absolute',
          width: size * 0.85,
          height: size * 0.85,
          borderRadius: size,
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.22)',
          transform: [{ translateX: size * 0.25 }, { translateY: -size * 0.25 }],
        }}
      />
      {track.isPodcast ? (
        <PodcastMicIcon size={Math.max(18, Math.round(size * 0.42))} color="#FFFFFF" />
      ) : (
        <MusicalNoteIcon size={Math.max(18, Math.round(size * 0.42))} color="#FFFFFF" />
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  cardBase: {
    padding: 14,
    position: 'relative',
    overflow: 'hidden',
  },
  hardwareHeaderStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    paddingBottom: 5,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  rackScrew: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#64748B',
    borderWidth: 1,
    borderColor: '#0F172A',
  },
  ledBar: {
    flexDirection: 'row',
    gap: 5,
  },
  ledDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  buttonBase: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  buttonCompact: {
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  buttonLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  pillBase: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  pillLabel: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  toggleTrack: {
    width: 48,
    height: 26,
    justifyContent: 'center',
  },
  toggleKnob: {
    width: 19,
    height: 19,
  },
  sliderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  sliderLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  sliderValue: {
    fontSize: 12,
    fontWeight: '800',
  },
  sliderTrack: {
    height: 10,
    borderWidth: 1,
    justifyContent: 'center',
    position: 'relative',
  },
  sliderFill: {
    height: '100%',
  },
  sliderThumb: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    marginLeft: -8,
  },
});
