export type WindowSizeClass = 'compact' | 'medium' | 'expanded';
export type AndroidFormFactor =
  | 'phone'
  | 'foldable-unfolded'
  | 'foldable-flex-tabletop'
  | 'tablet-dex'
  | 'android-tv'
  | 'android-auto'
  | 'wear-os';

export type AndroidGpuTier = 'flagship-120hz-api31+' | 'balanced-60hz-api26-30' | 'battery-saver';

export interface AndroidAdaptiveProfile {
  width: number;
  height: number;
  windowSizeClass: WindowSizeClass;
  formFactor: AndroidFormFactor;
  gpuTier: AndroidGpuTier;
  allowRealtimeBlur: boolean;
  targetFps: 60 | 90 | 120;
  useNavigationRail: boolean;
  useSplitPane: boolean;
  djDeckCount: 2 | 4;
  isFlexTabletop: boolean;
  isLeanbackTv: boolean;
  gridColumns: number;
  androidApiLevel: number;
}

export function computeAndroidFormFactor(params: {
  width: number;
  height: number;
  batterySaver?: boolean;
  platformOS?: string;
  androidApiLevel?: number;
  forcePreviewMode?: 'mobile' | 'desktop';
  simulatedPosture?: 'normal' | 'flex-tabletop' | 'tv-leanback';
}): AndroidAdaptiveProfile {
  const {
    width,
    height,
    batterySaver = false,
    platformOS = 'android',
    androidApiLevel = 35,
    forcePreviewMode,
    simulatedPosture = 'normal',
  } = params;

  const effectiveWidth =
    platformOS === 'web' && forcePreviewMode === 'mobile' ? Math.min(width, 412) : width;

  const windowSizeClass: WindowSizeClass =
    effectiveWidth < 600 ? 'compact' : effectiveWidth < 840 ? 'medium' : 'expanded';

  let formFactor: AndroidFormFactor = 'phone';
  if (
    simulatedPosture === 'tv-leanback' ||
    (effectiveWidth >= 1440 && height >= 800 && effectiveWidth / height >= 1.7)
  ) {
    formFactor = 'android-tv';
  } else if (simulatedPosture === 'flex-tabletop') {
    formFactor = 'foldable-flex-tabletop';
  } else if (effectiveWidth < 320 && height < 320) {
    formFactor = 'wear-os';
  } else if (windowSizeClass === 'medium') {
    formFactor = Math.abs(effectiveWidth - height) < 180 ? 'foldable-unfolded' : 'tablet-dex';
  } else if (windowSizeClass === 'expanded') {
    formFactor = 'tablet-dex';
  }

  let gpuTier: AndroidGpuTier = 'flagship-120hz-api31+';
  if (batterySaver) {
    gpuTier = 'battery-saver';
  } else if (platformOS === 'android' && androidApiLevel < 31) {
    gpuTier = 'balanced-60hz-api26-30';
  }

  const allowRealtimeBlur = gpuTier === 'flagship-120hz-api31+';
  const targetFps: 60 | 90 | 120 = gpuTier === 'flagship-120hz-api31+' ? 120 : 60;

  const useNavigationRail = windowSizeClass !== 'compact';
  const useSplitPane =
    windowSizeClass === 'expanded' ||
    formFactor === 'foldable-unfolded' ||
    formFactor === 'tablet-dex';

  const djDeckCount: 2 | 4 =
    windowSizeClass === 'expanded' || formFactor === 'foldable-unfolded' ? 4 : 2;

  const gridColumns =
    windowSizeClass === 'compact' ? 2 : windowSizeClass === 'medium' ? 3 : 4;

  return {
    width: effectiveWidth,
    height,
    windowSizeClass,
    formFactor,
    gpuTier,
    allowRealtimeBlur,
    targetFps,
    useNavigationRail,
    useSplitPane,
    djDeckCount,
    isFlexTabletop: formFactor === 'foldable-flex-tabletop',
    isLeanbackTv: formFactor === 'android-tv',
    gridColumns,
    androidApiLevel,
  };
}
