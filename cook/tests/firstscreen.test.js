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

test("오늘 화면에는 질문 카드와 찾기 링크만 있다", () => withApp(async page => {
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

test("아래 메뉴는 골목·오늘·찾기·장바구니·더보기이고, 계산은 더보기 맨 위", () => withApp(async page => {
  const t = await page.$$eval(".nav button", bs => bs.map(b => b.innerText.replace(/\s+/g, "")));
  assert.deepStrictEqual(t, ["🏮골목", "🍳오늘", "🔍찾기", "🛒장바구니", "☰더보기"]);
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

/* ── 안심 화면 ── */
async function todayTo(page, who = "kid") {
  await page.click(`#todayPick [data-today-who="${who}"]`);
  await page.click(`#todayPick [data-today-time="${who === "solo" ? 15 : 30}"]`);
  if (who !== "kid") await page.click('#todayPick [data-today-spicy="0"]');
  await page.click('#todayPick [data-today="go"]');
}

test("이걸로 할게요 → 안심 화면", () => withApp(async page => {
  await todayTo(page);
  assert.ok(await page.isVisible("#dishSheet .dishsheet.ready"));
  const t = await page.innerText("#dishSheet");
  for (const w of ["오늘 이거 같이 만들어요", "만 있으면 돼요", "재료", "2인분", "👶", "같이 시작해요", "만드는 법 먼저 볼래요", "재료 담기"]) assert.ok(t.includes(w), w + "\n" + t);
  assert.strictEqual(await page.locator("#dishSheet .howto-steps").count(), 0);
}));

test("같이 시작해요 → 준비 체크", () => withApp(async page => {
  await todayTo(page);
  await page.click("#dishSheet .ready-go");
  assert.ok((await page.innerText("#dishSheet")).includes("불 켜기 전에"));
}));

test("요리 모드의 ← 만드는 법은 같은 인분의 만드는 법을 연다", () => withApp(async page => {
  await todayTo(page);
  await page.click("#dishSheet .ready-go");
  await page.click('#dishSheet [data-ck="exit"]');
  assert.strictEqual(await page.locator("#dishSheet .howto-steps").count(), 1);
  assert.strictEqual((await page.innerText("#dishSheet .dish-serv .chip.on")).trim(), "2");
}));

test("만드는 법 먼저 볼래요 → 만드는 법 시트", () => withApp(async page => {
  await todayTo(page);
  await page.click("#dishSheet .ready-how");
  assert.strictEqual(await page.locator("#dishSheet .howto-steps").count(), 1);
}));

test("안심 화면에서 뒤로가기 → 시트만 닫히고 오늘 화면에 남는다", () => withApp(async page => {
  await todayTo(page);
  await page.goBack();
  await page.waitForTimeout(100);
  assert.strictEqual(await page.locator("#dishSheet.show").count(), 0);
  assert.strictEqual(await page.locator("#view-sense.active").count(), 1);
}));

test("혼자를 고르면 1인분으로 열린다", () => withApp(async page => {
  await todayTo(page, "solo");
  const t = await page.innerText("#dishSheet");
  assert.ok(t.includes("1인분"), t);
  assert.ok(!t.includes("👶"), t);
}));

test("같이 시작해요 버튼 글씨는 이걸로 할게요 버튼처럼 진한 색(대비 확보)", () => withApp(async page => {
  await todayTo(page);
  const [r, g] = await page.evaluate(() => [getComputedStyle(document.querySelector("#dishSheet .ready-go")).color, "rgb(26, 19, 12)"]);
  assert.strictEqual(r, g);
}));

test("빈 장바구니 안내는 있는 탭 이름(오늘·찾기)을 쓴다", () => withApp(async page => {
  await page.click('.nav button[data-view="cart"]');
  const t = await page.innerText("#cartList");
  assert.ok(t.includes("오늘·찾기") && !t.includes("맛·식단"), t);
}));
