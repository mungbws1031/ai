const { test } = require("node:test");
const assert = require("node:assert");
const { toFind } = require("./helpers");
const { RECIPE, withApp, closeSheet } = require("./myhelpers");

const CH = {
  ok: true, handle: "@paik_jongwon", title: "요리곰 채널",
  videos: [
    { id: "abcdefghijk", title: "마약계란 만들기", thumb: "https://i.ytimg.com/vi/abcdefghijk/mqdefault.jpg", published: "2026-12-01T00:00:00Z" },
    { id: "bcdefghijkl", title: "두부조림 <b>쉬움</b>", thumb: "", published: "2026-11-30T00:00:00Z" },
  ],
};
const reply = req => (/\/api\/channel$/.test(req.url()) ? { status: 200, body: CH } : { status: 200, body: RECIPE });
const chReqs = page => page.__reqs.filter(r => r.body && r.body.handle);

test("추천 채널 버튼 → 앱 안에서 최근 영상 목록", async () => {
  await withApp(async page => {
    await page.evaluate(() => { window.__opened = []; window.open = u => { window.__opened.push(u); return null; }; });
    await toFind(page);
    await page.locator(".ch-btn", { hasText: "백종원" }).click();
    await page.waitForSelector("#chView:not([hidden]) .chv-row");
    assert.deepStrictEqual(chReqs(page)[0].body, { handle: "@paik_jongwon" });
    assert.match(await page.locator("#chvTitle").innerText(), /요리곰 채널/);
    const rows = page.locator(".chv-row");
    assert.strictEqual(await rows.count(), 2);
    assert.match(await rows.nth(1).innerText(), /두부조림 <b>쉬움<\/b>/); // 글자 그대로(태그로 안 읽힘)
    assert.strictEqual(await page.locator(".chv-row img").count(), 1);
    assert.deepStrictEqual(await page.evaluate(() => window.__opened), []);
    for (const b of await page.locator(".chv-make").all()) assert.ok((await b.boundingBox()).height >= 44);
  }, { reply });
});

test("영상 옆 '레시피로 바꾸기' → 그 영상 링크로 변환", async () => {
  await withApp(async page => {
    await toFind(page);
    await page.locator(".ch-btn", { hasText: "백종원" }).click();
    await page.waitForSelector(".chv-row");
    await page.locator(".chv-make").first().click();
    await page.waitForSelector("#dishSheet.show .dishsheet");
    const rec = page.__reqs.find(r => r.body && r.body.url);
    assert.deepStrictEqual(rec.body, { url: "https://www.youtube.com/watch?v=abcdefghijk" });
    await closeSheet(page);
    await page.locator("#chvClose").click();
    assert.strictEqual(await page.locator("#chView").isVisible(), false);
  }, { reply });
});

test("핸들을 직접 쳐서 채널 보기", async () => {
  await withApp(async page => {
    await toFind(page);
    await page.fill("#chHandle", "https://www.youtube.com/@1mincook/shorts");
    await page.locator("#chGo").click();
    await page.waitForSelector(".chv-row");
    assert.deepStrictEqual(chReqs(page)[0].body, { handle: "https://www.youtube.com/@1mincook/shorts" });
  }, { reply });
});

test("채널을 못 찾으면 안내 글", async () => {
  await withApp(async page => {
    await toFind(page);
    await page.fill("#chHandle", "@없는채널");
    await page.locator("#chGo").click();
    await page.waitForSelector("#shortsMsg:has-text('채널을 찾지 못했어요')");
    assert.strictEqual(await page.locator("#chView").isVisible(), false);
  }, { reply: () => ({ status: 404, body: { ok: false, reason: "channel_not_found" } }) });
});

test("빈 핸들은 서버를 부르지 않는다", async () => {
  await withApp(async page => {
    await toFind(page);
    await page.locator("#chGo").click();
    await page.waitForSelector("#shortsMsg:has-text('채널 핸들')");
    assert.strictEqual(page.__reqs.length, 0);
  }, { reply });
});
