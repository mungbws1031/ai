# 전자혀 첫 화면 단순화 + 안심 화면 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 앱을 열면 "오늘 누구랑 먹어요?" 하나만 보이고, 고른 요리는 안심 화면에서 "▶ 같이 시작해요" 한 번으로 요리 모드에 들어가게 한다.

**Architecture:** 단일 파일 `cook/index.html` 안에서 기존 `view-sense`를 첫 화면 `오늘`로 비우고, 검색·👶·맛 카드를 새 `view-find`로 옮긴다. 아래 메뉴의 계산은 더보기 하위 화면(`MORE_VIEWS`)으로 옮긴다. 오늘 추천의 "이걸로 할게요"는 `openHowTo` 대신 새 `openReady`를 연다.

**Tech Stack:** 바닐라 JS 단일 HTML PWA, Playwright + `node:test` (`node --test cook/tests/*.test.js`)

**Spec:** `docs/superpowers/specs/2026-12-03-jeonjahyeo-first-screen-design.md`

## Global Constraints
- view id는 `sense`(첫 화면)를 그대로 쓴다. 새 화면 id는 `find`다. 아래 메뉴 `data-view` 순서는 `["sense","find","cart","more"]`, 문구는 `🍳 오늘`, `🔍 찾기`, `🛒 장바구니`, `☰ 더보기`다.
- 첫 화면 문구:
  - kicker `전자혀`
  - name `오늘 뭐 먹을까요?`
  - sub `처음이어도 괜찮아요. 같이 하나씩 해요.`
  - 링크 `먹고 싶은 게 따로 있어요 → 찾기`
- 찾기 화면 문구: kicker `찾기`, name `요리 찾기`, sub `이름이나 재료로 찾거나, 땡기는 맛으로 골라요`
- 안심 화면 문구:
  - 제목 줄 `{emoji} {name}`, 그 아래 `오늘 이거 같이 만들어요`
  - 큰 버튼 `▶ 같이 시작해요`, 작은 버튼 `만드는 법 먼저 볼래요` · `🛒 재료 담기`
- `page.__errors`는 비어 있어야 한다. 계산 엔진 스냅샷은 바뀌면 안 된다.
- `cook/sw.js`의 CACHE는 `jeonjahyeo-v20`(현재 v19)으로 올리고, `tests/privacy.test.js`도 함께 바꾼다.
- 개인정보처리방침은 바꾸지 않는다(새로 저장하는 키가 없다).

## Review Focus
1. **요리 사전(dishes.js)을 못 불러온 경우**: 오늘 카드의 안내 문구가 "아래 찾기 칸"을 가리키면 안 된다. 그 칸은 이제 없으니 `찾기` 화면으로 가는 버튼을 보여 줘야 한다. → Task 1 테스트
2. **맛 카드 상세에서 계산·맛 그래프로 가기**(`goCalcWithStyle`, `applySenseToExplore`): 계산이 더보기 하위가 되어도 그 화면이 열려야 하고, 아래 메뉴에서는 `more`가 켜져야 한다. → Task 1 테스트
3. **찾기 화면에 들어올 때**: 👶 목록 상태(`_kidList`)를 지우고 검색 결과를 다시 그려야 한다. 지금 `showView("sense")`가 하는 일을 `find`로 옮긴다. → Task 1 테스트
4. **안심 화면에서 휴대폰 뒤로가기**: 앱이 닫히면 안 되고 시트만 닫혀야 한다(`sheetPush`). → Task 2 테스트
5. **안심 화면 → 요리 모드의 "← 만드는 법"**: 같은 인분으로 만드는 법 시트(`openHowTo`)를 열어야 한다. → Task 2 테스트

---

### Task 1: 첫 화면 비우기, 찾기 화면, 아래 메뉴

**Files:**
- Modify: `cook/index.html`
  - `view-sense` 마크업(~691-707)
  - 새 `view-find` 섹션
  - 더보기 목록(~717)과 `nav`(~730-735)
  - `MORE_VIEWS`(~1264)와 `showView`(~1294)
  - `renderToday`(~2456): 카드 안 `today-title` 제거, `today-none` 문구
- Modify tests: `cook/tests/nav.test.js`, `find.test.js`, `home.test.js`, `cart-ui.test.js`, `cookmode.test.js`, `copy.test.js`, `today.test.js`
  - 검색창·맛 카드를 쓰기 전에 찾기 탭으로 이동하는 단계를 넣는다(`page.click('.nav button[data-view="find"]')`).
  - `cookmode.test.js`의 `startCook` 헬퍼도 고친다.
- Test (new): `cook/tests/firstscreen.test.js`

