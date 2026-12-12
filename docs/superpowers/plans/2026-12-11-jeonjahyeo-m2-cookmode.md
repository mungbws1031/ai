# 전자혀 M2 — 내 레시피를 요리 모드에 제대로 잇기 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 쇼츠로 만든 "내 레시피"가 기본 요리만큼 친절해지게 한다.
- 요리 모드가 AI가 준 단계 시간(`sec`)·추정 표시(`estimated`)·확인 신호(`sig`)를 쓴다.
- 만드는 법 화면에 원본 영상 링크와 👶 아이랑 먹는다면 상자를 둔다.
- 모든 요리에 고정 알레르기·질식 표시를 붙인다.
- 내 레시피를 고칠 수 있다.

**Architecture:** 모든 것은 `cook/index.html` 안에서 한다.
- `myRecipeToHome`이 HOME 항목에 단계별 정보(`stepSec`, `stepEst`, `why`)와 `kidInfo`를 더 싣는다.
- 요리 모드는 단계 시간을 새 함수 `cookStepSec(dish,i)` 하나로 읽는다. HOME 항목에 `stepSec`가 있으면 그 값을 쓰고, 없으면 지금처럼 문장에서 읽는다(`stepTimerSec`). 그래서 기본 요리의 동작은 그대로다.
- 알레르기·질식 표시는 재료 이름을 고정 목록과 맞추는 순수 함수 `kidSafety(names, extra)`로 만든다. 만드는 법 화면이 모든 요리에 그 결과를 그린다.
- 서버는 `splitBefore`가 한 칸 밀리는 문제와 이름 자르기만 손본다.

**Tech Stack:** 바닐라 JS, Playwright(`node --test cook/tests/*.test.js`), 서버 `node --test`(cook/server).

**Spec:** `docs/superpowers/specs/2026-12-10-jeonjahyeo-shorts-recipe-design.md`
- 5.3: 출처·원본 영상 보기, 타이머 `estimated`/`sig`, 👶 칸·`splitBefore`, 고치기
- 6: M2
- 8: 알레르기·질식은 고정 목록으로 항상 표시, 기본 요리에도
- 9: 아이 나이대

### 이 계획에서 정한 것
- **추정 시간 타이머 버튼:** `⏱ 약 2:00 타이머 시작`. 지금 버튼 `⏱ 2:00 타이머 시작`에 "약"만 더한다. 이어서·남음·30초 더는 지금 그대로다.
- **확인 신호(`sig`)는 "💡 왜 이렇게 하나요?" 칸의 `👀` 줄로 보여 준다.**
  - 내 레시피에는 "왜" 설명 글이 없다. 그래서 불 단계면 기존 불 세기 설명을 쓰고, 아니면 `다음으로 넘어가도 되는지 이렇게 확인해요`를 쓴다.
  - `sig`도 없고 불 단계도 아니면 이 칸을 그리지 않는다(지금과 같다).
- **아이 몫 덜기:** `kid.splitBefore = n`(1부터)이면 요리 모드 n단계 맨 위에 `👶 이 단계 전에 아이 몫을 덜어 두세요`를 띄운다.
- **고정 목록은 이 계획의 `KID_ALLERGENS`·`KID_CHOKING`(아래)로 정한다.**
  - 이름에 그 낱말이 들어가면 맞는 것으로 본다.
  - 간장·된장·고추장은 대두·밀로 본다. 한국 표시 대상이고, 아이 알레르기에서 실제로 문제가 된다.
  - 기본 요리 대부분에 "대두·밀"이 붙겠지만, 스펙 8번의 "항상 표시"를 따른다.
- **고치기 범위(스펙 "최소")**
  - 고칠 수 있는 것: 이름, 재료 이름·양·단위, 재료 지우기·더하기, 단계 글 고치기·지우기.
  - 단계 순서 바꾸기와 단계 더하기는 하지 않는다.
  - 양은 영상 인분 기준(저장된 값 그대로)으로 보여 주고 고친다. 화면 위에 `${인분}인분 기준`을 적는다.
  - 고친 단계 글에 시간("N분"·"N초")이 있으면 그 시간을 `sec`로 쓰고 `estimated:false`로 바꾼다. 없으면 원래 `sec`를 둔다.
