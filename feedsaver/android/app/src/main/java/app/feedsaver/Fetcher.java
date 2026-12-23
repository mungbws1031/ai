package app.feedsaver;

import android.app.Activity;
import android.content.Context;
import app.feedsaver.core.BrowserProbe;
import app.feedsaver.core.Cookies;
import app.feedsaver.core.Errors;
import app.feedsaver.core.Links;
import app.feedsaver.core.MediaParser;
import app.feedsaver.core.Parsed;
import app.feedsaver.core.Platform;
import app.feedsaver.core.Polaris;
import app.feedsaver.core.Post;
import app.feedsaver.core.Shortcode;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** 게시물의 사진·영상 원본 주소 찾기 (인스타: 웹 API, 스레드: 게시물 페이지). */
final class Fetcher {
    static final class FetchException extends Exception {
        private static final long serialVersionUID = 1L;

        FetchException(String message) { super(message); }
    }

    private final String ua;
    private final boolean reel;
    private final Activity activity;   // 앱 안 브라우저용 (없으면 그 단계 건너뜀)

    Fetcher(Context c, boolean reel) {
        this.reel = reel;
        this.ua = Session.userAgent(c);
        this.activity = c instanceof Activity a ? a : null;
    }

    /** 공유용 주소(/share/…)를 열어 옮겨 간 게시물 주소를 돌려준다. */
    static String resolveShare(Context c, String share) throws FetchException {
        Fetcher f = new Fetcher(c, false);
        try {
            HttpURLConnection con = f.open(share, Session.cookies(Platform.INSTAGRAM));
            try {
                for (Map.Entry<String, String> e : htmlHeaders().entrySet()) con.setRequestProperty(e.getKey(), e.getValue());
                int code = con.getResponseCode();
                String link = Links.fromRedirect(con.getURL().toString());
                if (link == null) throw new FetchException(Errors.SHARE_LINK + "\n[진단: 공유링크 HTTP " + code + "]");
                return link;
            } finally {
                con.disconnect();
            }
        } catch (IOException e) {
            throw new FetchException("인터넷 연결을 확인해 주세요.\n[진단: 공유링크 " + e.getClass().getSimpleName() + "]");
        }
    }

    Parsed fetch(Post post) throws FetchException {
        try {
            return post.platform() == Platform.INSTAGRAM ? instagram(post) : threads(post);
        } catch (IOException e) {
            throw new FetchException("인터넷 연결을 확인해 주세요. (" + e.getClass().getSimpleName() + ")");
        }
    }

    /** 로그인돼 있으면 원본 화질(API)을 먼저 쓰고, 안 돼 있거나 실패하면 로그인 없이 받는다. */
    private Parsed instagram(Post post) throws IOException, FetchException {
        String cookies = Session.cookies(Platform.INSTAGRAM);
        String apiError = null;
        List<String> steps = new ArrayList<>();
        if (Cookies.value(cookies, "sessionid") != null) {
            try {
                Resp r = instagramApi(post, cookies);
                Parsed p = r.code == 200 ? MediaParser.fromInstagramApi(r.body) : null;
                if (p != null && !p.media().isEmpty()) return p;
                String why = BrowserProbe.explainApi(r.code, r.url, r.body);
                steps.add("로그인API " + why);
                apiError = why.startsWith("로그인") ? Errors.forHttp(401)
                        : why.startsWith("추가인증") ? Errors.CHECKPOINT
                        : r.code != 200 ? Errors.forHttp(r.code) : Errors.API_EMPTY;
            } catch (IOException e) {
                steps.add("로그인API " + e.getClass().getSimpleName());
                apiError = "인터넷 연결을 확인해 주세요.";
            }
        }
        return instagramLoggedOut(post, apiError, steps);
    }

    private Resp instagramApi(Post post, String cookies) throws IOException {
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
        try {
            return new Resp(con.getResponseCode(), body(con), con.getURL().toString());
        } finally {
            con.disconnect();
        }
    }

