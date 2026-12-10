package com.webview.myapplication;

import android.app.Activity;
import android.app.DownloadManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Message;
import android.os.Environment;
import android.text.TextUtils;
import android.view.KeyEvent;
import android.view.Menu;
import android.view.MenuItem;
import android.view.View;
import android.view.ViewGroup;
import android.view.inputmethod.EditorInfo;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.Button;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

/**
 * Native in-app browser.
 *
 * ROOT-CAUSE NOTE (ERR_BLOCKED_BY_RESPONSE on google.com):
 * The previous implementation rendered web pages inside an <iframe> within the
 * app shell's WebView. Google (and most major sites) send anti-framing response
 * headers (X-Frame-Options / CSP frame-ancestors). Chromium blocks such
 * *subframe* navigations with net::ERR_BLOCKED_BY_RESPONSE regardless of any
 * WebViewClient configuration, because the block happens below the WebView API
 * layer, at response-header processing for the frame document.
 *
 * This activity loads pages as TOP-LEVEL navigations in a dedicated native
 * WebView, so framing headers do not apply and normal sites load correctly.
 *
 * Deliberate configuration:
 *  - shouldOverrideUrlLoading returns FALSE for http/https: the WebView loads
 *    the URL itself (no intent hand-off, no manual loadUrl double-navigation).
 *  - shouldInterceptRequest is NOT overridden: no request/response filtering,
 *    no custom WebResourceResponse. (Returning a malformed intercepted
 *    response is a classic cause of ERR_BLOCKED_BY_RESPONSE; we intercept
 *    nothing, so the network stack behaves like stock Chrome.)
 *  - No custom headers are injected on navigations.
 *  - JavaScript + DOM storage + database enabled (modern sites require them).
 *  - Cookies enabled, including third-party (login flows / redirects).
 *  - Mixed content: COMPATIBILITY mode (HTTPS pages with http subresources
 *    still work; active mixed content kept at platform default behaviour).
 *  - Safe Browsing left at platform default (enabled).
 */
public class BrowserActivity extends Activity {

    public static final String EXTRA_URL = "extra_url";

    private static final int FILE_CHOOSER_REQUEST = 1001;
    private static final String DESKTOP_UA =
            "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
            + "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

