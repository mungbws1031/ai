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

module.exports = { withApp, withClock, openCook, toStep };
