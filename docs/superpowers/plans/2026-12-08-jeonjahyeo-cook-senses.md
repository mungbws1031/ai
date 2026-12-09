# 전자혀 요리 모드: 불·시간·양을 감각으로 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 요리 모드에 다음 셋을 더한다.
- 불 세기 배지, 냄비 상태, "💡 왜?"
- 정확한 타이머(끝난 뒤 "30초 더"와 지난 시간)
- 내 계량 도구 변환(밥숟가락·생수 뚜껑·종이컵·크기 비유)

대표 요리 20개는 단계별 "왜"를 직접 쓴다.

**Architecture:**
- `cook/index.html`에 순수 함수 세 개를 둔다: `stepFire`, `measureText`, `qtyMl`. 기존 `startCookMode`·`howToHtml`의 그리기에 끼워 넣는다.
- "왜" 글은 `cook/dishes.js`의 `why` 배열(단계와 같은 길이)에 둔다.

**Tech Stack:** 단일 파일 PWA, 바닐라 JS, localStorage. Playwright 테스트는 `node --test`로 돌린다. 타이머 테스트는 `page.clock`(Playwright 1.63)을 쓴다.

**Spec:** `docs/superpowers/specs/2026-12-08-jeonjahyeo-cook-senses-design.md`

## Global Constraints
- 불 이름과 배지
  - 센 불·강불·강한 불 → `🔥 강불`
  - 중불·중간 불·중약불 → `🍳 중불`
  - 약불·약한 불 → `🕯️ 약불`
  - 문장에서 **처음 나온** 불을 쓴다.
- 냄비 상태 문구
  - 강불: `큰 기포가 팔팔, 김이 확`
  - 중불: `가장자리만 보글보글`
  - 약불: `기포가 아주 작고 잔잔`
- 공통 "왜" 문구(기획서 원리)
  - 강불: `강불이면 물이 빨리 날아가고 겉면이 지져져서 향과 색이 나요.`
  - 중불: `중불이면 열이 고르게 퍼져 속까지 익고 양념이 배어들어요.`
  - 약불: `약불이면 타지 않게 천천히 익히고, 향이 기름에 녹아들어요.`
- 계량 기준
  - 1큰술 15ml, 1작은술 5ml, 앱의 1컵 200ml
  - 생수 뚜껑 7ml, 종이컵 180ml
  - 작은 주사위 5ml, 메추리알 10ml
  - 종이컵 바닥 넓이는 22cm²(바닥 깊이 = ml÷22)
- 계량 도구 키는 localStorage `cj_measure_tool`이고, 값은 `spoon`|`cap`|`cup`|`size`다. 기본값은 `spoon`이며, `spoon`일 때는 지금 화면과 똑같아야 한다.
- 계량 안내 한 줄: `숟가락은 집마다 ±20% 달라요. 간은 마지막에 한 번 더 보세요.`
- 금지어: "왜" 글에 `적당히`, `알맞게`, `기호에 따라`를 쓰지 않는다.
- 계산 엔진 스냅샷 불변. `sw.js` CACHE는 `jeonjahyeo-v21`. `page.__errors`는 비어 있어야 한다.
- 개인정보처리방침 2절 목록에 `<li>고른 계량 도구(밥숟가락·생수 뚜껑 등)</li>`를 추가한다.

## Review Focus
1. **불이 두 번 나오는 단계**(예: "센 불에서 끓으면 중불로 줄여"): 처음 나온 불(강불)을 보여야 한다. → Task 1 `stepFire` 테스트
2. **"중약불"**: 약불이 아니라 중불로 잡아야 한다. "약불"이 글자 안에 들어 있어도 앞의 "중"이 먼저다. → Task 1 테스트
3. **타이머 도중 화면이 꺼졌다 켜지는 경우**: 남은 시간이 실제 지난 시간만큼 줄어 있어야 한다. → Task 2 테스트(`setSystemTime` + visibilitychange)
4. **"약간"·"넉넉히"·g·개 같은 양**: 계량 도구를 바꿔도 그대로이고 오류가 없어야 한다. → Task 3 테스트
5. **localStorage가 막힌 환경**: 계량 도구 저장이 실패해도 화면이 바뀌고 오류가 없어야 한다. → Task 3 테스트