    /**
     * 로그인 없이: ① 인스타 웹사이트의 로그아웃용 요청(graphql) ② 게시물 페이지 안 데이터
     * ③ 앱 안 브라우저(진짜 크롬 엔진) ④ 퍼가기 페이지.
     * HTTP 요청은 임시 쿠키만 쓴다. 앱 WebView는 쿠키를 공유하므로 로그인 상태에서는 응답 관찰을 끈다.
     * 모두 실패하면 어느 단계에서 막혔는지 [진단: …] 을 오류 문구 끝에 붙인다.
     */
    private Parsed instagramLoggedOut(Post post, String apiError, List<String> steps) throws FetchException {
        Jar jar = new Jar();
        String mediaId = Shortcode.toMediaId(post.code()).toString();
        String postUrl = Session.IG + "/p/" + post.code() + "/";

        String stage = "홈";
        try {
            Resp home = request(Session.IG + "/", jar, null, null);
            String lsd = Polaris.lsdToken(home.body);
            if (lsd == null) {
                steps.add("홈 " + (home.code == 200 ? "토큰없음" : BrowserProbe.explain(home.code, home.body)));
            } else {
                Map<String, String> h = apiHeaders();
                stage = "공개여부";
                Resp ruling = request(Session.IG + "/api/v1/web/get_ruling_for_content/?content_type=MEDIA&target_id="
                        + mediaId, jar, h, null);
                if (ruling.code != 200) steps.add(stage + " HTTP " + ruling.code);
                String csrf = Cookies.value(jar.header(), "csrftoken");
                if (csrf != null && ruling.code == 200 && ruling.body.contains("\"ok\"")) h.put("X-CSRFToken", csrf);
                h.put("X-FB-Friendly-Name", Polaris.FRIENDLY_NAME);
                h.put("X-FB-LSD", lsd);
                h.put("X-Requested-With", "XMLHttpRequest");
                h.put("Referer", postUrl);
                h.put("Content-Type", "application/x-www-form-urlencoded");
                stage = "GraphQL";
                Resp gq = request(Session.IG + "/api/graphql", jar, h, Polaris.formBody(lsd, mediaId));
                if (gq.code == 200) {
                    Parsed p = Polaris.fromGraphql(gq.body, post.code(), reel);
                    if (Polaris.usable(p, reel)) return p;
                }
                steps.add(stage + " " + BrowserProbe.explain(gq.code, gq.body));
            }
        } catch (IOException e) {
            steps.add(stage + " " + e.getClass().getSimpleName());
        }

        try {
            Resp page = request(postUrl, jar, htmlHeaders(), null);
            boolean login = page.url.contains("/accounts/login");
            if (!login && page.code == 200) {
                Parsed p = Polaris.fromPostPage(page.body, post.code(), reel);
                if (Polaris.usable(p, reel)) return p;
            }
            steps.add("페이지 " + (login ? "로그인요구"
                    : page.code == 200 ? "200 미디어없음" : BrowserProbe.explain(page.code, page.body)));
        } catch (IOException e) {
            steps.add("페이지 " + e.getClass().getSimpleName());
        }

        if (activity != null) {
            BrowserFetcher browser = new BrowserFetcher(activity);
            Parsed p = browser.fetch(post, reel, apiError == null && !Session.loggedIn(Platform.INSTAGRAM));
            if (Polaris.usable(p, reel)) return p;
            steps.add(browser.step());
        } else {
            steps.add("브라우저 화면없음");
        }

        try {
            Resp embed = request(MediaParser.instagramEmbedUrl(post.code()), new Jar(), htmlHeaders(), null);
            if (embed.url.contains("/accounts/login")) {
                steps.add("퍼가기 로그인요구");
            } else if (embed.code != 200) {
                steps.add("퍼가기 " + BrowserProbe.explain(embed.code, embed.body));
            } else {
                Parsed p = MediaParser.fromInstagramEmbed(embed.body);
                if (Polaris.usable(p, reel)) return p;
                steps.add(p.media().isEmpty() ? "퍼가기 200 미디어없음" : "퍼가기 표지만 있음");
            }
        } catch (IOException e) {
            steps.add("퍼가기 " + e.getClass().getSimpleName());
        }

        String message = apiError != null ? apiError : Errors.PUBLIC_ONLY;
        throw new FetchException(message + "\n[진단: " + String.join(" · ", steps) + "]");
    }

    private static Map<String, String> apiHeaders() {
        Map<String, String> h = new LinkedHashMap<>();
        h.put("X-IG-App-ID", "936619743392459");
        h.put("X-ASBD-ID", "359341");
        h.put("X-IG-WWW-Claim", "0");
        h.put("Origin", Session.IG);
        h.put("Accept", "*/*");
        return h;
    }

    private static Map<String, String> htmlHeaders() {
        Map<String, String> h = new LinkedHashMap<>();
        h.put("Accept", "text/html,application/xhtml+xml");
        h.put("Accept-Language", "ko,en;q=0.8");
        return h;
    }

    /** 이번 로그아웃 요청들끼리만 쓰는 쿠키 보관함. */
    private static final class Jar {
        private final Map<String, String> values = new LinkedHashMap<>();

        void update(List<String> setCookies) {
            String pairs = Cookies.fromSetCookie(setCookies);
            if (pairs.isEmpty()) return;
            for (String part : pairs.split("; ")) {
                int eq = part.indexOf('=');
                values.put(part.substring(0, eq), part.substring(eq + 1));
            }
        }

        String header() {
            StringBuilder b = new StringBuilder();
            for (Map.Entry<String, String> e : values.entrySet()) {
                if (b.length() > 0) b.append("; ");
                b.append(e.getKey()).append('=').append(e.getValue());
            }
            return b.toString();
        }
    }

    private static final class Resp {
        final int code;
        final String body;
        final String url;

        Resp(int code, String body, String url) {
            this.code = code;
            this.body = body;
            this.url = url;
        }
    }

    /** 응답 코드와 상관없이 본문까지 읽는다. body 가 있으면 POST. */
    private Resp request(String url, Jar jar, Map<String, String> headers, String body) throws IOException {
        String cookie = jar.header();
        HttpURLConnection con = open(url, cookie.isEmpty() ? null : cookie);
        if (headers != null) for (Map.Entry<String, String> e : headers.entrySet()) con.setRequestProperty(e.getKey(), e.getValue());
        try {
            if (body != null) {
                con.setRequestMethod("POST");
                con.setDoOutput(true);
                try (OutputStream out = con.getOutputStream()) {
                    out.write(body.getBytes(StandardCharsets.UTF_8));
                }
            }
            int code = con.getResponseCode();
            jar.update(con.getHeaderFields().get("Set-Cookie"));
            return new Resp(code, body(con), con.getURL().toString());
        } finally {
            con.disconnect();
        }
    }

    /** 오류 응답이어도 본문을 읽는다. 본문이 없으면 빈 글자. */
    private static String body(HttpURLConnection con) throws IOException {
        InputStream in = con.getResponseCode() >= 400 ? con.getErrorStream() : con.getInputStream();
        if (in == null) return "";
        try (InputStream s = in) {
            ByteArrayOutputStream buf = new ByteArrayOutputStream();
            byte[] b = new byte[16 * 1024];
            for (int n; (n = s.read(b)) > 0; ) buf.write(b, 0, n);
            return buf.toString(StandardCharsets.UTF_8.name());
        }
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
