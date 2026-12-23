package app.feedsaver.core;

import static org.junit.jupiter.api.Assertions.*;

import java.io.FileNotFoundException;
import java.io.IOException;
import org.junit.jupiter.api.Test;

class ReportTest {
    @Test void hasEverythingNeededWithoutTrackingParameters() {
        assertEquals("피드세이버 0.2.0 · 안드로이드 14 · 인스타 로그인 안 함\n"
                        + "https://www.instagram.com/reel/DAbc_-123\n못 받았어요\n[진단: 홈 토큰없음]",
                Report.text("0.2.0", "14", false,
                        "이거 봐 https://www.instagram.com/reel/DAbc_-123/?igsh=secret", "못 받았어요\n[진단: 홈 토큰없음]"));
    }

    @Test void shareAndUnknownLinks() {
        assertTrue(Report.text("1", "14", true, "https://www.instagram.com/share/reel/BAJ9?igsh=s", "x")
                .contains("인스타 로그인함\nhttps://www.instagram.com/share/reel/BAJ9\n"));
        String unknown = Report.text("1", "14", true, "https://www.instagram.com/stories/a/1?igsh=secret 메모", "x");
        assertTrue(unknown.contains("\n지원하지 않는 링크: www.instagram.com/stories\n"));
        assertFalse(unknown.contains("secret"));
        assertTrue(Report.text("1", "14", true, null, "x").contains("\n링크 없음\n"));
    }

    @Test void problemHidesSignedAddress() {
        assertEquals("저장하지 못했어요.\n[진단: 저장 FileNotFoundException]",
                Report.problem(new FileNotFoundException("https://cdn/v.mp4?sig=1")));
        assertEquals("저장하지 못했어요. 갤러리 파일을 열 수 없어요\n[진단: 저장 IOException]",
                Report.problem(new IOException("갤러리 파일을 열 수 없어요")));
        assertEquals("저장하지 못했어요.\n[진단: 저장 NullPointerException]", Report.problem(new NullPointerException()));
    }
}