- **장바구니 담기**는 M1에서 HOME에 끼워 넣은 덕분에 이미 된다. 테스트 하나로 못 박기만 한다.
- **M1 검토에서 미뤘던 작은 것 중 사용자가 겪는 것만 같이 한다.**
  - `https://` 없는 링크를 받는다.
  - 너무 긴 붙여넣기에 따로 안내한다.
  - 지운 레시피의 인분·아이 반응 기록을 같이 지운다.
  - 서버의 `splitBefore` 어긋남과 이모지가 깨지는 이름 자르기를 고친다.
  - 이름이 비었을 때의 "내 레시피 (내 레시피)"는 그대로 둔다(드물고 해가 없음).

## Global Constraints

- 앱 본체는 `cook/index.html` + `cook/dishes.js`. 프레임워크 없음. AI·유튜브에서 온 글은 모두 `esc`/`escAttr`로 그린다.
- 기본 요리(HOME_DISHES·TASTE_DISHES·RECIPES)의 요리 모드 동작(타이머 시간·문구·왜 칸)은 바뀌지 않는다. 기존 테스트가 그대로 통과해야 한다.
- 화면 문구(정확히):
  - 추정 타이머: `⏱ 약 ${fmtClock(sec)} 타이머 시작`
  - sig만 있을 때 왜 칸 본문: `다음으로 넘어가도 되는지 이렇게 확인해요`
  - 덜어 두기: `👶 이 단계 전에 아이 몫을 덜어 두세요`
  - 원본 영상 버튼: `▶ 원본 영상 보기` (열 주소 `https://www.youtube.com/watch?v=${videoId}`, `openExternal`로)
  - 알레르기 줄: `⚠️ 알레르기 확인: ${목록.join("·")}`
  - 질식 줄: `⚠️ 목에 걸리기 쉬워요: ${목록.join("·")} — 아이 몫은 작게 잘라 주세요`
  - 고정 문구(상자 맨 아래, 알레르기나 질식이 하나라도 있으면): `아이 알레르기는 꼭 직접 확인하세요`
  - 고치기 버튼 `✏️ 고치기`, 저장 `저장`, 취소 `취소`, 단계 지우기·재료 지우기 `🗑`, 재료 더하기 `+ 재료 더하기`, 위 안내 `${인분}인분 기준`
  - 고치기 오류: 재료가 하나도 없거나 이름이 모두 비면 `재료를 하나 이상 남겨 주세요`. 단계가 모두 비면 `단계를 하나 이상 남겨 주세요`. 이름이 비면 `이름을 적어 주세요`.
  - 저장 토스트 `고쳤어요`
  - 긴 붙여넣기(8000자 넘음): `글이 너무 길어요. 재료와 만드는 순서 부분만 붙여넣어 주세요`
- 고정 목록(정확히, 왼쪽이 보여 줄 이름, 오른쪽이 재료 이름에서 찾을 낱말):
  ```
  KID_ALLERGENS = [
    ["계란",["계란","달걀","메추리알","마요네즈"]], ["우유",["우유","치즈","버터","요거트","요구르트","생크림","연유"]],
    ["밀",["밀가루","부침가루","튀김가루","빵","국수","소면","라면","우동","파스타","스파게티","만두피","간장","된장","고추장","카레"]],
    ["메밀",["메밀"]], ["대두",["두부","콩","대두","간장","된장","고추장","유부","두유"]], ["땅콩",["땅콩"]],
    ["호두",["호두"]], ["잣",["잣"]], ["새우",["새우"]], ["게",["게살","꽃게","게맛살"]], ["오징어",["오징어"]],
    ["고등어",["고등어"]], ["조개류",["조개","바지락","홍합","굴","전복","가리비"]], ["복숭아",["복숭아"]],
    ["토마토",["토마토","케첩"]], ["돼지고기",["돼지","베이컨","햄","소시지"]], ["쇠고기",["소고기","쇠고기"]], ["닭고기",["닭"]]
  ]
  KID_CHOKING = [
    ["떡",["떡"]], ["포도",["포도"]], ["방울토마토",["방울토마토"]], ["견과",["땅콩","호두","잣","아몬드","캐슈","견과"]],
    ["사탕",["사탕"]], ["소시지",["소시지","비엔나"]], ["메추리알",["메추리알"]], ["젤리",["젤리"]]
  ]
  ```
  - "콩"은 "콩나물"에도 걸린다. 콩나물은 대두 싹이라 맞다.
  - "게"는 낱말 하나로는 너무 넓어서(게맛살 외 "게" 글자가 많음) 위 세 낱말만 쓴다.
