package app.feedsaver.core;

/** "a=b; c=d" 형태의 쿠키 문자열에서 값 하나 꺼내기. */
public final class Cookies {
    private Cookies() {}

    /** 응답의 Set-Cookie 헤더들 → 다음 요청에 보낼 "a=b; c=d". 지우라는(빈 값·Max-Age=0) 쿠키는 뺀다. */
    public static String fromSetCookie(java.util.List<String> headers) {
        StringBuilder out = new StringBuilder();
        if (headers == null) return "";
        for (String h : headers) {
            if (h == null) continue;
            String lower = h.toLowerCase(java.util.Locale.ROOT);
            if (lower.contains("max-age=0")) continue;
            String pair = h.split(";", 2)[0].trim();
            int eq = pair.indexOf('=');
            if (eq <= 0) continue;
            String v = pair.substring(eq + 1);
            if (v.isEmpty() || v.equals("\"\"")) continue;
            if (out.length() > 0) out.append("; ");
            out.append(pair);
        }
        return out.toString();
    }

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