    private WebView webView;
    private WebView popupWebView;
    private EditText addressBar;
    private ProgressBar progressBar;
    private Button backButton;
    private Button forwardButton;
    private Button reloadButton;
    private FrameLayout customViewContainer;
    private View customView;
    private WebChromeClient.CustomViewCallback customViewCallback;
    private ValueCallback<Uri[]> filePathCallback;
    private boolean desktopMode = false;
    private String mobileUserAgent;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_browser);

        webView = findViewById(R.id.browserWebView);
        addressBar = findViewById(R.id.addressBar);
        progressBar = findViewById(R.id.progressBar);
        backButton = findViewById(R.id.btnBack);
        forwardButton = findViewById(R.id.btnForward);
        reloadButton = findViewById(R.id.btnReload);
        customViewContainer = findViewById(R.id.webContainer);

        configureWebView();

        backButton.setOnClickListener(v -> {
            if (webView != null && webView.canGoBack()) webView.goBack();
        });
        forwardButton.setOnClickListener(v -> {
            if (webView != null && webView.canGoForward()) webView.goForward();
        });
        reloadButton.setOnClickListener(v -> {
            if (webView != null) webView.reload();
        });

        addressBar.setOnEditorActionListener((TextView v, int actionId, KeyEvent event) -> {
            if (actionId == EditorInfo.IME_ACTION_GO
                    || (event != null && event.getKeyCode() == KeyEvent.KEYCODE_ENTER)) {
                loadFromUserInput(addressBar.getText().toString());
                return true;
            }
            return false;
        });
        addressBar.setOnFocusChangeListener((v, hasFocus) -> {
            if (hasFocus) addressBar.selectAll();
        });

        String targetUrl = resolveInitialUrl();
        if (!TextUtils.isEmpty(targetUrl)) {
            webView.loadUrl(targetUrl);
        } else {
            webView.loadUrl("https://www.google.com/");
        }
    }

    private void configureWebView() {
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setBuiltInZoomControls(true);
        settings.setDisplayZoomControls(false);
        settings.setSupportMultipleWindows(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        if (Build.VERSION.SDK_INT >= 26) {
            // Platform default is enabled; set explicitly so it is never
            // silently disabled by a future edit.
            settings.setSafeBrowsingEnabled(true);
        }
        mobileUserAgent = settings.getUserAgentString().replace("; wv", "");
        settings.setUserAgentString(mobileUserAgent);
        settings.setSupportMultipleWindows(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(true);

        CookieManager cookieManager = CookieManager.getInstance();
        cookieManager.setAcceptCookie(true);
        cookieManager.setAcceptThirdPartyCookies(webView, true);

        webView.setWebViewClient(new BrowserWebViewClient());
        webView.setWebChromeClient(new BrowserWebChromeClient());
        webView.setDownloadListener(new BrowserDownloadListener());
    }

    private String resolveInitialUrl() {
        Intent intent = getIntent();
        if (intent != null) {
            String extra = intent.getStringExtra(EXTRA_URL);
            if (!TextUtils.isEmpty(extra)) return normalizeUrl(extra);
            Uri data = intent.getData();
            if (data != null && !TextUtils.isEmpty(data.toString())) {
                return normalizeUrl(data.toString());
            }
        }
        return null;
    }

    private void closePopupWebView() {
        if (popupWebView != null) {
            try {
                popupWebView.stopLoading();
                popupWebView.loadUrl("about:blank");
                popupWebView.destroy();
            } catch (Exception ignored) {
            }
            popupWebView = null;
        }
    }

    /** Mirrors the web layer's rule: no dot / has spaces -> Google search. */
    static String normalizeUrl(String raw) {
        if (raw == null) return "";
        String input = raw.trim();
        if (input.isEmpty()) return "";
        String lower = input.toLowerCase();
        if (lower.startsWith("http://") || lower.startsWith("https://")) return input;
        if (!input.contains(" ") && input.contains(".") && !input.contains(" ")) {
            return "https://" + input;
        }
        return "https://www.google.com/search?q=" + Uri.encode(input);
    }

    private void loadFromUserInput(String raw) {
        String url = normalizeUrl(raw);
        if (!TextUtils.isEmpty(url)) webView.loadUrl(url);
        addressBar.clearFocus();
    }

    private void updateToolbarState() {
        if (webView == null) return;
        backButton.setEnabled(webView.canGoBack());
        forwardButton.setEnabled(webView.canGoForward());
        backButton.setAlpha(webView.canGoBack() ? 1f : 0.35f);
        forwardButton.setAlpha(webView.canGoForward() ? 1f : 0.35f);
    }

    private class BrowserWebViewClient extends WebViewClient {

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            String scheme = uri.getScheme();
            if (scheme == null) return false;
            scheme = scheme.toLowerCase();
            if (scheme.equals("http") || scheme.equals("https")
                    || scheme.equals("about") || scheme.equals("data")
                    || scheme.equals("blob")) {
                // Normal web navigation: let the WebView handle it natively.
                // Returning false here is essential — returning true without
                // loading (or loading manually AND returning true) breaks
                // redirects/POSTs and can surface as blocked navigations.
                return false;
            }
            if (scheme.equals("intent")) {
                try {
                    Intent intent = Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME);
                    if (intent != null) startActivity(intent);
                } catch (Exception ignored) {
                    // No handler installed: swallow, stay in browser.
                }
                return true;
            }
            // tel:, mailto:, sms:, geo:, market:, etc. -> external handler app.
            try {
                Intent intent = new Intent(Intent.ACTION_VIEW, uri);
                startActivity(intent);
            } catch (Exception ignored) {
                // No handler: ignore instead of erroring the WebView.
            }
            return true;
        }

        @Override
        public void onPageStarted(WebView view, String url, Bitmap favicon) {
            super.onPageStarted(view, url, favicon);
            if (addressBar != null && !addressBar.isFocused()) {
                addressBar.setText(url);
                addressBar.setSelection(url.length());
            }
            updateToolbarState();
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            super.onPageFinished(view, url);
            if (addressBar != null && !addressBar.isFocused()) {
                addressBar.setText(url);
            }
            updateToolbarState();
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request,
                                    WebResourceError error) {
            super.onReceivedError(view, request, error);
            // Only surface main-frame failures. Subresource failures (ads,
            // trackers, fonts) must never replace the visible page.
            if (request != null && request.isForMainFrame()) {
                Toast.makeText(BrowserActivity.this,
                        "Page failed to load: " + error.getDescription(),
                        Toast.LENGTH_LONG).show();
            }
            updateToolbarState();
        }
    }

    private class BrowserWebChromeClient extends WebChromeClient {

        @Override
        public void onProgressChanged(WebView view, int newProgress) {
            if (progressBar == null) return;
            progressBar.setProgress(newProgress);
            progressBar.setVisibility(newProgress >= 100 ? View.GONE : View.VISIBLE);
        }

        @Override
        public boolean onCreateWindow(WebView view, boolean isDialog,
                                      boolean isUserGesture, Message resultMsg) {
            WebView popup = new WebView(BrowserActivity.this);
            popupWebView = popup;
            popup.getSettings().setJavaScriptEnabled(true);
            popup.setWebViewClient(new WebViewClient() {
                @Override
                public boolean shouldOverrideUrlLoading(WebView p, WebResourceRequest r) {
                    String u = r.getUrl() != null ? r.getUrl().toString() : "";
                    if (u.startsWith("http://") || u.startsWith("https://")) {
                        // window.open / target=_blank: load in the main browser
                        // view, exactly like a Chrome tab switch.
                        webView.loadUrl(u);
                        closePopupWebView();
                    }
                    return true;
                }
            });
            WebView.WebViewTransport transport =
                    (WebView.WebViewTransport) resultMsg.obj;
            transport.setWebView(popup);
            resultMsg.sendToTarget();
            return true;
        }

        @Override
        public void onCloseWindow(WebView window) {
            if (window == popupWebView) {
                closePopupWebView();
            }
        }

        @Override
        public void onReceivedTitle(WebView view, String title) {
            super.onReceivedTitle(view, title);
            if (getActionBar() != null && !TextUtils.isEmpty(title)) {
                getActionBar().setTitle(title);
            }
        }

        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                         FileChooserParams params) {
            if (filePathCallback != null) {
                filePathCallback.onReceiveValue(null);
            }
            filePathCallback = callback;
            try {
                Intent intent = params.createIntent();
                intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.getMode()
                        == FileChooserParams.MODE_OPEN_MULTIPLE);
                startActivityForResult(intent, FILE_CHOOSER_REQUEST);
            } catch (Exception e) {
                filePathCallback = null;
                return false;
            }
            return true;
        }

        @Override
        public void onShowCustomView(View view, CustomViewCallback callback) {
            if (customView != null) {
                callback.onCustomViewHidden();
                return;
            }
            customView = view;
            customViewCallback = callback;
            customViewContainer.addView(view, new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            customViewContainer.setVisibility(View.VISIBLE);
            webView.setVisibility(View.GONE);
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR);
        }

        @Override
        public void onHideCustomView() {
            hideCustomView();
        }
    }

    private void hideCustomView() {
        if (customView == null) return;
        customViewContainer.removeView(customView);
        customViewContainer.setVisibility(View.GONE);
        webView.setVisibility(View.VISIBLE);
        if (customViewCallback != null) customViewCallback.onCustomViewHidden();
        customView = null;
        customViewCallback = null;
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
    }

    private class BrowserDownloadListener implements DownloadListener {
        @Override
        public void onDownloadStart(String url, String userAgent, String contentDisposition,
                                    String mimeType, long contentLength) {
            try {
                String fileName = URLUtil.guessFileName(url, contentDisposition, mimeType);
                DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
                String cookies = CookieManager.getInstance().getCookie(url);
                if (!TextUtils.isEmpty(cookies)) {
                    request.addRequestHeader("Cookie", cookies);
                }
                if (!TextUtils.isEmpty(userAgent)) {
                    request.addRequestHeader("User-Agent", userAgent);
                }
                request.setTitle(fileName);
                request.setDescription("Downloading file...");
                request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName);
                DownloadManager manager = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
                if (manager != null) {
                    manager.enqueue(request);
                    Toast.makeText(BrowserActivity.this, "Downloading " + fileName,
                            Toast.LENGTH_SHORT).show();
                }
            } catch (Exception e) {
                Toast.makeText(BrowserActivity.this, "Download failed", Toast.LENGTH_SHORT).show();
            }
        }
    }

    @Override
    public boolean onCreateOptionsMenu(Menu menu) {
        getMenuInflater().inflate(R.menu.browser_menu, menu);
        return true;
    }

    @Override
    public boolean onOptionsItemSelected(MenuItem item) {
        int id = item.getItemId();
        if (id == R.id.action_desktop_mode) {
            desktopMode = !desktopMode;
            WebSettings settings = webView.getSettings();
            settings.setUserAgentString(desktopMode ? DESKTOP_UA : mobileUserAgent);
            settings.setUseWideViewPort(true);
            item.setTitle(desktopMode ? "Mobile site" : "Desktop site");
            webView.reload();
            return true;
        } else if (id == R.id.action_open_external) {
            String url = webView.getUrl();
            if (!TextUtils.isEmpty(url)) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                } catch (Exception ignored) {
                }
            }
            return true;
        }
        return super.onOptionsItemSelected(item);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_CHOOSER_REQUEST) {
            if (filePathCallback != null) {
                Uri[] results = null;
                if (resultCode == RESULT_OK && data != null) {
                    results = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
                }
                filePathCallback.onReceiveValue(results);
                filePathCallback = null;
            }
        }
    }

    @Override
    public void onBackPressed() {
        if (customView != null) {
            hideCustomView();
            return;
        }
        // Android back walks WebView history first; only leaves the browser
        // section when there is nothing left to go back to.
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        closePopupWebView();
        if (webView != null) {
            webView.stopLoading();
            webView.loadUrl("about:blank");
            webView.clearHistory();
            ViewGroup parent = (ViewGroup) webView.getParent();
            if (parent != null) parent.removeView(webView);
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