---

### Task 1: 불 세기 배지·냄비 상태·"💡 왜?", 만드는 법의 불 감각표

**Files:**
- Modify: `cook/index.html`
  - `FIRE` 상수와 `stepFire`, `stepWhy`: 요리 모드 블록(`stepTimerSec` 근처)
  - `startCookMode`의 단계 그리기(`<p class="cook-step">` 바로 위와 아래)
  - `howToHtml`: 만드는 법 아래 `.fire-guide`
- Test (new): `cook/tests/senses.test.js` (Pixel 7, `withApp` 패턴은 `firstscreen.test.js`와 같다. 요리 시작은 `toFind` → 검색 → `.dish-cook` → 준비 체크 통과)

**Interfaces:**
- Produces:
  - `FIRE: {high|mid|low: {emoji, label, pot, why}}`
  - `stepFire(text: string): "high"|"mid"|"low"|null`
  - `stepWhy(dish, i: number): {w: string, sig: string}|null`
    - `dish.home.why[i]`가 있으면 그것을 쓴다(Task 4가 채운다).
    - 없으면 단계에 불이 있을 때 `{w: FIRE[f].why, sig: ""}`, 불도 없으면 `null`이다.

- [ ] **Step 1: Write the failing tests** (`senses.test.js`)
  - `stepFire: 불 이름과 첫 등장 순서`: `page.evaluate`로 확인한다.
    - `"센 불에 올려 끓기 시작하면 중불로"`→`"high"`
    - `"중약불에서 5분"`→`"mid"`
    - `"약한 불에서 2분"`→`"low"`
    - `"감자를 썰어요"`→`null`
    - `"중간 불로 줄여요"`→`"mid"`
  - `요리 모드 단계에 불 배지·냄비 상태가 나오고, 불 없는 손질 단계엔 없다`
    - 된장찌개 1단계(손질): `.cook-fire` 0개, `.cook-why` 0개
    - 2단계(센 불): `.cook-fire` 글에 `🔥 강불`과 `큰 기포가 팔팔`이 있다.
    - 3단계(중불): `🍳 중불`, `가장자리만 보글보글`
  - `💡 왜?는 처음 나오는 칸만 펼쳐져 있다`
    - 된장찌개 2단계 `details.cook-why`의 `open`이 true, 3단계는 false
    - 3단계 칸 글에 중불 공통 문구가 있다.
  - `만드는 법 시트에 불 감각표와 인덕션 안내가 있다`
    - 된장찌개 `openHowTo` → `.fire-guide` 글에 `🔥 강불`, `🍳 중불`, `🕯️ 약불`, `인덕션`, `30초`
- [ ] **Step 2: Run** `node --test cook/tests/senses.test.js`. Expected: 4 FAIL (`stepFire is not defined` 등).
- [ ] **Step 3: Implement**
  - `FIRE` 값은 Global Constraints 그대로 쓴다. `stepFire`는 세 정규식의 `search` 위치 중 가장 작은 것을 고른다.
  - 단계 카드: `<div class="cook-fire"><b>${emoji} ${label}</b> <span>냄비: ${pot}</span></div>`를 `.cook-step` 위에 둔다.
  - `stepWhy`가 있으면 `.cook-step` 아래에 `<details class="cook-why"${open}><summary>💡 왜 이렇게 하나요?</summary><p>${w}</p>${sig?`<p class="cook-sig">👀 ${sig}</p>`:""}</details>`를 둔다.
  - `open`은 "`stepWhy`가 null이 아닌 첫 단계"일 때만 붙인다.
  - `.fire-guide`는 세 줄(배지 + 냄비 상태)과 `인덕션은 불을 줄여도 바로 식지 않아요. 줄이고 30초 뒤에 판단해요.`로 이루어진다. 만드는 법 `<ol>` 다음, 팁 앞에 둔다.
