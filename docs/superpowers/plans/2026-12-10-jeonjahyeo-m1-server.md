# 전자혀 M1 — 쇼츠 링크 → 내 레시피 (서버 + 변환) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 찾기 탭 맨 위에 유튜브(쇼츠) 링크나 레시피 글을 넣으면, 작은 서버가 영상 설명·댓글을 읽어 AI로 레시피를 만들어 주고, 앱은 그것을 "내 레시피"로 저장해 기존 만드는 법·요리 모드·장바구니로 그대로 쓴다.

**Architecture:** 서버는 `cook/server/`의 Cloudflare Worker 하나(`POST /api/recipe`). 유튜브 Data API로 글을 모으고 Claude(가장 저렴한 등급)에 구조화 출력(JSON 스키마)으로 레시피를 받아, 검사·정리해 돌려준다. 아무것도 저장하지 않고, KV에는 하루 사용 횟수 숫자만 둔다. 앱(`cook/index.html`)은 받은 레시피를 `cj_my_recipes`에 저장하고, `HOME_DISHES` 항목 모양으로 바꿔 런타임 `HOME` 배열에 끼워 넣는다. 그러면 `findDish`·`allDishes`·`openHowTo`·`startCookMode`·장바구니가 손대지 않고 그대로 동작한다.

**Tech Stack:** Cloudflare Workers + Workers KV, wrangler 4, `@anthropic-ai/sdk`(서버), YouTube Data API v3, Node 22 `node --test`(서버 테스트, 가짜 fetch/KV/AI), 바닐라 JS + Playwright(앱 테스트, `page.route`로 가짜 서버).

**Spec:** `docs/superpowers/specs/2026-12-10-jeonjahyeo-shorts-recipe-design.md` (5.1 흐름, 5.2 형식, 5.3 앱 쪽 중 저장·표시·실패 화면, 5.5 서버, 5.6 방침 문구, 6. M1, 7, 9 비용)

### 이 계획에서 정한 것 (스펙 7번 "만드는 사람에게 맡김")
- **서버 자리: Cloudflare Workers.** 무료 등급(하루 10만 요청)으로 충분하고, 하루 횟수 세기에 쓸 KV가 같은 곳에 있으며, 가입이 이메일 하나로 끝난다. Vercel은 횟수 저장소를 따로 붙여야 한다.
- **AI 모델: `claude-haiku-5-5`** (앱 주인 선택 "가장 저렴한 등급"). 생각(thinking)은 끈다 — 글에서 뽑아 정리하는 일이라 필요 없고, 비용·대기 시간이 준다.
- **서버 전체 하루 한도: 300번.** 1회 약 입력 4천·출력 2.5천 토큰 ≈ 2.5원 → 300번 × 30일 ≈ 2.3만 원 < 월 상한 3만 원. 숫자는 `wrangler.toml`의 `[vars]`라 코드 수정 없이 바꿀 수 있다.
- **방침 문구(스펙 5.6)를 M1에 앞당긴다.** 링크 칸이 켜진 빌드가 테스터에게 가는 순간 링크·기기 번호가 서버로 가므로, 방침이 먼저 맞아야 한다. 플레이 데이터 보안 답변은 RELEASE.md에 "서버 켜는 날 바꿀 것"으로 적는다.
- **서버 주소가 없으면 링크 칸을 숨긴다.** 앱 주인이 Cloudflare에 배포하고 주소를 알려 주기 전까지 앱은 지금과 똑같다.
- M2로 미룸: 단계별 `sec`/`estimated`/`sig` 반영, 원본 영상 링크 버튼, 고치기 화면, 👶 상자 표시와 고정 알레르기 목록. 서버는 `kid`를 이미 돌려주고 앱은 저장만 해 둔다.

## Global Constraints

- 앱 본체는 `cook/index.html` + `cook/dishes.js`. 번들러·프레임워크 없음. 서버는 `cook/server/` 안에서만 npm 패키지를 쓴다.
- **비밀 키는 코드·저장소에 절대 넣지 않는다.** `ANTHROPIC_API_KEY`, `YOUTUBE_API_KEY`는 Cloudflare Worker의 비밀(Secret)로만. GitHub에는 배포용 `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`만.
- **서버는 아무것도 남기지 않는다.** `console.log`/`console.error`에 링크·영상 ID·글·AI 응답·기기 번호를 쓰지 않는다. 오류는 `console.error("recipe_error", code)` 꼴로 코드만.
- 서버 응답은 언제나 JSON. 실패는 `{ok:false, reason:<코드>}`. 코드와 HTTP 상태:
  | reason | 상태 | 뜻 |
  |---|---|---|
  | `bad_input` | 400 | url/text 없음·형식 틀림·글 20자 미만 또는 8000자 초과·기기 번호 형식 틀림 |
  | `not_youtube` | 400 | 인스타그램·틱톡 등 유튜브가 아닌 링크 |
  | `video_not_found` | 404 | 영상이 없거나 비공개 |
  | `no_recipe` | 200 | 글에 레시피가 없음(재료 0개 또는 단계 0개 포함) |
  | `device_limit` | 429 | 이 기기 오늘 10번 다 씀 |
  | `global_limit` | 429 | 서버 전체 오늘 300번 다 씀 |
  | `upstream` | 502 | 유튜브·AI 호출 실패, AI 응답이 형식에 안 맞음 |
  | `origin` | 403 | 허용 안 된 출처 |
