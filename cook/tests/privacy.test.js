const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { openApp, pageUrl, loadPlaywright } = require("./helpers");

const DEVICE = "Pixel 7";

test("개인정보처리방침 페이지 내용", async () => {
  const { browser, page } = await openApp({ device: DEVICE });
  try {
    await page.goto(pageUrl("privacy.html"));
    assert.strictEqual((await page.innerText("h1")).trim(), "개인정보처리방침");
    const body = await page.innerText("body");
    assert.ok(body.includes("수집하지 않"), body);
    assert.ok(body.includes("2026-12-13"));
    assert.ok(body.includes("쇼츠 링크로 만들기") && body.includes("전자혀 서버는 저장하지 않으며") && body.includes("자체 정책에 따라 일정 기간 보관할 수 있습니다") && !body.includes("어디에도 저장하지 않습니다") && body.includes("무작위 기기 번호"), body);
    assert.ok(body.includes("쇼츠 링크로 만든 내 레시피"), body);
    assert.ok(body.includes("어린이집 식단") && body.includes("식단표 사진") && body.includes("휴대폰에도 저장하지 않") && body.includes("아이 이름이 보이면 가리고"), body);
    // 출시 전에는 자리표시자, 이메일을 넣은 뒤에는 실제 이메일 — 둘 다 통과해야 CI 가 막히지 않는다
    assert.match(body, /문의[^\n]*?(\S+@\S+\.\S+|\{\{CONTACT_EMAIL\}\})/);
    assert.ok(body.includes("쿠팡 파트너스") || body.includes("제휴"));
    assert.ok(body.includes("삭제"));
    assert.ok(!body.includes("Google Fonts") && body.includes("화면 글꼴은 앱 안에"), body);
    assert.ok(body.includes("외부 연결"), body);
    assert.ok(body.includes("아이 반응") && body.includes("인분"), body);
    assert.ok(body.includes("10000recipe.com") && body.includes("검색어만"), body);
    assert.strictEqual(await page.getAttribute('a[href="./index.html"]', "href"), "./index.html");
    assert.deepStrictEqual(page.__errors, []);
  } finally { await browser.close(); }
});

test("모바일 폭(360px)에서 가로 스크롤이 없다", async () => {
  const pw = loadPlaywright();
  const browser = await pw.chromium.launch();
  const context = await browser.newContext({ viewport: { width: 360, height: 740 } });
  const page = await context.newPage();
  try {
    await page.goto(pageUrl("privacy.html"));
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(overflow <= 0, "overflow " + overflow);
  } finally { await browser.close(); }
});

test("저장 탭 하단에 개인정보처리방침 링크가 있다", async () => {
  const { browser, page } = await openApp({ device: DEVICE });
  try {
    await page.click('.nav button[data-view="more"]');
    await page.click('#view-more [data-go="saved"]');
    const link = page.locator('#view-saved a[href="./privacy.html"]');
    assert.strictEqual(await link.count(), 1);
    assert.strictEqual((await link.innerText()).trim(), "개인정보처리방침");
    assert.strictEqual(await link.getAttribute("target"), null);
  } finally { await browser.close(); }
});

test("서비스워커 캐시에 privacy.html이 들어가고 버전이 올라갔다", () => {
  const sw = fs.readFileSync(path.join(__dirname, "..", "sw.js"), "utf8");
  assert.ok(sw.includes('"./privacy.html"'));
  assert.ok(sw.includes('const CACHE = "jeonjahyeo-v30"'));
});

test("개인정보처리방침의 돌아가기는 저장한 배합 화면으로 복귀", async () => {
  const { browser, page } = await openApp({ device: "Pixel 7" });
  try {
    await page.click('.nav button[data-view="more"]');
    await page.click('#view-more [data-go="saved"]');
    await page.click('#view-saved a[href="./privacy.html"]');
    await page.waitForURL(/privacy\.html$/);
    await page.click("a.back");
    await page.waitForURL(/index\.html$/);
    await page.waitForSelector("#view-saved.active");
    assert.deepStrictEqual(page.__errors, []);
  } finally { await browser.close(); }
});
