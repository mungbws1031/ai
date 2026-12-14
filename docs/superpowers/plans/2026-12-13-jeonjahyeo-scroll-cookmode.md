# 스크롤 요리 모드 + 시계 타이머 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 요리 모드를 "한 단계씩 다음 ▶"에서 "모든 단계 세로 스크롤 + 단계마다 동시에 도는 아날로그 시계 타이머"로 바꾼다.

**Architecture:** `cook/index.html`의 `startCookMode` 안에서 화면을 단계 카드 목록 하나로 그리고, 타이머 상태를 `_cook.timers[i]`(단계 번호별)로 옮긴다. 1초 tick은 목록을 다시 그리지 않고 도는 카드의 시계 부분과 위쪽 모음만 바꾼다. 맛보기 화면은 지금처럼 따로 그린다.

**Tech Stack:** 바닐라 JS 단일 파일 PWA, 인라인 SVG, Capacitor LocalNotifications, 테스트 `node --test` + Playwright(`cd cook && timeout 290 node --test tests/*.test.js`, 약 2분 — 도구 타임아웃 300000ms 또는 로그로 돌릴 것).

**Spec:** `docs/superpowers/specs/2026-12-13-jeonjahyeo-scroll-cookmode-design.md`

## Global Constraints

- 이전/다음 버튼(`data-ck="prev"`/`"next"`) 없음. 단계 이동은 스크롤.
- 타이머는 단계마다 따로, 여러 개 동시에.
- 시계 버튼 최소 64×64px, 다른 새 버튼 최소 44px 높이.
- 1초 갱신이 목록 전체를 다시 그리지 않는다(스크롤·열어 둔 "왜" 유지).
- 자동 스크롤은 **끝난 타이머가 지금 단계일 때만**, 움직임 줄이기면 smooth 없이.
- 앱 알림 id = `TIMER_NOTIF_ID + i` (i는 0부터), 본문은 기존과 같은 "`${dish.name} ${i+1}단계 — 상태를 보고 다음 단계로`". 요리 모드를 나가면(exit·close·good·뒤로가기) 전부 취소. 맛보기로 가도 타이머·알림은 유지.
- 문구: 시작 전 "⏱ 3:00 타이머 시작"(추정이면 "⏱ 약 3:00 타이머 시작"), 도는 중 "⏸ 2:59 남음", 멈춤 "▶ 이어서 (1:20)", 끝 "⏰ 시간 다 됐어요! +0:12" + "⏱ 30초 더", 토스트 "⏰ N단계 시간 됐어요!", 준비 버튼 "다 준비했어요 ▼", 맨 아래 "다 했어요! 맛보기 ▶", 맛보기의 "← 마지막 단계".
- 커밋 메시지 `전자혀(cook): …` + 기존 Co-Authored-By/Claude-Session 두 줄. 모델 이름 금지.
- 서비스워커 캐시 `jeonjahyeo-v26`.

## Review Focus

1. 맛보기 화면을 보는 중 타이머가 끝남 → 오류 없이 삐·토스트만, 맛보기 화면은 그대로(목록으로 바뀌지 않음).
2. 두 타이머가 같은 순간 끝남 → 둘 다 넘침 표시, 자동 스크롤은 지금 단계 것만 한 번.
3. 화면이 꺼졌다 켜짐(visibilitychange) → 도는 타이머 둘 다 남은 시간이 끝나는 시각 기준으로 맞음.
4. 타이머 두 개 도는 중 "← 만드는 법"으로 나감 → 두 알림 id 모두 취소, interval 정리.
5. 시간이 없는 단계·단계가 1개뿐인 요리 → 시계 없음, 맛보기 버튼으로 끝남, 오류 없음.

---

### Task 1: 스크롤 목록 + 단계별 동시 타이머

