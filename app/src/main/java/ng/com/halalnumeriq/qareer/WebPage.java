package ng.com.halalnumeriq.qareer;

import android.annotation.SuppressLint;
import android.content.Context;
import android.graphics.Bitmap;
import android.net.Uri;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** The phone's own web view: used on phones too old or too small for GeckoPage, and for the practice form. */
final class WebPage implements JobPage {
    /** Files the app itself serves, such as the practice form. Null means: load it from the internet. */
    interface Local { WebResourceResponse get(Uri u); }

    private final WebView web;

    @SuppressLint("SetJavaScriptEnabled")
    WebPage(Context c, Owner owner, Local local) {
        web = new WebView(c);
        WebSettings s = web.getSettings();
        MainActivity.common(s);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        // Many employers' forms sit in a frame from another site and need its cookies.
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return local.get(r.getUrl()); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (MainActivity.isWeb(r.getUrl())) return false;
                owner.leave(r.getUrl(), r.hasGesture());
                return true;
            }
            @Override public void onPageStarted(WebView v, String url, Bitmap icon) { owner.started(url); }
            @Override public void onPageFinished(WebView v, String url) { owner.loaded(url); }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) owner.failed(r.getUrl().toString());
            }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                owner.died();
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                owner.wantsFile(cb::onReceiveValue);
                return true;
            }
        });
        web.setDownloadListener((url, agent, disposition, mime, size) -> owner.download(url));
    }

    @Override public View view() { return web; }
    @Override public void load(String url) { web.loadUrl(url); }
    @Override public void eval(String code, Got<String> got) { web.evaluateJavascript(code, got::got); }
    @Override public String url() { return web.getUrl() == null ? "" : web.getUrl(); }
    @Override public boolean back() {
        if (!web.canGoBack()) return false;
        web.goBack();
        return true;
    }
    @Override public void awake(boolean on) { }
    @Override public void destroy() { web.destroy(); }
}
