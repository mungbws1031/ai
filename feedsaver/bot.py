"""피드세이버 텔레그램 봇 — 인스타/스레드 링크를 보내면 원본 파일로 답장한다.

실행:  python bot.py
설정:  같은 폴더의 .env (config.example.env 참고)
"""
import asyncio
import logging
import os
from pathlib import Path

from telegram import InputMediaDocument, Update
from telegram.ext import Application, ContextTypes, MessageHandler, filters

from feedsaver.core import extract_link, is_allowed_user, parse_url, post_dir
from feedsaver.downloader import download
from feedsaver.threads import download_threads

TELEGRAM_LIMIT = 50 * 1024 * 1024  # 봇이 올릴 수 있는 파일 크기 한도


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

    sendable = [f for f in result.files if f.stat().st_size <= TELEGRAM_LIMIT]
    too_big = [f for f in result.files if f.stat().st_size > TELEGRAM_LIMIT]
    head = "이미 받아 둔 게시물이에요." if result.cached else "✅ 저장 완료"
    await status.edit_text(f"{head} {len(result.files)}개 → {folder}")

    for i in range(0, len(sendable), 10):  # 텔레그램 묶음 전송은 최대 10개
        group = sendable[i:i + 10]
        if len(group) == 1:
            with group[0].open("rb") as fh:
                await msg.reply_document(fh, filename=group[0].name)
        else:
            handles = [f.open("rb") for f in group]
            try:
                await msg.reply_media_group(
                    [InputMediaDocument(h, filename=f.name) for h, f in zip(handles, group)]
                )
            finally:
                for h in handles:
                    h.close()

    if too_big:
        names = ", ".join(f.name for f in too_big)
        await msg.reply_text(f"50MB가 넘어 폰으로는 못 보냈어요 (PC에는 저장됨): {names}")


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