**Files:**
- Modify: `cook/index.html` (`startCookMode`, `endCookMode`, `stopCookTimer`, `timerAlertSchedule`, `timerAlertCancel`, 요리 모드 CSS)
- Modify: `cook/tests/helpers.js` (공용 도우미), `cook/tests/myhelpers.js` (`cookTo`, `timerText`)
- Modify tests: `cookmode`, `howto`, `senses`, `native`, `mycook`, `myedit`, `myrecipe`, `dishes`, `home` (`.test.js`)
- Create: `cook/tests/scrollcook.test.js`

**Interfaces:**
- Produces (DOM): `#dishSheet .cookmode` 안에
  - `.cook-head`(sticky): `← 만드는 법`(`data-ck="exit"`), `.cook-prog` = `${emoji} ${name} · <b>${now+1}</b> / ${n} 단계`, `.cook-bar`, 빈 `.cook-dock`(Task 2가 채움)
  - `.cook-prepcard`: 기존 준비 목록 + 계량 막대 + `data-ck="prepdone"` "다 준비했어요 ▼"(모두 체크 전엔 disabled — 기존 home 테스트 유지; 스크롤은 막지 않음). 누르면 1단계 카드로 스크롤.
  - `.cook-card[data-step="${i+1}"]` × n: 아이 몫(`.cook-split`, splitBefore-1 단계), 불 배지, `.cook-step` 글, 따라 하기, 💡 왜, 양념, 시간 있으면 타이머 영역 `.cook-tm`(안에 `button.cook-timer[data-ck="timer"][data-i="${i}"]`, 넘치면 `.cook-done`·`.cook-warn`·`button.cook-timer[data-ck="more30"][data-i]`). 지금 단계는 `.now`, 앞 단계는 `.past`, 넘치면 카드에 `.cook-over`(lv2면 `.cook-over2`).
  - 맨 아래 `button.primary[data-ck="taste"]` "다 했어요! 맛보기 ▶".
- Produces (state): `_cook = {i, timers:{[i]:{endAt,left,over,lv,total}}, tid, done, prep, whyOpen, mv:{i,...}, ...}`; `_cook.i` = 지금 단계(0부터, 처음엔 0). `total`은 이번 실행 길이 ms(Task 2 시계 비율용).
- Produces (functions): `timerAlertSchedule(endAt, title, body, i)`, `timerAlertCancel(i)`(i 없으면 0..n-1 전부 — 요리 모드는 `_cook.n` 사용), `stopCookTimer()`(공용 interval 정리).
- Produces (tests): `tests/helpers.js`에 `NOW = "#dishSheet .cook-card.now"`, `async function toStep(page, n)` = `.cook-card[data-step=n]`을 `scrollIntoView({block:"center"})` 후 `.cook-prog`에 `"${n} /"`가 보일 때까지 기다림. 기존 파일별 `toStep`·`cookTo`는 이것을 쓴다.

- [ ] **Step 1: Write failing tests `tests/scrollcook.test.js`**

돼지고기 숙주볶음(3단계 = 3:00) 기준, 기존 `openCook` 방식(준비 체크 후 prepdone):
```js
test("단계가 모두 한 화면에 있고 다음/이전 버튼이 없다", …
  assert.strictEqual(await page.locator("#dishSheet .cook-card").count(), steps.length);
  assert.strictEqual(await page.locator('#dishSheet [data-ck="next"], #dishSheet [data-ck="prev"]').count(), 0);
  assert.ok(await page.locator('#dishSheet [data-ck="taste"]').isVisible() === false); // 맨 아래라 처음엔 안 보임
test("스크롤한 단계가 지금 단계가 된다", … await toStep(page, 3);
  assert.match(await page.innerText("#dishSheet .cook-prog"), /3 \/ /);
  assert.strictEqual(await page.locator(`${NOW}[data-step="3"]`).count(), 1);
  assert.ok(await page.locator('#dishSheet .cook-card[data-step="1"].past').count() === 1);
test("타이머 두 개가 동시에 돈다", … (withClock) 3단계 타이머 시작, 다른 시간 있는 단계 타이머 시작, runFor(10000)
  두 카드 .cook-timer 모두 /남음/, _cook.timers 두 키 모두 endAt 있음
test("한 타이머를 멈춰도 다른 타이머는 계속", …
test("맛보기 중 타이머가 끝나도 맛보기 화면 그대로 (Review 1)", … 타이머 시작 → taste → clock.runFor(넘김)
  innerText에 "이제 맛을 보세요", toast "시간 됐어요", page.__errors 없음
test("← 마지막 단계로 돌아오면 타이머가 아직 돈다", …
test("화면이 다시 켜져도 두 타이머 남은 시간이 맞다 (Review 3)", … dispatch visibilitychange 후 각 남은 시간 = 끝 시각 기준
test("시간 없는 단계엔 타이머가 없고, 1단계 요리도 맛보기로 끝난다 (Review 5)", … 내 레시피 1단계 시간 0 저장 → 카드 1개, .cook-timer 0개, taste 클릭 → 맛보기
test("1초 갱신이 목록을 다시 그리지 않는다", … 카드 노드에 표시(el.__mark=1) → runFor(3000) → 표시 그대로, 열어 둔 '왜' open 유지
```

