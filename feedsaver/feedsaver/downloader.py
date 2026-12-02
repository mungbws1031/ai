"""gallery-dl / yt-dlp 실행. 사진·캐러셀은 gallery-dl, 실패하면 yt-dlp로 한 번 더."""
import subprocess
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable

from .core import existing_media, explain_error

Runner = Callable[[list[str]], tuple[int, str]]


@dataclass
class Result:
    files: list[Path] = field(default_factory=list)
    cached: bool = False
    error: str | None = None


def cookie_args(browser: str) -> list[str]:
    """'chrome' 같은 브라우저 이름, 또는 'file:/경로/cookies.txt' (안드로이드용)."""
    if browser.startswith("file:"):
        return ["--cookies", browser[len("file:"):]]
    return ["--cookies-from-browser", browser]


def gallery_dl_cmd(url: str, dest: Path, browser: str) -> list[str]:
    return [
        "gallery-dl",
        *cookie_args(browser),
        "-D", str(dest),
        "--write-metadata",          # 캡션·날짜가 담긴 .json 함께 저장
        "--sleep-request", "1-3",    # 천천히 요청 (계정 보호)
        url,
    ]


def ytdlp_cmd(url: str, dest: Path, browser: str) -> list[str]:
    return [
        "yt-dlp",
        *cookie_args(browser),
        "-P", str(dest),
        "-f", "bv*+ba/b",            # 최고 화질 영상 + 소리
        "--write-info-json",
        "--no-playlist",
        url,
    ]


def _run(cmd: list[str]) -> tuple[int, str]:
    try:
        p = subprocess.run(cmd, capture_output=True, text=True, timeout=300)
    except FileNotFoundError:
        return (127, f"{cmd[0]} 프로그램이 설치되어 있지 않아요 (pip install -r requirements.txt)")
    except subprocess.TimeoutExpired:
        return (124, "5분 안에 끝나지 않아 중단했어요")
    return (p.returncode, p.stderr + p.stdout)


def download(url: str, dest: Path, browser: str, run: Runner = _run) -> Result:
    dest = Path(dest)
    cached = existing_media(dest)
    if cached:
        return Result(files=cached, cached=True)

    dest.mkdir(parents=True, exist_ok=True)
    first_err = None
    for build in (gallery_dl_cmd, ytdlp_cmd):
        code, output = run(build(url, dest, browser))
        files = existing_media(dest)
        if files:
            return Result(files=files)
        if first_err is None:
            first_err = output
    return Result(error=explain_error(first_err or ""))
