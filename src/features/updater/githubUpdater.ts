import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { DownloadTask, File, Paths } from 'expo-file-system';
import { getContentUriAsync } from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import { Linking, Platform } from 'react-native';

export const GITHUB_REPO_OWNER = 'ghelicha8';
export const GITHUB_REPO_NAME = 'sonix';
export const GITHUB_LATEST_RELEASE_API = `https://api.github.com/repos/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}/releases/latest`;

export interface GitHubUpdateInfo {
  currentVersion: string;
  latestVersion: string;
  tagName: string;
  releaseTitle: string;
  changelog: string;
  releaseUrl: string;
  publishedAt: string;
  apkDownloadUrl: string | null;
  apkFileName: string;
  apkSizeBytes: number;
  hasUpdate: boolean;
}

export interface DownloadUpdateProgress {
  percent: number;
  downloadedBytes: number;
  totalBytes: number;
}

/**
 * Pure semantic version comparator (`v2.2.0` vs `2.1.0` -> 1).
 */
export function compareSemver(versionA: string, versionB: string): number {
  const parse = (v: string) =>
    v
      .replace(/^v/i, '')
      .split('-')[0]
      .split('.')
      .map((n) => parseInt(n, 10) || 0);
  const a = parse(versionA);
  const b = parse(versionB);
  const len = Math.max(a.length, b.length, 3);
  for (let i = 0; i < len; i++) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    if (av > bv) return 1;
    if (av < bv) return -1;
  }
  return 0;
}

export function getInstalledAppVersion(): string {
  if (Platform.OS !== 'web' && Application.nativeApplicationVersion) {
    return Application.nativeApplicationVersion;
  }
  return Constants.expoConfig?.version || '2.2.0';
}

export function formatBytesMb(bytes: number): string {
  if (!bytes || bytes <= 0) return 'Unknown size';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Queries live `GET https://api.github.com/repos/ghelicha8/sonix/releases/latest`
 * and resolves both attached `.apk` release assets and raw-branch `.apk` download links in release notes.
 */
export async function checkForGitHubReleaseUpdate(): Promise<GitHubUpdateInfo> {
  const currentVersion = getInstalledAppVersion();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7500);

  const res = await fetch(GITHUB_LATEST_RELEASE_API, {
    signal: controller.signal,
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': `Sonix/${currentVersion}`,
    },
  });
  clearTimeout(timer);

  if (!res.ok) {
    throw new Error(`GitHub Releases API returned HTTP ${res.status}`);
  }

  const json = (await res.json()) as {
    tag_name?: string;
    name?: string;
    body?: string;
    html_url?: string;
    published_at?: string;
    assets?: Array<{
      name?: string;
      size?: number;
      browser_download_url?: string;
    }>;
  };

  const tagName = json.tag_name || `v${currentVersion}`;
  const latestVersion = tagName.replace(/^v/i, '');
  const body = json.body || '';

  // 1. Prefer attached release .apk asset
  const apkAsset = (json.assets || []).find(
    (a) => Boolean(a.browser_download_url) && /\.apk$/i.test(a.name || '')
  );

  let apkDownloadUrl: string | null = apkAsset?.browser_download_url || null;
  let apkFileName = apkAsset?.name || `Sonix-${tagName}-real.apk`;
  let apkSizeBytes = apkAsset?.size || 0;

  // 2. Fallback: extract direct raw .apk URL from release body markdown
  if (!apkDownloadUrl) {
    const rawMatch = body.match(/https:\/\/github\.com\/ghelicha8\/sonix\/raw\/[^\s)"']+\.apk/i);
    if (rawMatch?.[0]) {
      apkDownloadUrl = rawMatch[0];
      apkFileName = rawMatch[0].split('/').pop() || apkFileName;
    }
  }

  // 3. Probe exact byte size via HEAD if not supplied by asset metadata
  if (apkDownloadUrl && apkSizeBytes === 0) {
    try {
      const hRes = await fetch(apkDownloadUrl, { method: 'HEAD' });
      const cl = hRes.headers.get('content-length');
      if (cl) apkSizeBytes = parseInt(cl, 10) || 0;
    } catch {
      // keep 0 if HEAD blocked by CORS on web
    }
  }

  return {
    currentVersion,
    latestVersion,
    tagName,
    releaseTitle: json.name || `Sonix ${tagName}`,
    changelog: body,
    releaseUrl: json.html_url || `https://github.com/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}/releases/latest`,
    publishedAt: json.published_at ? json.published_at.slice(0, 10) : '',
    apkDownloadUrl,
    apkFileName,
    apkSizeBytes,
    hasUpdate: compareSemver(latestVersion, currentVersion) > 0,
  };
}

/**
 * Downloads the APK asset directly into cache with live progress (0%–100% + bytes) and AbortSignal cancel support,
 * then launches Android's native Package Installer in-place via `FileProvider` `content://` URI
 * (`FLAG_GRANT_READ_URI_PERMISSION | FLAG_ACTIVITY_NEW_TASK`) — ZERO uninstall & ZERO data loss!
 */
export async function downloadAndInstallAndroidApk(
  apkUrl: string,
  fileName: string,
  onProgress?: (progress: DownloadUpdateProgress) => void,
  signal?: AbortSignal
): Promise<{ installedIntentLaunched: boolean; localUri?: string; message: string }> {
  if (Platform.OS === 'web') {
    await Linking.openURL(apkUrl);
    return {
      installedIntentLaunched: false,
      message: 'Opened APK download in browser. Install on Android for seamless in-place updates.',
    };
  }

  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_') || 'sonix-update.apk';
  const destFile = new File(Paths.cache, safeName);
  if (destFile.exists) {
    try {
      destFile.delete();
    } catch {
      // ignore stale cache delete
    }
  }

  const task = new DownloadTask(apkUrl, destFile, {
    signal,
    onProgress: (p) => {
      const percent =
        p.totalBytes > 0 ? Math.min(100, Math.round((p.bytesWritten / p.totalBytes) * 100)) : 0;
      onProgress?.({
        percent,
        downloadedBytes: p.bytesWritten,
        totalBytes: p.totalBytes,
      });
    },
  });

  const finishedFile = await task.downloadAsync();
  if (!finishedFile) {
    return {
      installedIntentLaunched: false,
      message: 'Update download was paused or cancelled.',
    };
  }

  onProgress?.({
    percent: 100,
    downloadedBytes: finishedFile.size || 0,
    totalBytes: finishedFile.size || 0,
  });

  if (Platform.OS === 'android') {
    const contentUri = await getContentUriAsync(finishedFile.uri);
    // FLAG_GRANT_READ_URI_PERMISSION (0x1) | FLAG_ACTIVITY_NEW_TASK (0x10000000)
    await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
      data: contentUri,
      type: 'application/vnd.android.package-archive',
      flags: 0x10000001,
    });
    return {
      installedIntentLaunched: true,
      localUri: finishedFile.uri,
      message: 'Android Package Installer launched for seamless in-place upgrade (zero data loss).',
    };
  }

  return {
    installedIntentLaunched: false,
    localUri: finishedFile.uri,
    message: `Downloaded ${safeName} to device cache.`,
  };
}
