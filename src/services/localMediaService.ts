import { Directory, DownloadTask, File, Paths } from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library/legacy';
import { Platform } from 'react-native';
import { sonixDb } from '../db/sonixDatabase';
import type { Track } from '../types';

const AUDIO_EXTENSIONS = /\.(mp3|flac|m4a|wav|ogg|opus|aac)$/i;

/**
 * Scans real device audio files on Android/iOS using `expo-media-library`
 * (`READ_MEDIA_AUDIO` on Android 13+ / `READ_EXTERNAL_STORAGE` on Android 8-12).
 */
export async function scanDeviceLocalAudio(): Promise<{
  tracks: Track[];
  permissionGranted: boolean;
  message: string;
}> {
  if (Platform.OS === 'web') {
    return {
      tracks: [],
      permissionGranted: false,
      message: 'Local device storage scan runs natively on Android/iOS. Use Universal Link Import on Web.',
    };
  }

  try {
    const perm = await MediaLibrary.requestPermissionsAsync(false, ['audio']);
    if (!perm.granted) {
      return {
        tracks: [],
        permissionGranted: false,
        message: 'Audio storage permission denied. Allow Music & Audio permission in Android Settings.',
      };
    }

    const page = await MediaLibrary.getAssetsAsync({
      mediaType: 'audio',
      first: 200,
      sortBy: [['creationTime', false]],
    });

    const tracks: Track[] = page.assets
      .filter((a) => Boolean(a.uri) && (AUDIO_EXTENSIONS.test(a.filename) || a.duration > 5))
      .map((a) => {
        const cleanTitle = a.filename.replace(AUDIO_EXTENSIONS, '').replace(/[_-]+/g, ' ').trim();
        return {
          id: `local-${a.id}`,
          title: cleanTitle || a.filename,
          artistId: 'art-local-device',
          artistName: 'Device Storage',
          album: 'Local Audio',
          durationSec: Math.max(10, Math.round(a.duration || 180)),
          bpm: 120,
          genre: 'Local File',
          platform: 'local',
          coverColors: ['#0284C7', '#0EA5E9', '#38BDF8'],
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
      permissionGranted: true,
      message:
        tracks.length > 0
          ? `Found ${tracks.length} real local audio files on this device.`
          : 'Permission granted — no local MP3/FLAC/M4A files found in device Music folders.',
    };
  } catch (err) {
    return {
      tracks: [],
      permissionGranted: false,
      message: `Local audio scan error: ${err instanceof Error ? err.message : 'Unknown error'}`,
    };
  }
}

/**
 * Permanently downloads an audio track or podcast episode directly to device storage using Expo SDK 58 `DownloadTask`
 * with live % progress callback, persisting the record in SQLite (`downloaded_media`).
 */
export async function downloadTrackPermanently(
  track: Track,
  onProgress?: (pct: number) => void
): Promise<{ localUri: string; sizeBytes: number } | null> {
  if (!track.audioUrl) return null;

  if (Platform.OS === 'web') {
    // On Web, cache metadata in SQLite mirror and allow direct browser download
    onProgress?.(100);
    await sonixDb.saveDownload({
      trackId: track.id,
      localUri: track.audioUrl,
      sizeBytes: 0,
      keepForever: track.keepForever,
      downloadedAt: new Date().toISOString(),
    });
    return { localUri: track.audioUrl, sizeBytes: 0 };
  }

  try {
    const dlDir = new Directory(Paths.document, 'sonix-downloads');
    if (!dlDir.exists) {
      dlDir.create({ intermediates: true, idempotent: true });
    }
    const safeId = track.id.replace(/[^a-zA-Z0-9_-]/g, '_');
    const ext = track.audioUrl.match(/\.(mp3|m4a|aac|ogg|opus|wav|flac)(\?|$)/i)?.[1] || 'mp3';
    const destFile = new File(dlDir, `${safeId}.${ext}`);

    const task = new DownloadTask(track.audioUrl, destFile, {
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