**Interfaces:**
- Produces:
  - `showView("find")`: `_kidList=false` 후 `renderDishSearch()`
  - `MORE_VIEWS`에 `"calc"`가 포함된다.
  - `#todayPick` 아래 링크는 `button.today-find`이고, 누르면 `showView("find")`가 된다.
- `#dishSearch`, `#dishResults`, `#senseGrid`, `#senseDetail`의 id는 바뀌지 않는다. `#view-find` 안으로 옮기기만 한다.

- [ ] **Step 1: Write the failing tests** in `cook/tests/firstscreen.test.js` (Pixel 7, `page.__errors` 비었는지 확인)
  - `첫 화면에는 질문 카드와 찾기 링크만 있다`
    - `#view-sense` 안에 `#dishSearch`, `#senseGrid`, `.df-kid`가 각각 0개
    - `#view-sense .hd .name` = `오늘 뭐 먹을까요?`, `.kicker` = `전자혀`
    - `#todayPick .today-title` 0개
    - `.today-find` 문구에 `찾기`가 들어 있다.
  - `찾기 링크와 찾기 탭은 검색·👶·맛 카드가 있는 찾기 화면을 연다`
    - `.today-find` 클릭 → `#view-find.active`
    - `#view-find #dishSearch`, `#view-find .df-kid`, `#view-find #senseGrid .scard`가 1개 이상
    - 켜진 탭이 `["find"]`
  - `아래 메뉴는 오늘·찾기·장바구니·더보기이고, 계산은 더보기 맨 위`
    - 탭 문구 `["🍳오늘","🔍찾기","🛒장바구니","☰더보기"]`
    - `#view-more .morelist button` 첫 항목의 `data-go` = `"calc"`
    - 그 항목을 누르면 `#view-calc.active`, 켜진 탭 `["more"]`
  - `요리 사전이 없으면 오늘 카드는 찾기로 가는 버튼을 보여 준다`
    - `cookmode.test.js`의 dishes.js 없이 여는 방식(index.html만 임시 폴더에 복사)을 재사용한다.
    - `#todayPick` 글에 `아래`가 없고, `.today-find` 클릭 → `#view-find.active`
  - `맛 카드에서 계산하기로 가면 계산 화면이 열리고 더보기 탭이 켜진다`
    - 찾기 탭 → `.scard:has-text('기름떡볶이맛')` → `text=g 배합 계산하기` → `#view-calc.active`, 켜진 탭 `["more"]`
  - `찾기 화면에 다시 들어오면 👶 목록이 풀려 있다`
    - 찾기 → `.df-kid` → 오늘 탭 → 찾기 탭 → `.df-all` 0개
- [ ] **Step 2: Run** `node --test cook/tests/firstscreen.test.js`. Expected: 6개 FAIL.
- [ ] **Step 3: Implement**
  - 첫 화면 머리말 문구는 Global Constraints대로 한다.
  - `view-sense`에는 `.hd`, `#todayPick`, `button.today-find`만 남긴다.
  - 검색, `.sense-or`, `#senseGrid`, `#senseDetail`은 새 `view-find`로 옮긴다. 아바타 글자는 `🔍`다.
  - nav와 더보기 목록:
    - nav 버튼은 `sense 🍳 오늘`, `find 🔍 찾기`, `cart`, `more`
    - 더보기 목록 맨 앞에 `<button data-go="calc">`(`🧮 맛 계산`, 설명 `양념 g 배합 계산`)를 넣는다.
    - `MORE_VIEWS`에 `"calc"`를 넣는다.
  - `showView`의 `sense` 분기는 `find`로 바꾼다.
  - `renderToday`:
    - 카드 안 `today-title`을 뺀다.
    - `today-none` 두 곳에서 "아래 찾기 칸" 문구를 `찾기에서 이름으로 찾아 보세요`로 바꾸고, `.today-find` 버튼을 함께 보여 준다.
    - `.today-find` 클릭은 `document` 위임이나 `view-sense`에서 처리한다.
- [ ] **Step 4: Update existing tests**: 위 Files 목록대로 고치고, 테스트 의도는 그대로 둔다.
  - `nav.test.js`: 탭 이름과 순서, 첫 화면 제목 테스트를 새 값으로 바꾼다.
  - 첫 화면 `#dishSearch`를 쓰는 곳에는 찾기 탭 클릭을 넣는다.
- [ ] **Step 5: Run** `node --test cook/tests/*.test.js`. Expected: 전부 PASS.
- [ ] **Step 6: Commit**: `전자혀(cook): 첫 화면은 질문 하나, 검색·맛 카드는 찾기 화면으로`

### Task 2: 안심 화면, 캐시, 스크린샷

