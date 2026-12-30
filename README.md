# Sonix — God-Mode (v2.1.0 Production Release)

> **Download Final Android APK (v2.1.0):** [Sonix-v2.1.0-final.apk](https://github.com/ghelicha8/sonix/raw/main/releases/Sonix-v2.1.0-final.apk) (`48.6 MB` • `com.sonix.godmode` • `arm64-v8a` + `armeabi-v7a` • Android 7.0–16 / API 24–36 • Native `expo-audio` + `react-native-webview`)
>
> **SHA-256:** `64a263681b3ced9260b8be7d98fe57fcf109c9de1a529b4eb4d23a36478c0559`

Cross-platform Expo (React Native + Web + Android) production music, podcast, synced lyrics, DJ, proxy, and visual studio featuring:

- **Live 4-Platform Integration (`src/services/platformAdapters.ts`):** Real-time search, metadata, album art, and playback across **YouTube Music** (Piped API + oEmbed + interactive embed), **Spotify** (real Web API Bearer search + open catalog previews + Spotify embed), **SoundCloud** (oEmbed Widget + full-length Audius MP3 audio streams), and **Castbox** (live podcast search + real RSS XML episode streaming), plus real synced `.lrc` lyrics via **LRCLIB** and live multi-language translation.
- **Native Dual-Platform Audio & Embed Engine (`src/services/audioEngine.ts`, `src/components/player/EmbeddedPlatformPlayer.tsx`):** Native `expo-audio` playback + `react-native-webview` platform embeds on Android/iOS, and HTML5 Audio + Web Audio API 10-band `BiquadFilterNode` DSP EQ + real-time FFT analyzer on Web.
- **Live Note Shield Proxies (`src/services/noteShieldService.ts`):** Fetches live VLESS / VMess / Trojan / Shadowsocks / Hysteria2 relays from verified GitHub feeds + supports importing custom subscription URLs or raw URIs, FIPS 180-4 SHA-256 deduplication, real TCP/HTTP latency probing, instant single-tap drawer open, long-press emergency relay switching, and 1-tap export to Android VPN clients (`v2rayng://`, `hiddify://`, `sing-box://`).
- **100% Custom Graphical Vector SVG Icons & Single-Tap UX:** Zero UI emojis anywhere in the codebase (enforced by automated `verify:core` audit) and instant first-tap response across every button, tab, card, and modal (`AnimatedPressable`).
- **Strict 5-Tab Musical-Note Architecture:** `Home`, `Artists`, centered glowing `Search`, `Lyrics` (clean synced view with tap-line seek & tap-word translate), and `Library` — plus persistent Top Header Bar (`3D Crystal Logo`, `Note Shield` with live ping, `Notification Bell`, `Settings Gear`) and Floating Mini-Player.
- **8 Switchable Structural UI Design Systems (`src/theme/uiStyles.ts`):** `Glassmorphism`, `Claymorphism`, `Neumorphism`, `Skeuomorphism`, `Skeuomorphic Hardware`, `Neo-Brutalism`, `Plasma Glow`, and `Hand-drawn Sketch`.
- **9 Artistic Color Themes + Full-App Dynamic Cover Theme (`src/theme/coverThemeEngine.ts`):** Live cover-art color extraction with smooth color morphing and automatic WCAG AA (`>= 4.5:1`) contrast clamping.
- **8 Dedicated Modals & Studios:** `Player` (Audio/Video + YouTube/SoundCloud/Spotify Embeds + PiP), `Audio Lab DSP` (10-band EQ), `Sonix DJ Studio` (spinning vinyl decks, waveforms, 16 sampler pads, XY filter pad), `Story / Reel Studio` (Canvas PNG + transparent sticker + MediaRecorder WebM with QR watermark), `Note Shield`, `AR Visualizer`, `AI & Social + Android Sync`, and `Power Utilities`.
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
