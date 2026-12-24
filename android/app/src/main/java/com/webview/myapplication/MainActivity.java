package com.webview.myapplication;

import android.Manifest;
import android.app.Activity;
import android.app.DownloadManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.speech.RecognizerIntent;
import android.text.TextUtils;
import android.content.ContentValues;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.DownloadListener;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.JavascriptInterface;
import android.webkit.URLUtil;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.core.content.FileProvider;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * SoundWave shell activity: hosts the SoundWave web app in a WebView.
 *
 * Note on the in-app browser: web pages are NO LONGER framed inside this
 * WebView (iframe). Framing caused net::ERR_BLOCKED_BY_RESPONSE for sites
 * sending X-Frame-Options / CSP frame-ancestors (Google, YouTube, ...).
 * The web layer now calls SoundWaveNative.openBrowser(url) and native
 * browsing happens in BrowserActivity as a top-level WebView navigation.
 */
public class MainActivity extends Activity {

    private static final String HOME_URL = "https://soundwaveapp.pages.dev/";
    private static final String APK_URL =
            "https://soundwaveapp.pages.dev/soundwave.apk";
    private static final String CHANNEL_ID = "soundwave_media_channel";
    private static final int MEDIA_NOTIFICATION_ID = 1001;
    private static final int VOICE_REQUEST = 2001;
    private static final int NOTIF_PERMISSION_REQUEST = 2002;
    private static final int FILE_CHOOSER_REQUEST = 2003;
    private static final int MIC_PERMISSION_REQUEST = 2004;

