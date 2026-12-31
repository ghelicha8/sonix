import { useRouter } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSonixStore } from '../../state/SonixStore';
import { useSonixTheme } from '../../theme/ThemeContext';
import { BackArrowIcon, SettingsGearIcon, SonixCrystalLogo } from '../icons/MusicalNoteIcons';
import { AddToPlaylistModal } from '../ui/AddToPlaylistModal';
import { AmbientBackground } from '../ui/AmbientBackground';
import { AnimatedPressable } from '../ui/AnimatedPressable';

export function ModalShell({
  title,
  subtitle,
  children,
  showSettingsButton = true,
  headerRight,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  showSettingsButton?: boolean;
  headerRight?: React.ReactNode;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: rawWidth } = useWindowDimensions();
  const { settings, updateSettings } = useSonixStore();
  const { palette, isRTL, t, formFactor, morphTransitionCss } = useSonixTheme();

  const slideAnim = useRef(new Animated.Value(settings.batterySaverMode ? 0 : 18)).current;
  const fadeAnim = useRef(new Animated.Value(settings.batterySaverMode ? 1 : 0)).current;

  useEffect(() => {
    if (settings.batterySaverMode) return;
    Animated.parallel([
      Animated.spring(slideAnim, {
        toValue: 0,
        friction: 8,
        tension: 120,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 240,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();
  }, [settings.batterySaverMode, slideAnim, fadeAnim]);

  const isWebWideScreen = Platform.OS === 'web' && rawWidth >= 900;
  const showMobileFrame = isWebWideScreen && settings.previewViewport === 'mobile';

  const body = (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <AmbientBackground />
      <View
        style={[
          styles.header,
          {
            paddingTop: Math.max(12, insets.top + 6),
            borderBottomColor: palette.border,
            backgroundColor: palette.surfaceGlass,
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
        <View style={[styles.leftGroup, isRTL && { flexDirection: 'row-reverse' }]}>
          <AnimatedPressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
            haptic
            style={[styles.backBtn, { backgroundColor: palette.surfaceElevated, borderColor: palette.border }]}
          >
            <BackArrowIcon size={18} color={palette.text} rtl={isRTL} />
          </AnimatedPressable>
          <SonixCrystalLogo size={26} />
          <View style={{ flexShrink: 1 }}>
            <Text style={[styles.title, { color: palette.text }]} numberOfLines={1}>
              {title}
            </Text>
            {subtitle && (
              <Text style={{ color: palette.primary, fontSize: 11, fontWeight: '700' }} numberOfLines={1}>
                {subtitle}
              </Text>
            )}
          </View>
        </View>

        <View style={[styles.rightGroup, isRTL && { flexDirection: 'row-reverse' }]}>
          {isWebWideScreen && !showMobileFrame && (
            <View
              style={[
                styles.inlineViewportToggle,
                { backgroundColor: palette.surfaceElevated, borderColor: palette.border },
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
          {headerRight}
          {showSettingsButton && (
            <AnimatedPressable
              onPress={() => router.push('/settings')}
              haptic
              style={[styles.backBtn, { backgroundColor: palette.surfaceElevated, borderColor: palette.primary }]}
              accessibilityLabel="Settings"
            >
              <SettingsGearIcon size={18} color={palette.primary} />
            </AnimatedPressable>
          )}
        </View>
      </View>

      <Animated.View
        style={{
          flex: 1,
          paddingBottom: Platform.OS === 'web' ? 0 : Math.max(insets.bottom, 10),
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
        }}
      >
        {children}
      </Animated.View>
      <AddToPlaylistModal />
    </View>
  );

  if (isWebWideScreen) {
    return (
      <View style={[styles.outerStage, { backgroundColor: palette.isDark ? '#03040A' : '#DDE3F0' }]}>
        {showMobileFrame && (
          <View
            style={[
              styles.viewportToggleBar,
              { backgroundColor: palette.surfaceElevated, borderColor: palette.border },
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
          <View style={[styles.phoneFrame, { borderColor: palette.border, shadowColor: palette.primary }]}>
            {body}
          </View>
        ) : (
          <View style={{ width: '100%', height: '100%', flex: 1 }}>{body}</View>
        )}
      </View>
    );
  }

  return body;
}

const styles = StyleSheet.create({
  outerStage: {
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
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 11,
    borderBottomWidth: 1,
    gap: 8,
  },
  leftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    flex: 1,
  },
  rightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16.5,
    fontWeight: '900',
  },
});
