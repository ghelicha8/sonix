import { Directory, DownloadTask, File, Paths } from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library/legacy';
import * as Notifications from 'expo-notifications';
import { PermissionsAndroid, Platform } from 'react-native';
import { sonixDb } from '../db/sonixDatabase';
import { resolveFullTrackStream } from '../features/aggregator/fullStreamResolver';
import type { Track } from '../types';

const AUDIO_EXTENSIONS = /\.(mp3|flac|m4a|wav|ogg|opus|aac|oga)$/i;
const TELEGRAM_PATH_REGEX = /telegram|challegram|nekogram|plusmessenger|tg_audio/i;

function parseArtistAndTitle(filename: string): { artistName: string; title: string } {
  const stem = filename.replace(AUDIO_EXTENSIONS, '').replace(/_+/g, ' ').trim();
  const dashSplit = stem.split(/\s+[-–—]\s+/);
  if (dashSplit.length >= 2 && dashSplit[0].length >= 2 && dashSplit[0].length <= 42) {
    return {
      artistName: dashSplit[0].trim(),
      title: dashSplit.slice(1).join(' - ').trim() || stem,
    };
  }
  return {
    artistName: 'Device Storage',
    title: stem || filename,
  };
}

/**
 * Explicitly requests Android runtime audio storage (`READ_MEDIA_AUDIO` on API 33+, `READ_EXTERNAL_STORAGE` on API <=32)
 * AND `POST_NOTIFICATIONS` (for Android Media Notification Shade, Lock Screen & Samsung Now Bar) on first launch!
 */
export async function requestAllSonixStartupPermissions(): Promise<{
  audioGranted: boolean;
  notificationsGranted: boolean;
}> {
  if (Platform.OS === 'web') {
    return { audioGranted: false, notificationsGranted: false };
  }

  let notificationsGranted = false;
  let audioGranted = false;

  // 1. Notifications runtime permission (required on Android 13–16 for Media Notification / Now Bar)
  try {
    const notifPerm = await Notifications.requestPermissionsAsync();
    notificationsGranted = Boolean(notifPerm.granted);
  } catch {
    if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
      try {
        const res = await PermissionsAndroid.request(
          'android.permission.POST_NOTIFICATIONS' as never
        );
        notificationsGranted = res === PermissionsAndroid.RESULTS.GRANTED;
      } catch {
        notificationsGranted = false;
      }
    }
  }

  // 2. Audio storage runtime permission (`READ_MEDIA_AUDIO` on Android 13+, `READ_EXTERNAL_STORAGE` on <=12)
  try {
    if (Platform.OS === 'android') {
      const permConst =
        Number(Platform.Version) >= 33
          ? PermissionsAndroid.PERMISSIONS.READ_MEDIA_AUDIO
          : PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE;
      if (permConst) {
        const status = await PermissionsAndroid.request(permConst, {
          title: 'Sonix Music & Audio Access',
          message:
            'Allow Sonix to automatically scan your phone music, browser downloads, and Telegram audio folders.',
          buttonPositive: 'Allow',
          buttonNegative: 'Later',
        });
        audioGranted = status === PermissionsAndroid.RESULTS.GRANTED;
      }
    }
    if (!audioGranted) {
      const mlPerm = await MediaLibrary.requestPermissionsAsync(false, ['audio']);
      audioGranted = Boolean(mlPerm.granted);
    }
  } catch {
    audioGranted = false;
  }

  return { audioGranted, notificationsGranted };
}

/**
 * Checks whether Android/iOS audio storage permission is already granted without prompting.
 */
export async function checkAudioStoragePermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    if (Platform.OS === 'android') {
      const permConst =
        Number(Platform.Version) >= 33
          ? PermissionsAndroid.PERMISSIONS.READ_MEDIA_AUDIO
          : PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE;
      if (permConst) {
        const has = await PermissionsAndroid.check(permConst);
        if (has) return true;
      }
    }
    const perm = await MediaLibrary.getPermissionsAsync(false, ['audio']);
    return Boolean(perm.granted);
  } catch {
    return false;
  }
}

/**
 * Scans ALL real device audio files on Android/iOS (up to 2,000 tracks via `MediaLibrary.getAssetsAsync`):
 * Automatically populates `Offline Device` (all browser downloads, `Music/`, `Download/`) AND auto-tags
 * any path containing `Telegram` into `platform: 'telegram'`!
 */