- [ ] **Step 4: Run** `node --test cook/tests/*.test.js`. Expected: 전부 PASS. 기존 howto·cookmode 글 비교가 깨지면 의도를 지키는 쪽으로 고치고 ledger에 적는다.
- [ ] **Step 5: Commit**: `전자혀(cook): 요리 모드 불 세기 배지·냄비 상태·왜?, 만드는 법 불 감각표`

### Task 2: 끝나는 시각 기준 타이머, 끝난 뒤 지난 시간·30초 더

**Files:**
- Modify: `cook/index.html`: `_cook` 상태, `[data-ck="timer"]` 처리, 단계 그리기의 타이머 버튼, `visibilitychange` 핸들러, CSS `.cook-over`
- Test: `cook/tests/senses.test.js`

**Interfaces:**
- Produces:
  - `_cook.endAt: number|null`(실행 중일 때 끝나는 시각 ms)
  - `_cook.left`(멈춤일 때 남은 초)
  - `_cook.over: number|null`(끝난 시각 ms)
  - 버튼 `[data-ck="more30"]`

- [ ] **Step 1: Write the failing tests** (`page.clock.install()`을 `page.goto` 전에 해야 하므로 `openApp` 대신 직접 연다. Pixel 7)
  - `타이머는 끝나는 시각 기준: 화면이 꺼졌다 켜져도 남은 시간이 맞다`
    - 된장찌개 3단계(7분) 타이머 시작
    - `page.clock.setSystemTime(시작+60000)`
    - `document.dispatchEvent(new Event("visibilitychange"))`
    - `.cook-timer` 글에 `6:00`
  - `끝나면 시간 다 됐어요 + 지난 시간 + 30초 더`
    - 타이머 시작 → `page.clock.runFor(7*60*1000+12000)`
    - `#dishSheet` 글에 `시간 다 됐어요`와 `+0:12`
    - `[data-ck="more30"]`가 있고, `.cookmode.cook-over`가 있다.
  - `30초 더를 누르면 30초 타이머가 다시 돈다`
    - 위 상태에서 `more30` 클릭 → `runFor(1000)` → `.cook-timer` 글에 `0:29`
    - `.cook-over`는 0개
  - `일시정지·이어서는 그대로`
    - 시작 → `runFor(5000)` → 클릭(멈춤) → `runFor(60000)` → 글에 `이어서 (6:55)`
  - `시간을 넘기면 경고가 올라간다 (설계 '추가: 단계별 경고')`
    - 된장찌개 3단계(7분 끓여요): 시작 → `runFor(7분+61초)` → `.cook-warn` 글에 `⚠️`와 `국물이 졸고 있어요`
    - `runFor(2분)` → `‼️`와 `국물이 많이 줄었어요`, `.cook-warn.lv2`
  - `overWarn(text, sec, overSec)` 값
    - 면: `("소면을 끓는 물에 3분 삶고",180,40)`→ lv 1(max(60,36)=60이 아니라 40<60이라 lv0)
      → 정정: `(…,180,61)`→`{lv:1,kind:"noodle"}`
    - 조림: `("약불에서 12분 졸여요",720,200)`→`{lv:1,kind:"braise"}`
    - 굽기: `("중불에 양면을 노릇하게 4분 구워요",240,181)`→`{lv:2,kind:"grill"}`
    - lv0: `("중불에서 4분 볶아요",240,10)`→`{lv:0,kind:"stirfry"}`
- [ ] **Step 2: Run** `node --test cook/tests/senses.test.js`. Expected: 새 테스트 FAIL.
- [ ] **Step 3: Implement**
  - 1초 `setInterval`은 다시 그리는 용도로만 쓴다. 남은 초는 `Math.ceil((endAt-Date.now())/1000)`로 계산한다.
  - 0 이하가 되면:
    - `over=endAt`, `endAt=null`
    - `cookBeep()`와 토스트(지금 것)
    - 1초마다 `+m:ss` 경과를 다시 그린다.
  - 끝난 단계의 화면:
    - `<p class="cook-done">⏰ 시간 다 됐어요! +m:ss</p>`
    - 버튼 `[data-ck="more30"]` `30초 더`, 다음 버튼은 그대로 둔다.
    - 시트에 `.cook-over` 클래스를 붙여 테두리 깜빡임을 준다. `@media (prefers-reduced-motion: reduce)`면 깜빡이지 않고 색만 바꾼다.
  - `more30`: `endAt=Date.now()+30000`, `over=null`
  - `visibilitychange`(visible)일 때 `_cook`이 있으면 바로 다시 그린다(Wake Lock 재요청과 함께).
  - 단계를 이동(`go`)하면 `endAt`과 `over`를 모두 지운다.
