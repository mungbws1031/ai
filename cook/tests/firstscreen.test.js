const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { openApp, loadPlaywright } = require("./helpers");

async function withApp(fn, opts = {}) {
  const { browser, page } = await openApp({ device: "Pixel 7", ...opts });
  page.setDefaultTimeout(4000);
  try { await fn(page); assert.deepStrictEqual(page.__errors, []); } finally { await browser.close(); }
}
const onTab = page => page.evaluate(() => [...document.querySelectorAll(".nav button.on")].map(b => b.dataset.view));

test("첫 화면에는 질문 카드와 찾기 링크만 있다", () => withApp(async page => {
  assert.strictEqual(await page.locator("#view-sense #dishSearch").count(), 0);
  assert.strictEqual(await page.locator("#view-sense #senseGrid").count(), 0);
  assert.strictEqual(await page.locator("#view-sense .df-kid").count(), 0);
  assert.strictEqual((await page.innerText("#view-sense .hd .name")).trim(), "오늘 뭐 먹을까요?");
  assert.strictEqual((await page.innerText("#view-sense .hd .kicker")).trim(), "전자혀");
  assert.strictEqual(await page.locator("#todayPick .today-title").count(), 0);
  assert.ok((await page.innerText("#view-sense .today-find")).includes("찾기"));
}));

test("찾기 링크와 찾기 탭은 검색·👶·맛 카드가 있는 찾기 화면을 연다", () => withApp(async page => {
  await page.click("#view-sense .today-find");
  assert.strictEqual(await page.locator("#view-find.active").count(), 1);
  assert.ok(await page.locator("#view-find #dishSearch").count() >= 1);
  assert.ok(await page.locator("#view-find .df-kid").count() >= 1);
  assert.ok(await page.locator("#view-find #senseGrid .scard").count() >= 1);
  assert.deepStrictEqual(await onTab(page), ["find"]);
  await page.click('.nav button[data-view="sense"]');
  await page.click('.nav button[data-view="find"]');
  assert.strictEqual(await page.locator("#view-find.active").count(), 1);
}));

test("아래 메뉴는 오늘·찾기·장바구니·더보기이고, 계산은 더보기 맨 위", () => withApp(async page => {
  const t = await page.$$eval(".nav button", bs => bs.map(b => b.innerText.replace(/\s+/g, "")));
  assert.deepStrictEqual(t, ["🍳오늘", "🔍찾기", "🛒장바구니", "☰더보기"]);
  await page.click('.nav button[data-view="more"]');
  assert.strictEqual(await page.getAttribute("#view-more .morelist button >> nth=0", "data-go"), "calc");
  await page.click("#view-more .morelist button >> nth=0");
  assert.strictEqual(await page.locator("#view-calc.active").count(), 1);
  assert.deepStrictEqual(await onTab(page), ["more"]);
}));

test("요리 사전이 없으면 오늘 카드는 찾기로 가는 버튼을 보여 준다", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cook-nodishes-"));
  fs.copyFileSync(path.join(__dirname, "..", "index.html"), path.join(dir, "index.html"));
  const pw = loadPlaywright();
  const browser = await pw.chromium.launch();
  try {
    const page = await (await browser.newContext(pw.devices["Pixel 7"])).newPage();
    page.setDefaultTimeout(4000);
    const errors = [];
    page.on("pageerror", e => errors.push(String(e)));
    await page.goto(pathToFileURL(path.join(dir, "index.html")).href);
    assert.ok(!(await page.innerText("#todayPick")).includes("아래"));
    await page.click("#todayPick .today-find");
    assert.strictEqual(await page.locator("#view-find.active").count(), 1);
    assert.deepStrictEqual(errors, []);
  } finally { await browser.close(); }
});

test("맛 카드에서 계산하기로 가면 계산 화면이 열리고 더보기 탭이 켜진다", () => withApp(async page => {
  await page.click('.nav button[data-view="find"]');
  await page.click(".scard:has-text('기름떡볶이맛')");
  await page.click("text=g 배합 계산하기");
  assert.strictEqual(await page.locator("#view-calc.active").count(), 1);
  assert.deepStrictEqual(await onTab(page), ["more"]);
}));

test("찾기 화면에 다시 들어오면 👶 목록이 풀려 있다", () => withApp(async page => {
  await page.click('.nav button[data-view="find"]');
  await page.click("#view-find .df-kid");
  assert.ok(await page.locator("#view-find .df-all").count() >= 1);
  await page.click('.nav button[data-view="sense"]');
  await page.click('.nav button[data-view="find"]');
  assert.strictEqual(await page.locator("#view-find .df-all").count(), 0);
}));

test("찾기 화면에서 새로고침해도 오류 없이 찾기 화면과 목록이 보인다", () => withApp(async page => {
  await page.click('.nav button[data-view="find"]');
  await page.reload();
  assert.strictEqual(await page.locator("#view-find.active").count(), 1);
  assert.ok(await page.locator("#view-find .df-kid").count() >= 1);
}));
