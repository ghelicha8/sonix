import { ExpoConfig, ConfigContext } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Sonix',
  slug: 'sonix',
  scheme: 'sonix',
  version: '2.0.0',
  orientation: 'default',
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'com.sonix.godmode',
  },
  android: {
    package: 'com.sonix.godmode',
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
      'WAKE_LOCK',
      'MODIFY_AUDIO_SETTINGS',
      'RECORD_AUDIO',
      'POST_NOTIFICATIONS',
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
    edition: 'Sonix • God-Mode',
    androidMinSdk: 26,
    androidTargetSdk: 36,
  },
});
