package app.feedsaver.core;

import java.net.URI;
import java.util.Locale;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** WebView에서 가져온 변경분을 다운로드 스레드에서만 해석한다. */
public final class BrowserProbe {
    private static final Pattern GATED = Pattern.compile("\"if_not_gated_logged_out\"\\s*:\\s*null");
    private final String code;
    private final boolean reel;
    private String token;
    private String query;
    private int reads;
    private int responses;
    private boolean limited;
    private String terminal;
    private boolean sent;
    private long firstRead = -1, sentAt = -1, answeredAt = -1;

    public BrowserProbe(String code, boolean reel) {
        this.code = code;
        this.reel = reel;
    }

    public Parsed read(String raw) {
        if (raw == null || "null".equals(raw)) return null;
        try {
            JSONObject frame = new JSONObject(raw);
            switch (frame.optString("state")) {
                case "login": terminal = "로그인요구"; return null;
                case "challenge": terminal = "추가인증요구"; return null;
                case "ready": break;
                default: return null;
            }
            reads++;
            limited |= frame.optBoolean("limited");
            String html = frame.optString("html", "");
            if (!html.isEmpty()) {
                Parsed p = Polaris.fromPostPage(html, code, reel);
                if (Polaris.usable(p, reel)) return p;
                if (!sent && token == null) token = Polaris.lsdToken(html);
            }
            JSONObject reply = frame.optJSONObject("query");
            if (reply != null) {
                int status = reply.optInt("status");
                String body = reply.optString("body", "");
                if (status == 200) {
                    Parsed p = Polaris.fromGraphql(body, code, reel);
                    if (Polaris.usable(p, reel)) return p;
                }
                query = reply.optBoolean("large") ? "응답큼" : explain(status, body);
            }
            JSONArray batch = frame.optJSONArray("responses");
            if (reel && batch != null) {
                for (int i = 0; i < batch.length(); i++) {
                    responses++;
                    Parsed p = Polaris.parse(batch.optString(i), code, true, true);
                    if (Polaris.usable(p, true)) return p;
                }
            }
        } catch (JSONException ignored) {
            terminal = "스크립트 결과오류";
        }
        return null;
    }

    /** 같은 페이지에서 조회 요청은 한 번만 보낸다. */
    public String takeToken() {
        if (token == null || sent || query != null) return null;
        sent = true;
        String result = token;
        token = null;
        return result;
    }

    public boolean stopped() {
        return terminal != null;
    }

    /** 시작 이후 경과 시간 기준. 재확인할 때마다 제한 시간이 연장되지 않는다. */
    public long deadline(long elapsed) {
        if (reads > 0 && firstRead < 0) firstRead = elapsed;
        if (sent && sentAt < 0) sentAt = elapsed;
        if (query != null && answeredAt < 0) answeredAt = elapsed;
        long end = 35_000;
        if (sentAt >= 0) end = Math.min(end, sentAt + 20_000);
        else if (firstRead >= 0) end = Math.min(end, firstRead + 10_000);
        if (answeredAt >= 0) end = Math.min(end, answeredAt + 4_000);
        return end;
    }

    public String diagnostic() {
        if (stopped()) return terminal;
        if (reads == 0) return "페이지 로딩";
        String detail = query != null ? "GraphQL " + query : sent ? "GraphQL 응답대기" : "토큰없음";
        return "페이지 " + reads + "회, " + detail
                + (reel ? ", 영상응답 " + responses + "건" : "") + (limited ? ", 용량제한" : "");
    }

    /** 원문·토큰·서명된 주소가 오류 메시지로 흘러가지 않게 한다. */
    public static String explain(int status, String body) {
        if (status == 0) return "통신실패";
        if (status == 429) return "429 요청제한";
        if (status == 401 || body.contains("\"login_required\"")) return status + " 로그인요구";
        if (status == 403) return "403 접근거부";
        if (status != 200) return "HTTP " + status;
        if (body.trim().startsWith("<")) return "200 HTML응답";
        if (body.contains("\"errors\"")) return "200 응답오류";
        if (GATED.matcher(body).find()) return "200 공개데이터없음";
        return "200 미디어없음";
    }

    /** 로그인 API 응답이 왜 쓸모없었는지. url 은 자동 이동이 끝난 뒤의 주소. */
    public static String explainApi(int status, String url, String body) {
        if (url.contains("/accounts/login")) return "로그인화면으로 이동";
        if (url.contains("/challenge") || url.contains("/checkpoint")
                || body.contains("\"checkpoint_required\"") || body.contains("\"challenge_required\"")) return "추가인증요구";
        return explain(status, body);
    }

    /** 릴스 후보는 Meta CDN의 HTTPS 전체 파일이어야 한다. 재생 조각 주소는 제외. */
    static boolean safeVideo(String url) {
        try {
            URI uri = URI.create(url);
            String host = uri.getHost();
            if (host == null || !"https".equals(uri.getScheme()) || uri.getUserInfo() != null
                    || (uri.getPort() != -1 && uri.getPort() != 443)) return false;
            host = host.toLowerCase(Locale.ROOT);
            if (!(host.endsWith(".cdninstagram.com") || host.endsWith(".fbcdn.net"))) return false;
            String path = uri.getPath().toLowerCase(Locale.ROOT);
            String params = uri.getQuery();
            return path.endsWith(".mp4") && (params == null
                    || !params.toLowerCase(Locale.ROOT).matches(".*\\b(byte(start|end)|range)=.*"));
        } catch (IllegalArgumentException malformed) {
            return false;
        }
    }
}
