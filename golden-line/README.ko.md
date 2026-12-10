# 골든 라인 (The Golden Line)

[English](README.md) · **한국어**

브라우저 탭 안에서 유럽풍 시골을 끝없이 달리는 증기기관차 여행입니다. WebGPU 위의 three.js로
만들었습니다. 해 질 녘 황금빛 시간에 출발해 일몰을 지나 어스름까지 달리며, 밀밭·호수·강·소나무
숲·터널·역마을·거대한 석조 고가교를 지나는 동안 기차의 불이 하나둘 켜집니다. 기차, 땅, 나무, 물,
하늘, 증기, 소리, 인터페이스가 전부 코드로 만들어집니다. 그 뒤에 이미지 파일, 3D 모델, 녹음된
오디오는 하나도 없습니다.

![주행 장면 아홉 컷: 황금빛 들판, 객차, 고가교, 터널 출구, 어스름](media/reel.webp)

*영상에서 뽑은 아홉 컷입니다. `tools/render-video.mjs`가 실행 중인 빌드에서 한 프레임씩 그려 낸
것으로, 합성도 보정도 하지 않았습니다.*

<p align="center">
  <a href="https://starknightt.github.io/golden-line/"><img src="https://img.shields.io/badge/ride_it-live-e9b96b" alt="바로 타 보기"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-e9b96b" alt="MIT 라이선스"></a>
  <a href="https://github.com/StarKnightt/golden-line/stargazers"><img src="https://img.shields.io/github/stars/StarKnightt/golden-line?style=flat&color=e9b96b" alt="GitHub 스타"></a>
</p>

<p align="center">
  <a href="https://buymeacoffee.com/prasenx"><img src="https://raw.githubusercontent.com/StarKnightt/StarKnightt/main/assets/support/bmc-button.png" alt="Buy me a coffee" height="44"></a>&nbsp;&nbsp;<a href="https://github.com/sponsors/StarKnightt"><img src="https://raw.githubusercontent.com/StarKnightt/StarKnightt/main/assets/support/github-sponsor.svg" alt="GitHub에서 후원하기" height="44"></a>
</p>

**바로 타 보기: https://starknightt.github.io/golden-line/**

