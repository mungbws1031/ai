package app.feedsaver.core;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** '오류 복사'로 보낼 글. 쿠키·토큰·영상 주소·링크 뒤의 추적 값(igsh 등)은 넣지 않는다. */
public final class Report {
    private static final Pattern PLACE = Pattern.compile("https?://([\\w.-]+(?:/[\\w.-]+)?)");

    private Report() {}

    public static String text(String version, String android, boolean loggedIn, String shared, String message) {
        return "피드세이버 " + version + " · 안드로이드 " + android + " · 인스타 로그인" + (loggedIn ? "함" : " 안 함")
                + "\n" + link(shared) + "\n" + message;
    }

    /** 예상하지 못한 오류의 안내문. 주소가 든 상세 내용은 뺀다. */
    public static String problem(Throwable e) {
        String detail = e.getMessage();
        boolean show = e instanceof java.io.IOException && detail != null && !detail.contains("://");
        return "저장하지 못했어요." + (show ? " " + detail : "")
                + "\n[진단: 저장 " + e.getClass().getSimpleName() + "]";
    }

    private static String link(String shared) {
        String url = Links.extract(shared);
        if (url == null) url = Links.shareUrl(shared);
        if (url != null) return url;
        Matcher m = PLACE.matcher(shared == null ? "" : shared);
        return m.find() ? "지원하지 않는 링크: " + m.group(1) : "링크 없음";
    }
}
