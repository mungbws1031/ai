package app.feedsaver.core;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** 공유 텍스트에서 인스타·스레드 게시물 링크를 찾는다. */
public final class Links {
    private static final Pattern INSTAGRAM = Pattern.compile(
            "https?://(?:www\\.)?instagram\\.com/(?:([\\w.]+)/)?(p|reel|reels|tv)/([\\w-]+)");
    private static final Pattern THREADS = Pattern.compile(
            "https?://(?:www\\.)?threads\\.(?:net|com)/@([\\w.]+)/post/([\\w-]+)");

    private Links() {}

    public static Post parse(String text) {
        if (text == null) return null;
        Matcher m = INSTAGRAM.matcher(text);
        if (m.find()) {
            return new Post(Platform.INSTAGRAM, m.group(1) != null ? m.group(1) : "_", m.group(3));
        }
        m = THREADS.matcher(text);
        if (m.find()) return new Post(Platform.THREADS, m.group(1), m.group(2));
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
