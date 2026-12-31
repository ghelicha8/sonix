const fs = require('fs');
const path = require('path');
const {
  withAndroidManifest,
  withAppBuildGradle,
  withDangerousMod,
  withProjectBuildGradle,
} = require('@expo/config-plugins');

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
  sub.tasks.withType(org.jetbrains.kotlin.gradle.tasks.KotlinCompile).configureEach {
    compilerOptions {
      jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17)
    }
  }
}
`;

const FILE_PATHS_XML = `<?xml version="1.0" encoding="utf-8"?>
<paths xmlns:android="http://schemas.android.com/apk/res/android">
    <cache-path name="sonix_cache" path="." />
    <files-path name="sonix_files" path="." />
    <external-path name="sonix_external" path="." />
    <external-files-path name="sonix_external_files" path="." />
</paths>
`;

/**
 * Expo Config Plugin: Android System Hooks
 * 1. Persistent Release Signing Keystore (`sonix-release.keystore`) for seamless in-place updates (no uninstall, zero data loss).
 * 2. In-App Updater `REQUEST_INSTALL_PACKAGES` permission + `FileProvider` (`res/xml/file_paths.xml`).
 * 3. Direct "Open With / Share to Sonix" (`ACTION_VIEW` & `ACTION_SEND` for `audio/*`) from Telegram & WhatsApp.
 * 4. Android TV Leanback, Android Auto, Wear OS, Foldable Flex metadata, and Worklets 0.15 CMake compat.
 */
