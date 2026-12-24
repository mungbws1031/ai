package app.feedsaver.core;

import java.io.UnsupportedEncodingException;
import java.net.URLEncoder;
import java.util.Collections;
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
            Pattern.compile("<script\\b[^>]*\\sdata-sjs(?=[\\s=>])[^>]*>\\s*(\\{.*?)</script>", Pattern.DOTALL);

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
        return fromGraphql(json, null, false);
    }

    public static Parsed fromGraphql(String json, String code, boolean reel) {
        return parse(json, code, reel, false);
    }

    /** www.instagram.com/p/{code}/ 페이지 HTML. */
    public static Parsed fromPostPage(String html) {
        return fromPostPage(html, null, false);
    }

    public static Parsed fromPostPage(String html, String code, boolean reel) {
        Matcher m = SJS.matcher(html);
        while (m.find()) {
            Parsed p = parse(m.group(1), code, reel, false);
            if (!p.media().isEmpty()) return p;
        }
        return empty();
    }

    public static boolean usable(Parsed p, boolean reel) {
        if (p == null || p.media().isEmpty()) return false;
        return !reel || p.media().get(0).kind() == Kind.VIDEO;
    }

    /**
     * 앱 안 브라우저(WebView)에서 인스타 페이지를 연 뒤 실행할 스크립트.
     * 대상 페이지가 유지될 때만 요청한다. 상태 코드와 응답을 다음 읽기에 한 번 전달한다.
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
        return "(function(){if(location.origin!=='https://www.instagram.com'||!window.__feedsaverProbe"
                + "||!window.__feedsaverProbe.matches())return 0;window.__feedsaver=null;"
                + "fetch(\"/api/graphql\",{method:\"POST\",credentials:\"include\",referrer:" + JSONObject.quote(referer)
                + ",headers:" + new JSONObject(h) + ",body:" + JSONObject.quote(formBody(lsd, mediaId)) + "})"
                + ".then(async function(r){const t=r.ok?await r.text():'';"
                + "window.__feedsaver={status:r.status,body:t.length<=2097152?t:'',large:t.length>2097152};})"
                + ".catch(function(){window.__feedsaver={status:0};});return 1;})()";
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

    /** GraphQL은 JSON 객체를 여러 줄에 걸쳐 연속으로 보내기도 한다. */
    static Parsed parse(String text, String code, boolean reel, boolean observed) {
        if (text.startsWith("for (;;);")) text = text.substring(9);
        JSONTokener tokens = new JSONTokener(text);
        String id = code == null ? null : Shortcode.toMediaId(code).toString();
        try {
            while (tokens.nextClean() != 0) {
                tokens.back();
                Parsed p = find(tokens.nextValue(), code, id, reel, observed, 0);
                if (p != null) return p;
            }
        } catch (JSONException ignored) {
            // 손상된 응답은 다음 경로로 넘긴다.
        }
        return empty();
    }

    private static Parsed find(Object node, String code, String id, boolean reel, boolean observed, int depth) {
        if (depth > 64) return null;
        if (node instanceof JSONObject obj) {
            JSONObject media = obj.optJSONObject("xig_polaris_media");
            if (media != null) {
                JSONObject item = media.optJSONObject("if_not_gated_logged_out");
                if (item == null) return null;
                Parsed found = candidate(item, code, id, reel, observed);
                if (found != null) return found;
            }
            if (reel && (obj.has("video_versions") || obj.has("video_url"))) {
                Parsed found = candidate(obj, code, id, true, true);
                if (found != null) return found;
            }
            // 로그인한 게시물 페이지의 형식 (사진·여러 장). 게시물 코드가 정확히 같을 때만.
            if (!reel && code != null && code.equals(obj.optString("code", "")) && complete(obj)) {
                Parsed found = MediaParser.fromPost(obj);
                if (!found.media().isEmpty()) return found;
            }
            for (java.util.Iterator<String> it = obj.keys(); it.hasNext(); ) {   // keySet()은 안드로이드에 없음
                String key = it.next();
                if ("xig_polaris_media".equals(key)) continue;
                Parsed found = find(obj.opt(key), code, id, reel, observed, depth + 1);
                if (found != null) return found;
            }
        } else if (node instanceof JSONArray arr) {
            for (int i = 0; i < arr.length(); i++) {
                Parsed found = find(arr.opt(i), code, id, reel, observed, depth + 1);
                if (found != null) return found;
            }
        }
        return null;
    }

    /** 영상·여러 장 게시물인데 표지만 들어 있는 요약 정보는 쓰지 않는다. */
    private static boolean complete(JSONObject item) {
        int type = item.optInt("media_type", 0);
        JSONArray list = type == 2 ? item.optJSONArray("video_versions")
                : type == 8 ? item.optJSONArray("carousel_media") : null;
        return type == 1 || (list != null && list.length() > 0);
    }

    /** 추천 목록도 같은 응답에 들어온다. 관찰한 응답은 식별자가 맞을 때만 채택한다. */
    private static Parsed candidate(JSONObject item, String code, String id, boolean reel, boolean observed) {
        if (code != null) {
            String name = item.optString("code", item.optString("shortcode", ""));
            String pk = item.optString("pk", item.optString("id", ""));
            if (!name.isEmpty()) {
                if (!code.equals(name)) return null;
            } else if (pk.isEmpty()) {
                if (observed) return null;
            } else if (!pk.equals(id) && !pk.startsWith(id + "_")) {
                return null;
            }
        }
        if (reel) {
            JSONArray carousel = item.optJSONArray("carousel_media");
            if (carousel != null && carousel.length() > 0) return null;
            // 이 응답 안에서만 쓰는 객체. 잘못된 후보를 제외한 다음 기존 화질 선택을 쓴다.
            JSONArray versions = item.optJSONArray("video_versions");
            if (versions != null) {
                for (int i = versions.length() - 1; i >= 0; i--) {
                    JSONObject v = versions.optJSONObject(i);
                    if (v == null || !BrowserProbe.safeVideo(v.optString("url", ""))) versions.remove(i);
                }
            }
        }
        if (!reel && MediaParser.coverOnly(item)) return null;
        Parsed p = MediaParser.fromPost(item);
        if (reel && !usable(p, true)) {
            String url = item.optString("video_url", "");
            if (!BrowserProbe.safeVideo(url)) return null;
            p = new Parsed(Collections.singletonList(new Media(Kind.VIDEO, url)), p.caption(), p.user());
        }
        if (!usable(p, reel)) return null;
        return p;
    }

    private static Parsed empty() {
        return new Parsed(Collections.emptyList(), "", null);
    }

    private static String enc(String s) {
        try {
            return URLEncoder.encode(s, "UTF-8");  // Charset 오버로드는 Android 13부터
        } catch (UnsupportedEncodingException impossible) {
            throw new AssertionError(impossible);
        }
    }
}
