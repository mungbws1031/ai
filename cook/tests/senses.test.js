const { test } = require("node:test");
const assert = require("node:assert");
const { openApp, toFind, APP_URL, loadPlaywright } = require("./helpers");

async function withApp(fn, opts = {}) {
  const { browser, page } = await openApp({ device: "Pixel 7", ...opts });
  page.setDefaultTimeout(4000);
  try { await fn(page); assert.deepStrictEqual(page.__errors, []); } finally { await browser.close(); }
}
/* 시계를 멈춘 채로 연다 (page.clock 은 goto 전에 설치해야 한다) */
async function withClock(fn, { reducedMotion } = {}) {
  const pw = loadPlaywright();
  const browser = await pw.chromium.launch();
  try {
    const ctx = await browser.newContext(pw.devices["Pixel 7"]);
    const page = await ctx.newPage();
    page.setDefaultTimeout(4000);
    const errors = [];
    page.on("pageerror", e => errors.push(String(e)));
    await page.clock.install({ time: new Date("2026-12-09T09:00:00") });
    if (reducedMotion) await page.emulateMedia({ reducedMotion });
    await page.goto(APP_URL);
    await fn(page);
    assert.deepStrictEqual(errors, []);
  } finally { await browser.close(); }
}
async function openCook(page, name) {
  await toFind(page);
  await page.fill("#dishSearch", name);
  await page.click(`#dishResults [data-dish="${name}"]`);
  await page.click("#dishSheet .dish-cook");
  for (const c of await page.locator("#dishSheet .cook-prep input").all()) await c.check();
  await page.click('#dishSheet [data-ck="prepdone"]');
}
const { toStep } = require("./helpers");

/* ── Task 1: 불 세기 ── */
test("stepFire: 불 이름과 첫 등장 순서", () => withApp(async page => {
  const r = await page.evaluate(() => ["센 불에 올려 끓기 시작하면 중불로", "중약불에서 5분", "약한 불에서 2분", "감자를 썰어요", "중간 불로 줄여요"].map(stepFire));
  assert.deepStrictEqual(r, ["high", "mid", "low", null, "mid"]);
}));

test("요리 모드 단계에 불 배지·냄비 상태가 나오고, 불 없는 손질 단계엔 없다", () => withApp(async page => {
  await openCook(page, "된장찌개");
  assert.strictEqual(await page.locator("#dishSheet .cook-card.now .cook-fire").count(), 0);
  assert.strictEqual(await page.locator("#dishSheet .cook-card.now .cook-why").count(), 0);
  await toStep(page, 2);
  let t = await page.innerText("#dishSheet .cook-card.now .cook-fire");
  assert.ok(t.includes("🔥 강불") && t.includes("큰 기포가 팔팔"), t);
  await toStep(page, 3);
  t = await page.innerText("#dishSheet .cook-card.now .cook-fire");
  assert.ok(t.includes("🍳 중불") && t.includes("가장자리만 보글보글"), t);
}));

test("💡 왜?는 처음 나오는 칸만 펼쳐져 있다", () => withApp(async page => {
  await openCook(page, "된장찌개");
  await toStep(page, 2);
  assert.strictEqual(await page.evaluate(() => document.querySelector("#dishSheet .cook-card.now details.cook-why").open), true);
  await toStep(page, 3);
  assert.strictEqual(await page.evaluate(() => document.querySelector("#dishSheet .cook-card.now details.cook-why").open), false);
  assert.ok((await page.evaluate(() => document.querySelector("#dishSheet .cook-card.now details.cook-why").textContent)).includes("중불이면 열이 고르게 퍼져"));
}));

test("만드는 법 시트에 불 감각표와 인덕션 안내가 있다", () => withApp(async page => {
  await page.evaluate(() => openHowTo("된장찌개"));
  const t = await page.innerText("#dishSheet .fire-guide");
  for (const w of ["🔥 강불", "🍳 중불", "🕯️ 약불", "인덕션", "30초"]) assert.ok(t.includes(w), w + "\n" + t);
}));

