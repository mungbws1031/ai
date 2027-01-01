"""Resolve an Instagram/Threads post link into downloadable media items."""
import json
import subprocess
import sys
import urllib.error
import urllib.request
from html.parser import HTMLParser

from _validate import is_allowed_media_host, is_threads_url, is_youtube_url, validate_post_url

TIMEOUT_SEC = 12  # two extractors in sequence must fit Vercel maxDuration (30s)
# One file with audio+video over plain https (no DASH/HLS pieces to stitch) so it can be proxied as-is.
YT_FORMAT = "best[ext=mp4][protocol=https]/best[protocol=https]"
VIDEO_EXT = (".mp4", ".mov", ".webm", ".m4v")


class ExtractorError(Exception):
    """Raised with a reason code: blocked, private_or_login, not_found."""


def classify_error(message):
    m = (message or "").lower()
    if "not a bot" in m:  # YouTube's cloud-IP bot check; mentions cookies but is a block, not a private video
        return "blocked"
    if "login" in m or "private" in m or "401" in m or "authentication" in m or "cookies" in m or "sign in" in m:
        return "private_or_login"
    if "429" in m or "too many" in m or "rate limit" in m or "403" in m or "challenge" in m or "proxy" in m:
        return "blocked"
    if "404" in m or "not found" in m or "unavailable" in m:
        return "not_found"
    return "unknown"


def _kind(url):
    path = url.split("?", 1)[0].lower()
    return "video" if path.endswith(VIDEO_EXT) else "image"


def _gallery_dl(url):
    proc = subprocess.run(
        [sys.executable, "-m", "gallery_dl", "-j", url],
        capture_output=True, text=True, timeout=TIMEOUT_SEC,
    )
    if proc.returncode != 0 and not proc.stdout.strip():
        raise ExtractorError(classify_error(proc.stderr))
    try:
        entries = json.loads(proc.stdout or "[]")
    except json.JSONDecodeError:
        raise ExtractorError("not_found")
    items = []
    for e in entries:
        if isinstance(e, list) and len(e) >= 2 and e[0] == 3 and isinstance(e[1], str):
            meta = e[2] if len(e) > 2 and isinstance(e[2], dict) else {}
            items.append({"type": _kind(e[1]), "url": e[1], "thumb": meta.get("display_url")})
    return items


def _yt_dlp(url):
    import yt_dlp

    try:
        opts = {"quiet": True, "skip_download": True, "socket_timeout": TIMEOUT_SEC, "noplaylist": True, "format": YT_FORMAT}
        with yt_dlp.YoutubeDL(opts) as ydl:
            info = ydl.extract_info(url, download=False)
    except Exception as exc:  # yt-dlp raises many types
        raise ExtractorError(classify_error(str(exc)))
    entries = info.get("entries") or [info]
    return [
        {"type": "video", "url": e["url"], "thumb": e.get("thumbnail")}
        for e in entries if e and e.get("url")
    ]


def _run_extractors(url):
    """Try gallery-dl first (photos/carousels/threads), then yt-dlp (reels)."""
    if is_youtube_url(url):
        return _yt_dlp(url)  # gallery-dl has no YouTube support
    last = None
    try:
        items = _gallery_dl(url)
        if items:
            return items
    except ExtractorError as exc:
        last = exc
    except (subprocess.TimeoutExpired, FileNotFoundError):
        last = ExtractorError("blocked")
    try:
        return _yt_dlp(url)
    except ExtractorError as exc:
        # keep the more specific reason; "unknown" never hides a real one
        if str(exc) == "unknown" and last is not None:
            raise last
        raise
    except ImportError:
        if last:
            raise last
        return []


class _MetaParser(HTMLParser):
    """Collects <meta property/name=... content=...> pairs."""

    def __init__(self):
        super().__init__()
        self.meta = {}

    def handle_starttag(self, tag, attrs):
        if tag != "meta":
            return
        a = dict(attrs)
        key = a.get("property") or a.get("name")
        if key and a.get("content") is not None:
            self.meta.setdefault(key, a["content"])


def extract_text(html):
    """Post text from the page's og:description (fallback: description), or None."""
    parser = _MetaParser()
    parser.feed(html or "")
    text = (parser.meta.get("og:description") or parser.meta.get("description") or "").strip()
    return text or None


MAX_PAGE_BYTES = 2 * 1024 * 1024


class _SameSiteRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if validate_post_url(newurl) is None:
            return None  # never leave Instagram/Threads
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def _fetch_text(url):
    """Fetch a Threads post page and return its text; None on any failure."""
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0", "Accept-Language": "ko,en;q=0.8"})
    try:
        with urllib.request.build_opener(_SameSiteRedirect).open(req, timeout=TIMEOUT_SEC) as resp:
            html = resp.read(MAX_PAGE_BYTES).decode("utf-8", errors="replace")
    except (urllib.error.URLError, OSError, ValueError):
        return None
    return extract_text(html)


def resolve(url):
    clean = validate_post_url(url)
    if clean is None:
        return {"ok": False, "error": "unsupported_url"}
    text = _fetch_text(clean) if is_threads_url(clean) else None
    try:
        raw = _run_extractors(clean)
    except ExtractorError as exc:
        if not text:  # a text-only Threads post has no media; that is not an error
            return {"ok": False, "error": str(exc)}
        raw = []
    items = [i for i in raw if is_allowed_media_host(i.get("url", ""))]
    for i in items:
        if i.get("thumb") and not is_allowed_media_host(i["thumb"]):
            i["thumb"] = None
    if not items and not text:
        return {"ok": False, "error": "not_found"}
    out = {"ok": True, "items": items}
    if text:
        out["text"] = text
    return out
