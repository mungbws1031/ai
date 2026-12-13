const { test } = require("node:test");
const assert = require("node:assert");
const { openApp, toFind, APP_URL, loadPlaywright, NOW, toStep } = require("./helpers");
const { withApp: withMy, SAVED, store } = require("./myhelpers");

const DISH = "돼지고기 숙주볶음"; // 2단계 1:00, 3단계 3:00(3~4분), 5단계
async function withApp(fn) {
  const { browser, page } = await openApp({ device: "Pixel 7" });
  page.setDefaultTimeout(4000);
  try { await fn(page); assert.deepStrictEqual(page.__errors, []); } finally { await browser.close(); }
}
async function withClock(fn, { reducedMotion } = {}) {
  const pw = loadPlaywright();
  const browser = await pw.chromium.launch();
  try {
    const ctx = await browser.newContext(pw.devices["Pixel 7"]);
    const page = await ctx.newPage();
    page.setDefaultTimeout(4000);
    const errors = [];
    page.on("pageerror", e => errors.push(String(e)));
    await page.clock.install({ time: new Date("2026-12-13T09:00:00") });
    if (reducedMotion) await page.emulateMedia({ reducedMotion });
    await page.goto(APP_URL);
    await fn(page);
    assert.deepStrictEqual(errors, []);
  } finally { await browser.close(); }
}
async function openCook(page, name = DISH) {
  await toFind(page);
  await page.fill("#dishSearch", name);
  await page.click(`#dishResults [data-dish="${name}"]`);
  await page.click("#dishSheet .dish-cook");
  for (const c of await page.locator("#dishSheet .cook-prep input").all()) await c.check();
  await page.click('#dishSheet [data-ck="prepdone"]');
}
const card = n => `#dishSheet .cook-card[data-step="${n}"]`;
const startAt = async (page, n) => page.click(`${card(n)} [data-ck="timer"]`);

test("단계가 모두 한 화면에 있고 다음/이전 버튼이 없다", () => withApp(async page => {
  await openCook(page);
  assert.strictEqual(await page.locator("#dishSheet .cook-card").count(), 5);
  assert.strictEqual(await page.locator('#dishSheet [data-ck="next"], #dishSheet [data-ck="prev"]').count(), 0);
  assert.strictEqual(await page.locator('#dishSheet [data-ck="taste"]').count(), 1);
  assert.match(await page.innerText('#dishSheet [data-ck="taste"]'), /다 했어요! 맛보기 ▶/);
}));

test("스크롤한 단계가 지금 단계가 된다", () => withApp(async page => {
  await openCook(page);
  await toStep(page, 3);
  assert.match(await page.innerText("#dishSheet .cook-prog"), /3 \/ 5/);
  assert.strictEqual(await page.locator(`${NOW}[data-step="3"]`).count(), 1);
  assert.strictEqual(await page.locator(`${card(1)}.past`).count(), 1);
  assert.strictEqual(await page.locator(`${card(4)}.past`).count(), 0);
}));

test("타이머 두 개가 동시에 돌고, 하나를 멈춰도 다른 하나는 계속", () => withClock(async page => {
  await openCook(page);
  await toStep(page, 2); await startAt(page, 2);
  await toStep(page, 3); await startAt(page, 3);
  await page.clock.runFor(10000);
  assert.match(await page.innerText(`${card(2)} .cook-timer`), /0:[45]\d 남음/);
  assert.match(await page.innerText(`${card(3)} .cook-timer`), /2:5\d 남음/);
  await startAt(page, 2); // 멈춤
  await page.clock.runFor(5000);
  assert.match(await page.innerText(`${card(2)} .cook-timer`), /이어서 \(0:[45]\d\)/);
  assert.match(await page.innerText(`${card(3)} .cook-timer`), /2:4\d 남음/);
}));

test("맛보기 중 타이머가 끝나도 맛보기 화면 그대로", () => withClock(async page => {
  await openCook(page);
  await toStep(page, 2); await startAt(page, 2);
  await page.click('#dishSheet [data-ck="taste"]');
  await page.clock.runFor(65000);
  assert.match(await page.innerText("#dishSheet"), /이제 맛을 보세요/);
  assert.match(await page.textContent("#toastMsg"), /2단계 시간 됐어요/);
}));

test("← 마지막 단계로 돌아오면 타이머가 아직 돈다", () => withClock(async page => {
  await openCook(page);
  await toStep(page, 3); await startAt(page, 3);
  await page.click('#dishSheet [data-ck="taste"]');
  await page.clock.runFor(20000);
  await page.click('#dishSheet [data-ck="back"]');
  await page.waitForSelector(`${card(5)}.now`);
  assert.match(await page.innerText(`${card(3)} .cook-timer`), /2:[34]\d 남음/);
}));

test("화면이 다시 켜져도 두 타이머 남은 시간이 맞다", () => withClock(async page => {
  await openCook(page);
  await toStep(page, 2); await startAt(page, 2);
  await toStep(page, 3); await startAt(page, 3);
  await page.clock.pauseAt(new Date("2026-12-13T09:00:40"));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  const t2 = await page.innerText(`${card(2)} .cook-timer`), t3 = await page.innerText(`${card(3)} .cook-timer`);
  assert.match(t2, /0:[12]\d 남음/); assert.match(t3, /2:[12]\d 남음/);
}));

test("시간 없는 단계엔 타이머가 없고, 1단계 요리도 맛보기로 끝난다", () => withMy(async page => {
  await page.evaluate(n => openHowTo(n), "한단계");
  await page.click("#dishSheet .dish-cook");
  for (const c of await page.locator("#dishSheet .cook-prep input").all()) await c.check();
  await page.click('#dishSheet [data-ck="prepdone"]');
  assert.strictEqual(await page.locator("#dishSheet .cook-card").count(), 1);
  assert.strictEqual(await page.locator("#dishSheet .cook-timer").count(), 0);
  await page.click('#dishSheet [data-ck="taste"]');
  assert.match(await page.innerText("#dishSheet"), /이제 맛을 보세요/);
}, { storage: store({ ...SAVED, id: "m9", name: "한단계", steps: [{ text: "간장 양념을 부어요.", sec: 0, estimated: false, sig: "" }], kid: { ...SAVED.kid, splitBefore: 0 } }) }));

test("1초 갱신이 목록을 다시 그리지 않는다", () => withClock(async page => {
  await openCook(page);
  await toStep(page, 3); await startAt(page, 3);
  await page.evaluate(() => { document.querySelector('#dishSheet .cook-card[data-step="3"]').__mark = 1; });
  const why = page.locator("#dishSheet .cook-why").first();
  if (await why.count()) await why.evaluate(d => { d.open = true; });
  await page.clock.runFor(3000);
  assert.strictEqual(await page.evaluate(() => document.querySelector('#dishSheet .cook-card[data-step="3"]').__mark), 1);
  if (await why.count()) assert.strictEqual(await why.evaluate(d => d.open), true);
}));
