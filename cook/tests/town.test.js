const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { rawPlaywright } = require("./helpers");

const ROOT = path.join(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".jpg": "image/jpeg", ".woff2": "font/woff2" };

/* 실제 앱처럼 http 로 띄운다. gl:false 는 3D 를 못 여는 휴대폰 */
async function withTown(fn, { gl = true, block = false } = {}) {
  const srv = http.createServer((q, r) => {
    const f = path.join(ROOT, decodeURIComponent(new URL(q.url, "http://x").pathname));
    fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(e ? "" : b); });
  });
  await new Promise(ok => srv.listen(0, "127.0.0.1", ok));
  const pw = rawPlaywright();
  const browser = await pw.chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, serviceWorkers: "block", reducedMotion: "reduce" });
    if (!gl) await ctx.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
    const page = await ctx.newPage(), errors = [], outside = [];
    page.setDefaultTimeout(20000);
    page.on("pageerror", e => errors.push(String(e)));
    page.on("request", r => { if (!/^(http:\/\/127\.0\.0\.1|data:|blob:)/.test(r.url())) outside.push(r.url()); });
    if (block) await page.route("**/alley/index.html", r => r.abort());
    await page.goto(`http://127.0.0.1:${srv.address().port}/index.html`);
    const town = page.frameLocator("#townFrame");
    /* 느린 소프트웨어 3D 대신 시계를 직접 돌려 걸어가는 장면을 넘긴다 */
    const walk = async () => { const f = page.frames().find(x => x.url().endsWith("/alley/index.html")); await f.evaluate(() => { __t.stop(); for (let i = 0; i < 12; i++) __t.frame(.05, 1 + i * .05); }); };
    const enter = async i => { await page.waitForFunction(() => _townOk); await town.locator(`#strip button >> nth=${i}`).evaluate(b => b.click()); await walk(); await town.locator("#shop").waitFor(); };
    await fn({ page, town, walk, enter, errors });
    assert.deepStrictEqual(errors, []);
    assert.deepStrictEqual(outside, []);
  } finally { await browser.close(); srv.close(); }
}
const active = page => page.evaluate(() => document.querySelector(".view.active").id);

test("첫 화면은 3D 골목이고, 가게 레시피에서 요리 모드까지 간다", () => withTown(async ({ page, town, enter }) => {
  assert.strictEqual(await active(page), "view-town");
  await enter(2);
  assert.strictEqual(await town.locator("#sn").innerText(), "햇살 브런치 카페");
  const d = town.locator("#list details >> nth=0");
  await d.locator("summary").evaluate(b => b.click());
  await d.locator('[data-do="cook"]').evaluate(b => b.click());
  await page.waitForSelector("#dishSheet.show .ready-go");
  const t = await page.innerText("#dishSheet");
  assert.ok(t.includes("콘 프리터 & 아보카도 살사") && t.includes("계란") && t.includes("알레르기"), t);
  await page.click("#dishSheet .ready-go");
  assert.ok((await page.innerText("#dishSheet")).includes("불 켜기 전에"));
  await page.goBack();
  await page.waitForFunction(() => !document.querySelector("#dishSheet.show"));
  assert.strictEqual(await town.locator("#shop").isVisible(), true); // 시트만 닫히고 가게에 남는다
}));

test("가게 안에서 휴대폰 뒤로가기는 앱을 나가지 않고 골목으로 나온다", () => withTown(async ({ page, town, walk, enter }) => {
  await enter(1);
  await page.waitForFunction(() => history.state && history.state.shop);
  await page.goBack();
  await page.waitForTimeout(200);
  await walk();
  await town.locator("#dock").waitFor();
  assert.strictEqual(await active(page), "view-town");
  assert.strictEqual(await page.evaluate(() => !!history.state.shop), false);
}));

test("재료 담기와 냉장고 버튼이 앱으로 이어진다", () => withTown(async ({ page, town, enter }) => {
  await enter(3);
  const d = town.locator("#list details >> nth=0");
  await d.locator("summary").evaluate(b => b.click());
  await d.locator('[data-do="cart"]').evaluate(b => b.click());
  await page.waitForFunction(() => loadCart().length > 0);
  await town.locator('[data-go="fridge"]').evaluate(b => b.click());
  await page.waitForSelector("#view-fridge.active");
}));

test("다른 화면으로 가면 3D 그리기를 멈춘다", () => withTown(async ({ page }) => {
  await page.waitForFunction(() => _townOk);
  const f = page.frames().find(x => x.url().endsWith("/alley/index.html"));
  await page.click('.nav button[data-view="find"]');
  await page.waitForTimeout(500);
  const a = await f.evaluate(() => __t.count());
  await page.waitForTimeout(500);
  assert.strictEqual(await f.evaluate(() => __t.count()), a);
  await page.click('.nav button[data-view="town"]');
  await page.waitForFunction(() => townOn());
  await f.waitForFunction(n => __t.count() > n, a);
}));

test("3D 를 못 여는 휴대폰에서는 오늘 화면으로 가는 안내가 나온다", () => withTown(async ({ page, errors }) => {
  await page.click('#townMsg [data-town="sense"]');
  assert.strictEqual(await active(page), "view-sense");
  errors.length = 0;
}, { gl: false }));

test("골목 레시피 176개가 모두 요리 모드로 바뀐다", () => withTown(async ({ page }) => {
  const bad = await page.evaluate(() => TOWN.filter(r => { const d = townDish(r), h = d.home;
    return !d.name || !h.ing.length || h.ing.some(i => !i.n || !i.t) || !h.steps.length || h.steps.some(s => !s || /<|>/.test(s)) || h.stepSec.length !== h.steps.length; }).map(r => r.id));
  assert.deepStrictEqual(bad, []);
  assert.strictEqual(await page.evaluate(() => TOWN.length), 176);
  assert.deepStrictEqual(await page.evaluate(() => TOWN.filter(r => !dishArt(r.id)).map(r => r.id)), [], "완성 그림이 없는 요리");
}));

test("골목 파일이 오프라인 목록과 앱 복사본에 모두 들어간다", () => {
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  const need = ["index.html", "recipes.js", "dish-art.js", "three.min.js", "jua-korean.woff2", "jua-latin.woff2", ...fs.readdirSync(path.join(ROOT, "alley/img")).map(f => "img/" + f)];
  for (const f of need) assert.ok(sw.includes(`"./alley/${f}"`), f);
  for (const m of sw.matchAll(/"\.\/(alley\/[^"]+)"/g)) assert.ok(fs.existsSync(path.join(ROOT, m[1])), m[1]);
  execFileSync("node", [path.join(ROOT, "app/scripts/build-web.mjs")]);
  for (const f of need) assert.ok(fs.existsSync(path.join(ROOT, "app/www/alley", f)), f);
});
