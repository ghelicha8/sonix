# Sonix — God-Mode (Real v2.1.0 Production Release)

> **Download Final Android APK (Real v2.1.0):** [Sonix-v2.1.0-real.apk](https://github.com/ghelicha8/sonix/raw/main/releases/Sonix-v2.1.0-real.apk) (`52.0 MB` • `com.sonix.godmode` • `versionCode 2` • `arm64-v8a` + `armeabi-v7a` • Android 7.0–16 / API 24–36 • Native `expo-sqlite`, `expo-audio`, `expo-media-library`, `expo-file-system`, `expo-clipboard`, `expo-sharing`, `expo-auth-session`, `react-native-view-shot`, `react-native-webview`)
>
> **SHA-256:** `4aa9983a1827c9e8ae7598f28e452d5fa919274fd6d10404074705e7652dc748`

Cross-platform Expo (React Native + Web + Android) zero-mock music, podcast, synced lyrics, DJ, proxy, and visual studio featuring:

- **New Strict 5-Tab Musical-Note Architecture:** `Home` | `Artists` (SQLite `followed_artists`) | centered glowing `Search` | **`Podcasts`** (dedicated Castbox/RSS hub) | `Library` (SQLite Custom Playlists + Local Android Audio Scanner). Full-screen `Lyrics` opens strictly as a modal from **Now Playing** (`player.tsx` → `Lyrics`) with zero language-picker clutter.
- **SQLite Custom Playlists & Artist/Podcast Following (`src/db/sqliteDriver.native.ts`):** Create unlimited custom playlists (`+ New Playlist`), add from any track row or Now Playing (`+`), reorder/move/copy/remove tracks, follow artists and subscribe to podcasts — 100% persisted in local SQLite (`playlists`, `playlist_tracks`, `followed_artists`, `followed_podcasts`, `cached_lyrics`, `downloaded_media`).
- **Zero-Mock Real Live API Engines (`src/features/`):**
  - **YouTube Music (`youtubeClient.ts`):** Multi-instance Piped + Invidious + YouTube InnerTube failover + highest-bitrate stream extraction + official monetized embed playback.
  - **Podcasts / Castbox RSS (`podcastClient.ts`):** Official Apple Podcasts search + Top Trending charts + `fast-xml-parser` direct publisher `<enclosure>` audio streaming + Chapters + Voice Boost + 30s clips + RSS/Castbox/OPML import & export.
  - **SoundCloud (`soundcloudClient.ts`):** Automatic live public `client_id` discovery + `api-v2.soundcloud.com/search/tracks` & `/search/users` + progressive/HLS stream resolution + oEmbed fallback.
  - **Spotify (`spotifyClient.ts`):** Zero-server OAuth 2.0 PKCE (`expo-auth-session`), Web API track/artist search, user playlists/likes sync, cross-platform Like/Follow, and zero-login oEmbed auto-stream matching.
  - **Note Shield (`githubFetcher.ts`):** Connects to `amirmahdi73/proxy-migration` with verified GitHub proxy failover, multi-protocol URI parsing (`VLESS`, `VMess`, `Trojan`, `SS`, `Hysteria2`, `SOCKS5`, `HTTP`, `MTProto`), FIPS 180-4 SHA-256 deduplication, real RTT ping probes, 1-tap `expo-clipboard` copy, QR export, and `v2rayNG`/`Hiddify`/`sing-box` deep-links.
  - **LRCLIB Synced Lyrics & 4-Language Offline Translation (`lyricsClient.ts`):** Real `.lrc` timestamps + SQLite offline cache + EN/FA/AR/ZH auto-translation on download.
- **Real Local Android Audio, Downloads, 2-Deck DJ & Story Export:** `expo-media-library` (`READ_MEDIA_AUDIO`) local music scan, `expo-file-system` permanent downloads with 4-way delete, simultaneous 2-Deck DJ blending (`djAudioEngine.ts`), and native PNG/Sticker export via `react-native-view-shot` + `expo-sharing`.
- **Real-Phone Android Visual & 1-Tap Fixes:** Smooth multi-stop SVG `<RadialGradient>` ambient nebula (zero flat circles), zero Android `elevation` on translucent glass cards (zero dark inner rectangles), high-opacity obsidian Mini-Player (`pointerEvents="box-none"`), `keyboardShouldPersistTaps="always"` everywhere, `useSafeAreaInsets()`, and 100% vector SVG icons (zero emojis).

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
