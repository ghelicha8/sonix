# Sonix — God-Mode (Real v2.3.1 Production Release)

> **Download Final Android APK (Real v2.3.1 — Persistent Release Signed for Seamless In-Place Upgrade):** [Sonix-v2.3.1-real.apk](https://github.com/ghelicha8/sonix/raw/main/releases/Sonix-v2.3.1-real.apk) (`46 MB` • `com.sonix.godmode` • `versionCode 5` • `arm64-v8a` • Android 7.0–16 / API 24–36 • Bundled `sing-box` `libbox.aar`, `react-native-track-player`, `react-native-video`, `react-native-image-colors`, `expo-sqlite`, `expo-location`, `expo-notifications`, `expo-image-picker`, `expo-media-library`)
>
> **APK SHA-256:** `f9b7df6a0f0be8ea1a10d1ca66aa9837afe421f181d370cc4f27b6bf76ec3c4c`
> **Release Signing Cert SHA-256 (`CN=Sonix God-Mode`):** `a4ce4ff68f54be1d649bfb55c59084e9310767068775bed33e35e7a4cb85079a` *(identical persistent key to v2.2.0 / v2.3.0 — installs cleanly in-place with zero uninstall & zero SQLite data loss)*

Cross-platform Expo (React Native + Web + Android) zero-mock music, podcast, synced lyrics & karaoke, Telegram audio, Instagram Reels discovery, per-app `sing-box` Note Shield VPN, DJ, and Multi-Style Theme Studio.

### What's New in Real v2.3.1 (V4 Production Fixes)
1. **Real Album Cover-Art Pixel Theme (`react-native-image-colors`):** Extracts actual dominant, vibrant, darkMuted, and accent colors from the playing song's cover image pixels via Android's native `Palette` API with smooth `450ms` transitions and WCAG AA (>= 4.5:1) enforcement — zero static platform color mapping.
2. **Real Android Media Notification, Lock Screen & Samsung Now Bar (`react-native-track-player`):** Native Android `MediaSession` & `FOREGROUND_SERVICE_MEDIA_PLAYBACK` playback service (`AppKilledPlaybackBehavior.ContinuePlayback`, `AndroidAudioContentType.Music`) with full Notification Shade, Lock Screen, Samsung Now Bar, Bluetooth, and Wear OS Play/Pause/Prev/Next/Seek controls.
3. **Automatic Phone & Telegram Audio Permissions + 2,000-Track Scanner:** Requests Android 13–16 `READ_MEDIA_AUDIO` + `POST_NOTIFICATIONS` (and `READ_EXTERNAL_STORAGE` with `maxSdkVersion="32"` for Android 7–12) on first launch, scans up to 2,000 local & Telegram tracks automatically, and provides a 1-tap **`Grant Telegram Private Folder`** SAF picker targeting `Android/data/org.telegram.messenger/files/Telegram/Telegram Audio`.
4. **True 4-Platform Parallel Search & Strict Artist Ownership Filter:** Searches Deezer, iTunes, SoundCloud v2, YouTube Music, Podcasts, and Local/Telegram in parallel with `strictMatchesArtist` filtering out unrelated artists/clickbait (`Ariana Grande`, `Polyphia`, `MrBeast`, `Att Di Jawani`, `Yaz`, `Phumelela`) and rendering real album covers on every row.
5. **Global Persistent Floating Mini-Player (`app/_layout.tsx`):** Persists across ALL screens including Artist Profile (`/artist/[id]`), hiding only on full-screen `/player`, `/dj-studio`, and `/ar-visualizer` with generous bottom clearance.
6. **Direct Native Video Playback (`react-native-video`) & 8-Second Failover Watchdog:** Streams direct resolved MP4/HLS video natively with `16:9` / `21:9` / `Fill` aspect modes and Android Picture-in-Picture (eliminating YouTube `Error 152 - 4`), crisp `<ActivityIndicator>` inside Play button, and automatic 8-second stream timeout failover across mirrors.
7. **Real Per-App Android `VpnService` Note Shield (`sing-box` `libbox.aar`):** Native Kotlin `NoteShieldVpnService` (`builder.addAllowedApplication(packageName)` split-tunnel for Sonix only, `FOREGROUND_SERVICE_TYPE_SPECIAL_USE`), `https://github.com/amirmahdi73/proxy-migration` as Primary Source #1 (with live failover), fixed manual `Add` button (multi-line URIs + Base64 subscriptions persisted in SQLite with SHA-256 deduplication), and honest `SHIELD CONNECTED` / `SHIELD STANDBY` state.
8. **Dedicated `My Playlists` Studio (`+ Create Playlist`):** Glowing `+ Create Playlist` modal in Library with custom cover image picker (`expo-image-picker`), gradient collage swatches, and a unified 3-tab `+ Add Songs` picker mixing `Device & Telegram`, `Online Search (4 Platforms)`, and `Favorites`, persisted in SQLite.
9. **Location-Aware Search Ranking & First-Launch 6 Regional AI Mixes (`expo-location` + Timezone/Locale):** Automatically detects country (with zero GPS deadlock), prioritizes local artists (`Yas`/`یاس` ranked #1 in Iran and for Persian queries), and generates 6 playable regional AI Mixes on first launch.
10. **5 Practical V4 Upgrades:** 1-tap `Source Switcher` (`YouTube` ↔ `SoundCloud` ↔ `Local`) preserving playback timestamp, swipe-right **`Play Next`** gesture with haptics + toast, Offline Smart Lyrics Pre-Fetcher for Local & Telegram songs, one-tap **`.sonixbackup`** Export & Restore, and a live **Network & Stream Health** diagnostic card in Settings.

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
./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a -Pexpo.useLegacyPackaging=true --no-daemon
```

Output APK: `android/app/build/outputs/apk/release/app-release.apk`
