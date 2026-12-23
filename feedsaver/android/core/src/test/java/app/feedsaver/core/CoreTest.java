package app.feedsaver.core;

import static org.junit.jupiter.api.Assertions.*;

import java.math.BigInteger;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.jupiter.api.Test;

class CoreTest {

    // ---------- Links ----------

    @Test void instagramPost() {
        assertEquals(new Post(Platform.INSTAGRAM, "_", "C1a2B3c4D5e"),
                Links.parse("https://www.instagram.com/p/C1a2B3c4D5e/"));
    }

    @Test void instagramReelWithQuery() {
        assertEquals(new Post(Platform.INSTAGRAM, "_", "DAbc_-123"),
                Links.parse("https://www.instagram.com/reel/DAbc_-123/?igsh=MWx0"));
    }

    @Test void instagramWithUsernamePrefix() {
        assertEquals(new Post(Platform.INSTAGRAM, "someone", "XYZ123"),
                Links.parse("https://instagram.com/someone/p/XYZ123/"));
    }

    @Test void threadsNetAndCom() {
        assertEquals(new Post(Platform.THREADS, "some.user", "C9xYz12AbC"),
                Links.parse("https://www.threads.net/@some.user/post/C9xYz12AbC"));
        assertEquals(new Post(Platform.THREADS, "user_1", "DEF456"),
                Links.parse("https://www.threads.com/@user_1/post/DEF456?xmt=abc"));
    }

    @Test void linkInsideSharedText() {
        String text = "이거 봐 https://www.instagram.com/p/ABC123/ 대박";
        assertEquals(new Post(Platform.INSTAGRAM, "_", "ABC123"), Links.parse(text));
        assertEquals("https://www.instagram.com/p/ABC123", Links.extract(text));
    }

    @Test void unsupported() {
        assertNull(Links.parse("https://www.youtube.com/watch?v=abc"));
        assertNull(Links.parse("https://www.instagram.com/someone/"));
        assertNull(Links.parse("그냥 텍스트"));
        assertNull(Links.parse(null));
    }

    @Test void shareLinkIsNotAPostCode() {
        // /share/ 뒤의 글자는 게시물 코드가 아니라 공유용 임시 ID
        assertNull(Links.parse("https://www.instagram.com/share/reel/BAJ9xYzQ1_"));
        assertNull(Links.parse("https://www.instagram.com/share/p/BAJ9xYzQ1_"));
        assertEquals(new Post(Platform.INSTAGRAM, "share.me", "XYZ123"),
                Links.parse("https://www.instagram.com/share.me/p/XYZ123/"));
    }

    @Test void findsShareLinkInText() {
        assertEquals("https://www.instagram.com/share/reel/BAJ9xYzQ1_",
                Links.shareUrl("이거 봐 https://www.instagram.com/share/reel/BAJ9xYzQ1_/?igsh=a 대박"));
        assertEquals("https://www.instagram.com/share/p/BAJ9", Links.shareUrl("http://instagram.com/share/p/BAJ9"));
        assertEquals("https://www.instagram.com/share/BAJ9", Links.shareUrl("https://www.instagram.com/share/BAJ9"));
        assertNull(Links.shareUrl("https://www.instagram.com/reel/DAbc_-123/"));
        assertNull(Links.shareUrl("https://www.instagram.com/share.me/p/XYZ123/"));
        assertNull(Links.shareUrl(null));
    }

    @Test void postLinkFromShareRedirect() {
        assertEquals("https://www.instagram.com/reel/DAbc_-123",
                Links.fromRedirect("https://www.instagram.com/reel/DAbc_-123/?igsh=x"));
        assertEquals("https://www.instagram.com/reel/DAbc_-123", Links.fromRedirect(
                "https://www.instagram.com/accounts/login/?next=https%3A%2F%2Fwww.instagram.com%2Freel%2FDAbc_-123%2F%3Figsh%3Dx"));
        assertEquals("https://www.instagram.com/reel/DAbc_-123", Links.fromRedirect(
                "https://www.instagram.com/accounts/login/?next=%2Freel%2FDAbc_-123%2F&source=x"));
        assertNull(Links.fromRedirect("https://www.instagram.com/share/reel/BAJ9xYzQ1_"));
        assertNull(Links.fromRedirect("https://www.instagram.com/accounts/login/?next=%2Fshare%2Freel%2FBAJ9%2F"));
        assertNull(Links.fromRedirect("https://www.instagram.com/accounts/login/?next=%"));
        assertNull(Links.fromRedirect("https://www.threads.com/@u/post/ABC"));
    }

