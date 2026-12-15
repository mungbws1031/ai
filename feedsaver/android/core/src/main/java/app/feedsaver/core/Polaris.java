package app.feedsaver.core;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import org.json.JSONTokener;

/**
 * 로그인 없이 인스타 게시물(릴스 포함)을 읽는 방법. 인스타 웹사이트가 로그아웃 상태에서 쓰는 요청과 같다.
 * yt-dlp 의 InstagramIE(로그아웃 경로)를 참고했다.
 *
 * 1) www.instagram.com 첫 페이지에서 LSD 토큰과 쿠키(csrftoken 등)를 받는다.
 * 2) POST /api/graphql (PolarisLoggedOutDesktopWWWPostRootContentQuery) → data.xig_polaris_media
 * 3) 안 되면 게시물 페이지 안 data-sjs 스크립트의 같은 데이터를 읽는다.
 */
public final class Polaris {
    public static final String DOC_ID = "27130156389949648";
    public static final String FRIENDLY_NAME = "PolarisLoggedOutDesktopWWWPostRootContentQuery";

    private static final Pattern EQMC =
            Pattern.compile("<script\\b[^>]*\\bid=\"__eqmc\"[^>]*>(.*?)</script>", Pattern.DOTALL);
    private static final Pattern LSD = Pattern.compile("\\[\"LSD\",\\[\\],\\{\"token\":\"([^\"]+)\"");
    private static final Pattern SJS =
            Pattern.compile("<script\\b[^>]+\\bdata-sjs(?:=\"\")?>(\\{.*?)</script>", Pattern.DOTALL);   // 브라우저는 data-sjs="" 로 바꿔 씀

    private Polaris() {}

    public static String lsdToken(String html) {
        Matcher m = EQMC.matcher(html);
        if (m.find()) {
            try {
                String l = new JSONObject(m.group(1)).optString("l", "");
                if (!l.isEmpty()) return l;
            } catch (JSONException ignored) {
                // 아래 방식으로 계속
            }
        }
        Matcher t = LSD.matcher(html);
        return t.find() ? t.group(1) : null;
    }

    public static String formBody(String lsd, String mediaId) {
        String variables = new JSONObject().put("media_id", mediaId).toString();
        return "lsd=" + enc(lsd)
                + "&fb_api_caller_class=RelayModern"
                + "&fb_api_req_friendly_name=" + FRIENDLY_NAME
                + "&server_timestamps=true"
                + "&variables=" + enc(variables)
                + "&doc_id=" + DOC_ID;
    }

    /** POST /api/graphql 응답. */
    public static Parsed fromGraphql(String json) {
        try {
            JSONObject data = new JSONObject(json).optJSONObject("data");
            return fromPolarisMedia(data == null ? null : data.optJSONObject("xig_polaris_media"));
        } catch (JSONException e) {
            return empty();
        }
    }

    /** www.instagram.com/p/{code}/ 페이지 HTML. */
    public static Parsed fromPostPage(String html) {
        Matcher m = SJS.matcher(html);
        while (m.find()) {
            Object data;
            try {
                data = new JSONObject(m.group(1));
            } catch (JSONException e) {
                continue;
            }
            Parsed p = fromPolarisMedia(findPolaris(data));
            if (!p.media().isEmpty()) return p;
        }
        return empty();
    }

    /**
     * 앱 안 브라우저(WebView)에서 인스타 페이지를 연 뒤 실행할 스크립트.
     * 페이지 자신이 graphql 요청을 보내게 해서 진짜 브라우저 접속으로 보이게 한다.
     * 응답 글자는 window.__feedsaver 에 담긴다 (끝나기 전엔 null).
     */
    public static String browserScript(String lsd, String mediaId, String csrf, String referer) {
        java.util.Map<String, String> h = new java.util.LinkedHashMap<>();
        h.put("Content-Type", "application/x-www-form-urlencoded");
        h.put("X-IG-App-ID", "936619743392459");
        h.put("X-ASBD-ID", "359341");
        h.put("X-IG-WWW-Claim", "0");
        h.put("X-FB-Friendly-Name", FRIENDLY_NAME);
        h.put("X-FB-LSD", lsd);
        h.put("X-Requested-With", "XMLHttpRequest");
        if (csrf != null) h.put("X-CSRFToken", csrf);
        return "(function(){window.__feedsaver=null;"
                + "fetch(\"/api/graphql\",{method:\"POST\",credentials:\"include\",referrer:" + JSONObject.quote(referer)
                + ",headers:" + new JSONObject(h) + ",body:" + JSONObject.quote(formBody(lsd, mediaId)) + "})"
                + ".then(function(r){return r.text();})"
                + ".then(function(t){window.__feedsaver=t;})"
                + ".catch(function(e){window.__feedsaver=\"ERR \"+e;});return 1;})()";
    }

    /** WebView.evaluateJavascript 결과(JSON 글자)를 보통 글자로. 글자가 아니면 null. */
    public static String jsResult(String raw) {
        if (raw == null || !raw.startsWith("\"")) return null;
        try {
            Object v = new JSONTokener(raw).nextValue();
            return v instanceof String str ? str : null;
        } catch (JSONException e) {
            return null;
        }
    }

    // ---------- 내부 ----------

    private static Parsed fromPolarisMedia(JSONObject media) {
        JSONObject item = media == null ? null : media.optJSONObject("if_not_gated_logged_out");
        return item == null ? empty() : MediaParser.fromPost(item);
    }

    /** if_not_gated_logged_out 을 가진 xig_polaris_media 를 찾는다. */
    private static JSONObject findPolaris(Object node) {
        if (node instanceof JSONObject obj) {
            JSONObject media = obj.optJSONObject("xig_polaris_media");
            if (media != null && media.optJSONObject("if_not_gated_logged_out") != null) return media;
            for (java.util.Iterator<String> it = obj.keys(); it.hasNext(); ) {   // keySet()은 안드로이드에 없음
                JSONObject found = findPolaris(obj.opt(it.next()));
                if (found != null) return found;
            }
        } else if (node instanceof JSONArray arr) {
            for (int i = 0; i < arr.length(); i++) {
                JSONObject found = findPolaris(arr.opt(i));
                if (found != null) return found;
            }
        }
        return null;
    }

    private static Parsed empty() {
        return new Parsed(List.of(), "", null);
    }

    private static String enc(String s) {
        return URLEncoder.encode(s, StandardCharsets.UTF_8);
    }
}
