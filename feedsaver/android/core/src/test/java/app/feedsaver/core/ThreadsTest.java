package app.feedsaver.core;

import static org.junit.jupiter.api.Assertions.*;

import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.jupiter.api.Test;

/** 스레드: 링크 모양, 게시물 페이지, 조회 응답. 페이지 모양은 공개된 다운로더들의 2026년 기록을 따랐다. */
class ThreadsTest {
    private static final String URL = "https://www.threads.com/@me/post/ABC";
    private static final Media PHOTO = new Media(Kind.IMAGE, "https://cdn/big.jpg");
    private static final Media VIDEO = new Media(Kind.VIDEO, "https://cdn/v.mp4");

    private static JSONObject post(String code) {
        return new JSONObject().put("code", code).put("user", new JSONObject().put("username", "me"));
    }

    private static JSONObject photo(JSONObject o) {
        return o.put("media_type", 1).put("image_versions2", new JSONObject().put("candidates", new JSONArray()
                .put(new JSONObject().put("url", "https://cdn/small.jpg").put("width", 10).put("height", 10))
                .put(new JSONObject().put("url", "https://cdn/big.jpg").put("width", 99).put("height", 99))));
    }

    private static JSONObject video(JSONObject o) {
        return photo(o).put("media_type", 2).put("video_versions", new JSONArray()
                .put(new JSONObject().put("type", 101).put("url", "https://cdn/v.mp4")));
    }

    private static JSONObject text(JSONObject info) {
        return post("ABC").put("media_type", 19).put("image_versions2", new JSONObject().put("candidates", new JSONArray()))
                .put("text_post_app_info", info);
    }

    private static String page(JSONObject... posts) {
        StringBuilder b = new StringBuilder("<html>");
        for (JSONObject p : posts) {
            b.append("<script type=\"application/json\" data-content-len=\"9\" data-sjs>")
                    .append(new JSONObject().put("data", new JSONObject().put("media", p))).append("</script>");
        }
        return b.append("</html>").toString();
    }

    private static List<Media> media(JSONObject... posts) {
        return Threads.read(page(posts), URL, "ABC").parsed().media();
    }

    // ---------- 링크 ----------

    @Test void shortAndHandlelessLinks() {
        assertEquals(new Post(Platform.THREADS, "_", "DaGc-8_W"), Links.parse("https://www.threads.com/t/DaGc-8_W?xmt=1"));
        assertEquals(new Post(Platform.THREADS, "me", "ABC"), Links.parse("https://threads.net/me/post/ABC/media"));
        assertEquals("https://www.threads.com/t/ABC", Links.extract("봐 https://www.threads.com/t/ABC?xmt=1"));
    }

    @Test void shareLinkFromThreadsApp() {
        String shared = "이거 https://www.threads.com/share/_srJIVx6G/?xmt=1";
        assertNull(Links.parse(shared));
        assertEquals("https://www.threads.com/share/_srJIVx6G", Links.shareUrl(shared));
        assertEquals("https://www.threads.com/share/_srJIVx6G", Links.shareUrl("https://threads.net/share/_srJIVx6G"));
    }

    @Test void postFromShareRedirect() {
        assertEquals("https://www.threads.com/@me/post/ABC", Links.threadsPost("https://www.threads.com/@me/post/ABC?xmt=1", ""));
        assertNull(Links.threadsPost("https://www.threads.com/?error=invalid_post", ""));
        assertNull(Links.threadsPost(null, null));
    }

    @Test void postFromSharePageAddressButNotFromOtherPosts() {
        String other = "<script>{\"u\":\"https://www.threads.com/@x/post/OTHER\"}</script>";
        String html = other + "<meta property=\"og:url\" content=\"https://www.threads.com/&#064;me/post/ABC\" />";
        assertEquals("https://www.threads.com/@me/post/ABC", Links.threadsPost("https://www.threads.com/share/x", html));
        assertEquals("https://www.threads.com/@me/post/ABC", Links.threadsPost("https://www.threads.com/share/x",
                "<link rel=\"canonical\" href=\"https://www.threads.com/@me/post/ABC\" />"));
        assertNull(Links.threadsPost("https://www.threads.com/share/x", other));
    }

    // ---------- 페이지 ----------

    @Test void ownMedia() {
        assertEquals(List.of(PHOTO), media(photo(post("ABC"))));
        assertEquals(List.of(VIDEO), media(video(post("ABC"))));
        JSONArray items = new JSONArray().put(photo(new JSONObject())).put(video(new JSONObject()));
        assertEquals(List.of(PHOTO, VIDEO), media(photo(post("ABC")).put("media_type", 8).put("carousel_media", items)));
    }

