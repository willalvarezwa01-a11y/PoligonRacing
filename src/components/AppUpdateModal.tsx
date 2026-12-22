import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  RefreshCw,
  Settings2,
  ShieldAlert,
  Smartphone,
  X,
} from 'lucide-react';
import {
  AppInfo,
  cancelApkDownload,
  checkForAppUpdate,
  downloadAndInstallApk,
  DownloadProgressEvent,
  formatBytes,
  getActiveGithubRepo,
  getBuiltInGithubRepo,
  getCurrentAppInfo,
  installPendingApk,
  normalizeGithubRepo,
  openInstallPermissionSettings,
  openReleaseUrl,
  saveGithubRepo,
  triggerWebServiceWorkerUpdate,
  UpdateReleaseInfo,
} from '../game/appUpdater';

interface AppUpdateModalProps {
  initialRelease: UpdateReleaseInfo | null;
  onReleaseFound: (release: UpdateReleaseInfo | null) => void;
  onClose: () => void;
}

type UpdateUiState =
  | 'idle'
  | 'checking'
  | 'downloading'
  | 'permission_required'
  | 'installing'
  | 'error';

export function AppUpdateModal({
  initialRelease,
  onReleaseFound,
  onClose,
}: AppUpdateModalProps) {
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const [release, setRelease] = useState<UpdateReleaseInfo | null>(initialRelease);
  const [uiState, setUiState] = useState<UpdateUiState>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [progress, setProgress] = useState<DownloadProgressEvent>({
    percent: 0,
    downloadedBytes: 0,
    totalBytes: 0,
  });
  const [repoInput, setRepoInput] = useState(() => getActiveGithubRepo());
  const [showRepoConfig, setShowRepoConfig] = useState(() => !getActiveGithubRepo());
  const [repoSavedMsg, setRepoSavedMsg] = useState<string | null>(null);

  const builtInRepo = getBuiltInGithubRepo();

  useEffect(() => {
    let mounted = true;
    getCurrentAppInfo().then((info) => {
      if (mounted) setAppInfo(info);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const handleCheck = async (overrideRepo?: string) => {
    const targetRepo = (overrideRepo ?? getActiveGithubRepo()).trim();
    if (!targetRepo) {
      setShowRepoConfig(true);
      setUiState('error');
      setErrorMsg('Ingresa tu repositorio de GitHub (ejemplo: usuario/poligon-racing).');
      return;
    }

    setUiState('checking');
    setErrorMsg(null);
    setRepoSavedMsg(null);

    try {
      await triggerWebServiceWorkerUpdate();
      const info = await checkForAppUpdate(targetRepo);
      setRelease(info);
      onReleaseFound(info.hasUpdate ? info : null);
      setUiState('idle');
    } catch (err) {
      setUiState('error');
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo comprobar actualizaciones.'
      );
    }
  };

  const handleSaveRepoAndCheck = async () => {
    const trimmed = repoInput.trim();
    if (!trimmed) {
      saveGithubRepo('');
      setRepoSavedMsg(
        builtInRepo
          ? `Se restauró el repo integrado (${builtInRepo}).`
          : 'Repositorio limpiado.'
      );
      if (builtInRepo) {
        setRepoInput(builtInRepo);
        setShowRepoConfig(false);
        await handleCheck(builtInRepo);
      }
      return;
    }
    const normalized = normalizeGithubRepo(trimmed);
    if (!normalized) {
      setUiState('error');
      setErrorMsg('Formato inválido. Usa usuario/repositorio o la URL de GitHub.');
      return;
    }
    saveGithubRepo(normalized);
    setRepoInput(normalized);
    setShowRepoConfig(false);
    setRepoSavedMsg(`Repositorio guardado: ${normalized}`);
    await handleCheck(normalized);
  };

  const handleDownloadAndInstall = async () => {
    if (!release?.apkUrl) {
      if (release?.releaseUrl) {
        await openReleaseUrl(release.releaseUrl);
      }
      return;
    }

    if (!appInfo?.isNative) {
      await openReleaseUrl(release.apkUrl);
      return;
    }

    setUiState('downloading');
    setErrorMsg(null);
    setProgress({ percent: 0, downloadedBytes: 0, totalBytes: release.apkSizeBytes ?? 0 });

    try {
      const status = await downloadAndInstallApk(release.apkUrl, (ev) => {
        setProgress(ev);
      });
      if (status === 'canceled') {
        setUiState('idle');
      } else if (status === 'permission_required') {
        setUiState('permission_required');
      } else {
        setUiState('installing');
      }
    } catch (err) {
      setUiState('error');
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo descargar el APK.'
      );
    }
  };

  const handleCancelDownload = async () => {
    await cancelApkDownload();
    setUiState('idle');
  };

  const handleOpenSettings = async () => {
    await openInstallPermissionSettings();
  };

  const handleInstallDownloaded = async () => {
    setErrorMsg(null);
    try {
      const status = await installPendingApk();
      if (status === 'permission_required') {
        setUiState('permission_required');
        setErrorMsg(
          'Aún falta activar el permiso "Instalar apps desconocidas" para Poligon Racing.'
        );
      } else {
        setUiState('installing');
      }
    } catch (err) {
      setUiState('error');
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo abrir el instalador.'
      );
    }
  };

  const isBusy = uiState === 'checking' || uiState === 'downloading';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090d11]/85 safe-pad sm:p-4 overflow-y-auto racing-scroll">
      <div className="w-full max-w-md max-h-[calc(100dvh-1rem)] sm:max-h-[92dvh] flex flex-col rounded-xl bg-[#101720] border border-white/15 shadow-2xl overflow-hidden animate-race-fade-up text-[#eef2f5]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5 sm:py-3.5 border-b border-white/10 bg-[#141d28] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Smartphone className="w-4 h-4 text-[#f59e0b] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-xl sm:text-2xl font-extrabold uppercase tracking-tight leading-none">
                Actualizaciones
              </h2>
              <div className="text-[11px] font-mono text-[#eef2f5]/60 mt-0.5 truncate">
                Versión actual: v{appInfo?.versionName ?? '1.0.0'} ·{' '}
                {appInfo?.isNative ? 'Android APK' : 'Web / PWA'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={uiState === 'downloading'}
            aria-label="Cerrar"
            className="p-1.5 rounded-lg hover:bg-white/10 text-[#eef2f5]/75 hover:text-white disabled:opacity-40 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto racing-scroll text-xs">
          {/* Active repo bar */}
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#0d141b] border border-white/10">
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-wider text-[#eef2f5]/50 font-semibold">
                Origen en GitHub
              </div>
              <div className="font-mono text-[#eef2f5]/90 truncate">
                {getActiveGithubRepo() || 'Sin configurar'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowRepoConfig((v) => !v)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#16202a] hover:bg-[#1e2c3a] border border-white/10 text-[11px] font-semibold cursor-pointer shrink-0"
            >
              <Settings2 className="w-3.5 h-3.5 text-[#f59e0b]" />
              {showRepoConfig ? 'Ocultar' : 'Cambiar'}
            </button>
          </div>

          {showRepoConfig && (
            <div className="p-3 rounded-lg bg-[#131b24] border border-white/10 space-y-2">
              <label
                htmlFor="github-repo-input"
                className="block text-[11px] text-[#eef2f5]/80 font-semibold"
              >
                Repositorio público de GitHub (usuario/repositorio)
              </label>
              <div className="flex gap-2">
                <input
                  id="github-repo-input"
                  type="text"
                  value={repoInput}
                  onChange={(e) => setRepoInput(e.target.value)}
                  placeholder="ejemplo/poligon-racing"
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-md bg-[#090d11] border border-white/15 font-mono text-xs text-[#eef2f5] focus:outline-none focus:border-[#f59e0b]"
                />
                <button
                  type="button"
                  onClick={handleSaveRepoAndCheck}
                  disabled={isBusy}
                  className="px-3 py-1.5 rounded-md bg-[#f59e0b] hover:bg-[#fbbf24] text-[#090d11] font-extrabold text-xs disabled:opacity-50 cursor-pointer shrink-0"
                >
                  Guardar
                </button>
              </div>
              <p className="text-[11px] text-[#eef2f5]/55 leading-snug">
                Al compilar el APK desde GitHub Actions, este campo se llena solo con tu repositorio.
              </p>
            </div>
          )}

          {repoSavedMsg && (
            <div className="text-[11px] text-[#4ade80] font-semibold px-1">
              {repoSavedMsg}
            </div>
          )}

          {/* Error state */}
          {errorMsg && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[#241316] border border-[#ef4444]/40 text-[#fecaca]">
              <AlertCircle className="w-4 h-4 text-[#ef4444] shrink-0 mt-0.5" />
              <div className="leading-relaxed">{errorMsg}</div>
            </div>
          )}

          {/* Download progress */}
          {uiState === 'downloading' && (
            <div className="p-3.5 rounded-lg bg-[#131b24] border border-[#f59e0b]/40 space-y-2.5">
              <div className="flex items-center justify-between font-semibold">
                <span className="text-[#f59e0b]">Descargando APK...</span>
                <span className="font-mono tabular-nums">
                  {progress.percent >= 0 ? `${progress.percent}%` : '...'}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#f59e0b] transition-all duration-150"
                  style={{
                    width:
                      progress.percent >= 0 ? `${Math.min(100, progress.percent)}%` : '35%',
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono text-[#eef2f5]/65">
                <span>
                  {formatBytes(progress.downloadedBytes)} /{' '}
                  {formatBytes(progress.totalBytes)}
                </span>
                <button
                  type="button"
                  onClick={handleCancelDownload}
                  className="text-[#fca5a5] hover:underline font-sans font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}

          {/* Unknown sources permission needed */}
          {uiState === 'permission_required' && (
            <div className="p-3.5 rounded-lg bg-[#211b10] border border-[#f59e0b]/45 space-y-2.5">
              <div className="flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-[#f59e0b] shrink-0 mt-0.5" />
                <div className="text-[#fef3c7] leading-relaxed">
                  <strong>APK descargado.</strong> Activa el permiso{' '}
                  <strong>Instalar apps desconocidas</strong> para Poligon Racing y luego toca{' '}
                  <strong>Instalar ahora</strong>.
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleOpenSettings}
                  className="flex-1 min-w-[140px] px-3 py-2 rounded-lg bg-[#16202a] hover:bg-[#1e2c3a] border border-white/15 font-bold cursor-pointer"
                >
                  Abrir permisos
                </button>
                <button
                  type="button"
                  onClick={handleInstallDownloaded}
                  className="flex-1 min-w-[140px] px-3 py-2 rounded-lg bg-[#f59e0b] hover:bg-[#fbbf24] text-[#090d11] font-extrabold cursor-pointer"
                >
                  Instalar ahora
                </button>
              </div>
            </div>
          )}

          {/* Installer launched */}
          {uiState === 'installing' && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[#102218] border border-[#4ade80]/40 text-[#bbf7d0]">
              <CheckCircle2 className="w-4 h-4 text-[#4ade80] shrink-0 mt-0.5" />
              <div className="leading-relaxed">
                Se abrió el instalador de Android. Confirma <strong>Actualizar</strong> para instalar la nueva versión sin perder tu garaje ni progreso.
              </div>
            </div>
          )}

          {/* Release summary */}
          {release && uiState !== 'downloading' && (
            <div
              className={`p-3.5 rounded-lg border space-y-2.5 ${
                release.hasUpdate
                  ? 'bg-[#1a1a12] border-[#f59e0b]/45'
                  : 'bg-[#102218]/60 border-[#4ade80]/30'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div
                    className={`font-bold text-sm ${
                      release.hasUpdate ? 'text-[#f59e0b]' : 'text-[#4ade80]'
                    }`}
                  >
                    {release.hasUpdate
                      ? `Nueva versión disponible: ${release.tagName}`
                      : `Ya tienes la última versión (${release.tagName})`}
                  </div>
                  <div className="text-[11px] text-[#eef2f5]/65 mt-0.5 font-mono">
                    {release.apkName
                      ? `${release.apkName} · ${formatBytes(release.apkSizeBytes)}`
                      : 'Sin archivo .apk adjunto en este release'}
                  </div>
                </div>
                {release.hasUpdate ? (
                  <Download className="w-4 h-4 text-[#f59e0b] shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-[#4ade80] shrink-0 mt-0.5" />
                )}
              </div>

              {release.releaseNotes && (
                <div className="max-h-28 overflow-y-auto racing-scroll p-2.5 rounded-md bg-[#090d11]/70 border border-white/10 text-[11px] leading-relaxed text-[#eef2f5]/80 whitespace-pre-wrap">
                  {release.releaseNotes}
                </div>
              )}

              {release.hasUpdate && (
                <button
                  type="button"
                  onClick={handleDownloadAndInstall}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#f59e0b] hover:bg-[#fbbf24] text-[#090d11] font-extrabold text-sm cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  {appInfo?.isNative
                    ? release.apkUrl
                      ? 'Descargar e instalar APK'
                      : 'Ver release en GitHub'
                    : release.apkUrl
                      ? 'Descargar último APK'
                      : 'Ver release en GitHub'}
                </button>
              )}

              <button
                type="button"
                onClick={() => openReleaseUrl(release.releaseUrl)}
                className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#16202a] hover:bg-[#1e2c3a] border border-white/10 text-[11px] font-semibold text-[#eef2f5]/85 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#38bdf8]" />
                Abrir página del release en GitHub
              </button>
            </div>
          )}

          {/* Check button */}
          <button
            type="button"
            onClick={() => handleCheck()}
            disabled={isBusy}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#16202a] hover:bg-[#1e2c3a] border border-white/15 font-bold text-xs disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 text-[#f59e0b] ${uiState === 'checking' ? 'animate-spin' : ''}`} />
            {uiState === 'checking'
              ? 'Buscando en GitHub...'
              : 'Buscar actualización ahora'}
          </button>
        </div>
      </div>
    </div>
  );
}
