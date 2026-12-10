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

    /** 로그인돼 있으면 원본 화질(API), 안 돼 있거나 실패하면 공개 퍼가기 페이지로 받는다. */
    private Parsed instagram(Post post) throws IOException, FetchException {
        String cookies = Session.cookies(Platform.INSTAGRAM);
        if (Cookies.value(cookies, "sessionid") == null) return instagramEmbed(post, null);
        try {
            Parsed p = instagramApi(post, cookies);
            if (!p.media().isEmpty()) return p;
            return instagramEmbed(post, Errors.NO_MEDIA);
        } catch (FetchException e) {
            return instagramEmbed(post, e.getMessage());
        }
    }

    private Parsed instagramApi(Post post, String cookies) throws IOException, FetchException {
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

    /**
     * 로그인 없이 공개 게시물 퍼가기 페이지에서 받는다. 쿠키는 보내지 않는다.
     * @param apiError 로그인 상태에서 API가 실패했을 때의 메시지 (없으면 null)
     */
    private Parsed instagramEmbed(Post post, String apiError) throws IOException, FetchException {
        String fail = apiError != null ? apiError : Errors.PUBLIC_ONLY;
        HttpURLConnection con = open(MediaParser.instagramEmbedUrl(post.code()), null);
        con.setRequestProperty("Accept", "text/html,application/xhtml+xml");
        con.setRequestProperty("Accept-Language", "ko,en;q=0.8");
        String html;
        try {
            html = read(con);
        } catch (FetchException e) {
            throw new FetchException(fail);
        }
        Parsed p = MediaParser.fromInstagramEmbed(html);
        if (p.media().isEmpty()) throw new FetchException(fail);
        return p;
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
