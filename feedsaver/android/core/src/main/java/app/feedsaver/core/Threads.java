package app.feedsaver.core;

import java.io.UnsupportedEncodingException;
import java.net.URLEncoder;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * 스레드 게시물 페이지와 조회 응답에서 사진·영상을 찾는다.
 * 같은 페이지에 추천 글·답글도 들어 있어, 게시물 코드가 정확히 같은 것만 쓴다.
 * 못 찾으면 이유를 함께 돌려준다 (실패 화면도 HTTP 200으로 온다).
 */
public final class Threads {
    /** why 는 사진·영상을 찾았을 때만 null. */
    public record Page(Parsed parsed, String why) {}

    public static final String APP_ID = "238260118697367";
    public static final String FRIENDLY_NAME = "BarcelonaPostPageContentQuery";
    private static final String DOC_ID = "25460088156920903";

    private static final String NO_DATA = "게시물데이터없음";
    public static final String NO_MEDIA = "미디어없음";
    private static final String EMPTY = "빈화면";
    private static final String LOGIN = "로그인요구";
    private static final String GONE = "없는게시물";
    private static final String RESTRICTED = "공개제한";

    private static final Pattern JSON_SCRIPT =
            Pattern.compile("<script[^>]*type=\"application/json\"[^>]*>(.*?)</script>", Pattern.DOTALL);
    private static final Pattern CHROME = Pattern.compile("Chrome/(\\d+)");

    private Threads() {}

    /** url 은 자동 이동이 끝난 뒤의 주소. */
    public static Page read(String html, String url, String code) {
        List<JSONObject> posts = new ArrayList<>();
        Matcher m = JSON_SCRIPT.matcher(html);
        while (m.find()) {
            String text = m.group(1);
            if (!text.contains(code)) continue;
            try {
                collect(new JSONObject(text), code, posts);
            } catch (JSONException ignored) {
                // 깨진 조각은 건너뛰고 다음 조각에서 찾는다.
            }
        }
        if (!posts.isEmpty()) return best(posts);
        if (url.contains("error=invalid_post")) return fail(GONE);
        if (url.contains("threads.com/login") || html.contains("BarcelonaLoginRoute")) return fail(LOGIN);
        String restricted = restricted(html, code);
        if (restricted != null) return fail(restricted);
        if (html.contains("Barcelona404ErrorRoot") && !html.contains("initialRouteInfo")) return fail(EMPTY);
        return fail(NO_DATA);
    }

    /** POST /api/graphql 응답. */
    public static Page fromGraphql(String json, String code) {
        if (json.startsWith("for (;;);")) json = json.substring(9);
        List<JSONObject> posts = new ArrayList<>();
        boolean refused;
        try {
            JSONObject reply = new JSONObject(json);
            refused = reply.isNull("data");
            collect(reply, code, posts);
        } catch (JSONException e) {
            return fail("읽을수없는응답");
        }
        return posts.isEmpty() ? fail(refused ? "조회거절" : NO_DATA) : best(posts);
    }

    public static String graphqlBody(String lsd, String code) {
        String variables = new JSONObject().put("postID", Shortcode.toMediaId(code).toString()).toString();
        return "av=0&__user=0&__a=1&__req=1&dpr=1&lsd=" + enc(lsd)
                + "&fb_api_caller_class=RelayModern&fb_api_req_friendly_name=" + FRIENDLY_NAME
                + "&variables=" + enc(variables) + "&server_timestamps=true&doc_id=" + DOC_ID;
    }

    /** 스레드는 앱 안 브라우저 정보로 요청하면 빈 화면을 줄 수 있어, 같은 버전의 PC 크롬으로 요청한다. */
    public static String desktopUserAgent(String webView) {
        Matcher m = CHROME.matcher(webView);
        return "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/"
                + (m.find() ? m.group(1) : "139") + ".0.0.0 Safari/537.36";
    }

    /** 로그인한 페이지는 왔는데 글이 안 실렸다면 PC 화면으로 한 번 더 열어 볼 만하다. 이유가 분명하면 되풀이하지 않는다. */
    public static boolean retryAsDesktop(String why) {
        return why.equals(NO_DATA) || why.equals(EMPTY);
    }