    private WebView webView;
    // URLs already handed to the native browser from the iframe fallback,
    // so one blocked subframe load never spawns duplicate activities.
    private final Set<String> nativeBrowserOpened =
            Collections.synchronizedSet(new HashSet<String>());
    private MediaSession mediaSession;
    private String pendingVoiceInputId;
    private long pendingApkDownloadId = -1;
    private BroadcastReceiver downloadReceiver;
    private BroadcastReceiver mediaActionReceiver;
    private ValueCallback<Uri[]> filePathCallback;
    private PermissionRequest pendingMicRequest;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        webView = findViewById(R.id.webView);
        configureShellWebView();
        initMediaSession();
        registerMediaActionReceiver();

        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},
                    NOTIF_PERMISSION_REQUEST);
        }

        webView.loadUrl(HOME_URL);
    }

    private void configureShellWebView() {
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        if (Build.VERSION.SDK_INT >= 26) {
            settings.setSafeBrowsingEnabled(true);
        }
        // The web layer detects the native app via this UA marker.
        settings.setUserAgentString(settings.getUserAgentString() + " SoundWaveApp/2.2");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String scheme = uri.getScheme();
                if (scheme == null) return false;
                scheme = scheme.toLowerCase();
                if (scheme.equals("http") || scheme.equals("https")
                        || scheme.equals("about") || scheme.equals("data")
                        || scheme.equals("blob")) {
                    return false; // Let the WebView load it natively (incl. redirects).
                }
                if (scheme.equals("intent")) {
                    try {
                        Intent intent = Intent.parseUri(uri.toString(),
                                Intent.URI_INTENT_SCHEME);
                        if (intent != null) startActivity(intent);
                    } catch (Exception ignored) {
                    }
                    return true;
                }
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                } catch (Exception ignored) {
                }
                return true;
            }
            // Safe interception only (never touches the main document, media
            // or API traffic):
            // 1) inapp-browser.js is always served from the bundled asset, so
            //    a stale HTTP cache can never resurrect the old iframe code
            //    that produced ERR_BLOCKED_BY_RESPONSE on device.
            // 2) A SUBFRAME document load to a host that forbids framing
            //    (Google, YouTube watch pages, Facebook, ...) is cancelled
            //    and handed to the native top-level BrowserActivity instead,
            // where the same URL loads exactly like in Chrome.
            //    YouTube /embed/ players are deliberately allowed through.
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view,
                                                              WebResourceRequest request) {
                try {
                    Uri uri = request.getUrl();
                    if (uri == null) return null;
                    String path = uri.getPath();
                    if (path != null && path.endsWith("inapp-browser.js")) {
                        try {
                            InputStream in = getAssets().open("inapp-browser.js");
                            return new WebResourceResponse("text/javascript", "UTF-8", in);
                        } catch (Exception ignored) {
                            return null;
                        }
                    }
                    if (!request.isForMainFrame()
                            && isFramingBlockedDocument(request, uri)) {
                        final String url = uri.toString();
                        if (nativeBrowserOpened.add(url)) {
                            runOnUiThread(new Runnable() {
                                @Override
                                public void run() {
                                    openNativeBrowser(url);
                                }
                            });
                        }
                        return new WebResourceResponse("text/html", "UTF-8",
                                new ByteArrayInputStream(new byte[0]));
                    }
                } catch (Exception ignored) {
                }
                return null;
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            // Photo upload: <input type="file"> taps do nothing in a WebView
            // unless the host implements onShowFileChooser. This was missing
            // in the shell (only BrowserActivity had it), so the Photo
            // Enhance upload button appeared dead inside the app.
            @Override
            public boolean onShowFileChooser(WebView view,
                                             ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = callback;
                try {
                    Intent intent;
                    try {
                        intent = params.createIntent();
                    } catch (Exception e) {
                        intent = new Intent(Intent.ACTION_GET_CONTENT);
                        intent.addCategory(Intent.CATEGORY_OPENABLE);
                        intent.setType("image/*");
                    }
                    intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,
                            params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                    startActivityForResult(intent, FILE_CHOOSER_REQUEST);
                } catch (Exception e) {
                    filePathCallback = null;
                    Toast.makeText(MainActivity.this,
                            "Photo choose nahi ho payi", Toast.LENGTH_SHORT).show();
                    return false;
                }
                return true;
            }

            // AI DJ voice: grant web mic capture when the app itself holds
            // RECORD_AUDIO; ask the user first if it does not.
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                boolean wantsAudio = false;
                for (String r : request.getResources()) {
                    if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) {
                        wantsAudio = true;
                    }
                }
                if (!wantsAudio) {
                    request.deny();
                    return;
                }
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO)
                        == PackageManager.PERMISSION_GRANTED) {
                    request.grant(new String[]{
                            PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                } else {
                    pendingMicRequest = request;
                    requestPermissions(
                            new String[]{Manifest.permission.RECORD_AUDIO},
                            MIC_PERMISSION_REQUEST);
                }
            }
        });
        webView.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(String url, String userAgent,
                                        String contentDisposition, String mimeType,
                                        long contentLength) {
                if (url != null && url.startsWith("blob:")) {
                    // DownloadManager cannot fetch blob: URLs (Photo Enhance
                    // AI HD download). Read the blob in-page and hand the
                    // bytes to the native save bridge instead.
                    String name = URLUtil.guessFileName(url, contentDisposition, mimeType);
                    if (name == null || name.startsWith("blob")) name = "soundwave-ai-hd.jpg";
                    saveBlobDownload(url, name, mimeType);
                } else if (url != null && url.toLowerCase().contains(".apk")) {
                    startInAppApkDownload(url);
                } else {
                    enqueueDownload(url, userAgent, contentDisposition, mimeType);
                }
            }
        });
        webView.addJavascriptInterface(new SoundWaveNativeInterface(), "SoundWaveNative");
    }

    private boolean isFramingBlockedDocument(WebResourceRequest request, Uri uri) {
        try {
            String method = request.getMethod();
            if (method != null && !method.equalsIgnoreCase("GET")) return false;
            Map<String, String> headers = request.getRequestHeaders();
            String accept = null;
            if (headers != null) {
                for (Map.Entry<String, String> e : headers.entrySet()) {
                    if ("Accept".equalsIgnoreCase(e.getKey())) { accept = e.getValue(); break; }
                }
            }
            if (accept != null && !accept.toLowerCase(Locale.ROOT).contains("text/html")) return false;
            String host = uri.getHost();
            if (host == null) return false;
            host = host.toLowerCase(Locale.ROOT);
            String path = uri.getPath();
            if (path == null) path = "";
            if (host.contains("youtube.") && path.startsWith("/embed/")) return false;
            return host.equals("google.com") || host.endsWith(".google.com")
                    || host.contains(".google.") || host.contains("youtube.")
                    || host.contains("facebook.") || host.contains("instagram.")
                    || host.equals("x.com") || host.endsWith("twitter.com")
                    || host.contains("twitter.") || host.contains("amazon.");
        } catch (Exception e) {
            return false;
        }
    }

    private void openNativeBrowser(String url) {
        try {
            Intent intent = new Intent(MainActivity.this, BrowserActivity.class);
            intent.putExtra(BrowserActivity.EXTRA_URL, url);
            startActivity(intent);
        } catch (Exception ignored) {
        }
    }

    /** JS bridge exposed to the web app as window.SoundWaveNative. */
    public class SoundWaveNativeInterface {

        @JavascriptInterface
        public void updateNotification(String title, String artist, boolean isPlaying) {
            runOnUiThread(() -> showMediaNotification(title, artist, isPlaying));
        }

        @JavascriptInterface
        public void togglePlayPause() {
            runOnUiThread(() -> evalJs(
                    "if(window.togglePlayPause)window.togglePlayPause()"));
        }

        @JavascriptInterface
        public void startVoiceSearch(String inputId) {
            pendingVoiceInputId = inputId;
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                    intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,
                            RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                    intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE,
                            Locale.getDefault());
                    intent.putExtra(RecognizerIntent.EXTRA_PROMPT, "Speak now…");
                    startActivityForResult(intent, VOICE_REQUEST);
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this,
                            "Voice search not available", Toast.LENGTH_SHORT).show();
                }
            });
        }

        /** Receives base64 file bytes from the page (blob downloads). */
        @JavascriptInterface
        public void saveBase64File(String base64, String fileName, String mimeType) {
            new Thread(() -> {
                try {
                    byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                    String saved = saveToDownloads(bytes, fileName, mimeType);
                    runOnUiThread(() -> Toast.makeText(MainActivity.this,
                            saved != null ? "Download ho gaya: " + saved
                                    : "Download fail ho gaya",
                            Toast.LENGTH_LONG).show());
                } catch (Exception e) {
                    runOnUiThread(() -> Toast.makeText(MainActivity.this,
                            "Download fail ho gaya", Toast.LENGTH_LONG).show());
                }
            }).start();
        }

        @JavascriptInterface
        public int getAppVersionCode() {
            try {
                if (Build.VERSION.SDK_INT >= 28) {
                    return (int) getPackageManager().getPackageInfo(getPackageName(), 0).getLongVersionCode();
                }
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionCode;
            } catch (Exception e) {
                return 26;
            }
        }

        @JavascriptInterface
        public String getAppVersionName() {
            try {
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
            } catch (Exception e) {
                return "2.6";
            }
        }

        @JavascriptInterface
        public void downloadAndInstallUpdate() {
            runOnUiThread(() -> startInAppApkDownload(APK_URL));
        }

        @JavascriptInterface
        public void downloadAndInstallUpdate(String customUrl) {
            String target = (!TextUtils.isEmpty(customUrl) && customUrl.startsWith("https://"))
                    ? customUrl : APK_URL;
            runOnUiThread(() -> startInAppApkDownload(target));
        }

        /**
         * Opens the native browser (BrowserActivity) at the given URL.
         * Called by the web layer's Browser tab instead of framing the page
         * in an iframe (which Google/YouTube block with
         * ERR_BLOCKED_BY_RESPONSE).
         */
        @JavascriptInterface
        public void openBrowser(String url) {
            runOnUiThread(() -> {
                Intent intent = new Intent(MainActivity.this, BrowserActivity.class);
                if (!TextUtils.isEmpty(url)) {
                    intent.putExtra(BrowserActivity.EXTRA_URL, url);
                }
                startActivity(intent);
            });
        }
    }

    private void evalJs(String js) {
        if (webView != null) {
            webView.evaluateJavascript(js, null);
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_CHOOSER_REQUEST) {
            if (filePathCallback != null) {
                Uri[] results = null;
                if (resultCode == RESULT_OK && data != null) {
                    if (data.getClipData() != null) {
                        int count = data.getClipData().getItemCount();
                        results = new Uri[count];
                        for (int i = 0; i < count; i++) {
                            results[i] = data.getClipData().getItemAt(i).getUri();
                        }
                    } else if (data.getData() != null) {
                        results = new Uri[]{data.getData()};
                    }
                }
                filePathCallback.onReceiveValue(results);
                filePathCallback = null;
            }
        } else if (requestCode == VOICE_REQUEST) {
            String text = "";
            if (resultCode == RESULT_OK && data != null) {
                ArrayList<String> matches = data.getStringArrayListExtra(
                        RecognizerIntent.EXTRA_RESULTS);
                if (matches != null && !matches.isEmpty()) {
                    text = matches.get(0);
                }
            }
            if (pendingVoiceInputId != null) {
                String js = "if(window.onNativeVoiceResult)window.onNativeVoiceResult("
                        + JSONObject.quote(pendingVoiceInputId) + ","
                        + JSONObject.quote(text) + ")";
                evalJs(js);
                pendingVoiceInputId = null;
            }
        }
    }

    /** Fetches a blob: URL inside the page and saves it natively. */
    private void saveBlobDownload(String blobUrl, String fileName, String mimeType) {
        String mime = TextUtils.isEmpty(mimeType) ? "image/jpeg" : mimeType;
        String js = "(function(){fetch(" + JSONObject.quote(blobUrl) + ")"
                + ".then(function(r){return r.blob();})"
                + ".then(function(b){var fr=new FileReader();"
                + "fr.onload=function(){var s=String(fr.result);"
                + "SoundWaveNative.saveBase64File(s.substring(s.indexOf(',')+1),"
                + JSONObject.quote(fileName) + "," + JSONObject.quote(mime) + ");};"
                + "fr.readAsDataURL(b);})"
                + ".catch(function(){});})()";
        evalJs(js);
        Toast.makeText(this, "Download shuru ho raha hai…", Toast.LENGTH_SHORT).show();
    }

    /** Saves bytes to the public Downloads folder. Returns file name or null. */
    private String saveToDownloads(byte[] bytes, String fileName, String mimeType) {
        String name = TextUtils.isEmpty(fileName) ? "soundwave-ai-hd.jpg" : fileName;
        String mime = TextUtils.isEmpty(mimeType) ? "image/jpeg" : mimeType;
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                ContentValues values = new ContentValues();
                values.put(MediaStore.Downloads.DISPLAY_NAME, name);
                values.put(MediaStore.Downloads.MIME_TYPE, mime);
                values.put(MediaStore.Downloads.RELATIVE_PATH,
                        Environment.DIRECTORY_DOWNLOADS);
                Uri uri = getContentResolver().insert(
                        MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                if (uri == null) return null;
                try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                    if (out == null) return null;
                    out.write(bytes);
                }
                return name;
            }
            File dir = Environment.getExternalStoragePublicDirectory(
                    Environment.DIRECTORY_DOWNLOADS);
            if (!dir.exists() && !dir.mkdirs()) return null;
            File out = new File(dir, name);
            try (FileOutputStream fos = new FileOutputStream(out)) {
                fos.write(bytes);
            }
            return name;
        } catch (Exception e) {
            return null;
        }
    }

    private void enqueueDownload(String url, String userAgent,
                                 String contentDisposition, String mimeType) {
        try {
            String fileName = URLUtil.guessFileName(url, contentDisposition, mimeType);
            DownloadManager.Request request =
                    new DownloadManager.Request(Uri.parse(url));
            request.setTitle(fileName);
            request.setNotificationVisibility(
                    DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName);
            DownloadManager manager =
                    (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
            if (manager != null) {
                manager.enqueue(request);
                Toast.makeText(this, "Downloading " + fileName, Toast.LENGTH_SHORT).show();
            }
        } catch (Exception ignored) {
        }
    }

    private void startInAppApkDownload(String url) {
        try {
            File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
            if (dir != null) {
                if (!dir.exists()) dir.mkdirs();
                File oldApk = new File(dir, "SoundWave-update.apk");
                if (oldApk.exists()) oldApk.delete();
            }
            DownloadManager.Request request =
                    new DownloadManager.Request(Uri.parse(url));
            request.setTitle("SoundWave Update");
            request.setDescription("Downloading latest SoundWave.apk…");
            request.setMimeType("application/vnd.android.package-archive");
            request.setNotificationVisibility(
                    DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            request.setDestinationInExternalFilesDir(
                    this, Environment.DIRECTORY_DOWNLOADS, "SoundWave-update.apk");
            DownloadManager manager =
                    (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
            if (manager == null) return;
            pendingApkDownloadId = manager.enqueue(request);
            if (downloadReceiver == null) {
                downloadReceiver = new BroadcastReceiver() {
                    @Override
                    public void onReceive(Context context, Intent intent) {
                        long id = intent.getLongExtra(
                                DownloadManager.EXTRA_DOWNLOAD_ID, -1);
                        if (id == pendingApkDownloadId) {
                            installDownloadedApk();
                        }
                    }
                };
                IntentFilter filter =
                        new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE);
                if (Build.VERSION.SDK_INT >= 33) {
                    registerReceiver(downloadReceiver, filter, Context.RECEIVER_EXPORTED);
                } else {
                    registerReceiver(downloadReceiver, filter);
                }
            }
            Toast.makeText(this, "Downloading SoundWave update inside app…", Toast.LENGTH_SHORT).show();
        } catch (Exception e) {
            Toast.makeText(this, "Update download failed", Toast.LENGTH_SHORT).show();
        }
    }

    private void installDownloadedApk() {
        try {
            if (Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) {
                Toast.makeText(this, "Allow 'Install unknown apps' for SoundWave to finish update",
                        Toast.LENGTH_LONG).show();
                Intent perm = new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + getPackageName()));
                perm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(perm);
                return;
            }
            File apk = new File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS),
                    "SoundWave-update.apk");
            if (!apk.exists()) {
                apk = new File(Environment.getExternalStoragePublicDirectory(
                        Environment.DIRECTORY_DOWNLOADS), "SoundWave.apk");
            }
            if (!apk.exists()) return;
            Uri apkUri = FileProvider.getUriForFile(this,
                    getPackageName() + ".fileprovider", apk);
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(apkUri, "application/vnd.android.package-archive");
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK
                    | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(intent);
        } catch (Exception e) {
            Toast.makeText(this, "Tap the downloaded update notification to install",
                    Toast.LENGTH_LONG).show();
        }
    }

    private void registerMediaActionReceiver() {
        mediaActionReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                String action = intent.getAction();
                if (action == null) return;
                switch (action) {
                    case "com.soundwave.ACTION_TOGGLE":
                        evalJs("if(window.togglePlayPause)window.togglePlayPause()");
                        break;
                    case "com.soundwave.ACTION_NEXT":
                        evalJs("if(window.nextTrack)window.nextTrack()");
                        break;
                    case "com.soundwave.ACTION_PREV":
                        evalJs("if(window.previousTrack)window.previousTrack()");
                        break;
                    default:
                        break;
                }
            }
        };
        IntentFilter filter = new IntentFilter();
        filter.addAction("com.soundwave.ACTION_TOGGLE");
        filter.addAction("com.soundwave.ACTION_NEXT");
        filter.addAction("com.soundwave.ACTION_PREV");
        if (Build.VERSION.SDK_INT >= 33) {
            registerReceiver(mediaActionReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            registerReceiver(mediaActionReceiver, filter);
        }
    }

    private void initMediaSession() {
        mediaSession = new MediaSession(this, "SoundWaveMediaSession");
        mediaSession.setCallback(new MediaSession.Callback() {
            @Override
            public void onPlay() {
                evalJs("if(window.togglePlayPause)window.togglePlayPause()");
            }

            @Override
            public void onPause() {
                evalJs("if(window.togglePlayPause)window.togglePlayPause()");
            }

            @Override
            public void onSkipToNext() {
                evalJs("if(window.nextTrack)window.nextTrack()");
            }

            @Override
            public void onSkipToPrevious() {
                evalJs("if(window.previousTrack)window.previousTrack()");
            }
        });
        mediaSession.setActive(true);
    }

    private void showMediaNotification(String title, String artist, boolean isPlaying) {
        if (mediaSession == null) initMediaSession();
        int state = isPlaying
                ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED;
        mediaSession.setPlaybackState(new PlaybackState.Builder()
                .setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE
                        | PlaybackState.ACTION_SKIP_TO_NEXT
                        | PlaybackState.ACTION_SKIP_TO_PREVIOUS
                        | PlaybackState.ACTION_PLAY_PAUSE)
                .setState(state, PlaybackState.PLAYBACK_POSITION_UNKNOWN, 1.0f)
                .build());
        mediaSession.setMetadata(new android.media.MediaMetadata.Builder()
                .putString(android.media.MediaMetadata.METADATA_KEY_TITLE, title)
                .putString(android.media.MediaMetadata.METADATA_KEY_ARTIST, artist)
                .build());

        NotificationManager manager =
                (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(CHANNEL_ID,
                    "SoundWave Playback", NotificationManager.IMPORTANCE_LOW);
            channel.setDescription("SoundWave music playback controls");
            manager.createNotificationChannel(channel);
        }

        Intent launchIntent = new Intent(this, MainActivity.class);
        PendingIntent pendingIntent = PendingIntent.getActivity(this, 0, launchIntent,
                Build.VERSION.SDK_INT >= 23
                        ? PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
                        : PendingIntent.FLAG_UPDATE_CURRENT);

        Notification.Builder builder = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(this, CHANNEL_ID)
                : new Notification.Builder(this);
        Notification notification = builder
                .setContentTitle(TextUtils.isEmpty(title) ? "SoundWave" : title)
                .setContentText(TextUtils.isEmpty(artist) ? "SoundWave Music" : artist)
                .setSmallIcon(android.R.drawable.ic_media_play)
                .setContentIntent(pendingIntent)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setStyle(new Notification.MediaStyle()
                        .setMediaSession(mediaSession.getSessionToken())
                        .setShowActionsInCompactView(0, 1, 2))
                .addAction(new Notification.Action.Builder(
                        android.R.drawable.ic_media_previous, "Previous",
                        mediaActionIntent("com.soundwave.ACTION_PREV")).build())
                .addAction(new Notification.Action.Builder(
                        isPlaying ? android.R.drawable.ic_media_pause
                                : android.R.drawable.ic_media_play,
                        isPlaying ? "Pause" : "Play",
                        mediaActionIntent("com.soundwave.ACTION_TOGGLE")).build())
                .addAction(new Notification.Action.Builder(
                        android.R.drawable.ic_media_next, "Next",
                        mediaActionIntent("com.soundwave.ACTION_NEXT")).build())
                .build();
        // Foreground service chalao taaki app background me jane par bhi
        // gaana khatam hote hi agla apne aap chale.
        try {
            Intent serviceIntent = new Intent(this, PlaybackService.class);
            serviceIntent.putExtra("title", title);
            serviceIntent.putExtra("artist", artist);
            serviceIntent.putExtra("isPlaying", isPlaying);
            if (Build.VERSION.SDK_INT >= 26) {
                startForegroundService(serviceIntent);
            } else {
                startService(serviceIntent);
            }
        } catch (Exception ignored) {
        }
        try {
            manager.notify(MEDIA_NOTIFICATION_ID, notification);
        } catch (SecurityException ignored) {
            // POST_NOTIFICATIONS not granted (API 33+): playback continues in-app.
        }
    }

    private PendingIntent mediaActionIntent(String action) {
        Intent intent = new Intent(action);
        intent.setPackage(getPackageName());
        return PendingIntent.getBroadcast(this, action.hashCode(), intent,
                Build.VERSION.SDK_INT >= 23
                        ? PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
                        : PendingIntent.FLAG_UPDATE_CURRENT);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        String action = intent.getAction();
        if (action == null) return;
        switch (action) {
            case "com.soundwave.ACTION_TOGGLE":
                evalJs("if(window.togglePlayPause)window.togglePlayPause()");
                break;
            case "com.soundwave.ACTION_NEXT":
                evalJs("if(window.nextTrack)window.nextTrack()");
                break;
            case "com.soundwave.ACTION_PREV":
                evalJs("if(window.previousTrack)window.previousTrack()");
                break;
            default:
                break;
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions,
                                           int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == MIC_PERMISSION_REQUEST && pendingMicRequest != null) {
            if (grantResults.length > 0
                    && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                pendingMicRequest.grant(new String[]{
                        PermissionRequest.RESOURCE_AUDIO_CAPTURE});
            } else {
                pendingMicRequest.deny();
            }
            pendingMicRequest = null;
        }
        // Notification permission is optional; no retry prompt if denied.
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        if (mediaActionReceiver != null) {
            try {
                unregisterReceiver(mediaActionReceiver);
            } catch (Exception ignored) {
            }
            mediaActionReceiver = null;
        }
        if (downloadReceiver != null) {
            try {
                unregisterReceiver(downloadReceiver);
            } catch (Exception ignored) {
            }
            downloadReceiver = null;
        }
        if (mediaSession != null) {
            mediaSession.release();
            mediaSession = null;
        }
        if (webView != null) {
            webView.stopLoading();
            webView.loadUrl("about:blank");
            webView.clearHistory();
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
