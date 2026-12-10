# 게임 시간 지킴이 (kidnet) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 부부가 각자 폰 브라우저로 아이 태블릿의 게임 시간·취침 차단을 함께 관리하는 집 PC용 웹앱(데모 모드 기본).

**Architecture:** 순수 로직(`core.py`)이 "각 기기가 지금 막혀야 하는가"를 계산하고, 서버(`server.py`)의 1초 시계 스레드가 그 결과와 실제 적용 상태를 비교해 공유기 어댑터에 block/unblock을 보낸다. 상태는 JSON 파일 하나, 웹앱은 단일 HTML이 2초마다 폴링한다.

**Tech Stack:** Python 3.9+ 표준 라이브러리만(`http.server`, `json`, `threading`, `unittest`, `hashlib`, `secrets`), 바닐라 HTML/CSS/JS. Playwright(사전 설치본)로 화면 점검.

**Spec:** `docs/superpowers/specs/2026-12-02-kidnet-game-time-design.md`

## Global Constraints

- 외부 패키지 설치 금지(서버·웹 모두). 웹은 CDN도 쓰지 않음.
- 모든 화면 문구는 한국어. 터치 영역 최소 48px, 모바일 우선, 아이폰 사파리 동작.
- 기본 공유기 어댑터는 `demo`(실제 차단 없음, 로그만).
- 공유기 명령 실패 시 상태를 "적용됨"으로 표시하지 않는다 — 카드에 빨간 경고.
- 모든 API는 가족 PIN 토큰 필요(정적 파일·`/api/login` 제외).
- 하단 고정 문구: "LTE/5G 데이터는 막을 수 없어요".
- 한 집에 서버는 한 대(윈도우 PC)만.

## Review Focus

1. 서버가 꺼져 있다 켜졌을 때(밤사이 재부팅) — 날짜가 바뀌었으면 자정 리셋이 적용되고, 취침 시간이면 즉시 차단돼야 한다. → Task 1 `test_restart_after_midnight_resets`, Task 3 `test_reconcile_on_startup`.
2. 취침 구간이 자정을 넘음(22:00~07:00) 및 넘지 않음(13:00~14:00) 둘 다. → Task 1 `test_bedtime_wraps_midnight`, `test_bedtime_same_day`.
3. 두 부모가 거의 동시에 버튼 누름 — 상태 파일이 깨지지 않고 둘 다 반영. → Task 3 `test_concurrent_actions` (락 + 원자적 저장).
4. 공유기 명령 실패 — 다음 틱에 재시도하고, 실패 중엔 `router_error`가 API 응답에 실림. → Task 3 `test_router_failure_flagged_and_retried`.
5. 잘못된 입력(MAC 형식, 분 음수, 시각 "25:00") — 400 응답, 상태 불변. → Task 3 `test_invalid_settings_rejected`.

---

## File Structure

```
kidnet/
  README.md              설치·실행·자동 시작(윈도우/맥)·Tailscale·스크린타임 안내
  start-windows.bat      python server.py 실행
  core.py                순수 시간 규칙 (I/O 없음)
  storage.py             state.json 로드/원자적 저장
  routers/__init__.py    get_router(config) 팩토리
  routers/demo.py        DemoRouter
  routers/openwrt.py     OpenWrtRouter (실기기 미검증 표시)
  server.py              HTTP + API + 인증 + 시계 스레드
  web/index.html         단일 파일 웹앱
  web/manifest.webmanifest, web/icon.svg
  tests/test_core.py, tests/test_server.py
```
`kidnet/data/`는 실행 시 생성, `.gitignore`에 추가.

---

### Task 1: 시간 규칙 엔진 (`core.py`)

**Files:** Create `kidnet/core.py`, `kidnet/tests/test_core.py`

