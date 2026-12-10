# 전자혀 M0 — 앱다운 기능(진짜 알림·화면 유지·글꼴 번들) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 앱으로 깔았을 때 요리 타이머·냉장고 알림이 화면이 꺼져 있어도 휴대폰 알림으로 울리고, 요리 중 화면이 꺼지지 않으며, 글꼴이 앱 안에 들어 있어 외부 요청이 없게 한다 — 이 버전(v1.0.0)으로 플레이 비공개 테스트를 시작한다.

**Architecture:** 웹 본체(`cook/index.html`)는 그대로 하나의 파일이다. 앱(Capacitor)일 때만 `window.Capacitor.Plugins`의 LocalNotifications·KeepAwake를 부르고, 웹(PWA)에서는 지금 동작(화면 안 소리·Wake Lock·웹 알림)을 그대로 쓴다. 글꼴은 @fontsource 패키지에서 한 번 뽑아 `cook/fonts/`에 넣고 커밋한다(웹·앱 공통).

**Tech Stack:** 바닐라 JS, Capacitor 8 (`@capacitor/local-notifications@8.3.1`, `@capacitor-community/keep-awake@8.0.1`), @fontsource(개발용), Playwright 테스트(`node --test cook/tests/*.test.js`).

**Spec:** `docs/superpowers/specs/2026-12-10-jeonjahyeo-shorts-recipe-design.md` (5.4 앱다운 기능, 6. M0)

## Global Constraints

- 앱 본체는 `cook/index.html` 하나 + `cook/dishes.js`. 번들러·프레임워크를 들이지 않는다. 플러그인은 `window.Capacitor.Plugins.<이름>`으로만 부른다(기존 `Share`와 같은 방식).
- 네이티브 판단은 기존 `isNative()`(index.html)만 쓴다. 플러그인이 없으면(웹, 옛 앱) 조용히 지금 동작으로 돌아간다 — 오류를 던지지 않는다.
- 모든 플러그인 호출은 try/catch로 감싼다(권한 거부·플러그인 오류가 요리 모드를 깨면 안 됨). 테스트의 `page.__errors`/`pageerror`는 비어 있어야 한다.
- 정확한 알람 권한(SCHEDULE_EXACT_ALARM / USE_EXACT_ALARM)은 쓰지 않는다(플레이 정책 심사 부담). 예약 알림은 `allowWhileIdle: true`.
- 알림 문구(정확히):
  - 타이머: 제목 `⏰ 시간 됐어요!`, 본문 `${dish.name} ${단계번호}단계 — 상태를 보고 다음 단계로`
  - 냉장고: 제목 `🧊 냉장고 — 곧 써야 해요`, 본문 = 지금 `fridgeNotify`의 `msg`
  - 권한 거부 안내(토스트, 한 번만): `알림이 꺼져 있어요. 타이머는 화면을 켜 두면 울려요`
- 알림 ID: 타이머 `7001`, 냉장고 `7002`.
- 커밋 메시지는 `전자혀(cook): …` 꼴, 끝에 세션 고정 줄 2개. 모델 이름을 쓰지 않는다.
- 작업 브랜치 `ccr-f882a2f6-n94vfi`에만 커밋·푸시.

## Review Focus

1. **알림 권한을 거부하거나 창을 닫은 경우**: 타이머는 화면 안에서 그대로 울리고, 안내 토스트는 앱 실행 중 한 번만, 권한 창도 다시 띄우지 않는다. → Task 1 테스트 `권한 거부`.
2. **멈춤·이어서·30초 더·단계 이동을 빠르게 반복**: 예약된 알림은 언제나 지금 끝나는 시각 하나뿐(새로 걸기 전에 항상 취소). → Task 1 테스트 `예약은 하나만`.
3. **요리 모드를 나가거나 맛보기로 넘어감**: 남은 예약 알림이 취소된다(안 그러면 끝난 요리 알림이 나중에 울림). → Task 1 테스트 `나가면 취소`.
4. **앱인데 플러그인이 없는 옛 빌드**: `isNative()`는 참인데 `Plugins.LocalNotifications`/`KeepAwake`가 없어도 오류 없이 웹 방식으로 동작. → Task 1·2 테스트 `플러그인 없음`.
5. **인터넷 없이 첫 실행**: 글꼴이 외부 요청 없이 그려진다. → Task 3 테스트 `외부 글꼴 요청 없음`.

