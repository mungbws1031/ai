package app.feedsaver;

import android.content.Context;
import app.feedsaver.core.Cookies;
import app.feedsaver.core.Errors;
import app.feedsaver.core.MediaParser;
import app.feedsaver.core.Parsed;
import app.feedsaver.core.Platform;
import app.feedsaver.core.Post;
import app.feedsaver.core.Shortcode;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/** 게시물의 사진·영상 원본 주소 찾기 (인스타: 웹 API, 스레드: 게시물 페이지). */
final class Fetcher {
    static final class FetchException extends Exception {
        private static final long serialVersionUID = 1L;

        FetchException(String message) { super(message); }
    }

    private final String ua;

    Fetcher(Context c) {
        this.ua = Session.userAgent(c);
    }

    Parsed fetch(Post post) throws FetchException {
        try {
            return post.platform() == Platform.INSTAGRAM ? instagram(post) : threads(post);
        } catch (IOException e) {
            throw new FetchException("인터넷 연결을 확인해 주세요. (" + e.getClass().getSimpleName() + ")");
        }
    }

    private Parsed instagram(Post post) throws IOException, FetchException {
        String cookies = Session.cookies(Platform.INSTAGRAM);
        if (Cookies.value(cookies, "sessionid") == null) throw new FetchException(Errors.NOT_LOGGED_IN);
        String url = Session.IG + "/api/v1/media/" + Shortcode.toMediaId(post.code()) + "/info/";
        HttpURLConnection con = open(url, cookies);
        con.setRequestProperty("Accept", "*/*");
        con.setRequestProperty("X-IG-App-ID", "936619743392459");
        con.setRequestProperty("X-ASBD-ID", "359341");
        con.setRequestProperty("X-IG-WWW-Claim", "0");
        con.setRequestProperty("X-Requested-With", "XMLHttpRequest");
        con.setRequestProperty("Referer", Session.IG + "/");
        String csrf = Cookies.value(cookies, "csrftoken");
        if (csrf != null) con.setRequestProperty("X-CSRFToken", csrf);
        return MediaParser.fromInstagramApi(read(con));
    }

    private Parsed threads(Post post) throws IOException, FetchException {
        String url = Session.TH + "/@" + post.user() + "/post/" + post.code();
        HttpURLConnection con = open(url, Session.cookies(Platform.THREADS));
        con.setRequestProperty("Accept", "text/html,application/xhtml+xml");
        con.setRequestProperty("Accept-Language", "ko,en;q=0.8");
        return MediaParser.fromThreadsHtml(read(con), post.code());
    }

    private HttpURLConnection open(String url, String cookies) throws IOException {
        HttpURLConnection con = (HttpURLConnection) new URL(url).openConnection();
        con.setConnectTimeout(20_000);
        con.setReadTimeout(30_000);
        con.setRequestProperty("User-Agent", ua);
        if (cookies != null) con.setRequestProperty("Cookie", cookies);
        return con;
    }

    private static String read(HttpURLConnection con) throws IOException, FetchException {
        int code = con.getResponseCode();
        if (code != 200) throw new FetchException(Errors.forHttp(code));
        try (InputStream in = con.getInputStream()) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[16 * 1024];
            for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
            return out.toString(StandardCharsets.UTF_8.name());
        } finally {
            con.disconnect();
        }
    }
}
