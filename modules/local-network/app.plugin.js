const { withAndroidManifest } = require('@expo/config-plugins');

/**
 * Expo Config Plugin: Zero-Server Local Network mDNS / Wi-Fi Pack Handoff Sync
 */
module.exports = function withLocalNetwork(config) {
  return withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults.manifest;
    const app = manifest.application?.[0];
    if (app) {
      app['meta-data'] = app['meta-data'] || [];
      const exists = app['meta-data'].some(
        (m) => m.$?.['android:name'] === 'com.sonix.LOCAL_MDNS_SERVICE'
      );
      if (!exists) {
        app['meta-data'].push({
          $: {
            'android:name': 'com.sonix.LOCAL_MDNS_SERVICE',
            'android:value': '_sonix-sync._tcp.',
          },
        });
      }
    }
    return mod;
  });
};
