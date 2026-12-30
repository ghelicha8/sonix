import * as Haptics from 'expo-haptics';
import React, { useRef } from 'react';
import {
  Animated,
  GestureResponderEvent,
  Platform,
  Pressable,
  PressableProps,
  StyleProp,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { useSonixStore } from '../../state/SonixStore';
import { useSonixTheme } from '../../theme/ThemeContext';

interface AnimatedPressableProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  pressedWebExtra?: Record<string, string>;
  haptic?: boolean;
  stopPropagation?: boolean;
  children: React.ReactNode;
}

/**
 * Extracts outer flex/sizing layout properties so the outer <Pressable> participates
 * accurately in parent flex rows/grids (preventing right-edge overflow & uneven grid cards),
 * while visual styling + spring transform apply cleanly to the inner <Animated.View>.
 */
function splitLayoutAndVisualStyles(flat: ViewStyle | undefined): {
  outerLayout: ViewStyle;
  innerVisual: ViewStyle;
} {
  if (!flat) return { outerLayout: {}, innerVisual: {} };
  const outerLayout: Record<string, unknown> = {};
  const innerVisual: Record<string, unknown> = { ...(flat as Record<string, unknown>) };

  const outerKeys: Array<keyof ViewStyle> = [
    'flex',
    'flexGrow',
    'flexShrink',
    'flexBasis',
    'width',
    'minWidth',
    'maxWidth',
    'alignSelf',
    'margin',
    'marginTop',
    'marginBottom',
    'marginLeft',
    'marginRight',
    'marginHorizontal',
    'marginVertical',
    'position',
    'top',
    'right',
    'bottom',
    'left',
    'zIndex',
  ];

  for (const k of outerKeys) {
    if (flat[k] !== undefined) {
      outerLayout[k] = flat[k];
      delete innerVisual[k];
    }
  }

  // Critical for React Native Web: flex items must set minWidth: 0 to allow ellipsis truncation
  if (
    outerLayout.flex !== undefined ||
    outerLayout.flexGrow !== undefined ||
    outerLayout.flexShrink !== undefined
  ) {
    if (outerLayout.minWidth === undefined) {
      outerLayout.minWidth = 0;
    }
    innerVisual.width = '100%';
    innerVisual.minWidth = 0;
  } else if (outerLayout.width !== undefined) {
    innerVisual.width = '100%';
  }

  return {
    outerLayout: outerLayout as ViewStyle,
    innerVisual: innerVisual as ViewStyle,
  };
}

export function AnimatedPressable({
  style,
  haptic = false,
  stopPropagation = false,
  onPressIn,
  onPressOut,
  onPress,
  children,
  ...rest
}: AnimatedPressableProps) {
  const { uiStyleDesc, morphTransitionCss } = useSonixTheme();
  const { settings } = useSonixStore();

  const scaleAnim = useRef(new Animated.Value(1)).current;
  const txAnim = useRef(new Animated.Value(0)).current;
  const tyAnim = useRef(new Animated.Value(0)).current;

  const flat = StyleSheet.flatten(style) as ViewStyle | undefined;
  const { outerLayout, innerVisual } = splitLayoutAndVisualStyles(flat);

  const animateIn = () => {
    if (haptic && Platform.OS !== 'web') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    if (settings.batterySaverMode) {
      scaleAnim.setValue(uiStyleDesc.pressScale);
      return;
    }
    const maxShift = Platform.OS === 'web' ? 2 : uiStyleDesc.pressTranslateX;
    const maxShiftY = Platform.OS === 'web' ? 2 : uiStyleDesc.pressTranslateY;
    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: Math.max(0.96, uiStyleDesc.pressScale),
        friction: 8,
        tension: 300,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.spring(txAnim, {
        toValue: Math.min(maxShift, uiStyleDesc.pressTranslateX),
        friction: 8,
        tension: 300,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.spring(tyAnim, {
        toValue: Math.min(maxShiftY, uiStyleDesc.pressTranslateY),
        friction: 8,
        tension: 300,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();
  };

  const animateOut = () => {
    if (settings.batterySaverMode) {
      scaleAnim.setValue(1);
      txAnim.setValue(0);
      tyAnim.setValue(0);
      return;
    }
    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 6,
        tension: 240,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.spring(txAnim, {
        toValue: 0,
        friction: 7,
        tension: 240,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.spring(tyAnim, {
        toValue: 0,
        friction: 7,
        tension: 240,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();
  };

  const handlePress = (e: GestureResponderEvent) => {
    if (stopPropagation && typeof e.stopPropagation === 'function') {
      e.stopPropagation();
    }
    onPress?.(e);
  };

  return (
    <Pressable
      hitSlop={10}
      onPressIn={(e) => {
        if (stopPropagation && typeof e.stopPropagation === 'function') {
          e.stopPropagation();
        }
        animateIn();
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        animateOut();
        onPressOut?.(e);
      }}
      onPress={handlePress}
      style={[
        outerLayout,
        Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : null,
      ]}
      {...rest}
    >
      <Animated.View
        style={[
          innerVisual,
          Platform.OS === 'web' ? (morphTransitionCss as unknown as ViewStyle) : null,
          {
            transform: [
              { translateX: txAnim },
              { translateY: tyAnim },
              { scale: scaleAnim },
            ],
          },
        ]}
      >
        {children}
      </Animated.View>
    </Pressable>
  );
}
