import { Capacitor, PluginListenerHandle, registerPlugin } from '@capacitor/core';

export interface AppInfo {
  versionName: string;
  versionCode: number;
  packageName: string;
  isNative: boolean;
  canInstallPackages: boolean;
  hasDownloadedApk: boolean;
}

export interface DownloadProgressEvent {
  percent: number;
  downloadedBytes: number;
  totalBytes: number;
}

export interface UpdateReleaseInfo {
  latestVersion: string;
  tagName: string;
  releaseName: string;
  releaseNotes: string;
  releaseUrl: string;
  publishedAt: string | null;
  apkUrl: string | null;
  apkName: string | null;
  apkSizeBytes: number | null;
  hasUpdate: boolean;
  repo: string;
}

interface AppUpdaterNativePlugin {
  getAppInfo(): Promise<AppInfo>;
  canRequestPackageInstalls(): Promise<{ allowed: boolean }>;
  openInstallPermissionSettings(): Promise<void>;
  downloadAndInstall(options: {
    url: string;
  }): Promise<{ status: 'installing' | 'permission_required' | 'canceled' }>;
  installDownloadedApk(): Promise<{
    status: 'installing' | 'permission_required';
  }>;
  cancelDownload(): Promise<void>;
  openExternalUrl(options: { url: string }): Promise<void>;
  addListener(
    eventName: 'downloadProgress',
    listenerFunc: (event: DownloadProgressEvent) => void
  ): Promise<PluginListenerHandle>;
}

const AppUpdaterNative = registerPlugin<AppUpdaterNativePlugin>('AppUpdater');

const REPO_STORAGE_KEY = 'poligon_racing_github_repo';
const REPO_PATTERN = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

function getBuiltInVersion(): string {
  try {
    return typeof __APP_VERSION__ === 'string' && __APP_VERSION__.trim()
      ? __APP_VERSION__.trim()
      : '1.0.0';
  } catch {
    return '1.0.0';
  }
}

export function getBuiltInGithubRepo(): string {
  const envRepo = import.meta.env.VITE_GITHUB_REPO;
  if (typeof envRepo === 'string' && REPO_PATTERN.test(envRepo.trim())) {
    return envRepo.trim();
  }
  return '';
}

export function getSavedGithubRepo(): string {
  try {
    const raw = window.localStorage.getItem(REPO_STORAGE_KEY)?.trim() ?? '';
    if (REPO_PATTERN.test(raw)) return raw;
  } catch {
    // ignore storage errors
  }
  return '';
}

export function getActiveGithubRepo(): string {
  return getSavedGithubRepo() || getBuiltInGithubRepo();
}

export function normalizeGithubRepo(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Accept full GitHub URLs like https://github.com/usuario/repo
  const urlMatch = trimmed.match(
    /^https?:\/\/(?:www\.)?github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+?)(?:\.git|\/.*)?$/i
  );
  const candidate = urlMatch ? urlMatch[1] : trimmed.replace(/\.git$/i, '').replace(/^\/+|\/+$/g, '');

  return REPO_PATTERN.test(candidate) ? candidate : null;
}

