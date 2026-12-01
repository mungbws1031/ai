from pathlib import Path

from feedsaver.core import (
    parse_url,
    post_dir,
    existing_media,
    explain_error,
    is_allowed_user,
)


# ---------- parse_url ----------

def test_instagram_post_url():
    p = parse_url("https://www.instagram.com/p/C1a2B3c4D5e/")
    assert p == ("instagram", "_", "C1a2B3c4D5e")


def test_instagram_reel_with_share_query():
    p = parse_url("https://www.instagram.com/reel/DAbc_-123/?igsh=MWx0abc")
    assert p == ("instagram", "_", "DAbc_-123")


def test_instagram_url_with_username_prefix():
    p = parse_url("https://instagram.com/someone/p/XYZ123/")
    assert p == ("instagram", "someone", "XYZ123")


def test_threads_net_post_url():
    p = parse_url("https://www.threads.net/@some.user/post/C9xYz12AbC")
    assert p == ("threads", "some.user", "C9xYz12AbC")


def test_threads_com_post_url():
    p = parse_url("https://www.threads.com/@user_1/post/DEF456?xmt=abc")
    assert p == ("threads", "user_1", "DEF456")


def test_url_found_inside_shared_text():
    text = "이거 봐 https://www.instagram.com/p/ABC123/ 대박"
    assert parse_url(text) == ("instagram", "_", "ABC123")


def test_unsupported_url_returns_none():
    assert parse_url("https://www.youtube.com/watch?v=abc") is None
    assert parse_url("https://www.instagram.com/someone/") is None
    assert parse_url("그냥 텍스트") is None


# ---------- post_dir / existing_media ----------

def test_post_dir_layout(tmp_path):
    d = post_dir(tmp_path, ("threads", "user_1", "DEF456"))
    assert d == tmp_path / "threads" / "user_1" / "DEF456"


def test_existing_media_ignores_metadata_and_sorts(tmp_path):
    (tmp_path / "b_02.jpg").write_bytes(b"x")
    (tmp_path / "a_01.mp4").write_bytes(b"x")
    (tmp_path / "a_01.mp4.json").write_text("{}")
    (tmp_path / "caption.txt").write_text("hi")
    assert [f.name for f in existing_media(tmp_path)] == ["a_01.mp4", "b_02.jpg"]


def test_existing_media_missing_dir_is_empty(tmp_path):
    assert existing_media(tmp_path / "nope") == []


# ---------- explain_error ----------

def test_error_login():
    assert "로그인" in explain_error("[instagram][error] HTTP 401 login required")


def test_error_not_found():
    assert "삭제" in explain_error("HttpError: 404 Not Found")


def test_error_private():
    assert "비공개" in explain_error("This account is private")


def test_error_unknown_keeps_last_line():
    msg = explain_error("line one\nsomething weird happened")
    assert "something weird happened" in msg


# ---------- is_allowed_user ----------

def test_only_allowed_user_ids():
    assert is_allowed_user(111, "111,222") is True
    assert is_allowed_user(333, "111,222") is False


def test_empty_allowlist_blocks_everyone():
    assert is_allowed_user(111, "") is False
