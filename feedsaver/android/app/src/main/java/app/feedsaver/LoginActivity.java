package app.feedsaver;

import android.app.Activity;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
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
        root.setBackgroundColor(ui.pocket);
        // 봉투색은 어두운 화면에서도 밝으니 시계·배터리 글자는 늘 어둡게
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        getWindow().setStatusBarColor(ui.pocket);
        getWindow().setNavigationBarColor(ui.pocket);
        root.setFitsSystemWindows(true);

        LinearLayout bar = new LinearLayout(this);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(ui.dp(20), ui.dp(10), ui.dp(12), ui.dp(12));
        LinearLayout texts = ui.column(0, 0);
        texts.addView(ui.title(platform == Platform.INSTAGRAM ? "인스타그램 로그인" : "스레드 로그인", 20, Ui.NAVY));
        texts.addView(ui.text(wasLoggedIn ? "마치면 완료를 눌러 주세요." : "로그인하면 저절로 닫혀요.", 13, Ui.NAVY_SOFT, false));
        bar.addView(texts, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        Button done = ui.primary("완료");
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
