const { withAndroidManifest } = require('@expo/config-plugins');

/**
 * Expo Config Plugin: Audio DSP & Resilient Media Playback ForegroundService
 */
module.exports = function withAudioDsp(config) {
  return withAndroidManifest(config, (mod) => {
    const app = mod.modResults.manifest.application?.[0];
    if (!app) return mod;

    app.service = app.service || [];
    const exists = app.service.some(
      (s) => s.$?.['android:name'] === 'com.sonix.audiodsp.SonixMediaPlaybackService'
    );
    if (!exists) {
      app.service.push({
        $: {
          'android:name': 'com.sonix.audiodsp.SonixMediaPlaybackService',
          'android:exported': 'true',
          'android:foregroundServiceType': 'mediaPlayback',
        },
        'intent-filter': [
          {
            action: [{ $: { 'android:name': 'android.media.browse.MediaBrowserService' } }],
          },
        ],
      });
    }
    return mod;
  });
};
