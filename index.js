import { Platform } from 'react-native';

if (Platform.OS !== 'web') {
  // Register Android/iOS background MediaSession & Lock-Screen PlaybackService before Expo Router mounts
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { registerSonixPlaybackService } = require('./src/services/trackPlayerService');
  registerSonixPlaybackService();
}

import 'expo-router/entry';
