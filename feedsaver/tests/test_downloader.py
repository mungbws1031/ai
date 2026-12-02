from pathlib import Path

from feedsaver.downloader import gallery_dl_cmd, ytdlp_cmd, download


def test_gallery_dl_cmd_uses_browser_cookies_and_dest(tmp_path):
    cmd = gallery_dl_cmd("https://instagram.com/p/X/", tmp_path, "chrome")
    assert cmd[-1] == "https://instagram.com/p/X/"
    assert cmd[cmd.index("--cookies-from-browser") + 1] == "chrome"
    assert cmd[cmd.index("-D") + 1] == str(tmp_path)
    assert "--write-metadata" in cmd


def test_ytdlp_cmd_best_quality_into_dest(tmp_path):
    cmd = ytdlp_cmd("https://threads.net/@a/post/B", tmp_path, "firefox")
    assert cmd[cmd.index("--cookies-from-browser") + 1] == "firefox"
    assert cmd[cmd.index("-P") + 1] == str(tmp_path)
    assert cmd[-1] == "https://threads.net/@a/post/B"


def test_download_returns_cached_files_without_running(tmp_path):
    (tmp_path / "01.jpg").write_bytes(b"x")
    calls = []
    result = download("u", tmp_path, "chrome", run=lambda cmd: calls.append(cmd))
    assert result.cached is True
    assert [f.name for f in result.files] == ["01.jpg"]
    assert calls == []


def test_download_falls_back_to_ytdlp(tmp_path):
    calls = []

    def fake_run(cmd):
        calls.append(cmd[0])
        if cmd[0] == "gallery-dl":
            return (1, "unsupported URL")
        (tmp_path / "video.mp4").write_bytes(b"x")
        return (0, "")

    result = download("u", tmp_path, "chrome", run=fake_run)
    assert calls == ["gallery-dl", "yt-dlp"]
    assert [f.name for f in result.files] == ["video.mp4"]
    assert result.error is None


def test_download_reports_first_error_when_both_fail(tmp_path):
    def fake_run(cmd):
        return (1, "HTTP 401 login required" if cmd[0] == "gallery-dl" else "yt-dlp err")

    result = download("u", tmp_path, "chrome", run=fake_run)
    assert result.files == []
    assert "로그인" in result.error


# ---------- 쿠키 파일 (안드로이드 Termux용) ----------

def test_cookie_file_used_instead_of_browser(tmp_path):
    cookies = tmp_path / "cookies.txt"
    g = gallery_dl_cmd("u", tmp_path, "file:" + str(cookies))
    y = ytdlp_cmd("u", tmp_path, "file:" + str(cookies))
    assert "--cookies-from-browser" not in g and "--cookies-from-browser" not in y
    assert g[g.index("--cookies") + 1] == str(cookies)
    assert y[y.index("--cookies") + 1] == str(cookies)
