package app.feedsaver.core;

/** "a=b; c=d" 형태의 쿠키 문자열에서 값 하나 꺼내기. */
public final class Cookies {
    private Cookies() {}

    public static String value(String header, String name) {
        if (header == null) return null;
        for (String part : header.split(";")) {
            String p = part.trim();
            int eq = p.indexOf('=');
            if (eq > 0 && p.substring(0, eq).equals(name)) return p.substring(eq + 1);
        }
        return null;
    }
}