- [ ] **Step 2: Run — expect FAIL** `cd cook && timeout 150 node --test tests/scrollcook.test.js` → 모두 실패(`.cook-card` 없음).

- [ ] **Step 3: Implement list rendering + per-step timers in `startCookMode`**
  - `drawList()`가 head·prep·카드·맛보기 버튼을 한 번 그린다. `draw()`는 done이면 맛보기, 아니면 `drawList()`(스크롤 위치 유지).
  - 지금 단계: `.dishsheet` scroll 이벤트(requestAnimationFrame로 한 번)에서 화면 세로 가운데에 가장 가까운 카드 → `_cook.i`, `.now`/`.past`·`.cook-prog`·`.cook-bar` 갱신.
  - `updateTimer(i)`: 그 카드의 `.cook-tm` innerHTML만 다시 쓰고, `.cook-over`/`.cook-over2` 클래스 토글. 기존 '같으면 글자만 바꾸기' 최적화는 `.cook-tm` 단위로.
  - `tick()`: 모든 timers를 돌며 끝남 처리(c.over=endAt, 삐, 토스트 "⏰ ${i+1}단계 시간 됐어요!"), overWarn 단계 올라가면 삐, done이 아니면 바뀐 카드만 `updateTimer`. 도는/넘친 타이머가 하나도 없으면 interval 정지.
  - 클릭: `timer`/`more30`은 `data-i`의 단계에. `taste` → done=true(타이머 유지). `back` → done=false, 목록 그린 뒤 마지막 카드로 스크롤. `prepdone` → 1단계 카드로 스크롤.
  - 따라 하기: `c.mv.i` 단계에 묶고 `withTimer`는 그 단계 타이머 기준.
  - 알림: 단계별 id `TIMER_NOTIF_ID+i`, 시작/30초 더 시 그 id만 cancel→schedule, 멈춤은 그 id만 cancel. `endCookMode`는 모든 단계 id 취소.
- [ ] **Step 4: Migrate existing tests** — `[data-ck="next"]` 반복은 `toStep`, `#dishSheet .cook-timer`/`[data-ck="timer"]`는 `${NOW} …`, `_cook.endAt`/`_cook.over`는 `_cook.timers[_cook.i]`, `.cookmode.cook-over`는 `.cook-card.cook-over`. "1단계 ◀ 준비" 테스트는 "준비 카드는 맨 위에 그대로, 체크 유지"로, native "예약은 하나만"은 "단계마다 하나: 같은 단계는 cancel→schedule, 멈춤은 그 단계 id만 cancel"로, "맛보기로 넘어가면 지운다"는 "나가면(exit) 모든 단계 id 취소, 맛보기는 유지"로 바꾼다(Review 4: 두 타이머 도는 중 exit → id 7001+a, 7001+b 둘 다 cancel). 그 밖 기대값은 바꾸지 않는다.
- [ ] **Step 5: Run full suite — expect all PASS.**
- [ ] **Step 6: Commit** `전자혀(cook): 요리 모드를 스크롤 목록으로 — 단계마다 동시에 도는 타이머`

