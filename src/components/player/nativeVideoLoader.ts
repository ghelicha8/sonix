import type React from 'react';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getNativeVideoComponent(): React.ComponentType<any> | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('react-native-video');
    return mod.default || mod.Video || null;
  } catch {
    return null;
  }
}
