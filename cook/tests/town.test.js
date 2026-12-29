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
async function withTown(fn, { gl = true, no3d = false, seed = null } = {}) {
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
    if (no3d) await page.route("**/three.min.js", r => new Promise(() => {})); // 끝없이 느린 3D
    if (seed) await ctx.addInitScript(o => { for (const k in o) localStorage.setItem(k, o[k]); }, seed);
    await page.goto(`http://127.0.0.1:${srv.address().port}/index.html`, { waitUntil: no3d ? "domcontentloaded" : "load" }); // 붙잡아 둔 3D 파일이 load 를 영영 막을 수 있다
    const town = page.frameLocator("#townFrame");
    /* 느린 소프트웨어 3D 대신 시계를 직접 돌려 걸어가는 장면을 넘긴다 */
    const walk = async () => { const f = page.frames().find(x => x.url().endsWith("/alley/index.html")); await f.waitForFunction(() => window.__t); await f.evaluate(() => { __t.stop(); for (let i = 0; i < 12; i++) __t.frame(.05, 1 + i * .05); }); };
    const enter = async i => { await page.waitForFunction(() => _townOk); await page.frames().find(x => x.url().endsWith("/alley/index.html")).waitForFunction(() => window.__t); await town.locator(`#strip button >> nth=${i}`).evaluate(b => b.click()); await walk(); await town.locator("#shop").waitFor(); };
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
  await f.waitForFunction(() => window.__t);
  await page.click('.nav button[data-view="find"]');
  await page.waitForTimeout(500);
  const a = await f.evaluate(() => __t.count());
  await page.waitForTimeout(500);
  assert.strictEqual(await f.evaluate(() => __t.count()), a);
  await page.click('.nav button[data-view="town"]');
  await page.waitForFunction(() => townOn());
  await f.waitForFunction(n => __t.count() > n, a);
}));

test("3D 를 못 여는 휴대폰에서도 가게, 목록, 골라줘를 그대로 쓴다", () => withTown(async ({ page, town }) => {
  await town.locator("#load", { hasText: "3D 골목을 열지 못했어요" }).waitFor();
  await town.locator("#strip button >> nth=14").click();
  assert.strictEqual(await town.locator("#sn").innerText(), "24시 편의점 야식");
  await page.waitForFunction(() => history.state && history.state.shop);
  await page.goBack();
  await town.locator("#dice").click();
  await town.locator("#pick").waitFor();
  assert.strictEqual(await page.isVisible("#townMsg"), false);
}, { gl: false }));

test("3D 가 아직 안 왔어도 목록이 바로 열리고 176개가 다 있다", () => withTown(async ({ page, town }) => {
  await town.locator("#menu").click();
  await town.locator("#al details >> nth=0").waitFor();
  assert.strictEqual(await town.locator("#al details").count(), 176);
  const d = town.locator("#al details >> nth=0");
  await d.locator("summary").click();
  await d.locator('[data-do="cook"]').click();
  await page.waitForSelector("#dishSheet.show .ready-go");
}, { no3d: true }));

test("목록부터 보기로 해 두면 앱을 열 때 목록이 나오고 3D 는 부르지 않는다", () => withTown(async ({ page, town }) => {
  await town.locator("#al details >> nth=0").waitFor();
  const f = page.frames().find(x => x.url().endsWith("/alley/index.html"));
  await page.waitForTimeout(400);
  assert.strictEqual(await f.evaluate(() => !!window.THREE), false);
  await town.locator("#back").click();
  await f.waitForFunction(() => window.__t);
}, { seed: { alley_first: "true" } }));

