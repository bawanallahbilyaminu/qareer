package ng.com.halalnumeriq.qareer;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Job alerts. Off until the person turns them on. Android runs this a few times a day; alerts.js reads the job sites at most
 * once a day and says what to show. It has no screen, no AI key, and cannot change the person's data: it writes only found.json.
 */
public class Alerts extends JobService {
    static final String GO = "go";
    private static final String CHANNEL = "jobs";
    private static final int JOB = 7;
    private static final long EVERY = 6 * 3600_000L, LONGEST = 4 * 60_000L;

    // ---------- turning on and off ----------

    static boolean allowed(Context c) { return notes(c).areNotificationsEnabled(); }

    private static NotificationManager notes(Context c) { return (NotificationManager) c.getSystemService(NOTIFICATION_SERVICE); }

    static void channel(Context c, String name) {
        if (Build.VERSION.SDK_INT >= 26) notes(c).createNotificationChannel(new NotificationChannel(CHANNEL, name, NotificationManager.IMPORTANCE_DEFAULT));
    }

    /** Starts the daily look if the phone lets the app show notifications. False when it does not. */
    static boolean on(Context c) {
        JobScheduler s = (JobScheduler) c.getSystemService(JOB_SCHEDULER_SERVICE);
        if (!allowed(c)) { s.cancel(JOB); return false; }
        if (s.getPendingJob(JOB) != null) return true;
        return s.schedule(new JobInfo.Builder(JOB, new ComponentName(c, Alerts.class)).setPeriodic(EVERY).setPersisted(true).build()) == JobScheduler.RESULT_SUCCESS;
    }

    static void off(Context c) {
        ((JobScheduler) c.getSystemService(JOB_SCHEDULER_SERVICE)).cancel(JOB);
        clear(c);
        file(c).delete();
    }

    static void clear(Context c) { notes(c).cancelAll(); }

    static Intent settings(Context c) {
        return Build.VERSION.SDK_INT >= 26 ? new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, c.getPackageName())
                : new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + c.getPackageName()));
    }

    // ---------- what the look found ----------

    private static File file(Context c) { return new File(c.getFilesDir(), "found.json"); }

    static synchronized String found(Context c) throws Exception {
        File f = file(c);
        return f.exists() ? new String(Docs.read(f), StandardCharsets.UTF_8) : "null";
    }

    private static synchronized void setFound(Context c, String data) throws Exception { Docs.write(file(c), data.getBytes(StandardCharsets.UTF_8)); }

    private void show(JSONObject a) throws Exception {
        String title = a.getString("title"), text = a.optString("text"), first = text.split("\n", 2)[0];
        int id = a.getInt("id");
        Intent open = new Intent(this, MainActivity.class).setAction(Intent.ACTION_MAIN).putExtra(GO, a.optString("go", "jobs"))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CHANNEL) : new Notification.Builder(this);
        notes(this).notify(id, b.setSmallIcon(R.drawable.ic_note).setColor(getColor(R.color.indigo)).setContentTitle(title).setContentText(first)
                .setStyle(new Notification.BigTextStyle().bigText(text)).setAutoCancel(true)
                .setContentIntent(PendingIntent.getActivity(this, id, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)).build());
    }

    // ---------- the look ----------

    private final Handler main = new Handler(Looper.getMainLooper());
    private ExecutorService work;
    private WebView page;
    private JobParameters params;

    @Override public boolean onStartJob(JobParameters p) {
        if (MainActivity.onScreen || !allowed(this)) return false; // the app itself shows what is new
        params = p;
        work = Executors.newCachedThreadPool();
        try {
            page = new WebView(this);
        } catch (RuntimeException e) { // the phone is updating its web view just now
            work.shutdown();
            return false;
        }
        page.getSettings().setJavaScriptEnabled(true);
        page.getSettings().setAllowFileAccess(false);
        page.getSettings().setAllowContentAccess(false);
        page.addJavascriptInterface(new Bridge(), "NemiNative");
        page.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return MainActivity.UI_HOST.equals(r.getUrl().getHost()) ? MainActivity.asset(Alerts.this, "www", r.getUrl().getPath()) : MainActivity.blocked();
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { end(); return true; }
        });
        page.loadUrl("https://" + MainActivity.UI_HOST + "/alerts.html");
        main.postDelayed(this::end, LONGEST);
        return true;
    }

    @Override public boolean onStopJob(JobParameters p) { params = null; end(); return false; }

    @Override public void onDestroy() { end(); super.onDestroy(); }

    private void end() {
        main.removeCallbacksAndMessages(null);
        if (page != null) { page.destroy(); page = null; }
        if (work != null) { work.shutdown(); work = null; }
        if (params != null) { jobFinished(params, false); params = null; }
    }

    private final class Bridge {
        @JavascriptInterface public void call(final int id, final String method, final String json) {
            main.post(() -> {
                if (work == null) return;
                if ("finished".equals(method)) { end(); return; }
                work.execute(() -> {
                    try { reply(id, true, run(method, new JSONObject(json))); } catch (Exception e) { reply(id, false, e.getClass().getSimpleName() + ": " + e.getMessage()); }
                });
            });
        }
    }

    private Object run(String method, JSONObject a) throws Exception {
        switch (method) {
            case "storeGet": {
                File f = new File(getFilesDir(), "data.json");
                return f.exists() ? new String(Docs.read(f), StandardCharsets.UTF_8) : "null";
            }
            case "found": return found(this);
            case "foundSet": setFound(this, a.getString("data")); return true;
            case "jobsHttp": return Net.jobs(a.getString("url"));
            case "notify": if (!MainActivity.onScreen) show(a); return true;
            default: throw new Exception("unknown method");
        }
    }

    private void reply(int id, boolean ok, Object value) {
        final String js = "NB.done(" + id + "," + ok + "," + JSONObject.quote(String.valueOf(value)) + ")";
        main.post(() -> { if (page != null) page.evaluateJavascript(js, null); });
    }
}