- 허용 출처(CORS) 정확히: `capacitor://localhost`, `https://localhost`, `https://mungbws1031.github.io`. Origin 헤더가 없거나 다르면 403 `origin`. `OPTIONS` 예비 요청은 허용 출처에만 204.
- 기기 번호: 헤더 `X-Device-Id`, 형식 `/^[A-Za-z0-9-]{16,64}$/`. 앱은 처음 한 번 `crypto.randomUUID()`로 만들어 `cj_device_id`에 둔다. 개인 정보 아님.
- 하루 기준은 한국 날짜(UTC+9). 한도: 기기 10번(`DEVICE_DAILY`), 전체 300번(`GLOBAL_DAILY`). AI를 부르기 직전에만 센다 — 링크 오류·영상 없음은 세지 않는다.
- 앱 화면 문구(정확히):
  - 링크 칸 제목: `🎬 쇼츠 링크로 만들기`, 입력 칸 placeholder: `유튜브 링크를 붙여넣으세요`, 버튼: `레시피로 바꾸기`, 글 붙여넣기 열기 버튼: `📋 레시피 글 붙여넣기`
  - 진행: `영상 글을 읽고 있어요… (5~15초)`
  - `no_recipe`: `이 영상엔 레시피 글이 없어요. 설명란이나 댓글에 레시피가 있는 영상으로 해 보세요. 레시피 글이 있으면 붙여넣어도 돼요` + 버튼 `붙여넣기`
  - `not_youtube`: `아직 유튜브만 돼요. 레시피 글이 있으면 붙여넣어도 돼요` + 버튼 `붙여넣기`
  - 인터넷 없음(`navigator.onLine===false` 또는 fetch 실패): `인터넷이 연결되지 않았어요. 연결되면 다시 해 보세요`
  - `device_limit`: `오늘은 10번 다 썼어요. 내일 다시 해 보세요`
  - `global_limit`: `오늘은 사람이 많아요. 내일 다시 해 보세요`
  - `video_not_found`: `영상을 찾을 수 없어요. 링크를 다시 확인해 주세요`
  - `bad_input`: `링크나 레시피 글을 다시 확인해 주세요`
  - 그 밖(`upstream`, 시간 초과 35초, 알 수 없는 응답): `잠깐 문제가 생겼어요. 조금 뒤에 다시 해 보세요`
  - 저장 완료 토스트: `내 레시피에 저장했어요`
  - 목록 제목: `📒 내 레시피 (${개수})`, 지우기 확인: `“${이름}”을(를) 지울까요?`
- 커밋 메시지는 `전자혀(cook): …` 꼴, 끝에 세션 고정 줄 2개. 커밋·코드·문서에 모델 이름을 쓰는 곳은 `wrangler.toml`/`recipe.js`의 모델 ID 설정값 하나뿐.
- 작업 브랜치 `ccr-f882a2f6-n94vfi`에만 커밋·푸시. PR 만들지 않음.

## Review Focus

1. **기본 요리와 이름이 같은 영상**(예: "김치볶음밥"): 저장한 내 레시피를 누르면 기본 요리가 아니라 내 레시피가 열려야 한다. 이름이 겹치면 `이름 (내 레시피)`, 그것도 겹치면 `이름 (내 레시피 2)`… 로 저장한다. → Task 4 테스트 `같은 이름`.
2. **영상이 2인분이 아님**(4인분, 1인분, 인분 없음): 앱 요리 사전은 2인분 기준(`homeLines`가 `a*인분/2`)이므로, 저장할 때 양을 2인분으로 바꿔야 한다. 4인분 영상의 계란 6개 → 2인분 3개, 4인분 칩 6개. `servings`가 없거나 0이면 2로 본다. → Task 4 테스트 `인분 맞추기`.
3. **AI가 형식은 맞지만 이상한 값을 줌**: `ok:true`인데 재료 0개·단계 0개 → `no_recipe`; `sec`가 음수·소수·2시간 초과 → 0~7200 정수로; 단계 30개·재료 40개 넘으면 자름; 이름 비어 있으면 `내 레시피`; `source`는 AI가 아니라 유튜브 정보로 채움. → Task 1 테스트 `cleanRecipe`.
4. **버튼 두 번 누르기·느린 서버**: 요청 중에는 버튼이 잠기고 요청은 하나만 간다. 35초가 지나면 끊고 오류 문구, 아무것도 저장 안 함. → Task 4 테스트 `한 번만 보낸다`, `시간 초과`.
5. **저장소가 깨짐**: `cj_my_recipes`가 JSON이 아니거나 배열이 아니거나 항목이 모자람 → 앱이 오류 없이 뜨고, 쓸 수 있는 항목만 보인다. → Task 4 테스트 `깨진 저장소`.

