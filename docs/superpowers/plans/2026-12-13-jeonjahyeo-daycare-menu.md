# 전자혀 어린이집 식단 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 어린이집 식단표 사진 1장을 서버가 읽어 날짜별 점심·간식으로 저장하고, 오늘 추천과 "이번 주 저녁"이 낮 메뉴와 겹치지 않게 아이 저녁을 고른다.

**Architecture:** 서버(Cloudflare Worker)에 `POST /api/menu` 경로를 더하고, 사진 읽기는 새 파일 `server/src/menu.js`(지시문·스키마·정리)가 맡는다. 앱은 `index.html` 안에 새 화면 `view-daycare`와 순수 함수 묶음(저장·같은 요리·주재료·종류·주 범위·저녁 고르기)을 더하고, 기존 `pickToday`에 낮 메뉴 규칙을 끼운다.

**Tech Stack:** 바닐라 JS 단일 파일 PWA, Playwright(`node --test`), Cloudflare Worker + `@anthropic-ai/sdk`(서버 테스트는 `node --test`, 가짜 deps 주입).

**Spec:** `docs/superpowers/specs/2026-12-12-jeonjahyeo-daycare-menu-design.md`

## Global Constraints

- 브랜치 `ccr-f882a2f6-n94vfi`에서만 작업·푸시. PR·머지 금지.
- 커밋 메시지 `전자혀(cook): …` + 세션 꼬리줄. 커밋·코드 주석에 모델 이름 금지(`wrangler.toml`의 `MODEL` 값만 예외).
- 사진·메뉴 결과를 서버가 저장하거나 기록하지 않는다. 로그는 `console.error("menu_error", code)` 형태의 오류 코드만.
- 사진은 휴대폰에도 저장하지 않는다(메모리에서만 쓰고 버림).
- 하루 횟수 제한은 레시피와 같은 통: 기기 `DEVICE_DAILY`(10) / 전체 `GLOBAL_DAILY`(300), `takeQuota` 재사용.
- 사진 줄이기: 긴 변 최대 1600px, JPEG 품질 0.8. 서버는 base64 문자열 길이 4,000,000 초과면 `bad_input`.
- 응답 정리: day 1~31 정수, 메뉴 이름 trim 후 1~20자, 하루 lunch·snack 각 최대 8개, 그 밖은 버림. 식단표가 아니면 `{ok:false, reason:"not_menu"}`.
- 첫 사진 안내 문구(그대로): "사진은 메뉴를 읽는 데만 쓰고 저장하지 않아요. 아이 이름이 보이면 가리고 올려 주세요."
- 저장 키: `cj_daycare_menu` = `{ "YYYY-MM-DD": {lunch:[], snack:[]} }`, `cj_week_dinner` = `{start:"YYYY-MM-DD", days:[이름×5]}`. 식단 저장 시 넣은 달보다 4달 이상 앞선 날짜는 지움(직전 3달은 유지).
- `RECIPE_API`가 비어 있으면 사진 넣기 버튼만 숨긴다(보기·저녁 짜기는 됨).
- 저녁 후보 = `HOME` 중 `kid:true`이고 `mine`이 아닌 요리. 아이 저녁에 매운 요리 금지(kid 요리는 이미 매운 것 없음 — home.test가 보장).
- 오늘 추천 반영은 who가 `kid`·`family`일 때만, 결과 카드에 한 줄 "🏫 오늘 점심 {점심 첫 메뉴} — 겹치지 않게 골랐어요".
- 터치 버튼 최소 높이 44px, 기존 시트·카드 스타일 따름.
- 서비스워커 캐시 `jeonjahyeo-v27` → `jeonjahyeo-v28` (sw.js, tests/privacy.test.js, tests/senses.test.js 세 곳 함께).
- 테스트: 앱 `cd cook && timeout 290 node --test tests/*.test.js`, 서버 `cd cook/server && npm test`.

## Review Focus

