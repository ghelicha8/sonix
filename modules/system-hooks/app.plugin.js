const { withAndroidManifest, withProjectBuildGradle } = require('@expo/config-plugins');

const WORKLETS_COMPAT_MARKER = '// [Sonix] expo-modules-core + react-native-worklets 0.15 CMake compat';
const WORKLETS_COMPAT_BLOCK = `
${WORKLETS_COMPAT_MARKER}
subprojects { sub ->
  if (sub.name in ["expo-modules-core", "react-native-gesture-handler"]) {
    sub.plugins.withId("com.android.library") {
      def compatFile = new File(rootProject.layout.buildDirectory.asFile.get(), "sonix-worklets-compat.cmake")
      compatFile.parentFile.mkdirs()
      compatFile.text = 'add_compile_definitions(WORKLETS_STABLE_API_TARGET="0.15.0")\\n'
      sub.android.defaultConfig.externalNativeBuild.cmake.arguments "-DCMAKE_PROJECT_INCLUDE=\${compatFile.absolutePath}"
    }
  }
}
`;

/**
 * Expo Config Plugin: Android System Hooks (Android TV Leanback, Android Auto, Wear OS,
 * Predictive Back, and Expo SDK 58 + react-native-worklets 0.15 CMake compatibility).
 */
module.exports = function withSystemHooks(config) {
  config = withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults.manifest;
    const app = manifest.application?.[0];
    if (!app) return mod;

    manifest['uses-feature'] = manifest['uses-feature'] || [];
    const addFeature = (name) => {
      if (!manifest['uses-feature'].some((f) => f.$?.['android:name'] === name)) {
        manifest['uses-feature'].push({
          $: { 'android:name': name, 'android:required': 'false' },
        });
      }
    };
    addFeature('android.software.leanback');
    addFeature('android.hardware.touchscreen');

    app['meta-data'] = app['meta-data'] || [];
    const addMeta = (name, value) => {
      if (!app['meta-data'].some((m) => m.$?.['android:name'] === name)) {
        app['meta-data'].push({ $: { 'android:name': name, 'android:value': value } });
      }
    };
    addMeta('com.sonix.ANDROID_AUTO_MEDIA_TREE', 'enabled');
    addMeta('com.sonix.WEAR_OS_STEP_BPM_BRIDGE', 'enabled');
    addMeta('com.sonix.FOLDABLE_FLEX_ENGINE', 'enabled');

    return mod;
  });

  config = withProjectBuildGradle(config, (mod) => {
    if (!mod.modResults.contents.includes(WORKLETS_COMPAT_MARKER)) {
      mod.modResults.contents += `\n${WORKLETS_COMPAT_BLOCK}\n`;
    }
    return mod;
  });

  return config;
};
