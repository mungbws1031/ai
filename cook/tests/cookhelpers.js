const assert = require("node:assert");
const { openApp, toFind, toStep, APP_URL, loadPlaywright } = require("./helpers");

async function withApp(fn) {
  const { browser, page } = await openApp({ device: "Pixel 7" });
  page.setDefaultTimeout(4000);
  try { await fn(page); assert.deepStrictEqual(page.__errors, []); } finally { await browser.close(); }
}
/* 가짜 시계로 연다 (page.clock 은 goto 전에 설치해야 한다) */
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
async function openCook(page, name) {
  await toFind(page);
  await page.fill("#dishSearch", name);
  await page.click(`#dishResults [data-dish="${name}"]`);
  await page.click("#dishSheet .dish-cook");
  for (const c of await page.locator("#dishSheet .cook-prep input").all()) await c.check();
  await page.click('#dishSheet [data-ck="prepdone"]');
}
module.exports = { withApp, withClock, openCook, toStep };