    @Test void otherPostsOnThePageAreNeverSaved() {
        Threads.Page p = Threads.read(page(video(post("OTHER"))), URL, "ABC");
        assertTrue(p.parsed().media().isEmpty());
        assertEquals("게시물데이터없음", p.why());
    }

    @Test void summaryCopyDoesNotHideTheFullCarousel() {
        JSONArray items = new JSONArray().put(photo(new JSONObject())).put(video(new JSONObject()));
        JSONObject full = photo(post("ABC")).put("media_type", 8).put("carousel_media", items);
        assertEquals(2, media(photo(post("ABC")).put("media_type", 8), full).size());
        // 표지만 있으면 성공으로 치지 않는다
        assertTrue(media(photo(post("ABC")).put("media_type", 8)).isEmpty());
        assertTrue(media(photo(post("ABC")).put("media_type", 2)).isEmpty());
    }

    @Test void attachedReelRepostAndQuote() {
        assertEquals(List.of(VIDEO), media(text(new JSONObject().put("linked_inline_media", video(post("REEL"))))));
        for (String key : List.of("quoted_post", "reposted_post", "quoted_attachment_post")) {
            JSONObject share = new JSONObject().put(key, photo(post("Q")));
            assertEquals(List.of(PHOTO), media(text(new JSONObject().put("share_info", share))), key);
        }
    }

    @Test void ownMediaWinsOverQuoted() {
        JSONObject share = new JSONObject().put("quoted_post", video(post("Q")));
        JSONObject own = photo(post("ABC")).put("text_post_app_info", new JSONObject().put("share_info", share));
        assertEquals(List.of(PHOTO), media(own));
    }

    @Test void explainsWhyNothingWasFound() {
        String shell = "<html><meta property=\"og:image\" content=\"https://cdn/profile.jpg\"></html>";
        assertEquals("게시물데이터없음", Threads.read(shell, URL, "ABC").why());
        assertTrue(Threads.read(shell, URL, "ABC").parsed().media().isEmpty(), "프로필 사진을 게시물로 저장하면 안 된다");
        assertEquals("로그인요구", Threads.read(shell, "https://www.threads.com/login?next=x", "ABC").why());
        assertEquals("로그인요구", Threads.read("..BarcelonaLoginRoute..", URL, "ABC").why());
        assertEquals("없는게시물", Threads.read(shell, "https://www.threads.com/?error=invalid_post", "ABC").why());
        assertEquals("빈화면", Threads.read("Barcelona404ErrorRoot.react", URL, "ABC").why());
        assertEquals("미디어없음", Threads.read(page(text(new JSONObject())), URL, "ABC").why());
        assertNull(Threads.read(page(photo(post("ABC"))), URL, "ABC").why());
    }

    private static String route(String root, String kind, String pk) {
        JSONObject view = new JSONObject().put(kind, new JSONObject().put("__dr", root))
                .put("props", new JSONObject().put("mediaPk", pk));
        return "<script type=\"application/json\" data-sjs>" + new JSONObject().put("initialRouteInfo",
                new JSONObject().put("route", new JSONObject().put("rootView", view))) + "</script>";
    }

    @Test void restrictedOnlyWhenThatScreenIsShownForThisPost() {
        String id = Shortcode.toMediaId("ABC").toString();
        assertEquals("공개제한", Threads.read(route("BarcelonaGeoBlockedErrorRoot.react", "resource", id), URL, "ABC").why());
        assertEquals("공개제한", Threads.read(route("BarcelonaGeoBlockedErrorRoot.entrypoint", "entryPoint", id), URL, "ABC").why());
        assertEquals("공개제한(다른글)", Threads.read(route("BarcelonaGeoBlockedErrorRoot.react", "resource", "9"), URL, "ABC").why());
        // 쓰이지 않는 부품 목록에 이름만 있는 경우
        assertEquals("게시물데이터없음", Threads.read("[\"BarcelonaGeoBlockedErrorRoot.react\"]"
                + route("BarcelonaPermalink.react", "resource", id), URL, "ABC").why());
    }

    @Test void brokenScriptDoesNotStopTheSearch() {
        String html = "<script type=\"application/json\">{ABC</script>" + page(photo(post("ABC")));
        assertEquals(List.of(PHOTO), Threads.read(html, URL, "ABC").parsed().media());
    }

    // ---------- 조회 요청 ----------

