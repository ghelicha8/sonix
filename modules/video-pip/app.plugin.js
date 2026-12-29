const { withAndroidManifest } = require('@expo/config-plugins');

/**
 * Expo Config Plugin: Android Resizable Picture-in-Picture (PiP) & Foldable Multi-Window Support
 */
module.exports = function withVideoPip(config) {
  return withAndroidManifest(config, (mod) => {
    const app = mod.modResults.manifest.application?.[0];
    const mainActivity = app?.activity?.find(
      (a) => a.$?.['android:name'] === '.MainActivity'
    );
    if (mainActivity) {
      mainActivity.$['android:supportsPictureInPicture'] = 'true';
      mainActivity.$['android:resizeableActivity'] = 'true';
      const existingCfg = mainActivity.$['android:configChanges'] || '';
      const needed = ['screenSize', 'smallestScreenSize', 'screenLayout', 'orientation'];
      const merged = Array.from(
        new Set([...existingCfg.split('|').filter(Boolean), ...needed])
      ).join('|');
      mainActivity.$['android:configChanges'] = merged;
    }
    return mod;
  });
};
