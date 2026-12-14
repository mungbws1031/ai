const { test } = require("node:test");
const assert = require("node:assert");
const { toFind } = require("./helpers");
const { withApp } = require("./myhelpers");

test("추천 채널 버튼을 누르면 그 채널이 열린다", async () => {
  await withApp(async page => {
    await page.evaluate(() => { window.__opened = []; window.open = u => { window.__opened.push(u); return null; }; });
    await toFind(page);
    const box = page.locator("#shortsBox .ch-list");
    assert.match(await box.innerText(), /📺 이런 채널에서 쇼츠를 골라 보세요/);
    const names = await page.locator(".ch-btn").allInnerTexts();
    assert.ok(names.some(n => /백종원/.test(n)));
    assert.ok(names.some(n => /아이 반찬/.test(n)));
    await page.locator(".ch-btn", { hasText: "백종원" }).click();
    await page.locator(".ch-btn", { hasText: "아이 반찬" }).click();
    const opened = await page.evaluate(() => window.__opened);
    assert.deepStrictEqual(opened[0], "https://www.youtube.com/@paik_jongwon/shorts");
    assert.match(opened[1], /^https:\/\/www\.youtube\.com\/results\?search_query=/);
    assert.match(decodeURIComponent(opened[1]), /아이반찬 쇼츠/);
    for (const b of await page.locator(".ch-btn").all()) {
      const h = (await b.boundingBox()).height;
      assert.ok(h >= 44, "터치 크기 " + h);
    }
  });
});