module.exports = function withSystemHooks(config) {
  // 1. Copy persistent keystore + create res/xml/file_paths.xml on every prebuild
  config = withDangerousMod(config, [
    'android',
    async (mod) => {
      const projectRoot = mod.modRequest.projectRoot;
      const androidRoot = mod.modRequest.platformProjectRoot;

      const xmlDir = path.join(androidRoot, 'app', 'src', 'main', 'res', 'xml');
      fs.mkdirSync(xmlDir, { recursive: true });
      fs.writeFileSync(path.join(xmlDir, 'file_paths.xml'), FILE_PATHS_XML, 'utf8');

      const srcKeystore = path.join(projectRoot, 'android-signing', 'sonix-release.keystore');
      const dstKeystore = path.join(androidRoot, 'app', 'sonix-release.keystore');
      if (fs.existsSync(srcKeystore)) {
        fs.copyFileSync(srcKeystore, dstKeystore);
      }

      // Patch react-native-track-player@4.1.2 for RN 0.88 Bridgeless + Kotlin 2 + Android 14-16 FGS type
      const tpRoot = path.join(projectRoot, 'node_modules', 'react-native-track-player', 'android');
      const tpModuleKt = path.join(
        tpRoot,
        'src',
        'main',
        'java',
        'com',
        'doublesymmetry',
        'trackplayer',
        'module',
        'MusicModule.kt'
      );
      if (fs.existsSync(tpModuleKt)) {
        let src = fs.readFileSync(tpModuleKt, 'utf8');
        src = src.replace(
          'Arguments.fromBundle(musicService.tracks[index].originalItem)',
          'Arguments.fromBundle(musicService.tracks[index].originalItem ?: Bundle())'
        );
        src = src.replace(
          'musicService.tracks[musicService.getCurrentTrackIndex()].originalItem',
          'musicService.tracks[musicService.getCurrentTrackIndex()].originalItem ?: Bundle()'
        );
        fs.writeFileSync(tpModuleKt, src, 'utf8');
      }

      const tpServiceKt = path.join(
        tpRoot,
        'src',
        'main',
        'java',
        'com',
        'doublesymmetry',
        'trackplayer',
        'service',
        'MusicService.kt'
      );
      if (fs.existsSync(tpServiceKt)) {
        let src = fs.readFileSync(tpServiceKt, 'utf8');
        src = src.replace(/reactNativeHost\.reactInstanceManager\.currentReactContext/g, 'reactContext');
        src = src.replace(
          'startForeground(EMPTY_NOTIFICATION_ID, notification)',
          'if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) { startForeground(EMPTY_NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK) } else { startForeground(EMPTY_NOTIFICATION_ID, notification) }'
        );
        fs.writeFileSync(tpServiceKt, src, 'utf8');
      }

      const tpGradle = path.join(tpRoot, 'build.gradle');
      if (fs.existsSync(tpGradle)) {
        let src = fs.readFileSync(tpGradle, 'utf8');
        src = src.replace(/JavaVersion\.VERSION_1_8/g, 'JavaVersion.VERSION_17');
        fs.writeFileSync(tpGradle, src, 'utf8');
      }

      return mod;
    },
  ]);

  // 2. Wire persistent `signingConfigs.release` in android/app/build.gradle when keystore is present
  config = withAppBuildGradle(config, (mod) => {
    const projectRoot = mod.modRequest.projectRoot;
    const srcKeystore = path.join(projectRoot, 'android-signing', 'sonix-release.keystore');
    let contents = mod.modResults.contents;
    if (fs.existsSync(srcKeystore) && !contents.includes('sonix-release.keystore')) {
      const releaseSigningBlock = `
        release {
            storeFile file('sonix-release.keystore')
            storePassword System.getenv('SONIX_KEYSTORE_PASSWORD') ?: 'sonixGodMode2026'
            keyAlias System.getenv('SONIX_KEY_ALIAS') ?: 'sonix-release'
            keyPassword System.getenv('SONIX_KEY_PASSWORD') ?: 'sonixGodMode2026'
        }`;

      contents = contents.replace(
        /(signingConfigs\s*\{[\s\S]*?debug\s*\{[\s\S]*?\})/,
        `$1${releaseSigningBlock}`
      );
      contents = contents.replace(
        /(buildTypes\s*\{[\s\S]*?\brelease\s*\{[\s\S]*?signingConfig\s+)signingConfigs\.debug/,
        '$1signingConfigs.release'
      );
      mod.modResults.contents = contents;
    }
    return mod;
  });

  // 3. Configure AndroidManifest.xml: REQUEST_INSTALL_PACKAGES, READ_EXTERNAL_STORAGE maxSdkVersion=32, FileProvider, Telegram/WhatsApp audio/* intent-filters
  config = withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults.manifest;
    const app = manifest.application?.[0];
    if (!app) return mod;

    manifest['uses-permission'] = manifest['uses-permission'] || [];
    const addPerm = (name, extraAttrs = {}) => {
      const existing = manifest['uses-permission'].find((p) => p.$?.['android:name'] === name);
      if (existing) {
        Object.assign(existing.$, extraAttrs);
      } else {
        manifest['uses-permission'].push({ $: { 'android:name': name, ...extraAttrs } });
      }
    };
    addPerm('android.permission.REQUEST_INSTALL_PACKAGES');
    addPerm('android.permission.READ_MEDIA_AUDIO');
    addPerm('android.permission.READ_EXTERNAL_STORAGE', { 'android:maxSdkVersion': '32' });
    addPerm('android.permission.POST_NOTIFICATIONS');
    addPerm('android.permission.FOREGROUND_SERVICE');
    addPerm('android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK');
    addPerm('android.permission.FOREGROUND_SERVICE_SPECIAL_USE');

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

    // Dedicated FileProvider for In-App APK Package Installer
    app.provider = app.provider || [];
    const fpAuth = '${applicationId}.sonix.fileprovider';
    if (!app.provider.some((p) => p.$?.['android:authorities'] === fpAuth)) {
      app.provider.push({
        $: {
          'android:name': 'androidx.core.content.FileProvider',
          'android:authorities': fpAuth,
          'android:exported': 'false',
          'android:grantUriPermissions': 'true',
        },
        'meta-data': [
          {
            $: {
              'android:name': 'android.support.FILE_PROVIDER_PATHS',
              'android:resource': '@xml/file_paths',
            },
          },
        ],
      });
    }

    // Register ACTION_VIEW & ACTION_SEND audio/* intent-filters on MainActivity (Telegram / WhatsApp Open-With & Share)
    const mainActivity = (app.activity || []).find(
      (act) =>
        act.$?.['android:name'] === '.MainActivity' ||
        String(act.$?.['android:name'] || '').endsWith('.MainActivity')
    );
    if (mainActivity) {
      mainActivity['intent-filter'] = mainActivity['intent-filter'] || [];
      const hasAudioView = mainActivity['intent-filter'].some(
        (f) =>
          (f.action || []).some((a) => a.$?.['android:name'] === 'android.intent.action.VIEW') &&
          (f.data || []).some((d) => d.$?.['android:mimeType'] === 'audio/*')
      );
      if (!hasAudioView) {
        mainActivity['intent-filter'].push({
          action: [{ $: { 'android:name': 'android.intent.action.VIEW' } }],
          category: [
            { $: { 'android:name': 'android.intent.category.DEFAULT' } },
            { $: { 'android:name': 'android.intent.category.BROWSABLE' } },
          ],
          data: [
            { $: { 'android:scheme': 'content', 'android:mimeType': 'audio/*' } },
            { $: { 'android:scheme': 'file', 'android:mimeType': 'audio/*' } },
          ],
        });
      }

      const hasAudioSend = mainActivity['intent-filter'].some(
        (f) =>
          (f.action || []).some((a) => a.$?.['android:name'] === 'android.intent.action.SEND') &&
          (f.data || []).some((d) => d.$?.['android:mimeType'] === 'audio/*')
      );
      if (!hasAudioSend) {
        mainActivity['intent-filter'].push({
          action: [{ $: { 'android:name': 'android.intent.action.SEND' } }],
          category: [{ $: { 'android:name': 'android.intent.category.DEFAULT' } }],
          data: [{ $: { 'android:mimeType': 'audio/*' } }],
        });
      }
    }

    return mod;
  });

  // 4. Worklets 0.15 CMake compatibility
  config = withProjectBuildGradle(config, (mod) => {
    if (!mod.modResults.contents.includes(WORKLETS_COMPAT_MARKER)) {
      mod.modResults.contents += `\n${WORKLETS_COMPAT_BLOCK}\n`;
    }
    return mod;
  });

  return config;
};