test("냉장고 재료로 모든 가게에서 한 번에 찾는다", () => withTown(async ({ town }) => {
  await town.locator("#find").click();
  await town.locator('#qc [data-v="식빵"]').click();
  await town.locator("#q").fill("달걀, 치즈");
  const t = await town.locator("#found").innerText();
  assert.match(t, /바로 만들 수 있어요 3개/);
  assert.ok(t.includes("에프 에그마요 토스트") && t.includes("햄만 더 있으면 돼요"), t);
  assert.ok(t.includes("우리 집 부엌") && t.includes("피자·파스타집"), t);
  await town.locator("#q").fill("떡볶이");
  assert.match(await town.locator("#found").innerText(), /이름으로 찾은 요리 9개/);
}, { no3d: true }));

test("골라줘: 조건을 한 번에 고르면 정해 주고, 아이랑은 뚜껑을 열어 고른다", () => withTown(async ({ town }) => {
  await town.locator("#dice").click();
  await town.locator('#pb [data-v="kid"]').click();
  await town.locator('#pb [data-v="20"]').click();
  await town.locator('#pb [data-v="계란"]').click();
  await town.locator('[data-p="go"]').click();
  assert.strictEqual(await town.locator("#pb [data-l]").count(), 3);
  await town.locator('#pb [data-l="1"]').click();
  const name = await town.locator(".won h2").innerText();
  assert.match(await town.locator(".won").innerText(), /아이랑/);
  await town.locator('[data-p="yes"]').click();
  assert.strictEqual(await town.locator("#list details[open] summary b").innerText(), name);
}, { no3d: true }));

test("골라줘 계산: 아이, 시간, 재료 조건을 지키고 못 지키면 알려 준다", () => {
  const Pick = require("../alley/pick.js"), R = new Function(fs.readFileSync(path.join(ROOT, "alley/recipes.js"), "utf8") + ";return ALLEY_RECIPES")();
  const all = o => Pick.choose(R, o, 999);
  for (const { r } of all({ who: "kid" }).list) assert.ok(!/마라|불닭|매운탕|하이볼|커피|와인|회무침/.test(r.name) && !Pick.spicy(r), r.name);
  for (const { r } of all({ who: "two", max: 10 }).list) assert.ok(Pick.mins(r) <= 10, r.name);
  assert.strictEqual(all({ who: "two", max: 10, have: ["바지락"] }).loose, "time");
  assert.strictEqual(all({ who: "kid", have: ["문어"] }).loose, "have");
  for (const who of ["solo", "two", "kid", "many"]) for (const max of [0, 10, 20, 30]) assert.ok(all({ who, max }).list.length > 0, who + max);
  const seen = new Set(), a = Pick.choose(R, { who: "two" }, 1, seen).list[0].r.id, b = Pick.choose(R, { who: "two" }, 1, seen).list[0].r.id;
  assert.notStrictEqual(a, b);
});

test("'고기'라고만 쓰면 돼지고기 요리는 '바로 만들 수 있어요'가 아니라 확인할 재료로 남는다", () => {
  const Pick = require("../alley/pick.js"), R = new Function(fs.readFileSync(path.join(ROOT, "alley/recipes.js"), "utf8") + ";return ALLEY_RECIPES")();
  const names = a => a.map(x => x.r.name), jj = "구수한 돼지고기 김치찌개", rest = " 김치 두부 대파 양파";
  const wide = Pick.search(R, "고기" + rest);
  assert.ok(!names(wide.ready).includes(jj), "넓은 말만으로 준비 완료가 되면 안 된다");
  const c = wide.check.find(x => x.r.name === jj);
  assert.ok(c, "넓게 찾기는 그대로: 확인할 요리에는 나온다");
  assert.deepStrictEqual([...c.check], ["돼지고기"]);
  for (const q of ["돼지고기", "삼겹", "고기 돼지고기"]) {
    const s = Pick.search(R, q + rest);
    assert.ok(names(s.ready).includes(jj), q);
    assert.ok(!names(s.check).includes(jj), q);
  }
  assert.ok(!names(Pick.search(R, "닭고기" + rest).ready).includes(jj), "닭고기는 여전히 부족");
  const egg = Pick.search(R, "달걀, 치즈", ["식빵"]);
  assert.strictEqual(egg.ready.length, 3, "정확히 쓴 재료는 전과 같다");
  for (const { r, check } of Pick.choose(R, { have: ["고기", "김치", "두부", "대파", "양파"] }, 999).list)
    if (check.length) assert.ok(Pick.of(r).need.some(n => n.includes(check[0])), r.name);
});