/* ── Task 2: 타이머 ── */
const timerText = page => page.innerText("#dishSheet .cook-card.now .cook-timer");
test("타이머는 끝나는 시각 기준: 화면이 꺼졌다 켜져도 남은 시간이 맞다", () => withClock(async page => {
  await openCook(page, "된장찌개");
  await toStep(page, 3);
  await page.click('#dishSheet .cook-card.now [data-ck="timer"]');
  const t0 = await page.evaluate(() => Date.now());
  await page.clock.setSystemTime(t0 + 60000);
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  assert.ok((await timerText(page)).includes("6:00"), await timerText(page));
}));

test("끝나면 시간 다 됐어요 + 지난 시간 + 30초 더", () => withClock(async page => {
  await openCook(page, "된장찌개");
  await toStep(page, 3);
  await page.click('#dishSheet .cook-card.now [data-ck="timer"]');
  await page.clock.runFor(7 * 60 * 1000 + 12000);
  const t = await page.innerText("#dishSheet");
  assert.ok(t.includes("시간 다 됐어요") && t.includes("+0:12"), t);
  assert.strictEqual(await page.locator('#dishSheet .cook-card[data-step="3"] [data-ck="more30"]').count(), 1);
  assert.strictEqual(await page.locator("#dishSheet .cook-card.cook-over").count(), 1);
  await page.click('#dishSheet .cook-card[data-step="3"] [data-ck="more30"]');
  await page.clock.runFor(1000);
  assert.match(await page.innerText('#dishSheet .cook-card[data-step="3"] .cook-timer'), /0:(29|30) 남음/); // 1초 갱신 주기가 이어져서 0:30일 수도
  assert.strictEqual(await page.locator("#dishSheet .cook-over").count(), 0);
}));

test("일시정지·이어서는 그대로", () => withClock(async page => {
  await openCook(page, "된장찌개");
  await toStep(page, 3);
  await page.click('#dishSheet .cook-card.now [data-ck="timer"]');
  await page.clock.runFor(5000);
  await page.click('#dishSheet .cook-card.now [data-ck="timer"]');
  await page.clock.runFor(60000);
  assert.ok((await timerText(page)).includes("이어서 (6:55)"), await timerText(page));
}));

test("overWarn: 문장 종류와 넘긴 정도로 경고 단계", () => withApp(async page => {
  const r = await page.evaluate(() => [
    overWarn("소면을 끓는 물에 3분 삶고", 180, 61),
    overWarn("약불에서 12분 졸여요", 720, 200),
    overWarn("중불에 양면을 노릇하게 4분 구워요", 240, 181),
    overWarn("중불에서 4분 볶아요", 240, 10)
  ].map(w => [w.lv, w.kind]));
  assert.deepStrictEqual(r, [[1, "noodle"], [1, "braise"], [2, "grill"], [0, "stirfry"]]);
}));

test("시간을 넘기면 경고가 올라간다", () => withClock(async page => {
  await openCook(page, "된장찌개");
  await toStep(page, 3);
  await page.click('#dishSheet .cook-card.now [data-ck="timer"]');
  await page.clock.runFor(7 * 60 * 1000 + 90000);
  let t = await page.innerText('#dishSheet .cook-card[data-step="3"] .cook-warn');
  assert.ok(t.includes("⚠️") && t.includes("국물이 졸고 있어요"), t);
  await page.clock.runFor(150000);
  t = await page.innerText('#dishSheet .cook-card[data-step="3"] .cook-warn.lv2');
  assert.ok(t.includes("‼️") && t.includes("국물이 많이 줄었어요"), t);
}));