---

## File Structure

```
cook/server/
  package.json          type:module, deps @anthropic-ai/sdk, devDeps wrangler; scripts test/deploy/try
  package-lock.json
  wrangler.toml         name jeonjahyeo-recipe, main src/index.js, [vars], [[kv_namespaces]] QUOTA
  src/youtube.js        링크 → 영상 ID, 유튜브 API로 글 모으기
  src/recipe.js         프롬프트·JSON 스키마·Claude 호출·결과 검사(cleanRecipe)
  src/limits.js         한국 날짜, 하루 횟수 세기(KV)
  src/index.js          fetch 핸들러: CORS·입력 검사·흐름·오류 코드
  test/youtube.test.js
  test/recipe.test.js
  test/handler.test.js
  scripts/try.mjs       배포된 서버에 링크를 넣어 보는 손 점검용(키 필요 없음, 서버 주소만)
.github/workflows/cook-server.yml   서버 테스트 + (토큰 있으면) 배포
cook/index.html         링크 칸·진행·실패·내 레시피 저장/목록/지우기·HOME에 끼우기
cook/tests/myrecipe.test.js
cook/privacy.html, cook/sw.js(v23), cook/docs/RELEASE.md
```

---

### Task 1: 서버 부품 — 링크 읽기·유튜브 글 모으기·AI 결과 검사

**Files:**
- Create: `cook/server/package.json`, `cook/server/package-lock.json` (`npm i @anthropic-ai/sdk` / `npm i -D wrangler`)
- Create: `cook/server/src/youtube.js`, `cook/server/src/recipe.js`
- Test: `cook/server/test/youtube.test.js`, `cook/server/test/recipe.test.js`

**Interfaces:**
- Produces (`src/youtube.js`):
  - `linkKind(input: string): "youtube"|"other_sns"|"bad"` — `instagram.com`, `tiktok.com`, `vm.tiktok.com`, `facebook.com`, `fb.watch`는 `other_sns`.
  - `videoIdFrom(url: string): string|null` — `youtube.com/shorts/ID`, `youtube.com/watch?v=ID`, `m.youtube.com/...`, `youtu.be/ID`, `youtube.com/live/ID`; ID는 `/^[A-Za-z0-9_-]{11}$/`. 앞뒤 공백·뒤 쿼리(`?si=…`) 무시.
  - `fetchVideoText(id: string, key: string, fetchFn = fetch): Promise<{title, channel, text}>` — `videos.list?part=snippet&id=…`(items 비면 `throw {code:"video_not_found"}`) + `commentThreads.list?part=snippet&videoId=…&order=relevance&maxResults=10&textFormat=plainText`(오류·댓글 꺼짐이면 댓글 없이 진행). `text` = `제목:\n…\n\n설명:\n…\n\n댓글:\n- …` 꼴, 전체 12000자에서 자름. 유튜브 호출이 실패(네트워크·5xx·videos 쪽 403)면 `throw {code:"upstream"}`. 각 호출 8초 제한(`AbortSignal.timeout(8000)`).
- Produces (`src/recipe.js`):
  - `RECIPE_SCHEMA` — JSON 스키마(`additionalProperties:false`, 모든 필드 required): `{ok:boolean, name:string, servings:number, ingredients:[{n:string, a:number|null, u:string}], steps:[{text:string, sec:integer, estimated:boolean, sig:string}], warnings:[string], kid:{tip:string, changes:[string], allergens:[string], choking:[string], splitBefore:integer}}`. (`splitBefore`: 아이 몫을 덜어 둘 단계 번호, 없으면 0)
  - `PROMPT: string` — 시스템 프롬프트. 반드시 담을 것(테스트가 확인하는 문장은 굵게): **`글에 없는 재료나 양을 지어내지 마세요`**; 레시피가 없으면 **`ok를 false로`** 하고 나머지는 빈 값; 단위는 `큰술·작은술·컵·ml·g·개·모·대·줌·약간`으로 맞추고 모르면 글 그대로; 양이 없으면 `a:null, u:"약간"` 그리고 warnings에 한 줄; 단계 글은 "중불에서 3분 볶아요"처럼 불 세기·시간·동작이 드러나는 짧은 해요체 한 문장; `sec` 규칙(스펙 5.2 그대로); `kid` 규칙(스펙 9: 미취학·초등, 매운맛 빼기/덜기, 간 줄이기, 한입 크기, 질식 주의 떡·포도·방울토마토·견과·사탕·소시지 통째, 뜨거움 주의).
  - `askClaude(text: string, env: {ANTHROPIC_API_KEY, MODEL}): Promise<object>` — `@anthropic-ai/sdk`로 `messages.create({model: env.MODEL, max_tokens: 4096, thinking:{type:"disabled"}, system: PROMPT, messages:[{role:"user", content:text}], output_config:{format:{type:"json_schema", schema: RECIPE_SCHEMA}}})`, 25초 제한. 첫 text 블록을 `JSON.parse`. `stop_reason`이 `end_turn`이 아니거나 파싱 실패면 `throw {code:"upstream"}`. **구현 전에 `claude-api` 스킬을 불러 `thinking`·`output_config` 매개변수 모양을 확인한다**(이 계획의 모양과 다르면 스킬을 따른다).
  - `cleanRecipe(raw: object, source: {videoId,title,channel}|null): {ok:true, name, servings, ingredients, steps, source, warnings, kid} | {ok:false, reason:"no_recipe"}` — Review Focus 3의 규칙. 문자열은 `trim()`, 빈 재료 이름·빈 단계 글은 버린 뒤 개수를 센다. `servings`가 1~20 정수가 아니면 2.

