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
async function toStep(page, n) { for (let i = 1; i < n; i++) await page.click('#dishSheet [data-ck="next"]'); }

/* ── Task 1: 불 세기 ── */
test("stepFire: 불 이름과 첫 등장 순서", () => withApp(async page => {
  const r = await page.evaluate(() => ["센 불에 올려 끓기 시작하면 중불로", "중약불에서 5분", "약한 불에서 2분", "감자를 썰어요", "중간 불로 줄여요"].map(stepFire));
  assert.deepStrictEqual(r, ["high", "mid", "low", null, "mid"]);
}));

test("요리 모드 단계에 불 배지·냄비 상태가 나오고, 불 없는 손질 단계엔 없다", () => withApp(async page => {
  await openCook(page, "된장찌개");
  assert.strictEqual(await page.locator("#dishSheet .cook-fire").count(), 0);
  assert.strictEqual(await page.locator("#dishSheet .cook-why").count(), 0);
  await toStep(page, 2);
  let t = await page.innerText("#dishSheet .cook-fire");
  assert.ok(t.includes("🔥 강불") && t.includes("큰 기포가 팔팔"), t);
  await toStep(page, 2);
  t = await page.innerText("#dishSheet .cook-fire");
  assert.ok(t.includes("🍳 중불") && t.includes("가장자리만 보글보글"), t);
}));

test("💡 왜?는 처음 나오는 칸만 펼쳐져 있다", () => withApp(async page => {
  await openCook(page, "된장찌개");
  await toStep(page, 2);
  assert.strictEqual(await page.evaluate(() => document.querySelector("#dishSheet details.cook-why").open), true);
  await toStep(page, 2);
  assert.strictEqual(await page.evaluate(() => document.querySelector("#dishSheet details.cook-why").open), false);
  assert.ok((await page.evaluate(() => document.querySelector("#dishSheet details.cook-why").textContent)).includes("중불이면 열이 고르게 퍼져"));
}));

test("만드는 법 시트에 불 감각표와 인덕션 안내가 있다", () => withApp(async page => {
  await page.evaluate(() => openHowTo("된장찌개"));
  const t = await page.innerText("#dishSheet .fire-guide");
  for (const w of ["🔥 강불", "🍳 중불", "🕯️ 약불", "인덕션", "30초"]) assert.ok(t.includes(w), w + "\n" + t);
}));

/* ── Task 2: 타이머 ── */
const timerText = page => page.innerText("#dishSheet .cook-timer");
test("타이머는 끝나는 시각 기준: 화면이 꺼졌다 켜져도 남은 시간이 맞다", () => withClock(async page => {
  await openCook(page, "된장찌개");
  await toStep(page, 3);
  await page.click('#dishSheet [data-ck="timer"]');
  const t0 = await page.evaluate(() => Date.now());
  await page.clock.setSystemTime(t0 + 60000);
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  assert.ok((await timerText(page)).includes("6:00"), await timerText(page));
}));

test("끝나면 시간 다 됐어요 + 지난 시간 + 30초 더", () => withClock(async page => {
  await openCook(page, "된장찌개");
  await toStep(page, 3);
  await page.click('#dishSheet [data-ck="timer"]');
  await page.clock.runFor(7 * 60 * 1000 + 12000);
  const t = await page.innerText("#dishSheet");
  assert.ok(t.includes("시간 다 됐어요") && t.includes("+0:12"), t);
  assert.strictEqual(await page.locator('#dishSheet [data-ck="more30"]').count(), 1);
  assert.strictEqual(await page.locator("#dishSheet .cookmode.cook-over").count(), 1);
  await page.click('#dishSheet [data-ck="more30"]');
  await page.clock.runFor(1000);
  assert.ok((await timerText(page)).includes("0:29"), await timerText(page));
  assert.strictEqual(await page.locator("#dishSheet .cook-over").count(), 0);
}));

test("일시정지·이어서는 그대로", () => withClock(async page => {
  await openCook(page, "된장찌개");
  await toStep(page, 3);
  await page.click('#dishSheet [data-ck="timer"]');
  await page.clock.runFor(5000);
  await page.click('#dishSheet [data-ck="timer"]');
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
  await page.click('#dishSheet [data-ck="timer"]');
  await page.clock.runFor(7 * 60 * 1000 + 90000);
  let t = await page.innerText("#dishSheet .cook-warn");
  assert.ok(t.includes("⚠️") && t.includes("국물이 졸고 있어요"), t);
  await page.clock.runFor(150000);
  t = await page.innerText("#dishSheet .cook-warn.lv2");
  assert.ok(t.includes("‼️") && t.includes("국물이 많이 줄었어요"), t);
}));

module.exports = { withApp, withClock, openCook, toStep };
