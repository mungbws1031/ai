package app.feedsaver;

import android.app.Activity;
import android.graphics.Bitmap;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import app.feedsaver.core.BrowserProbe;
import app.feedsaver.core.Cookies;
import app.feedsaver.core.Parsed;
import app.feedsaver.core.Polaris;
import app.feedsaver.core.Post;
import app.feedsaver.core.Shortcode;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

/** WebView 조작은 화면 스레드, 대기·응답 해석은 호출한 다운로드 스레드에서 한다. */
final class BrowserFetcher {
    private static final long POLL_MS = 500;
    private final Activity activity;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final BlockingQueue<Reply> replies = new LinkedBlockingQueue<>();
    private volatile boolean closed;
    private WebView web; // 화면 스레드 전용
    private String step = "시작";

    private record Reply(String raw, String error) {}

    BrowserFetcher(Activity activity) {
        this.activity = activity;
    }

    String step() {
        return "브라우저 " + step;
    }

    Parsed fetch(Post post, boolean reel, boolean observe) {
        if (Looper.myLooper() == Looper.getMainLooper()) {
            step = "화면 스레드 호출";
            return null;
        }
        long started = SystemClock.elapsedRealtime();
        BrowserProbe probe = new BrowserProbe(post.code(), reel);
        long deadline = started + probe.deadline(0);
        try {
            String url = Session.IG + (reel ? "/reel/" : "/p/") + post.code() + "/";
            // Links가 허용한 게시물 코드만 스크립트 인자로 넘긴다.
            if (!post.code().matches("[A-Za-z0-9_-]+")) {
                step = "잘못된 코드";
                return null;
            }
            String script = scriptSource() + "('" + post.code() + "'," + (reel && observe) + ",";
            main.post(() -> start(url, script + "true)"));
            step = probe.diagnostic();
            String request = "";
            while (SystemClock.elapsedRealtime() < deadline) {
                // 이전 응답을 다 처리한 뒤에만 다음 읽기를 예약한다.
                String js = request + script + "false)";
                main.post(() -> evaluate(js, true));
                long remaining = deadline - SystemClock.elapsedRealtime();
                Reply reply = replies.poll(Math.max(1, Math.min(3_000, remaining)), TimeUnit.MILLISECONDS);
                if (reply == null) {
                    // 페이지 전환 중 누락된 콜백은 다시 읽되 POST는 반복하지 않는다.
                    step = probe.diagnostic() + " 스크립트 응답없음";
                    request = "";
                    continue;
                }
                if (reply.error() != null) {
                    step = reply.error();
                    return null;
                }
                Parsed p = probe.read(reply.raw());
                step = probe.diagnostic();
                if (p != null || probe.stopped()) return p;

                String token = probe.takeToken();
                deadline = started + probe.deadline(SystemClock.elapsedRealtime() - started);
                request = "";
                if (token != null) {
                    String csrf = Cookies.value(CookieManager.getInstance().getCookie(Session.IG), "csrftoken");
                    String id = Shortcode.toMediaId(post.code()).toString();
                    request = Polaris.browserScript(token, id, csrf, url) + ";";
                    step = probe.diagnostic();
                } else {
                    Thread.sleep(Math.min(POLL_MS, Math.max(0, deadline - SystemClock.elapsedRealtime())));
                }
            }
            step += " 시간초과";
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            step = "중단";
        } catch (IOException e) {
            step = "스크립트 파일오류";
        } catch (RuntimeException e) {
            step = "응답 처리오류";
        } finally {
            closed = true;
            main.removeCallbacksAndMessages(null);
            main.post(this::cleanup);
        }
        return null;
    }

    private String scriptSource() throws IOException {
        try (InputStreamReader in = new InputStreamReader(activity.getAssets().open("probe.js"), StandardCharsets.UTF_8)) {
            StringBuilder js = new StringBuilder();
            char[] buffer = new char[4096];
            for (int n; (n = in.read(buffer)) != -1; ) js.append(buffer, 0, n);
            return js.toString();
        }
    }

    private void fail(String reason) {
        if (!closed) replies.offer(new Reply(null, reason));
    }

    private void start(String url, String install) {
        if (closed) return;
        if (activity.isFinishing() || activity.isDestroyed()) {
            fail("화면닫힘");
            return;
        }
        try {
            web = new WebView(activity);
            web.getSettings().setJavaScriptEnabled(true);
            web.getSettings().setDomStorageEnabled(true);
            web.getSettings().setAllowFileAccess(false);
            web.getSettings().setAllowContentAccess(false);
            web.setWebViewClient(new WebViewClient() {
                @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                    if (!request.isForMainFrame() || request.getUrl().toString().startsWith(Session.IG + "/")) return false;
                    fail("외부 이동");
                    return true;
                }

                @Override public void onPageStarted(WebView view, String url, Bitmap icon) {
                    if (url.startsWith(Session.IG + "/accounts/login")) fail("로그인요구");
                    else evaluate(install, false);
                }

                @Override public void onPageCommitVisible(WebView view, String url) {
                    // onPageStarted 시점에는 새 문서가 아직 준비되지 않았을 수 있다.
                    evaluate(install, false);
                }

                @Override public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError err) {
                    if (req.isForMainFrame()) fail("페이지 연결오류 " + err.getErrorCode());
                }

                @Override public void onReceivedHttpError(WebView view, WebResourceRequest req, WebResourceResponse resp) {
                    if (req.isForMainFrame()) fail("페이지 HTTP " + resp.getStatusCode());
                }

                @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                    fail("렌더러 종료");
                    cleanup();
                    return true;
                }
            });
            web.setAlpha(0f);
            activity.addContentView(web, new ViewGroup.LayoutParams(1, 1));
            web.loadUrl(url);
        } catch (RuntimeException e) {
            fail("초기화 실패");
        }
    }

    private void evaluate(String script, boolean read) {
        if (closed || web == null) return;
        if (activity.isFinishing() || activity.isDestroyed()) {
            fail("화면닫힘");
            return;
        }
        try {
            web.evaluateJavascript(script, read ? raw -> {
                if (!closed) replies.offer(new Reply(raw, null));
            } : null);
        } catch (RuntimeException e) {
            fail("스크립트 실행오류");
        }
    }

    private void cleanup() {
        WebView view = web;
        web = null;
        if (view == null) return;
        if (view.getParent() instanceof ViewGroup parent) parent.removeView(view);
        view.destroy();
    }
}