- [ ] **Step 1: Write the failing tests**
  - `youtube.test.js`
    - `linkKind`: `https://youtube.com/shorts/abcdefghijk` → youtube; `https://www.instagram.com/reel/x` → other_sns; `https://vm.tiktok.com/x` → other_sns; `hello` → bad; `https://example.com` → bad.
    - `videoIdFrom`: 위 다섯 꼴 + `  https://youtu.be/abcdefghijk?si=zz  ` 모두 `abcdefghijk`; `https://youtube.com/watch?v=short` → null.
    - `fetchVideoText`: 가짜 fetch(요청 URL을 기록하고 `videos`/`commentThreads`에 맞는 JSON 반환)로 → 결과 `title`·`channel`이 snippet 값, `text`에 설명과 댓글 두 개가 들어 있고, 기록된 URL 둘 다 `key=K`를 가짐. items 빈 응답 → `video_not_found`로 거절. commentThreads가 403 → 댓글 없이 성공. videos가 500 → `upstream`. 설명 20000자 → `text.length <= 12000`.
  - `recipe.test.js`
    - `PROMPT`가 `글에 없는 재료나 양을 지어내지 마세요`, `ok를 false로`를 담는다. `RECIPE_SCHEMA.properties`에 `ok,name,servings,ingredients,steps,warnings,kid`가 있고 `additionalProperties===false`.
    - `cleanRecipe`: 정상 입력 → `ok:true`, `source`는 두 번째 인자 그대로(raw에 source가 있어도 무시). `ok:false` → `{ok:false,reason:"no_recipe"}`. `ok:true` + 재료 `[]` → no_recipe. 단계 글이 모두 `"  "` → no_recipe. `sec` `-5`→0, `90.6`→91, `99999`→7200. 단계 35개 → 30개. 재료 45개 → 40개. `name:""` → `내 레시피`. `servings:0`/`"넷"`/`2.5` → 2.

- [ ] **Step 2: Run to verify they fail**
  Run: `cd cook/server && node --test test/youtube.test.js test/recipe.test.js`
  Expected: FAIL (모듈 없음)

- [ ] **Step 3: Implement `src/youtube.js`, `src/recipe.js` as specified in Interfaces**

- [ ] **Step 4: Run to verify they pass**
  Run: `cd cook/server && node --test test/youtube.test.js test/recipe.test.js`
  Expected: PASS

- [ ] **Step 5: Commit** — `전자혀(cook): 레시피 서버 부품 — 유튜브 링크·글 모으기, AI 결과 검사`

---

### Task 2: 서버 핸들러 — CORS·하루 한도·전체 흐름

**Files:**
- Create: `cook/server/src/limits.js`, `cook/server/src/index.js`
- Test: `cook/server/test/handler.test.js`

**Interfaces:**
- Consumes: Task 1의 `linkKind`, `videoIdFrom`, `fetchVideoText`, `askClaude`, `cleanRecipe`.
- Produces (`src/limits.js`):
  - `kstDay(nowMs: number): string` — `"YYYY-MM-DD"` (UTC+9).
  - `takeQuota(kv, deviceId: string, nowMs: number, {device: number, global: number}): Promise<"ok"|"device_limit"|"global_limit">` — 키 `d:${day}:${deviceId}`, `g:${day}`. 둘 다 읽어 한도 이상이면 해당 코드(기기 먼저 확인), 아니면 둘 다 +1 하고 `"ok"`. `put`은 `{expirationTtl: 172800}`. KV는 원자적이지 않아 동시에 몰리면 몇 번 넘칠 수 있다 — 괜찮다(월 상한이 마지막 안전판), 주석으로 남긴다.