    // ---------- Shortcode (gallery-dl id_from_shortcode 와 같은 값) ----------

    @Test void shortcodeKnownValues() {
        assertEquals(BigInteger.ZERO, Shortcode.toMediaId("A"));
        assertEquals(BigInteger.valueOf(63), Shortcode.toMediaId("_"));
        assertEquals(new BigInteger("3457422540412886871"), Shortcode.toMediaId("C_7O3t3vR9X"));
    }

    @Test void shortcodeLongPrivateCodeIsTrimmed() {
        String code = "C_7O3t3vR9X" + "x".repeat(28);
        assertEquals(Shortcode.toMediaId("C_7O3t3vR9X"), Shortcode.toMediaId(code));
    }

    // ---------- Cookies ----------

    @Test void cookieValue() {
        String header = "mid=abc; csrftoken=TOKEN123; sessionid=s%3Ax";
        assertEquals("TOKEN123", Cookies.value(header, "csrftoken"));
        assertEquals("s%3Ax", Cookies.value(header, "sessionid"));
        assertNull(Cookies.value(header, "nope"));
        assertNull(Cookies.value(null, "csrftoken"));
    }

    // ---------- MediaParser ----------

    private static JSONObject img(String url, int w, int h) {
        return new JSONObject().put("url", url).put("width", w).put("height", h);
    }

    private static JSONObject cands(JSONObject... c) {
        return new JSONObject().put("candidates", new JSONArray(List.of(c)));
    }

    @Test void instagramApiCarousel() {
        String json = new JSONObject().put("items", new JSONArray().put(new JSONObject()
                .put("code", "CAR1")
                .put("user", new JSONObject().put("username", "someone"))
                .put("caption", new JSONObject().put("text", "캡션"))
                .put("carousel_media", new JSONArray()
                        .put(new JSONObject().put("image_versions2",
                                cands(img("https://cdn/1s.jpg", 320, 320), img("https://cdn/1.jpg", 1440, 1440))))
                        .put(new JSONObject()
                                .put("image_versions2", cands(img("https://cdn/2t.jpg", 100, 100)))
                                .put("video_versions", new JSONArray()
                                        .put(img("https://cdn/2low.mp4", 480, 854))
                                        .put(img("https://cdn/2.mp4", 1080, 1920))))))).toString();
        Parsed p = MediaParser.fromInstagramApi(json);
        assertEquals(List.of(new Media(Kind.IMAGE, "https://cdn/1.jpg"), new Media(Kind.VIDEO, "https://cdn/2.mp4")), p.media());
        assertEquals("캡션", p.caption());
        assertEquals("someone", p.user());
    }

    @Test void instagramApiSinglePhotoNullCaption() {
        String json = new JSONObject().put("items", new JSONArray().put(new JSONObject()
                .put("caption", JSONObject.NULL)
                .put("image_versions2", cands(img("https://cdn/a.jpg", 1080, 1350))))).toString();
        Parsed p = MediaParser.fromInstagramApi(json);
        assertEquals(List.of(new Media(Kind.IMAGE, "https://cdn/a.jpg")), p.media());
        assertEquals("", p.caption());
        assertNull(p.user());
    }

    private static String page(String head, JSONObject... blobs) {
        StringBuilder sb = new StringBuilder("<html><head>").append(head).append("</head><body>");
        for (JSONObject b : blobs) {
            sb.append("<script type=\"application/json\" data-sjs>").append(b).append("</script>");
        }
        return sb.append("</body></html>").toString();
    }

