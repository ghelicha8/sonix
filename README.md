# Sonix — God-Mode (Real v2.3.0 Production Release)

> **Download Final Android APK (Real v2.3.0 — Persistent Release Signed for Seamless In-Place Upgrade):** [Sonix-v2.3.0-real.apk](https://github.com/ghelicha8/sonix/raw/main/releases/Sonix-v2.3.0-real.apk) (`53 MB` • `com.sonix.godmode` • `versionCode 4` • `arm64-v8a` + `armeabi-v7a` • Android 7.0–16 / API 24–36 • Native `expo-sqlite`, `expo-audio`, `expo-application`, `expo-intent-launcher`, `expo-media-library`, `expo-file-system`, `expo-clipboard`, `expo-sharing`, `expo-auth-session`, `react-native-view-shot`, `react-native-webview`)
>
> **APK SHA-256:** `54950186e0a3cc9d1d03946fb324cf7315f35d7ef8f46940613d13036a926759`
> **Release Signing Cert SHA-256 (`CN=Sonix God-Mode`):** `a4ce4ff68f54be1d649bfb55c59084e9310767068775bed33e35e7a4cb85079a` *(identical persistent key to v2.2.0 — installs cleanly in-place with zero uninstall & zero SQLite data loss)*

Cross-platform Expo (React Native + Web + Android) zero-mock music, podcast, synced lyrics & karaoke, Telegram audio, Instagram Reels discovery, DJ, proxy, and Multi-Style Theme Studio featuring:

### What's New in Real v2.3.0
- **True Full-Length Audio Stream Resolver (`src/features/aggregator/fullStreamResolver.ts`):** Permanently eliminates 30-second iTunes/Spotify/Deezer preview freezing (`0:30 / 3:23`). Resolves full-length streams across YouTube InnerTube (`ANDROID_VR`/`IOS` + Piped/Invidious), SoundCloud v2 non-SNIP streams (with Desktop Chrome `client_id` discovery), and Audius full MP3 failover, keeping `previewUrl` strictly isolated for 15-second Hold-to-Preview.
- **Zero YouTube Error 153 (`src/components/player/EmbeddedPlatformPlayer.tsx` & `youtubeClient.ts`):** Prioritizes direct resolved `videoStreamUrl` in `Video / Live` mode and injects `baseUrl: 'https://www.youtube.com/'`, `Referer`, `origin=https://www.youtube.com`, `widget_referrer`, and Chrome Android UA on fallback embeds. Always defaults to Full-Length Audio Mode.
- **100% Real Audio Engine Callbacks (`src/services/audioEngine.ts` & `SonixStore.tsx`):** Completely deleted the fake `setInterval` silent clock fallback. Progress, buffering spinner (`ActivityIndicator`), duration, playback state, and inline errors with **1-Tap Auto-Heal Source** are bound 100% to real `expo-audio` `playbackStatusUpdate` and `HTMLAudioElement` events.
- **Multi-Platform Omnisearch & Complete Artist Discographies (`src/features/search-lyrics/omnisearch.ts`, `deezerClient.ts`, `app/artist/[id].tsx`):** Bidirectional Persian↔Finglish query expansion (`یاس`↔`Yas`, `شادمهر`↔`Shadmehr Aghili`, etc.), parallel search across Deezer + SoundCloud v2 + YouTube Music + Spotify + Podcasts + Local/Telegram, **Unified Top Artist Match Hero Card**, and complete 30–80+ track multi-platform artist discographies.
- **Real Podcasts, Honest Note Shield Proxies & Lyrics (`podcastClient.ts`, `githubFetcher.ts`, `lyricsClient.ts`):** Top 25 + Persian podcasts RSS streaming, ZERO fabricated proxy latencies (honest measured RTT or `Offline`), and `api.lyrics.ovh` fallback behind LRCLIB + 4-language offline translation.
- **Upgraded Telegram & Local Device Audio Scanner (`localMediaService.ts` & `library.tsx`):** Paginates up to 1,000 audio files via `MediaLibrary`, auto-tags `Download/Telegram` and `Music/Telegram` tracks as `telegram`, includes a 1-tap storage permission prompt + Android 11–16 SAF folder picker + `ACTION_VIEW` / `ACTION_SEND` `audio/*` intents.
- **Clean Uncluttered `Now Playing` + Dynamic Safe-Area Bottom Insets (`app/player.tsx` & `ModalShell.tsx`):** Single symmetrical 7-control Transport Row (`Shuffle | -5s | Prev | Play/Pause | Next | +5s | Repeat`), clean 5-icon Action Dock (`Lyrics | Audio Lab | Queue | Save | More`), sleek slide-up `More (⋯)` Bottom Sheet, and dynamic `useSafeAreaInsets()` bottom padding eliminating Samsung Android navigation-bar collisions.
- **Complete 3-Layer Multi-Style Theme Engine (`src/theme/uiStyles.ts`, `palettes.ts`, `ThemeContext.tsx`, `ThemePreviewCard.tsx`, `CustomPaletteEditor.tsx`):**
  - **8 Distinct Design Styles:** Minimalism, Cyberpunk, Neumorphism, Retro / Vintage, Gradient UI, Liquid UI, Dreamy / Fantasy, and Modern iOS — with style-aware SVG `AmbientBackground`.
  - **16 Predefined Semantic Palettes + Custom Color Palette Editor:** Midnight Black, Ocean Blue, Electric Purple, Cyber Neon, Sunset Orange, Rose Pink, Emerald Green, Champagne Gold, Lavender Dream, Arctic Ice, Cherry Red, Forest Green, Monochrome, Solar Yellow, Deep Burgundy, Aurora, plus full Custom Palette CRUD (create, edit, duplicate, delete) and Dynamic Cover Chameleon.
  - **Live Miniature App Preview & Effects/Typography Studio:** Interactive Home / Artists / Music List / Now Playing preview with Compare toggle, Dark / Light / System mode, Blur / Shadow / Corner Radius / Transparency sliders, Animation Intensity, and Typography controls.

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
