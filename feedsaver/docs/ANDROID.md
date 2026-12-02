# 안드로이드 폰에서 바로 돌리기 (PC 없이)

폰 안에서 봇을 돌리면 PC를 켜 둘 필요가 없어요. **Termux**(안드로이드용 리눅스 터미널 앱)를 씁니다.

```
인스타/스레드 앱 ─공유─▶ 텔레그램 내 봇 ─▶ (같은 폰의 Termux에서 봇 실행)
                                          └▶ 사진·영상이 앨범으로 답장 / 갤러리 폴더에 저장
```

## 1. 설치 (처음 한 번, 15분)

1. **Termux 설치 — F-Droid 버전으로** (플레이스토어 버전은 오래돼서 설치가 안 될 수 있어요)
   - f-droid.org 에서 F-Droid 설치 → `Termux` 설치
   - 자동 실행까지 원하면 `Termux:Boot` 도 함께 설치
2. Termux를 열고 한 줄씩 입력:
   ```bash
   pkg update -y
   pkg install -y python ffmpeg
   termux-setup-storage          # '허용' 누르기 → 폰 사진 폴더 접근
   ```
3. `feedsaver` 폴더를 폰으로 옮기기 (PC에서 USB로 `Download` 폴더에 복사했다면):
   ```bash
   cp -r ~/storage/downloads/feedsaver ~/feedsaver
   cd ~/feedsaver
   pip install -r requirements.txt
   ```

## 2. 로그인 정보(cookies.txt) 준비

폰의 Termux는 크롬 로그인 정보를 읽을 수 없어서, **쿠키 파일을 한 번 내보내** 줘야 해요.

- **방법 A (PC에서)**: 크롬/파이어폭스에 `Get cookies.txt LOCALLY` 확장 설치 → instagram.com 에서 내보내기, threads.com 에서 내보내기 → 두 파일을 폰 `Download` 폴더로 복사
- **방법 B (폰만으로)**: 안드로이드용 **파이어폭스**에 같은 확장 설치 → 인스타·스레드 로그인 후 각각 내보내기

그다음 Termux에서 두 파일을 하나로 합쳐요 (파일 이름은 실제 이름에 맞게):
```bash
cat ~/storage/downloads/instagram.com_cookies.txt ~/storage/downloads/threads.com_cookies.txt > ~/feedsaver/cookies.txt
```
> 쿠키 파일은 **비밀번호와 같아요**. 남에게 보내거나 깃허브에 올리지 마세요(`.gitignore`에 넣어 둠).
> 보통 몇 달 유지되고, 봇이 "로그인이 만료됐어요"라고 하면 다시 내보내면 돼요.

## 3. 설정 (`.env`)

```bash
cp config.example.env .env
nano .env        # 저장: Ctrl+O 엔터, 나가기: Ctrl+X
```
```ini
TELEGRAM_BOT_TOKEN=봇파더가_준_토큰
ALLOWED_USER_IDS=
COOKIE_BROWSER=file:/data/data/com.termux/files/home/feedsaver/cookies.txt
SAVE_DIR=~/storage/pictures/FeedSaver
SEND_MODE=album
```
- `SAVE_DIR`을 사진 폴더로 두면 받은 파일이 **갤러리 앱의 FeedSaver 앨범**에도 생겨요.
- 그래서 텔레그램 답장이 필요 없으면 `SEND_MODE=none` (저장만 하고 완료 메시지만 보냄)

## 4. 실행

```bash
cd ~/feedsaver
termux-wake-lock     # 화면 꺼져도 멈추지 않게
python bot.py
```
처음엔 봇에 아무 말이나 보내서 내 ID를 받고 → `.env`의 `ALLOWED_USER_IDS`에 넣은 뒤 다시 실행하세요.

## 5. 꺼지지 않게 / 폰 켜면 자동 실행

- **배터리 최적화 끄기**: 설정 → 애플리케이션 → Termux → 배터리 → **제한 없음**
  (삼성: '절전 예외 앱'에도 추가)
- **자동 실행 (Termux:Boot)**:
  ```bash
  mkdir -p ~/.termux/boot
  cat > ~/.termux/boot/feedsaver.sh <<'EOF'
  #!/data/data/com.termux/files/usr/bin/sh
  termux-wake-lock
  cd ~/feedsaver && python bot.py >> bot.log 2>&1
  EOF
  chmod +x ~/.termux/boot/feedsaver.sh
  ```
  그리고 Termux:Boot 앱을 한 번 열어 두면, 폰 재부팅 후 자동으로 켜져요.

## 알아 두기

- 50MB 넘는 영상은 ffmpeg로 줄여서 보내는데, **폰에서 압축은 몇 분** 걸릴 수 있어요 (원본은 그대로 저장).
- 고장 나면 먼저: `pip install -U gallery-dl yt-dlp`
