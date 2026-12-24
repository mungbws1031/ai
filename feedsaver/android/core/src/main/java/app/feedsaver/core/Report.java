package app.feedsaver.core;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** '오류 복사'로 보낼 글. 쿠키·토큰·영상 주소·링크 뒤의 추적 값(igsh 등)은 넣지 않는다. */
public final class Report {
    private static final Pattern PLACE = Pattern.compile("https?://([\\w.-]+(?:/[\\w.-]+)?)");

    private Report() {}

    public static String text(String version, String android, boolean loggedIn, boolean threadsLoggedIn, String shared, String message) {
        boolean threads = shared != null && shared.contains("threads.");
        return "피드세이버 " + version + " · 안드로이드 " + android + (threads ? " · 스레드 로그인" : " · 인스타 로그인")
                + ((threads ? threadsLoggedIn : loggedIn) ? "함" : " 안 함")
                + "\n" + link(shared) + "\n" + message;
    }

    /** 예상하지 못한 오류의 안내문. 주소가 든 상세 내용은 뺀다. */
    public static String problem(Throwable e) {
        String detail = e.getMessage();
        boolean show = e instanceof java.io.IOException && detail != null && !detail.contains("://");
        return "저장하지 못했어요." + (show ? " " + detail : "")
                + "\n[진단: 저장 " + e.getClass().getSimpleName() + where(e) + "]";
    }

    /** 오류가 난 앱 코드 위치. 내용은 넣지 않고 이름과 줄 번호만. */
    private static String where(Throwable e) {
        for (StackTraceElement at : e.getStackTrace()) {
            String type = at.getClassName();
            if (type.startsWith("app.feedsaver.")) {
                return " " + type.substring(type.lastIndexOf('.') + 1) + "." + at.getMethodName() + ":" + at.getLineNumber();
            }
        }
        return "";
    }

    private static String link(String shared) {
        String url = Links.extract(shared);
        if (url == null) url = Links.shareUrl(shared);
        if (url != null) return url;
        Matcher m = PLACE.matcher(shared == null ? "" : shared);
        return m.find() ? "지원하지 않는 링크: " + m.group(1) : "링크 없음";
    }
}