- `sw.js` 캐시 `jeonjahyeo-v24`.
- 커밋은 `전자혀(cook): …` 꼴, 끝에 세션 고정 줄 2개, 모델 이름 안 씀. 작업 브랜치 `ccr-f882a2f6-n94vfi`만.

## Review Focus

1. **기본 요리의 타이머가 바뀌면 안 된다.**
   - 상황: `cookStepSec`로 갈아 끼운 뒤에도 기본 요리는 문장에서 시간을 읽어야 한다.
   - `돼지고기 숙주볶음` 3단계는 계속 `⏱ 3:00 타이머 시작`이고, "약"이 붙지 않는다.
   - 확인: Task 1 테스트 `기본 요리 타이머 그대로`.
2. **AI가 준 `sec`와 단계 글의 시간이 다를 때**("7분 삶아요"인데 `sec:300`):
   - 요리 모드는 `sec`(300)를 쓴다(AI가 글 전체를 보고 정한 값).
   - 사용자가 고치기에서 글을 "9분"으로 바꾸면 540이 된다.
   - 확인: Task 1 테스트 `sec가 글보다 우선`, Task 3 테스트 `글을 고치면 시간도`.
3. **고치다가 다 지움**(재료나 단계를 전부 🗑):
   - 저장이 막히고 안내가 나온다.
   - 저장된 레시피는 그대로다. 요리 모드가 빈 단계로 열리지 않는다.
   - 확인: Task 3 테스트 `다 지우면 저장 안 됨`.
4. **알레르기 낱말이 다른 재료 안에 숨어 있음**
   - 기대: "방울토마토"는 토마토·방울토마토 둘 다, "콩나물"은 대두, "닭가슴살"은 닭고기로 걸린다.
   - 기대: "게"는 "양배추"·"가게"에 걸리지 않는다.
   - 확인: Task 2 테스트 `kidSafety 맞추기`.
5. **고친 이름이 다른 요리와 겹침**
   - 기본 요리 이름이나 내 다른 레시피 이름으로 고치면 `(내 레시피)`가 붙는다.
   - 자기 이름을 그대로 두면 아무것도 붙지 않는다.
   - 인분·아이 반응 기록은 새 이름으로 옮겨 간다.
   - 확인: Task 3 테스트 `이름 고치기`.

---

### Task 1: 요리 모드 — 단계 시간·추정 표시·확인 신호·아이 몫 덜기 (+ 서버 splitBefore)

**Files:**
- Modify: `cook/index.html`
  - `myRecipeToHome`
  - `stepWhy`
  - `startCookMode` 안: `timerHtml`, `tick`, `startMove`, `drawView`, 30초 더/이어서 `runTimer` 줄(지금 `stepTimerSec(` 4곳)
- Modify: `cook/server/src/recipe.js` (`cleanRecipe`)
- Test: `cook/tests/mycook.test.js` (새 파일), `cook/server/test/recipe.test.js`

**Interfaces:**
- Consumes (M1): `myRecipeToHome(r)`, `loadMyRecipes()`, `syncMyRecipes()`, 저장 항목 `{name, servings, ingredients, steps:[{text,sec,estimated,sig}], source, warnings, kid, id, savedAt}`.
- Produces:
  - HOME 항목(내 레시피)에 더할 필드:
    - `stepSec: number[]`: 단계마다 `sec`, 없거나 음수면 0.
    - `stepEst: boolean[]`
    - `why: Array<{w:"", sig:string}|null>`: sig가 있으면 `{w:"",sig}`, 없으면 null.
    - `kidInfo: {tip, changes[], allergens[], choking[], splitBefore}|null`
  - `cookStepSec(dish, i: number): number`
    - `dish.home && Array.isArray(dish.home.stepSec)`이면 `dish.home.stepSec[i] || 0`.
    - 아니면 `stepTimerSec(dishSteps(dish).steps[i]||"")`.
  - `stepWhy(dish,i)`
    - `w.w`가 비고 `w.sig`가 있으면 `{w: (불 단계면 FIRE[f].why, 아니면 "다음으로 넘어가도 되는지 이렇게 확인해요"), sig}`를 돌려준다.
    - 나머지 경우는 지금과 같다.
  - 타이머 버튼: `dish.home && dish.home.stepEst && dish.home.stepEst[i]`이면 시작 문구에 "약 "을 넣는다.