- Produces (`src/index.js`):
  - `export async function handle(req: Request, env, deps = {fetchVideoText, askClaude, now: Date.now}): Promise<Response>`
  - `export default { fetch: (req, env) => handle(req, env) }`
  - env: `ANTHROPIC_API_KEY`, `YOUTUBE_API_KEY`(비밀), `MODEL`, `DEVICE_DAILY`, `GLOBAL_DAILY`(vars, 문자열 → 숫자), `QUOTA`(KV).
  - 순서: 경로가 `/api/recipe`가 아니면 404 `{ok:false,reason:"not_found"}` → Origin 검사(403 `origin`) → `OPTIONS`면 204 + CORS 헤더(`Access-Control-Allow-Origin: <그 출처>`, `-Methods: POST, OPTIONS`, `-Headers: Content-Type, X-Device-Id`, `-Max-Age: 86400`, `Vary: Origin`) → `POST` 아니면 405 → 본문 JSON·기기 번호 검사(400 `bad_input`) → `url`이면 `linkKind`(other_sns → `not_youtube`, bad → `bad_input`) → `fetchVideoText` → `takeQuota` → `askClaude` → `cleanRecipe` → 200. `text`면 유튜브 없이 `takeQuota`부터, source는 null. 모든 응답(오류 포함, 403 origin 제외)에 CORS 헤더. 던져진 `{code}`는 표의 상태로, 그 밖의 예외는 502 `upstream`.

- [ ] **Step 1: Write the failing tests** (`handler.test.js`: 가짜 KV = `Map` 위에 `get/put`, 가짜 deps는 호출 횟수를 셈, `now` 고정 `Date.parse("2026-12-10T15:30:00Z")`)
  - `kstDay`: `2026-12-10T15:30:00Z` → `2026-12-11`; `2026-12-10T14:59:59Z` → `2026-12-10`.
  - `정상 링크`: Origin `https://localhost`, 기기 번호 `abcdefgh-1234-5678`, `{url:"https://youtube.com/shorts/abcdefghijk"}` → 200, `ok:true`, `source.videoId === "abcdefghijk"`, 응답 헤더 `Access-Control-Allow-Origin: https://localhost`. KV `d:2026-12-11:abcdefgh-1234-5678` = `"1"`, `g:2026-12-11` = `"1"`.
  - `글 붙여넣기`: `{text: 30자 이상 레시피}` → 200, `source === null`, fetchVideoText 0번.
  - `허용 안 된 출처`: Origin `https://evil.example` → 403 `origin`, deps 0번 불림. Origin 없음 → 403. `capacitor://localhost` OPTIONS → 204 + 허용 헤더.
  - `입력 오류`: 기기 번호 없음·`"짧음"` → 400 `bad_input`; 본문이 JSON 아님 → 400; `{text:"짧아"}` → 400; 8001자 text → 400. 이 경우 모두 KV 빈 채로.
  - `인스타 링크`: → 400 `not_youtube`, KV 빈 채로.
  - `영상 없음`: fetchVideoText가 `{code:"video_not_found"}` 던짐 → 404, KV 빈 채로(세지 않음).
  - `기기 한도`: KV에 `d:…` = `"10"` → 429 `device_limit`, askClaude 0번. 다른 기기는 200.
  - `전체 한도`: KV에 `g:…` = `"300"` → 429 `global_limit`. `env.GLOBAL_DAILY="5"`로 바꾸면 `"5"`에서 막힘.
  - `레시피 없음`: askClaude가 `{ok:false,…}` → 200 `{ok:false,reason:"no_recipe"}`, 횟수는 1 늘어 있음.
  - `AI 실패`: askClaude가 `Error` 던짐 → 502 `upstream`.
  - `기록 안 남김`: `console.log/error/warn`을 가로채 위 모든 경우를 돌린 뒤, 기록된 글 어디에도 `abcdefghijk`, `abcdefgh-1234-5678`, 붙여넣은 글의 일부가 없다.
  - `다른 경로`: `/` → 404.

- [ ] **Step 2: Run to verify they fail**
  Run: `cd cook/server && node --test test/handler.test.js`
  Expected: FAIL

- [ ] **Step 3: Implement `src/limits.js` and `src/index.js` as specified**

- [ ] **Step 4: Run all server tests**
  Run: `cd cook/server && node --test test/*.test.js`
  Expected: PASS

- [ ] **Step 5: Commit** — `전자혀(cook): 레시피 서버 — CORS·하루 한도·오류 코드, 기록 안 남김`

---

### Task 3: 배포 준비 — wrangler 설정·GitHub Actions·앱 주인 안내서

**Files:**
- Create: `cook/server/wrangler.toml`, `cook/server/scripts/try.mjs`, `.github/workflows/cook-server.yml`
- Modify: `cook/server/package.json` (scripts), `cook/docs/RELEASE.md` (새 절 "10. 레시피 서버 켜기", 4번 데이터 보안 메모)
- Test: `cook/server/test/config.test.js`

