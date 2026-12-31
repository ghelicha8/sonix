import { ExpoConfig, ConfigContext } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Sonix',
  slug: 'sonix',
  scheme: 'sonix',
  version: '2.3.1',
  orientation: 'default',
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'com.sonix.godmode',
  },
  android: {
    package: 'com.sonix.godmode',
    versionCode: 5,
    predictiveBackGestureEnabled: true,
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      monochromeImage: './assets/monochrome-icon.png',
      backgroundColor: '#070812',
    },
    permissions: [
      'INTERNET',
      'ACCESS_NETWORK_STATE',
      'ACCESS_WIFI_STATE',
      'CHANGE_WIFI_MULTICAST_STATE',
      'FOREGROUND_SERVICE',
      'FOREGROUND_SERVICE_MEDIA_PLAYBACK',
      'FOREGROUND_SERVICE_SPECIAL_USE',
      'READ_MEDIA_AUDIO',
      'READ_EXTERNAL_STORAGE',
      'WRITE_EXTERNAL_STORAGE',
      'REQUEST_INSTALL_PACKAGES',
      'WAKE_LOCK',
      'MODIFY_AUDIO_SETTINGS',
      'RECORD_AUDIO',
      'POST_NOTIFICATIONS',
      'ACCESS_COARSE_LOCATION',
    ],
  },
  web: {
    bundler: 'metro',
    output: 'single',
    favicon: './assets/favicon.png',
  },
  plugins: [
    ['expo-router', { asyncRoutes: false }],
    'expo-audio',
    'expo-sqlite',
    'expo-sharing',
    'expo-web-browser',
    'expo-notifications',
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'Allow Sonix to detect your country for location-first search ranking and regional AI Mixes.',
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: 'Allow Sonix to pick custom playlist cover images.',
      },
    ],
    [
      'react-native-video',
      {
        enableAndroidPictureInPicture: true,
        enableNotificationControls: false,
      },
    ],
    [
      'expo-media-library',
      {
        photosPermission: 'Allow Sonix to pick cover artwork for playlists and stories.',
        savePhotosPermission: 'Allow Sonix to save generated Story & Sticker PNGs.',
        isAccessMediaLocationEnabled: true,
      },
    ],
    './modules/note-shield/app.plugin.js',
    './modules/audio-dsp/app.plugin.js',
    './modules/dj-engine/app.plugin.js',
    './modules/video-pip/app.plugin.js',
    './modules/local-network/app.plugin.js',
    './modules/system-hooks/app.plugin.js',
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    edition: 'Sonix • Real v2.3.1',
    androidMinSdk: 24,
    androidTargetSdk: 36,
  },
});