손 대지 않고 녹화하려면 [`?director=1`](https://starknightt.github.io/golden-line/?director=1)을
붙이세요. 인터페이스 없이 카메라가 알아서 장면을 전환합니다.

**이 작품의 바탕이 된 브리프: [PROMPT.md](PROMPT.md).** 편집하지 않은 원문이며, 제작 중에
추가된 내용도 모두 들어 있습니다.

WebGPU가 필요하므로 데스크톱 GPU가 있는 최신 Chrome이나 Edge를 쓰세요. RTX 4060에서 만들고
측정했습니다. 월드를 깔고 셰이더를 컴파일하는 동안 로딩 화면이 떠 있는데, 그 카드에서 로컬
사본 기준 약 10초 걸립니다. 브라우저는 첫 클릭이나 키 입력 전까지 소리를 막아 둡니다.

## 로컬에서 실행하기

Chrome이나 Edge에서 `index.html`을 여세요. three.js가 함께 묶인 약 1.8MB짜리 독립 실행 단일
파일이라 디스크에서 바로 실행됩니다.

수정하려면:

```
git clone https://github.com/StarKnightt/golden-line.git
cd golden-line
pnpm install
pnpm dev        # 실시간 개발 서버
pnpm build      # index.html을 다시 빌드
```

GitHub Pages는 `master` 브랜치의 루트 `index.html`을 서비스하므로, 다시 빌드한 파일을 푸시하면
변경 사항이 배포됩니다. 페이지가 외부 스크립트나 스타일시트를 참조하면 빌드가 실패합니다.

![창가 자리: 벨벳 안락의자, 차려진 테이블, 스쳐 가는 들판](media/02-window-seat.webp)

## 조작법

| 키 또는 동작 | 기능 |
|---|---|
| **C** | 기관사 운전실 시점. 다시 누르면 드론 시점으로 돌아갑니다. 화면의 작은 안내 문구가 현재 시점을 알려 줍니다 |
| **D** | 디렉터 모드: 인터페이스 없이 몇 초마다 카메라를 전환합니다 |
| **1**~**5** | 드론 추적, 선로 옆, 고가교, 창가 자리, 터널 출구. 다시 누르면 구도를 새로 잡습니다 |
| 드래그, 또는 클릭해 마우스 고정 | 둘러보기(수동 모드) |
| **W** / **S** | 빠르게 / 느리게. 정지부터 시속 130km까지이며, 순항 속도는 65km입니다 |
| **H** 또는 카메라 버튼 | 사진 모드(인터페이스 숨김). 클릭, 탭, H, Esc로 다시 표시합니다 |
| **M** 또는 스피커 버튼 | 소리 켜기/끄기 |
| **?** | 키 안내 다시 보기 |

수동 모드에서는 시각과 날씨, 다음 역과 남은 거리, 속도를 보여 줍니다. 날씨 문구는 화면에 보이는
하늘을 설명할 뿐이고, 그 뒤에 날씨 시뮬레이션은 없습니다. 터치스크린에서는 드래그로 둘러보고 두
버튼을 쓸 수 있지만, 카메라나 속도를 바꾸려면 키보드가 필요합니다.

| URL 옵션 | 효과 |
|---|---|
| `director=1` | 디렉터 모드로 시작 |
| `hud=0` | 인터페이스 없음 |
| `cam=hero` | 미리 잡아 둔 구도로 시작: `hero`, `drone`, `trackside`, `bridge`, `interior`, `tunnel`, `sunset`, `dusk`, `dusk-interior`, `cab`, `dusk-cab` |
| `time=0..1` | 시작 시각: 0은 황금빛 시간(골든 아워), 1은 블루 아워 (기본값 0.1) |
| `dayspeed=2` | 하루가 더 빨리 흐름 |

## 다섯 대의 카메라

브리프에서 가장 중요한 부분으로 꼽은 대목입니다.

| 키 | 카메라 | 동작 |
|---|---|---|
| 1 | 드론 추적 | 기관차 앞쪽 측면을 맴돌며, 땅과 나무가 기차를 가리지 않을 때까지 고도를 올립니다 |
| 2 | 선로 옆 | 전신주 근처 레일 옆에 낮게 자리 잡고, 기관차가 다가오면 화각을 넓히며, 지나갈 때 흔들립니다 |
| 3 | 고가교 | 계곡 곳곳의 시점 36곳을 살펴, 하늘과 연무를 배경으로 기차가 놓이고 교량 경간이 보이는 곳을 고릅니다 |
| 4 | 창가 자리 | 가구가 갖춰진 살롱 객차 안에서 두 가지 구도로, 창밖으로 시골이 미끄러져 지나갑니다 |
| 5 | 터널 출구 | 터널 입구를 지난 거리에 맞춰 움직여 어떤 속도에서도 구도를 유지합니다. 노출이 어둠 속에서 열리고 햇빛 속에서 닫힙니다 |

**C**를 누르면 기관사 시점이 더해집니다. 운전실 앞창은 작은 창 두 개뿐이라, 카메라는 실제
기관사들이 그랬듯 왼쪽으로 몸을 내밀고 보일러를 따라 앞쪽 선로를 바라봅니다. 기관차와 함께
흔들리고 레일 이음매마다 덜컹입니다. 디렉터 모드에서는 이 시점을 쓰지 않습니다.

디렉터 모드는 영화 편집자처럼 일합니다. 다음 컷을 미리 고르고, 그 장소가 다른 구간이면 해당
선로 구간을 미리 불러온 뒤, 준비가 끝나면(늦어도 7초 뒤) 컷을 넘깁니다. 고가교나 터널 출구가 곧
저절로 나타날 참이면 그 순간에 맞춰 컷을 넘깁니다.

![고가교: 안개 낀 계곡 위로 작게 보이는 기차](media/03-bridge-over-the-valley.webp)

## 무엇이 들어 있나

- **약 23,000줄의 JavaScript**가 `src/`의 107개 파일에 나뉘어 있습니다(빈 줄과 주석 제외).
- **끝없는 선로**가 일곱 가지 풍경을 지납니다: 들판, 호수, 소나무 숲, 터널, 고가교, 강, 역마을.
  처음 구간은 손으로 순서를 정했고, 그 뒤로는 시드에 따라 순서를 섞습니다. 모든 터널은 고가교나
  호수로 이어집니다.
- **기차:** 측면 연결봉이 실제로 움직이는 초록색 4-6-0 급행 기관차, 바퀴 여섯 개짜리 탄수차,
  진홍색 객차 다섯 량. 객차 하나에는 가구를 완전히 갖춘 살롱이 있습니다. 나머지 객차의 먼 창은
  가상의 실내를 레이 트레이싱으로 그려 넣습니다.
- **철도:** 자갈 도상, 침목과 레일, 석조 고가교, 아치형 석조 다리와 판형 거더 강 다리, 다듬은
  돌 입구와 벽돌로 안을 댄 터널, 전신선, 울타리와 농가.
- **역마을:** 이름이 자동 생성되며, 마을마다 승강장, 역사, 신호소, 급수탑, 완목 신호기, 건널목,
  가스등, 집, 교회가 있습니다.
- **살아 있는 것들:** 중경의 떼까마귀, 거위, 산비둘기, 그리고 객차 햇살 속에 떠도는 먼지.

## 작동 원리

### 끝없이 이어지는 선로 하나

월드는 시드로 정해지는 장면 조각들의 연속입니다. 웹 워커가 땅을 200m 단위 청크로 만들고, 이
청크들은 기차 앞 2.5km, 뒤 1.1km 범위로 스트리밍됩니다. 워커는 고전적인 인라인 워커라 단일
파일이 여전히 디스크에서 실행됩니다. 부동 원점(floating origin)은 1,024m 단위로 앞으로 건너뛰며,
월드 공간 텍스처 타일이 모두 이 거리를 나누어떨어지게 되어 있어 원점이 옮겨져도 눈에 띄게 움직이는
것이 없습니다.

### GPU 위의 풀과 나무

매 프레임 컴퓨트 패스가 월드에 고정된 후보 셀 약 90,000개로 이루어진 고리 세 개를 돌며, 각 셀
아래에 무엇이 자라는지 읽고 살아남은 것을 간접 드로 목록에 덧붙입니다. 배치가 셀에만 달려 있으므로
아무것도 흔들리지 않고, 카메라 컷의 첫 프레임부터 정확합니다. 나무는 스토리지 버퍼 하나에 담겨
같은 방식으로 컬링되며, 상세·병합·임포스터 단계로 나뉘고 그림자 캐스케이드마다 별도의 그림자
목록을 갖습니다. 임포스터는 로딩 때 가까운 나무를 여덟 방향에서 찍어 둔 것입니다.

### 증기

증기 덩어리는 굴뚝, 실린더 배수 밸브, 안전 밸브에서 월드 공간에 생겨나므로 기차 뒤 공중에 남아
떠 있습니다. 움직임이 나이에 대한 닫힌 식(closed-form)이라, 카메라 컷이 일어나도 7.2초 분량의
이력을 한 번에 다시 만들 수 있습니다. 모두 인스턴싱된 드로 호출 하나로 그립니다. 아틀라스는
로딩 때 GPU에서 레이 마칭으로 만들고 여섯 방향에서 조명합니다. 연기 기둥 전체를 담은 저해상도
맵 두 장(카메라 쪽 하나, 태양 쪽 하나) 덕분에 연기가 한 덩어리처럼 음영을 받고 땅에 그림자를
드리웁니다.

![터널을 빠져나와 햇빛 속으로](media/05-tunnel-exit.webp)

### 빛, 대기, 물

태양 하나가 650m까지 그림자 캐스케이드 네 개를 구동하고, 그 너머 먼 언덕의 긴 그림자는 미리
구워 둡니다. 하늘, 원경 연무, 환경광, 물에 비친 하늘이 모두 같은 대기 함수를 부르므로 먼 땅은
정확히 그 뒤 배경색으로 흐려집니다. 먼 능선은 하늘 자체에 그려 넣었습니다. 화면에는 ACES 톤
매핑, 블룸, 4x MSAA가 적용됩니다. 호수와 강은 머티리얼 하나를 공유합니다. 절반 해상도의 평면 거울
하나를 화면을 가장 많이 차지하는 수면에 쓰고, 나머지 수면은 해석적으로 계산한 하늘을 비춥니다.

### 하루의 시간

골든 아워, 일몰, 어스름, 블루 아워가 키 프레임 트랙 하나로 이어져 있어 태양, 하늘, 연무, 등불이
늘 서로 맞아떨어집니다. 기본 시작점에서 완전히 어두워지기까지 약 7분 30초가 걸립니다. 밤이 한동안
이어지고 나면, 카메라가 터널 안에 있는 동안 시계가 다시 황금빛 시간으로 돌아가고, 기차는 새로운
저녁 속으로 빠져나옵니다.

![들판 위의 일몰](media/07-sunset-in-the-fields.webp)

### 샘플 없는 소리

모든 샘플과 메아리는 로딩 때 워커에서 계산되어 Web Audio로 재생됩니다. 기관차는 동륜이 한 바퀴
돌 때마다 네 번 칙칙 소리를 냅니다. 레일의 덜컹 소리는 차축이 이음매를 지날 때마다 예약됩니다.
화음 기적은 터널에 들어가기 전, 고가교 위에서, 역에 다가갈 때, 그리고 가끔 탁 트인 들판에서
울립니다. 그 주위로 바람 소리, 구르는 소음, 객차의 삐걱임, 시간에 따라 바뀌는 새소리, 해가 지면
귀뚜라미 소리가 깔립니다.

## 성능

RTX 4060, 1920×1080, 헤드리스 Chromium에서 디렉터 모드를 150초 돌린 결과입니다. 2026년 11월
29일 `pnpm perf --seconds 150`으로 측정했습니다. 수치는 프레임 사이 간격(밀리초)이며, 헤드리스
실행은 디스플레이 주사율에 고정되지 않습니다.

| 장면 | 프레임 수 | 중앙값 | 95번째 | 99번째 | 최악 | 20ms 초과 |
|---|---:|---:|---:|---:|---:|---:|
| 드론 추적 | 5,484 | 7.6 | 9.6 | 10.3 | 16.7 | 0 |
| 선로 옆 | 5,201 | 6.2 | 8.2 | 13.2 | 19.6 | 0 |
| 고가교 | 3,906 | 6.9 | 8.5 | 10.2 | 39.2 | 3 |
| 창가 자리 | 4,937 | 6.0 | 8.1 | 13.3 | 21.2 | 1 |
| 터널 출구 | 2,457 | 7.0 | 8.6 | 10.2 | 48.8 | 3 |
| **전체** | **21,985** | **6.8** | **9.0** | **11.9** | **48.8** | **7** |

99번째 백분위수가 60fps에 허용되는 16.7ms 안에 들어옵니다. 34ms를 넘긴 프레임은 세 개였고, 가장
느린 열두 프레임 가운데 카메라 컷에 걸린 것은 없었습니다. GPU 시간은 중앙값 4.9ms, 95번째
백분위수 7.0ms였습니다. 최대 드로 호출 400회, 삼각형 550만 개였고 컷은 18번이었습니다. 골든
아워에서 시작해 초저녁 일몰까지 갔으므로 **어스름 구간은 이 수치에 포함되지 않습니다**.

품질 단계는 없습니다. 유일한 자동 조정은 고해상도(high-DPI) 화면에서 픽셀 수를 2560×1440 분량
쪽으로 줄이는 것이며, 배율 1x 아래로는 내려가지 않습니다.

![어스름, 전조등이 켜진 모습](media/09-dusk-lights.webp)

## 아직 충분하지 않은 점

독립 비평가가 두 차례에 걸쳐 모든 카메라를 실제 사진과 비교했습니다. 두 번째 검토에서 큰 문제 여섯
가지가 나왔습니다. 터널 장면에서 셋(연출, 만화 같은 운전실, 부서져 보이는 석조), 오프닝과 드론
시점에서 둘(빈약한 프레이밍, 평평한 철도 모형 같은 느낌), 그리고 그림자가 보이지 않는 기차였습니다.
마지막 수정 라운드에서 여섯 가지를 모두 손봤습니다. 소유자의 요청으로 그 뒤에는 비평 검토를 하지
않았으므로, 그 수정들은 어느 것도 독립적으로 확인되지 않았습니다.

사진과 비교해 알려진 차이:

- 증기가 더 부드럽고 덜 찢겨 있습니다. 터널 출구에서는 일부가 아치 아래에 별개의 구름처럼 걸려
  있습니다.
- 터널 출구는 하얗게 날아가는 대신 밝은 황금빛으로 터지며, 화면에 태양 원반이 없습니다.
- 기차 그림자는 가장자리가 읽히지만 기관차의 윤곽은 아닙니다. 오프닝에서는 밀밭 위로 긴 그림자
  줄무늬가 두세 개 생깁니다.
- 드론에서 보면 자갈 도상이 매끄럽고 그루터기 줄이 너무 규칙적입니다.
- 운전실을 가까이서 보면 승무원이 마네킹처럼 보입니다.
- 어스름의 객차 창이 멀리서 보면 작고 어두우며, 선로 옆 시점의 하늘이 참고 사진보다 푸릅니다.
- 실시간 주행에서 바퀴와 장식의 가늘고 밝은 선이 반짝일 수 있습니다. 영상은 슈퍼샘플링으로
  렌더링해 이 현상이 줄어듭니다.

Windows의 Chromium에서 만들고 측정했습니다. 모바일 버전은 없습니다.

## 영상

`pnpm video`는 60초짜리 영상 `sonnet-next-train.mp4`를 화면 녹화 없이 주행 자체에서 한 프레임씩
렌더링합니다. 각 그림은 3840×2160으로 그린 뒤 1920×1080으로 줄이며, 그동안 주행과 셰이더는
정확히 1/60초씩 진행합니다. NVENC로 60fps 인코딩합니다. 사운드트랙은 같은 프레임을 바탕으로 실시간
사운드 엔진이 오프라인 렌더링한 뒤 약 -14 LUFS로 음량을 맞춥니다.

같은 실행에서 장면마다 `segments/`에 개별 클립을, `stills/`에 4K 스틸을 씁니다. 영상 파일과
스틸은 저장소에 들어 있지 않습니다. `segments/cut-list.txt`에 컷 시점과, 재인코딩 없이 특정
장면을 빼는 방법이 있습니다. 장면 목록은 `tools/film.json`에 있습니다.

## 도구

캡처·테스트 도구는 헤드리스 Chromium에서 실제 빌드를 구동하며, NVIDIA GPU가 아니면 실행을
거부합니다. Windows용으로 작성되었습니다. 도구용 브라우저는 `pnpm exec playwright install
chromium`으로 한 번 설치하세요.

| 명령 | 기능 |
|---|---|
| `pnpm check` | 고정 카메라에서 스크린샷을 찍어 측정하고 참고 사진과 나란히 `.world-check/`에 둡니다. 사진은 저장소에 없습니다 |
| `pnpm perf --seconds 150` | 디렉터 모드의 장면별 프레임 시간 측정 |
| `pnpm video` | 영상을 렌더링합니다. PATH에 NVENC를 지원하는 ffmpeg가 필요합니다 |
| `node tools/shot.mjs` | 빠른 스크린샷. 콘솔 오류나 WebGPU 경고가 있으면 오류로 종료합니다 |

## 폴더 구조

```
index.html      빌드된 주행 씬, 독립 실행 단일 파일
src/
  main.js       부팅, 프레임 루프, URL 옵션
  world/        끝없는 선로: 배치, 지형, 선로, 마을, 스트리밍 워커
  render/       렌더러와 블룸, 대기, 태양과 그림자, 하루의 시간, 부동 원점
  train/        기관차, 탄수차, 객차, 살롱, 운전실
  structures/   선로, 고가교, 다리, 터널, 역마을, 선로변 시설
  vegetation/   GPU 풀과 밀, 나무와 임포스터, 갈대
  water/        호수, 강, 평면 거울
  effects/      증기, 새, 먼지 입자
  camera/       다섯 카메라, 기관사 운전실, 디렉터
  audio/        합성 사운드트랙
  ui/           조작과 HUD
  capture/      프레임 단위 영상 캡처
  core/         수학, 노이즈, 시드 기반 난수
tools/          캡처, 점검, 시간 측정, 영상 스크립트
media/          이 페이지의 그림들
```

## 에셋 제로

`src/` 어디에도 `TextureLoader`, `GLTFLoader`, `RGBELoader`, `AudioLoader`, `fetch`,
`XMLHttpRequest`, `new Image`, `createImageBitmap`이 없습니다. `media/`의 그림들은 주행의
입력이 아니라 출력입니다.

## 어떻게 만들었나

Claude Sonnet Next가 Claude Code에서 [PROMPT.md](PROMPT.md)의 브리프를 바탕으로 만들었고, 아트
디렉션에는 [world-taste](https://github.com/StarKnightt/world-taste) 스킬을 썼습니다. 월드는
단선 위의 오래된 여객 열차이며, 높고 얇은 구름이 낀 맑은 하늘과 계곡의 연무 아래를 달립니다.
방향은 "골든 아워 철도"였고, 다이얼은 사실감 9, 밀도 8, 생동감 7이었습니다.

브리프는 실제 사진과 비교하는 비평 루프를 최대 다섯 차례 요구했습니다. 소유자의 요청으로 두 차례
뒤에 멈췄고, 결과는 위에 적은 대로입니다.

## 크레디트

[three.js](https://threejs.org)(MIT), Vite, Playwright로 만들었습니다.

참고 사진은 제작 중 로컬 시각 목표로만 썼습니다. 주행에 포함되지 않으며, `refs/`는 커밋하지도
배포하지도 않습니다. 모두 위키미디어 공용에서 가져왔습니다(라이선스 전문:
https://creativecommons.org/licenses/):

| 참고 사진 | 작가 | 라이선스 |
|---|---|---|
| [Jacobite on Glenfinnan Viaduct 4](https://commons.wikimedia.org/wiki/File:Jacobite_on_Glenfinnan_Viaduct_4_20211024.jpg) | Daniel Kraft | CC BY-SA 3.0 |
| [Steam sunset at Peterborough, Nene Valley](https://commons.wikimedia.org/wiki/File:Steam_sunset_at_Peterborough,_Nene_Valley_-_panoramio.jpg) | Roger Carvell | CC BY 3.0 |
| [Jacobite on Glenfinnan Viaduct 1](https://commons.wikimedia.org/wiki/File:Jacobite_on_Glenfinnan_Viaduct_1_20211024.jpg) | Daniel Kraft | CC BY-SA 3.0 |
| [Vintage carriage, 3rd class](https://commons.wikimedia.org/wiki/File:Vintage_carriage,_3rd_class_(7819622068).jpg) | James Petts | CC BY-SA 2.0 |
| [Tunnel Merten 020](https://commons.wikimedia.org/wiki/File:Tunnel_Merten_020.jpg) | Olbertz | CC BY-SA 3.0 |
| [Sunset over Glenfinnan Viaduct](https://commons.wikimedia.org/wiki/File:Sunset_over_Glenfinnan_Viaduct,_Lochaber,_Scotland.JPG) | Tjdenholm | CC BY 4.0 |
| [Harvest Season](https://commons.wikimedia.org/wiki/File:Harvest_Season_(220341233).jpeg) | Christoph Wurst | CC BY-SA 3.0 |
| [Baureihe 35.1097 wieczór](https://commons.wikimedia.org/wiki/File:Baureihe_35.1097_wiecz%C3%B3r.jpg) | "120Hz USB type C HDMI cable cord" | CC0 |
| [60163 Tornado, 22 May 2010](https://commons.wikimedia.org/wiki/File:60163_Tornado,_22_May_2010_(6).jpg) | Paul Downey | CC BY 2.0 |
| [A passenger train crossing Ribblehead Viaduct](https://commons.wikimedia.org/wiki/File:A_passenger_train_crossing_Ribblehead_Viaduct_-_geograph.org.uk_-_2547386.jpg) | John Lucas | CC BY-SA 2.0 |

## 라이선스

MIT. [LICENSE](LICENSE)를 참고하세요.

[Prasenjit Nayak](https://prasen.dev)([@prasenx](https://x.com/prasenx))이 만들었습니다.
