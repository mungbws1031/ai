package app.feedsaver.core;

import static org.junit.jupiter.api.Assertions.*;

import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.jupiter.api.Test;

class BrowserProbeTest {
    private static final String CODE = "C_7O3t3vR9X";
    private static final String URL = "https://video.xx.fbcdn.net/path/clip.mp4?a=1&sig=a%2Bb";
    private static final String TOKEN = "<script id=\"__eqmc\">{\"l\":\"secret\"}</script>";

    private static JSONObject version(String url, int w) {
        return new JSONObject().put("url", url).put("width", w).put("height", 640);
    }

    private static JSONObject item(String code) {
        return new JSONObject().put("code", code).put("video_versions", new JSONArray()
                .put(version("https://scontent.cdninstagram.com/small.mp4", 320))
                .put(version(URL, 720)));
    }

    private static JSONObject snapshot() {
        return new JSONObject().put("state", "ready");
    }

    private static String network(JSONObject data) {
        return snapshot().put("responses", new JSONArray().put(data.toString())).toString();
    }

    private static String mediaPage(JSONObject item) {
        return "<script data-sjs>" + new JSONObject().put("xig_polaris_media",
                new JSONObject().put("if_not_gated_logged_out", item)) + "</script>";
    }

    @Test void reelIsIdentifiedFromFirstSharedLink() {
        assertTrue(Links.isReel("공유 https://instagram.com/user/reels/ABC/?x=1"));
        assertTrue(Links.isReel("https://www.instagram.com/reel/ABC/"));
        assertFalse(Links.isReel("https://instagram.com/p/ABC/ https://instagram.com/reel/XYZ/"));
        assertFalse(Links.isReel("https://www.instagram.com/reel/p/ABC/"));
    }

    @Test void coverImageIsNotASavedReel() {
        Parsed cover = new Parsed(List.of(new Media(Kind.IMAGE, "https://cdn/thumb.jpg")), "", null);
        assertFalse(Polaris.usable(cover, true));
        assertTrue(Polaris.usable(cover, false));
    }

    @Test void tokenAndThenContentCanArriveLate() {
        BrowserProbe probe = new BrowserProbe(CODE, true);
        assertNull(probe.read(snapshot().toString()));
        assertNull(probe.takeToken());
        assertNull(probe.read(snapshot().put("html", TOKEN).toString()));
        assertEquals("secret", probe.takeToken());
        assertNull(probe.read(snapshot().put("html", TOKEN).toString()));
        assertNull(probe.takeToken());
        Parsed p = probe.read(snapshot().put("html", mediaPage(item(CODE))).toString());
        assertEquals(List.of(new Media(Kind.VIDEO, URL)), p.media());
    }

    @Test void onlyRequestedMediaFromNestedNetworkResponse() {
        BrowserProbe probe = new BrowserProbe(CODE, true);
        assertNull(probe.read(network(item("OTHER"))));
        JSONObject data = new JSONObject().put("data", new JSONArray()
                .put(item("OTHER")).put(item(CODE)));
        assertEquals(List.of(new Media(Kind.VIDEO, URL)), probe.read(network(data)).media());
    }

    @Test void matchByMediaIdOrShortcodeAndIgnoreConflictingCode() {
        BrowserProbe probe = new BrowserProbe(CODE, true);
        JSONObject node = new JSONObject().put("pk", "3457422540412886871_42").put("video_url", URL);
        assertNull(probe.read(network(node.put("code", "OTHER"))));
        node.remove("code");
        assertEquals(URL, probe.read(network(node)).media().get(0).url());
        node.remove("pk");
        assertNull(probe.read(network(node)));
        assertEquals(URL, probe.read(network(node.put("shortcode", CODE))).media().get(0).url());
    }

    @Test void rejectUntrustedAndPartialVideoUrls() {
        for (String bad : List.of("blob:https://www.instagram.com/x", "https://cdninstagram.com.evil.org/x.mp4",
                "https://user@cdninstagram.com/v.mp4", "http://video.fbcdn.net/v.mp4",
                URL + "&bytestart=123&byteend=345", "https://video.fbcdn.net/x.m4s")) {
            BrowserProbe probe = new BrowserProbe(CODE, true);
            assertNull(probe.read(network(new JSONObject().put("code", CODE).put("video_url", bad))));
        }
    }

    @Test void explicitGatingDoesNotExposeNestedVideos() {
        BrowserProbe probe = new BrowserProbe(CODE, true);
        JSONObject gated = new JSONObject().put("xig_polaris_media", new JSONObject()
                .put("if_not_gated_logged_out", JSONObject.NULL).put("suggested", item(CODE)));
        assertNull(probe.read(network(gated)));
    }

