"""URL validation: only Instagram/Threads/YouTube post links in, only their CDNs out."""
from urllib.parse import urlparse

POST_HOSTS = {
    "instagram.com", "www.instagram.com",
    "threads.net", "www.threads.net",
    "threads.com", "www.threads.com",
    "youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be",
}
YOUTUBE_HOSTS = {"youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"}
THREADS_HOSTS = {"threads.net", "www.threads.net", "threads.com", "www.threads.com"}
MEDIA_HOST_SUFFIXES = ("cdninstagram.com", "fbcdn.net", "googlevideo.com", "ytimg.com")


def validate_post_url(url):
    """Return the URL if it is an https Instagram/Threads link, else None."""
    try:
        parsed = urlparse((url or "").strip())
    except ValueError:
        return None
    if parsed.scheme != "https" or (parsed.hostname or "") not in POST_HOSTS:
        return None
    return url.strip()


def is_allowed_media_host(url):
    """True only for https URLs on the Instagram/Facebook CDN domains."""
    try:
        parsed = urlparse(url or "")
    except ValueError:
        return False
    host = parsed.hostname or ""
    try:
        port = parsed.port
    except ValueError:
        return False
    if parsed.scheme != "https" or port not in (None, 443):
        return False
    return any(host == s or host.endswith("." + s) for s in MEDIA_HOST_SUFFIXES)


def is_threads_url(url):
    """True for a validated post URL that lives on Threads."""
    clean = validate_post_url(url)
    return clean is not None and (urlparse(clean).hostname or "") in THREADS_HOSTS


def is_youtube_url(url):
    """True for a validated post URL that lives on YouTube."""
    clean = validate_post_url(url)
    return clean is not None and (urlparse(clean).hostname or "") in YOUTUBE_HOSTS