**Interfaces:**
- Consumes: Task 2의 `src/index.js` 기본 내보내기.
- Produces:
  - `wrangler.toml`: `name = "jeonjahyeo-recipe"`, `main = "src/index.js"`, `compatibility_date = "2026-11-01"`, `compatibility_flags = ["nodejs_compat"]`, `[vars] MODEL = "claude-haiku-5-5"`, `DEVICE_DAILY = "10"`, `GLOBAL_DAILY = "300"`, `[[kv_namespaces]] binding = "QUOTA"`, `id = "{{KV_ID}}"` (앱 주인이 만든 KV ID를 받으면 채움 — 비밀 아님).
  - `package.json` scripts: `"test": "node --test test/*.test.js"`, `"deploy": "wrangler deploy"`, `"try": "node scripts/try.mjs"`.
  - `scripts/try.mjs <서버주소> <유튜브링크…>`: 링크마다 `Origin: https://localhost`, `X-Device-Id: try-script-000000` 로 POST, 결과를 `이름 / 재료 n개 / 단계 n개 / warnings` 한 줄씩 또는 `reason`을 찍는다. 앱 주인과 샘플 20개 품질 확인(스펙 7)에 쓴다.
  - 워크플로 `cook-server.yml`: `on: push` (paths `cook/server/**`, `.github/workflows/cook-server.yml`) + `workflow_dispatch`. job `test`: Node 22, `npm ci`, `npm test` (working-directory `cook/server`). job `deploy` (needs test, `github.ref == 'refs/heads/main'`일 때만): 첫 단계에서 `CLOUDFLARE_API_TOKEN` 시크릿이 비었거나 `wrangler.toml`에 `{{KV_ID}}`가 남아 있으면 `::notice::`로 이유를 쓰고 배포 단계를 건너뛴다(실패 아님). 있으면 `npx wrangler deploy` (env `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`).
  - RELEASE.md "10. 레시피 서버 켜기" — 앱 주인이 할 일, 번호 매긴 쉬운 말 단계:
    1. Cloudflare 가입(무료) → 대시보드 오른쪽 위 계정 ID 복사.
    2. Workers & Pages → KV → 만들기, 이름 `jeonjahyeo-quota` → 나온 ID를 저에게 알려 주기(비밀 아님).
    3. 내 프로필 → API 토큰 → "Edit Cloudflare Workers" 템플릿으로 토큰 만들기 → GitHub 저장소 Settings → Secrets → Actions에 `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` 등록.
    4. Anthropic 콘솔 가입 → 결제 수단 → **월 지출 상한 3만 원(약 $21)** 설정 → API 키 만들기.
    5. Google Cloud 콘솔 → 새 프로젝트 → "YouTube Data API v3" 사용 설정 → API 키 만들기 → 키 제한: API를 YouTube Data API v3로만.
    6. 첫 배포가 끝나면 Cloudflare → Workers → `jeonjahyeo-recipe` → 설정 → 변수 및 비밀 → **비밀**로 `ANTHROPIC_API_KEY`, `YOUTUBE_API_KEY` 추가(채팅에 붙여넣지 말 것).
    7. Workers 화면의 주소(`https://jeonjahyeo-recipe.<이름>.workers.dev`)를 저에게 알려 주면 앱에 넣고, `npm run try`로 샘플 영상 20개를 같이 확인.
    8. 확인되면 플레이 콘솔 데이터 보안 답변을 바꾼다(4번 메모 참고).
  - RELEASE.md 4번에 메모: 서버를 켠 빌드부터 "기기 또는 기타 ID(앱 기능·사기 방지, 공유 안 함, 처리 후 보관 안 함)", "기타 사용자 생성 콘텐츠(링크·붙여넣은 글, 앱 기능, 일시 처리)"로 다시 답한다.

- [ ] **Step 1: Write the failing test** (`config.test.js`, 파일을 글로 읽어 확인)
  - `wrangler.toml`에 `main = "src/index.js"`, `MODEL = "claude-haiku-5-5"`, `DEVICE_DAILY = "10"`, `GLOBAL_DAILY = "300"`, `binding = "QUOTA"`가 있고, `sk-ant`·`AIza` 같은 키 모양 글이 저장소의 `cook/server/` 어디에도 없다(`node_modules` 제외).
  - `cook-server.yml`에 `npm test`와 `wrangler deploy`가 있고, `deploy` job이 `refs/heads/main` 조건을 갖는다.
- [ ] **Step 2: Run to verify it fails** — `cd cook/server && node --test test/config.test.js` → FAIL
- [ ] **Step 3: Write the files above; `npx wrangler deploy --dry-run --outdir /tmp/wr` 로 번들이 만들어지는지 확인** (KV ID 자리표시자여도 dry-run은 번들만 확인). Expected: `Total Upload` 줄이 나오고 오류 없음.
- [ ] **Step 4: Run all server tests** — `cd cook/server && npm test` → PASS
- [ ] **Step 5: Commit** — `전자혀(cook): 레시피 서버 배포 설정·안내서`

---

### Task 4: 앱 — 링크 칸·진행·실패 화면·내 레시피

**Files:**
- Modify: `cook/index.html` — `#view-find`의 `.dish-find` 위에 `<div id="shortsBox">` 마크업; CSS; 스크립트(내 레시피 도우미, HOME 끼우기, `howToHtml` 메타 줄, 찾기 화면 목록)
- Modify: `cook/privacy.html` (아래 문구), `cook/sw.js` (`jeonjahyeo-v23`)
- Modify: `cook/tests/privacy.test.js`, `cook/tests/senses.test.js` (캐시 v23 기대)
- Test: `cook/tests/myrecipe.test.js`

