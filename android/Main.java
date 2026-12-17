package com.nastylex.openworld;

import android.app.Activity;
import android.app.AlertDialog;
import android.os.Bundle;
import android.webkit.*;
import android.Manifest;
import android.content.pm.PackageManager;
import java.io.IOException;

public class Main extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private WebView browser;
    private GeolocationPermissions.Callback callback;
    private String origin;

    public void onCreate(Bundle state) {
        super.onCreate(state);
        browser = new WebView(this);
        browser.setOnApplyWindowInsetsListener((view, insets) -> {
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets;
        });
        setContentView(browser);
        WebSettings settings = browser.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setGeolocationEnabled(true);
        browser.setWebViewClient(new WebViewClient() {
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (!HOST.equals(request.getUrl().getHost())) return null;
                String path = request.getUrl().getPath().substring(1);
                String mime = android.webkit.MimeTypeMap.getSingleton()
                    .getMimeTypeFromExtension(path.substring(path.lastIndexOf('.') + 1));
                if (path.endsWith(".js")) mime = "text/javascript";
                if (path.endsWith(".woff2")) mime = "font/woff2";
                if (mime == null) mime = "application/octet-stream";
                try {
                    return new WebResourceResponse(mime, "UTF-8", getAssets().open(path));
                } catch (IOException error) {
                    return new WebResourceResponse("text/plain", "UTF-8", null);
                }
            }
        });
        browser.setWebChromeClient(new WebChromeClient() {
            public void onGeolocationPermissionsShowPrompt(String site, GeolocationPermissions.Callback pending) {
                new AlertDialog.Builder(Main.this).setTitle("Allow location for running?")
                    .setMessage(site).setCancelable(false)
                    .setNegativeButton("Deny", (d, i) -> pending.invoke(site, false, false))
                    .setPositiveButton("Allow", (d, i) -> {
                        if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                            pending.invoke(site, true, false);
                        } else {
                            origin = site;
                            callback = pending;
                            requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION,
                                Manifest.permission.ACCESS_COARSE_LOCATION}, 1);
                        }
                    }).show();
            }
        });
        browser.loadUrl("https://" + HOST + "/index.html");
    }

    public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (callback != null) {
            callback.invoke(origin, checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)
                == PackageManager.PERMISSION_GRANTED, false);
            callback = null;
        }
    }

    public void onBackPressed() {
        if (browser.canGoBack()) browser.goBack();
        else moveTaskToBack(true);
    }
}