- [ ] **Step 4: Run** `node --test cook/tests/*.test.js`. Expected: 전부 PASS. 기존 "타이머가 끝나면 알리고" 테스트도 통과해야 한다.
- [ ] **Step 5: Commit**: `전자혀(cook): 타이머를 끝나는 시각 기준으로, 끝나면 지난 시간·30초 더`

### Task 3: 내 계량 도구

**Files:**
- Modify: `cook/index.html`
  - `qtyMl`, `measureText`, `loadMeasureTool`/`saveMeasureTool`
  - 준비 체크 그리기(`cook-prep`의 `<small>`), `howToHtml` 재료 목록
  - 두 곳에 도구 버튼 줄 `.measure-tools`와 안내 줄
- Modify: `cook/privacy.html`(2절 목록에 한 줄), `cook/sw.js`(v21), `cook/tests/privacy.test.js`
- Test: `cook/tests/senses.test.js`

**Interfaces:**
- Produces:
  - `qtyMl(s: string): number|null`
    - `/^([\d.]+)\s*(큰술|작은술|컵|ml)$/`만 변환한다. 나머지는 null이다.
  - `measureText(ml: number, tool: "spoon"|"cap"|"cup"|"size"): string`
  - `loadMeasureTool(): string`
  - `saveMeasureTool(t: string): void`(try/catch)

- [ ] **Step 1: Write the failing tests**
  - `measureText 값`: `page.evaluate`로 확인한다.
    - 뚜껑: `(30,"cap")`→`생수 뚜껑 4개 + 살짝`, `(15,"cap")`→`생수 뚜껑 2개 + 살짝`, `(60,"cap")`→`생수 뚜껑 8개 반`, `(5,"cap")`→`생수 뚜껑 3분의 2`, `(14,"cap")`→`생수 뚜껑 2개`
    - 종이컵: `(30,"cup")`→`종이컵 바닥 1.4cm`, `(15,"cup")`→`종이컵 바닥 0.7cm`, `(60,"cup")`→`종이컵 1/3컵`, `(180,"cup")`→`종이컵 1컵`, `(360,"cup")`→`종이컵 2컵`
    - 크기 비유: `(5,"size")`→`작은 주사위 1개`, `(15,"size")`→`작은 주사위 3개`, `(30,"size")`→`메추리알 3개 부피`, `(200,"size")`→`종이컵 1컵 + 살짝`
    - `qtyMl`: `"2큰술"`→30, `"1.5컵"`→300, `"3작은술"`→15, `"200ml"`→200, `"약간"`→null, `"1개"`→null
  - `준비 체크에서 생수 뚜껑을 고르면 액체 양만 바뀌고, 다시 열어도 기억한다`
    - 된장찌개 준비 화면 → `.measure-tools [data-tool="cap"]` 클릭
    - 된장 줄 글에 `생수 뚜껑`이 있고, 애호박 줄은 그대로 `0.5개`
    - 안내 줄 `±20%`가 보인다.
    - 시트를 닫고 만드는 법을 다시 열면 `[data-tool="cap"].on`
  - `밥숟가락(기본)일 때 만드는 법 재료 글은 예전과 같다`
    - `localStorage` 없이 연 된장찌개 `.howto-ing` 글이 이 Task 전 커밋의 글과 같다. 기대값은 Step 1에서 미리 뽑아 문자열로 박아 둔다.
  - `localStorage가 막혀도 도구를 바꾸면 화면이 바뀌고 오류가 없다`
    - `addInitScript`로 `Storage.prototype.setItem`이 throw하게 한다.
    - cap 클릭 → `생수 뚜껑`이 보이고 `page.__errors` 비어 있음
  - `개인정보처리방침에 계량 도구 저장이 적혀 있다`
    - `privacy.html`에 `고른 계량 도구`
    - `sw.js`에 `jeonjahyeo-v21`
