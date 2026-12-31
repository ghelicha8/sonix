const fs = require('fs');
const path = require('path');
const {
  withAndroidManifest,
  withAppBuildGradle,
  withDangerousMod,
  withGradleProperties,
  withMainApplication,
} = require('@expo/config-plugins');

/**
 * Expo Config Plugin: Note Shield Production Android Per-App `sing-box` (`libbox.aar`) VpnService
 * 1. Copies `NoteShieldModule.kt` into `android/app/src/main/java/com/sonix/noteshield/`
 * 2. Copies `libbox.aar` into `android/app/libs/libbox.aar`
 * 3. Adds `implementation files('libs/libbox.aar')` to `android/app/build.gradle`
 * 4. Registers `NoteShieldPackage()` in `MainApplication.kt`
 * 5. Declares `NoteShieldVpnService` (`BIND_VPN_SERVICE`, `foregroundServiceType="specialUse"`) in `AndroidManifest.xml`
 */
module.exports = function withNoteShield(config) {
  config = withDangerousMod(config, [
    'android',
    async (mod) => {
      const projectRoot = mod.modRequest.projectRoot;
      const androidRoot = mod.modRequest.platformProjectRoot;

      const srcKt = path.join(
        projectRoot,
        'modules',
        'note-shield',
        'android',
        'src',
        'main',
        'java',
        'com',
        'sonix',
        'noteshield',
        'NoteShieldModule.kt'
      );
      const dstDir = path.join(androidRoot, 'app', 'src', 'main', 'java', 'com', 'sonix', 'noteshield');
      fs.mkdirSync(dstDir, { recursive: true });
      if (fs.existsSync(srcKt)) {
        fs.copyFileSync(srcKt, path.join(dstDir, 'NoteShieldModule.kt'));
      }

      const srcAar = path.join(projectRoot, 'modules', 'note-shield', 'android', 'libs', 'libbox.aar');
      const dstLibsDir = path.join(androidRoot, 'app', 'libs');
      fs.mkdirSync(dstLibsDir, { recursive: true });
      if (fs.existsSync(srcAar)) {
        fs.copyFileSync(srcAar, path.join(dstLibsDir, 'libbox.aar'));
      }

      return mod;
    },
  ]);

  config = withAppBuildGradle(config, (mod) => {
    let contents = mod.modResults.contents;
    if (!contents.includes("libs/libbox.aar")) {
      contents = contents.replace(
        /dependencies\s*\{/,
        `dependencies {\n    implementation files('libs/libbox.aar')`
      );
      mod.modResults.contents = contents;
    }
    return mod;
  });

  config = withMainApplication(config, (mod) => {
    let contents = mod.modResults.contents;
    if (!contents.includes('com.sonix.noteshield.NoteShieldPackage')) {
      contents = contents.replace(
        /(PackageList\(this\)\.packages\.apply\s*\{)/,
        `$1\n          add(com.sonix.noteshield.NoteShieldPackage())`
      );
      mod.modResults.contents = contents;
    }
    return mod;
  });

  config = withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults.manifest;
    const app = manifest.application?.[0];
    if (!app) return mod;

    app.service = app.service || [];
    const existing = app.service.find(
      (s) => s.$?.['android:name'] === 'com.sonix.noteshield.NoteShieldVpnService'
    );
    const serviceDef = {
      $: {
        'android:name': 'com.sonix.noteshield.NoteShieldVpnService',
        'android:permission': 'android.permission.BIND_VPN_SERVICE',
        'android:exported': 'false',
        'android:foregroundServiceType': 'specialUse',
      },
      property: [
        {
          $: {
            'android:name': 'android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE',
            'android:value': 'Per-app Note Shield VPN proxy tunnel for Sonix audio streaming',
          },
        },
      ],
      'intent-filter': [
        {
          action: [{ $: { 'android:name': 'android.net.VpnService' } }],
        },
      ],
    };

    if (existing) {
      Object.assign(existing, serviceDef);
    } else {
      app.service.push(serviceDef);
    }
    return mod;
  });

  config = withGradleProperties(config, (mod) => {
    const existing = mod.modResults.find(
      (item) => item.type === 'property' && item.key === 'expo.useLegacyPackaging'
    );
    if (existing && existing.type === 'property') {
      existing.value = 'true';
    } else {
      mod.modResults.push({
        type: 'property',
        key: 'expo.useLegacyPackaging',
        value: 'true',
      });
    }
    return mod;
  });

  return config;
};
