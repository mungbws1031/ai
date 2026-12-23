package app.feedsaver.core;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import org.json.JSONTokener;

/**
 * 인스타 API 응답(JSON)과 스레드 게시물 페이지(HTML)에서 사진·영상 원본 주소를 찾는다.
 * 둘 다 같은 구조(image_versions2 / video_versions / carousel_media)를 쓴다.
 */
public final class MediaParser {
    private static final Pattern JSON_SCRIPT =
            Pattern.compile("<script[^>]*type=\"application/json\"[^>]*>(.*?)</script>", Pattern.DOTALL);
    private static final Pattern META =
            Pattern.compile("<meta[^>]+property=\"og:(image|video|description)\"[^>]+content=\"([^\"]*)\"");

    private static final Pattern EMBED_IMG =
            Pattern.compile("<img[^>]*class=\"EmbeddedMediaImage\"[^>]*>");
    private static final Pattern SRC = Pattern.compile("\\ssrc=\"([^\"]+)\"");

    private MediaParser() {}

    /** 로그인 없이 읽을 수 있는 공개 게시물 "퍼가기" 페이지 주소. */
    public static String instagramEmbedUrl(String code) {
        return "https://www.instagram.com/p/" + code + "/embed/captioned/";
    }

    /**
     * 퍼가기 페이지 HTML. 페이지 안 데이터(shortcode_media)가 있으면 원본 주소를,
     * 없으면 화면에 보이는 대표 사진(EmbeddedMediaImage)만 꺼낸다.
     */
    public static Parsed fromInstagramEmbed(String html) {
        JSONObject media = embedData(html);
        if (media != null) {
            Parsed p = fromShortcodeMedia(media);
            if (!p.media().isEmpty()) return p;
        }
        Matcher m = EMBED_IMG.matcher(html);
        if (m.find()) {
            Matcher src = SRC.matcher(m.group());
            if (src.find()) return new Parsed(List.of(new Media(Kind.IMAGE, unescape(src.group(1)))), "", null);
        }
        return new Parsed(List.of(), "", null);
    }

    /**
     * www.instagram.com/api/v1/media/{id}/info/ 응답.
     * 로그인이 풀렸으면 JSON 대신 로그인 화면(HTML)이 200으로 온다. 이때는 빈 결과로 돌려줘 다음 방법으로 넘어간다.
     */
    public static Parsed fromInstagramApi(String json) {
        JSONObject item = null;
        try {
            if (json.startsWith("for (;;);")) json = json.substring(9);
            JSONArray items = new JSONObject(json).optJSONArray("items");
            item = items == null ? null : items.optJSONObject(0);
        } catch (JSONException ignored) {
            // 아래에서 빈 결과
        }
        return item == null ? new Parsed(List.of(), "", null) : fromPost(item);
    }

    /** threads.com/@user/post/{code} 페이지 HTML. */
    public static Parsed fromThreadsHtml(String html, String code) {
        JSONObject textOnly = null;
        Matcher m = JSON_SCRIPT.matcher(html);
        while (m.find()) {
            Object data;
            try {
                data = new JSONObject(m.group(1));
            } catch (JSONException e) {
                continue;
            }
            List<JSONObject> found = new ArrayList<>();
            walk(data, code, found);
            for (JSONObject post : found) {
                Parsed p = fromPost(post);
                if (!p.media().isEmpty()) return p;
                if (textOnly == null) textOnly = post;
            }
        }
        if (textOnly != null) return fromPost(textOnly);

        Map<String, String> meta = new HashMap<>();
        Matcher mm = META.matcher(html);
        while (mm.find()) meta.putIfAbsent(mm.group(1), unescape(mm.group(2)));
        String desc = meta.getOrDefault("description", "");
        if (meta.containsKey("video")) return new Parsed(List.of(new Media(Kind.VIDEO, meta.get("video"))), desc, null);
        if (meta.containsKey("image")) return new Parsed(List.of(new Media(Kind.IMAGE, meta.get("image"))), desc, null);
        return new Parsed(List.of(), "", null);
    }

    // ---------- 내부 ----------

    private static JSONObject embedData(String html) {
        int at = html.indexOf("\"contextJSON\":");
        if (at >= 0) {
            try {
                Object str = new JSONTokener(html.substring(at + 14)).nextValue();
                if (str instanceof String text) {
                    JSONObject found = findKey(new JSONObject(text), "shortcode_media");
                    if (found != null) return found;
                }
            } catch (JSONException ignored) {
                // 아래 방식으로 계속
            }
        }
        at = html.indexOf("\"shortcode_media\":{");
        if (at >= 0) {
            try {
                Object obj = new JSONTokener(html.substring(at + 18)).nextValue();
                if (obj instanceof JSONObject o) return o;
            } catch (JSONException ignored) {
                // 없음
            }
        }
        return null;
    }