**Interfaces:**
- Consumes: Task 2의 요청·응답 형식과 reason 코드(Global Constraints 표).
- Produces (index.html 전역):
  - `RECIPE_API: string` — `window.RECIPE_API_OVERRIDE || ""` (서버 주소를 받으면 `""` 자리에 `https://…/api/recipe`를 넣는다). 빈 값이면 `#shortsBox`를 `hidden`.
  - `deviceId(): string` — `cj_device_id`에 없으면 `crypto.randomUUID()` 저장 후 반환.
  - `MY_KEY = "cj_my_recipes"`; `loadMyRecipes(): Array<{id, savedAt, name, servings, ingredients, steps, source, warnings, kid}>` — 깨졌으면 `[]`, 항목은 `name`(문자열)·`ingredients`(배열)·`steps`(배열)이 있는 것만; `saveMyRecipes(list)` try/catch.
  - `myRecipeToHome(r): HOME항목` — `{name:r.name, emoji:"🎬", alias:[], cat:"mine", time:"약 N분"(단계 sec 합/60 올림, 최소 5분), level:1, tools:[], kid:false, kidTip:"", ing, steps:r.steps.map(s=>s.text), why:[], mine:true, id:r.id, source:r.source}`; `ing`: `a`가 양수면 `{n, a: round2(a*2/servings), u}`, 아니면 `{n, t: u||"약간"}`.
  - `syncMyRecipes()` — `HOME`에서 `mine:true` 항목을 모두 빼고 `loadMyRecipes().map(myRecipeToHome)`을 뒤에 넣는다. 시작할 때 한 번, 저장·지우기 뒤마다.
  - `uniqueMyName(name): string` — Review Focus 1 규칙. 비교 대상: TASTE_DISHES·RECIPES·HOME의 모든 이름.
  - `convertRecipe(body: {url}|{text}): Promise<void>` — 진행 중이면 바로 return. 버튼 `disabled`, 진행 문구 표시, `fetch(RECIPE_API, {method:"POST", headers:{"Content-Type":"application/json","X-Device-Id":deviceId()}, body, signal})` — `signal`은 `AbortController` + `setTimeout(35000)`으로 만든다(`AbortSignal.timeout`은 테스트의 `page.clock`이 움직이지 못함). `ok:true` → `{...응답, name: uniqueMyName(응답.name), id: "m"+Date.now(), savedAt: Date.now()}`를 목록 앞에 저장 → `syncMyRecipes()` → 토스트 → `openHowTo(name)`. 실패 → 해당 문구를 `#shortsMsg`에(no_recipe·not_youtube면 `붙여넣기` 버튼 함께). 끝나면 버튼 다시 켬.
  - `howToHtml`: `h.mine`이면 메타 줄을 `🎬 ${source.title} · ${source.channel}`(source 없으면 `📋 붙여넣은 글로 만든 레시피`) + ` · ⏱ ${h.time}`로, `warnings`는 그 아래 작은 글씨 목록.
  - 찾기 화면: 검색어가 비어 있을 때 `renderDishSearch`의 결과 위에 `📒 내 레시피 (N)` 목록(N>0일 때만). 항목 버튼 `data-dish`(기존 클릭 처리 재사용) + 옆에 `🗑` 버튼(`data-del-mine=id`, `confirm` 후 지움). 내 레시피는 `allDishes()`를 통해 검색에도 걸린다(재료 이름으로도).
- privacy.html "외부로 보내는 정보" 목록에 추가(정확히): `<li><strong>쇼츠 링크로 만들기</strong>: 레시피로 바꾸려고 넣은 링크(또는 붙여넣은 글)는 전자혀 서버를 거쳐 유튜브 API와 AI 제공사(Anthropic)로 보내져 변환에만 쓰이고, 어디에도 저장하지 않습니다. 하루 사용 횟수를 세기 위해 앱이 만든 무작위 기기 번호를 함께 보내며, 이 번호로 사람을 알아볼 수 없고 이틀 뒤 지워집니다.</li>` 그리고 "기기에만 저장하는 정보" 목록에 `<li>쇼츠 링크로 만든 내 레시피</li>`.

