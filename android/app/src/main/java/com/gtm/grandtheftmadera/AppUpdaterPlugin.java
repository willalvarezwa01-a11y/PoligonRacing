package com.gtm.grandtheftmadera;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

@CapacitorPlugin(name = "AppUpdater")
public class AppUpdaterPlugin extends Plugin {
    private static final String APK_DIR = "updates";
    private static final String APK_FILENAME = "Poligon-Racing.apk";
    private static final int MAX_REDIRECTS = 8;
    private static final int CONNECT_TIMEOUT_MS = 15000;
    private static final int READ_TIMEOUT_MS = 30000;

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final AtomicBoolean cancelRequested = new AtomicBoolean(false);
    private final AtomicBoolean downloading = new AtomicBoolean(false);

    @Override
    protected void handleOnDestroy() {
        cancelRequested.set(true);
        executor.shutdownNow();
        super.handleOnDestroy();
    }

    @PluginMethod
    public void getAppInfo(PluginCall call) {
        try {
            Context ctx = getContext();
            PackageManager pm = ctx.getPackageManager();
            PackageInfo info = pm.getPackageInfo(ctx.getPackageName(), 0);
            long versionCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                ? info.getLongVersionCode()
                : info.versionCode;

            JSObject ret = new JSObject();
            ret.put("versionName", info.versionName != null ? info.versionName : "1.0.0");
            ret.put("versionCode", versionCode);
            ret.put("packageName", ctx.getPackageName());
            ret.put("isNative", true);
            ret.put("canInstallPackages", isInstallPermissionGranted(ctx));
            ret.put("hasDownloadedApk", isValidApkFile(getApkFile(ctx)));
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("No se pudo leer la información de la app.", e);
        }
    }

    @PluginMethod
    public void canRequestPackageInstalls(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("allowed", isInstallPermissionGranted(getContext()));
        call.resolve(ret);
    }

