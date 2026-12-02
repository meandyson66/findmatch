package com.meandyson.findmatch;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.FileProvider;
import androidx.webkit.JavaScriptReplyProxy;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URL;
import java.util.Arrays;
import java.util.HashSet;

import javax.net.ssl.HttpsURLConnection;

final class ApkUpdater {
    static final int INSTALL_PERMISSION_REQUEST = 392;
    private static final long MAX_APK_BYTES = 150L * 1024 * 1024;
    private static final String APK_MIME = "application/vnd.android.package-archive";
    private final Activity activity;
    private final Uri accountOrigin;
    private File pendingApk;
    private JavaScriptReplyProxy reply;
    private boolean downloading;

    ApkUpdater(Activity activity, Uri accountOrigin) {
        this.activity = activity;
        this.accountOrigin = accountOrigin;
    }

    void start(String message, JavaScriptReplyProxy sender) {
        if (downloading || pendingApk != null) {
            send(sender, "downloading", "更新正在处理，请稍候。");
            return;
        }
        final URL url;
        final long versionCode;
        try {
            JSONObject request = new JSONObject(message);
            url = new URL(request.getString("url"));
            versionCode = request.getLong("versionCode");
            if (versionCode <= BuildConfig.VERSION_CODE || !allows(url, false)) {
                throw new IllegalArgumentException();
            }
        } catch (Exception error) {
            send(sender, "error", "更新地址或版本无效。");
            return;
        }

        reply = sender;
        downloading = true;
        send(sender, "downloading", "正在下载更新，请保持应用开启。");
        new Thread(() -> {
            File apk = null;
            try {
                apk = download(url);
                verify(apk, versionCode);
                File ready = apk;
                activity.runOnUiThread(() -> {
                    downloading = false;
                    if (activity.isDestroyed()) {
                        ready.delete();
                        return;
                    }
                    pendingApk = ready;
                    installOrAskPermission();
                });
            } catch (Exception error) {
                if (apk != null) apk.delete();
                activity.runOnUiThread(() -> {
                    downloading = false;
                    if (!activity.isDestroyed()) {
                        send(reply, "error", "下载失败或安装包未通过校验，请重试。");
                    }
                });
            }
        }, "findmatch-apk-download").start();
    }

    private boolean allows(URL url, boolean redirected) {
        if (!"https".equalsIgnoreCase(url.getProtocol()) || url.getUserInfo() != null) return false;
        int port = url.getPort() == -1 ? 443 : url.getPort();
        String host = url.getHost();
        if (accountOrigin.getHost() != null && host.equalsIgnoreCase(accountOrigin.getHost())
                && port == (accountOrigin.getPort() == -1 ? 443 : accountOrigin.getPort())) {
            return url.getPath().endsWith(".apk");
        }
        if (port != 443) return false;
        if ("github.com".equalsIgnoreCase(host)) {
            return url.getPath().matches("/meandyson66/findmatch/releases/download/[A-Za-z0-9._-]+/app-release\\.apk");
        }
        return redirected && ("release-assets.githubusercontent.com".equalsIgnoreCase(host)
                || "objects.githubusercontent.com".equalsIgnoreCase(host));
    }