    /** 각 단계가 실패한 이유들 → 안내문. 확실한 이유부터 고른다. */
    public static String message(List<String> whys, boolean loggedIn) {
        if (whys.contains(NO_MEDIA)) return Errors.NO_MEDIA;
        if (whys.contains(GONE)) return Errors.forHttp(404);
        if (whys.contains(LOGIN) || whys.contains(RESTRICTED)) {
            return loggedIn ? Errors.THREADS_STILL_HIDDEN : Errors.THREADS_LOGIN;
        }
        if (whys.contains("HTTP 429")) return Errors.forHttp(429);
        return Errors.THREADS_FAILED;
    }

    // ---------- 내부 ----------

    private static Page fail(String why) {
        return new Page(new Parsed(List.of(), "", null), why);
    }

    /** 화면에 실제로 띄운 것이 "일부 사용자는 볼 수 없는 콘텐츠" 안내인지. 이름만 들어 있는 페이지는 아니다. */
    private static String restricted(String html, String code) {
        Matcher m = JSON_SCRIPT.matcher(html);
        while (m.find()) {
            String text = m.group(1);
            if (!text.contains("BarcelonaGeoBlockedErrorRoot") || !text.contains("initialRouteInfo")) continue;
            try {
                JSONObject view = shownView(new JSONObject(text));
                if (view == null) continue;
                JSONObject props = view.optJSONObject("props");
                String pk = props == null ? "" : props.optString("mediaPk", "");
                return pk.isEmpty() || pk.equals(Shortcode.toMediaId(code).toString()) ? RESTRICTED : RESTRICTED + "(다른글)";
            } catch (JSONException ignored) {
                // 다음 조각에서 찾는다.
            }
        }
        return null;
    }

    private static JSONObject shownView(Object node) {
        if (node instanceof JSONObject obj) {
            JSONObject info = obj.optJSONObject("initialRouteInfo");
            JSONObject route = info == null ? null : info.optJSONObject("route");
            JSONObject view = route == null ? null : route.optJSONObject("rootView");
            if (view != null) {
                for (String key : new String[] {"resource", "entryPoint"}) {
                    JSONObject part = view.optJSONObject(key);
                    if (part != null && part.optString("__dr", "").startsWith("BarcelonaGeoBlockedErrorRoot.")) return view;
                }
            }
            for (Iterator<String> it = obj.keys(); it.hasNext(); ) {
                JSONObject found = shownView(obj.opt(it.next()));
                if (found != null) return found;
            }
        } else if (node instanceof JSONArray arr) {
            for (int i = 0; i < arr.length(); i++) {
                JSONObject found = shownView(arr.opt(i));
                if (found != null) return found;
            }
        }
        return null;
    }

    private static void collect(Object node, String code, List<JSONObject> out) {
        if (node instanceof JSONObject obj) {
            if (code.equals(obj.optString("code", ""))) out.add(obj);
            for (Iterator<String> it = obj.keys(); it.hasNext(); ) collect(obj.opt(it.next()), code, out);
        } else if (node instanceof JSONArray arr) {
            for (int i = 0; i < arr.length(); i++) collect(arr.opt(i), code, out);
        }
    }

    /** 자기 사진·영상 → 인용·리포스트한 글 → 글에 붙은 인스타 릴스 순서. */
    private static Page best(List<JSONObject> posts) {
        for (JSONObject post : posts) {
            Page p = own(post);
            if (p != null) return p;
        }
        for (JSONObject post : posts) {
            JSONObject info = post.optJSONObject("text_post_app_info");
            if (info == null) continue;
            JSONObject share = info.optJSONObject("share_info");
            if (share != null) {
                for (String key : new String[] {"quoted_post", "reposted_post", "quoted_attachment_post"}) {
                    Page p = own(share.optJSONObject(key));
                    if (p != null) return p;
                }
            }
            Page p = own(info.optJSONObject("linked_inline_media"));
            if (p != null) return p;
        }
        Parsed text = MediaParser.fromPost(posts.get(0));
        return new Page(new Parsed(List.of(), text.caption(), text.user()), NO_MEDIA);
    }

    private static Page own(JSONObject post) {
        if (post == null || MediaParser.coverOnly(post)) return null;
        Parsed p = MediaParser.fromPost(post);
        return p.media().isEmpty() ? null : new Page(p, null);
    }

    private static String enc(String s) {
        try {
            return URLEncoder.encode(s, "UTF-8");  // Charset 오버로드는 Android 13부터
        } catch (UnsupportedEncodingException impossible) {
            throw new AssertionError(impossible);
        }
    }
}
