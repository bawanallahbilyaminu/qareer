package ng.com.halalnumeriq.qareer;

import android.app.Activity;
import android.app.ActivityManager;
import android.app.AlertDialog;
import android.app.DatePickerDialog;
import android.app.TimePickerDialog;
import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.OpenableColumns;
import android.util.Log;
import android.view.View;
import android.widget.EditText;

import org.json.JSONException;
import org.json.JSONObject;
import org.mozilla.geckoview.AllowOrDeny;
import org.mozilla.geckoview.ContentBlocking;
import org.mozilla.geckoview.GeckoResult;
import org.mozilla.geckoview.GeckoRuntime;
import org.mozilla.geckoview.GeckoRuntimeSettings;
import org.mozilla.geckoview.GeckoSession;
import org.mozilla.geckoview.GeckoView;
import org.mozilla.geckoview.StorageController;
import org.mozilla.geckoview.WebExtension;
import org.mozilla.geckoview.WebRequestError;
import org.mozilla.geckoview.WebResponse;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.Locale;

/**
 * The browser inside the app: Mozilla's GeckoView, the engine of Firefox for Android.
 * Our code reaches a page only through the small built-in extension in assets/filler.
 * A page may open another page over itself (tabs); going back closes that one.
 */
final class GeckoPage implements JobPage {
    private static final String FILLER = "resource://android/assets/filler/", FILLER_ID = "filler@qareer.halalnumeriq.com.ng";
    private static final long PORT_WAIT = 4000;
    private static GeckoRuntime runtime;
    private static GeckoResult<WebExtension> filler;

    /** One page and what we know about it. */
    private static final class Tab {
        GeckoSession session;
        WebExtension.Port port;
        String url = "";
        boolean canGoBack, failed;
    }

    /** Code waiting for its answer. */
    private static final class Ask {
        final int id;
        final String code;
        final Got<String> got;
        WebExtension.Port sent;
        Ask(int id, String code, Got<String> got) { this.id = id; this.code = code; this.got = got; }
    }

    private final Activity activity;
    private final Owner owner;
    private final GeckoView view;
    private final Handler later = new Handler(Looper.getMainLooper());
    private final List<Tab> tabs = new ArrayList<>();
    private final List<Ask> asks = new ArrayList<>();
    private int nextAsk = 1;
    private boolean gone, dead;

    /** The engine needs Android 8, and more memory than the smallest phones have. */
    static boolean fits(Context c) {
        return Build.VERSION.SDK_INT >= 26 && !((ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE)).isLowRamDevice();
    }