    private File download(URL url) throws IOException {
        File directory = new File(activity.getCacheDir(), "updates");
        if (!directory.isDirectory() && !directory.mkdirs()) throw new IOException("Update cache unavailable");
        File[] cached = directory.listFiles();
        if (cached != null) {
            for (File previous : cached) {
                if (previous.getName().endsWith(".apk")) previous.delete();
            }
        }
        File apk = File.createTempFile("findmatch-", ".apk", directory);
        boolean complete = false;
        try {
            for (int redirects = 0; redirects <= 5; redirects++) {
                if (!allows(url, redirects != 0)) throw new IOException("Untrusted update URL");
                HttpsURLConnection connection = (HttpsURLConnection) url.openConnection();
                connection.setConnectTimeout(15000);
                connection.setReadTimeout(20000);
                connection.setInstanceFollowRedirects(false);
                try {
                    int status = connection.getResponseCode();
                    if (status == 301 || status == 302 || status == 303 || status == 307 || status == 308) {
                        String location = connection.getHeaderField("Location");
                        if (location == null) throw new IOException("Missing redirect location");
                        url = new URL(url, location);
                        continue;
                    }
                    long size = connection.getContentLengthLong();
                    if (status != 200 || size > MAX_APK_BYTES) throw new IOException("Invalid APK response");
                    try (InputStream input = connection.getInputStream();
                         FileOutputStream output = new FileOutputStream(apk)) {
                        byte[] buffer = new byte[32 * 1024];
                        long total = 0;
                        for (int count; (count = input.read(buffer)) != -1;) {
                            total += count;
                            if (total > MAX_APK_BYTES) throw new IOException("APK was too large");
                            output.write(buffer, 0, count);
                        }
                        if (total == 0 || (size >= 0 && total != size)) throw new IOException("Incomplete APK");
                    }
                    complete = true;
                    return apk;
                } finally {
                    connection.disconnect();
                }
            }
            throw new IOException("Too many redirects");
        } finally {
            if (!complete) apk.delete();
        }
    }

    @SuppressWarnings("deprecation")
    private void verify(File apk, long expectedVersion) throws Exception {
        PackageManager manager = activity.getPackageManager();
        PackageInfo incoming = manager.getPackageArchiveInfo(apk.getAbsolutePath(), PackageManager.GET_SIGNATURES);
        PackageInfo current = manager.getPackageInfo(activity.getPackageName(), PackageManager.GET_SIGNATURES);
        if (incoming == null || incoming.signatures == null || current.signatures == null
                || !activity.getPackageName().equals(incoming.packageName)
                || !new HashSet<>(Arrays.asList(current.signatures)).equals(new HashSet<>(Arrays.asList(incoming.signatures)))) {
            throw new IOException("Unexpected APK identity or signature");
        }
        long actualVersion = Build.VERSION.SDK_INT >= 28 ? incoming.getLongVersionCode() : incoming.versionCode;
        if (actualVersion != expectedVersion || actualVersion <= BuildConfig.VERSION_CODE) {
            throw new IOException("Unexpected APK version");
        }
    }

    private void installOrAskPermission() {
        try {
            if (!activity.getPackageManager().canRequestPackageInstalls()) {
                send(reply, "permission", "请允许此应用安装更新，返回后继续。");
                Intent settings = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.fromParts("package", activity.getPackageName(), null));
                activity.startActivityForResult(settings, INSTALL_PERMISSION_REQUEST);
                return;
            }
            launchInstaller();
        } catch (RuntimeException error) {
            failInstallation("无法打开安装界面，请重试。");
        }
    }

    void onPermissionReturned() {
        if (pendingApk == null) return;
        if (!activity.getPackageManager().canRequestPackageInstalls()) {
            failInstallation("安装权限未开启，可以重新点击更新。");
            return;
        }
        try {
            launchInstaller();
        } catch (RuntimeException error) {
            failInstallation("无法打开安装界面，请重试。");
        }
    }

    private void launchInstaller() {
        Uri content = FileProvider.getUriForFile(activity, activity.getPackageName() + ".updates", pendingApk);
        Intent install = new Intent(Intent.ACTION_VIEW)
                .setDataAndType(content, APK_MIME)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        install.setClipData(ClipData.newRawUri("FindMatch update", content));
        activity.startActivity(install);
        pendingApk = null;
        send(reply, "installer", "下载完成，请在系统界面确认安装。");
    }

    private void failInstallation(String message) {
        if (pendingApk != null) pendingApk.delete();
        pendingApk = null;
        send(reply, "error", message);
    }

    private static void send(JavaScriptReplyProxy sender, String status, String text) {
        try {
            sender.postMessage(new JSONObject().put("status", status).put("text", text).toString());
        } catch (JSONException | IllegalStateException ignored) {
            // The WebView may have navigated since the download was requested.
        }
    }
}