**Interfaces:**
- Produces (모든 시각은 naive local `datetime`, 상태는 plain dict — JSON 직렬화 가능):
  - `new_child(name: str) -> dict` — 기본값 `weekday_min=60, weekend_min=120, bed_start="22:00", bed_end="07:00", devices=[]`, `id`=`secrets.token_hex(4)`, `today=None`.
  - 기기: `{"mac": "AA:BB:CC:DD:EE:FF", "name": str, "game_only": bool}`.
  - `today` dict: `{"date": "YYYY-MM-DD", "used_sec": int, "extra_sec": int, "mode": "open"|"game"|"homework"|"blocked", "homework_until": iso|None, "override": bool, "weekend_today": bool}`.
  - `roll_day(child, now) -> None` — `today` 없거나 날짜 다르면 새 `today`(mode `open`, 나머지 0/False/None).
  - `quota_sec(child) -> int` — 토·일 또는 `weekend_today`면 weekend_min, 아니면 weekday_min, ×60.
  - `remaining_sec(child) -> int` — `max(0, quota + extra - used)`.
  - `in_bedtime(child, now) -> bool` — 자정 넘김 구간 지원, 시작 포함·끝 제외.
  - `status(child, now) -> str` — 우선순위: `bedtime`(취침이고 override 아님) > `blocked` > `homework` > `game` > `open`.
  - `tick(child, now, dt_sec: int) -> None` — `roll_day` 후: status가 `game`이면 `used_sec += dt_sec`, 남은 0이면 mode `blocked`; `homework`이고 `now >= homework_until`이면 mode `blocked`; 취침 진입 시 mode가 `game`이면 `open`으로(카운트 정지).
  - 액션(모두 `roll_day` 먼저): `start_game(child, now)` (남은>0일 때만 mode `game`, 아니면 `ValueError`), `stop_now(child, now)` (mode `blocked`), `reopen(child, now)` (mode `open`), `add_30(child, now)` (`extra_sec += 1800`, `override=True` if 취침 또는 남은 0, mode `game`), `homework_30(child, now)` (mode `homework`, `homework_until=now+30분`), `set_weekend_today(child, now, on: bool)`.
  - `desired_blocks(state: dict, now) -> dict[str, bool]` — 모든 아이의 모든 기기 mac → 막아야 하면 True. 규칙: status ∈ {bedtime, blocked} → True; `game_only` 기기는 status == `game`일 때만 False; 그 외 기기는 False.

- [ ] **Step 1: 실패하는 테스트 작성** (`unittest`, 고정 날짜 2026-12-07 월요일 사용)
  - `test_new_day_full_quota`: 월요일 10:00 → `remaining_sec == 3600`; 토요일 → 7200.
  - `test_game_counts_down_and_blocks_at_zero`: start_game 후 tick 3600초(60회 60초) → status `blocked`, 태블릿 mac True.
  - `test_open_mode_does_not_count`: open 상태 tick 600초 → used 0, 태블릿 False, game_only 기기 True.
  - `test_stop_now_keeps_remaining`: 게임 600초 후 stop_now → remaining 3000, status blocked; start_game → game.
  - `test_add_30_during_bedtime_overrides`: 22:30 status `bedtime` → add_30 → status `game`, 태블릿 False.
  - `test_add_30_when_zero_unblocks`: 다 쓴 뒤 add_30 → remaining 1800, status game.
  - `test_homework_does_not_consume_and_expires`: 다 쓴 뒤 homework_30 → 태블릿 False, used 불변; 30분 tick 뒤 blocked.
  - `test_bedtime_wraps_midnight`: 22:00 True, 06:59 True, 07:00 False, 21:59 False.
  - `test_bedtime_same_day`: bed 13:00~14:00 → 13:30 True, 14:00 False.
  - `test_bedtime_stops_game_count`: 21:50 start_game, tick 20분 → used 600(22:00까지만).
  - `test_restart_after_midnight_resets`: 어제 날짜 today(used 3600, override True)에 오늘 10:00 tick → used 0, override False, mode open.
  - `test_weekend_toggle`: 월요일 set_weekend_today(True) → remaining 7200; 다음날 roll → False.
  - `test_start_game_with_zero_raises`.
- [ ] **Step 2:** `cd kidnet && python -m unittest tests.test_core -v` → FAIL(ImportError)
- [ ] **Step 3:** `core.py`에 위 함수 구현.
- [ ] **Step 4:** 같은 명령 → 전부 PASS
- [ ] **Step 5:** `git add kidnet/core.py kidnet/tests/test_core.py && git commit -m "feat(kidnet): 게임 시간 규칙 엔진"`

### Task 2: 저장소 + 공유기 어댑터

**Files:** Create `kidnet/storage.py`, `kidnet/routers/__init__.py`, `kidnet/routers/demo.py`, `kidnet/routers/openwrt.py`; test 추가 `kidnet/tests/test_server.py`(이 Task의 부분)

