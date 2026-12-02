import shutil
import subprocess

import pytest

from feedsaver.shrink import video_kbps, shrink_cmd, shrink_video, phone_ready

MB = 1024 * 1024


def test_video_kbps_fits_limit_with_audio():
    v = video_kbps(duration_s=120, limit_bytes=48 * MB, audio_kbps=96)
    total_bits = (v + 96) * 1000 * 120
    assert total_bits <= 48 * MB * 8
    assert v > 2000  # 2분짜리면 화질이 너무 떨어지지 않음


def test_video_kbps_has_floor_for_very_long_videos():
    assert video_kbps(duration_s=60 * 60, limit_bytes=48 * MB) == 150


def test_shrink_cmd_shape(tmp_path):
    cmd = shrink_cmd(tmp_path / "in.mp4", tmp_path / "out.mp4", 2500)
    assert cmd[0] == "ffmpeg"
    assert cmd[cmd.index("-b:v") + 1] == "2500k"
    assert cmd[cmd.index("-maxrate") + 1] == "2500k"
    assert "+faststart" in cmd
    assert cmd[-1] == str(tmp_path / "out.mp4")


def test_phone_ready_keeps_small_files_and_shrinks_big_videos(tmp_path):
    small = tmp_path / "a.mp4"; small.write_bytes(b"x" * 10)
    big = tmp_path / "b.mp4"; big.write_bytes(b"x" * 100)
    photo = tmp_path / "c.jpg"; photo.write_bytes(b"x" * 100)
    shrunk = []

    def fake_shrink(src, limit):
        out = src.parent / "_phone" / src.name
        out.parent.mkdir(exist_ok=True)
        out.write_bytes(b"y" * 10)
        shrunk.append(src.name)
        return out

    result = phone_ready([small, big, photo], limit=50, shrink=fake_shrink)
    assert shrunk == ["b.mp4"]                       # 사진은 압축 대상 아님
    assert result == [small, tmp_path / "_phone" / "b.mp4", photo]


def test_phone_ready_keeps_original_when_shrink_fails(tmp_path):
    big = tmp_path / "b.mp4"; big.write_bytes(b"x" * 100)
    result = phone_ready([big], limit=50, shrink=lambda s, l: None)
    assert result == [big]


# ---------- 실제 ffmpeg로 확인 ----------

needs_ffmpeg = pytest.mark.skipif(not shutil.which("ffmpeg"), reason="ffmpeg 없음")


@needs_ffmpeg
def test_shrink_video_really_fits_under_limit(tmp_path):
    src = tmp_path / "noise.mp4"
    # 압축이 잘 안 되는 노이즈 영상 6초 (고화질로 만들어 일부러 크게)
    subprocess.run([
        "ffmpeg", "-y", "-loglevel", "error",
        "-f", "lavfi", "-i", "nullsrc=s=640x360:d=6,geq=random(1)*255:128:128",
        "-f", "lavfi", "-i", "sine=f=440:d=6",
        "-c:v", "libx264", "-crf", "5", "-preset", "ultrafast",
        "-c:a", "aac", "-shortest", str(src),
    ], check=True)
    limit = 600 * 1024
    assert src.stat().st_size > limit

    out = shrink_video(src, limit)
    assert out is not None
    assert out.parent.name == "_phone"
    assert out.stat().st_size <= limit
    assert src.exists()  # 원본은 그대로