- Produces (서버): `cleanRecipe`에서 `splitBefore`를 원래 단계 번호 → 빈 단계를 걸러 낸 뒤 번호로 옮긴다. 가리키던 단계가 지워졌으면 0. `name`은 `Array.from(s).slice(0,40).join("")`.

- [ ] **Step 1: Write the failing tests**
  - `cook/tests/mycook.test.js`
    - 하네스: `myrecipe.test.js`의 `withApp`을 `module.exports`로 내보내 재사용한다. 저장소에 내 레시피를 바로 넣는 `storage` 옵션을 쓴다.
    - 기본 픽스처: 단계 3개
      - 1단계: `{text:"계란을 중불에서 7분 삶아요.", sec:300, estimated:false, sig:"껍질에 금이 가지 않게 살살"}`
      - 2단계: `{text:"팬에 버터를 녹이고 빵을 구워요.", sec:120, estimated:true, sig:""}`
      - 3단계: `{text:"간장 양념을 부어요.", sec:0, estimated:false, sig:""}`
      - `kid.splitBefore:3`
    - `sec가 글보다 우선`: 1단계 타이머 버튼이 `⏱ 5:00 타이머 시작`이고, 누르면 `4:59 남음`대로 줄어든다. 알림 예약을 확인하려면 native 하네스 없이 화면 글자만 본다.
    - `추정 시간은 "약"`: 2단계 버튼이 `⏱ 약 2:00 타이머 시작`이다.
    - `시간 없는 단계`: 3단계에는 `.cook-timer`가 없다.
    - `확인 신호`: 1단계 `.cook-why .cook-sig`가 `👀 껍질에 금이 가지 않게 살살`이다. 본문은 불 단계라 FIRE 설명이고 비어 있지 않다. 2단계(sig 없음, 불 없음)에는 `.cook-why`가 없다.
    - `아이 몫 덜기`: 3단계에만 `👶 이 단계 전에 아이 몫을 덜어 두세요`가 보인다. 1·2단계에는 없다.
    - `기본 요리 타이머 그대로`: `돼지고기 숙주볶음` 3단계 버튼은 `⏱ 3:00 타이머 시작`이고 "약"이 없다.
    - `옛 저장 형식`: `sec`·`estimated`·`sig`·`kid`가 없는 단계로 저장된 내 레시피(M1 이전 형식은 아니지만 방어)라도, 요리 모드가 문장에서 시간을 읽어 "7분" → `⏱ 7:00 타이머 시작`을 띄우고 오류가 없다. 즉 `stepSec`는 `sec`가 숫자인 단계에서만 쓰고, 아니면 `stepTimerSec`로 떨어진다. 그래서 `stepSec[i]`는 `null`일 수 있고, `cookStepSec`는 null이면 문장에서 읽는다.
  - `cook/server/test/recipe.test.js`
    - `splitBefore 따라가기`: 단계 `[빈칸, "A", "B"]`, `splitBefore:3`이면 결과는 `splitBefore:2`. `splitBefore:1`(지워진 단계)이면 0.
    - `이름 자르기`: `"🍳".repeat(45)`이면 결과 길이가 `Array.from`으로 40이고, 외톨이 서로게이트가 없다(`/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/` 불일치).
