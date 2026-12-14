const { test } = require("node:test");
const assert = require("node:assert");
const { withApp } = require("./myhelpers");

test("kidSafety 맞추기", async () => {
  await withApp(async page => {
    const r = await page.evaluate(() => [
      kidSafety(["방울토마토", "콩나물", "닭가슴살", "양배추", "간장"]),
      kidSafety(["가게", "양배추"]),
      kidSafety(["두부"], { allergens: ["참깨", "대두"], choking: ["포도"] }),
    ]);
    assert.deepStrictEqual(r[0], { allergens: ["밀", "대두", "토마토", "닭고기"], choking: ["방울토마토"] });
    assert.deepStrictEqual(r[1], { allergens: [], choking: [] });
    assert.deepStrictEqual(r[2], { allergens: ["대두", "참깨"], choking: ["포도"] });
  });
});

test("기본 요리에도 표시", async () => {
  await withApp(async page => {
    await page.evaluate(() => openHowTo("된장찌개"));
    const box = await page.locator("#dishSheet .howto-kid").innerText();
    assert.match(box, /👶 아이랑 먹는다면/);
    assert.match(box, /두부와 애호박은 건져서/);
    const warn = await page.locator("#dishSheet .howto-kid .kid-warn").first().innerText();
    assert.match(warn, /⚠️ 알레르기 확인: .*대두/);
    assert.match(warn, /밀/);
    assert.match(box, /아이 알레르기는 꼭 직접 확인하세요/);
  });
});

test("걸리는 것 없는 요리", async () => {
  await withApp(async page => {
    const name = await page.evaluate(() => {
      const h = HOME.find(h => !h.mine && !h.kidTip && (() => { const k = kidSafety(h.ing.map(i => i.n)); return !k.allergens.length && !k.choking.length; })());
      return h ? h.name : null;
    });
    if (name) {
      await page.evaluate(n => openHowTo(n), name);
      assert.strictEqual(await page.locator("#dishSheet .howto-kid").count(), 0);
    }
    assert.strictEqual(await page.evaluate(() => kidBoxHtml({ home: { kidTip: "", ing: [{ n: "감자", a: 1, u: "개" }] } })), "");
  });
});