    private static GeckoRuntime runtime(Context c) {
        if (runtime != null) return runtime;
        boolean test = (c.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        runtime = GeckoRuntime.create(c.getApplicationContext(), new GeckoRuntimeSettings.Builder()
                // The same cookie rule as Firefox: a form in a frame from another site keeps its own cookies.
                .contentBlocking(new ContentBlocking.Settings.Builder()
                        .cookieBehavior(ContentBlocking.CookieBehavior.ACCEPT_FIRST_PARTY_AND_ISOLATE_OTHERS).build())
                .loginAutofillEnabled(false)
                .consoleOutput(test)
                .enterpriseRootsEnabled(test) // test builds also trust the certificate of test/phone-live/guard.py
                .build());
        filler = runtime.getWebExtensionController().installBuiltIn(FILLER);
        return runtime;
    }

    /** Forgets cookies and everything else that pages saved. */
    static void wipe(Context c) {
        delete(sent(c));
        if (fits(c)) runtime(c).getStorageController().clearData(StorageController.ClearFlags.ALL);
    }

    /** Copies of files given to pages. Emptied when the next page is opened. */
    private static File sent(Context c) { return new File(c.getCacheDir(), "given"); }

    private static void delete(File f) {
        File[] in = f.listFiles();
        if (in != null) for (File x : in) delete(x);
        f.delete();
    }

    GeckoPage(Activity activity, Owner owner) {
        this.activity = activity;
        delete(sent(activity));
        this.owner = owner;
        view = new GeckoView(activity);
        Tab t = tab();
        t.session.open(runtime(activity));
        show(t);
    }

    private Tab top() { return tabs.isEmpty() ? null : tabs.get(tabs.size() - 1); }

    private void show(Tab t) {
        view.releaseSession();
        view.setSession(t.session);
        t.session.setActive(true);
        t.session.setFocused(true);
        t.session.setPriorityHint(GeckoSession.PRIORITY_HIGH); // the form in use is the last thing Android should stop
    }

    private Tab tab() {
        final Tab t = new Tab();
        t.session = new GeckoSession();
        t.session.setNavigationDelegate(new GeckoSession.NavigationDelegate() {
            @Override public GeckoResult<AllowOrDeny> onLoadRequest(GeckoSession s, LoadRequest r) {
                Uri u = Uri.parse(r.uri);
                String scheme = String.valueOf(u.getScheme());
                if (MainActivity.isWeb(u) || scheme.equals("about") || scheme.equals("blob") || scheme.equals("data")) return GeckoResult.allow();
                owner.leave(u, r.hasUserGesture);
                return GeckoResult.deny();
            }
            @Override public GeckoResult<GeckoSession> onNewSession(GeckoSession s, String uri) {
                if (gone) return null;
                Tab over = tab(); // the engine opens this session itself
                later.post(() -> { if (!gone && tabs.contains(over)) show(over); });
                return GeckoResult.fromValue(over.session);
            }
            @Override public void onLocationChange(GeckoSession s, String url, List<GeckoSession.PermissionDelegate.ContentPermission> p, Boolean gesture) {
                if (url == null || url.startsWith("about:")) return;
                t.url = url;
                if (t == top()) owner.moved(url);
            }
            @Override public void onCanGoBack(GeckoSession s, boolean can) { t.canGoBack = can; }
            @Override public GeckoResult<String> onLoadError(GeckoSession s, String uri, WebRequestError e) {
                Log.w("Qareer", "page error " + e.category + "/" + Integer.toHexString(e.code));
                t.failed = true;
                if (t == top() && uri != null) owner.failed(uri);
                return null;
            }
        });
        t.session.setProgressDelegate(new GeckoSession.ProgressDelegate() {
            @Override public void onPageStart(GeckoSession s, String url) {
                if (url.startsWith("about:")) return;
                t.failed = false;
                t.url = url;
                if (t == top()) owner.started(url);
            }
            @Override public void onPageStop(GeckoSession s, boolean ok) {
                // Not ok: another page took over, or onLoadError has told the app.
                if (ok && !t.failed && !t.url.isEmpty() && t == top()) owner.loaded(t.url);
            }
        });
        t.session.setContentDelegate(new GeckoSession.ContentDelegate() {
            @Override public void onCloseRequest(GeckoSession s) { if (tabs.size() > 1) close(t); }
            @Override public void onExternalResponse(GeckoSession s, WebResponse r) {
                if (r.body != null) try { r.body.close(); } catch (java.io.IOException ignored) { /* the phone's browser fetches it again */ }
                owner.download(r.uri);
            }
            @Override public void onCrash(GeckoSession s) { lost(t, "crashed"); }
            @Override public void onKill(GeckoSession s) { lost(t, "was stopped by Android"); }
        });
        t.session.setPromptDelegate(new Prompts());
        listen(t);
        tabs.add(t);
        return t;
    }

    private void lost(Tab t, String how) {
        Log.w("Qareer", "the page " + how);
        if (gone || dead) return; // pages share processes, so several can be lost at once
        dead = true;
        owner.died();
    }

    private void close(Tab t) {
        boolean shown = t == top();
        tabs.remove(t);
        if (shown && !tabs.isEmpty()) {
            show(top());
            owner.started(top().url);
            owner.loaded(top().url);
        }
        dropPort(t.port);
        t.session.close();
    }

    // ---------- our code beside the page ----------

    private void listen(final Tab t) {
        runtime(activity);
        filler.accept(ext -> {
            if (gone) return;
            t.session.getWebExtensionController().setMessageDelegate(ext, new WebExtension.MessageDelegate() {
                @Override public void onConnect(WebExtension.Port port) {
                    if (!port.sender.isTopLevel()) { port.disconnect(); return; }
                    WebExtension.Port old = t.port;
                    t.port = port;
                    dropPort(old);
                    port.setDelegate(new WebExtension.PortDelegate() {
                        @Override public void onPortMessage(Object message, WebExtension.Port p) {
                            if (message instanceof JSONObject) answer((JSONObject) message);
                        }
                        @Override public void onDisconnect(WebExtension.Port p) {
                            if (t.port == p) t.port = null;
                            dropPort(p);
                        }
                    });
                    if (t == top()) for (Ask a : new ArrayList<>(asks)) if (a.sent == null) send(a, port);
                }
            }, "qareer");
        }, e -> Log.e("Qareer", "the form helper did not start", e));
    }

    private void send(Ask a, WebExtension.Port port) {
        a.sent = port;
        try {
            port.postMessage(new JSONObject().put("id", a.id).put("code", a.code));
        } catch (JSONException e) {
            finish(a, "null");
        }
    }

    private void answer(JSONObject m) {
        int id = m.optInt("id");
        for (Ask a : new ArrayList<>(asks)) if (a.id == id) finish(a, m.isNull("value") ? "null" : m.optString("value"));
    }

    private void finish(Ask a, String value) { if (asks.remove(a)) a.got.got(value); }

    /** The page behind this line is gone, so its answers will never come. */
    private void dropPort(WebExtension.Port p) {
        if (p != null) for (Ask a : new ArrayList<>(asks)) if (a.sent == p) finish(a, "null");
    }

    @Override public void eval(String code, Got<String> got) {
        Ask a = new Ask(nextAsk++, code, got);
        asks.add(a);
        Tab t = top();
        if (t != null && t.port != null) { send(a, t.port); return; }
        later.postDelayed(() -> { if (a.sent == null) finish(a, "null"); }, PORT_WAIT);
    }

    // ---------- the rest of JobPage ----------

    @Override public View view() { return view; }
    /** Waits for our helper first: on the very first use the page would otherwise open without it. */
    @Override public void load(String url) {
        final Tab t = top();
        if (t == null) return;
        filler.accept(ext -> { if (!gone) t.session.loadUri(url); }, e -> { if (!gone) t.session.loadUri(url); });
    }
    @Override public String url() { return top() == null ? "" : top().url; }

    @Override public boolean back() {
        Tab t = top();
        if (t == null) return false;
        if (t.canGoBack) { t.session.goBack(); return true; }
        if (tabs.size() < 2) return false;
        close(t);
        return true;
    }

    @Override public void awake(boolean on) { if (top() != null) top().session.setActive(on); }

    @Override public void destroy() {
        gone = true;
        view.releaseSession();
        for (Tab t : tabs) t.session.close();
        tabs.clear();
        for (Ask a : new ArrayList<>(asks)) finish(a, "null");
    }

    // ---------- lists, dates, questions and files that a page asks for ----------

    private final class Prompts implements GeckoSession.PromptDelegate {
        /** Shows a box and makes sure that the page always gets an answer. */
        private void show(AlertDialog.Builder b, BasePrompt p, GeckoResult<PromptResponse> r) {
            show(b.create(), p, r);
        }

        private void show(AlertDialog d, BasePrompt p, GeckoResult<PromptResponse> r) {
            d.setOnDismissListener(x -> { if (!p.isComplete()) r.complete(p.dismiss()); });
            p.setDelegate(new PromptInstanceDelegate() {
                @Override public void onPromptDismiss(BasePrompt q) { d.dismiss(); }
            });
            if (activity.isFinishing()) r.complete(p.dismiss()); else d.show();
        }

        private AlertDialog.Builder box(String message) {
            return new AlertDialog.Builder(activity).setMessage(message);
        }

        @Override public GeckoResult<PromptResponse> onAlertPrompt(GeckoSession s, AlertPrompt p) {
            GeckoResult<PromptResponse> r = new GeckoResult<>();
            show(box(p.message).setPositiveButton(android.R.string.ok, null), p, r);
            return r;
        }

        @Override public GeckoResult<PromptResponse> onButtonPrompt(GeckoSession s, ButtonPrompt p) {
            GeckoResult<PromptResponse> r = new GeckoResult<>();
            show(box(p.message)
                    .setPositiveButton(android.R.string.ok, (d, i) -> r.complete(p.confirm(ButtonPrompt.Type.POSITIVE)))
                    .setNegativeButton(android.R.string.cancel, (d, i) -> r.complete(p.confirm(ButtonPrompt.Type.NEGATIVE))), p, r);
            return r;
        }

        @Override public GeckoResult<PromptResponse> onTextPrompt(GeckoSession s, TextPrompt p) {
            GeckoResult<PromptResponse> r = new GeckoResult<>();
            EditText in = new EditText(activity);
            in.setText(p.defaultValue);
            show(box(p.message).setView(in)
                    .setPositiveButton(android.R.string.ok, (d, i) -> r.complete(p.confirm(in.getText().toString())))
                    .setNegativeButton(android.R.string.cancel, null), p, r);
            return r;
        }

        @Override public GeckoResult<PromptResponse> onPopupPrompt(GeckoSession s, PopupPrompt p) {
            GeckoResult<PromptResponse> r = new GeckoResult<>();
            show(box(owner.word("popup") + "\n\n" + Uri.parse(String.valueOf(p.targetUri)).getHost())
                    .setPositiveButton(android.R.string.ok, (d, i) -> r.complete(p.confirm(AllowOrDeny.ALLOW)))
                    .setNegativeButton(android.R.string.cancel, (d, i) -> r.complete(p.confirm(AllowOrDeny.DENY))), p, r);
            return r;
        }

        @Override public GeckoResult<PromptResponse> onBeforeUnloadPrompt(GeckoSession s, BeforeUnloadPrompt p) {
            return GeckoResult.fromValue(p.confirm(AllowOrDeny.ALLOW));
        }

        /** Loading the page again would send the form again: only the person may choose that. */
        @Override public GeckoResult<PromptResponse> onRepostConfirmPrompt(GeckoSession s, RepostConfirmPrompt p) {
            GeckoResult<PromptResponse> r = new GeckoResult<>();
            show(box(owner.word("again"))
                    .setPositiveButton(android.R.string.ok, (d, i) -> r.complete(p.confirm(AllowOrDeny.ALLOW)))
                    .setNegativeButton(android.R.string.cancel, (d, i) -> r.complete(p.confirm(AllowOrDeny.DENY))), p, r);
            return r;
        }

        private void flatten(ChoicePrompt.Choice[] from, String under, List<ChoicePrompt.Choice> to, List<String> labels) {
            for (ChoicePrompt.Choice c : from) {
                if (c.separator) continue;
                if (c.items != null) flatten(c.items, c.label, to, labels);
                else if (!c.disabled) { to.add(c); labels.add(under.isEmpty() ? c.label : under + ": " + c.label); }
            }
        }

        @Override public GeckoResult<PromptResponse> onChoicePrompt(GeckoSession s, ChoicePrompt p) {
            GeckoResult<PromptResponse> r = new GeckoResult<>();
            List<ChoicePrompt.Choice> all = new ArrayList<>();
            List<String> labels = new ArrayList<>();
            flatten(p.choices, "", all, labels);
            String[] names = labels.toArray(new String[0]);
            AlertDialog.Builder b = new AlertDialog.Builder(activity);
            if (p.type == ChoicePrompt.Type.MULTIPLE) {
                boolean[] on = new boolean[names.length];
                for (int i = 0; i < on.length; i++) on[i] = all.get(i).selected;
                b.setMultiChoiceItems(names, on, (d, i, yes) -> on[i] = yes)
                        .setNegativeButton(android.R.string.cancel, null)
                        .setPositiveButton(android.R.string.ok, (d, w) -> {
                            List<String> ids = new ArrayList<>();
                            for (int i = 0; i < on.length; i++) if (on[i]) ids.add(all.get(i).id);
                            r.complete(p.confirm(ids.toArray(new String[0])));
                        });
            } else {
                int now = -1;
                for (int i = 0; i < names.length; i++) if (all.get(i).selected) now = i;
                b.setSingleChoiceItems(names, now, (d, i) -> { r.complete(p.confirm(all.get(i))); d.dismiss(); });
            }
            show(b, p, r);
            return r;
        }

        @Override public GeckoResult<PromptResponse> onDateTimePrompt(GeckoSession s, DateTimePrompt p) {
            GeckoResult<PromptResponse> r = new GeckoResult<>();
            Calendar c = Calendar.getInstance();
            String was = String.valueOf(p.defaultValue);
            java.util.regex.Matcher day = java.util.regex.Pattern.compile("(\\d{4})-(\\d\\d)(?:-(\\d\\d))?").matcher(was);
            if (day.find()) c.set(Integer.parseInt(day.group(1)), Integer.parseInt(day.group(2)) - 1, day.group(3) == null ? 1 : Integer.parseInt(day.group(3)));
            java.util.regex.Matcher hour = java.util.regex.Pattern.compile("(\\d\\d):(\\d\\d)").matcher(was);
            if (hour.find()) { c.set(Calendar.HOUR_OF_DAY, Integer.parseInt(hour.group(1))); c.set(Calendar.MINUTE, Integer.parseInt(hour.group(2))); }
            if (p.type == DateTimePrompt.Type.TIME) { show(clock(c, p, r, ""), p, r); return r; }
            final boolean[] more = {false};
            DatePickerDialog d = new DatePickerDialog(activity, (v, y, m, n) -> {
                String date = String.format(Locale.ROOT, "%04d-%02d-%02d", y, m + 1, n);
                if (p.type == DateTimePrompt.Type.MONTH) r.complete(p.confirm(date.substring(0, 7)));
                else if (p.type == DateTimePrompt.Type.WEEK) r.complete(p.confirm(week(y, m, n)));
                else if (p.type == DateTimePrompt.Type.DATETIME_LOCAL) { more[0] = true; show(clock(c, p, r, date + "T"), p, r); }
                else r.complete(p.confirm(date));
            }, c.get(Calendar.YEAR), c.get(Calendar.MONTH), c.get(Calendar.DAY_OF_MONTH));
            show(d, p, r);
            d.setOnDismissListener(x -> { if (!more[0] && !p.isComplete()) r.complete(p.dismiss()); });
            return r;
        }

        private AlertDialog clock(Calendar c, DateTimePrompt p, GeckoResult<PromptResponse> r, String before) {
            return new TimePickerDialog(activity, (v, h, m) -> r.complete(p.confirm(before + String.format(Locale.ROOT, "%02d:%02d", h, m))),
                    c.get(Calendar.HOUR_OF_DAY), c.get(Calendar.MINUTE), true);
        }

        private String week(int y, int m, int d) {
            Calendar c = Calendar.getInstance(Locale.UK);
            c.setMinimalDaysInFirstWeek(4);
            c.setFirstDayOfWeek(Calendar.MONDAY);
            c.set(y, m, d);
            return String.format(Locale.ROOT, "%04d-W%02d", c.getWeekYear(), c.get(Calendar.WEEK_OF_YEAR));
        }

        /** The engine takes plain files only, so each chosen file is copied, under its own name, into our cache. */
        private Uri[] copies(Uri[] files) {
            Uri[] out = new Uri[files.length];
            try {
                File dir = new File(sent(activity), String.valueOf(System.nanoTime()));
                dir.mkdirs();
                for (int i = 0; i < files.length; i++) {
                    String name = null;
                    try (Cursor c = activity.getContentResolver().query(files[i], new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
                        if (c != null && c.moveToFirst()) name = c.getString(0);
                    }
                    name = name == null ? "" : name.replaceAll("[/\\\\\\x00-\\x1f]", "_").trim();
                    if (name.isEmpty() || name.startsWith(".")) name = "file" + (i + 1) + name;
                    File f = new File(dir, name);
                    try (InputStream in = activity.getContentResolver().openInputStream(files[i]); OutputStream to = new FileOutputStream(f)) {
                        byte[] b = new byte[65536];
                        for (int n; (n = in.read(b)) > 0; ) to.write(b, 0, n);
                    }
                    out[i] = Uri.fromFile(f);
                }
                return out;
            } catch (Exception e) {
                Log.w("Qareer", "the file could not be read", e);
                return null;
            }
        }

        @Override public GeckoResult<PromptResponse> onFilePrompt(GeckoSession s, FilePrompt p) {
            GeckoResult<PromptResponse> r = new GeckoResult<>();
            owner.wantsFile(files -> {
                if (files == null || files.length == 0) { r.complete(p.dismiss()); return; }
                new Thread(() -> {
                    Uri[] copies = copies(files);
                    later.post(() -> r.complete(copies == null ? p.dismiss() : p.confirm(activity, copies)));
                }).start();
            });
            return r;
        }
    }
}