- [ ] **Step 2: Run to verify they fail** — `node --test cook/tests/mycook.test.js` → FAIL. `cd cook/server && npm test` → FAIL(2개).
- [ ] **Step 3: Implement as in Interfaces.** `stepTimerSec(` 4곳을 `cookStepSec(dish, c.i)`로 바꾼다. 화면은 `sec`가 이미 정해진 곳에 그 값을 넘긴다.
- [ ] **Step 4: Run** — `timeout 290 node --test cook/tests/*.test.js`(도구 시간 300000ms)와 `cd cook/server && npm test` → 모두 PASS.
- [ ] **Step 5: Commit** — `전자혀(cook): 내 레시피 요리 모드 — 단계 시간·추정 표시·확인 신호·아이 몫 덜기`

---

### Task 2: 만드는 법 — 원본 영상·👶 상자·알레르기/질식 고정 표시(모든 요리)

**Files:**
- Modify: `cook/index.html`
  - 새 상수·함수
  - `howToHtml`: 내 레시피의 메타 아래 + 모든 요리의 재료 목록 위
  - `myMetaHtml`
  - `openHowTo` 클릭 처리(원본 영상 버튼)
- Test: `cook/tests/mycook.test.js`, `cook/tests/kidsafety.test.js`(새 파일)

**Interfaces:**
- Consumes: Task 1의 HOME 항목 `kidInfo`, `source`.
- Produces:
  - `KID_ALLERGENS`, `KID_CHOKING`: Global Constraints 그대로.
  - `kidSafety(names: string[], extra = {allergens:[], choking:[]}): {allergens: string[], choking: string[]}`
    - 고정 목록 순서대로, 재료 이름 중 하나에 낱말이 들어가면 보여 줄 이름을 넣는다.
    - 그다음 `extra`의 값 중 아직 없는 것을 뒤에 더한다(AI는 더하기만, 스펙 8).
    - 중복은 없다.
  - `kidBoxHtml(dish, lines): string`
    - 다음 셋이 하나라도 있으면 `.howto-kid` 상자 하나를 만든다:
      - 팁: 기본 요리는 `home.kidTip`, 내 레시피는 `kidInfo.tip`
      - 바꿀 점 목록: `kidInfo.changes`, `<ul>`
      - kidSafety 결과
    - 제목 `👶 아이랑 먹는다면`.
    - 알레르기·질식 줄은 `.kid-warn`이다.
    - 고정 문구는 `.kid-note`.
    - 셋 다 없으면 `""`.
    - `howToHtml`에 있는 지금의 kidTip 상자를 이것으로 바꾼다. `openReady`(opt.kid)와 요리 모드 `kidNoHtml`의 kidTip 상자는 그대로 둔다.
  - `myMetaHtml`: source가 있으면 `<button class="src-open" data-video="${escAttr(videoId)}">▶ 원본 영상 보기</button>`를 더한다. `openHowTo`의 `sh.onclick`에서 `.src-open`이면 `openExternal("https://www.youtube.com/watch?v="+encodeURIComponent(id))`. videoId가 `/^[A-Za-z0-9_-]{11}$/`가 아니면 버튼을 만들지 않는다.

- [ ] **Step 1: Write the failing tests**
  - `kidsafety.test.js`(페이지 열고 `page.evaluate`로 순수 함수 확인)
    - `kidSafety 맞추기`:
      - `["방울토마토","콩나물","닭가슴살","양배추","간장"]` → allergens `["밀","대두","토마토","닭고기"]`(목록 순서), choking `["방울토마토"]`.
      - `["가게","양배추"]` → 둘 다 빈 배열.
      - `extra:{allergens:["참깨","대두"],choking:["포도"]}`를 `["두부"]`와 → allergens `["대두","참깨"]`, choking `["포도"]`.
    - `기본 요리에도 표시`: `된장찌개` 만드는 법에 `.howto-kid .kid-warn`이 있고 `대두`와 `밀`이 들어 있다. `아이 알레르기는 꼭 직접 확인하세요`가 있고, 기존 kidTip 글도 그대로 있다.
    - `걸리는 것 없는 요리`: 고정 목록에 하나도 안 걸리고 kidTip도 없는 기본 요리(테스트 안에서 `HOME_DISHES`를 돌며 찾는다. 없으면 이 경우는 `kidBoxHtml`을 직접 불러 확인) → 상자 없음.
  - `mycook.test.js`
    - `원본 영상 보기`: 버튼을 누르면 `window.open`이 `https://www.youtube.com/watch?v=abcdefghijk`로 불린다(addInitScript로 `window.open`을 기록하게 바꾼다). 붙여넣기로 만든 레시피(source null)에는 버튼이 없다.
    - `👶 상자(내 레시피)`: `kid:{tip:"매운 고춧가루는 빼 주세요",changes:["간장 반만"],allergens:["참깨"],choking:[]}`와 재료 계란 → 상자에 tip, `간장 반만`, `⚠️ 알레르기 확인: 계란·참깨`, 고정 문구가 있다.
    - `장바구니 담기`: 내 레시피 만드는 법 → `🛒 이 재료 장바구니에 담기` → `et_cart`(`CART_KEY`)에 계란이 담긴다.
