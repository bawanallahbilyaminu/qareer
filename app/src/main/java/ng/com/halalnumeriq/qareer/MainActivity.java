package ng.com.halalnumeriq.qareer;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebStorage;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Two browsers. "ui" shows our own screens from the app's files and may call the phone through Bridge.
 * "job" (see JobPage) shows employers' pages. It has no bridge: the ui reads and fills it only through jobEval, and
 * nothing here or in fill.js ever presses an employer's submit button.
 */
public class MainActivity extends Activity {
    static final String UI_HOST = "app.qareer.invalid";
    private static final String PRACTICE_HOST = "practice.qareer.invalid";
    private static final int PICK_CV = 1, PICK_FOR_PAGE = 2, SAVE_COPY = 3, ALLOW_ALERTS = 4;
    /** True while the person can see the app. The daily look waits then. */
    static volatile boolean onScreen;

    private final ExecutorService work = Executors.newCachedThreadPool();
    private KeyStoreBox box;
    private WebView ui;
    private JobPage job;
    private LinearLayout panel;
    private TextView host, barTitle, barSub, barButton, helpButton;
    private boolean hasAnswers, visible, stopped;
    private int deaths;
    private String firstUrl = "";
    private AlertDialog leaving;
    private View bottomInset;
    private FrameLayout root;

    private boolean uiReady;
    private String pendingShare;
    private int pickCall = -1, saveCall = -1, alertCall = -1;
    private String pendingGo;
    private String saveName;
    private JobPage.Got<Uri[]> pageChooser;
    private JSONArray pageFiles = new JSONArray();
    private JSONObject pageWords = new JSONObject();
    private String otherFileLabel = "Choose another file";