---

### Task 1: 진짜 알림 — 요리 타이머·냉장고

**Files:**
- Modify: `cook/index.html` (`isNative()` 근처에 알림 도우미 추가, `startCookMode`의 `runTimer`·timer 멈춤·`go`·done·`endCookMode`, `fridgeNotify`·`enableFridgeNotif`)
- Modify: `cook/app/package.json`, `cook/app/package-lock.json` (`npm i @capacitor/local-notifications@8.3.1`)
- Modify: `cook/app/android/app/src/main/AndroidManifest.xml` (`<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />`), `cook/app/android/` 의 `npx cap sync android` 결과물(capacitor.settings.gradle, app/capacitor.build.gradle 등)
- Modify: `cook/docs/RELEASE.md` (0번 4단계·9번 첫날 점검에 "처음 타이머를 켜면 알림 허용 창 → 허용 → 화면을 끄고 기다려 알림이 오는지" 추가)
- Create: `cook/tests/native.test.js`

**Interfaces:**
- Produces (index.html 전역):
  - `nativePlugin(name: string): object|null` — `isNative()`이고 `window.Capacitor.Plugins[name]`이 있으면 그것, 아니면 `null`.
  - `ensureNotifPermission(): Promise<boolean>` — 앱 실행 중 결과를 `_notifPerm`(null|true|false)에 기억. `checkPermissions()`의 `display`가 `granted`면 true, `prompt*`면 `requestPermissions()` 한 번, 거부면 false + 토스트(한 번만).
  - `timerAlertSchedule(endAt: number, title: string, body: string): Promise<void>` — 먼저 `timerAlertCancel()`, 권한 있으면 `schedule({notifications:[{id:7001,title,body,schedule:{at:new Date(endAt),allowWhileIdle:true}}]})`.
  - `timerAlertCancel(): Promise<void>` — `cancel({notifications:[{id:7001}]})`. 플러그인 없으면 아무것도 안 함.
  - `TIMER_NOTIF_ID = 7001`, `FRIDGE_NOTIF_ID = 7002`
- Test harness (native.test.js 안): `withNative(fn, {perm = "granted", plugins = ["LocalNotifications","KeepAwake"]} = {})` — `page.addInitScript`로 `window.Capacitor = {isNativePlatform:()=>true, Plugins:{…가짜}}`를 넣고, 각 가짜 플러그인은 호출을 `window.__calls`에 `{p, fn, arg}`로 쌓는다. `checkPermissions`는 `{display: perm}`, `requestPermissions`는 `{display: perm === "prompt" ? "granted" : perm}`. `page.clock.install({time: new Date("2026-12-10T09:00:00")})`를 goto 전에. Task 2가 이 하네스를 재사용한다(파일 끝에서 `module.exports = { withNative }`).

- [ ] **Step 1: Write the failing tests** (`cook/tests/native.test.js`, 요리는 `돼지고기 숙주볶음` 3단계 = 3분 타이머, `senses.test.js`의 `openCook`/`toStep`과 같은 순서로 진입)
  - `타이머를 켜면 끝 시각에 알림을 예약한다`: 타이머 클릭 → `__calls`에 LocalNotifications `schedule` 1번, `notifications[0].id === 7001`, `schedule.at` = 시작 시각 + 180000ms, `title === "⏰ 시간 됐어요!"`, `body === "돼지고기 숙주볶음 3단계 — 상태를 보고 다음 단계로"`, `allowWhileIdle === true`.
  - `예약은 하나만`: 타이머 시작 → `clock.runFor(10000)` → 멈춤 → 이어서 → 다음 단계 순서로 누른다. 모든 `schedule` 바로 앞 호출은 `cancel`(id 7001)이고, 멈춤·다음 단계 뒤에는 `schedule` 없이 `cancel`만 있다. 이어서의 `at` = 이어서 누른 시각 + 170000ms.
  - `나가면 취소`: 타이머 시작 후 `← 만드는 법`(exit) → 마지막 호출이 `cancel` 7001. 마지막 단계에서 `다 했어요! 맛보기` → 마지막 호출이 `cancel`.
  - `권한 거부`: `perm:"denied"` → 타이머 클릭 시 `schedule` 0번, 화면 타이머는 `남음`으로 돈다, 토스트 글 `알림이 꺼져 있어요. 타이머는 화면을 켜 두면 울려요`. 두 번째 타이머 시작 때 `checkPermissions`/`requestPermissions`가 더 불리지 않는다.
  - `플러그인 없음`: `plugins: []` → 타이머 시작·멈춤·다음이 오류 없이 동작(`남음` 보임).
  - `웹에서는 예약하지 않는다`: 가짜 Capacitor 없이(기존 `openApp`) 타이머 시작 → 오류 없음(회귀).
  - `냉장고 알림도 휴대폰 알림으로`: `loadFridge` 저장 키에 D-1 재료 하나를 넣고(`page.evaluate`로 `saveFridge`) 냉장고 알림 켜기 버튼(`enableFridgeNotif`를 부르는 버튼) 클릭 → `schedule` 1번, id 7002, 제목 `🧊 냉장고 — 곧 써야 해요`, `alert`가 뜨지 않음(`page.on("dialog")` 0번).