- [ ] **Step 2: Run to verify they fail** — `node --test cook/tests/kidsafety.test.js cook/tests/mycook.test.js` → FAIL
- [ ] **Step 3: Implement as in Interfaces** (CSS: `.kid-warn{color:var(--accent-2, #c0392b);font-weight:700}`처럼 기존 변수로, `.kid-note{font-size:12px;color:var(--muted)}`)
- [ ] **Step 4: Run full suite** — `timeout 290 node --test cook/tests/*.test.js` → PASS. 기존 howto 테스트가 kidTip 상자의 정확한 글을 보고 있다면 상자 글이 늘어난 것만 맞추고, 아무 기대도 지우지 않는다.
- [ ] **Step 5: Commit** — `전자혀(cook): 만드는 법 — 원본 영상·아이랑 먹는다면·알레르기/질식 표시`

---

### Task 3: 내 레시피 고치기

**Files:**
- Modify: `cook/index.html` (새 함수 `openMyEdit`, `saveMyEdit`; `myMetaHtml`에 `✏️ 고치기` 버튼; `openHowTo` 클릭 처리; CSS)
- Test: `cook/tests/myedit.test.js`

**Interfaces:**
- Consumes: `loadMyRecipes`, `saveMyRecipes`, `syncMyRecipes`, `uniqueMyName`, `loadCookServ`/`saveCookServ`, `KID_LOG_KEY`, Task 1의 `stepTimerSec`.
- Produces:
  - `openMyEdit(id: string): void`
    - `#dishSheet`에 고치기 화면을 그린다(`.dishsheet.myedit`).
    - `input.me-name`
    - 재료 줄마다 `input.me-n`, `input.me-a`(type=number, step=any, 빈칸이면 양 없음), `input.me-u`, `button.me-del-ing`
    - `button.me-add-ing`
    - 단계마다 `textarea.me-step`, `button.me-del-step`
    - `button.me-save`, `button.me-cancel`, 오류 칸 `.me-err`
    - 지우기는 화면에서만 줄을 없앤다(저장 전까지 저장소는 그대로).
  - `saveMyEdit(id: string, form: {name, ingredients:[{n,a,u}], steps:[{text, i}]}): {ok:true, name} | {ok:false, msg}`
    - 순수 저장 함수. `i`는 원래 단계 번호(지운 단계는 빠짐).
    - 검사는 Global Constraints 문구로 한다.
    - 이름이 바뀌면 `uniqueMyName`(자기 자신을 뺀 이름들 기준)을 거친다.
    - `cj_cook_serv`·`cj_kid_log`에서 옛 이름 키를 새 이름으로 옮긴다.
    - 단계는 원래 `{sec,estimated,sig}`를 이어받는다. 글이 바뀌었고 `stepTimerSec(새 글)>0`이면 `sec`를 그 값으로, `estimated:false`.
    - `kid.splitBefore`는 남은 단계 번호로 옮기고, 가리키던 단계가 지워졌으면 0.
    - 저장 후 `syncMyRecipes()`.
  - 저장 성공하면 토스트 `고쳤어요` → `openHowTo(새 이름)`. 취소하면 `openHowTo(원래 이름)`.