1. **세로로 긴/아주 큰 사진(4000×3000 이상, PNG)** — 줄인 뒤 4MB 아래로 보내져야 하고 서버 `bad_input`이 나면 "사진이 너무 커요" 안내. → Task 2 테스트 `큰 사진은 1600px로 줄여 보낸다`.
2. **서버가 year/month를 null로 줌** — 저장 전에 "몇 월 식단인가요?" 이번 달/다음 달을 반드시 고르게. 12월에 "다음 달"은 다음 해 1월. → Task 2 테스트 `월을 못 읽으면 묻고, 12월의 다음 달은 다음 해 1월`.
3. **낮 메뉴가 저녁 후보를 거의 다 막는 날** — 그래도 저녁 하나는 나와야 하고, 딱 지키는 규칙(같은 요리·주 안 중복)은 끝까지 지켜야 한다(되도록 규칙만 푼다). → Task 3 테스트 `되도록 규칙이 다 막아도 하나는 고른다`.
4. **주말·연말 경계** — 토요일엔 다음 주 월~금, 금요일엔 그날 하루만 활성, 월 경계(12/29~1/2)도 날짜가 맞아야. → Task 3 테스트 `weekRange 경계`.
5. **오프라인·서버 오류·타임아웃** — 읽는 중 표시가 사라지고 안내가 뜨며 기존 저장 식단은 그대로. → Task 2 테스트 `서버 오류면 안내하고 기존 식단은 그대로`.

---

### Task 1: 서버 `POST /api/menu`

**Files:**
- Create: `cook/server/src/menu.js`
- Modify: `cook/server/src/index.js`
- Test: `cook/server/test/menu.test.js`, `cook/server/test/handler.test.js`

**Interfaces:**
- Produces:
  - `export const MENU_SCHEMA` (json_schema: `{ok:boolean, year:integer|null, month:integer|null, days:[{day:integer, lunch:string[], snack:string[]}]}`)
  - `export const MENU_PROMPT` (지시문: 사진 속 식단표에서 날짜별 점심·간식 메뉴 이름만, 지어내지 말 것, 식단표가 아니면 ok:false, 연·월이 안 보이면 null, 알레르기 번호·칼로리 숫자는 빼기, 한국어)
  - `export async function askMenu(imageB64, env) -> object` (askClaude와 같은 타임아웃·오류 처리, content는 `[{type:"image",source:{type:"base64",media_type:"image/jpeg",data}}, {type:"text",text:"이 식단표를 정리해 줘"}]`)
  - `export function cleanMenu(raw) -> {ok:true,year,month,days} | {ok:false,reason:"not_menu"}`
  - 경로 `/api/menu` (앱은 `RECIPE_API`의 `/api/recipe`를 `/api/menu`로 바꿔 부른다)
- deps 주입 이름: `askMenu` (handle의 `deps`로 바꿔 끼울 수 있게)

- [ ] **Step 1: cleanMenu 실패 테스트 작성** (`menu.test.js`)
  - `cleanMenu({ok:false,...})` → `{ok:false, reason:"not_menu"}`
  - day 0, 32, 1.5, "3" 은 버림; 같은 day가 두 번이면 메뉴를 합치고 중복 제거
  - 이름 `"  카레라이스 "` → `"카레라이스"`; 21자·빈 문자열·숫자형은 버림
  - lunch 10개 → 앞 8개
  - year 1999/3000, month 0/13 → null; year 2026, month 12 → 그대로
  - 남은 days가 0개면 `not_menu`
  - days는 day 오름차순
- [ ] **Step 2: 실행해 실패 확인** — Run: `cd cook/server && node --test test/menu.test.js` Expected: FAIL (모듈 없음)
- [ ] **Step 3: `menu.js` 구현** — `MENU_SCHEMA`, `MENU_PROMPT`, `askMenu`, `cleanMenu`. year 유효 범위 2020~2100.
- [ ] **Step 4: handler 실패 테스트 추가** (`handler.test.js`, 기존 `setup()`에 `askMenu` 가짜 deps 추가, `call(...,{path:"/api/menu"})`)
  - `{image:"<짧은 base64>"}` → 200, `cleanMenu` 결과, `calls.menu===1`, 쿼터 키 `d:${DAY}:${DEV}`가 1 증가 (레시피와 같은 통)
  - image 없음 / 문자열 아님 / 길이 4,000,001 → 400 `bad_input`, AI 호출 0
  - 기기 한도 도달(`d:…`=10) → 429 `device_limit`, AI 호출 0
  - askMenu가 `{code:"upstream"}` throw → 502 `upstream`, `console.error` 첫 인자 `"menu_error"`이고 두 번째 인자 외 다른 인자 없음
  - OPTIONS `/api/menu` → 204, 잘못된 Origin → 403