**Interfaces:**
- `load_state(path) -> dict` — 없으면 `{"children": [], "router": {"type": "demo"}, "pin_hash": None, "pin_salt": None, "applied": {}}`.
- `save_state(path, state) -> None` — 같은 폴더 임시 파일에 쓰고 `os.replace`.
- 어댑터 공통: `block(mac: str) -> None`, `unblock(mac: str) -> None`, `test() -> str`(성공 메시지); 실패 시 `RouterError(msg)` 발생.
- `get_router(cfg: dict)` — `type` `"demo"` → `DemoRouter(log: list)`, `"openwrt"` → `OpenWrtRouter(host, user, password)`; 그 외 `ValueError`.
- `OpenWrtRouter`: `urllib`로 `http://{host}/cgi-bin/luci/rpc/auth`에서 로그인 후 `uci` RPC로 firewall rule(`name=kidnet_<mac>`, `src=lan, dest=wan, src_mac=<mac>, target=REJECT`) 추가/삭제 + `commit` + `/etc/init.d/firewall reload`. 파일 상단 주석 "실기기 미검증". 단위 테스트는 하지 않음(네트워크 필요).

- [ ] **Step 1:** 테스트: `test_save_load_roundtrip`, `test_save_is_atomic`(저장 후 임시 파일 남지 않음), `test_demo_router_logs`(block → log에 `("block", mac)`), `test_unknown_router_type_raises`.
- [ ] **Step 2:** `python -m unittest tests.test_server -v` → FAIL
- [ ] **Step 3:** 구현.
- [ ] **Step 4:** → PASS
- [ ] **Step 5:** 커밋 `feat(kidnet): 상태 저장소와 공유기 어댑터`

### Task 3: 서버 (API·인증·시계 스레드)

**Files:** Create `kidnet/server.py`, `kidnet/start-windows.bat`; Modify `kidnet/tests/test_server.py`, `.gitignore`(`kidnet/data/`)

**Interfaces:**
- `class App(state_path: str, clock=datetime.now)` — 모든 상태 변경은 `self.lock` 안에서, 변경 후 `save_state`.
  - `reconcile(now) -> None` — `desired_blocks`와 `state["applied"]` 비교, 다른 mac만 block/unblock. 성공하면 applied 갱신, 실패하면 `self.router_error = str(e)` 남기고 applied 유지(다음 틱 재시도). 모두 성공하면 `router_error=None`.
  - `step(dt_sec=1) -> None` — 모든 아이 `tick` 후 `reconcile`. 시계 스레드가 1초마다 호출. 시작 시 1회 `reconcile`.
  - `snapshot(now) -> dict` — `{"children": [{id, name, status, remaining_sec, quota_sec, bed_start, bed_end, weekend_today, override, devices}], "router": {"type", "error"}, "now": iso}`.
- PIN: `pin_hash = sha256(salt + pin)`; 첫 실행에 PIN 없으면 웹에서 설정(`POST /api/setup {pin}` — PIN 미설정일 때만 허용, 숫자 4~8자리). 토큰은 `secrets.token_urlsafe(24)`, 메모리+state에 저장, 헤더 `X-Kidnet-Token`.
- HTTP (`ThreadingHTTPServer`, 기본 포트 8080, `--port` 인자):
  - `GET /` 및 `/web/*` 정적 파일.
  - `GET /api/status` → `{"needs_setup": bool}` (토큰 불필요) 
  - `POST /api/setup`, `POST /api/login {pin}` → `{token}`; 틀리면 401.
  - `GET /api/state` → snapshot.
  - `POST /api/children/{id}/action {action}` — action ∈ `start_game, stop_now, reopen, add_30, homework_30, weekend_on, weekend_off`. 성공 → snapshot, `ValueError` → 400 `{error}`.
  - `POST /api/children` `{name}`; `PUT /api/children/{id}` `{name, weekday_min, weekend_min, bed_start, bed_end, devices}`; `DELETE /api/children/{id}`.
  - `PUT /api/router` `{type, host?, user?, password?}`; `POST /api/router/test` → `{ok, message}`.
  - 검증: MAC `^([0-9A-F]{2}:){5}[0-9A-F]{2}$`(대문자 정규화), 분 0~600 정수, 시각 `HH:MM` 00:00~23:59.
- 실행 시 콘솔에 "엄마·아빠 폰에서 http://<LAN IP>:8080 으로 접속하세요" 출력(LAN IP는 UDP 소켓 트릭).
- `start-windows.bat`: 스크립트 폴더로 `cd` 후 `python server.py` (실패 시 `py server.py`).