- [ ] **Step 1: Write the failing tests** (`myedit.test.js`, `mycook.test.js`의 하네스 재사용, 픽스처 레시피 `곰네 달걀장` 4인분 계란 6개·간장 5큰술, 단계 3개)
  - `고치기 열기`: 만드는 법 `✏️ 고치기` → `4인분 기준`, 이름 칸 `곰네 달걀장`, 재료 2줄(계란 6 개), 단계 3칸이 보인다. 기본 요리 만드는 법에는 `✏️ 고치기`가 없다.
  - `양 고치기`: 계란 6→8, 저장 → `고쳤어요`. 만드는 법(4인분)에 계란 `8개`, 2인분 칩이면 `4개`. 저장소의 `ingredients[0].a === 8`.
  - `글을 고치면 시간도`: 1단계 글 "계란을 9분 삶아요." 저장 → 요리 모드 1단계 `⏱ 9:00 타이머 시작`(약 없음). 2단계(글 안 고침, estimated) → `⏱ 약 2:00 타이머 시작` 그대로.
  - `단계·재료 지우기`: 2단계 🗑, 간장 🗑, 저장 → 단계 2개, 재료 1개. 원래 `splitBefore:3`이면 저장 후 `2`.
  - `재료 더하기`: `+ 재료 더하기` → 새 줄에 `설탕`/`1`/`큰술` → 저장 → 만드는 법(4인분)에 설탕 `1큰술`.
  - `다 지우면 저장 안 됨`: 재료 줄 모두 🗑 → 저장 → `.me-err`가 `재료를 하나 이상 남겨 주세요`. 저장소는 그대로(재료 2개). 단계 모두 🗑 → `단계를 하나 이상 남겨 주세요`. 이름을 비움 → `이름을 적어 주세요`.
  - `이름 고치기`:
    - 이름을 `된장찌개`로 → 저장된 이름 `된장찌개 (내 레시피)`.
    - 다시 고치기에서 이름을 그대로 두고 저장 → 이름 그대로(`(내 레시피) (내 레시피)` 안 됨).
    - 처음 이름에 `cj_cook_serv`·`cj_kid_log` 기록을 넣어 두었다면 새 이름 키로 옮겨지고 옛 키는 없다.
  - `취소`: 계란 6→9 후 취소 → 만드는 법에 계란 `6개`, 저장소 그대로.
  - `XSS`: 이름을 `<img src=x onerror=window.__x=1>`로 저장 → 목록·만드는 법에 글자 그대로 보이고, `window.__x`는 undefined.
- [ ] **Step 2: Run to verify they fail** — `node --test cook/tests/myedit.test.js` → FAIL
- [ ] **Step 3: Implement as in Interfaces**
- [ ] **Step 4: Run full suite** — `timeout 290 node --test cook/tests/*.test.js` → PASS
- [ ] **Step 5: Commit** — `전자혀(cook): 내 레시피 고치기 — 이름·재료·단계`

---

### Task 4: 링크 칸 다듬기·지우기 정리·캐시

**Files:**
- Modify: `cook/index.html` (`#shortsGo`·`#shortsTextGo` 처리, `deleteMyRecipe`), `cook/sw.js`(v24)
- Modify: `cook/tests/privacy.test.js`, `cook/tests/senses.test.js` (v24)
- Test: `cook/tests/myrecipe.test.js`(추가)

**Interfaces:**
- Consumes: M1의 `convertRecipe`, `SHORTS_MSG`, `deleteMyRecipe`.
- Produces:
  - `normalizeLink(s: string): string`: 앞뒤 공백 제거. `youtube.com/`, `www.youtube.com/`, `m.youtube.com/`, `youtu.be/`로 시작하면 앞에 `https://`를 붙인다. 나머지는 그대로.
  - 붙여넣기 8000자 초과 → 보내지 않고 `글이 너무 길어요. 재료와 만드는 순서 부분만 붙여넣어 주세요`.
  - `deleteMyRecipe`: 지운 이름의 `cj_cook_serv[name]`와 `cj_kid_log[name]`도 지운다.

- [ ] **Step 1: Write the failing tests** (`myrecipe.test.js`에 추가)
  - `https 없는 링크`: `youtube.com/shorts/abcdefghijk` 입력 → 보낸 본문 `{url:"https://youtube.com/shorts/abcdefghijk"}`.
  - `너무 긴 글`: 8001자 붙여넣기 → 요청 0번, 문구가 보인다.
  - `지우면 기록도`: 저장소에 `cj_cook_serv:{"곰네 달걀장":4}`, `cj_kid_log:{"곰네 달걀장":{good:2,…}}`를 넣고 지우기 → 둘 다 그 키가 없다. 다른 요리 키는 남는다.
  - privacy·senses: 캐시 `jeonjahyeo-v24`.
