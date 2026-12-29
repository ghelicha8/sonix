import { useMemo } from 'react';
import { Platform, useWindowDimensions } from 'react-native';
import {
  AndroidAdaptiveProfile,
  computeAndroidFormFactor,
} from './androidFormFactorCore';

export * from './androidFormFactorCore';

export function useAndroidFormFactor(options?: {
  batterySaver?: boolean;
  forcePreviewMode?: 'mobile' | 'desktop';
  simulatedPosture?: 'normal' | 'flex-tabletop' | 'tv-leanback';
}): AndroidAdaptiveProfile {
  const { width, height } = useWindowDimensions();
  const androidApiLevel =
    Platform.OS === 'android' && typeof Platform.Version === 'number'
      ? Platform.Version
      : 35;

  return useMemo(
    () =>
      computeAndroidFormFactor({
        width,
        height,
        batterySaver: options?.batterySaver,
        platformOS: Platform.OS,
        androidApiLevel,
        forcePreviewMode: options?.forcePreviewMode,
        simulatedPosture: options?.simulatedPosture,
      }),
    [
      width,
      height,
      options?.batterySaver,
      androidApiLevel,
      options?.forcePreviewMode,
      options?.simulatedPosture,
    ]
  );
}
