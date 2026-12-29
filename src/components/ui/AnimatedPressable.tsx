import * as Haptics from 'expo-haptics';
import React, { useRef, useState } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  PressableProps,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { useSonixStore } from '../../state/SonixStore';
import { useSonixTheme } from '../../theme/ThemeContext';

interface AnimatedPressableProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  pressedWebExtra?: Record<string, string>;
  haptic?: boolean;
  children: React.ReactNode;
}

/**
 * Universal 60/120fps Tactile Physics Pressable:
 * - Compresses with spring physics (scale ~0.92..0.96 depending on UI Style)
 * - In Neo-Brutalism, physically translates into the 4px hard shadow
 * - In Neumorphism / Claymorphism / Hardware, animates shadow depth inversion on press
 * - Honors Battery Saver (<20%) mode automatically
 */
export function AnimatedPressable({
  style,
  pressedWebExtra,
  haptic = false,
  onPressIn,
  onPressOut,
  onPress,
  children,
  ...rest
}: AnimatedPressableProps) {
  const { uiStyleDesc, morphTransitionCss } = useSonixTheme();
  const { settings } = useSonixStore();
  const [pressed, setPressed] = useState(false);

  const scaleAnim = useRef(new Animated.Value(1)).current;
  const txAnim = useRef(new Animated.Value(0)).current;
  const tyAnim = useRef(new Animated.Value(0)).current;

  const animateIn = () => {
    setPressed(true);
    if (haptic && Platform.OS !== 'web') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    if (settings.batterySaverMode) {
      scaleAnim.setValue(uiStyleDesc.pressScale);
      txAnim.setValue(uiStyleDesc.pressTranslateX);
      tyAnim.setValue(uiStyleDesc.pressTranslateY);
      return;
    }
    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: uiStyleDesc.pressScale,
        friction: 7,
        tension: 260,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.spring(txAnim, {
        toValue: uiStyleDesc.pressTranslateX,
        friction: 8,
        tension: 280,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.spring(tyAnim, {
        toValue: uiStyleDesc.pressTranslateY,
        friction: 8,
        tension: 280,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();
  };

  const animateOut = () => {
    setPressed(false);
    if (settings.batterySaverMode) {
      scaleAnim.setValue(1);
      txAnim.setValue(0);
      tyAnim.setValue(0);
      return;
    }
    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 5,
        tension: 200,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.spring(txAnim, {
        toValue: 0,
        friction: 6,
        tension: 220,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.spring(tyAnim, {
        toValue: 0,
        friction: 6,
        tension: 220,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();
  };

  return (
    <Pressable
      onPressIn={(e) => {
        animateIn();
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        animateOut();
        onPressOut?.(e);
      }}
      onPress={onPress}
      {...rest}
    >
      <Animated.View
        style={[
          style,
          Platform.OS === 'web' ? (morphTransitionCss as unknown as ViewStyle) : null,
          pressed && Platform.OS === 'web' && pressedWebExtra
            ? (pressedWebExtra as unknown as ViewStyle)
            : null,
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