    // ---------- screen ----------

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        // Lets test/phone.js drive the debug build. Never on in the build people install.
        if (testBuild()) WebView.setWebContentsDebuggingEnabled(true);
        box = new KeyStoreBox(this);
        root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.indigo));
        LinearLayout column = new LinearLayout(this);
        column.setOrientation(LinearLayout.VERTICAL);
        FrameLayout stage = new FrameLayout(this);
        column.addView(stage, new LinearLayout.LayoutParams(-1, 0, 1));
        bottomInset = new View(this);
        bottomInset.setBackgroundColor(Color.WHITE);
        column.addView(bottomInset, new LinearLayout.LayoutParams(-1, 0));
        root.addView(column, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        keepClearOfSystemBars(column);

        ui = new WebView(this);
        stage.addView(ui, new FrameLayout.LayoutParams(-1, -1));
        panel = buildPanel();
        panel.setVisibility(View.GONE);
        stage.addView(panel, new FrameLayout.LayoutParams(-1, -1));
        setUpUi();

        takeShare(getIntent());
        ui.loadUrl("https://" + UI_HOST + "/index.html");
    }

    private boolean testBuild() { return (getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0; }

    private void keepClearOfSystemBars(final View column) {
        // On Android 14 and older the system already lays us out between the bars.
        if (Build.VERSION.SDK_INT < 35) return;
        root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override public WindowInsets onApplyWindowInsets(View v, WindowInsets in) {
                Insets bars = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                Insets ime = in.getInsets(WindowInsets.Type.ime());
                column.setPadding(bars.left, bars.top, bars.right, 0);
                bottomInset.getLayoutParams().height = Math.max(bars.bottom, ime.bottom);
                bottomInset.requestLayout();
                return WindowInsets.CONSUMED;
            }
        });
        getWindow().getInsetsController().setSystemBarsAppearance(
                android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS,
                android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS);
    }

    private int dp(float v) { return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics())); }

    private TextView text(float size, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setTextSize(size);
        t.setTextColor(color);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    private LinearLayout buildPanel() {
        LinearLayout p = new LinearLayout(this);
        p.setOrientation(LinearLayout.VERTICAL);
        p.setBackgroundColor(Color.WHITE);
        p.setClickable(true);

        LinearLayout top = new LinearLayout(this);
        top.setGravity(Gravity.CENTER_VERTICAL);
        top.setPadding(dp(4), dp(2), dp(4), dp(2));
        TextView back = icon("\u2190", "Back");
        back.setOnClickListener(v -> goBack());
        top.addView(back, new LinearLayout.LayoutParams(dp(48), dp(48)));
        host = text(15, getColor(R.color.ink), true);
        host.setSingleLine(true);
        top.addView(host, new LinearLayout.LayoutParams(0, -2, 1));
        TextView close = icon("\u2715", "Close");
        close.setOnClickListener(v -> leaveForm(this::closeJob));
        top.addView(close, new LinearLayout.LayoutParams(dp(48), dp(48)));
        p.addView(top);

        LinearLayout bar = new LinearLayout(this);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setBackgroundColor(getColor(R.color.indigo));
        bar.setPadding(dp(16), dp(10), dp(12), dp(10));
        LinearLayout words = new LinearLayout(this);
        words.setOrientation(LinearLayout.VERTICAL);
        barTitle = text(18, Color.WHITE, true);
        barSub = text(14, Color.WHITE, false);
        words.addView(barTitle);
        words.addView(barSub);
        bar.addView(words, new LinearLayout.LayoutParams(0, -2, 1));
        barButton = text(16, getColor(R.color.ink), true);
        barButton.setGravity(Gravity.CENTER);
        barButton.setMinHeight(dp(48));
        barButton.setPadding(dp(16), dp(6), dp(16), dp(6));
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(getColor(R.color.mango));
        bg.setCornerRadius(dp(14));
        barButton.setBackground(bg);
        barButton.setOnClickListener(v -> event("jobButton", null));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-2, -2);
        lp.leftMargin = dp(10);
        bar.addView(barButton, lp);
        p.addView(bar);

        FrameLayout hole = new FrameLayout(this);
        hole.setId(View.generateViewId());
        p.addView(hole, new LinearLayout.LayoutParams(-1, 0, 1));

        // Help from the AI with one answer. It sits under the page, so it stays just above the keyboard while the person types.
        helpButton = text(17, getColor(R.color.ink), true);
        helpButton.setGravity(Gravity.CENTER);
        helpButton.setMinHeight(dp(52));
        helpButton.setPadding(dp(16), dp(8), dp(16), dp(8));
        helpButton.setVisibility(View.GONE);
        helpButton.setOnClickListener(v -> event("jobHelp", null));
        p.addView(helpButton, new LinearLayout.LayoutParams(-1, -2));
        p.setTag(hole);
        return p;
    }

    private TextView icon(String glyph, String label) {
        TextView t = text(22, getColor(R.color.ink), false);
        t.setText(glyph);
        t.setGravity(Gravity.CENTER);
        t.setContentDescription(label);
        return t;
    }

    // ---------- our own screens ----------

    static void common(WebSettings s) {
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setGeolocationEnabled(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void setUpUi() {
        common(ui.getSettings());
        ui.getSettings().setTextZoom(Math.round(100 * Math.min(1.3f, Math.max(0.9f, getResources().getConfiguration().fontScale))));
        ui.setBackgroundColor(getColor(R.color.pale));
        ui.addJavascriptInterface(new Bridge(), "NemiNative");
        ui.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (UI_HOST.equals(u.getHost())) return asset("www", u.getPath());
                return blocked(); // Our screens never load anything from the internet.
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return !UI_HOST.equals(r.getUrl().getHost());
            }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                recreate();
                return true;
            }
        });
    }

    static WebResourceResponse blocked() {
        return new WebResourceResponse("text/plain", "utf-8", 403, "Blocked", new HashMap<>(), new ByteArrayInputStream(new byte[0]));
    }

    private WebResourceResponse asset(String folder, String path) { return asset(this, folder, path); }

    static WebResourceResponse asset(android.content.Context c, String folder, String path) {
        if (path == null || path.contains("..")) return blocked();
        String type = path.endsWith(".html") ? "text/html" : path.endsWith(".js") ? "text/javascript"
                : path.endsWith(".css") ? "text/css" : path.endsWith(".woff2") ? "font/woff2"
                : path.endsWith(".ttf") ? "font/ttf" : "application/octet-stream";
        try {
            InputStream in = c.getAssets().open(folder + path);
            Map<String, String> h = new HashMap<>();
            h.put("Cache-Control", "no-store");
            return new WebResourceResponse(type, "utf-8", 200, "OK", h, in);
        } catch (IOException e) {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", new HashMap<>(), new ByteArrayInputStream(new byte[0]));
        }
    }

    private void event(String name, JSONObject data) {
        final String js = "window.NB&&NB.event(" + JSONObject.quote(name) + "," + (data == null ? "{}" : data.toString()) + ")";
        runOnUiThread(() -> { if (ui != null) ui.evaluateJavascript(js, null); });
    }

    private void reply(int id, boolean ok, Object value) {
        final String js = "NB.done(" + id + "," + ok + "," + JSONObject.quote(String.valueOf(value)) + ")";
        runOnUiThread(() -> { if (ui != null) ui.evaluateJavascript(js, null); });
    }

    private static JSONObject obj(String k, Object v) {
        try { return new JSONObject().put(k, v); } catch (Exception e) { return new JSONObject(); }
    }

    // ---------- employers' pages ----------

    /** The browser inside the app where the phone can carry it, or else the phone's own. */
    private void makeJobView(String url) {
        boolean ours = GeckoPage.fits(this) && !PRACTICE_HOST.equals(Uri.parse(url).getHost());
        Owner owner = new Owner();
        job = ours ? new GeckoPage(this, owner) : new WebPage(this, owner, u ->
                PRACTICE_HOST.equals(u.getHost()) ? asset("practice", u.getPath()) : UI_HOST.equals(u.getHost()) ? blocked() : null);
        ((ViewGroup) panel.getTag()).addView(job.view(), new FrameLayout.LayoutParams(-1, -1));
    }

    private final class Owner implements JobPage.Owner {
        @Override public void started(String url) { showHost(url); event("jobStarted", obj("url", url)); }
        @Override public void loaded(String url) { showHost(url); event("jobLoaded", obj("url", url)); }
        @Override public void failed(String url) { event("jobFailed", obj("url", url)); }
        @Override public void moved(String url) { showHost(url); }
        @Override public void wantsFile(JobPage.Got<Uri[]> got) {
            answerPage(null);
            pageChooser = got;
            offerFiles();
        }
        @Override public void leave(Uri link, boolean tapped) { leaveApp(link, tapped); }
        @Override public void download(String url) { openOutside(url); }
        @Override public void died() { root.post(MainActivity.this::reopen); }
        @Override public String word(String name) { return pageWords.optString(name); }
    }

    static boolean isWeb(Uri u) { return "https".equals(u.getScheme()) || "http".equals(u.getScheme()); }

    private void showHost(String url) {
        Uri u = Uri.parse(String.valueOf(url));
        String h = PRACTICE_HOST.equals(u.getHost()) ? "Practice form" : String.valueOf(u.getHost());
        host.setText("http".equals(u.getScheme()) ? "\u26A0 " + h : h);
    }

    /** Links that are not web pages. */
    private void leaveApp(Uri u, boolean tapped) {
        String s = String.valueOf(u.getScheme());
        if ("mailto".equals(s)) {
            event("mailto", obj("url", u.toString()));
        } else if (tapped && (s.equals("tel") || s.equals("sms") || s.equals("whatsapp") || s.equals("market"))) {
            openOutside(u.toString());
        } else if (tapped && s.equals("intent")) {
            try {
                String web = Intent.parseUri(u.toString(), Intent.URI_INTENT_SCHEME).getStringExtra("browser_fallback_url");
                if (web != null && isWeb(Uri.parse(web))) job.load(web);
            } catch (Exception ignored) {
                // A broken link does nothing.
            }
        }
    }

    private boolean openOutside(String url) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addCategory(Intent.CATEGORY_BROWSABLE));
            return true;
        } catch (ActivityNotFoundException | SecurityException e) {
            return false;
        }
    }

    private void closeJob() {
        if (panel.getVisibility() != View.VISIBLE) return;
        String url = job == null ? "" : job.url();
        panel.setVisibility(View.GONE);
        event("jobClosed", obj("url", url));
        // Kept for a moment so the ui can read what the person typed (jobEval), then jobClose destroys it.
    }

    private void destroyJob() {
        panel.setVisibility(View.GONE);
        stopped = hasAnswers = false;
        if (job == null) return;
        ((ViewGroup) panel.getTag()).removeAllViews();
        job.destroy();
        job = null;
    }

    /** Back and Close are easy to press by accident, so a form with answers on it closes only when the person says so. */
    private void leaveForm(Runnable go) {
        if (!hasAnswers || job == null) { go.run(); return; }
        if (leaving != null && leaving.isShowing()) return;
        leaving = new AlertDialog.Builder(this).setMessage(pageWords.optString("leave"))
                .setPositiveButton(pageWords.optString("stay"), null)
                .setNegativeButton(pageWords.optString("close"), (d, w) -> go.run()).show();
    }

    /** The page stopped working, mostly because Android needed its memory. Opens it again instead of closing the form. */
    private void reopen() {
        if (job == null) return;
        if (!visible) { stopped = true; return; } // when the person comes back to the app
        stopped = false;
        String url = job.url().isEmpty() ? firstUrl : job.url();
        ((ViewGroup) panel.getTag()).removeAllViews();
        job.destroy();
        makeJobView(url);
        event("jobDied", obj("url", url));
        if (++deaths > 3) event("jobFailed", obj("url", url)); // the person can press Try again
        else job.load(url);
    }

    private void goBack() {
        if (panel.getVisibility() == View.VISIBLE) {
            leaveForm(() -> { if (job == null || !job.back()) closeJob(); });
        } else if (uiReady) {
            ui.evaluateJavascript("NB.back()", v -> { if (!"true".equals(v)) moveTaskToBack(true); });
        } else {
            finish();
        }
    }

    @Override public void onBackPressed() { goBack(); }

    // ---------- files ----------

    /** An employer's page asked for a file: offer the CV and letter first. */
    private void offerFiles() {
        final List<String> labels = new ArrayList<>(), names = new ArrayList<>();
        for (int i = 0; i < pageFiles.length(); i++) {
            JSONObject f = pageFiles.optJSONObject(i);
            if (f != null) { labels.add(f.optString("label")); names.add(f.optString("name")); }
        }
        labels.add(otherFileLabel);
        new AlertDialog.Builder(this)
                .setItems(labels.toArray(new String[0]), (d, i) -> {
                    if (i < names.size()) { answerPage(new Uri[]{Docs.uri(names.get(i))}); return; }
                    if (!pick(PICK_FOR_PAGE, new String[]{"*/*"})) answerPage(null);
                })
                .setOnCancelListener(d -> answerPage(null))
                .show();
    }

    private void answerPage(Uri[] files) {
        JobPage.Got<Uri[]> c = pageChooser;
        pageChooser = null;
        if (c != null) c.got(files);
    }

    private boolean pick(int code, String[] types) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType(types.length == 1 ? types[0] : "*/*").putExtra(Intent.EXTRA_MIME_TYPES, types);
        try {
            startActivityForResult(i, code);
            return true;
        } catch (ActivityNotFoundException e) {
            return false;
        }
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        final Uri u = result == RESULT_OK && data != null ? data.getData() : null;
        if (code == PICK_FOR_PAGE) {
            answerPage(u == null ? null : new Uri[]{u});
        } else if (code == PICK_CV && pickCall >= 0) {
            final int id = pickCall;
            pickCall = -1;
            if (u == null) { reply(id, true, "null"); return; }
            work.execute(() -> {
                try {
                    String name = "cv", type = String.valueOf(getContentResolver().getType(u));
                    try (Cursor c = getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
                        if (c != null && c.moveToFirst() && c.getString(0) != null) name = c.getString(0);
                    }
                    byte[] bytes;
                    try (InputStream in = getContentResolver().openInputStream(u)) { bytes = Net.readAll(in, 8_000_000); }
                    reply(id, true, new JSONObject().put("name", name).put("type", type)
                            .put("data", Base64.encodeToString(bytes, Base64.NO_WRAP)));
                } catch (Exception e) {
                    reply(id, false, e.getMessage());
                }
            });
        } else if (code == SAVE_COPY && saveCall >= 0) {
            final int id = saveCall;
            final String name = saveName;
            saveCall = -1;
            if (u == null) { reply(id, true, "false"); return; }
            work.execute(() -> {
                try (OutputStream out = getContentResolver().openOutputStream(u)) {
                    out.write(Docs.read(Docs.file(this, name)));
                    reply(id, true, "true");
                } catch (Exception e) {
                    reply(id, false, e.getMessage());
                }
            });
        }
    }

    // ---------- text shared from WhatsApp, a browser and so on ----------

    @Override public void onRequestPermissionsResult(int code, String[] names, int[] given) {
        if (code != ALLOW_ALERTS || alertCall < 0) return;
        reply(alertCall, true, obj("on", Alerts.on(this)));
        alertCall = -1;
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        takeShare(intent);
        if (uiReady && pendingGo != null) {
            event("go", obj("to", pendingGo));
            pendingGo = null;
        }
        if (uiReady && pendingShare != null) {
            event("shared", obj("text", pendingShare));
            pendingShare = null;
        }
    }

    private void takeShare(Intent i) {
        if (i != null && i.getStringExtra(Alerts.GO) != null) { pendingGo = i.getStringExtra(Alerts.GO); i.removeExtra(Alerts.GO); }
        if (i == null || !Intent.ACTION_SEND.equals(i.getAction())) return;
        CharSequence t = i.getCharSequenceExtra(Intent.EXTRA_TEXT);
        if (t != null) pendingShare = t.length() > 20000 ? t.subSequence(0, 20000).toString() : t.toString();
        i.setAction(Intent.ACTION_MAIN);
    }

    @Override protected void onStart() { super.onStart(); visible = onScreen = true; Alerts.clear(this); if (stopped) reopen(); else if (job != null) job.awake(true); }
    @Override protected void onStop() { super.onStop(); visible = onScreen = false; if (job != null) job.awake(false); }

    @Override protected void onDestroy() {
        destroyJob();
        if (ui != null) { root.removeAllViews(); ui.destroy(); ui = null; }
        work.shutdown();
        super.onDestroy();
    }

    // ---------- what our own screens may ask the phone to do ----------

    private final class Bridge {
        @JavascriptInterface public void call(final int id, final String method, final String json) {
            work.execute(() -> {
                try {
                    run(id, method, new JSONObject(json));
                } catch (Exception e) {
                    reply(id, false, e.getClass().getSimpleName() + ": " + e.getMessage());
                }
            });
        }
    }

    private void run(final int id, String method, final JSONObject a) throws Exception {
        switch (method) {
            case "ready":
                uiReady = true;
                reply(id, true, new JSONObject().put("shared", pendingShare == null ? JSONObject.NULL : pendingShare)
                        .put("go", pendingGo == null ? JSONObject.NULL : pendingGo)
                        .put("hasKey", box.has("google")).put("keys", keys()).put("android", Build.VERSION.SDK_INT).put("browser", GeckoPage.fits(this))
                        .put("version", version()).put("light", BuildConfig.LIGHT).put("play", BuildConfig.PLAY)
                        .put("arm64", java.util.Arrays.asList(Build.SUPPORTED_ABIS).contains("arm64-v8a")));
                pendingShare = pendingGo = null;
                return;
            case "found": reply(id, true, Alerts.found(this)); return;
            case "newest": reply(id, true, Net.newest()); return;
            case "opened": // Test builds are not users.
                reply(id, true, testBuild() ? new JSONObject().put("status", 0)
                        : Net.opened(a.getString("id"), version(), a.getBoolean("first"), a.getBoolean("week"), a.getBoolean("month")));
                return;
            case "jobsHttp": reply(id, true, Net.jobs(a.getString("url"))); return;
            case "keySave": box.save(who(a), a.getString("key")); reply(id, true, "true"); return;
            case "keyClear": box.clear(who(a)); reply(id, true, "true"); return;
            case "aiModels": reply(id, true, Net.models(who(a), needKey(who(a)))); return;
            case "ai": reply(id, true, Net.generate(who(a), a.getString("model"), a.getString("body"), needKey(who(a)))); return;
            case "storeGet": {
                File f = new File(getFilesDir(), "data.json");
                reply(id, true, f.exists() ? new String(Docs.read(f), StandardCharsets.UTF_8) : "null");
                return;
            }
            case "storeSet":
                synchronized (box) {
                    Docs.write(new File(getFilesDir(), "data.json"), a.getString("data").getBytes(StandardCharsets.UTF_8));
                }
                reply(id, true, "true");
                return;
            case "fileSave": Docs.write(Docs.file(this, a.getString("name")), Base64.decode(a.getString("data"), Base64.DEFAULT)); reply(id, true, "true"); return;
            case "fileRead": reply(id, true, JSONObject.quote(Base64.encodeToString(Docs.read(Docs.file(this, a.getString("name"))), Base64.NO_WRAP))); return;
            case "fileDelete": reply(id, true, Docs.file(this, a.getString("name")).delete()); return;
            case "wipe": {
                box.clear();
                Alerts.off(this);
                File[] all = Docs.dir(this).listFiles();
                if (all != null) for (File f : all) f.delete();
                new File(getFilesDir(), "data.json").delete();
                runOnUiThread(() -> {
                    CookieManager.getInstance().removeAllCookies(null);
                    WebStorage.getInstance().deleteAllData();
                    GeckoPage.wipe(this);
                    reply(id, true, "true");
                });
                return;
            }
            default: runOnUiThread(() -> {
                try { runOnScreen(id, method, a); } catch (Exception e) { reply(id, false, e.getClass().getSimpleName() + ": " + e.getMessage()); }
            });
        }
    }

    private String version() throws Exception { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; }

    /** Which AI service a call is about. */
    private static String who(JSONObject a) throws IOException {
        String w = a.optString("provider", "google");
        if (!Net.known(w)) throw new IOException("unknown service");
        return w;
    }

    private org.json.JSONArray keys() {
        org.json.JSONArray l = new org.json.JSONArray();
        for (String w : new String[]{"google", "groq", "mistral", "openrouter", "anthropic"}) if (box.has(w)) l.put(w);
        return l;
    }

    private String needKey(String who) throws IOException {
        String k = box.load(who);
        if (k == null) throw new IOException("no key");
        return k;
    }

    private void runOnScreen(final int id, String method, JSONObject a) throws Exception {
        switch (method) {
            case "pickFile":
                if (pickCall >= 0) reply(pickCall, true, "null");
                pickCall = id;
                if (!pick(PICK_CV, new String[]{"application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/msword", "text/plain", "application/json", "image/*"})) {
                    pickCall = -1;
                    reply(id, false, "no file app");
                }
                return;
            case "fileExport": {
                saveCall = id;
                saveName = a.getString("name");
                startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(Docs.mime(saveName)).putExtra(Intent.EXTRA_TITLE, saveName), SAVE_COPY);
                return;
            }
            case "email": reply(id, true, email(a)); return;
            case "openUrl": {
                Uri u = Uri.parse(a.getString("url"));
                reply(id, true, isWeb(u) && openOutside(u.toString()));
                return;
            }
            case "alerts":
                if (!a.getBoolean("on")) { Alerts.off(this); reply(id, true, obj("on", false)); return; }
                Alerts.channel(this, a.getString("name"));
                if (Build.VERSION.SDK_INT >= 33 && !Alerts.allowed(this) && !a.optBoolean("quiet")) {
                    if (alertCall >= 0) reply(alertCall, true, obj("on", false));
                    alertCall = id;
                    requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, ALLOW_ALERTS);
                } else reply(id, true, obj("on", Alerts.on(this)));
                return;
            case "alertSettings":
                try { startActivity(Alerts.settings(this)); reply(id, true, true); } catch (ActivityNotFoundException e) { reply(id, true, false); }
                return;
            case "copy":
                ((ClipboardManager) getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("", a.getString("text")));
                reply(id, true, "true");
                return;
            case "jobOpen": {
                String url = a.getString("url");
                if (!isWeb(Uri.parse(url))) throw new IOException("not a web page");
                pageFiles = a.optJSONArray("files") == null ? new JSONArray() : a.getJSONArray("files");
                otherFileLabel = a.optString("otherFile", otherFileLabel);
                pageWords = a.optJSONObject("words") == null ? new JSONObject() : a.getJSONObject("words");
                destroyJob();
                firstUrl = url;
                deaths = 0;
                makeJobView(url);
                bar(a);
                showHost(url);
                panel.setVisibility(View.VISIBLE);
                job.load(url);
                reply(id, true, "true");
                return;
            }
            case "jobGo":
                if (job != null && isWeb(Uri.parse(a.getString("url")))) job.load(a.getString("url"));
                reply(id, true, "true");
                return;
            case "jobBar": bar(a); reply(id, true, "true"); return;
            case "jobEval":
                if (job == null) { reply(id, false, "closed"); return; }
                job.eval(a.getString("code"), v -> reply(id, true, v));
                return;
            case "jobPeek": // Puts the employer's page behind our own screen for a moment, or back in front. The page keeps its answers.
                if (job != null) {
                    panel.setVisibility(a.optBoolean("show") ? View.VISIBLE : View.GONE);
                    ((android.view.inputmethod.InputMethodManager) getSystemService(INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(root.getWindowToken(), 0);
                }
                reply(id, true, job != null);
                return;
            case "jobHide": closeJob(); reply(id, true, "true"); return;
            case "jobClose": destroyJob(); reply(id, true, "true"); return;
            default: reply(id, false, "unknown method");
        }
    }

    private void bar(JSONObject a) {
        hasAnswers = a.optBoolean("ask");
        barTitle.setText(a.optString("title"));
        String sub = a.optString("sub"), button = a.optString("button");
        barSub.setText(sub);
        barSub.setVisibility(sub.isEmpty() ? View.GONE : View.VISIBLE);
        barButton.setText(button);
        barButton.setVisibility(button.isEmpty() ? View.GONE : View.VISIBLE);
        String help = a.optString("help");
        helpButton.setText(help);
        helpButton.setBackgroundColor(getColor(a.optBoolean("helpOn") ? R.color.mango : R.color.pale));
        helpButton.setVisibility(help.isEmpty() ? View.GONE : View.VISIBLE);
    }

    /** Opens the person's own mail app with everything written. They press send there. */
    private boolean email(JSONObject a) throws Exception {
        ArrayList<Uri> files = new ArrayList<>();
        JSONArray names = a.optJSONArray("files");
        for (int i = 0; names != null && i < names.length(); i++) files.add(Docs.uri(names.getString(i)));
        Intent i = new Intent(files.size() > 1 ? Intent.ACTION_SEND_MULTIPLE : Intent.ACTION_SEND);
        boolean pdf = true;
        for (int n = 0; names != null && n < names.length(); n++) pdf &= names.getString(n).endsWith(".pdf");
        i.setType(pdf ? "application/pdf" : "*/*");
        i.putExtra(Intent.EXTRA_EMAIL, new String[]{a.getString("to")});
        i.putExtra(Intent.EXTRA_SUBJECT, a.optString("subject"));
        i.putExtra(Intent.EXTRA_TEXT, a.optString("body"));
        if (files.size() > 1) i.putParcelableArrayListExtra(Intent.EXTRA_STREAM, files);
        else if (files.size() == 1) i.putExtra(Intent.EXTRA_STREAM, files.get(0));
        if (!files.isEmpty()) {
            ClipData clip = ClipData.newRawUri("", files.get(0));
            for (int n = 1; n < files.size(); n++) clip.addItem(new ClipData.Item(files.get(n)));
            i.setClipData(clip);
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        }
        i.setSelector(new Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:")));
        try {
            startActivity(i);
            return true;
        } catch (ActivityNotFoundException e) {
            i.setSelector(null);
            try {
                startActivity(Intent.createChooser(i, null));
                return true;
            } catch (ActivityNotFoundException e2) {
                return false;
            }
        }
    }
}