**Files:**
- Modify: `cook/index.html`
  - 새 함수 `openReady(name, serv)`를 `openHowTo` 근처에 둔다.
  - `#todayPick`의 `today==="go"` 분기를 `openReady(t.dish.name, TODAY_SERV[t.who]||2)`로 바꾼다.
  - 새 CSS `.ready-*`
- Modify: `cook/sw.js` (CACHE `jeonjahyeo-v20`), `cook/tests/privacy.test.js`
- Modify: `cook/app/scripts/screenshots.mjs`: 1번 샷은 오늘 카드의 결과를 맨 위에서 찍는다. 맛 카드 클릭은 찾기 탭으로 옮기거나 뺀다. 2번 샷 흐름("살 재료 · 만드는 법")은 찾기 탭에서 시작한다.
- Regenerate: `cook/app/store/*.png`(스크립트 실행), `feature-graphic.png`는 문구가 바뀌지 않았으니 그대로 둔다.
- Test: `cook/tests/firstscreen.test.js` (추가)

**Interfaces:**
- Consumes: `findDish`, `dishLines(styleId,dish,serv)`, `levelText`, `saveCookServ`, `sheetPush`, `closeDishSheet`, `startCookMode(styleId,dish,serv,onBack)`, `openHowTo(name)`, `addToCart`, `updateCartBadge`, `toast`
- Produces: `openReady(name: string, serv: number): void`
  - `saveCookServ(name,serv)`를 한 뒤 `#dishSheet`에 `.dishsheet.ready`를 그린다.
  - 버튼: `.ready-go`(시작), `.ready-how`(만드는 법), `.dish-add`(담기), `.dish-close`(닫기)

- [ ] **Step 1: Write the failing tests** (firstscreen.test.js, `todayTo(page)` = 아이랑 → 30분, 결과가 나올 때까지)
  - `이걸로 할게요 → 안심 화면`
    - `.dishsheet.ready`가 보인다.
    - 글에 `오늘 이거 같이 만들어요`, `OK`, `만 있으면 돼요`, `재료`, `2인분`, `👶`가 있다.
    - `.howto-steps` 0개(단계 목록은 안 보인다)
  - `같이 시작해요 → 준비 체크`
    - `.ready-go` 클릭 → `#dishSheet` 글에 `불 켜기 전에`
  - `요리 모드의 ← 만드는 법은 같은 인분의 만드는 법을 연다`
    - 시작 → `[data-ck="exit"]` → `.howto-steps` 1개, `.dish-serv .chip.on` 글이 `2`
  - `만드는 법 먼저 볼래요 → 만드는 법 시트`
    - `.ready-how` → `.howto-steps` 1개
  - `안심 화면에서 뒤로가기 → 시트만 닫히고 첫 화면에 남는다`
    - `page.goBack()` → `#dishSheet.show` 0개, `#view-sense.active`
  - `혼자를 고르면 1인분으로 열린다`
    - 혼자 → 15분 → 안 매운 거 → 이걸로 → 글에 `1인분`
- [ ] **Step 2: Run** `node --test cook/tests/firstscreen.test.js`. Expected: 새 6개 FAIL.
- [ ] **Step 3: Implement `openReady(name, serv)`**
  - 메타 줄은 `howToHtml`의 `.howto-meta`와 같은 형식을 쓴다.
  - 재료 줄은 `재료 N가지 (S인분): ` 뒤에 `dishLines` 이름을 `, `로 잇는다.
  - 👶 팁은 `TODAY` 흐름이 아이랑일 때만 보인다. 이를 위해 `openReady(name, serv, {kid:boolean})` 세 번째 인자를 받는다.
  - `.ready-go`는 `startCookMode(f.styleId,f.dish,serv,()=>openHowTo(name))`
  - `.ready-how`는 `openHowTo(name)`
  - 배경 탭과 `.dish-close`는 `closeDishSheet()`
- [ ] **Step 4: Run** `node --test cook/tests/*.test.js`. Expected: 전부 PASS.
- [ ] **Step 5: Cache and screenshots**
  - `sw.js`의 CACHE를 v20으로 올리고 privacy 테스트도 바꾼다.
  - `node cook/app/scripts/screenshots.mjs`를 실행하고, 1번 이미지를 열어 첫 화면 결과 카드가 보이는지 본다.
  - `cook/docs/RELEASE.md` 스토어 설명에서 첫 화면이나 탭 이름을 쓴 문장이 있으면 "오늘·찾기"로 맞춘다.
- [ ] **Step 6: Run** `node --test cook/tests/*.test.js`. Expected: 전부 PASS.
- [ ] **Step 7: Commit**: `전자혀(cook): 오늘 추천 → 안심 화면에서 바로 요리 시작, 캐시 v20·스크린샷`