test("재료가 부족하고 종류도 확인해야 하면 '골라줘'와 찾기 둘 다 두 가지를 함께 알려 준다", () => {
  const Pick = require("../alley/pick.js"), R = new Function(fs.readFileSync(path.join(ROOT, "alley/recipes.js"), "utf8") + ";return ALLEY_RECIPES")();
  const jj = R.find(r => r.id === "n-gm-kimchijjigae"), m = Pick.match(jj, ["고기", "김치", "두부", "대파"]);
  assert.deepStrictEqual([[...m.miss], [...m.check]], [["양파"], ["돼지고기"]]);
  const t = Pick.lack(m.miss, m.check);
  assert.ok(t.includes("양파") && t.includes("돼지고기인지"), t);
  assert.ok(!t.includes("양파만"), "하나만 있으면 된다고 읽히면 안 된다: " + t);
  assert.strictEqual(Pick.lack(["양파"], []), "양파만 더 있으면 돼요.");
  assert.strictEqual(Pick.lack([], ["돼지고기"]), "돼지고기인지 확인해요.");
  assert.strictEqual(Pick.lack(["대파"], ["식빵"]), "대파가 더 있어야 하고, 식빵인지도 확인해요.");
  assert.strictEqual(Pick.lack([], []), "");
  const html = fs.readFileSync(path.join(ROOT, "alley/index.html"), "utf8");
  assert.match(html.match(/const LACK=[^\n]*/)[0], /Pick\.lack\(/, "찾기 카드가 같은 문장을 쓴다");
  assert.match(html.match(/function why\([\s\S]*?\n/)[0] + html.split(/function why\(/)[1].split("\n")[1], /Pick\.lack\(/, "골라줘가 같은 문장을 쓴다");
});

test("간판, 아래 가게 버튼, 들어간 가게가 늘 같은 곳을 가리킨다", () => withTown(async ({ page, town, walk }) => {
  const f = page.frames().find(x => x.url().endsWith("/alley/index.html"));
  await f.waitForFunction(() => window.__t);
  const both = () => f.evaluate(() => ["strip", "signs"].map(i => [...document.getElementById(i).children].findIndex(b => b.getAttribute("aria-current") === "true")));
  for (const z of [2.6, -8, -20]) { await f.evaluate(z => { __t.stop(); __t.jump(z); for (let i = 0; i < 5; i++) __t.frame(.05, 1); }, z); const [a, b] = await both(); assert.strictEqual(a, b); assert.ok(a >= 0);
    assert.ok(await f.evaluate(() => { const r = document.querySelector('.sign[aria-current="true"]').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.height >= 48; }), "간판이 화면 안에"); }
  const i = await f.evaluate(() => { const b = document.querySelector('#strip button[aria-current="true"]').previousElementSibling; b.click(); return +b.dataset.i; });
  await walk();
  await town.locator("#shop").waitFor();
  assert.deepStrictEqual(await both(), [i, i]);
}));

test("골목 레시피 176개가 모두 요리 모드로 바뀐다", () => withTown(async ({ page }) => {
  const bad = await page.evaluate(() => TOWN.filter(r => { const d = townDish(r), h = d.home;
    return !d.name || !h.ing.length || h.ing.some(i => !i.n || !i.t) || !h.steps.length || h.steps.some(s => !s || /<|>/.test(s)) || h.stepSec.length !== h.steps.length; }).map(r => r.id));
  assert.deepStrictEqual(bad, []);
  assert.strictEqual(await page.evaluate(() => TOWN.length), 176);
  assert.deepStrictEqual(await page.evaluate(() => TOWN.filter(r => !dishArt(r.id)).map(r => r.id)), [], "완성 그림이 없는 요리");
}));

test("골목 파일이 오프라인 목록과 앱 복사본에 모두 들어간다", () => {
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  const need = ["index.html", "recipes.js", "dish-art.js", "pick.js", "three.min.js", "jua-korean.woff2", "jua-latin.woff2", ...fs.readdirSync(path.join(ROOT, "alley/img")).filter(f => f !== "d").map(f => "img/" + f)];
  const R = new Function(fs.readFileSync(path.join(ROOT, "alley/recipes.js"), "utf8") + ";return ALLEY_RECIPES")(), pics = fs.readdirSync(path.join(ROOT, "alley/img/d"));
  assert.deepStrictEqual(pics.sort(), R.map(r => r.id + ".webp").sort(), "요리마다 완성 그림 하나"); // 용량이 커서 미리 받지 않고, 본 것만 남는다
  for (const f of need) assert.ok(sw.includes(`"./alley/${f}"`), f);
  for (const m of sw.matchAll(/"\.\/(alley\/[^"]+)"/g)) assert.ok(fs.existsSync(path.join(ROOT, m[1])), m[1]);
  execFileSync("node", [path.join(ROOT, "app/scripts/build-web.mjs")]);
  for (const f of need) assert.ok(fs.existsSync(path.join(ROOT, "app/www/alley", f)), f);
  assert.strictEqual(fs.readdirSync(path.join(ROOT, "app/www/alley/img/d")).length, pics.length);
});

test("완성 그림을 못 받으면 코드로 그린 그림이 대신 나온다", () => withTown(async ({ page, town }) => {
  await page.waitForFunction(() => _townOk);
  await town.locator("#menu").click();
  const img = town.locator("#al details img").first();
  await img.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  assert.match(await img.getAttribute("src"), /^img\/d\/.+\.webp$/);
  assert.ok(await img.evaluate(i => i.naturalWidth) > 0);
  await page.route("**/alley/img/d/**", r => r.abort());
  await img.evaluate(i => { i.dataset.a = i.closest("details").dataset.r; i.src = "img/d/none.webp"; });
  await page.waitForTimeout(300);
  assert.match(await img.getAttribute("src"), /^data:image/);
}, { no3d: true }));

test("요리를 열면 그 요리만 남고, 뒤로가기는 보던 자리로, 한 번 더 누르면 골목으로 간다", () => withTown(async ({ page, town }) => {
  await page.waitForFunction(() => _townOk);
  await town.locator("#strip button >> nth=2").click();
  await page.waitForFunction(() => history.state && history.state.shop);
  const top = () => town.locator("#list").evaluate(l => l.scrollTop);
  await town.locator("#list").evaluate(l => { l.scrollTop = 600; });
  const was = await top(), d = town.locator("#list details >> nth=6"), shown = () => town.locator("#list details").evaluateAll(a => a.filter(x => x.offsetParent).length);
  await d.locator("summary").evaluate(b => b.click());
  assert.strictEqual(await shown(), 1);
  assert.ok(await d.locator('[data-do="cook"]').evaluate(b => { const r = b.getBoundingClientRect(); return r.top > 0 && r.bottom <= innerHeight; }), "요리 시작 버튼이 화면 안에");
  const back = () => page.evaluate(() => history.back()); // 휴대폰 뒤로가기
  await back(); // 요리만 닫힌다
  await d.locator("ol").waitFor({ state: "hidden" });
  await page.waitForFunction(() => history.state && history.state.shop);
  assert.ok(await town.locator("#shop").isVisible());
  assert.ok(await shown() > 20);
  assert.strictEqual(await top(), was);
  await back();
  await town.locator("#dock").waitFor();
  assert.strictEqual(await active(page), "view-town");
}, { no3d: true }));