    private static JSONObject findKey(Object node, String key) {
        if (node instanceof JSONObject obj) {
            JSONObject direct = obj.optJSONObject(key);
            if (direct != null) return direct;
            for (java.util.Iterator<String> it = obj.keys(); it.hasNext(); ) {
                JSONObject found = findKey(obj.opt(it.next()), key);
                if (found != null) return found;
            }
        } else if (node instanceof JSONArray arr) {
            for (int i = 0; i < arr.length(); i++) {
                JSONObject found = findKey(arr.opt(i), key);
                if (found != null) return found;
            }
        }
        return null;
    }

    /** 예전 웹 형식(display_url / video_url / edge_sidecar_to_children). */
    private static Parsed fromShortcodeMedia(JSONObject sm) {
        List<Media> media = new ArrayList<>();
        JSONObject sidecar = sm.optJSONObject("edge_sidecar_to_children");
        JSONArray edges = sidecar == null ? null : sidecar.optJSONArray("edges");
        if (edges != null && edges.length() > 0) {
            for (int i = 0; i < edges.length(); i++) {
                JSONObject e = edges.optJSONObject(i);
                Media item = nodeMedia(e == null ? null : e.optJSONObject("node"));
                if (item != null) media.add(item);
            }
        } else {
            Media item = nodeMedia(sm);
            if (item != null) media.add(item);
        }
        String caption = "";
        JSONObject cap = sm.optJSONObject("edge_media_to_caption");
        JSONArray capEdges = cap == null ? null : cap.optJSONArray("edges");
        if (capEdges != null && capEdges.length() > 0) {
            JSONObject node = capEdges.optJSONObject(0).optJSONObject("node");
            if (node != null) caption = node.optString("text", "");
        }
        JSONObject owner = sm.optJSONObject("owner");
        String user = owner == null ? null : owner.optString("username", null);
        return new Parsed(media, caption, user);
    }

    private static Media nodeMedia(JSONObject node) {
        if (node == null) return null;
        String video = node.optString("video_url", "");
        if (node.optBoolean("is_video", false) && !video.isEmpty()) return new Media(Kind.VIDEO, video);
        String image = node.optString("display_url", "");
        return image.isEmpty() ? null : new Media(Kind.IMAGE, image);
    }

    private static void walk(Object node, String code, List<JSONObject> out) {
        if (node instanceof JSONObject obj) {
            if (code.equals(obj.optString("code", null))) out.add(obj);
            for (java.util.Iterator<String> it = obj.keys(); it.hasNext(); ) {   // keySet()은 안드로이드에 없음
                walk(obj.opt(it.next()), code, out);
            }
        } else if (node instanceof JSONArray arr) {
            for (int i = 0; i < arr.length(); i++) walk(arr.opt(i), code, out);
        }
    }

    static Parsed fromPost(JSONObject post) {
        List<Media> media = new ArrayList<>();
        JSONArray carousel = post.optJSONArray("carousel_media");
        if (carousel != null && carousel.length() > 0) {
            for (int i = 0; i < carousel.length(); i++) {
                Media item = itemMedia(carousel.optJSONObject(i));
                if (item != null) media.add(item);
            }
        } else {
            Media item = itemMedia(post);
            if (item != null) media.add(item);
        }
        String caption = "";
        JSONObject cap = post.optJSONObject("caption");
        if (cap != null) caption = cap.optString("text", "");
        String user = null;
        JSONObject u = post.optJSONObject("user");
        if (u != null) user = u.optString("username", null);
        return new Parsed(media, caption, user);
    }

    private static Media itemMedia(JSONObject item) {
        if (item == null) return null;
        String video = best(item.optJSONArray("video_versions"));
        if (video != null) return new Media(Kind.VIDEO, video);
        JSONObject iv = item.optJSONObject("image_versions2");
        String image = best(iv == null ? null : iv.optJSONArray("candidates"));
        return image != null ? new Media(Kind.IMAGE, image) : null;
    }

    /** 가장 큰(가로×세로) 후보의 주소. */
    private static String best(JSONArray list) {
        if (list == null) return null;
        String bestUrl = null;
        long bestArea = -1;
        for (int i = 0; i < list.length(); i++) {
            JSONObject c = list.optJSONObject(i);
            if (c == null) continue;
            String url = c.optString("url", "");
            if (url.isEmpty()) continue;
            long area = (long) c.optInt("width", 0) * c.optInt("height", 0);
            if (area > bestArea) {
                bestArea = area;
                bestUrl = url;
            }
        }
        return bestUrl;
    }

    private static String unescape(String s) {
        return s.replace("&amp;", "&").replace("&quot;", "\"").replace("&#39;", "'")
                .replace("&lt;", "<").replace("&gt;", ">");
    }
}
