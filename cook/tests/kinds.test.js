const { test } = require("node:test");
const assert = require("node:assert");
const { openApp, toFind } = require("./helpers");

async function withApp(fn) {
  const { browser, page } = await openApp({ device: "Pixel 7" });
  page.setDefaultTimeout(4000);
  try { await fn(page); assert.deepStrictEqual(page.__errors, []); } finally { await browser.close(); }
}

test("고르는 방법이 '맛으로'와 '음식 종류로' 둘로 나뉘고, 처음엔 맛으로", () => withApp(async page => {
  await toFind(page);
  const tabs = await page.locator(".pick-tab").allInnerTexts();
  assert.deepStrictEqual(tabs.map(t => t.trim()), ["😋 맛으로 고르기", "🍽 음식 종류로 고르기"]);
  assert.ok(await page.locator("#senseGrid .scard").first().isVisible());
  assert.strictEqual(await page.locator("#kindGrid").isVisible(), false);
  const hs = await page.$$eval(".pick-tab", b => b.map(x => x.offsetHeight));
  assert.ok(hs.every(h => h >= 44), hs.join(","));
}));

test("음식 종류로 고르면 종류별 요리가 나오고 누르면 만드는 법", () => withApp(async page => {
  await toFind(page);
  await page.click(".pick-tab[data-pick='kind']");
  assert.strictEqual(await page.locator("#senseGrid").isVisible(), false);
  const kinds = (await page.locator(".kind-chip").allInnerTexts()).join("|");
  for (const k of ["메인요리", "국·찌개", "반찬", "브런치", "손님대접", "아이식사", "어르신대접"]) assert.ok(kinds.includes(k), k + " 없음: " + kinds);
  await page.click(".kind-chip[data-kind='soup']");
  let list = await page.$$eval("#kindDetail .kind-dish", b => b.map(x => x.dataset.dish));
  assert.ok(list.includes("된장찌개") && list.includes("미역국"), list.join(","));
  assert.ok(!list.includes("잡채"));
  await page.click(".kind-chip[data-kind='kid']");
  list = await page.$$eval("#kindDetail .kind-dish", b => b.map(x => x.dataset.dish));
  assert.ok(list.includes("계란찜") && !list.includes("물냉면"), list.join(","));
  await page.click(".kind-chip[data-kind='guest']");
  list = await page.$$eval("#kindDetail .kind-dish", b => b.map(x => x.dataset.dish));
  assert.ok(list.includes("갈비찜") && list.includes("잡채"), list.join(","));
  await page.click(".kind-chip[data-kind='elder']");
  list = await page.$$eval("#kindDetail .kind-dish", b => b.map(x => x.dataset.dish));
  assert.ok(list.includes("소고기 채소죽"), list.join(","));
  await page.click("#kindDetail .kind-dish[data-dish='소고기 채소죽']");
  const t = await page.innerText("#dishSheet");
  assert.ok(t.includes("소고기 채소죽") && t.includes("만드는 법"), t);
}));

test("음식 종류마다 요리가 있고, 종류 이름이 정말 있는 요리를 가리킨다", () => withApp(async page => {
  const bad = await page.evaluate(() => {
    const out = [];
    KIND_GROUPS.forEach(g => { const l = kindDishes(g.id); if (!l.length) out.push(g.id + ":비었음"); });
    Object.values(KIND_NAMES).flat().forEach(n => { if (!HOME.some(h => h.name === n)) out.push("없는 요리 " + n); });
    return out;
  });
  assert.deepStrictEqual(bad, []);
}));