    @PluginMethod
    public void openInstallPermissionSettings(PluginCall call) {
        try {
            Context ctx = getContext();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                Intent intent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES);
                intent.setData(Uri.parse("package:" + ctx.getPackageName()));
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(intent);
            }
            call.resolve();
        } catch (Exception e) {
            call.reject("No se pudieron abrir los ajustes de instalación.", e);
        }
    }

    @PluginMethod
    public void cancelDownload(PluginCall call) {
        cancelRequested.set(true);
        call.resolve();
    }

    @PluginMethod
    public void downloadAndInstall(PluginCall call) {
        String downloadUrl = call.getString("url");
        if (!isAllowedDownloadUrl(downloadUrl)) {
            call.reject("URL de descarga inválida o no permitida. Solo se aceptan enlaces HTTPS de GitHub.");
            return;
        }
        if (!downloading.compareAndSet(false, true)) {
            call.reject("Ya hay una descarga en curso.");
            return;
        }

        cancelRequested.set(false);
        Context ctx = getContext().getApplicationContext();

        executor.execute(() -> {
            HttpURLConnection conn = null;
            File targetFile = getApkFile(ctx);
            File tempFile = new File(targetFile.getParentFile(), APK_FILENAME + ".part");
            try {
                File dir = targetFile.getParentFile();
                if (dir != null && !dir.exists() && !dir.mkdirs()) {
                    throw new IllegalStateException("No se pudo crear la carpeta de actualización.");
                }
                if (tempFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    tempFile.delete();
                }

                conn = openValidatedConnection(downloadUrl);
                int statusCode = conn.getResponseCode();
                if (statusCode < 200 || statusCode >= 300) {
                    throw new IllegalStateException("Error al descargar el APK (HTTP " + statusCode + ").");
                }

                long totalBytes = conn.getContentLengthLong();
                long downloadedBytes = 0;
                int lastPercent = -1;
                long lastEmitMs = 0;

                try (InputStream in = conn.getInputStream();
                     FileOutputStream out = new FileOutputStream(tempFile)) {
                    byte[] buffer = new byte[16384];
                    int read;
                    while ((read = in.read(buffer)) != -1) {
                        if (cancelRequested.get()) {
                            //noinspection ResultOfMethodCallIgnored
                            tempFile.delete();
                            JSObject ret = new JSObject();
                            ret.put("status", "canceled");
                            call.resolve(ret);
                            return;
                        }
                        out.write(buffer, 0, read);
                        downloadedBytes += read;

                        long now = System.currentTimeMillis();
                        int percent = totalBytes > 0
                            ? (int) Math.min(100, Math.round((downloadedBytes * 100.0) / totalBytes))
                            : -1;
                        if (percent != lastPercent && (now - lastEmitMs >= 120 || percent == 100)) {
                            lastPercent = percent;
                            lastEmitMs = now;
                            emitProgress(percent, downloadedBytes, totalBytes);
                        }
                    }
                    out.flush();
                }

                if (!isValidApkFile(tempFile)) {
                    //noinspection ResultOfMethodCallIgnored
                    tempFile.delete();
                    throw new IllegalStateException("El archivo descargado no es un APK válido.");
                }

                if (targetFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    targetFile.delete();
                }
                if (!tempFile.renameTo(targetFile)) {
                    throw new IllegalStateException("No se pudo guardar el APK descargado.");
                }

                emitProgress(100, downloadedBytes, totalBytes > 0 ? totalBytes : downloadedBytes);

                if (!isInstallPermissionGranted(ctx)) {
                    JSObject ret = new JSObject();
                    ret.put("status", "permission_required");
                    call.resolve(ret);
                    return;
                }

                launchInstaller(ctx, targetFile);
                JSObject ret = new JSObject();
                ret.put("status", "installing");
                call.resolve(ret);
            } catch (Exception e) {
                if (tempFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    tempFile.delete();
                }
                call.reject(e.getMessage() != null ? e.getMessage() : "Error al descargar la actualización.", e);
            } finally {
                if (conn != null) {
                    conn.disconnect();
                }
                downloading.set(false);
            }
        });
    }

    @PluginMethod
    public void installDownloadedApk(PluginCall call) {
        try {
            Context ctx = getContext();
            File apkFile = getApkFile(ctx);
            if (!isValidApkFile(apkFile)) {
                call.reject("No se encontró un APK descargado válido.");
                return;
            }
            if (!isInstallPermissionGranted(ctx)) {
                JSObject ret = new JSObject();
                ret.put("status", "permission_required");
                call.resolve(ret);
                return;
            }
            launchInstaller(ctx, apkFile);
            JSObject ret = new JSObject();
            ret.put("status", "installing");
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("No se pudo abrir el instalador de Android.", e);
        }
    }

    @PluginMethod
    public void openExternalUrl(PluginCall call) {
        String urlStr = call.getString("url");
        if (!isAllowedExternalUrl(urlStr)) {
            call.reject("Enlace HTTPS inválido.");
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(urlStr));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("No se pudo abrir el enlace externo.", e);
        }
    }

    private void emitProgress(int percent, long downloadedBytes, long totalBytes) {
        JSObject data = new JSObject();
        data.put("percent", percent);
        data.put("downloadedBytes", downloadedBytes);
        data.put("totalBytes", totalBytes);
        notifyListeners("downloadProgress", data);
    }

    private File getApkFile(Context ctx) {
        return new File(new File(ctx.getCacheDir(), APK_DIR), APK_FILENAME);
    }

    private boolean isInstallPermissionGranted(Context ctx) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            return ctx.getPackageManager().canRequestPackageInstalls();
        }
        return true;
    }

    private void launchInstaller(Context ctx, File apkFile) {
        Uri apkUri = FileProvider.getUriForFile(
            ctx,
            ctx.getPackageName() + ".fileprovider",
            apkFile
        );
        Intent intent = new Intent(Intent.ACTION_VIEW);
        intent.setDataAndType(apkUri, "application/vnd.android.package-archive");
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        ctx.startActivity(intent);
    }

    private HttpURLConnection openValidatedConnection(String initialUrl) throws Exception {
        String currentUrl = initialUrl;
        for (int i = 0; i <= MAX_REDIRECTS; i++) {
            if (!isAllowedDownloadUrl(currentUrl)) {
                throw new SecurityException("Redirección bloqueada: host no permitido.");
            }
            URL url = new URL(currentUrl);
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(CONNECT_TIMEOUT_MS);
            conn.setReadTimeout(READ_TIMEOUT_MS);
            conn.setRequestProperty("User-Agent", "PoligonRacing-AndroidUpdater");
            conn.setRequestProperty("Accept", "application/octet-stream");
            conn.connect();

            int code = conn.getResponseCode();
            if (code == HttpURLConnection.HTTP_MOVED_PERM
                || code == HttpURLConnection.HTTP_MOVED_TEMP
                || code == HttpURLConnection.HTTP_SEE_OTHER
                || code == 307
                || code == 308) {
                String location = conn.getHeaderField("Location");
                conn.disconnect();
                if (location == null || location.isEmpty()) {
                    throw new IllegalStateException("Redirección inválida del servidor.");
                }
                currentUrl = new URL(url, location).toString();
                continue;
            }
            return conn;
        }
        throw new IllegalStateException("Demasiadas redirecciones al descargar el APK.");
    }

    private boolean isAllowedDownloadUrl(String urlStr) {
        if (urlStr == null || urlStr.isEmpty()) return false;
        try {
            URL url = new URL(urlStr);
            if (!"https".equalsIgnoreCase(url.getProtocol())) return false;
            String host = url.getHost().toLowerCase(Locale.US);
            return host.equals("github.com")
                || host.equals("api.github.com")
                || host.endsWith(".githubusercontent.com");
        } catch (Exception e) {
            return false;
        }
    }

    private boolean isAllowedExternalUrl(String urlStr) {
        if (urlStr == null || urlStr.isEmpty()) return false;
        try {
            URL url = new URL(urlStr);
            return "https".equalsIgnoreCase(url.getProtocol()) && url.getHost() != null && !url.getHost().isEmpty();
        } catch (Exception e) {
            return false;
        }
    }

    private boolean isValidApkFile(File file) {
        if (file == null || !file.exists() || !file.isFile() || file.length() < 1024) {
            return false;
        }
        try (FileInputStream fis = new FileInputStream(file)) {
            byte[] header = new byte[4];
            if (fis.read(header) != 4) return false;
            return header[0] == 0x50 && header[1] == 0x4B && header[2] == 0x03 && header[3] == 0x04;
        } catch (Exception e) {
            return false;
        }
    }
}
