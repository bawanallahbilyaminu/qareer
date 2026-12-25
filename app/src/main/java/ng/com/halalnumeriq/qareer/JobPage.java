package ng.com.halalnumeriq.qareer;

import android.net.Uri;
import android.view.View;

/** A browser that shows employers' pages. GeckoPage is the one inside the app; WebPage is the phone's own. */
interface JobPage {
    View view();
    void load(String url);
    /** Runs our code beside the page and gives back its value as JSON ("null" if there is none). */
    void eval(String code, Got<String> got);
    /** The address on show, or "". */
    String url();
    /** Goes one page back. False when there is none. */
    boolean back();
    /** The app is on the screen, or is not. */
    void awake(boolean on);
    void destroy();

    interface Got<T> { void got(T value); }

    /** What a page tells the app. */
    interface Owner {
        void started(String url);
        void loaded(String url);
        void failed(String url);
        void moved(String url);
        /** The page asked for a file. */
        void wantsFile(Got<Uri[]> got);
        /** A link that is not a web page. */
        void leave(Uri link, boolean tapped);
        void download(String url);
        /** The browser stopped working. */
        void died();
        String word(String name);
    }
}
