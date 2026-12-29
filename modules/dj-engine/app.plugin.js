const { withAndroidManifest } = require('@expo/config-plugins');

/**
 * Expo Config Plugin: Low-Latency Oboe / AAudio DJ Engine Metadata
 */
module.exports = function withDjEngine(config) {
  return withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults.manifest;
    manifest['uses-feature'] = manifest['uses-feature'] || [];
    const hasLowLatency = manifest['uses-feature'].some(
      (f) => f.$?.['android:name'] === 'android.hardware.audio.low_latency'
    );
    if (!hasLowLatency) {
      manifest['uses-feature'].push({
        $: {
          'android:name': 'android.hardware.audio.low_latency',
          'android:required': 'false',
        },
      });
    }
    return mod;
  });
};
