"""50MB가 넘는 영상을 텔레그램 봇 한도 안으로 줄인다 (ffmpeg).

원본은 그대로 두고, 같은 폴더의 _phone/ 하위 폴더에 폰 전송용 사본을 만든다.
(_phone 은 폴더라서 existing_media 캐시 목록에는 섞이지 않는다)
"""
import subprocess
from pathlib import Path
from typing import Callable

from .core import TELEGRAM_FILE_LIMIT, VIDEO_EXT

TARGET = 48 * 1024 * 1024   # 한도(50MB)보다 살짝 작게 — 컨테이너 오버헤드 여유
AUDIO_KBPS = 96
MIN_VIDEO_KBPS = 150


def video_kbps(duration_s: float, limit_bytes: int = TARGET, audio_kbps: int = AUDIO_KBPS) -> int:
    """목표 용량에 맞는 영상 비트레이트(kbps). 너무 낮아지지 않게 하한을 둔다."""
    total_kbps = limit_bytes * 8 / 1000 / max(duration_s, 1)
    return max(int(total_kbps * 0.95) - audio_kbps, MIN_VIDEO_KBPS)


def shrink_cmd(src: Path, dst: Path, kbps: int) -> list[str]:
    return [
        "ffmpeg", "-y", "-loglevel", "error",
        "-i", str(src),
        "-c:v", "libx264", "-preset", "veryfast",
        "-b:v", f"{kbps}k", "-maxrate", f"{kbps}k", "-bufsize", f"{kbps * 2}k",
        "-vf", "scale='min(1080,iw)':-2",
        "-c:a", "aac", "-b:a", f"{AUDIO_KBPS}k",
        "-movflags", "+faststart",
        str(dst),
    ]


def duration(path: Path) -> float | None:
    try:
        out = subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration",
             "-of", "default=nw=1:nk=1", str(path)],
            capture_output=True, text=True, timeout=60,
        ).stdout.strip()
        return float(out)
    except (OSError, ValueError, subprocess.SubprocessError):
        return None


def shrink_video(src: Path, limit: int = TELEGRAM_FILE_LIMIT) -> Path | None:
    """limit 이하로 줄인 사본 경로. 실패하면 None (ffmpeg 없음 등)."""
    src = Path(src)
    dst = src.parent / "_phone" / (src.stem + ".mp4")
    if dst.exists() and dst.stat().st_size <= limit:
        return dst
    secs = duration(src)
    if not secs:
        return None
    dst.parent.mkdir(exist_ok=True)
    target = int(limit * 0.96)
    for _ in range(3):  # 한 번에 안 맞으면 비트레이트를 낮춰 재시도
        try:
            subprocess.run(shrink_cmd(src, dst, video_kbps(secs, target)),
                           check=True, capture_output=True, timeout=1800)
        except (OSError, subprocess.SubprocessError):
            dst.unlink(missing_ok=True)
            return None
        if dst.stat().st_size <= limit:
            return dst
        target = int(target * 0.85)
    dst.unlink(missing_ok=True)
    return None


def phone_ready(
    files: list[Path],
    limit: int = TELEGRAM_FILE_LIMIT,
    shrink: Callable[[Path, int], Path | None] = shrink_video,
) -> list[Path]:
    """폰으로 보낼 파일 목록: 한도를 넘는 영상은 압축본으로 바꾼다."""
    out = []
    for f in files:
        if f.suffix.lower() in VIDEO_EXT and f.stat().st_size > limit:
            out.append(shrink(f, limit) or f)
        else:
            out.append(f)
    return out
