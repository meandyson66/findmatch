package com.meandyson.findmatch;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import java.util.Collections;

public class MainActivity extends Activity {
    private static final String START_URL = "https://appassets.androidplatform.net/index.html";
    private WebView webView;
    private ApkUpdater updater;
    private static final Uri ACCOUNT_ORIGIN = Uri.parse(BuildConfig.ACCOUNT_ORIGIN);

    private static boolean isAccountPage(Uri uri) {
        return !BuildConfig.ACCOUNT_ORIGIN.isEmpty()
                && "https".equalsIgnoreCase(uri.getScheme())
                && ACCOUNT_ORIGIN.getHost().equalsIgnoreCase(uri.getHost())
                && (ACCOUNT_ORIGIN.getPort() == -1 ? 443 : ACCOUNT_ORIGIN.getPort())
                        == (uri.getPort() == -1 ? 443 : uri.getPort());
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setUserAgentString(settings.getUserAgentString()
                + " FindMatchAndroid/" + BuildConfig.VERSION_CODE + "/" + BuildConfig.VERSION_NAME);
        updater = new ApkUpdater(this, ACCOUNT_ORIGIN);
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            String trustedOrigin = BuildConfig.ACCOUNT_ORIGIN.isEmpty()
                    ? "https://appassets.androidplatform.net"
                    : ACCOUNT_ORIGIN.getScheme() + "://" + ACCOUNT_ORIGIN.getAuthority();
            WebViewCompat.addWebMessageListener(webView, "FindMatchUpdater",
                    Collections.singleton(trustedOrigin), (view, message, source, mainFrame, reply) -> {
                        if (mainFrame && message.getData() != null) updater.start(message.getData(), reply);
                    });
        }
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        final WebViewAssetLoader assetLoader =
                new WebViewAssetLoader.Builder()
                        .addPathHandler("/", new WebViewAssetLoader.AssetsPathHandler(this))
                        .build();

        webView.setWebViewClient(
                new WebViewClient() {
                    @Override
                    public WebResourceResponse shouldInterceptRequest(
                            WebView view, WebResourceRequest request) {
                        return assetLoader.shouldInterceptRequest(request.getUrl());
                    }

                    @Override
                    public boolean shouldOverrideUrlLoading(
                            WebView view, WebResourceRequest request) {
                        Uri uri = request.getUrl();
                        if (uri == null) {
                            return false;
                        }
                        if (!BuildConfig.ACCOUNT_ORIGIN.isEmpty()) {
                            if (isAccountPage(uri)) return false;
                            if (request.isForMainFrame() && "https".equalsIgnoreCase(uri.getScheme())) {
                                try {
                                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                                } catch (ActivityNotFoundException ignored) {
                                    // No external browser is installed.
                                }
                            }
                            return true;
                        }
                        String host = uri.getHost();
                        if (host != null
                                && (host.contains("github.com")
                                        || host.contains("github.io")
                                        || host.contains("raw.githubusercontent.com"))) {
                            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
                            startActivity(intent);
                            return true;
                        }
                        return false;
                    }

                    @Override
                    public void onPageFinished(WebView view, String url) {
                        view.evaluateJavascript(
                                "document.documentElement.classList.add('android-app')",
                                null
                        );
                    }
                }
        );
        webView.setWebChromeClient(new WebChromeClient());
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        setContentView(webView);
        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            webView.loadUrl(BuildConfig.ACCOUNT_ORIGIN.isEmpty() ? START_URL : BuildConfig.ACCOUNT_ORIGIN);
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == ApkUpdater.INSTALL_PERMISSION_REQUEST) updater.onPermissionReturned();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        webView.saveState(outState);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (webView.canGoBack()) {
            webView.goBack();
            return;
        }
        super.onBackPressed();
    }
}