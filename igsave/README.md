# igsave (짤저장)

폰에서 인스타그램(사진·릴스·영상)과 스레드(짤) **공개 게시물** 링크를 붙여넣어 저장하는 PWA. 개인 소장용입니다. 저작권은 원작자에게 있으니 재배포하지 마세요.

## 쓰는 법
1. 배포(또는 로컬 서버) 주소를 폰 브라우저로 열고 **홈 화면에 추가**합니다.
2. 링크를 붙여넣고 **가져오기** → 미리보기에서 **저장** 또는 **전체 저장**.
3. 홈 화면에 추가한 뒤에는 인스타/스레드의 **공유 → 짤저장**으로 바로 보낼 수 있어요(안드로이드 Chrome 기준. iOS는 공유 대상 등록을 지원하지 않아 붙여넣기로 쓰세요).

## 스레드 글 텍스트
스레드(threads.net/.com) 링크를 넣으면 사진·영상과 함께 **게시물 글**도 텍스트 카드로 보여주고 "텍스트 복사" 버튼을 줍니다. 글만 있는 게시물도 됩니다.
- 글은 페이지의 `og:description` 메타에서 가져와요. 길면 잘릴 수 있고, 스레드가 서버 접근을 막으면 글은 없이 미디어만 나옵니다.
- 인스타그램 링크에는 적용되지 않아요.

## 유튜브
유튜브(youtube.com / youtu.be / shorts) 공개 영상 링크도 저장돼요. 오디오가 합쳐진 mp4 한 파일(보통 360p~720p)만 받습니다. 고화질(1080p+)은 영상·음성이 따로라 지원하지 않아요. 재생목록은 한 개만 처리해요.
- 저작권·유튜브 약관을 지켜 **내 영상이나 저장이 허용된 영상**에만 쓰세요.
- 유튜브는 클라우드 IP에 "봇이 아닌지 확인" 차단을 자주 걸어서 Vercel에서는 실패할 수 있어요(차단 메시지가 뜹니다). 영상 주소가 요청 IP에 묶여 있어 다운로드도 실패할 수 있으니, 안정적으로 쓰려면 집 PC의 `python server.py`를 쓰세요.
- Vercel의 4.5MB 응답 제한 때문에 유튜브 영상은 대부분 Vercel에서 받을 수 없습니다.

## Windows 집 PC에서 실행
1. Python 3.10+ 설치(설치 시 "Add Python to PATH" 체크) 후 이 폴더에서 `start-windows.bat` 더블클릭. (처음 실행 땐 패키지를 설치하고, 이후엔 yt-dlp도 자동 업데이트)
2. 폰(같은 와이파이)에서 `http://PC의IP:8000` (PC IP는 `ipconfig`). 방화벽 창이 뜨면 "개인 네트워크" 허용.
3. 밖에서 쓰려면 PC와 폰에 Tailscale 설치 후 Tailscale 주소로 접속.

### https로 쓰기 (Tailscale Serve)
PWA 설치·공유 시트는 https에서만 동작해요. 한 번만 설정: Tailscale 관리 콘솔(login.tailscale.com/admin/dns)에서 **MagicDNS**와 **HTTPS Certificates**를 켜세요. 이후 `start-windows-https.bat`을 실행하면 `tailscale serve --bg 8000`으로 `https://PC이름.tailnet.ts.net` 주소가 생깁니다(내 Tailscale 기기끼리만 접속, 인터넷 공개 아님). 끄려면 `tailscale serve reset`.

### 윈도우 시작 시 자동 실행
`install-autostart-windows.bat` 더블클릭 → 시작 프로그램에 바로가기가 생겨 로그인 후 25초 뒤(네트워크·Tailscale 준비 대기) 최소화 창으로 서버가 켜져요. 해제는 `remove-autostart-windows.bat`. 전원 설정에서 절전 안 함으로 두세요.

## 구조
- `index.html`, `manifest.webmanifest`, `sw.js`, `icon.svg`: 폰용 PWA
- `api/resolve.py`: 링크 → 미디어 목록 (gallery-dl, 실패 시 yt-dlp)
- `api/download.py`: 인스타/페이스북 CDN 파일만 받아 첨부파일로 내려줌
- `api/core.py`, `validate.py`, `resolver.py`: 공통 로직(도메인 허용 목록 등)
- `server.py`: 집 PC/서버용 로컬 서버(같은 API + 정적 파일)

## 실행
```bash
pip install -r requirements.txt pytest
python -m pytest tests -v        # 테스트
python server.py 8000            # 로컬 서버
```

## 배포 방식과 한계
- **Vercel**: `igsave/`를 프로젝트 루트로 배포. 단 **서버리스 응답이 약 4.5MB로 제한**돼서 큰 영상 저장은 실패할 수 있어요. 사진은 대부분 문제없습니다.
- **집 PC/서버**: `python server.py`로 돌리면 용량 제한이 없고, 클라우드보다 인스타 차단도 덜 받아요. 밖에서 쓰려면 Tailscale/Cloudflare Tunnel 등으로 연결하세요.
- 인스타그램은 클라우드 서버 IP를 자주 막습니다. 화면에 "인스타가 서버 접근을 막았어요"가 뜨면 그 경우입니다.
- 영상 미리보기는 서버가 부분 요청(Range)을 지원하지 않아 iPhone에서 재생이 안 될 수 있어요. 저장은 정상 동작합니다. 파일 하나는 100MB까지만 받아요.
- 비공개 계정, 로그인이 필요한 게시물, 스토리는 지원하지 않아요.