    @Test void skipPartialCandidateBeforeRankingResolutions() {
        JSONObject node = item(CODE);
        node.getJSONArray("video_versions").put(version(URL + "&bytestart=10", 1920));
        assertEquals(URL, new BrowserProbe(CODE, true).read(network(node)).media().get(0).url());
    }

    @Test void browserCannotReturnMultipleFilesFromAReelResponse() {
        JSONObject node = item(CODE).put("carousel_media", new JSONArray()
                .put(item("OTHER")).put(item("ALSO_OTHER")));
        assertNull(new BrowserProbe(CODE, true).read(network(node)));
    }

    @Test void emptyCarouselListDoesNotHideASingleVideo() {
        JSONObject node = item(CODE).put("carousel_media", new JSONArray());
        assertEquals(URL, new BrowserProbe(CODE, true).read(network(node)).media().get(0).url());
    }

    @Test void waitForDelayedDataButNeverExtendTheOverallLimit() {
        BrowserProbe probe = new BrowserProbe(CODE, true);
        assertEquals(35_000L, probe.deadline(0));
        probe.read(snapshot().toString());
        assertEquals(12_000L, probe.deadline(2_000));
        assertEquals(12_000L, probe.deadline(3_000));
        probe.read(snapshot().put("html", TOKEN).toString());
        probe.takeToken();
        assertEquals(25_000L, probe.deadline(5_000));
        probe.read(snapshot().put("query", new JSONObject().put("status", 403)).toString());
        assertEquals(10_000L, probe.deadline(6_000));
        assertEquals(10_000L, probe.deadline(9_000));
        BrowserProbe slow = new BrowserProbe(CODE, true);
        slow.read(snapshot().put("html", TOKEN).toString());
        slow.takeToken();
        assertEquals(35_000L, slow.deadline(31_000));
    }

    @Test void stopOnLoginAndChallenge() {
        for (String state : List.of("login", "challenge")) {
            BrowserProbe probe = new BrowserProbe(CODE, true);
            assertNull(probe.read(snapshot().put("state", state).toString()));
            assertTrue(probe.stopped());
        }
    }

    @Test void noSensitiveResponseContentsInDiagnostics() {
        assertEquals("401 로그인요구", BrowserProbe.explain(401, "sessionid=secret"));
        assertEquals("200 공개데이터없음", BrowserProbe.explain(200, "{\"if_not_gated_logged_out\": null}"));
        assertEquals("200 HTML응답", BrowserProbe.explain(200, "<html>secret</html>"));
        assertEquals("403 접근거부", BrowserProbe.explain(403, URL));
    }

    @Test void badGraphqlDoesNotPreventLaterNetworkSuccessOrLeakDetails() {
        BrowserProbe probe = new BrowserProbe(CODE, true);
        assertNull(probe.read(snapshot().put("query", new JSONObject().put("status", 429)
                .put("body", "secret " + URL)).toString()));
        assertTrue(probe.diagnostic().contains("429"));
        assertFalse(probe.diagnostic().contains("secret"));
        assertFalse(probe.diagnostic().contains(URL));
        assertEquals(URL, probe.read(network(item(CODE))).media().get(0).url());
    }

    @Test void graphAndHtmlIgnoreOtherPostsEvenInTheSameResponse() {
        assertTrue(Polaris.fromPostPage(mediaPage(item("OTHER")), CODE, true).media().isEmpty());
        assertEquals(URL, Polaris.fromPostPage(mediaPage(item("OTHER")) + mediaPage(item(CODE)),
                CODE, true).media().get(0).url());
        JSONObject media = new JSONObject().put("if_not_gated_logged_out", item("OTHER"));
        String json = new JSONObject().put("data", new JSONObject().put("xig_polaris_media", media)).toString();
        assertTrue(Polaris.fromGraphql(json, CODE, true).media().isEmpty());
    }

    @Test void noTokenAndPendingQueryAreDistinguishable() {
        BrowserProbe probe = new BrowserProbe(CODE, true);
        probe.read(snapshot().toString());
        assertTrue(probe.diagnostic().contains("토큰없음"));
        probe.read(snapshot().put("html", TOKEN).toString());
        probe.takeToken();
        assertTrue(probe.diagnostic().contains("응답대기"));
        probe.read(snapshot().put("query", new JSONObject().put("status", 200)
                .put("body", "{\"errors\":[{\"message\":\"private\"}]}")).toString());
        assertTrue(probe.diagnostic().contains("오류"));
        assertFalse(probe.diagnostic().contains("private"));
    }
}
