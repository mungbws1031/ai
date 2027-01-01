import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "api"))

import _resolver as resolver
from _resolver import ExtractorError, resolve

CDN = "https://scontent.cdninstagram.com/v/"


def _patch(monkeypatch, result=None, error=None):
    def fake(url):
        if error:
            raise ExtractorError(error)
        return result

    monkeypatch.setattr(resolver, "_run_extractors", fake)


def test_carousel_returns_all_items(monkeypatch):
    _patch(monkeypatch, [
        {"type": "image", "url": CDN + "1.jpg", "thumb": None},
        {"type": "image", "url": CDN + "2.jpg", "thumb": None},
        {"type": "video", "url": CDN + "3.mp4", "thumb": CDN + "3.jpg"},
    ])
    out = resolve("https://www.instagram.com/p/ABC/?igsh=x")
    assert out["ok"] is True
    assert len(out["items"]) == 3


def test_blocked_and_private_reasons(monkeypatch):
    _patch(monkeypatch, error="blocked")
    assert resolve("https://www.instagram.com/p/ABC/") == {"ok": False, "error": "blocked"}
    _patch(monkeypatch, error="private_or_login")
    assert resolve("https://www.instagram.com/p/ABC/")["error"] == "private_or_login"


def test_unsupported_url_never_calls_extractor(monkeypatch):
    def boom(url):
        raise AssertionError("must not be called")

    monkeypatch.setattr(resolver, "_run_extractors", boom)
    assert resolve("https://evil.com/?u=instagram.com") == {"ok": False, "error": "unsupported_url"}


def test_items_on_foreign_hosts_are_dropped(monkeypatch):
    _patch(monkeypatch, [
        {"type": "image", "url": "https://evil.com/a.jpg", "thumb": None},
        {"type": "image", "url": CDN + "ok.jpg", "thumb": None},
    ])
    out = resolve("https://www.instagram.com/p/ABC/")
    assert [i["url"] for i in out["items"]] == [CDN + "ok.jpg"]


def test_empty_result_is_not_found_not_blank_success(monkeypatch):
    _patch(monkeypatch, [])
    assert resolve("https://www.instagram.com/p/ABC/") == {"ok": False, "error": "not_found"}


def test_classify_error_maps_messages():
    assert resolver.classify_error("HTTP Error 429: Too Many Requests") == "blocked"
    assert resolver.classify_error("login required") == "private_or_login"
    assert resolver.classify_error("Private account") == "private_or_login"
    assert resolver.classify_error("HTTP Error 404") == "not_found"


def test_classify_prefers_private_over_403_and_unknown_is_not_blocked():
    assert resolver.classify_error("HTTP Error 403: Forbidden ... login required") == "private_or_login"
    assert resolver.classify_error("something weird happened") == "unknown"
    assert resolver.classify_error("No module named gallery_dl") == "unknown"


def test_specific_error_beats_unknown(monkeypatch):
    monkeypatch.setattr(resolver, "_gallery_dl", lambda u: (_ for _ in ()).throw(resolver.ExtractorError("unknown")))
    monkeypatch.setattr(resolver, "_yt_dlp", lambda u: (_ for _ in ()).throw(resolver.ExtractorError("private_or_login")))
    assert resolver.resolve("https://www.instagram.com/p/ABC/")["error"] == "private_or_login"


THREADS = "https://www.threads.net/@user/post/ABC123"


def test_extract_text_reads_og_description_and_decodes_entities():
    html = ('<html><head><meta property="og:description" '
            'content="첫 줄&#10;둘째 줄 &amp; &quot;인용&quot;"></head></html>')
    assert resolver.extract_text(html) == '첫 줄\n둘째 줄 & "인용"'


def test_extract_text_none_when_missing_or_blank():
    assert resolver.extract_text("<html><head></head></html>") is None
    assert resolver.extract_text('<meta property="og:description" content="   ">') is None


def test_threads_text_only_post_is_ok_with_empty_items(monkeypatch):
    _patch(monkeypatch, [])
    monkeypatch.setattr(resolver, "_fetch_text", lambda url: "글만 있는 게시물")
    assert resolve(THREADS) == {"ok": True, "items": [], "text": "글만 있는 게시물"}


def test_threads_returns_media_and_text_together(monkeypatch):
    _patch(monkeypatch, [{"type": "image", "url": CDN + "1.jpg", "thumb": None}])
    monkeypatch.setattr(resolver, "_fetch_text", lambda url: "캡션")
    out = resolve(THREADS)
    assert out["ok"] is True and out["text"] == "캡션" and len(out["items"]) == 1


def test_threads_extractor_failure_still_returns_text(monkeypatch):
    _patch(monkeypatch, error="not_found")
    monkeypatch.setattr(resolver, "_fetch_text", lambda url: "글")
    assert resolve(THREADS) == {"ok": True, "items": [], "text": "글"}


def test_threads_without_media_or_text_is_not_found(monkeypatch):
    _patch(monkeypatch, [])
    monkeypatch.setattr(resolver, "_fetch_text", lambda url: None)
    assert resolve(THREADS) == {"ok": False, "error": "not_found"}


def test_instagram_url_never_fetches_text(monkeypatch):
    _patch(monkeypatch, [{"type": "image", "url": CDN + "1.jpg", "thumb": None}])

    def boom(url):
        raise AssertionError("text fetch is Threads-only")

    monkeypatch.setattr(resolver, "_fetch_text", boom)
    out = resolve("https://www.instagram.com/p/ABC/")
    assert out["ok"] is True and "text" not in out


YT = "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
GV = "https://rr3---sn-abc.googlevideo.com/videoplayback?id=1"


def test_youtube_skips_gallery_dl_and_returns_video(monkeypatch):
    def boom(url):
        raise AssertionError("gallery-dl does not handle YouTube")

    monkeypatch.setattr(resolver, "_gallery_dl", boom)
    monkeypatch.setattr(resolver, "_yt_dlp", lambda url: [{"type": "video", "url": GV, "thumb": "https://i.ytimg.com/vi/x/hq.jpg"}])
    out = resolve(YT)
    assert out["ok"] is True and out["items"][0]["type"] == "video"
    assert "text" not in out


def test_youtube_never_fetches_page_text(monkeypatch):
    monkeypatch.setattr(resolver, "_yt_dlp", lambda url: [{"type": "video", "url": GV, "thumb": None}])

    def boom(url):
        raise AssertionError("text fetch is Threads-only")

    monkeypatch.setattr(resolver, "_fetch_text", boom)
    assert resolve(YT)["ok"] is True


def test_youtube_bot_check_maps_to_blocked(monkeypatch):
    def fail(url):
        raise ExtractorError(resolver.classify_error("Sign in to confirm you're not a bot"))

    monkeypatch.setattr(resolver, "_yt_dlp", fail)
    assert resolve(YT) == {"ok": False, "error": "blocked"}


def test_classify_bot_check_is_blocked_not_login():
    assert resolver.classify_error("Sign in to confirm you’re not a bot") == "blocked"
    assert resolver.classify_error("Sign in to confirm your age") == "private_or_login"


def test_youtube_format_selector_is_single_file_https():
    sel = resolver.YT_FORMAT
    assert "protocol=https" in sel and "ext=mp4" in sel
