import { Capacitor, registerPlugin } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';
import { UpdateCheckResult } from '../types/schedule';

export const GITHUB_OWNER = 'ShibainuQAQ';
export const GITHUB_REPO = 'ClassGrid';
export const GITHUB_RELEASES_URL = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases`;
const SKIPPED_VERSION_KEY = 'classgrid_skipped_update_version';

export interface DownloadProgressEvent {
  percent: number;
  downloadedBytes: number;
  totalBytes: number;
}

interface AppUpdaterPluginInterface {
  getAppVersion(): Promise<{ versionName: string; versionCode: number; isNative: boolean }>;
  openInstallPermissionSettings(): Promise<void>;
  downloadAndInstall(options: { url: string; fileName?: string }): Promise<{
    startedInstall: boolean;
    needsPermission: boolean;
  }>;
  addListener(
    eventName: 'downloadProgress',
    listenerFunc: (event: DownloadProgressEvent) => void,
  ): Promise<PluginListenerHandle>;
}

export const AppUpdater = registerPlugin<AppUpdaterPluginInterface>('AppUpdater');

export function isNativeAndroidUpdater(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function getWebAppVersion(): string {
  return typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.1.0';
}

export async function getCurrentAppVersion(): Promise<string> {
  if (isNativeAndroidUpdater()) {
    try {
      const info = await AppUpdater.getAppVersion();
      if (info?.versionName) return info.versionName;
    } catch {
      // Fallback to bundled web version
    }
  }
  return getWebAppVersion();
}

function normalizeSemverParts(v: string): [number, number, number] {
  const cleaned = v.trim().replace(/^v/i, '').split('-')[0].split('+')[0];
  const nums = cleaned.split('.').map((part) => {
    const n = parseInt(part, 10);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  });
  return [nums[0] ?? 0, nums[1] ?? 0, nums[2] ?? 0];
}

/**
 * Compare two semantic versions.
 * Returns 1 if `latest > current`, -1 if `latest < current`, 0 if equal.
 */
export function compareSemver(current: string, latest: string): -1 | 0 | 1 {
  const a = normalizeSemverParts(current);
  const b = normalizeSemverParts(latest);
  for (let i = 0; i < 3; i++) {
    if (b[i] > a[i]) return 1;
    if (b[i] < a[i]) return -1;
  }
  return 0;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export interface GitHubReleaseAssetRaw {
  name?: string;
  browser_download_url?: string;
  size?: number;
}

export interface GitHubReleaseRaw {
  tag_name?: string;
  name?: string;
  body?: string;
  published_at?: string;
  html_url?: string;
  assets?: GitHubReleaseAssetRaw[];
}

export function parseGitHubRelease(raw: GitHubReleaseRaw, currentVersion: string): UpdateCheckResult {
  const tagName = String(raw.tag_name ?? '').trim();
  const latestVersion = tagName.replace(/^v/i, '') || currentVersion;
  const assets = Array.isArray(raw.assets) ? raw.assets : [];
  const apkRaw = assets.find(
    (a) =>
      typeof a.name === 'string' &&
      a.name.toLowerCase().endsWith('.apk') &&
      typeof a.browser_download_url === 'string' &&
      a.browser_download_url.startsWith('https://'),
  );

  return {
    currentVersion: currentVersion.replace(/^v/i, ''),
    latestVersion,
    tagName: tagName || `v${latestVersion}`,
    releaseName: String(raw.name || tagName || `ClassGrid v${latestVersion}`),
    releaseNotes: String(raw.body ?? '').trim(),
    publishedAt: String(raw.published_at ?? ''),
    htmlUrl: String(raw.html_url || GITHUB_RELEASES_URL),
    apkAsset: apkRaw
      ? {
          name: String(apkRaw.name),
          downloadUrl: String(apkRaw.browser_download_url),
          size: Number(apkRaw.size ?? 0) || 0,
        }
      : undefined,
    hasUpdate: Boolean(tagName) && compareSemver(currentVersion, latestVersion) > 0,
  };
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/vnd.github+json',
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function checkForAppUpdate(): Promise<UpdateCheckResult> {
  const currentVersion = await getCurrentAppVersion();
  const latestUrl = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`;

  let res = await fetchJsonWithTimeout(latestUrl, 8000);
  if (res.status === 404) {
    // Fallback to most recent release (e.g. if only prereleases exist or latest not yet promoted)
    const listUrl = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases?per_page=1`;
    res = await fetchJsonWithTimeout(listUrl, 8000);
    if (!res.ok) {
      throw new Error(`暂无可用发布版本（HTTP ${res.status}）`);
    }
    const list = (await res.json()) as GitHubReleaseRaw[];
    if (!Array.isArray(list) || list.length === 0) {
      return {
        currentVersion: currentVersion.replace(/^v/i, ''),
        latestVersion: currentVersion.replace(/^v/i, ''),
        tagName: `v${currentVersion.replace(/^v/i, '')}`,
        releaseName: `v${currentVersion.replace(/^v/i, '')}`,
        releaseNotes: '',
        publishedAt: '',
        htmlUrl: GITHUB_RELEASES_URL,
        hasUpdate: false,
      };
    }
    return parseGitHubRelease(list[0], currentVersion);
  }

  if (!res.ok) {
    throw new Error(`检查更新失败（HTTP ${res.status}）`);
  }

  const raw = (await res.json()) as GitHubReleaseRaw;
  return parseGitHubRelease(raw, currentVersion);
}

export function getSkippedVersion(): string | null {
  try {
    return localStorage.getItem(SKIPPED_VERSION_KEY);
  } catch {
    return null;
  }
}

export function setSkippedVersion(version: string): void {
  try {
    localStorage.setItem(SKIPPED_VERSION_KEY, version.replace(/^v/i, ''));
  } catch {
    // ignore
  }
}

export function clearSkippedVersion(): void {
  try {
    localStorage.removeItem(SKIPPED_VERSION_KEY);
  } catch {
    // ignore
  }
}