- [ ] **Step 1:** 테스트(가짜 시계 주입, 임시 폴더, 실제 서버를 0번 포트로 띄워 `urllib`로 호출):
  - `test_setup_then_login_flow`, `test_api_requires_token`(401).
  - `test_action_start_game_and_snapshot`.
  - `test_reconcile_on_startup`: 22:30에 App 생성 → demo log에 태블릿 block.
  - `test_router_failure_flagged_and_retried`: block에서 예외 내는 가짜 라우터 → snapshot `router.error` 존재, applied 미변경; 라우터 복구 후 step → error None.
  - `test_concurrent_actions`: 스레드 10개가 add_30 동시 호출 → extra_sec == 18000, state.json 정상 JSON.
  - `test_invalid_settings_rejected`: MAC "zz", 분 -5, "25:00" → 각 400, 상태 불변.
- [ ] **Step 2:** → FAIL
- [ ] **Step 3:** 구현.
- [ ] **Step 4:** `python -m unittest discover -s tests -v` → 전부 PASS
- [ ] **Step 5:** 커밋 `feat(kidnet): 서버 API와 시계 스레드`

### Task 4: 웹앱 화면

**Files:** Create `kidnet/web/index.html`, `kidnet/web/manifest.webmanifest`, `kidnet/web/icon.svg`

**Interfaces:** Consumes Task 3 API. 토큰은 `localStorage["kidnet_token"]`(try/catch), 401이면 PIN 화면.

화면:
- PIN 화면(첫 실행이면 "가족 PIN 만들기"), 숫자 키패드 입력.
- 홈: 아이 카드 — 이름, 상태 배지(열림/게임 중/숙제 중/차단됨/취침 중), 남은 시간 큰 숫자(`45분` / 1분 미만은 `초`), 진행 막대, 버튼: [게임 시작]/[지금 끄기](상태에 따라 하나), [+30분], [숙제 30분], [다시 열기](blocked일 때), "오늘은 주말 시간" 토글. 취침 중·0분에서 [+30분]은 `confirm("오늘만 예외로 30분 열까요?")`.
- `router.error` 있으면 상단 빨간 띠 "공유기 명령 실패: …".
- 설정 탭: 아이 추가/수정/삭제(이름, 평일·주말 분, 취침 시각, 기기 목록: 이름·MAC·게임 전용 체크), 공유기 종류(데모/OpenWrt)·연결 테스트, 안내 카드 "태블릿 자체 제한: iPad 스크린 타임 / 안드로이드 패밀리 링크로 게임 앱만 제한하기"(설정 위치 한 줄씩).
- 하단 고정 "LTE/5G 데이터는 막을 수 없어요".
- 2초 폴링, 버튼 누르면 즉시 응답 snapshot으로 다시 그림.
- `<meta name="apple-mobile-web-app-capable" content="yes">`, apple-touch-icon, 다크모드 대응, 시스템 폰트.

- [ ] **Step 1:** 서버 실행(데모, 임시 데이터) 후 Playwright 스크립트(스크래치패드)로 iPhone 13 에뮬레이션: PIN 설정 → 아이 추가(기기 1) → 게임 시작 → 배지 "게임 중" 확인 → 지금 끄기 → "차단됨" 확인 → 스크린샷, 콘솔 오류 0개.
- [ ] **Step 2:** 실패 확인(파일 없음) → 구현 → 스크립트 통과, 스크린샷 육안 점검(시선 순서: 이름→남은 시간→주 버튼).
- [ ] **Step 3:** 커밋 `feat(kidnet): 부모용 웹앱 화면`

### Task 5: 설치 안내·마무리

**Files:** Create `kidnet/README.md`; Modify `AGENTS.md`(앱 목록에 `kidnet/` 한 줄)

README 내용(쉬운 말): ① python.org에서 파이썬 설치("Add to PATH" 체크) ② 폴더 복사 후 `start-windows.bat` 더블클릭 ③ 화면의 주소를 두 폰 사파리/크롬에서 열고 "홈 화면에 추가" ④ 윈도우 자동 시작: `Win+R → shell:startup`에 bat 바로가기 ⑤ 윈도우 절전 끄기 ⑥ 맥 예비 실행(launchd plist 예시) — 두 대 동시 실행 금지 경고 ⑦ 아이 기기 MAC 찾는 법(iPad: 설정>일반>정보>Wi-Fi 주소, "개인 정보 보호 주소" 끄기 필요; 안드로이드: 와이파이 상세>MAC 유형 "기기 MAC") ⑧ 집 밖에서: Tailscale ⑨ 공유기 연결 현황(데모 / OpenWrt 미검증 / 그 외는 모델 알려주면 추가) ⑩ 한계(LTE, 몰래 게임 → 스크린 타임 병행).

- [ ] **Step 1:** 작성, 전체 테스트 재실행 PASS 확인.
- [ ] **Step 2:** 커밋·푸시 `docs(kidnet): 설치 안내`
