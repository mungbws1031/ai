# 피드세이버 (FeedSaver) — 개인용

인스타그램 게시물·릴스, 스레드 게시물 링크를 텔레그램 봇에 공유하면, 집 PC가 원본 사진·영상을 받아
**PC 폴더에 저장하고 폰으로도 돌려보내** 주는 나만의 도구. 기획서: [`docs/PRD.md`](docs/PRD.md)

> 개인 감상·보관용. 남의 게시물을 다시 올리거나 상업적으로 쓰지 마세요.
> 링크 하나씩 저장하는 용도로만 — 대량·자동 수집은 계정 제재 위험이 있어요.

## 지원 범위 (2026-12 기준)

| 링크 | 상태 |
|---|---|
| 인스타 게시물 `/p/…`, 릴스 `/reel/…`, 캐러셀 | ✅ gallery-dl |
| 스레드 `threads.net` / `threads.com` (사진·영상·캐러셀) | ✅ 자체 파서 (`feedsaver/threads.py`) — 페이지 속 데이터에서 원본 주소 추출 (실제 페이지로 첫 확인 필요) |

> 📱 **안드로이드 앱(추천)** — 공유 → 저장, PC·봇 필요 없음 → [`android/README.md`](android/README.md)
>
> 텔레그램 봇을 폰(Termux)에서 돌리는 방법 → [`docs/ANDROID.md`](docs/ANDROID.md)

## 설치 (PC 또는 맥, 처음 한 번)

1. **Python 3.10+** 설치 (python.org). 영상 합치기용 **ffmpeg**도 설치
   - 맥: `brew install ffmpeg` / 윈도우: `winget install ffmpeg`
2. 이 폴더에서:
   ```bash
   python -m venv .venv
   # 맥:  source .venv/bin/activate     윈도우:  .venv\Scripts\activate
   pip install -r requirements.txt
   ```
3. **봇 만들기**: 텔레그램에서 `@BotFather` → `/newbot` → 받은 토큰 복사
4. `config.example.env`를 `.env`로 복사하고 토큰과 브라우저 이름 입력
5. PC 브라우저(위에서 적은 것)에서 **인스타그램과 스레드에 로그인**해 두기 — 부계정 권장
6. 실행: `python bot.py`
7. 텔레그램에서 내 봇에 아무 말이나 보내면 **내 ID**를 알려 줌 → `.env`의 `ALLOWED_USER_IDS`에 넣고 봇 재시작

> 윈도우 + 크롬은 크롬이 켜져 있으면 쿠키를 못 읽는 경우가 있어요. 그럴 땐 `COOKIE_BROWSER=firefox`로 바꾸고 파이어폭스로 로그인해 두는 게 가장 확실해요.

## 사용 (폰)

인스타/스레드 앱 → 게시물 `공유` → `텔레그램` → 내 봇 → 잠시 뒤 **사진·영상 앨범**이 답장으로 와요.

- **갤러리에 저장**: 앨범을 길게 누르거나 `⋮` → `갤러리에 저장`(안드로이드) / `저장`(아이폰)
- **원본 파일로 받고 싶을 때**: 공유할 때 메시지 칸에 `원본`이라고 같이 쓰기. 항상 원본으로 받으려면 `.env`의 `SEND_MODE=file`
- 인스타·스레드 사진은 최대 1440px이라 앨범으로 받아도 크기는 그대로예요(텔레그램 사진 한도 2560px). 영상은 재압축 없이 그대로 와요.
- 50MB가 넘는 영상은 ffmpeg로 **자동으로 줄여서** 보내요(텔레그램 봇 한도). 원본은 저장 폴더에 그대로 남아요.
- 같은 링크를 다시 보내면 새로 받지 않고 저장된 파일을 보내요.

PC에는 `~/FeedSaver/{instagram|threads}/{계정}/{게시물ID}/`에 원본과 캡션이 쌓여요.

> 봇은 **PC가 켜져 있을 때만** 답해요. 꺼져 있을 때 보낸 링크는 PC를 켜면 그때 처리돼요(텔레그램이 보관).

## PC 켤 때 자동 실행

- **맥**: `launchd` — `~/Library/LaunchAgents/feedsaver.plist`에 `.venv/bin/python bot.py` 등록
- **윈도우**: 작업 스케줄러 → "로그온할 때" → 프로그램 `.venv\Scripts\pythonw.exe`, 인수 `bot.py`, 시작 위치 이 폴더

## 고장 났을 때

인스타 구조가 바뀌면 가장 먼저: `pip install -U gallery-dl yt-dlp`

스레드가 안 되면 `feedsaver/threads.py`의 파서를 고쳐야 해요. 실패한 게시물 페이지를 브라우저에서 `다른 이름으로 저장`(HTML)해서 주면 그걸로 테스트를 추가해 고칠 수 있어요.

## 테스트

```bash
pip install pytest && python -m pytest -q
```
