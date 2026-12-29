# Sonix — God-Mode (v2.0.0)

> **Download Final Android APK (v2.0.0):** [Sonix-v2.0.0-final.apk](https://github.com/ghelicha8/sonix/raw/main/releases/Sonix-v2.0.0-final.apk) (`47 MB` • `com.sonix.godmode` • `arm64-v8a` + `armeabi-v7a` • Android 7.0–16 / API 24–36)

Cross-platform Expo (React Native + Web + Android) music, podcast, lyrics, DJ & visual studio featuring:

- **Strict 5-Tab Musical-Note Architecture:** `Home`, `Artists`, centered glowing `Search`, `Lyrics` (clean synced view with tap-line seek & tap-word translate), and `Library` — plus persistent Top Header Bar (`3D Crystal Logo`, `Note Shield` with live ping & double-tap emergency switch, `Notification Bell`, `Settings Gear`) and Floating Mini-Player.
- **8 Switchable Structural UI Design Systems (`src/theme/uiStyles.ts`):** `Glassmorphism`, `Claymorphism`, `Neumorphism`, `Skeuomorphism`, `Skeuomorphic Hardware`, `Neo-Brutalism`, `Plasma Glow`, and `Hand-drawn Sketch`.
- **9 Artistic Color Themes + Full-App Dynamic Cover Theme (`src/theme/coverThemeEngine.ts`):** Live cover-art color extraction with smooth color morphing and automatic WCAG AA (`>= 4.5:1`) contrast clamping.
- **8 Dedicated Modals & Studios:** `Player` (Audio/Video + YouTube IFrame + PiP), `Audio Lab DSP` (10-band Web Audio Biquad EQ), `Sonix DJ Studio` (spinning vinyl decks, waveforms, 16 sampler pads, XY filter pad), `Story / Reel Studio` (Canvas PNG + transparent sticker + MediaRecorder WebM with QR watermark), `Note Shield` (live GitHub `proxy-migration` sync + FIPS 180-4 SHA-256 deduplication), `AR Visualizer` (3D crystal musical notes Canvas), `AI & Social + Android Sync`, and `Power Utilities`.
- **Android-First Adaptive Engine & 6 Config Plugins:** `WindowSizeClass` (Phones, Foldables/Flex Tabletop, Tablets/DeX, Android TV Leanback, Wear OS), API 26–36 GPU tiering, Android 13+ Monochrome Adaptive Icon, Predictive Back, and native Kotlin modules under `modules/`.

## Quick Start

```bash
npm install
npm run typecheck
npm run verify:core
npm run export:web
npm run prebuild:android
```

## Build Final Android Release APK

```bash
cd android
./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a,armeabi-v7a
```

Output APK: `android/app/build/outputs/apk/release/app-release.apk`
