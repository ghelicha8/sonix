import { Directory, DownloadTask, File, Paths } from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library/legacy';
import { Platform } from 'react-native';
import { sonixDb } from '../db/sonixDatabase';
import { resolveFullTrackStream } from '../features/aggregator/fullStreamResolver';
import type { Track } from '../types';

const AUDIO_EXTENSIONS = /\.(mp3|flac|m4a|wav|ogg|opus|aac)$/i;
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
 * Checks whether Android/iOS audio storage permission is already granted without prompting.
 */
export async function checkAudioStoragePermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const perm = await MediaLibrary.getPermissionsAsync(false, ['audio']);
    return Boolean(perm.granted);
  } catch {
    return false;
  }
}

/**
 * Scans ALL real device audio files on Android/iOS (`first: 1000`) using `expo-media-library`:
 * Automatically detects `Download/`, `Music/`, `Download/Telegram/`, `Music/Telegram/`,
 * tagging Telegram folder tracks as `platform: 'telegram'` and all others as `platform: 'local'`.
 */
export async function scanDeviceLocalAudio(): Promise<{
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
    const perm = await MediaLibrary.requestPermissionsAsync(false, ['audio']);
    if (!perm.granted) {
      return {
        tracks: [],
        telegramCount: 0,
        localCount: 0,
        permissionGranted: false,
        message: 'Audio storage permission denied. Allow Music & Audio permission in Android Settings.',
      };
    }

    const collected: MediaLibrary.Asset[] = [];
    let after: string | undefined;
    let hasNext = true;

    // Paginate cleanly up to 1000 real device audio files
    while (hasNext && collected.length < 1000) {
      const page = await MediaLibrary.getAssetsAsync({
        mediaType: 'audio',
        first: 250,
        after,
        sortBy: [['creationTime', false]],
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
        const uriDecoded = decodeURIComponent(a.uri || '');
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
          album: isTelegram ? 'Telegram Music' : 'Local Audio',
          durationSec: Math.max(10, Math.round(a.duration || 180)),
          bpm: 120,
          genre: isTelegram ? 'Telegram Audio' : 'Local File',
          platform: isTelegram ? 'telegram' : 'local',
          coverColors: isTelegram
            ? ['#0284C7', '#229ED9', '#38BDF8']
            : ['#0284C7', '#0EA5E9', '#38BDF8'],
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
          ? `Found ${tracks.length} real audio files (${telegramCount} Telegram + ${localCount} Local Storage).`
          : 'Permission granted — no MP3/FLAC/M4A files found yet. Use "Scan Telegram Folder" for Android/data.',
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
