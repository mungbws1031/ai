package app.feedsaver;

import android.app.Activity;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;
import app.feedsaver.core.Platform;

/** 앱 안에서 인스타/스레드 공식 로그인 페이지를 연다. 로그인되면 자동으로 닫힌다. */
public class LoginActivity extends Activity {
    static final String EXTRA_PLATFORM = "platform";

    private WebView web;
    private Platform platform;
    private boolean wasLoggedIn;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        Ui ui = new Ui(this);
        platform = Platform.valueOf(getIntent().getStringExtra(EXTRA_PLATFORM));
        wasLoggedIn = Session.loggedIn(platform);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(ui.bg);
        root.setFitsSystemWindows(true);

        LinearLayout bar = new LinearLayout(this);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(ui.dp(16), ui.dp(8), ui.dp(8), ui.dp(8));
        TextView title = ui.text(platform == Platform.INSTAGRAM ? "인스타그램 로그인" : "스레드 로그인", 17, ui.ink, true);
        bar.addView(title, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        Button done = ui.button("완료", true);
        done.setPadding(ui.dp(18), 0, ui.dp(18), 0);
        done.setOnClickListener(v -> finishLogin());
        bar.addView(done);
        root.addView(bar);

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        CookieManager cm = CookieManager.getInstance();
        cm.setAcceptCookie(true);
        cm.setAcceptThirdPartyCookies(web, true);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                closeIfLoggedIn();
            }

            /** 스레드는 로그인 뒤 페이지를 새로 열지 않고 주소만 바꾸기도 한다. */
            @Override
            public void doUpdateVisitedHistory(WebView view, String url, boolean isReload) {
                closeIfLoggedIn();
            }
        });
        root.addView(web, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        setContentView(root);
        web.loadUrl(Session.loginUrl(platform));

        // 안드로이드 13+ (16부터는 필수): 뒤로 가기 = 웹페이지 뒤로, 더 없으면 닫기
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        }
    }

    private void closeIfLoggedIn() {
        if (!isFinishing() && !wasLoggedIn && Session.loggedIn(platform)) finishLogin();
    }

    private void goBack() {
        if (web != null && web.canGoBack()) web.goBack();
        else finishLogin();
    }

    private void finishLogin() {
        CookieManager.getInstance().flush();
        if (Session.loggedIn(platform)) Toast.makeText(this, "로그인됐어요", Toast.LENGTH_SHORT).show();
        finish();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {   // 안드로이드 12 이하
        goBack();
    }

    @Override
    protected void onDestroy() {
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
