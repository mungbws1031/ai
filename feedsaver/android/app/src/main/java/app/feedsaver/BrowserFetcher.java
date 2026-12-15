package app.feedsaver;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import app.feedsaver.core.Cookies;
import app.feedsaver.core.Parsed;
import app.feedsaver.core.Polaris;
import app.feedsaver.core.Post;
import app.feedsaver.core.Shortcode;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/**
 * 앱 안 브라우저(보이지 않는 1×1 WebView)로 인스타 게시물을 연다.
 * 진짜 크롬 엔진이라 인스타 눈에는 보통 브라우저로 보인다.
 * ① 페이지 안 데이터(data-sjs)에서 영상 주소를 찾고, 없으면
 * ② 페이지 안에서 graphql 요청을 보내 응답을 읽는다.
 * 백그라운드 스레드에서 부른다 (WebView 일은 화면 스레드로 넘김).
 */
final class BrowserFetcher {
    private static final long TIMEOUT_MS = 35_000;
    private static final int POLL_MAX = 40;          // 0.5초 × 40 = 20초

    private final Activity activity;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final CountDownLatch done = new CountDownLatch(1);
    private WebView web;                             // 화면 스레드에서만 만짐
    private boolean pageRead;                        // 화면 스레드에서만 만짐
    private volatile Parsed result;
    private volatile String step = "브라우저 시작";

    BrowserFetcher(Activity activity) {
        this.activity = activity;
    }

    /** 찾으면 결과, 못 찾으면 null. 어디서 멈췄는지는 step(). */
    Parsed fetch(Post post) {
        main.post(() -> start(post));
        try {
            if (!done.await(TIMEOUT_MS, TimeUnit.MILLISECONDS)) step = step + " 시간초과";
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        main.post(this::cleanup);
        return result;
    }

    String step() {
        return step;
    }

    private void start(Post post) {
        if (activity.isFinishing() || activity.isDestroyed()) {
            finish(null, "브라우저 화면닫힘");
            return;
        }
        String url = Session.IG + "/p/" + post.code() + "/";
        web = new WebView(activity);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(true);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String loaded) {
                if (pageRead || done.getCount() == 0) return;
                pageRead = true;
                main.postDelayed(() -> readPage(post, url), 1500);   // 페이지 스크립트가 자리 잡을 시간
            }
        });
        web.setAlpha(0f);
        activity.addContentView(web, new ViewGroup.LayoutParams(1, 1));
        step = "브라우저 페이지";
        web.loadUrl(url);
    }

    private void readPage(Post post, String url) {
        if (web == null) return;
        web.evaluateJavascript("document.documentElement.outerHTML", raw -> {
            if (web == null) return;
            String now = web.getUrl();
            if (now != null && now.contains("/accounts/login")) {
                finish(null, "브라우저 로그인요구");
                return;
            }
            String html = Polaris.jsResult(raw);
            if (html == null) {
                finish(null, "브라우저 페이지 읽기실패");
                return;
            }
            Parsed p = Polaris.fromPostPage(html);
            if (!p.media().isEmpty()) {
                finish(p, "브라우저 페이지");
                return;
            }
            String lsd = Polaris.lsdToken(html);
            if (lsd == null) {
                finish(null, "브라우저 토큰없음");
                return;
            }
            String csrf = Cookies.value(CookieManager.getInstance().getCookie(Session.IG), "csrftoken");
            String mediaId = Shortcode.toMediaId(post.code()).toString();
            step = "브라우저 graphql";
            web.evaluateJavascript(Polaris.browserScript(lsd, mediaId, csrf, url), null);
            poll(0);
        });
    }

    private void poll(int n) {
        if (web == null || done.getCount() == 0) return;
        web.evaluateJavascript("window.__feedsaver", raw -> {
            String text = Polaris.jsResult(raw);
            if (text == null) {
                if (n < POLL_MAX) main.postDelayed(() -> poll(n + 1), 500);
                else finish(null, "브라우저 graphql 응답없음");
                return;
            }
            Parsed p = Polaris.fromGraphql(text);
            if (!p.media().isEmpty()) finish(p, "브라우저 graphql");
            else finish(null, "브라우저 graphql 비어있음" + (text.startsWith("ERR") ? "(" + text + ")" : ""));
        });
    }

    private void finish(Parsed p, String s) {
        if (done.getCount() == 0) return;
        result = p;
        step = s;
        done.countDown();
    }

    private void cleanup() {
        if (web == null) return;
        if (web.getParent() instanceof ViewGroup parent) parent.removeView(web);
        web.stopLoading();
        web.destroy();
        web = null;
    }
}