/* ── Task 3: 내 계량 도구 ── */
test("measureText·qtyMl 값", () => withApp(async page => {
  const r = await page.evaluate(() => ({
    cap: [[30], [15], [60], [5], [14]].map(([m]) => measureText(m, "cap")),
    cup: [30, 15, 60, 180, 360].map(m => measureText(m, "cup")),
    size: [5, 15, 30, 200].map(m => measureText(m, "size")),
    ml: ["2큰술", "1.5컵", "3작은술", "200ml", "약간", "1개", "1큰술 1작은술"].map(qtyMl)
  }));
  assert.deepStrictEqual(r.cap, ["생수 뚜껑 4개 + 살짝", "생수 뚜껑 2개 + 살짝", "생수 뚜껑 8개 반", "생수 뚜껑 3분의 2", "생수 뚜껑 2개"]);
  assert.deepStrictEqual(r.cup, ["종이컵 바닥 1.4cm", "종이컵 바닥 0.7cm", "종이컵 1/3컵", "종이컵 1컵", "종이컵 2컵"]);
  assert.deepStrictEqual(r.size, ["작은 주사위 1개", "작은 주사위 3개", "메추리알 3개 부피", "종이컵 1컵 + 살짝"]);
  assert.deepStrictEqual(r.ml, [30, 300, 15, 200, null, null, 20]);
}));

test("준비 체크에서 생수 뚜껑을 고르면 액체 양만 바뀌고, 다시 열어도 기억한다", () => withApp(async page => {
  await toFind(page);
  await page.fill("#dishSearch", "된장찌개");
  await page.click('#dishResults [data-dish="된장찌개"]');
  await page.click("#dishSheet .dish-cook");
  await page.check('#dishSheet [data-prep="0"]');
  await page.click('#dishSheet .measure-tools [data-tool="cap"]');
  assert.ok((await page.innerText('#dishSheet .cook-prep label:has-text("된장")')).includes("생수 뚜껑"));
  assert.ok((await page.innerText('#dishSheet .cook-prep label:has-text("애호박")')).includes("0.5개"));
  assert.ok(await page.isChecked('#dishSheet [data-prep="0"]'));
  assert.ok((await page.innerText("#dishSheet")).includes("±20%"));
  await page.evaluate(() => { closeDishSheet(); openHowTo("된장찌개"); });
  assert.strictEqual(await page.locator('#dishSheet .measure-tools [data-tool="cap"].on').count(), 1);
  assert.ok((await page.innerText("#dishSheet .howto-ing")).includes("생수 뚜껑"));
}));

test("밥숟가락(기본)일 때 만드는 법 재료 글은 예전과 같다", () => withApp(async page => {
  await page.evaluate(() => openHowTo("된장찌개"));
  assert.strictEqual(await page.innerText("#dishSheet .howto-ing"), "물\n2.5컵\n된장\n2큰술\n애호박\n0.5개\n감자\n1개\n양파\n0.5개\n두부\n0.5모\n대파\n0.5대\n다진마늘\n1큰술");
}));

test("localStorage가 막혀도 도구를 바꾸면 화면이 바뀌고 오류가 없다", async () => {
  const { browser, page } = await openApp({ device: "Pixel 7" });
  try {
    await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new Error("blocked"); }; });
    await page.reload();
    await page.evaluate(() => openHowTo("된장찌개"));
    await page.click('#dishSheet .measure-tools [data-tool="cup"]');
    assert.ok((await page.innerText("#dishSheet .howto-ing")).includes("종이컵"));
    assert.deepStrictEqual(page.__errors, []);
  } finally { await browser.close(); }
});

test("개인정보처리방침에 계량 도구 저장이 적혀 있고 캐시는 v25", () => {
  const fs = require("fs"), path = require("path");
  assert.ok(fs.readFileSync(path.join(__dirname, "..", "privacy.html"), "utf8").includes("고른 계량 도구"));
  assert.ok(fs.readFileSync(path.join(__dirname, "..", "sw.js"), "utf8").includes("jeonjahyeo-v28"));
});

/* ── Task 5: 동작 안내 ── */
test("stepMove: 문장에서 처음 나온 동작", () => withApp(async page => {
  const r = await page.evaluate(() => ["젓가락으로 휘저어 몽글몽글", "계란을 풀어 둬요", "된장을 풀어 넣어요", "뒤집개로 뒤집어", "체에 담아 가볍게 흔들어", "조물조물 무쳐요", "양념에 버무려요", "저으며 졸여요", "중불에서 볶아요", "감자를 썰어요", "애호박과 새우젓을 넣고 볶아요", "젓지 말고 30초 기다려요"].map(stepMove));
  assert.deepStrictEqual(r, ["whisk", "whisk", null, "flip", "shake", "knead", "mix", "stir", "toss", null, "toss", null]);
}));

