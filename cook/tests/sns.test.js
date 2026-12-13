const { test } = require("node:test");
const assert = require("node:assert");
const { openApp, toFind, NOW, toStep } = require("./helpers");

async function withApp(fn) {
  const { browser, page } = await openApp({ device: "Pixel 7" });
  page.setDefaultTimeout(4000);
  try { await fn(page); assert.deepStrictEqual(page.__errors, []); } finally { await browser.close(); }
}
const NEW = ["로제떡볶이", "라이스페이퍼 떡볶이", "접는 김밥", "오이탕탕이", "양배추 계란전", "치즈 감자채전",
  "알배추말이 전골", "대파 계란볶음밥", "명란버터파스타", "감바스", "양배추밥"];
const OLD = ["마약계란", "토마토 계란볶음", "에그인헬", "들기름 막국수", "길거리 토스트"];
const MORE = ["두바이 쫀득쿠키", "감바스 짜파게티", "삼겹살 짜장면", "라이스페이퍼 칩"];

async function openSns(page) {
  await toFind(page);
  await page.click(".pick-tab[data-pick='kind']");
  await page.click(".kind-chip[data-kind='sns']");
}

test("🔥 SNS 인기 칩이 맨 앞에 있고, 앱 요리 16개가 나온다", () => withApp(async page => {
  await toFind(page);
  await page.click(".pick-tab[data-pick='kind']");
  const first = page.locator(".kind-chip").first();
  assert.strictEqual(await first.getAttribute("data-kind"), "sns");
  assert.match(await first.innerText(), /🔥\s*SNS 인기/);
  await first.click();
  const list = await page.$$eval("#kindDetail .kind-dish", b => b.map(x => x.dataset.dish));
  assert.deepStrictEqual([...list].sort(), [...NEW, ...OLD].sort());
}));

test("새 SNS 요리는 레시피 형식을 지킨다: 3단계 이상, 단계마다 왜, sns 표시, 단계 속 기름·버터는 재료에", () => withApp(async page => {
  const bad = await page.evaluate(names => {
    const out = [];
    for (const n of names) {
      const d = HOME_DISHES.find(x => x.name === n);
      if (!d) { out.push(n + ":없음"); continue; }
      if (!d.sns) out.push(n + ":sns");
      if (!(d.steps.length >= 3)) out.push(n + ":단계");
      if (!Array.isArray(d.why) || d.why.length !== d.steps.length || d.why.some(y => !y)) out.push(n + ":왜");
      if (!d.tip || !d.emoji || !d.time || !d.cat) out.push(n + ":필드");
      if (d.kid && !d.kidTip) out.push(n + ":kidTip");
      const ing = d.ing.map(i => i.n).join(" ");
      for (const w of ["식용유", "버터", "올리브유", "참기름", "들기름"]) if (d.steps.join(" ").includes(w) && !ing.includes(w)) out.push(n + ":" + w);
    }
    return out;
  }, NEW);
  assert.deepStrictEqual(bad, []);
}));

test("SNS 요리는 다른 종류 칩에도 들어간다 (오이탕탕이=반찬)", () => withApp(async page => {
  await toFind(page);
  await page.click(".pick-tab[data-pick='kind']");
  await page.click(".kind-chip[data-kind='side']");
  const list = await page.$$eval("#kindDetail .kind-dish", b => b.map(x => x.dataset.dish));
  assert.ok(list.includes("오이탕탕이"), list.join(","));
}));

test("영상으로 보기 4개: 누르면 유튜브 쇼츠 검색이 열린다", () => withApp(async page => {
  await page.evaluate(() => { window.__opened = []; window.open = u => { window.__opened.push(u); return null; }; });
  await openSns(page);
  assert.match(await page.innerText("#kindDetail"), /📺 영상으로 보기/);
  const ext = page.locator("#kindDetail .kind-ext");
  assert.deepStrictEqual(await ext.evaluateAll(b => b.map(x => x.dataset.q)), MORE);
  const hs = await ext.evaluateAll(b => b.map(x => x.offsetHeight));
  assert.ok(hs.every(h => h >= 44), hs.join());
  await ext.first().click();
  const u = (await page.evaluate(() => window.__opened))[0];
  assert.strictEqual(u, "https://www.youtube.com/results?search_query=" + encodeURIComponent("두바이 쫀득쿠키 레시피 쇼츠"));
}));

test("SNS 요리를 눌러 요리 모드로 끝까지 (로제떡볶이)", () => withApp(async page => {
  await openSns(page);
  await page.click("#kindDetail .kind-dish[data-dish='로제떡볶이']");
  await page.click("#dishSheet .dish-cook");
  for (const c of await page.locator("#dishSheet .cook-prep input").all()) await c.check();
  await page.click('#dishSheet [data-ck="prepdone"]');
  const n = await page.evaluate(() => HOME_DISHES.find(d => d.name === "로제떡볶이").steps.length);
  await toStep(page, n);
  await page.click('#dishSheet [data-ck="taste"]');
  assert.match(await page.innerText("#dishSheet"), /이제 맛을 보세요/);
}));
