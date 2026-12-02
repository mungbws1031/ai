import json

from feedsaver.threads import parse_media, download_threads


def page(*blobs, head=""):
    scripts = "".join(
        f'<script type="application/json" data-sjs>{json.dumps(b)}</script>' for b in blobs
    )
    return f"<html><head>{head}</head><body>{scripts}</body></html>"


def img(url, w, h):
    return {"url": url, "width": w, "height": h}


SINGLE_PHOTO = {
    "require": [["x", {"thread_items": [{"post": {
        "code": "ABC123",
        "taken_at": 1730000000,
        "user": {"username": "someone"},
        "caption": {"text": "오늘의 사진"},
        "image_versions2": {"candidates": [
            img("https://cdn.example/small.jpg?stp=1", 320, 320),
            img("https://cdn.example/big.jpg?stp=2", 1440, 1440),
        ]},
        "video_versions": None,
        "carousel_media": None,
    }}]}]]
}


def test_single_photo_picks_largest_candidate():
    media, caption = parse_media(page(SINGLE_PHOTO), "ABC123")
    assert media == [("image", "https://cdn.example/big.jpg?stp=2")]
    assert caption == "오늘의 사진"


def test_video_preferred_over_thumbnail():
    post = {"code": "VID1", "caption": None,
            "image_versions2": {"candidates": [img("https://cdn/thumb.jpg", 720, 1280)]},
            "video_versions": [
                {"url": "https://cdn/low.mp4", "width": 480, "height": 854},
                {"url": "https://cdn/high.mp4", "width": 1080, "height": 1920},
            ]}
    media, caption = parse_media(page({"post": post}), "VID1")
    assert media == [("video", "https://cdn/high.mp4")]
    assert caption == ""


def test_carousel_returns_every_item_in_order():
    post = {"code": "CAR1", "caption": {"text": "c"},
            "image_versions2": {"candidates": [img("https://cdn/cover.jpg", 100, 100)]},
            "carousel_media": [
                {"image_versions2": {"candidates": [img("https://cdn/1.jpg", 1080, 1080)]}},
                {"image_versions2": {"candidates": [img("https://cdn/2t.jpg", 100, 100)]},
                 "video_versions": [{"url": "https://cdn/2.mp4"}]},
                {"image_versions2": {"candidates": [img("https://cdn/3.jpg", 1080, 1350)]}},
            ]}
    media, _ = parse_media(page({"x": [post]}), "CAR1")
    assert media == [
        ("image", "https://cdn/1.jpg"),
        ("video", "https://cdn/2.mp4"),
        ("image", "https://cdn/3.jpg"),
    ]


def test_ignores_other_posts_on_the_page():
    other = {"code": "OTHER", "image_versions2": {"candidates": [img("https://cdn/no.jpg", 9, 9)]}}
    media, _ = parse_media(page({"a": other}, SINGLE_PHOTO), "ABC123")
    assert media == [("image", "https://cdn.example/big.jpg?stp=2")]


def test_falls_back_to_og_tags():
    head = ('<meta property="og:image" content="https://cdn/og.jpg?a=1&amp;b=2">'
            '<meta property="og:description" content="설명">')
    media, caption = parse_media(page({"nothing": 1}, head=head), "ZZZ")
    assert media == [("image", "https://cdn/og.jpg?a=1&b=2")]
    assert caption == "설명"


def test_text_only_post_has_no_media():
    post = {"code": "TXT1", "caption": {"text": "글만"}, "image_versions2": {"candidates": []}}
    media, caption = parse_media(page({"p": post}), "TXT1")
    assert media == []


def test_broken_json_blocks_are_skipped():
    html = '<script type="application/json">{not json</script>' + page(SINGLE_PHOTO)
    media, _ = parse_media(html, "ABC123")
    assert len(media) == 1


# ---------- download_threads ----------

def test_download_threads_saves_numbered_files_and_caption(tmp_path):
    post = {"code": "CAR1", "caption": {"text": "캡션"}, "carousel_media": [
        {"image_versions2": {"candidates": [img("https://cdn/a/1.jpg?x=1", 10, 10)]}},
        {"video_versions": [{"url": "https://cdn/a/2.mp4?y=2"}]},
    ]}
    got = []
    result = download_threads(
        "https://www.threads.com/@u/post/CAR1", "CAR1", tmp_path, "chrome",
        fetch=lambda url, browser: page({"p": post}),
        get=lambda url: got.append(url) or b"data",
    )
    assert result.error is None
    assert [f.name for f in result.files] == ["CAR1_01.jpg", "CAR1_02.mp4"]
    assert (tmp_path / "caption.txt").read_text(encoding="utf-8") == "캡션"
    assert got == ["https://cdn/a/1.jpg?x=1", "https://cdn/a/2.mp4?y=2"]


def test_download_threads_uses_cache(tmp_path):
    (tmp_path / "X_01.jpg").write_bytes(b"x")
    result = download_threads("u", "X", tmp_path, "chrome",
                              fetch=lambda *a: (_ for _ in ()).throw(AssertionError("no fetch")),
                              get=lambda u: b"")
    assert result.cached is True


def test_download_threads_no_media_message(tmp_path):
    post = {"code": "T", "caption": {"text": "글"}}
    result = download_threads("u", "T", tmp_path, "chrome",
                              fetch=lambda *a: page({"p": post}), get=lambda u: b"")
    assert result.files == []
    assert "사진·영상이 없" in result.error


def test_download_threads_fetch_error_is_explained(tmp_path):
    def boom(url, browser):
        raise RuntimeError("HTTP Error 404: Not Found")
    result = download_threads("u", "T", tmp_path, "chrome", fetch=boom, get=lambda u: b"")
    assert "삭제" in result.error


def test_cookie_file_is_loaded_for_threads(tmp_path):
    from feedsaver.threads import _cookie_opener
    f = tmp_path / "cookies.txt"
    f.write_text("# Netscape HTTP Cookie File\n"
                 ".threads.com\tTRUE\t/\tTRUE\t2000000000\tsessionid\tabc\n")
    opener = _cookie_opener("file:" + str(f))
    jar = next(h.cookiejar for h in opener.handlers if hasattr(h, "cookiejar"))
    assert [c.name for c in jar] == ["sessionid"]
