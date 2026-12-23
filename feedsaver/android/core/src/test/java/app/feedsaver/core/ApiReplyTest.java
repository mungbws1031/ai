package app.feedsaver.core;

import static org.junit.jupiter.api.Assertions.*;

import java.util.List;
import org.junit.jupiter.api.Test;

/** 로그인한 상태에서 인스타 API가 JSON 대신 다른 것을 돌려줄 때. (0.2.0 실제 오류: 저장 JSONException) */
class ApiReplyTest {
    private static final String HTML = "<!DOCTYPE html><html><body>Login</body></html>";
    private static final String API = "https://www.instagram.com/api/v1/media/1/info/";

    @Test void nonJsonReplyIsEmptyNotACrash() {
        for (String body : List.of(HTML, "", "[]", "{\"items\":[null]}", "{\"items\":[]}", "{\"items\":[")) {
            assertTrue(MediaParser.fromInstagramApi(body).media().isEmpty(), body);
        }
    }

    @Test void guardedJsonStillWorks() {
        assertEquals(List.of(new Media(Kind.IMAGE, "https://cdn/a.jpg")), MediaParser.fromInstagramApi(
                "for (;;);{\"items\":[{\"image_versions2\":{\"candidates\":[{\"url\":\"https://cdn/a.jpg\"}]}}]}").media());
    }

    @Test void saysWhyTheLoggedInRequestFailed() {
        assertEquals("로그인화면으로 이동",
                BrowserProbe.explainApi(200, "https://www.instagram.com/accounts/login/?next=x", HTML));
        assertEquals("추가인증요구", BrowserProbe.explainApi(200, "https://www.instagram.com/challenge/?next=x", HTML));
        assertEquals("추가인증요구", BrowserProbe.explainApi(400, API, "{\"message\":\"checkpoint_required\"}"));
        assertEquals("200 HTML응답", BrowserProbe.explainApi(200, API, HTML));
        assertEquals("429 요청제한", BrowserProbe.explainApi(429, API, ""));
        assertEquals("200 미디어없음", BrowserProbe.explainApi(200, API, "{\"items\":[]}"));
    }

    private static String page(String item) {
        return "<script type=\"application/json\" data-sjs>{\"require\":[{\"xdt_api__v1__media__shortcode__web_info\":"
                + "{\"items\":[" + item + "]}}]}</script>";
    }

    @Test void loggedInPostPageCarousel() {
        String img = "{\"image_versions2\":{\"candidates\":[{\"url\":\"https://cdn/%s.jpg\",\"width\":9,\"height\":9}]}}";
        String item = "{\"code\":\"ABC\",\"media_type\":8,\"carousel_media\":["
                + String.format(img, "1") + "," + String.format(img, "2") + "]}";
        assertEquals(List.of(new Media(Kind.IMAGE, "https://cdn/1.jpg"), new Media(Kind.IMAGE, "https://cdn/2.jpg")),
                Polaris.fromPostPage(page(item), "ABC", false).media());
        assertTrue(Polaris.fromPostPage(page(item), "OTHER", false).media().isEmpty());
    }

    @Test void coverOnlyIsNotSuccess() {
        String cover = "\"image_versions2\":{\"candidates\":[{\"url\":\"https://cdn/c.jpg\"}]}}";
        for (int type : new int[]{2, 8}) {
            assertTrue(Polaris.fromPostPage(page("{\"code\":\"ABC\",\"media_type\":" + type + "," + cover), "ABC", false)
                    .media().isEmpty());
        }
    }

    @Test void unexpectedErrorNamesTheCodeLocation() {
        try {
            Shortcode.toMediaId(null);
            fail();
        } catch (NullPointerException e) {
            assertTrue(Report.problem(e).contains("[진단: 저장 NullPointerException Shortcode.toMediaId:"), Report.problem(e));
        }
    }
}
