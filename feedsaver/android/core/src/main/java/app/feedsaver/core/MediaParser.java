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

/**
 * 인스타 API 응답(JSON)과 스레드 게시물 페이지(HTML)에서 사진·영상 원본 주소를 찾는다.
 * 둘 다 같은 구조(image_versions2 / video_versions / carousel_media)를 쓴다.
 */
public final class MediaParser {
    private static final Pattern JSON_SCRIPT =
            Pattern.compile("<script[^>]*type=\"application/json\"[^>]*>(.*?)</script>", Pattern.DOTALL);
    private static final Pattern META =
            Pattern.compile("<meta[^>]+property=\"og:(image|video|description)\"[^>]+content=\"([^\"]*)\"");

    private MediaParser() {}

    /** www.instagram.com/api/v1/media/{id}/info/ 응답. */
    public static Parsed fromInstagramApi(String json) {
        JSONArray items = new JSONObject(json).optJSONArray("items");
        if (items == null || items.length() == 0) return new Parsed(List.of(), "", null);
        return fromPost(items.getJSONObject(0));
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

    private static Parsed fromPost(JSONObject post) {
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
