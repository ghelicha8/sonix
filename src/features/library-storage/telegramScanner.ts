import * as LegacyFS from 'expo-file-system/legacy';
import * as MediaLibrary from 'expo-media-library/legacy';
import { Platform } from 'react-native';
import { sonixDb } from '../../db/sonixDatabase';
import type { Track } from '../../types';

const KV_TELEGRAM_SAF_URI = 'sonix.telegram.saf_dir_uri.v1';
const AUDIO_EXT_REGEX = /\.(mp3|m4a|aac|ogg|opus|wav|flac|oga)$/i;

export const TELEGRAM_STANDARD_ANDROID_DIRS = [
  'file:///storage/emulated/0/Download/Telegram/',
  'file:///storage/emulated/0/Music/Telegram/',
  'file:///storage/emulated/0/Telegram/Telegram Audio/',
  'file:///storage/emulated/0/Telegram/Telegram Documents/',
  'file:///storage/emulated/0/Android/data/org.telegram.messenger/files/Telegram/Telegram Audio/',
  'file:///storage/emulated/0/Android/data/org.thunderdog.challegram/files/music/',
  'file:///storage/emulated/0/Android/data/org.telegram.plus/files/Telegram/Telegram Audio/',
];

function filenameToTrack(uri: string, rawFilename: string, durationSec = 180): Track {
  const decoded = (() => {
    try {
      return decodeURIComponent(rawFilename);
    } catch {
      return rawFilename;
    }
  })();
  const baseName = decoded.split('/').pop()?.replace(AUDIO_EXT_REGEX, '').replace(/[_]+/g, ' ').trim() || 'Telegram Audio';
  // Split "Artist - Title" when formatted in Telegram music files
  const dashIdx = baseName.indexOf(' - ');
  const artistName = dashIdx > 0 ? baseName.slice(0, dashIdx).trim() : 'Telegram Audio';
  const title = dashIdx > 0 ? baseName.slice(dashIdx + 3).trim() : baseName;
  const stableHash = Math.abs(
    uri.split('').reduce((acc, ch) => ((acc << 5) - acc + ch.charCodeAt(0)) | 0, 0)
  );

  return {
    id: `tg-${stableHash}`,
    title: title || baseName,
    artistId: `art-tg-${artistName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14) || 'telegram'}`,
    artistName,
    album: 'Telegram Music',
    durationSec: Math.max(5, Math.round(durationSec || 180)),
    bpm: 120,
    genre: 'Telegram Audio',
    platform: 'telegram',
    coverColors: ['#0284C7', '#229ED9', '#38BDF8'],
    audioUrl: uri,
    localFileUri: uri,
    offlineDownloaded: true,
    keepForever: true,
    inPrivateVault: false,
    playCount: 0,
    hasVideo: false,
    releaseDate: new Date().toISOString().slice(0, 10),
    lyrics: [],
  };
}

/**
 * Automatically scans standard Android Telegram audio directories via `expo-media-library`,
 * `expo-file-system/legacy`, and any previously granted Android 11+ SAF Telegram directory URI!
 */
export async function scanTelegramMusicAuto(): Promise<{
  tracks: Track[];
  needsSafPrompt: boolean;
  message: string;
}> {
  if (Platform.OS === 'web') {
    return {
      tracks: [],
      needsSafPrompt: false,
      message:
        'Telegram local folder auto-detection & Android 11+ SAF run natively on Android. On Web, paste any audio URL or share link.',
    };
  }

  const foundMap = new Map<string, Track>();

  // 1. Scan via MediaLibrary for any audio file inside Telegram / Telegram Audio / Download/Telegram
  try {
    const perm = await MediaLibrary.requestPermissionsAsync(false, ['audio']);
    if (perm.granted) {
      const page = await MediaLibrary.getAssetsAsync({
        mediaType: 'audio',
        first: 300,
        sortBy: [['creationTime', false]],
      });
      for (const asset of page.assets) {
        const lowerUri = (asset.uri || '').toLowerCase();
        const lowerName = (asset.filename || '').toLowerCase();
        if (
          lowerUri.includes('telegram') ||
          lowerName.includes('telegram') ||
          lowerUri.includes('challegram')
        ) {
          const tr = filenameToTrack(asset.uri, asset.filename, asset.duration);
          foundMap.set(tr.id, tr);
        }
      }
    }
  } catch {
    // continue to filesystem & SAF scan
  }

  // 2. Directly inspect standard Android Telegram folders
  for (const dirUri of TELEGRAM_STANDARD_ANDROID_DIRS) {
    try {
      const entries = await LegacyFS.readDirectoryAsync(dirUri);
      for (const entry of entries) {
        if (!AUDIO_EXT_REGEX.test(entry)) continue;
        const fullUri = `${dirUri}${entry}`;
        const tr = filenameToTrack(fullUri, entry, 180);
        foundMap.set(tr.id, tr);
      }
    } catch {
      // Android 11+ restricts direct access to /Android/data without SAF — handled below
    }
  }

  // 3. Re-scan saved Android 11+ SAF Telegram private folder if previously granted
  try {
    const savedSafUri = await sonixDb.getKV(KV_TELEGRAM_SAF_URI);
    if (savedSafUri) {
      const safFiles = await LegacyFS.StorageAccessFramework.readDirectoryAsync(savedSafUri);
      for (const fileUri of safFiles) {
        const decoded = decodeURIComponent(fileUri);
        if (!AUDIO_EXT_REGEX.test(decoded)) continue;
        const tr = filenameToTrack(fileUri, decoded, 180);
        foundMap.set(tr.id, tr);
      }
    }
  } catch {
    // SAF permission revoked or unavailable
  }

  const tracks = Array.from(foundMap.values());
  return {
    tracks,
    needsSafPrompt: Platform.OS === 'android' && tracks.length === 0,
    message:
      tracks.length > 0
        ? `Detected ${tracks.length} Telegram music & audio files automatically.`
        : 'No public Telegram audio found yet — tap "Grant Android 11+ Telegram Folder" to access Telegram private audio.',
  };
}