    @Test void graphqlReply() {
        JSONObject item = new JSONObject().put("post", photo(post("ABC")));
        String json = new JSONObject().put("data", new JSONObject().put("data", new JSONObject().put("edges", new JSONArray()
                .put(new JSONObject().put("node", new JSONObject().put("thread_items", new JSONArray().put(item))))))).toString();
        assertEquals(List.of(PHOTO), Threads.fromGraphql("for (;;);" + json, "ABC").parsed().media());
        assertEquals("조회거절", Threads.fromGraphql("{\"data\":null,\"errors\":[]}", "ABC").why());
        assertEquals("읽을수없는응답", Threads.fromGraphql("<!DOCTYPE html>", "ABC").why());
    }

    @Test void graphqlBodyAsksForThisPost() {
        String body = Threads.graphqlBody("to&ken", "C_7O3t3vR9X");
        assertTrue(body.contains("lsd=to%26ken&"));
        assertTrue(body.contains("%22postID%22%3A%223457422540412886871%22"));
    }

    @Test void desktopUserAgentKeepsChromeVersion() {
        String ua = Threads.desktopUserAgent("Mozilla/5.0 (Linux; Android 17; Pixel; wv) AppleWebKit/537.36 (KHTML, like Gecko) "
                + "Version/4.0 Chrome/145.0.7000.1 Mobile Safari/537.36");
        assertEquals("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) "
                + "Chrome/145.0.0.0 Safari/537.36", ua);
        assertTrue(Threads.desktopUserAgent("이상한 값").contains("Chrome/"));
    }

    @Test void messageMatchesTheCause() {
        assertEquals(Errors.NO_MEDIA, Threads.message(List.of("게시물데이터없음", "미디어없음"), false));
        assertTrue(Threads.message(List.of("로그인요구", "공개제한"), false).contains("로그인"));
        assertTrue(Threads.message(List.of("없는게시물"), false).contains("찾을 수 없"));
        assertTrue(Threads.message(List.of("HTTP 429"), false).contains("너무 많"));
        assertTrue(Threads.message(List.of("게시물데이터없음"), false).contains("스레드"));
    }

    @Test void reportNamesTheRightService() {
        String r = Report.text("0.3.0", "17", false, true, "https://www.threads.com/share/abc?xmt=SECRET", "실패");
        assertTrue(r.contains("스레드 로그인함"));
        assertFalse(r.contains("SECRET"));
        assertTrue(Report.text("0.3.0", "17", false, true, "https://www.instagram.com/p/ABC", "실패").contains("인스타 로그인 안 함"));
    }

    // ---------- 인스타: 표지만 저장하고 성공이라고 하지 않기 ----------

    @Test void instagramCoverOnlyIsNotSuccess() {
        for (int type : new int[] {2, 8}) {
            JSONObject item = photo(post("ABC")).put("media_type", type);
            String json = new JSONObject().put("data", new JSONObject().put("xig_polaris_media",
                    new JSONObject().put("if_not_gated_logged_out", item))).toString();
            assertTrue(Polaris.fromGraphql(json, "ABC", false).media().isEmpty());
        }
        String img = "<img class=\"EmbeddedMediaImage\" src=\"https://cdn/1.jpg\">";
        assertTrue(MediaParser.fromInstagramEmbed("<div data-media-type=\"GraphSidecar\">" + img).media().isEmpty());
        assertTrue(MediaParser.fromInstagramEmbed("<div data-media-type=\"GraphVideo\">" + img).media().isEmpty());
        assertEquals(1, MediaParser.fromInstagramEmbed("<div data-media-type=\"GraphImage\">" + img).media().size());
    }

    @Test
    void 로그인했는데도_제한되면_로그인하라고_되풀이하지_않는다() {
        for (String why : List.of("공개제한", "로그인요구")) {
            String m = Threads.message(List.of(why), true);
            assertNotEquals(Errors.THREADS_LOGIN, m);
            assertTrue(m.contains("로그인한 상태"), m);
            assertEquals(Errors.THREADS_LOGIN, Threads.message(List.of(why), false));
        }
    }

    @Test
    void 로그인한_페이지에_글이_안_실렸을_때만_PC_화면으로_다시_연다() {
        assertTrue(Threads.retryAsDesktop("게시물데이터없음"));
        assertTrue(Threads.retryAsDesktop("빈화면"));
        for (String why : List.of("공개제한", "로그인요구", "없는게시물", "미디어없음", "HTTP 429")) {
            assertFalse(Threads.retryAsDesktop(why), why);
        }
    }
}