- [ ] **Step 5: 실행해 실패 확인** — Run: `cd cook/server && npm test` Expected: 새 handler 테스트 FAIL (`not_found`)
- [ ] **Step 6: `index.js` 라우팅** — 경로가 `/api/recipe`·`/api/menu` 둘 중 아니면 `not_found`. Origin·OPTIONS·method·device 검사는 공통. `/api/menu`는 image 검사 → takeQuota → `d.askMenu` → `cleanMenu`. 오류 로그 이름은 경로별(`recipe_error`/`menu_error`).
- [ ] **Step 7: 통과 확인** — Run: `cd cook/server && npm test` Expected: 전부 PASS
- [ ] **Step 8: 커밋·푸시** — `전자혀(cook): 서버 식단표 사진 읽기 /api/menu`

### Task 2: 어린이집 식단 화면 — 사진 넣기·확인·고치기·저장

**Files:**
- Modify: `cook/index.html` (더보기 목록 버튼, `<section id="view-daycare">`, `MORE_VIEWS`에 `"daycare"`, CSS, JS)
- Test: `cook/tests/daycare.test.js` (새 파일; 가짜 서버는 `tests/myhelpers.js`의 `withApp`처럼 `page.route("https://api.test/**")` + `window.RECIPE_API_OVERRIDE="https://api.test/api/recipe"`, 날짜는 `page.clock.install({time:new Date("2026-12-09T09:00:00")})` — 화요일)

**Interfaces:**
- Produces (전역 함수, Task 3·4가 씀):
  - `DAYCARE_KEY="cj_daycare_menu"`, `WEEK_KEY="cj_week_dinner"`
  - `loadDaycare() -> {[iso]:{lunch:string[],snack:string[]}}` (깨진 값은 `{}`; 배열 아닌 칸은 `[]`)
  - `saveDaycareMonth(year, month, days) -> void` — 그 달 날짜를 덮어쓰고(그 달의 기존 날짜는 지움), `year*12+month`와 차이가 3보다 큰(4달 이상 앞선) 달 지우기, 저장 후 `localStorage.removeItem(WEEK_KEY)`
  - `daycareFor(iso) -> {lunch,snack}|null`
  - `isoDate(d: Date) -> "YYYY-MM-DD"` (현지 시각 기준)
  - `menuApi() -> string` = `RECIPE_API ? RECIPE_API.replace(/\/api\/recipe$/,"/api/menu") : ""`
  - `shrinkPhoto(file) -> Promise<string>` base64(접두어 없이), 긴 변 ≤1600, `image/jpeg` 0.8
  - `renderDaycare()` — 화면 다시 그리기 (Task 3가 주 저녁 부분을 이 안에서 부름)
