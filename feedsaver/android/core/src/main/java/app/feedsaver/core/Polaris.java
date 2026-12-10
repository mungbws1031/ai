package app.feedsaver.core;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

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
            Pattern.compile("<script\\b[^>]+\\bdata-sjs>(\\{.*?)</script>", Pattern.DOTALL);   // 스크립트 하나씩 끊어 읽기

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
