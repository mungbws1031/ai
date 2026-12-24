package app.feedsaver.core;

import java.io.UnsupportedEncodingException;
import java.net.URLDecoder;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** 공유 텍스트에서 인스타·스레드 게시물 링크를 찾는다. */
public final class Links {
    private static final Pattern INSTAGRAM = Pattern.compile(
            "https?://(?:www\\.)?instagram\\.com/(?:(?!share/)([\\w.]+)/)?(p|reel|reels|tv)/([\\w-]+)");
    /** 공유용 짧은 주소. 뒤의 글자는 게시물 코드가 아니라서 한 번 열어 봐야 진짜 게시물을 알 수 있다. */
    private static final Pattern SHARE = Pattern.compile(
            "https?://(?:www\\.)?instagram\\.com/(share/(?:(?:p|reel|reels|tv)/)?[\\w-]+)");
    private static final Pattern LOGIN_NEXT = Pattern.compile(
            "https://www\\.instagram\\.com/accounts/login/?\\?(?:[^#]*&)?next=([^&#]+)");
    private static final Pattern THREADS = Pattern.compile(
            "https?://(?:www\\.)?threads\\.(?:net|com)/(?:@?([\\w.]+)/post|t)/([\\w-]+)");
    /** 스레드 앱의 '링크 복사'가 주는 주소. 뒤의 글자는 게시물 코드가 아니다. */
    private static final Pattern THREADS_SHARE = Pattern.compile(
            "https?://(?:www\\.)?threads\\.(?:net|com)/(share/[\\w-]+)");
    /** 페이지가 스스로 밝힌 주소만. 본문에는 다른 게시물 주소도 많다. */
    private static final Pattern PAGE_ADDRESS = Pattern.compile(
            "<(?:meta[^>]+property=\"og:url\"[^>]+content|link[^>]+rel=\"canonical\"[^>]+href)=\"([^\"]+)\"");

    private Links() {}

    /** 텍스트 중 공유용 주소(/share/…). 없으면 null. */
    public static String shareUrl(String text) {
        if (text == null) return null;
        Matcher m = SHARE.matcher(text);
        if (m.find()) return "https://www.instagram.com/" + m.group(1);
        m = THREADS_SHARE.matcher(text);
        return m.find() ? "https://www.threads.com/" + m.group(1) : null;
    }

    /** 공유용 주소를 열었을 때 도착한 주소 → 게시물 주소. 로그인 화면으로 갔으면 next 값에서 찾는다. */
    public static String fromRedirect(String url) {
        if (url == null) return null;
        Matcher login = LOGIN_NEXT.matcher(url);
        if (login.find()) {
            try {
                url = URLDecoder.decode(login.group(1), "UTF-8");
            } catch (IllegalArgumentException | UnsupportedEncodingException e) {
                return null;
            }
            if (url.startsWith("/")) url = "https://www.instagram.com" + url;
        }
        Matcher m = INSTAGRAM.matcher(url);
        return m.find() ? m.group(0) : null;
    }

    /** 스레드 공유 주소를 열었을 때 도착한 주소나 그 페이지가 밝힌 주소 → 게시물 주소. 없으면 null. */
    public static String threadsPost(String url, String html) {
        if (url != null) {
            Matcher m = THREADS.matcher(url);
            if (m.find()) return m.group();
        }
        Matcher page = PAGE_ADDRESS.matcher(html == null ? "" : html);
        while (page.find()) {
            Matcher m = THREADS.matcher(page.group(1).replace("&#064;", "@").replace("&#x40;", "@"));
            if (m.find()) return m.group();
        }
        return null;
    }

    public static Post parse(String text) {
        if (text == null) return null;
        Matcher m = INSTAGRAM.matcher(text);
        if (m.find()) {
            return new Post(Platform.INSTAGRAM, m.group(1) != null ? m.group(1) : "_", m.group(3));
        }
        m = THREADS.matcher(text);
        if (m.find()) return new Post(Platform.THREADS, m.group(1) != null ? m.group(1) : "_", m.group(2));
        return null;
    }

    /** 릴스 링크는 표지 사진만으로는 저장에 성공한 것이 아니다. */
    public static boolean isReel(String text) {
        if (text == null) return false;
        Matcher m = INSTAGRAM.matcher(text);
        return m.find() && m.group(2).startsWith("reel");
    }

    /** 텍스트 중 게시물 URL 부분만. */
    public static String extract(String text) {
        if (text == null) return null;
        Matcher m = INSTAGRAM.matcher(text);
        if (m.find()) return m.group(0);
        m = THREADS.matcher(text);
        return m.find() ? m.group(0) : null;
    }
}
