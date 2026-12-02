package app.feedsaver;

import android.content.Context;
import android.webkit.CookieManager;
import android.webkit.WebSettings;
import app.feedsaver.core.Cookies;
import app.feedsaver.core.Platform;

/** 앱 안 웹뷰로 로그인한 쿠키를 그대로 쓴다. (쿠키는 이 폰의 앱 저장공간에만 있음) */
final class Session {
    static final String IG = "https://www.instagram.com";
    static final String TH = "https://www.threads.com";

    private Session() {}

    static String home(Platform p) {
        return p == Platform.INSTAGRAM ? IG : TH;
    }

    static String loginUrl(Platform p) {
        return p == Platform.INSTAGRAM ? IG + "/accounts/login/" : TH + "/login";
    }

    static String cookies(Platform p) {
        return CookieManager.getInstance().getCookie(home(p));
    }

    static boolean loggedIn(Platform p) {
        return Cookies.value(cookies(p), "sessionid") != null;
    }

    /** 웹뷰와 같은 브라우저 정보로 요청해야 로그인 쿠키가 잘 통한다. */
    static String userAgent(Context c) {
        return WebSettings.getDefaultUserAgent(c);
    }

    static void logoutAll() {
        CookieManager cm = CookieManager.getInstance();
        cm.removeAllCookies(null);
        cm.flush();
    }
}
