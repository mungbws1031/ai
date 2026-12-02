"""피드세이버 텔레그램 봇 — 인스타/스레드 링크를 보내면 사진·영상 앨범으로 답장한다.

실행:  python bot.py
설정:  같은 폴더의 .env (config.example.env 참고)
"""
import asyncio
import logging
import os
from pathlib import Path

from telegram import InputMediaDocument, InputMediaPhoto, InputMediaVideo, Message, Update
from telegram.ext import Application, ContextTypes, MessageHandler, filters

from feedsaver.core import TELEGRAM_FILE_LIMIT, extract_link, is_allowed_user, parse_url, plan_sends, post_dir
from feedsaver.shrink import phone_ready
from feedsaver.downloader import download
from feedsaver.threads import download_threads


def as_media(kind: str, fh, name: str):
    if kind == "photo":
        return InputMediaPhoto(fh, filename=name)
    if kind == "video":
        return InputMediaVideo(fh, filename=name, supports_streaming=True)
    return InputMediaDocument(fh, filename=name)


async def send_one(msg: Message, kind: str, fh, name: str) -> None:
    if kind == "photo":
        await msg.reply_photo(fh, filename=name)
    elif kind == "video":
        await msg.reply_video(fh, filename=name, supports_streaming=True)
    else:
        await msg.reply_document(fh, filename=name)


def load_env(path: Path) -> None:
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip())


load_env(Path(__file__).with_name(".env"))
TOKEN = os.environ.get("TELEGRAM_BOT_TOKEN", "")
ALLOWED = os.environ.get("ALLOWED_USER_IDS", "")
BROWSER = os.environ.get("COOKIE_BROWSER", "chrome")
SAVE_DIR = Path(os.path.expanduser(os.environ.get("SAVE_DIR", "~/FeedSaver")))
SEND_MODE = os.environ.get("SEND_MODE", "album")  # album(갤러리 저장 편함) / file(원본 파일)

logging.basicConfig(format="%(asctime)s %(levelname)s %(message)s", level=logging.INFO)
log = logging.getLogger("feedsaver")


async def on_message(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    msg = update.effective_message
    user = update.effective_user
    if not msg or not user:
        return
    if not is_allowed_user(user.id, ALLOWED):
        log.warning("허용되지 않은 사용자 %s (%s)", user.id, user.username)
        if not ALLOWED:
            await msg.reply_text(f"설정이 필요해요. .env 의 ALLOWED_USER_IDS 에 {user.id} 를 넣고 봇을 다시 켜세요.")
        return

    text = msg.text or msg.caption or ""
    post = parse_url(text)
    if not post:
        await msg.reply_text("인스타그램 게시물·릴스, 스레드 게시물 링크만 받을 수 있어요.")
        return

    status = await msg.reply_text("⏳ 받는 중…")
    folder = post_dir(SAVE_DIR, post)
    link = extract_link(text)
    if post[0] == "threads":
        result = await asyncio.to_thread(download_threads, link, post[2], folder, BROWSER)
    else:
        result = await asyncio.to_thread(download, link, folder, BROWSER)

    if result.error:
        await status.edit_text(f"❌ {result.error}")
        return

    # 링크와 함께 '원본'이라고 쓰면 그 게시물만 원본 파일로
    mode = "file" if "원본" in text else SEND_MODE
    files = result.files
    if mode != "none" and any(f.stat().st_size > TELEGRAM_FILE_LIMIT for f in files):
        await status.edit_text("🎬 영상이 50MB가 넘어 폰으로 보낼 수 있게 줄이는 중… (몇 분 걸릴 수 있어요)")
        files = await asyncio.to_thread(phone_ready, files)  # 원본은 그대로 저장
    groups, too_big = plan_sends(files, mode)
    head = "이미 받아 둔 게시물이에요." if result.cached else "✅ 받았어요"
    where = f" — {folder}" if mode == "none" else ""
    await status.edit_text(f"{head} ({len(result.files)}개){where}")

    for group in groups:
        handles = [f.open("rb") for _, f in group]
        try:
            if len(group) == 1:
                await send_one(msg, group[0][0], handles[0], group[0][1].name)
            else:
                await msg.reply_media_group(
                    [as_media(kind, h, f.name) for (kind, f), h in zip(group, handles)]
                )
        finally:
            for h in handles:
                h.close()

    if too_big:
        names = ", ".join(f.name for f in too_big)
        await msg.reply_text(f"줄여도 50MB가 넘어 폰으로는 못 보냈어요 (저장 폴더에는 있어요): {names}")


def main() -> None:
    if not TOKEN:
        raise SystemExit("TELEGRAM_BOT_TOKEN 이 없어요. config.example.env 를 .env 로 복사해 채우세요.")
    SAVE_DIR.mkdir(parents=True, exist_ok=True)
    app = Application.builder().token(TOKEN).build()
    app.add_handler(MessageHandler(filters.TEXT | filters.CAPTION, on_message))
    log.info("피드세이버 시작 — 저장 위치 %s, 쿠키 브라우저 %s", SAVE_DIR, BROWSER)
    app.run_polling()


if __name__ == "__main__":
    main()