/**
 * Android 11–16 Storage Access Framework (SAF) 1-tap folder permission helper targeting
 * `/Android/data/org.telegram.messenger/files/Telegram/Telegram Audio` (or Telegram X / Plus Messenger).
 */
export async function requestAndroid11TelegramFolderAccess(): Promise<{
  tracks: Track[];
  granted: boolean;
  message: string;
}> {
  if (Platform.OS !== 'android') {
    return {
      tracks: [],
      granted: false,
      message: 'Storage Access Framework (SAF) folder picker is available natively on Android 11–16.',
    };
  }

  try {
    let initialUri: string | undefined;
    try {
      initialUri = LegacyFS.StorageAccessFramework.getUriForDirectoryInRoot(
        'Android/data/org.telegram.messenger/files/Telegram/Telegram Audio'
      );
    } catch {
      initialUri = LegacyFS.StorageAccessFramework.getUriForDirectoryInRoot('Download/Telegram');
    }
    const perm = await LegacyFS.StorageAccessFramework.requestDirectoryPermissionsAsync(initialUri);
    if (!perm.granted || !perm.directoryUri) {
      return {
        tracks: [],
        granted: false,
        message: 'Telegram folder access was not granted.',
      };
    }

    await sonixDb.setKV(KV_TELEGRAM_SAF_URI, perm.directoryUri);
    const files = await LegacyFS.StorageAccessFramework.readDirectoryAsync(perm.directoryUri);
    const tracks: Track[] = [];
    for (const fileUri of files) {
      const decoded = decodeURIComponent(fileUri);
      if (!AUDIO_EXT_REGEX.test(decoded)) continue;
      tracks.push(filenameToTrack(fileUri, decoded, 180));
    }

    return {
      tracks,
      granted: true,
      message:
        tracks.length > 0
          ? `Granted SAF access & imported ${tracks.length} Telegram audio files.`
          : 'Folder access granted, no MP3/OGG/M4A/Opus audio files found inside that folder.',
    };
  } catch (err) {
    return {
      tracks: [],
      granted: false,
      message: `SAF error: ${err instanceof Error ? err.message : 'Unable to open folder picker'}`,
    };
  }
}

/**
 * Parses an incoming Android "Open With / Share to Sonix" audio URI from Telegram or WhatsApp
 * (`content://...` or `file://...` with `audio/*` MIME type) into a live playable Track.
 */
export function parseIncomingSharedAudioUri(rawUri: string): Track | null {
  const uri = rawUri.trim();
  if (!uri) return null;
  if (!/^(content|file):\/\//i.test(uri) && !AUDIO_EXT_REGEX.test(uri)) {
    return null;
  }
  const lower = uri.toLowerCase();
  const isTelegram = lower.includes('telegram') || lower.includes('challegram');
  const track = filenameToTrack(uri, uri.split('/').pop() || 'Shared Audio', 180);
  if (!isTelegram) {
    return {
      ...track,
      id: `shared-${Date.now()}`,
      platform: 'local',
      artistName: lower.includes('whatsapp') ? 'WhatsApp Audio' : 'Shared Audio File',
      album: lower.includes('whatsapp') ? 'WhatsApp Share' : 'Opened in Sonix',
      genre: 'Shared Audio',
    };
  }
  return track;
}