- 화면 요소 이름(테스트가 씀): `#dcPick`(📷 식단표 사진 넣기, `RECIPE_API` 없으면 hidden), `#dcFile`(input file accept=image/*), `#dcStatus`, `#dcEdit`(확인 표), `.dc-row[data-day]`, `.dc-row input[data-k=lunch|snack]`, `#dcMonthAsk [data-m=this|next]`, `#dcSave`, `#dcWeek`(Task 3).
- 개인정보 안내 한 번: `cj_daycare_notice_seen`="1"이면 다시 안 띄움. `confirm()`이 아니라 시트 안 문구 + "알겠어요" 버튼(`#dcNoticeOk`) 후 파일 고르기 열기.

- [ ] **Step 1: 실패 테스트 작성** (`daycare.test.js`)
  - `더보기에 🏫 어린이집 식단이 있고 누르면 화면이 열린다` — `[data-go=daycare]` 클릭 → `#view-daycare.active`, 제목 "어린이집 식단"
  - `서버 주소가 없으면 사진 넣기 버튼이 숨는다` — override 없이 → `#dcPick` hidden
  - `첫 사진 때만 안내를 보여 준다` — 첫 `#dcPick` 클릭에 안내 문구(Global Constraints 그대로) 보이고, `#dcNoticeOk` 후 두 번째 클릭엔 안 보임
  - `사진을 보내고 읽은 식단을 날짜별로 보여 준다` — `setInputFiles("#dcFile", 작은 PNG 버퍼)`; 요청 본문 `image`가 문자열이고 `data:` 접두어 없음, 요청 URL이 `/api/menu`; 응답 `{ok:true,year:2026,month:12,days:[{day:1,lunch:["카레라이스","미역국"],snack:["바나나"]}, {day:2,...}]}` → `.dc-row[data-day="2026-12-01"]` 점심 입력값 "카레라이스, 미역국"; 읽는 중에 `#dcStatus`에 "읽는 중이에요"
  - `고쳐서 저장하면 쉼표로 나뉘어 저장된다` — 점심 칸을 "짜장밥, 계란국 ,"으로 바꿔 `#dcSave` → `loadDaycare()["2026-12-01"].lunch` = `["짜장밥","계란국"]`
  - `월을 못 읽으면 묻고, 12월의 다음 달은 다음 해 1월` — `year:null,month:null` 응답 → `#dcMonthAsk` 보이고 `[data-m=next]` 후 저장 → 키 `2027-01-01` 존재
  - `같은 달을 다시 넣으면 덮어쓰기 전에 묻는다` — 저장된 12월 있는 상태에서 다시 저장 시 `dialog` 메시지에 "덮어" 포함; dismiss하면 기존 값 유지
  - `3달 지난 식단은 지운다` — 미리 `2026-08-05`, `2026-09-05` 저장 → 12월 저장 후 8월 키 없음, 9월 키 있음
  - `큰 사진은 1600px로 줄여 보낸다` — 4000×2000 PNG(테스트 안에서 canvas로 만든 dataURL을 버퍼로) → 서버가 받은 base64를 페이지에서 Image로 열어 너비 ≤1600, 길이 < 4,000,000
  - `서버 오류면 안내하고 기존 식단은 그대로` — 502 `upstream` / `not_menu` / abort 각각 → `#dcStatus` 안내 문구(각각 "잠시 뒤 다시", "식단표 사진이 아닌 것 같아요", "인터넷 연결") 보이고 `#dcEdit` 비어 있음, 기존 저장값 그대로; `device_limit`은 "오늘은 더 읽을 수 없어요"
  - `사진은 어디에도 저장하지 않는다` — 저장 후 `localStorage` 전체 값에 `"image"`·`base64`·`data:image` 없음
- [ ] **Step 2: 실행해 실패 확인** — Run: `cd cook && node --test tests/daycare.test.js` Expected: FAIL
- [ ] **Step 3: 구현** — 더보기 목록 맨 앞(맛 계산 위)이 아닌 "식단" 바로 아래에 `data-go="daycare"` 버튼(🏫, "어린이집 식단", "식단표 사진으로 저녁 안 겹치게"). 화면 헤더는 기존 `view-fridge` 모양. 요청은 레시피 요청처럼 `X-Device-Id: deviceId()`, 35초 AbortController. 실패 코드→문구 표는 레시피 쪽 표를 따라 새로 만든다.
- [ ] **Step 4: 통과 확인** — Run: `cd cook && node --test tests/daycare.test.js` Expected: PASS
- [ ] **Step 5: 커밋·푸시** — `전자혀(cook): 어린이집 식단 사진 넣기·확인·저장`

### Task 3: 저녁 고르기 규칙 + 이번 주 저녁

**Files:**
- Modify: `cook/index.html`
- Test: `cook/tests/daycare.test.js` (추가)

**Interfaces:**
- Consumes: `loadDaycare`, `daycareFor`, `isoDate`, `renderDaycare`, `WEEK_KEY` (Task 2); `HOME`, `loadKidLog`, `findDish`, `dishLines`, `addToCart`, `updateCartBadge`, `openReady`/만드는 법 열기 (기존)
- Produces:
  - `sameDish(a: string, b: string) -> boolean` — 공백 지운 뒤 같거나 한쪽이 다른 쪽을 포함(2자 이상일 때만 포함 비교)
  - `dishHits(h, menuNames: string[]) -> boolean` — `[h.name, ...(h.alias||[])]` 중 하나라도 `sameDish`
  - `mainProtein(text: string) -> "닭"|"돼지"|"소"|"생선"|"해물"|"계란"|"두부"|null`
  - `dishProtein(h) -> 같은 값` (이름 + 재료 이름에서)
  - `dishType(text: string) -> "국"|"밥"|"면"|"튀김"|null` (국=국·찌개·탕·전골, 밥=볶음밥·덮밥·비빔밥·카레·주먹밥·김밥, 면=면·국수·파스타·우동·짜장, 튀김=튀김·전·부침·까스)
  - `pickDinner({iso, day, usedNames, prevProtein, exclude}) -> {dish, relaxed}` — `day`=`{lunch,snack}|null`
  - `weekRange(now: Date) -> {start: iso, days: iso[5], active: boolean[5]}` — 월~금이면 그 주 월~금, 오늘 이전 active=false; 토·일이면 다음 주 월~금 전부 active
  - `planWeek(now: Date, force?: boolean) -> {start, days:[이름|null ×5]}` — `WEEK_KEY`에 같은 start가 있으면 그대로, 없거나 force면 새로 짜서 저장
- 화면 요소: `#dcWeek` 안 `.wk-row[data-iso]`, `.wk-dinner[data-name]`(누르면 만드는 법), `.wk-swap[data-i]`(🔄), `#wkCart`("🛒 N가지 재료 장바구니에 담기"), 식단 없는 주는 `.wk-note` "식단표를 넣으면 더 잘 맞춰요", 지난 날 `.wk-row.past`.

점수(낮을수록 좋음, 숫자는 실행자 재량이되 순서는 이대로): 점심 주재료와 같음 > 점심 종류와 같음 > 어제 저녁 주재료와 같음 > 아이 "안 먹어요"(`no>0`) > `level` + 무작위 0~0.5. 딱 지킴(낮 메뉴 같은 요리, 주 안 중복)으로 후보가 0이면 주 안 중복만 남기고, 그래도 0이면 아무 kid 요리. `relaxed`는 딱 지킴을 하나라도 푼 경우 true.

- [ ] **Step 1: 실패 테스트 작성**
  - `sameDish: 포함·공백·한 글자` — ("닭갈비덮밥","닭갈비")→true, ("카레 라이스","카레라이스")→true, ("국","미역국")→false, ("김밥","김치")→false
  - `mainProtein·dishType 낱말표` — "닭갈비덮밥"→닭/밥, "고등어구이"→생선/null, "미역국"→null/국, "새우볶음밥"→해물/밥, "두부조림"→두부/null, "짜장면"→null/면, "돈까스"→돼지/튀김
  - `점심과 같은 요리는 저녁에 안 나온다` — kid 요리 하나의 이름을 점심에 넣고 `pickDinner`를 50번 → 한 번도 그 요리 아님; alias로 넣어도 마찬가지
  - `되도록 점심 주재료를 피한다` — 점심 "닭갈비덮밥" → 50번 중 `dishProtein==="닭"`이 0번(닭 아닌 kid 후보가 충분하므로)
  - `되도록 규칙이 다 막아도 하나는 고른다` — `usedNames`에 kid 요리 전부에서 하나 뺀 목록 → 그 하나가 나옴, relaxed false; 전부 넣으면 dish가 null 아님, relaxed true
  - `weekRange 경계` — 2026-12-09(수) → start 2026-12-07, active [F,F,T,T,T]; 2026-12-11(금) → active [F,F,F,F,T]; 2026-12-12(토) → start 2026-12-14 전부 T; 2026-12-30(수) → days 끝 2027-01-01
  - `이번 주 저녁: 5줄, 주 안 중복 없음, 다시 열어도 같다` — 식단 저장 상태에서 `#dcWeek .wk-row` 5개, 활성 줄 이름 중복 없음, 화면 다시 열어도 같은 이름; 지난 날 줄은 `.past`이고 저녁 칸 없음, 낮 메뉴는 보임
  - `🔄은 그 날만 바꾸고 낮 메뉴·주 중복 규칙을 지킨다` — `.wk-swap[data-i=3]` 10번 → 다른 날 이름 그대로, 매번 그날 낮 메뉴와 같은 요리 아님, 다른 날과 중복 없음
  - `식단을 다시 저장하면 주 저녁을 새로 짠다` — `saveDaycareMonth` 후 `WEEK_KEY` 없음
  - `식단 없는 주는 평소 규칙 + 한 줄` — 빈 식단 → `.wk-note` "식단표를 넣으면 더 잘 맞춰요", 5줄 모두(활성인 날) 이름 있음
  - `장바구니에 남은 날 재료를 한 번에 담는다` — `#wkCart` 문구가 활성 날 수 N과 맞고, 누르면 `loadCart()` 의 `from`에 그 요리 이름들이 들어감, 토스트 "담았어요"
  - `저녁 이름을 누르면 만드는 법 시트가 열린다` — `.wk-dinner` 클릭 → `#dishSheet.show`
- [ ] **Step 2: 실행해 실패 확인** — Run: `cd cook && node --test tests/daycare.test.js` Expected: 새 테스트 FAIL
- [ ] **Step 3: 구현** — 위 Interfaces 함수 + `#dcWeek` 그리기. 식단 화면이 열릴 때와 저장 직후 `planWeek` 호출. 인분은 `TODAY_SERV.kid`(없으면 2).
- [ ] **Step 4: 통과 확인** — Run: `cd cook && node --test tests/daycare.test.js` Expected: PASS
- [ ] **Step 5: 커밋·푸시** — `전자혀(cook): 낮 메뉴와 안 겹치는 이번 주 저녁`

### Task 4: 오늘 추천 연결 · 개인정보 · 출시 문서 · 캐시

**Files:**
- Modify: `cook/index.html` (`pickToday`, `renderToday`), `cook/privacy.html`, `cook/docs/RELEASE.md`, `cook/sw.js`, `cook/tests/privacy.test.js`, `cook/tests/senses.test.js`
- Test: `cook/tests/today.test.js` (추가), `cook/tests/privacy.test.js`

**Interfaces:**
- Consumes: `daycareFor`, `isoDate`, `dishHits`, `mainProtein`, `dishProtein`, `dishType` (Task 2·3)
- Produces: `pickToday(a, exclude)`가 `{dish, relaxed, lunch: string|null}`를 돌려준다(`lunch`는 규칙을 적용했을 때 점심 첫 메뉴, 아니면 null). 기존 호출부는 그대로 동작.

- [ ] **Step 1: 실패 테스트 작성** (`today.test.js`, `cj_daycare_menu`를 storage로 미리 넣고 시계를 고정)
  - `아이랑: 오늘 점심과 같은 요리·주재료를 피하고 🏫 한 줄을 보여 준다` — 오늘 점심 `["닭갈비덮밥"]` → "다른 거 보기" 15번 동안 이름이 점심과 sameDish 아님, 결과 글에 "🏫 오늘 점심 닭갈비덮밥 — 겹치지 않게 골랐어요"
  - `가족 다도 적용된다` — 같은 문구 보임
  - `혼자면 적용하지 않는다` — 🏫 문구 없음
  - `오늘 식단이 없으면 🏫 문구가 없다`
  - (`privacy.test.js`) `개인정보처리방침에 식단표 사진 항목이 있다` — 본문에 "식단표 사진", "cj_daycare_menu"가 아닌 사람 말 "어린이집 식단", "저장하지 않" 포함; 캐시 이름 `jeonjahyeo-v28`
- [ ] **Step 2: 실행해 실패 확인** — Run: `cd cook && node --test tests/today.test.js tests/privacy.test.js` Expected: 새 테스트 FAIL
- [ ] **Step 3: 구현**
  - `pickToday`: who가 kid/family이고 `daycareFor(오늘)`이 있으면 낮 메뉴 같은 요리는 빼고(다 빠지면 원래 pool), 점심 주재료·종류가 같으면 rank +5씩.
  - `renderToday`: 결과에 `.today-note.dc` 한 줄.
  - `privacy.html` 2장(기기 저장)에 "어린이집 식단(날짜별 점심·간식 이름)과 이번 주 저녁 목록" 추가, 3장(외부 연결)에 "식단표 사진은 메뉴를 읽는 데만 서버를 한 번 거쳐 Anthropic이 읽고, 우리 서버와 휴대폰에는 저장하지 않습니다. 아이 이름이 보이면 가리고 올려 주세요." 추가. `{{CONTACT_EMAIL}}` 자리표시는 그대로.
  - `docs/RELEASE.md` 데이터 안전 항목에 "사진(식단표): 수집·전송됨, 저장 안 함, 기능 제공 목적, 선택 사항" 추가.
  - 캐시 `v28` (세 곳).
- [ ] **Step 4: 전체 확인** — Run: `cd cook && timeout 290 node --test tests/*.test.js > /tmp/claude-0/s/343315855194/scratchpad/full.log 2>&1; tail -5 /tmp/claude-0/s/343315855194/scratchpad/full.log` Expected: fail 0. 그리고 `cd cook/server && npm test` Expected: fail 0.
- [ ] **Step 5: 커밋·푸시** — `전자혀(cook): 오늘 추천에 어린이집 점심 반영 + 개인정보 안내`

## Self-review notes
- 스펙 §6의 경로 `/menu` → 앱의 `RECIPE_API`가 `/api/recipe`로 끝나므로 `/api/menu`로 맞춤(같은 Worker, 같은 Origin 규칙).
- 스펙 §4.3 "만드는 법" → 기존 `openReady` 시트 재사용.
- 스펙 §7 "3달 지난 것 지우기" → 넣은 달 기준 월 차이 >3 삭제(12월 넣으면 8월 이하 삭제, 9~11월 유지).