- [ ] **Step 2: Run to verify they fail** — `node --test cook/tests/myrecipe.test.js` → FAIL
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run full suite** — `timeout 290 node --test cook/tests/*.test.js` 와 `cd cook/server && npm test` → 모두 PASS
- [ ] **Step 5: Commit** — `전자혀(cook): 링크 칸 다듬기·지운 레시피 기록 정리`

---

### Task 5: 기본 요리도 ✏️ 고치기 (사용자 요청 2026-12-12: "원래 전자혀 앱에 있던 요리들도 포함")

알레르기·질식 표시와 👶 상자는 Task 2에서 이미 모든 요리에 붙는다. 이 작업은 기본 요리(HOME_DISHES)에도 고치기를 연다. 기본 요리는 바꾸지 않고 **내 레시피로 복사해서** 고친다.

**Files:** Modify `cook/index.html` (`howToHtml`, `openHowTo`, `openMyEdit`, `saveMyEdit`, `myRecipeToHome`, `myListHtml`). Test: `cook/tests/myedit.test.js`.

**Interfaces:**
- `homeToMyRecipe(h): recipe`(저장 전 초안)
  - `{name: uniqueMyName(h.name), servings:2, ingredients: h.ing → {n,a,u}`(`t`만 있는 재료는 `{n,a:null,u:t}`)`, steps: h.steps → {text, sec: stepTimerSec(text), estimated:false, sig: h.why[i].sig||"", why: h.why[i].w||""}, source:null, from: h.name, warnings:[], kid: h.kidTip?{tip:h.kidTip,changes:[],allergens:[],choking:[],splitBefore:0}:null}`
  - `id`와 `savedAt`는 저장할 때 붙인다.
- `myRecipeToHome`: `step.why`가 있으면 `why[i] = {w: step.why, sig}`. 기본 요리에서 가져온 설명이 요리 모드에 그대로 나온다. `from`이 있으면 emoji는 원래 요리 것을 쓴다.
- `openMyEdit(id, draft?)`: `draft`가 있으면 저장 전 초안을 고친다. 저장하면 새 레시피로 맨 앞에 넣는다. 취소하면 원래 기본 요리 만드는 법으로 돌아간다.
- 기본 요리(HOME, `!h.mine`) 만드는 법에 `✏️ 내 레시피로 고치기` 버튼을 둔다.
- `myMetaHtml`: `from`이 있으면 `📒 ${from}에서 고친 내 레시피`.
- 내 레시피 목록의 아이콘: `from`이 있으면 📒, 없으면 🎬.

- [ ] Step 1: 테스트(`myedit.test.js`)
  - `기본 요리 복사해서 고치기`: `된장찌개` 만드는 법 → `✏️ 내 레시피로 고치기` → 이름 칸 `된장찌개 (내 레시피)`, `2인분 기준`, 된장 2큰술 → 된장을 1로 바꿔 저장.
    - `된장찌개 (내 레시피)` 만드는 법(2인분)에 된장 `1큰술`.
    - 원래 `된장찌개`는 `2큰술` 그대로.
    - 내 레시피 목록에 📒.
  - `복사본 요리 모드`: 된장찌개 3단계("7~8분")의 타이머 `⏱ 7:00 타이머 시작`이고 "약"이 없다. 원래 `why`가 있는 기본 요리(`why` 필드가 있는 첫 요리)를 복사하면 그 단계의 💡 설명이 원래 글과 같다.
  - `복사 취소`: 고치기 → 취소 → `된장찌개` 만드는 법이고 내 레시피는 0개.
  - 내 레시피에는 `✏️ 내 레시피로 고치기`가 없고 `✏️ 고치기`만 있다.
- [ ] Step 2: FAIL 확인 → Step 3: 구현 → Step 4: 전체 PASS → Step 5: 커밋 `전자혀(cook): 기본 요리도 내 레시피로 복사해서 고치기`