    @Test void threadsFindsMatchingPostOnly() {
        JSONObject other = new JSONObject().put("code", "OTHER")
                .put("image_versions2", cands(img("https://cdn/no.jpg", 9, 9)));
        JSONObject mine = new JSONObject().put("code", "ABC")
                .put("user", new JSONObject().put("username", "u1"))
                .put("caption", new JSONObject().put("text", "오늘"))
                .put("image_versions2", cands(img("https://cdn/s.jpg", 320, 320), img("https://cdn/b.jpg", 1440, 1440)));
        JSONObject wrapped = new JSONObject().put("require",
                new JSONArray().put(new JSONArray().put("x").put(new JSONObject().put("post", mine))));
        Parsed p = MediaParser.fromThreadsHtml(page("", new JSONObject().put("a", other), wrapped), "ABC");
        assertEquals(List.of(new Media(Kind.IMAGE, "https://cdn/b.jpg")), p.media());
        assertEquals("오늘", p.caption());
        assertEquals("u1", p.user());
    }

    @Test void threadsTextOnlyPostHasNoMedia() {
        JSONObject post = new JSONObject().put("code", "T").put("caption", new JSONObject().put("text", "글"));
        Parsed p = MediaParser.fromThreadsHtml(page("", new JSONObject().put("p", post)), "T");
        assertTrue(p.media().isEmpty());
        assertEquals("글", p.caption());
    }

    @Test void threadsOgFallbackAndBrokenJson() {
        String head = "<meta property=\"og:image\" content=\"https://cdn/og.jpg?a=1&amp;b=2\">"
                + "<meta property=\"og:description\" content=\"설명\">";
        String html = "<script type=\"application/json\">{not json</script>" + page(head);
        Parsed p = MediaParser.fromThreadsHtml(html, "ZZZ");
        assertEquals(List.of(new Media(Kind.IMAGE, "https://cdn/og.jpg?a=1&b=2")), p.media());
        assertEquals("설명", p.caption());
    }

    // ---------- Instagram embed (로그인 없이) ----------

    @Test void embedUrlForCode() {
        assertEquals("https://www.instagram.com/p/ABC_-1/embed/captioned/", MediaParser.instagramEmbedUrl("ABC_-1"));
    }

    @Test void embedContextJsonCarousel() {
        JSONObject media = new JSONObject()
                .put("shortcode", "ABC")
                .put("owner", new JSONObject().put("username", "someone"))
                .put("edge_media_to_caption", new JSONObject().put("edges", new JSONArray()
                        .put(new JSONObject().put("node", new JSONObject().put("text", "캡션")))))
                .put("edge_sidecar_to_children", new JSONObject().put("edges", new JSONArray()
                        .put(new JSONObject().put("node", new JSONObject()
                                .put("is_video", false).put("display_url", "https://cdn/1.jpg")))
                        .put(new JSONObject().put("node", new JSONObject()
                                .put("is_video", true).put("display_url", "https://cdn/2.jpg")
                                .put("video_url", "https://cdn/2.mp4")))));
        String context = new JSONObject().put("gql_data", new JSONObject().put("shortcode_media", media)).toString();
        String html = "<script>window.__x({\"contextJSON\":" + JSONObject.quote(context) + "});</script>";
        Parsed p = MediaParser.fromInstagramEmbed(html);
        assertEquals(List.of(new Media(Kind.IMAGE, "https://cdn/1.jpg"), new Media(Kind.VIDEO, "https://cdn/2.mp4")), p.media());
        assertEquals("캡션", p.caption());
        assertEquals("someone", p.user());
    }

    @Test void embedSingleVideoFromContext() {
        JSONObject media = new JSONObject().put("is_video", true)
                .put("display_url", "https://cdn/t.jpg").put("video_url", "https://cdn/v.mp4");
        String context = new JSONObject().put("shortcode_media", media).toString();
        String html = "\"contextJSON\":" + JSONObject.quote(context);
        assertEquals(List.of(new Media(Kind.VIDEO, "https://cdn/v.mp4")), MediaParser.fromInstagramEmbed(html).media());
    }

    @Test void embedImageTagFallback() {
        String html = "<div><img class=\"EmbeddedMediaImage\" alt=\"x\" src=\"https://cdn/e.jpg?a=1&amp;b=2\" srcset=\"y\"></div>"
                + "<span class=\"UsernameText\">someone</span>";
        Parsed p = MediaParser.fromInstagramEmbed(html);
        assertEquals(List.of(new Media(Kind.IMAGE, "https://cdn/e.jpg?a=1&b=2")), p.media());
    }

    @Test void embedWithNothing() {
        assertTrue(MediaParser.fromInstagramEmbed("<html>login</html>").media().isEmpty());
    }

