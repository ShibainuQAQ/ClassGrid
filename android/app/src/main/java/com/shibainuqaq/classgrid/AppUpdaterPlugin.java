package com.shibainuqaq.classgrid;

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

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "AppUpdater")
public class AppUpdaterPlugin extends Plugin {

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private volatile boolean isDownloading = false;

    @PluginMethod
    public void getAppVersion(PluginCall call) {
        try {
            Context ctx = getContext();
            PackageManager pm = ctx.getPackageManager();
            PackageInfo info = pm.getPackageInfo(ctx.getPackageName(), 0);
            long versionCode;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                versionCode = info.getLongVersionCode();
            } else {
                versionCode = info.versionCode;
            }
            JSObject ret = new JSObject();
            ret.put("versionName", info.versionName != null ? info.versionName : "1.0.0");
            ret.put("versionCode", versionCode);
            ret.put("isNative", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("读取应用版本失败: " + e.getMessage(), e);
        }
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
            call.reject("打开安装权限设置失败: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void downloadAndInstall(PluginCall call) {
        String rawUrl = call.getString("url", "");
        String rawFileName = call.getString("fileName", "ClassGrid-update.apk");

        if (rawUrl == null || !rawUrl.startsWith("https://")) {
            call.reject("仅支持 HTTPS 下载地址");
            return;
        }

        if (isDownloading) {
            call.reject("正在下载更新中，请稍候");
            return;
        }

        Context ctx = getContext();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !ctx.getPackageManager().canRequestPackageInstalls()) {
            try {
                Intent intent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES);
                intent.setData(Uri.parse("package:" + ctx.getPackageName()));
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(intent);
            } catch (Exception ignored) {
                // UI will also offer a manual button to open settings
            }
            JSObject ret = new JSObject();
            ret.put("startedInstall", false);
            ret.put("needsPermission", true);
            call.resolve(ret);
            return;
        }

        String safeFileName = (rawFileName == null ? "ClassGrid-update.apk" : rawFileName)
                .replaceAll("[^a-zA-Z0-9._-]", "_");
        if (!safeFileName.toLowerCase().endsWith(".apk")) {
            safeFileName = safeFileName + ".apk";
        }
        final String finalFileName = safeFileName;
        final String finalUrl = rawUrl;

        isDownloading = true;
        executor.execute(() -> {
            HttpURLConnection conn = null;
            File outFile = null;
            try {
                File updatesDir = new File(ctx.getCacheDir(), "updates");
                if (!updatesDir.exists() && !updatesDir.mkdirs()) {
                    throw new IllegalStateException("无法创建缓存目录");
                }

                // Clean up older cached APKs
                File[] existing = updatesDir.listFiles();
                if (existing != null) {
                    for (File f : existing) {
                        if (f.isFile() && f.getName().endsWith(".apk")) {
                            //noinspection ResultOfMethodCallIgnored
                            f.delete();
                        }
                    }
                }

                outFile = new File(updatesDir, finalFileName);
                conn = openWithRedirects(finalUrl, 5);

                int code = conn.getResponseCode();
                if (code < 200 || code >= 300) {
                    throw new IllegalStateException("下载失败，HTTP 状态码: " + code);
                }

                long totalBytes = Build.VERSION.SDK_INT >= Build.VERSION_CODES.N
                        ? conn.getContentLengthLong()
                        : conn.getContentLength();

                emitProgress(0, 0, Math.max(totalBytes, 0));

                long downloaded = 0;
                long lastEmit = 0;
                byte[] buffer = new byte[16 * 1024];

                try (InputStream in = new BufferedInputStream(conn.getInputStream());
                     FileOutputStream out = new FileOutputStream(outFile)) {
                    int n;
                    while ((n = in.read(buffer)) != -1) {
                        out.write(buffer, 0, n);
                        downloaded += n;
                        long now = System.currentTimeMillis();
                        if (now - lastEmit >= 150) {
                            lastEmit = now;
                            int percent = totalBytes > 0
                                    ? (int) Math.min(99, Math.round((downloaded * 100.0) / totalBytes))
                                    : 0;
                            emitProgress(percent, downloaded, Math.max(totalBytes, 0));
                        }
                    }
                    out.flush();
                }

                if (outFile.length() == 0) {
                    throw new IllegalStateException("下载的 APK 文件为空");
                }

                emitProgress(100, downloaded, Math.max(totalBytes, downloaded));

                Uri apkUri = FileProvider.getUriForFile(
                        ctx,
                        ctx.getPackageName() + ".fileprovider",
                        outFile
                );
                Intent installIntent = new Intent(Intent.ACTION_VIEW);
                installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                installIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                ctx.startActivity(installIntent);

                JSObject ret = new JSObject();
                ret.put("startedInstall", true);
                ret.put("needsPermission", false);
                call.resolve(ret);
            } catch (Exception e) {
                if (outFile != null && outFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    outFile.delete();
                }
                call.reject("下载或安装失败: " + e.getMessage(), e);
            } finally {
                if (conn != null) {
                    conn.disconnect();
                }
                isDownloading = false;
            }
        });
    }

    private HttpURLConnection openWithRedirects(String urlStr, int maxRedirects) throws Exception {
        String current = urlStr;
        for (int i = 0; i <= maxRedirects; i++) {
            URL url = new URL(current);
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(30000);
            conn.setRequestProperty("User-Agent", "ClassGrid-Android");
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
                    throw new IllegalStateException("重定向地址为空");
                }
                URL next = new URL(url, location);
                if (!"https".equalsIgnoreCase(next.getProtocol())) {
                    throw new IllegalStateException("重定向协议不安全: " + next.getProtocol());
                }
                current = next.toString();
                continue;
            }
            return conn;
        }
        throw new IllegalStateException("重定向次数过多");
    }

    private void emitProgress(int percent, long downloadedBytes, long totalBytes) {
        JSObject data = new JSObject();
        data.put("percent", percent);
        data.put("downloadedBytes", downloadedBytes);
        data.put("totalBytes", totalBytes);
        notifyListeners("downloadProgress", data);
    }

    @Override
    protected void handleOnDestroy() {
        executor.shutdownNow();
        super.handleOnDestroy();
    }
}