- [ ] **Step 2: Run** `node --test cook/tests/senses.test.js cook/tests/privacy.test.js`. Expected: 새 테스트 FAIL.
- [ ] **Step 3: Implement**
  - 뚜껑 반올림 규칙:
    - `n=ml/7`, `k=floor(n)`, `r=n-k`
    - n<1이면 `3분의 1`/`반`/`3분의 2` 중 가까운 것을 쓴다(0.85 이상이면 `1개`).
    - r<0.15 → `k개`
    - r<0.4 → `k개 + 살짝`
    - r<0.7 → `k개 반`
    - 그 외 → `(k+1)개`
  - 종이컵 규칙:
    - ml<60 → 바닥 깊이 `ml/22`를 소수 한 자리로 쓴다.
    - 그 외 → `q=ml/180`. 눈금은 `k + {0, 1/4, 1/3, 1/2, 2/3, 3/4}`이다.
    - q가 어느 눈금과 3% 안이면 그 눈금을 그대로 쓴다: `1/3컵`, `1컵`, `1과 1/2컵`.
    - 아니면 바로 아래 눈금에 ` + 살짝`을 붙인다.
  - 크기 비유 규칙:
    - ml≤15 → 주사위 `round(ml/5)`(최소 1)
    - ml≤60 → 메추리알 `round(ml/10)`
    - 그 외 → 종이컵 규칙을 쓴다.
  - 화면 표시: 줄의 원래 양(`l.spoon||l.qty`)에 `qtyMl`이 숫자를 주고 도구가 spoon이 아니면, 변환 글을 앞에 두고 원래 양을 `<small>`로 뒤에 둔다.
  - 도구 버튼을 누르면 `saveMeasureTool` 후 그 시트를 다시 그린다. 준비 체크 상태는 유지한다.
- [ ] **Step 4: Run** `node --test cook/tests/*.test.js`. Expected: 전부 PASS.
- [ ] **Step 5: Commit**: `전자혀(cook): 내 계량 도구(밥숟가락·생수 뚜껑·종이컵·크기 비유), 캐시 v21`

### Task 4: 대표 요리 20개의 단계별 "왜"

**Files:**
- Modify: `cook/dishes.js`: 아래 20개 요리에 `why: [...]` 추가
  - 새우볶음밥, 주먹밥, 콩나물국, 계란국, 감잣국
  - 고등어구이, 돼지고기 숙주볶음, 닭봉구이, 감자조림, 멸치볶음
  - 감자채볶음, 애호박볶음, 길거리 토스트, 핫케이크, 계란찜
  - 스크램블에그, 토마토 계란볶음, 두부부침, 토마토 스파게티, 프렌치토스트
- Test: `cook/tests/dishes.test.js`(추가)

**Interfaces:**
- Consumes: Task 1의 `stepWhy(dish,i)`(`dish.home.why[i]` 우선)
- Produces: `why: Array<{w: string, sig: string} | null>`, 길이 = `steps.length`

- [ ] **Step 1: Write the failing tests** (`dishes.test.js`)
  - `대표 20개 요리는 단계마다 왜가 있다`
    - 20개 이름이 모두 `HOME_DISHES`에 있다.
    - 각 요리의 `why.length === steps.length`
    - null이 아닌 항목이 단계 수의 절반 이상이다.
  - `왜 글 규칙`: 모든 `why` 항목이 다음을 지킨다.
    - `w.length <= 90`, `sig.length <= 40`, `sig`가 빈 글이 아니다.
    - `/적당히|알맞게|기호에 따라/`가 없다.
  - `요리 모드에서 직접 쓴 왜가 공통 문구보다 먼저 나온다`
    - 계란찜 요리 모드에서 `why`가 있는 첫 단계로 간다.
    - `.cook-why` 글에 `dishes.js`의 그 `w`가 있다.
    - `.cook-sig` 글에 `sig`가 있다.
