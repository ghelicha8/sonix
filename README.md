# Sonix — God-Mode (Real v2.2.0 Production Release)

> **Download Final Android APK (Real v2.2.0 — Signed with Persistent Release Keystore):** [Sonix-v2.2.0-real.apk](https://github.com/ghelicha8/sonix/raw/main/releases/Sonix-v2.2.0-real.apk) (`53 MB` • `com.sonix.godmode` • `versionCode 3` • `arm64-v8a` + `armeabi-v7a` • Android 7.0–16 / API 24–36 • Native `expo-sqlite`, `expo-audio`, `expo-application`, `expo-intent-launcher`, `expo-media-library`, `expo-file-system`, `expo-clipboard`, `expo-sharing`, `expo-auth-session`, `react-native-view-shot`, `react-native-webview`)
>
> **APK SHA-256:** `da358b8b350b974f5282293f7bc678c8a80474cc866961709a7a80797e7c354b`
> **Release Signing Cert SHA-256 (`CN=Sonix God-Mode`):** `a4ce4ff68f54be1d649bfb55c59084e9310767068775bed33e35e7a4cb85079a` *(persistent key for seamless in-place GitHub updates with zero uninstall & zero SQLite data loss)*

Cross-platform Expo (React Native + Web + Android) zero-mock music, podcast, synced lyrics & karaoke, Telegram audio, Instagram Reels discovery, DJ, proxy, and visual studio featuring:

- **In-App GitHub Auto-Updater (`src/features/updater/githubUpdater.ts` & `Settings → G. About & App Updates`):** Queries `GET https://api.github.com/repos/ghelicha8/sonix/releases/latest`, compares semver against installed version, displays changelog + APK size, downloads in-app with live `0%–100%` + MB progress + Cancel/Retry, and launches Android's Package Installer via `FileProvider` (`REQUEST_INSTALL_PACKAGES`) for seamless **in-place upgrades** with zero uninstall and zero data loss.
- **Telegram Music Auto-Detector & Direct Open-With / Share (`src/features/library-storage/telegramScanner.ts`):** Auto-scans Android Telegram audio folders (`/Download/Telegram`, `/Music/Telegram`, `/Telegram/Telegram Audio`), includes an Android 11–16 **Storage Access Framework (`SAF`)** 1-tap private folder helper, dedicated **`Telegram`** filter pill in `Library`, and `ACTION_VIEW` / `ACTION_SEND` `audio/*` manifest intent-filters so tapping or sharing any audio/voice note from Telegram or WhatsApp plays immediately in Sonix.
- **Instagram Trending / Reels Hits & Reels Audio Grabber (`src/features/aggregator/instagramTrending.ts`):** Live **`Instagram Trending / Reels Hits`** carousel on `Home`, **`Reels / Trending`** filter pill in `Search`, and upgraded **Instagram Reel / TikTok Link Audio Grabber** that resolves metadata and auto-matches the full studio track across SoundCloud/Spotify/YouTube Music.
- **Full Sing-Along, Karaoke & 4-Language Lyrics Translation (`app/lyrics.tsx`):** Strictly opened from `Now Playing → Lyrics` with zero language-picker clutter; auto-scrolling LRCLIB synced lyrics + Tap-Line Seek + Dual-Line (`EN/FA/AR/ZH`) + Pinyin/Romanization + **Vocal Remover / Karaoke Slider** + **Live Vocal Pitch Coach** + **Shadowing `0.75x` Line Repeat** + Tap-to-Translate Word + Personal Vocabulary Deck with **1-tap audio phrase replay** + Quote Vault + Floating Lyrics.
- **100% 10-Module Audit Complete:** Zero fake tracks (`0` mock hits), zero UI emojis (`100%` vector SVG icons), real SQLite Custom Playlists/Following/Downloads/Bookmarks, 8 UI Design Styles + 9 Color Themes + Dynamic Cover Theme, Player Car/StandBy/Pocket Lock/Cinema Aspect/Bookmarks/Queue Reorder, Audiophile Audio Lab DSP (10-band EQ, A/B Bypass, Acoustic Spaces, Binaural `432Hz/528Hz`, Slowed+Reverb, 8D, A-B Loop, L/R Balance, Chords, Live Metronome, Chromatic Tuner), 4-Stem DJ Studio + 8 Hot Cues + Build-Up→Drop + AI Mashup, Podcasts AI Summary & Flashcards, AI Context Mixes/Time Machine/Trip Playlist/Smart Splitter/Wrapped DNA, Pomodoro + Fade-In Alarm + Wi-Fi Remote, and Note Shield `amirmahdi73/proxy-migration` + 1-Tap Proxy Pack QR + 3s Quality Gate.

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