    @Test void loginHintMessage() {
        assertTrue(Errors.PUBLIC_ONLY.contains("로그인"));
    }

    // ---------- Instagram 로그아웃 요청 (yt-dlp 와 같은 방식) ----------

    private static JSONObject reelItem() {
        return new JSONObject()
                .put("code", "REEL1")
                .put("user", new JSONObject().put("username", "reeler"))
                .put("caption", new JSONObject().put("text", "릴스"))
                .put("image_versions2", new JSONObject().put("candidates", new JSONArray()
                        .put(new JSONObject().put("url", "https://cdn/thumb.jpg").put("width", 640).put("height", 1136))))
                .put("video_versions", new JSONArray()
                        .put(new JSONObject().put("url", "https://cdn/small.mp4").put("width", 480).put("height", 852))
                        .put(new JSONObject().put("url", "https://cdn/big.mp4").put("width", 720).put("height", 1280)));
    }

    @Test void lsdTokenFromEqmc() {
        String html = "<script type=\"application/json\" id=\"__eqmc\">{\"u\":\"/x\",\"l\":\"AVq1lsd\"}</script>";
        assertEquals("AVq1lsd", Polaris.lsdToken(html));
    }

    @Test void lsdTokenFromDefine() {
        assertEquals("tok_2", Polaris.lsdToken("...[\"LSD\",[],{\"token\":\"tok_2\"},323]..."));
    }

    @Test void lsdTokenMissing() {
        assertNull(Polaris.lsdToken("<html></html>"));
    }

    @Test void graphqlFormBody() {
        String body = Polaris.formBody("L$D", "123");
        assertTrue(body.contains("doc_id=27130156389949648"));
        assertTrue(body.contains("lsd=L%24D"));
        assertTrue(body.contains("fb_api_req_friendly_name=PolarisLoggedOutDesktopWWWPostRootContentQuery"));
        assertTrue(body.contains("variables=%7B%22media_id%22%3A%22123%22%7D"));
    }

    @Test void graphqlReelResponse() {
        String json = new JSONObject().put("data", new JSONObject().put("xig_polaris_media",
                new JSONObject().put("if_not_gated_logged_out", reelItem()))).toString();
        Parsed p = Polaris.fromGraphql(json);
        assertEquals(List.of(new Media(Kind.VIDEO, "https://cdn/big.mp4")), p.media());
        assertEquals("reeler", p.user());
        assertEquals("릴스", p.caption());
    }

    @Test void graphqlGatedOrBroken() {
        assertTrue(Polaris.fromGraphql("{\"data\":{\"xig_polaris_media\":{}}}").media().isEmpty());
        assertTrue(Polaris.fromGraphql("<html>login</html>").media().isEmpty());
    }

    @Test void postPageRelayCache() {
        JSONObject relay = new JSONObject().put("__bbox", new JSONObject().put("result", new JSONObject()
                .put("data", new JSONObject().put("xig_polaris_media",
                        new JSONObject().put("if_not_gated_logged_out", reelItem())))));
        JSONObject sjs = new JSONObject().put("require", new JSONArray().put(new JSONArray()
                .put("ScheduledServerJS").put("handle").put(JSONObject.NULL)
                .put(new JSONArray().put(new JSONObject().put("__bbox", new JSONObject().put("require", new JSONArray()
                        .put(new JSONArray().put("RelayPrefetchedStreamCache").put("next").put(new JSONArray())
                                .put(new JSONArray().put("adp_x").put(relay)))))))));
        String html = "<script type=\"application/json\" data-content-len=\"9\" data-sjs>{bad</script>"
                + "<script type=\"application/json\" data-content-len=\"9\" data-sjs>" + sjs + "</script>";
        assertEquals(List.of(new Media(Kind.VIDEO, "https://cdn/big.mp4")), Polaris.fromPostPage(html).media());
    }

    @Test void postPageFromBrowserSerializedAttribute() {
        JSONObject sjs = new JSONObject().put("x", new JSONObject().put("xig_polaris_media",
                new JSONObject().put("if_not_gated_logged_out", reelItem())));
        String html = "<script type=\"application/json\" data-sjs=\"\">" + sjs + "</script>";
        assertEquals(List.of(new Media(Kind.VIDEO, "https://cdn/big.mp4")), Polaris.fromPostPage(html).media());
    }