export function saveGithubRepo(repo: string): string | null {
  const normalized = normalizeGithubRepo(repo);
  try {
    if (!repo.trim()) {
      window.localStorage.removeItem(REPO_STORAGE_KEY);
      return '';
    }
    if (normalized) {
      window.localStorage.setItem(REPO_STORAGE_KEY, normalized);
      return normalized;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function cleanVersion(raw: string): string {
  return raw.trim().replace(/^v/i, '').split(/[-+]/)[0] || '0.0.0';
}

/**
 * Returns > 0 if a > b, < 0 if a < b, 0 if equal.
 */
export function compareVersions(a: string, b: string): number {
  const pa = cleanVersion(a).split('.').map((n) => parseInt(n, 10) || 0);
  const pb = cleanVersion(b).split('.').map((n) => parseInt(n, 10) || 0);
  const maxLen = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < maxLen; i++) {
    const na = pa[i] ?? 0;
    const nb = pb[i] ?? 0;
    if (na !== nb) return na - nb;
  }
  return 0;
}

export function isAllowedGithubUrl(urlStr: string | null | undefined): urlStr is string {
  if (!urlStr) return false;
  try {
    const url = new URL(urlStr);
    if (url.protocol !== 'https:') return false;
    const host = url.hostname.toLowerCase();
    return (
      host === 'github.com' ||
      host === 'api.github.com' ||
      host.endsWith('.githubusercontent.com')
    );
  } catch {
    return false;
  }
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '—';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export async function getCurrentAppInfo(): Promise<AppInfo> {
  if (isNativeAndroid()) {
    try {
      return await AppUpdaterNative.getAppInfo();
    } catch {
      // Fallback below
    }
  }
  return {
    versionName: getBuiltInVersion(),
    versionCode: 1,
    packageName: 'com.poligonracing.app',
    isNative: false,
    canInstallPackages: false,
    hasDownloadedApk: false,
  };
}

interface GitHubAsset {
  name?: string;
  size?: number;
  browser_download_url?: string;
}

interface GitHubReleaseResponse {
  tag_name?: string;
  name?: string;
  body?: string;
  html_url?: string;
  published_at?: string;
  draft?: boolean;
  prerelease?: boolean;
  assets?: GitHubAsset[];
}

export async function triggerWebServiceWorkerUpdate(): Promise<void> {
  if (isNativeAndroid() || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg) {
      await reg.update();
    }
  } catch {
    // Ignore offline / SW errors
  }
}

export async function checkForAppUpdate(repoOverride?: string): Promise<UpdateReleaseInfo> {
  const repo = normalizeGithubRepo(repoOverride ?? getActiveGithubRepo());
  if (!repo) {
    throw new Error('Configura primero el repositorio de GitHub (usuario/repositorio).');
  }

  const currentInfo = await getCurrentAppInfo();
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 9000);

  try {
    const response = await fetch(
      `https://api.github.com/repos/${repo}/releases/latest`,
      {
        headers: {
          Accept: 'application/vnd.github+json',
        },
        cache: 'no-store',
        signal: controller.signal,
      }
    );

    if (response.status === 404) {
      throw new Error(
        'No se encontraron versiones publicadas en GitHub Releases para este repositorio (o el repo es privado).'
      );
    }
    if (!response.ok) {
      throw new Error(`No se pudo consultar GitHub (HTTP ${response.status}).`);
    }

    const data = (await response.json()) as GitHubReleaseResponse;
    const tagName = typeof data.tag_name === 'string' ? data.tag_name.trim() : '';
    if (!tagName) {
      throw new Error('La última versión publicada en GitHub no tiene etiqueta válida.');
    }

    const assets = Array.isArray(data.assets) ? data.assets : [];
    const apkAssets = assets.filter(
      (a) =>
        typeof a.name === 'string' &&
        a.name.toLowerCase().endsWith('.apk') &&
        isAllowedGithubUrl(a.browser_download_url)
    );
    const preferredApk =
      apkAssets.find((a) => (a.name ?? '').toLowerCase().includes('poligon')) ??
      apkAssets[0] ??
      null;

    const latestVersion = cleanVersion(tagName);
    const hasUpdate = compareVersions(latestVersion, currentInfo.versionName) > 0;
    const releaseUrl = isAllowedGithubUrl(data.html_url)
      ? data.html_url
      : `https://github.com/${repo}/releases/latest`;

    return {
      latestVersion,
      tagName,
      releaseName:
        typeof data.name === 'string' && data.name.trim()
          ? data.name.trim()
          : `Poligon Racing ${tagName}`,
      releaseNotes: typeof data.body === 'string' ? data.body.trim() : '',
      releaseUrl,
      publishedAt: typeof data.published_at === 'string' ? data.published_at : null,
      apkUrl: preferredApk?.browser_download_url ?? null,
      apkName: preferredApk?.name ?? null,
      apkSizeBytes: typeof preferredApk?.size === 'number' ? preferredApk.size : null,
      hasUpdate,
      repo,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Tiempo de espera agotado al conectar con GitHub.');
    }
    if (err instanceof Error) {
      throw err;
    }
    throw new Error('Error de red al buscar actualizaciones.');
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function downloadAndInstallApk(
  apkUrl: string,
  onProgress: (event: DownloadProgressEvent) => void
): Promise<'installing' | 'permission_required' | 'canceled'> {
  if (!isNativeAndroid()) {
    throw new Error('La instalación directa solo funciona en la app Android (APK).');
  }
  if (!isAllowedGithubUrl(apkUrl)) {
    throw new Error('URL de descarga inválida o no segura.');
  }

  let listener: PluginListenerHandle | null = null;
  try {
    listener = await AppUpdaterNative.addListener('downloadProgress', onProgress);
    const result = await AppUpdaterNative.downloadAndInstall({ url: apkUrl });
    return result.status;
  } finally {
    if (listener) {
      await listener.remove().catch(() => undefined);
    }
  }
}

export async function installPendingApk(): Promise<'installing' | 'permission_required'> {
  if (!isNativeAndroid()) {
    throw new Error('Solo disponible en la app Android (APK).');
  }
  const result = await AppUpdaterNative.installDownloadedApk();
  return result.status;
}

export async function openInstallPermissionSettings(): Promise<void> {
  if (!isNativeAndroid()) return;
  await AppUpdaterNative.openInstallPermissionSettings();
}

export async function cancelApkDownload(): Promise<void> {
  if (!isNativeAndroid()) return;
  await AppUpdaterNative.cancelDownload().catch(() => undefined);
}

export async function openReleaseUrl(url: string): Promise<void> {
  if (!isAllowedGithubUrl(url)) return;
  if (isNativeAndroid()) {
    try {
      await AppUpdaterNative.openExternalUrl({ url });
      return;
    } catch {
      // Fall through to link click
    }
  }
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}
