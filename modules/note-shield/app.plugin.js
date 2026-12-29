const { withAndroidManifest } = require('@expo/config-plugins');

/**
 * Expo Config Plugin: Note Shield Android VPN / sing-box / Xray-core Service Registration
 */
module.exports = function withNoteShield(config) {
  return withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults.manifest;
    const app = manifest.application?.[0];
    if (!app) return mod;

    app.service = app.service || [];
    const exists = app.service.some(
      (s) => s.$?.['android:name'] === 'com.sonix.noteshield.NoteShieldVpnService'
    );
    if (!exists) {
      app.service.push({
        $: {
          'android:name': 'com.sonix.noteshield.NoteShieldVpnService',
          'android:permission': 'android.permission.BIND_VPN_SERVICE',
          'android:exported': 'false',
          'android:foregroundServiceType': 'connectedDevice',
        },
        'intent-filter': [
          {
            action: [{ $: { 'android:name': 'android.net.VpnService' } }],
          },
        ],
      });
    }
    return mod;
  });
};