test("koCount: 열 번까지 우리말, 그다음은 숫자", () => withApp(async page => {
  assert.deepStrictEqual(await page.evaluate(() => [1, 3, 10, 11].map(koCount)), ["한 번", "세 번", "열 번", "11번"]);
}));

test("동작 칸: 그림·빠르기·따라 하기", () => withApp(async page => {
  await openCook(page, "돼지고기 숙주볶음");
  await toStep(page, 3);
  const mv = page.locator("#dishSheet .cook-card.now .cook-move");
  assert.strictEqual(await mv.locator("svg").count(), 1);
  const txt = await mv.textContent();
  assert.ok(txt.includes("볶기") && txt.includes("2초마다"), txt);
  assert.strictEqual(await mv.locator('[data-ck="move"]').count(), 1);
  assert.deepStrictEqual(page.__errors, []);
}));

test("따라 하기는 주기마다 세고, 기본 시간이 끝나면 알린다", () => withClock(async page => {
  await openCook(page, "주먹밥");
  await toStep(page, 2); // 고루 섞어요(시간 없음) → 섞기 20초
  await page.click('#dishSheet .cook-card.now [data-ck="move"]');
  await page.clock.runFor(3100);
  assert.strictEqual((await page.locator("#dishSheet .cook-card.now .move-count").textContent()).trim(), "세 번");
  assert.ok((await page.locator("#dishSheet .cook-card.now .cook-move").textContent()).includes("0:17"));
  await page.clock.runFor(20000);
  assert.ok((await page.locator("#dishSheet .cook-card.now .cook-move").textContent()).includes("다 했어요"));
}));

test("뒤집기는 하나, 둘, 셋 다음에 뒤집어요", () => withClock(async page => {
  await openCook(page, "두부부침");
  await toStep(page, 3); // 뒤집어 3~4분
  await page.click('#dishSheet .cook-card.now [data-ck="move"]');
  await page.clock.runFor(1100);
  assert.strictEqual((await page.locator("#dishSheet .cook-card.now .move-count").textContent()).trim(), "둘");
  await page.clock.runFor(2000);
  assert.ok((await page.locator("#dishSheet .cook-card.now .move-count").textContent()).includes("뒤집어요"));
}));

test("시간이 있는 볶기 단계에서 따라 하기를 누르면 단계 타이머도 돈다", () => withClock(async page => {
  await openCook(page, "돼지고기 숙주볶음");
  await toStep(page, 3);
  await page.click('#dishSheet .cook-card.now [data-ck="move"]');
  await page.clock.runFor(4100);
  assert.ok((await page.locator("#dishSheet .cook-card.now .cook-timer").textContent()).includes("남음"));
  assert.strictEqual((await page.locator("#dishSheet .cook-card.now .move-count").textContent()).trim(), "두 번");
  await page.click('#dishSheet [data-ck="taste"]'); // 맛보기로 가면 따라 하기는 멈춘다
  assert.strictEqual(await page.evaluate(() => _cook.mv), null);
}));

test("움직임 줄이기면 그림 애니메이션이 꺼진다", () => withClock(async page => {
  await openCook(page, "돼지고기 숙주볶음");
  await toStep(page, 3);
  const names = await page.evaluate(() => [...document.querySelectorAll("#dishSheet .cook-card.now .cook-move svg *")].map(e => getComputedStyle(e).animationName));
  assert.ok(names.length > 0 && names.every(n => n === "none"), names.join());
}, { reducedMotion: "reduce" }));