- [ ] **Step 1: Write the failing tests** (`cook/tests/myrecipe.test.js`. 기존 테스트처럼 정적 서버로 `index.html`을 열고, `addInitScript`로 `window.RECIPE_API_OVERRIDE = "https://api.test/api/recipe"`, `page.route("https://api.test/**")`로 가짜 응답. 공통 가짜 레시피 `마약계란` 4인분: 계란 6개, 간장 5큰술, 소금 a:null u:"약간"; 단계 2개 sec 420·0; source `{videoId:"abcdefghijk",title:"초간단 마약계란",channel:"요리하는곰"}`)
  - `서버 주소가 없으면 숨김`: OVERRIDE 없이 열면 `#shortsBox`가 안 보이고, 찾기 화면이 예전과 같다.
  - `링크로 만들기`: 찾기 탭 → 링크 칸에 `https://youtube.com/shorts/abcdefghijk` → `레시피로 바꾸기`. 보낸 요청: POST, 본문 `{url:…}`, 헤더 `x-device-id`가 `/^[A-Za-z0-9-]{16,64}$/`, 두 번째 변환에서도 같은 값. 응답 전 `영상 글을 읽고 있어요… (5~15초)`가 보임. 응답 뒤 만드는 법 시트가 `마약계란`으로 열리고 `🎬 초간단 마약계란 · 요리하는곰`이 보이며, `localStorage.cj_my_recipes`에 1개.
  - `인분 맞추기`: 위 레시피의 만드는 법(기본 2인분)에서 계란 `3개`, 간장 `2.5큰술`, 소금 `약간`; `4` 칩 → 계란 `6개`. `servings` 없는 응답은 그대로(계란 6개 → 2인분 6개).
  - `요리 모드`: `▶ 요리 시작` → 1단계 글이 첫 단계 text와 같고 끝까지 넘어가 `다 했어요` 버튼이 나온다(pageerror 없음).
  - `같은 이름`: 응답 name이 `HOME_DISHES[0].name`(된장찌개) → 저장 이름 `된장찌개 (내 레시피)`; 같은 응답 한 번 더 → `된장찌개 (내 레시피 2)`; 목록에서 `된장찌개 (내 레시피)`를 누르면 메타 줄에 `🎬`가 있다(기본 요리가 아님).
  - `글 붙여넣기`: `📋 레시피 글 붙여넣기` → textarea에 글 → 보내기 → 본문 `{text:…}`, 메타 줄 `📋 붙여넣은 글로 만든 레시피`.
  - `실패 문구`: route가 차례로 `200 {ok:false,reason:"no_recipe"}`, `400 not_youtube`, `429 device_limit`, `429 global_limit`, `404 video_not_found`, `502 upstream`, `route.abort()`를 돌려줄 때 각각 Global Constraints의 문구가 `#shortsMsg`에 보이고, no_recipe·not_youtube에는 `붙여넣기` 버튼이 있어 누르면 textarea가 열린다. 어느 경우도 `cj_my_recipes`가 생기지 않는다.
  - `한 번만 보낸다`: route가 응답을 2초 늦춤 → 버튼 세 번 클릭 → 요청 1번, 버튼 `disabled`.
  - `시간 초과`: route가 응답하지 않음 → `page.clock`으로 35초 넘김 → `잠깐 문제가 생겼어요. 조금 뒤에 다시 해 보세요`, 버튼 다시 켜짐, 저장 없음.
  - `목록·검색·지우기`: 저장 2개 → 검색어 없을 때 `📒 내 레시피 (2)`; 검색 `간장` → `마약계란` 결과; `🗑` → confirm 수락 → `(1)`, 저장소 1개, 검색 `간장`에 안 나옴.
  - `깨진 저장소`: `cj_my_recipes`를 `"{"`, `"{}"`, `[{"name":"x"}, 정상 1개]`로 두고 열기 → pageerror 없음, 앞 둘은 목록 없음, 마지막은 `(1)`.
  - privacy.test.js: `쇼츠 링크로 만들기`, `어디에도 저장하지 않습니다`, `무작위 기기 번호` 포함. 캐시 기대 `jeonjahyeo-v23`(privacy·senses 두 곳).

- [ ] **Step 2: Run to verify they fail**
  Run: `node --test cook/tests/myrecipe.test.js`
  Expected: FAIL (`#shortsBox` 없음)

- [ ] **Step 3: Implement the index.html pieces in Interfaces, privacy 문구, `sw.js` v23**
  링크 칸 마크업: 제목, `input type="url" id="shortsUrl"`, `button id="shortsGo"`, `button id="shortsPasteOpen"`, 숨긴 `textarea id="shortsText"` + `button id="shortsTextGo"`(`레시피 글로 만들기`), `div id="shortsMsg" aria-live="polite"`. 기존 카드 모양 CSS 변수만 쓴다.

- [ ] **Step 4: Run the full suite**
  Run: `timeout 290 node --test cook/tests/*.test.js` (도구 시간 제한 300000ms)
  Expected: 모두 PASS (기존 218개 + 새 테스트)

- [ ] **Step 5: Commit** — `전자혀(cook): 쇼츠 링크로 만들기 — 링크 칸·실패 안내·내 레시피 저장/목록`

---

## 끝난 뒤 (이 계획 밖, 앱 주인과 함께)
- RELEASE.md 10번 1~7을 앱 주인이 하면: KV ID를 `wrangler.toml`에, 서버 주소를 `RECIPE_API` 기본값에 넣는 작은 커밋 → main에 들어가면 배포 → `npm run try`로 샘플 20개 확인 → 프롬프트 손보기.
- 그다음 M2(단계 시간·확인 신호·👶 상자·고치기·원본 영상 링크).