    @Test void postPageHandlesAttributeOrderAndWhitespace() {
        String html = "<script data-sjs=\"\" type=\"application/json\" nonce=\"x\">\n  "
                + new JSONObject().put("xig_polaris_media",
                        new JSONObject().put("if_not_gated_logged_out", reelItem())) + "\n</script>";
        assertEquals(List.of(new Media(Kind.VIDEO, "https://cdn/big.mp4")), Polaris.fromPostPage(html).media());
    }

    @Test void graphqlReadsGuardedMultilineResponse() {
        String reply = "for (;;);{\"data\":null}\n" + new JSONObject().put("data",
                new JSONObject().put("xig_polaris_media",
                        new JSONObject().put("if_not_gated_logged_out", reelItem())));
        assertEquals(List.of(new Media(Kind.VIDEO, "https://cdn/big.mp4")), Polaris.fromGraphql(reply).media());
    }

    @Test void browserReportsStatusWithoutExceptionText() {
        String js = Polaris.browserScript("t", "1", null, "https://www.instagram.com/p/ABC/");
        assertTrue(js.contains("r.status"));
        assertTrue(js.contains("location.origin"));
        assertFalse(js.contains("\"ERR \"+e"));
    }

    @Test void setCookieHeadersToCookieString() {
        String c = Cookies.fromSetCookie(List.of(
                "csrftoken=abc; Domain=.instagram.com; Path=/; Secure",
                "mid=Zm9v; expires=Wed, 01 Jan 2031 00:00:00 GMT; Path=/",
                "ig_did=\"\"; Max-Age=0"));
        assertEquals("abc", Cookies.value(c, "csrftoken"));
        assertEquals("Zm9v", Cookies.value(c, "mid"));
        assertNull(Cookies.value(c, "ig_did"));
    }

    // ---------- 앱 안 브라우저 (WebView) ----------

    @Test void browserScriptPostsGraphqlFromPage() {
        String js = Polaris.browserScript("L\"SD", "123", "csrf'x", "https://www.instagram.com/p/ABC/");
        assertTrue(js.contains("fetch(\"/api/graphql\""));
        assertTrue(js.contains(JSONObject.quote(Polaris.formBody("L\"SD", "123"))));
        assertTrue(js.contains("\"X-FB-LSD\":\"L\\\"SD\""));          // 따옴표가 안전하게 감싸짐
        assertTrue(js.contains("\"X-CSRFToken\":\"csrf'x\""));
        assertTrue(js.contains("window.__feedsaver"));
    }

    @Test void browserScriptWithoutCsrf() {
        assertFalse(Polaris.browserScript("t", "1", null, "r").contains("X-CSRFToken"));
    }

    @Test void decodeEvaluateJavascriptResult() {
        assertEquals("<html a=\"1\">\n", Polaris.jsResult("\"<html a=\\\"1\\\">\\n\""));
        assertEquals("\u003Cb>", Polaris.jsResult("\"\\u003Cb>\""));
        assertNull(Polaris.jsResult("null"));
        assertNull(Polaris.jsResult(null));
        assertNull(Polaris.jsResult("12"));
    }

    // ---------- Naming ----------

    @Test void fileNames() {
        Post ig = new Post(Platform.INSTAGRAM, "_", "ABC");
        Post th = new Post(Platform.THREADS, "u1", "ABC");
        assertEquals("ig_someone_ABC_01.jpg", Naming.fileName(ig, "someone", 1, new Media(Kind.IMAGE, "https://cdn/x/1.jpg?stp=1")));
        assertEquals("th_u1_ABC_02.mp4", Naming.fileName(th, "u1", 2, new Media(Kind.VIDEO, "https://cdn/v?x=1")));
        assertEquals("ig_ABC_03.webp", Naming.fileName(ig, null, 3, new Media(Kind.IMAGE, "https://cdn/p.webp")));
    }

    // ---------- Errors ----------

    @Test void httpErrors() {
        assertTrue(Errors.forHttp(401).contains("로그인"));
        assertTrue(Errors.forHttp(403).contains("로그인"));
        assertTrue(Errors.forHttp(404).contains("삭제"));
        assertTrue(Errors.forHttp(429).contains("잠시"));
        assertTrue(Errors.forHttp(500).contains("500"));
    }
}