export async function scanDeviceLocalAudio(skipPrompt = false): Promise<{
  tracks: Track[];
  telegramCount: number;
  localCount: number;
  permissionGranted: boolean;
  message: string;
}> {
  if (Platform.OS === 'web') {
    return {
      tracks: [],
      telegramCount: 0,
      localCount: 0,
      permissionGranted: false,
      message: 'Local & Telegram device storage scan runs natively on Android/iOS.',
    };
  }

  try {
    let granted = await checkAudioStoragePermission();
    if (!granted && !skipPrompt) {
      const req = await requestAllSonixStartupPermissions();
      granted = req.audioGranted;
    }
    if (!granted) {
      return {
        tracks: [],
        telegramCount: 0,
        localCount: 0,
        permissionGranted: false,
        message: 'Audio permission not granted yet. Tap "Grant Audio Permission" to scan phone & Telegram songs.',
      };
    }

    const collected: MediaLibrary.Asset[] = [];
    let after: string | undefined;
    let hasNext = true;

    // Paginate cleanly up to 2,000 real device audio files sorted newest-first
    while (hasNext && collected.length < 2000) {
      const page = await MediaLibrary.getAssetsAsync({
        mediaType: 'audio',
        first: 500,
        after,
        sortBy: [MediaLibrary.SortBy.creationTime],
      });
      collected.push(...page.assets);
      hasNext = Boolean(page.hasNextPage && page.endCursor);
      after = page.endCursor;
    }

    let telegramCount = 0;
    let localCount = 0;

    const tracks: Track[] = collected
      .filter((a) => Boolean(a.uri) && (AUDIO_EXTENSIONS.test(a.filename) || a.duration > 5))
      .map((a) => {
        let uriDecoded = a.uri || '';
        try {
          uriDecoded = decodeURIComponent(uriDecoded);
        } catch {
          // keep raw uri
        }
        const isTelegram =
          TELEGRAM_PATH_REGEX.test(uriDecoded) || TELEGRAM_PATH_REGEX.test(a.filename);
        if (isTelegram) telegramCount += 1;
        else localCount += 1;

        const parsed = parseArtistAndTitle(a.filename);
        const artistName =
          parsed.artistName === 'Device Storage' && isTelegram ? 'Telegram Audio' : parsed.artistName;

        return {
          id: isTelegram ? `tg-ml-${a.id}` : `local-${a.id}`,
          title: parsed.title,
          artistId: isTelegram ? 'art-telegram-music' : 'art-local-device',
          artistName,
          album: isTelegram ? 'Telegram Music' : 'Offline Device',
          durationSec: Math.max(10, Math.round(a.duration || 180)),
          bpm: 120,
          genre: isTelegram ? 'Telegram Audio' : 'Local File',
          platform: isTelegram ? 'telegram' : 'local',
          coverColors: ['#1E293B', '#38BDF8', '#818CF8'],
          audioUrl: a.uri,
          localFileUri: a.uri,
          offlineDownloaded: true,
          keepForever: true,
          inPrivateVault: false,
          playCount: 0,
          hasVideo: false,
          releaseDate: new Date(a.creationTime || Date.now()).toISOString().slice(0, 10),
          lyrics: [],
        };
      });

    return {
      tracks,
      telegramCount,
      localCount,
      permissionGranted: true,
      message:
        tracks.length > 0
          ? `Indexed ${tracks.length} real device tracks (${telegramCount} Telegram + ${localCount} Offline Device).`
          : 'Permission granted — no public MP3/FLAC/M4A files found yet. Use "Grant Telegram Private Folder" for Android/data.',
    };
  } catch (err) {
    return {
      tracks: [],
      telegramCount: 0,
      localCount: 0,
      permissionGranted: false,
      message: `Local audio scan error: ${err instanceof Error ? err.message : 'Unknown error'}`,
    };
  }
}

/**
 * Permanently downloads an audio track or podcast episode directly to device storage using Expo SDK 58 `DownloadTask`.
 * Automatically resolves full-length stream URL first if track only has metadata/preview!
 */
export async function downloadTrackPermanently(
  track: Track,
  onProgress?: (pct: number) => void
): Promise<{ localUri: string; sizeBytes: number } | null> {
  let targetUrl = track.audioUrl;
  if (!targetUrl) {
    const resolved = await resolveFullTrackStream(track, { preferProgressive: true });
    targetUrl = resolved?.audioUrl;
  }
  if (!targetUrl) return null;

  if (Platform.OS === 'web') {
    onProgress?.(100);
    await sonixDb.saveDownload({
      trackId: track.id,
      localUri: targetUrl,
      sizeBytes: 0,
      keepForever: track.keepForever,
      downloadedAt: new Date().toISOString(),
    });
    return { localUri: targetUrl, sizeBytes: 0 };
  }

  try {
    const dlDir = new Directory(Paths.document, 'sonix-downloads');
    if (!dlDir.exists) {
      dlDir.create({ intermediates: true, idempotent: true });
    }
    const safeId = track.id.replace(/[^a-zA-Z0-9_-]/g, '_');
    const ext = targetUrl.match(/\.(mp3|m4a|aac|ogg|opus|wav|flac)(\?|$)/i)?.[1] || 'mp3';
    const destFile = new File(dlDir, `${safeId}.${ext}`);

    const task = new DownloadTask(targetUrl, destFile, {
      onProgress: (p) => {
        if (p.totalBytes > 0) {
          onProgress?.(Math.min(100, Math.round((p.bytesWritten / p.totalBytes) * 100)));
        }
      },
    });

    const finished = await task.downloadAsync();
    if (!finished) return null;

    const sizeBytes = finished.size || 0;
    onProgress?.(100);
    await sonixDb.saveDownload({
      trackId: track.id,
      localUri: finished.uri,
      sizeBytes,
      keepForever: track.keepForever,
      downloadedAt: new Date().toISOString(),
    });
    return { localUri: finished.uri, sizeBytes };
  } catch {
    return null;
  }
}

/**
 * Deletes a downloaded offline file cleanly from Android/iOS filesystem and removes its SQLite `downloaded_media` row.
 */
export async function deleteLocalDownloadFile(trackId: string, localUri?: string): Promise<void> {
  await sonixDb.deleteDownload(trackId);
  if (Platform.OS === 'web' || !localUri) return;
  try {
    if (localUri.startsWith('file://') && localUri.includes('sonix-downloads')) {
      const f = new File(localUri);
      if (f.exists) {
        f.delete();
      }
    }
  } catch {
    // ignore file deletion race
  }
}