/* ── 최종 검토 고침 ── */
test("검토: '-면' 어미는 면 요리가 아니다", () => withApp(async page => {
  const r = await page.evaluate(() => [
    overWarn("센 불에서 끓으면 중불로 10분 끓여요", 600, 400).kind,
    overWarn("국물이 끓어오르면 20분 더 끓여요", 1200, 700).kind,
    overWarn("소면을 넣고 3분 삶아요", 180, 100).kind,
    overWarn("끓는 물에 면을 넣고 4분 삶아요", 240, 100).kind]);
  assert.deepStrictEqual(r, ["boil", "boil", "noodle", "noodle"]);
}));

test("검토: stepMove 잘못 잡던 문장", () => withApp(async page => {
  const r = await page.evaluate(() => [
    "뚜껑을 덮고 약불에서 3~4분, 계란이 부풀어 오르면 불을 꺼요",
    "멸치액젓과 설탕을 넣어요",
    "뒤집개로 꾹꾹 눌러 5분 구워요",
    "계란을 풀지 않으면 국물이 맑아요",
    "볶음밥 위에 계란을 올려요",
    "계란에 우유와 소금 한 꼬집을 넣고 알끈이 없어질 때까지 풀어요"].map(stepMove));
  assert.deepStrictEqual(r, [null, null, null, null, null, "whisk"]);
}));

test("검토: 'N번쯤만'은 N번에서, '가끔'은 타이머와 묶지 않는다", () => withClock(async page => {
  const r = await page.evaluate(() => [moveLimit("주걱으로 10번쯤만 섞어요"), moveLimit("가끔 저으며 15분 끓여요"), moveLimit("고루 섞어요")]);
  assert.deepStrictEqual(r, [{ n: 10, timer: true }, { n: 5, timer: false }, { n: 0, timer: true }]);
}));

test("검토: 생수 뚜껑은 컵 단위 큰 양이면 종이컵으로 말한다", () => withApp(async page => {
  const r = await page.evaluate(() => [measureText(500, "cap"), measureText(15, "cap")]);
  assert.ok(!r[0].includes("생수 뚜껑") && r[0].includes("종이컵"), r[0]);
  assert.strictEqual(r[1], "생수 뚜껑 2개 + 살짝");
}));

test("검토: '불을 약하게'도 약불 배지", () => withApp(async page => {
  assert.strictEqual(await page.evaluate(() => stepFire("불을 아주 약하게 줄이고 저어요")), "low");
}));

test("검토: 타이머가 도는 동안 열어 둔 '왜'가 닫히지 않고, 경고는 한 번만 새로 그린다", () => withClock(async page => {
  await openCook(page, "돼지고기 숙주볶음");
  await toStep(page, 3);
  await page.click('#dishSheet .cook-card.now [data-ck="timer"]');
  await page.locator("#dishSheet .cook-card.now .cook-why summary").click();
  await page.clock.runFor(3000);
  assert.strictEqual(await page.locator("#dishSheet .cook-card.now .cook-why").evaluate(e => e.open), true);
  assert.ok((await page.locator("#dishSheet .cook-card.now .cook-timer").textContent()).includes("2:57"));
  await page.clock.runFor(180000 + 70000);
  const a = await page.locator('#dishSheet .cook-card[data-step="3"] .cook-warn').elementHandle();
  await page.clock.runFor(3000);
  assert.strictEqual(await a.evaluate(e => e.isConnected), true);
  assert.ok((await page.locator('#dishSheet .cook-card[data-step="3"] .cook-done').textContent()).includes("+1:16"));
}));

test("검토: 시간이 다 된 뒤 따라 하기는 동작 기본 시간으로 센다", () => withClock(async page => {
  await openCook(page, "돼지고기 숙주볶음");
  await toStep(page, 3);
  await page.evaluate(() => { (_cook.timers[_cook.i]=_cook.timers[_cook.i]||{}).over = Date.now() - 5000; });
  await page.click('#dishSheet .cook-card.now [data-ck="move"]');
  await page.clock.runFor(1100);
  assert.ok(!(await page.locator("#dishSheet .cook-card.now .cook-move").textContent()).includes("다 했어요"));
}));

module.exports = { withApp, withClock, openCook, toStep };
