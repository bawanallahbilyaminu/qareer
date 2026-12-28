package ng.com.halalnumeriq.qareer;

import android.content.Context;
import android.net.Uri;
import android.view.View;

/** Stands in for the browser inside the app in the small version (-Plight). Every page opens in WebPage, the phone's own. */
final class GeckoPage implements JobPage {
    GeckoPage(MainActivity a, Owner o) { throw new IllegalStateException("not in the small version"); }

    static boolean fits(Context c) { return false; }
    static void wipe(Context c) { }

    @Override public View view() { return null; }
    @Override public void load(String url) { }
    @Override public void eval(String code, Got<String> got) { }
    @Override public String url() { return ""; }
    @Override public boolean back() { return false; }
    @Override public void awake(boolean on) { }
    @Override public void destroy() { }
}
