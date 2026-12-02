"""스레드 전용 다운로더.

gallery-dl·yt-dlp에 스레드 지원이 없어서 직접 처리한다.
게시물 페이지 HTML 안의 <script type="application/json"> 데이터에서
해당 게시물(code)의 사진·영상 원본 주소를 찾고, 없으면 og:image/og:video로 대신한다.
"""
import html as htmlmod
import json
import re
import urllib.request
from pathlib import Path, PurePosixPath
from typing import Any, Callable
from urllib.parse import urlparse

from .core import existing_media, explain_error
from .downloader import Result

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/131.0 Safari/537.36")

Media = tuple[str, str]  # ("image" | "video", url)

_JSON_SCRIPT = re.compile(
    r'<script[^>]*type="application/json"[^>]*>(.*?)</script>', re.S
)
_META = re.compile(r'<meta[^>]+property="og:(image|video|description)"[^>]+content="([^"]*)"')


# ---------- 파싱 (순수 함수) ----------

def _walk(node: Any):
    if isinstance(node, dict):
        yield node
        for v in node.values():
            yield from _walk(v)
    elif isinstance(node, list):
        for v in node:
            yield from _walk(v)


def _best_image(item: dict) -> str | None:
    cands = ((item.get("image_versions2") or {}).get("candidates")) or []
    cands = [c for c in cands if c.get("url")]
    if not cands:
        return None
    return max(cands, key=lambda c: (c.get("width") or 0) * (c.get("height") or 0))["url"]


def _best_video(item: dict) -> str | None:
    vids = [v for v in (item.get("video_versions") or []) if v.get("url")]
    if not vids:
        return None
    return max(vids, key=lambda v: (v.get("width") or 0) * (v.get("height") or 0))["url"]


def _item_media(item: dict) -> Media | None:
    video = _best_video(item)
    if video:
        return ("video", video)
    image = _best_image(item)
    return ("image", image) if image else None


def _post_media(post: dict) -> list[Media]:
    carousel = post.get("carousel_media") or []
    if carousel:
        return [m for m in (_item_media(i) for i in carousel) if m]
    m = _item_media(post)
    return [m] if m else []


def _caption(post: dict) -> str:
    cap = post.get("caption")
    return (cap or {}).get("text", "") if isinstance(cap, dict) else ""


def parse_media(page_html: str, post_id: str) -> tuple[list[Media], str]:
    """페이지 HTML에서 post_id 게시물의 (미디어 목록, 캡션)을 찾는다."""
    found_post = None
    for raw in _JSON_SCRIPT.findall(page_html):
        try:
            data = json.loads(raw)
        except ValueError:
            continue
        for node in _walk(data):
            if node.get("code") != post_id:
                continue
            media = _post_media(node)
            if media:
                return media, _caption(node)
            found_post = found_post or node

    if found_post is not None:          # 게시물은 찾았는데 미디어가 없음 = 글만 있는 게시물
        return [], _caption(found_post)

    meta = {k: htmlmod.unescape(v) for k, v in _META.findall(page_html)}
    if meta.get("video"):
        return [("video", meta["video"])], meta.get("description", "")
    if meta.get("image"):
        return [("image", meta["image"])], meta.get("description", "")
    return [], ""


# ---------- 네트워크 ----------

def _cookie_opener(browser: str):
    if browser.startswith("file:"):     # 안드로이드: 내보낸 cookies.txt 사용
        from http.cookiejar import MozillaCookieJar
        jar = MozillaCookieJar(browser[len("file:"):])
        jar.load(ignore_discard=True, ignore_expires=True)
    else:
        from yt_dlp.cookies import extract_cookies_from_browser  # 무거워서 필요할 때만
        jar = extract_cookies_from_browser(browser)
    return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))


def fetch_page(url: str, browser: str) -> str:
    opener = _cookie_opener(browser)
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "ko,en;q=0.8"})
    with opener.open(req, timeout=30) as r:
        return r.read().decode("utf-8", "replace")


def get_bytes(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()


def _ext(url: str, kind: str) -> str:
    suffix = PurePosixPath(urlparse(url).path).suffix.lower()
    if suffix in {".jpg", ".jpeg", ".png", ".webp", ".heic", ".mp4", ".mov"}:
        return suffix
    return ".mp4" if kind == "video" else ".jpg"


def download_threads(
    url: str,
    post_id: str,
    dest: Path,
    browser: str,
    fetch: Callable[[str, str], str] = fetch_page,
    get: Callable[[str], bytes] = get_bytes,
) -> Result:
    dest = Path(dest)
    cached = existing_media(dest)
    if cached:
        return Result(files=cached, cached=True)

    try:
        media, caption = parse_media(fetch(url, browser), post_id)
    except Exception as e:  # 네트워크·쿠키 오류를 사람이 읽을 말로
        return Result(error=explain_error(str(e)))

    if not media:
        return Result(error="이 스레드 게시물에는 사진·영상이 없어요. (글만 있거나, 로그인이 필요한 게시물일 수 있어요)")

    dest.mkdir(parents=True, exist_ok=True)
    files = []
    try:
        for i, (kind, media_url) in enumerate(media, start=1):
            f = dest / f"{post_id}_{i:02d}{_ext(media_url, kind)}"
            f.write_bytes(get(media_url))
            files.append(f)
    except Exception as e:
        for f in files:          # 일부만 받아진 상태로 캐시되지 않게 정리
            f.unlink(missing_ok=True)
        return Result(error=explain_error(str(e)))

    if caption:
        (dest / "caption.txt").write_text(caption, encoding="utf-8")
    return Result(files=files)