- [ ] **Step 2: Run** `node --test cook/tests/native.test.js` → Expected: 새 테스트 FAIL(`schedule` 호출 없음).
- [ ] **Step 3: Implement** 위 Interfaces의 함수들을 `isNative()` 바로 아래에 두고 연결한다.
  - `runTimer(ms)` → 끝에서 `timerAlertSchedule(_cook.endAt, "⏰ 시간 됐어요!", \`${dish.name} ${_cook.i+1}단계 — 상태를 보고 다음 단계로\`)`(await하지 않음).
  - 타이머 멈춤 분기, `stopCookTimer()`를 부르는 `go`·done 분기, `endCookMode()` → `timerAlertCancel()`.
  - `enableFridgeNotif`: `nativePlugin("LocalNotifications")`가 있으면 `ensureNotifPermission()` → true면 `fridgeNotify(true)`, false면 지금의 거부 안내 `alert` 문구 그대로. `fridgeNotify`: 플러그인 있고 `_notifPerm===true`면 `schedule` id 7002(즉시, `schedule` 필드 없이), 아니면 지금 코드.
  - `cd cook/app && npm i @capacitor/local-notifications@8.3.1 && npm run sync`, 매니페스트에 POST_NOTIFICATIONS.
- [ ] **Step 4: Run** `node --test cook/tests/*.test.js` → Expected: 전부 PASS.
- [ ] **Step 5: Commit** `전자혀(cook): 타이머·냉장고 알림을 휴대폰 알림으로(화면 꺼져도 울림)`

### Task 2: 요리 중 화면 꺼짐 방지(네이티브)

**Files:**
- Modify: `cook/index.html` (`cookWake(on)`)
- Modify: `cook/app/package.json`, lock, `cook/app/android/` sync 결과 (`npm i @capacitor-community/keep-awake@8.0.1`)
- Test: `cook/tests/native.test.js`

**Interfaces:**
- Consumes: Task 1의 `nativePlugin(name)`, 하네스 `withNative`.
- Produces: `cookWake(on: boolean): Promise<void>` — 시그니처 그대로. `nativePlugin("KeepAwake")`가 있으면 on→`keepAwake()`, off→`allowSleep()`; 없으면 지금 Wake Lock 코드.

- [ ] **Step 1: Write the failing tests**
  - `요리 모드에서 화면을 켜 둔다`: 요리 모드 진입(준비 화면) → `__calls`에 KeepAwake `keepAwake` 1번 이상. `닫기`/exit → 마지막 KeepAwake 호출이 `allowSleep`.
  - `화면이 다시 켜지면 다시 요청`: `document.dispatchEvent(new Event("visibilitychange"))`(visibilityState visible) → `keepAwake`가 한 번 더.
  - `KeepAwake 없음`: `plugins:["LocalNotifications"]` → 요리 모드 진입·종료 오류 없음.
- [ ] **Step 2: Run** `node --test cook/tests/native.test.js` → Expected: 새 테스트 FAIL.
- [ ] **Step 3: Implement** `cookWake`에 네이티브 분기를 넣는다(try/catch). `npm i @capacitor-community/keep-awake@8.0.1 && npm run sync`.
- [ ] **Step 4: Run** `node --test cook/tests/*.test.js` → Expected: 전부 PASS.
- [ ] **Step 5: Commit** `전자혀(cook): 요리 중 화면 꺼짐 방지를 휴대폰 기능으로`

