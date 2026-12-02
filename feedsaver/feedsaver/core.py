"""순수 로직 — 네트워크 없이 테스트 가능한 부분만 모아 둔다."""
import re
from pathlib import Path

# (플랫폼, 계정, 게시물ID)
Post = tuple[str, str, str]

_INSTAGRAM = re.compile(
    r"https?://(?:www\.)?instagram\.com/(?:([\w.]+)/)?(?:p|reel|reels|tv)/([\w-]+)"
)
_THREADS = re.compile(
    r"https?://(?:www\.)?threads\.(?:net|com)/@([\w.]+)/post/([\w-]+)"
)

METADATA_SUFFIXES = {".json", ".txt", ".part"}


def parse_url(text: str) -> Post | None:
    """공유된 텍스트에서 인스타/스레드 게시물 링크를 찾는다. 없으면 None."""
    m = _INSTAGRAM.search(text)
    if m:
        return ("instagram", m.group(1) or "_", m.group(2))
    m = _THREADS.search(text)
    if m:
        return ("threads", m.group(1), m.group(2))
    return None


def extract_link(text: str) -> str | None:
    """공유 텍스트에서 게시물 URL 부분만 잘라 낸다."""
    m = _INSTAGRAM.search(text) or _THREADS.search(text)
    return m.group(0) if m else None


def post_dir(base: Path, post: Post) -> Path:
    platform, user, post_id = post
    return Path(base) / platform / user / post_id


def existing_media(folder: Path) -> list[Path]:
    """폴더 안의 사진·영상 파일(메타데이터 제외)을 이름순으로."""
    folder = Path(folder)
    if not folder.is_dir():
        return []
    return sorted(
        f for f in folder.iterdir()
        if f.is_file() and f.suffix.lower() not in METADATA_SUFFIXES
    )


def explain_error(stderr: str) -> str:
    low = stderr.lower()
    if any(k in low for k in ("401", "login", "cookie", "checkpoint")):
        return "로그인이 만료됐어요. PC 브라우저에서 인스타/스레드에 다시 로그인한 뒤 재시도하세요."
    if any(k in low for k in ("404", "not found", "does not exist")):
        return "게시물을 찾을 수 없어요. 삭제됐거나 링크가 잘못됐을 수 있어요."
    if "private" in low:
        return "비공개 게시물이에요. 그 계정을 팔로우(승인)한 로그인 상태여야 받을 수 있어요."
    if "429" in low or "rate" in low:
        return "요청이 너무 많다고 막혔어요. 잠시(10분 이상) 뒤에 다시 시도하세요."
    lines = [l for l in stderr.strip().splitlines() if l.strip()]
    last = lines[-1] if lines else "알 수 없는 오류"
    return f"다운로드에 실패했어요: {last}"


def is_allowed_user(user_id: int, allowlist: str) -> bool:
    ids = {s.strip() for s in allowlist.split(",") if s.strip()}
    return str(user_id) in ids


# ---------- 폰으로 보낼 묶음 만들기 ----------

MB = 1024 * 1024
TELEGRAM_FILE_LIMIT = 50 * MB    # 봇이 올릴 수 있는 최대 크기
TELEGRAM_PHOTO_LIMIT = 10 * MB   # '사진'으로 보낼 수 있는 최대 크기
PHOTO_EXT = {".jpg", ".jpeg", ".png", ".webp"}
VIDEO_EXT = {".mp4", ".mov", ".m4v", ".webm"}


def _chunks(items: list, n: int = 10) -> list[list]:
    return [items[i:i + n] for i in range(0, len(items), n)]


def plan_sends(files: list[Path], mode: str = "album"):
    """텔레그램으로 보낼 묶음을 정한다.

    album: 사진·영상을 앨범으로 → 폰 갤러리에 저장하기 쉬움
    file : 모두 원본 파일(문서)로
    반환: (묶음 목록, 50MB가 넘어 못 보내는 파일 목록)
    """
    if mode == "none":           # 폰 갤러리 폴더에 바로 저장하는 경우 등
        return [], []
    media, docs, skipped = [], [], []
    for f in files:
        size = f.stat().st_size
        ext = f.suffix.lower()
        if size > TELEGRAM_FILE_LIMIT:
            skipped.append(f)
        elif mode == "album" and ext in VIDEO_EXT:
            media.append(("video", f))
        elif mode == "album" and ext in PHOTO_EXT and size <= TELEGRAM_PHOTO_LIMIT:
            media.append(("photo", f))
        else:
            docs.append(("document", f))
    return _chunks(media) + _chunks(docs), skipped