### Task 2: 아날로그 시계 아이콘 + 도는 타이머 모음 + 끝나면 다음 단계로

**Files:**
- Modify: `cook/index.html` (시계 SVG, `.cook-dock`, 자동 스크롤, CSS), `cook/sw.js` (v26), `cook/tests/privacy.test.js`·`senses.test.js` (v26)
- Test: `cook/tests/scrollcook.test.js`

**Interfaces:**
- Consumes: Task 1의 `_cook.timers[i].{endAt,left,over,total}`, `updateTimer(i)`, `.cook-tm`, `.cook-dock`, `.cook-card[data-step]`.
- Produces: `clockSvg(frac:number, state:"idle"|"run"|"pause"|"over"): string` — `path.ck-wedge`에 `data-frac`(소수 둘째 자리) 속성, 지름 64 viewBox, 60개 눈금(5분마다 굵게), 12시에서 시계 방향 `frac`(0~1, 남은/전체)만큼 부채꼴(`path.ck-wedge`), idle은 빈 판 + 시계 바늘 아이콘 모양, over는 빨간 판 깜빡임(`.ck-over`, 움직임 줄이기면 깜빡임 없음).

- [ ] **Step 1: Write failing tests** (scrollcook.test.js에 추가)
```js
test("타이머는 시계 아이콘 버튼: 64px 이상, 이름 '3분 타이머 시작'", …
  const b = page.locator(`${NOW} .cook-timer`); svg 1개, offsetWidth/Height >= 64,
  aria-label === "3분 타이머 시작", innerText 포함 "3:00"
test("돌면 부채꼴이 남은 만큼 줄어든다", … 시작 → runFor(90000) → path.ck-wedge의 data-frac ≈ 0.5 (±0.02)
test("도는 타이머가 위쪽 모음에 보이고 누르면 그 단계로", … 3단계 시작, 1단계로 스크롤 →
  .cook-dock .dock-t 1개, 텍스트 /3.*2:\d\d/ → 클릭 → .cook-prog /3 \//
test("지금 단계 타이머가 끝나면 다음 단계로 스크롤", … 3단계 시작 → 끝까지 runFor → 지금 단계 4
test("다른 단계를 보는 중 끝나면 스크롤하지 않는다 (Review 2)", … 3단계·4단계(시간 있는 두 단계) 시작, 4단계를 보는 중 둘이 같은 순간 끝나게 endAt 맞춤 → 지금 단계 4→5로 한 번만, 두 카드 모두 .cook-over
test("움직임 줄이기면 시계가 깜빡이지 않는다", … reducedMotion:"reduce", 넘친 시계 animation-name none
```
- [ ] **Step 2: Run — expect FAIL.**
- [ ] **Step 3: Implement** `clockSvg`를 `.cook-tm` 버튼 안에 넣고(아래에 기존 문구 글자 유지 — 기존 텍스트 테스트가 그대로 통과), aria-label `${분}분 타이머 시작`(1분 미만이면 `${초}초`), 도는 중 `${m:ss} 남음`. `.cook-dock`에 도는/넘친 타이머마다 `button.dock-t[data-go=i]`("🕒 ${i+1}단계 ${m:ss}" / "⏰ ${i+1}단계 +${m:ss}") — tick에서 dock만 다시 씀. 끝남 처리에서 `i===_cook.i && i<n-1`이면 다음 카드 `scrollIntoView({block:"center", behavior: 움직임 줄이기 ? "auto" : "smooth"})`(같은 tick에 여러 개 끝나도 한 번). 캐시 v26.
- [ ] **Step 4: Run full suite — expect all PASS.**
- [ ] **Step 5: Commit** `전자혀(cook): 시계 아이콘 타이머 — 아날로그 부채꼴, 도는 타이머 모음, 끝나면 다음 단계로`