- [ ] **Step 2: Run** `node --test cook/tests/dishes.test.js`. Expected: 새 3개 FAIL.
- [ ] **Step 3: Write content**
  - 기획서 작성 원칙을 따른다.
    - 인과는 1개만 쓰고, 주어는 지금 하는 행동이다.
    - 문장 틀은 셋 중 하나다: "열→결과", "실패 회피", "다음 단계 연결".
    - `sig`는 눈·소리·냄새로 확인하는 신호다(예: `양파 가장자리가 투명해지면 다음으로`).
  - 단계 문장의 사실(시간·불)과 어긋나지 않게 쓴다.
  - 손질 단계에 할 말이 없으면 `null`로 둔다.
- [ ] **Step 4: Run** `node --test cook/tests/*.test.js`. Expected: 전부 PASS.
- [ ] **Step 5: Commit**: `전자혀(cook): 대표 요리 20개 단계별 왜·확인 신호`

### Task 5: 동작 안내 — 움직이는 그림·빠르기·따라 하기 세기 (설계 '추가 2026-12-09')

**Files:**
- Modify: `cook/index.html`
  - `MOVES`, `stepMove(text)`, 단계 카드의 `.cook-move`
  - `[data-ck="move"]` 처리, CSS 애니메이션
- Test: `cook/tests/senses.test.js`

**Interfaces:**
- Produces:
  - `MOVES: {flip|whisk|shake|knead|mix|stir|toss: {icon,label,tempo,period(ms),sec(기본 초|0),once?}}`
  - `stepMove(text): id|null`
  - `koCount(n): string`: 1→"한 번" … 10→"열 번", 11→"11번"

- [ ] **Step 1: Write the failing tests**
  - `stepMove`
    - "젓가락으로 휘저어 몽글몽글"→whisk
    - "계란을 풀어 둬요"→whisk
    - "된장을 풀어 넣어요"→null
    - "뒤집개로 뒤집어"→flip
    - "체에 담아 가볍게 흔들어"→shake
    - "조물조물 무쳐요"→knead
    - "양념에 버무려요"→mix
    - "저으며 졸여요"→stir
    - "중불에서 볶아요"→toss
    - "감자를 썰어요"→null
  - `koCount`: 1→"한 번", 3→"세 번", 10→"열 번", 11→"11번"
  - `동작 칸: 그림·빠르기·따라 하기`
    - 볶는 단계에 `.cook-move svg`가 있고, 글에 `볶기`와 `2초마다`가 있다.
  - `따라 하기는 주기마다 센다` (clock)
    - 시간 없는 섞기 단계(가짜 dish 주입 또는 `findDish` 대상 선택)에서 `[data-ck="move"]` 클릭
    - `runFor(3100)` → `.move-count` 글이 `세 번`이고 남은 시간 `0:17`
    - `runFor(20000)` → 글에 `다 했어요`
  - `시간이 있는 볶기 단계에서 따라 하기를 누르면 단계 타이머도 돈다`
    - `.cook-timer` 글에 `남음`
  - `움직임 줄이기면 그림 애니메이션이 꺼진다`
    - `emulateMedia({reducedMotion:"reduce"})` → `.cook-move svg *`의 computed `animation-name`이 모두 `none`
- [ ] **Step 2: Run** → 새 테스트 FAIL
- [ ] **Step 3: Implement**
  - 값은 설계 표 그대로 쓴다.
  - 세기 간격은 `period`로 잡는다. 남은 시간은 Task 2처럼 끝나는 시각 기준으로 계산한다.
  - 단계를 옮기거나 요리 모드를 끝내면 세기를 멈춘다.
- [ ] **Step 4: Run** `node --test cook/tests/*.test.js` → 전부 PASS
- [ ] **Step 5: Commit**: `전자혀(cook): 젓기·섞기·뒤집기 동작 그림·빠르기·따라 하기 세기`