### Task 3: 글꼴을 앱 안에(외부 요청 없애기) + 방침·캐시 버전

**Files:**
- Create: `cook/app/scripts/vendor-fonts.mjs` (개발자가 한 번 돌리는 스크립트), `cook/fonts/fonts.css`, `cook/fonts/*.woff2`
- Modify: `cook/app/package.json` (devDependencies `@fontsource/noto-sans-kr`, `@fontsource/fraunces`, `@fontsource/space-mono`, scripts `"fonts": "node scripts/vendor-fonts.mjs"`)
- Modify: `cook/index.html:16-18` (Google Fonts `<link>` 3줄 → `<link rel="stylesheet" href="./fonts/fonts.css" />`), `cook/privacy.html` (Google Fonts 줄이 있으면 같은 교체 + 84행 "글꼴(Google Fonts)" 항목을 `글꼴: 화면 글꼴은 앱 안에 들어 있어 외부 서버에 접속하지 않습니다.`로)
- Modify: `cook/app/scripts/build-web.mjs` (`fonts/` 폴더를 통째로 복사)
- Modify: `cook/sw.js` (`CACHE = "jeonjahyeo-v22"`, ASSETS에 `"./fonts/fonts.css"`), `cook/tests/privacy.test.js`(v22)
- Modify: `cook/docs/RELEASE.md` 4번의 "Google Fonts 에 관한 주의" 문단 삭제(글꼴을 앱에 넣었다는 한 줄로 교체)
- Test: `cook/tests/native.test.js` 또는 새 `cook/tests/fonts.test.js`

**Interfaces:**
- Produces: `cook/fonts/fonts.css` — `@font-face` 가족 이름은 지금과 같게 `'Noto Sans KR'`(400·500·700·900), `'Fraunces'`(500·600·700), `'Space Mono'`(400·700). CSS 변수 `--display/--body/--mono`는 손대지 않는다.

- [ ] **Step 1: Write the failing tests** (`cook/tests/fonts.test.js`)
  - `외부 글꼴 요청 없음`: index.html과 privacy.html을 각각 열며 `page.on("request")`로 모은 주소 중 `fonts.googleapis.com`·`fonts.gstatic.com`이 0개.
  - `글꼴이 실제로 그려진다`: index.html에서 `await document.fonts.ready` 뒤 `document.fonts.check('700 16px "Noto Sans KR"', '가')`와 `document.fonts.check('600 16px "Fraunces"')`가 true.
  - `앱 복사본에 글꼴이 들어간다`: `node cook/app/scripts/build-web.mjs` 실행 뒤 `cook/app/www/fonts/fonts.css`가 있고, 그 안의 `url(...)`이 가리키는 파일이 모두 `www/fonts/`에 있다.
  - `글꼴 크기 한도`: `cook/fonts/` 전체 크기 < 12 MB.
  - privacy.test.js: 캐시 버전 기대값 `jeonjahyeo-v22`, 방침 글에 `Google Fonts`가 없다.
- [ ] **Step 2: Run** `node --test cook/tests/fonts.test.js cook/tests/privacy.test.js` → Expected: FAIL(구글 요청 있음, www/fonts 없음, v21).
- [ ] **Step 3: Implement** `vendor-fonts.mjs`: 각 @fontsource 패키지의 굵기별 CSS(`400.css` 등)를 읽어 `@font-face` 블록 중 한국어 번호 조각과 `latin`·`latin-ext`만 남기고(키릴·베트남어 등은 버림), 블록이 가리키는 woff2를 `cook/fonts/`로 복사하고 `url()`을 `./파일이름`으로 바꿔 `cook/fonts/fonts.css` 하나로 합친다. `cd cook/app && npm i -D …(세 패키지) && npm run fonts`로 생성 후 결과를 커밋한다. 나머지 파일 수정은 Files 목록 그대로.
- [ ] **Step 4: Run** `node --test cook/tests/*.test.js` → Expected: 전부 PASS. `du -sh cook/fonts`로 크기 확인.
- [ ] **Step 5: Commit** `전자혀(cook): 글꼴을 앱 안에 넣어 외부 요청 없애기, 캐시 v22`
