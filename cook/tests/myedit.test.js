const { test } = require("node:test");
const assert = require("node:assert");
const { withApp, cookTo, timerText } = require("./myhelpers");

const R = {
  name: "곰네 달걀장", servings: 4, id: "e1", savedAt: 1,
  ingredients: [{ n: "계란", a: 6, u: "개" }, { n: "간장", a: 5, u: "큰술" }],
  steps: [
    { text: "계란을 중불에서 7분 삶아요.", sec: 420, estimated: false, sig: "" },
    { text: "팬에 간장을 졸여요.", sec: 120, estimated: true, sig: "" },
    { text: "계란을 간장에 담가요.", sec: 0, estimated: false, sig: "" },
  ],
  source: null, warnings: [], kid: { tip: "", changes: [], allergens: [], choking: [], splitBefore: 3 },
};
const st = (extra = {}) => ({ cj_my_recipes: JSON.stringify([R]), cj_cook_serv: JSON.stringify({ "곰네 달걀장": 4 }), ...extra });
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem("cj_my_recipes")));
const qty = (page, n) => page.locator("#dishSheet .howto-ing li", { hasText: n }).first().innerText();
async function openEdit(page, name = "곰네 달걀장") {
  await page.evaluate(n => openHowTo(n), name);
  await page.click("#dishSheet .me-open");
  await page.waitForSelector("#dishSheet .myedit");
}
const save = page => page.click("#dishSheet .me-save");

test("고치기 열기", async () => {
  await withApp(async page => {
    await openEdit(page);
    const sh = page.locator("#dishSheet");
    assert.match(await sh.innerText(), /4인분 기준/);
    assert.strictEqual(await page.inputValue(".me-name"), "곰네 달걀장");
    assert.strictEqual(await page.locator(".me-irow").count(), 2);
    assert.strictEqual(await page.inputValue(".me-irow >> nth=0 >> .me-n"), "계란");
    assert.strictEqual(await page.inputValue(".me-irow >> nth=0 >> .me-a"), "6");
    assert.strictEqual(await page.inputValue(".me-irow >> nth=0 >> .me-u"), "개");
    assert.strictEqual(await page.locator(".me-step").count(), 3);
    await page.evaluate(() => openHowTo("된장찌개"));
    assert.strictEqual(await page.locator("#dishSheet .me-open").count(), 0);
  }, { storage: st() });
});

test("양 고치기", async () => {
  await withApp(async page => {
    await openEdit(page);
    await page.fill(".me-irow >> nth=0 >> .me-a", "8");
    await save(page);
    await page.waitForSelector("#toastMsg:has-text('고쳤어요')");
    assert.match(await qty(page, "계란"), /8개/);
    await page.click('#dishSheet [data-serv="2"]');
    assert.match(await qty(page, "계란"), /4개/);
    assert.strictEqual((await saved(page))[0].ingredients[0].a, 8);
  }, { storage: st() });
});

test("글을 고치면 시간도", async () => {
  await withApp(async page => {
    await openEdit(page);
    await page.fill(".me-step >> nth=0", "계란을 9분 삶아요.");
    await save(page);
    await page.waitForSelector("#dishSheet .dish-cook");
    await page.click("#dishSheet .dish-close");
    await cookTo(page, "곰네 달걀장", 1);
    assert.strictEqual(await timerText(page), "⏱ 9:00 타이머 시작");
    await require("./helpers").toStep(page, 2);
    assert.strictEqual(await timerText(page), "⏱ 약 2:00 타이머 시작");
    const s = (await saved(page))[0].steps[0];
    assert.strictEqual(s.sec, 540); assert.strictEqual(s.estimated, false);
  }, { storage: st() });
});

test("단계·재료 지우기", async () => {
  await withApp(async page => {
    await openEdit(page);
    await page.click(".me-srow >> nth=1 >> .me-del-step");
    await page.click(".me-irow >> nth=1 >> .me-del-ing");
    await save(page);
    await page.waitForSelector("#dishSheet .dish-cook");
    const r = (await saved(page))[0];
    assert.deepStrictEqual(r.steps.map(s => s.text), ["계란을 중불에서 7분 삶아요.", "계란을 간장에 담가요."]);
    assert.deepStrictEqual(r.ingredients.map(i => i.n), ["계란"]);
    assert.strictEqual(r.kid.splitBefore, 2);
  }, { storage: st() });
});

test("재료 더하기", async () => {
  await withApp(async page => {
    await openEdit(page);
    await page.click(".me-add-ing");
    await page.fill(".me-irow >> nth=2 >> .me-n", "설탕");
    await page.fill(".me-irow >> nth=2 >> .me-a", "1");
    await page.fill(".me-irow >> nth=2 >> .me-u", "큰술");
    await save(page);
    await page.waitForSelector("#dishSheet .dish-cook");
    assert.match(await qty(page, "설탕"), /1큰술/);
  }, { storage: st() });
});

test("다 지우면 저장 안 됨", async () => {
  await withApp(async page => {
    await openEdit(page);
    for (let k = 0; k < 2; k++) await page.click(".me-irow >> nth=0 >> .me-del-ing");
    await save(page);
    assert.strictEqual(await page.locator(".me-err").innerText(), "재료를 하나 이상 남겨 주세요");
    assert.strictEqual((await saved(page))[0].ingredients.length, 2);
    await page.click(".me-cancel");
    await openEdit(page);
    for (let k = 0; k < 3; k++) await page.click(".me-srow >> nth=0 >> .me-del-step");
    await save(page);
    assert.strictEqual(await page.locator(".me-err").innerText(), "단계를 하나 이상 남겨 주세요");
    await page.click(".me-cancel");
    await openEdit(page);
    await page.fill(".me-name", "  ");
    await save(page);
    assert.strictEqual(await page.locator(".me-err").innerText(), "이름을 적어 주세요");
    assert.strictEqual((await saved(page))[0].steps.length, 3);
  }, { storage: st() });
});

test("이름 고치기", async () => {
  await withApp(async page => {
    await openEdit(page);
    await page.fill(".me-name", "된장찌개");
    await save(page);
    await page.waitForSelector("#dishSheet .dish-cook");
    assert.strictEqual((await saved(page))[0].name, "된장찌개 (내 레시피)");
    await openEdit(page, "된장찌개 (내 레시피)");
    await save(page);
    await page.waitForSelector("#dishSheet .dish-cook");
    assert.strictEqual((await saved(page))[0].name, "된장찌개 (내 레시피)");
    const o = await page.evaluate(() => [JSON.parse(localStorage.getItem("cj_cook_serv")), JSON.parse(localStorage.getItem("cj_kid_log"))]);
    assert.strictEqual(o[0]["된장찌개 (내 레시피)"], 4); assert.ok(!("곰네 달걀장" in o[0]));
    assert.ok(o[1]["된장찌개 (내 레시피)"]); assert.ok(!("곰네 달걀장" in o[1]));
  }, { storage: st({ cj_kid_log: JSON.stringify({ "곰네 달걀장": { good: 2, meh: 0, no: 0, last: 1 } }) }) });
});

test("취소", async () => {
  await withApp(async page => {
    await openEdit(page);
    await page.fill(".me-irow >> nth=0 >> .me-a", "9");
    await page.click(".me-cancel");
    await page.waitForSelector("#dishSheet .dish-cook");
    assert.match(await qty(page, "계란"), /6개/);
    assert.strictEqual((await saved(page))[0].ingredients[0].a, 6);
  }, { storage: st() });
});

test("XSS", async () => {
  const bad = "<img src=x onerror=window.__x=1>";
  await withApp(async page => {
    await openEdit(page);
    await page.fill(".me-name", bad);
    await save(page);
    await page.waitForSelector("#dishSheet .dish-cook");
    assert.match(await page.locator("#dishSheet h3").innerText(), /<img src=x/);
    await page.click("#dishSheet .dish-close");
    await page.evaluate(() => { $("dishSearch").value = ""; renderDishSearch(); });
    assert.match(await page.locator("#dishResults").innerText(), /<img src=x/);
    assert.strictEqual(await page.evaluate(() => window.__x), undefined);
  }, { storage: st() });
});

test("기본 요리 복사해서 고치기", async () => {
  await withApp(async page => {
    await page.evaluate(() => openHowTo("된장찌개"));
    await page.click("#dishSheet .me-copy");
    await page.waitForSelector("#dishSheet .myedit");
    assert.strictEqual(await page.inputValue(".me-name"), "된장찌개 (내 레시피)");
    assert.match(await page.locator("#dishSheet").innerText(), /2인분 기준/);
    const row = page.locator(".me-irow").filter({ has: page.locator('.me-n[value="된장"]') });
    assert.strictEqual(await row.locator(".me-a").inputValue(), "2");
    await row.locator(".me-a").fill("1");
    await save(page);
    await page.waitForSelector("#toastMsg:has-text('고쳤어요')");
    await page.click('#dishSheet [data-serv="2"]');
    assert.match(await qty(page, "된장"), /1큰술/);
    assert.match(await page.locator("#dishSheet .howto-meta").first().innerText(), /📒 된장찌개에서 고친 내 레시피/);
    assert.strictEqual(await page.locator("#dishSheet .me-copy").count(), 0);
    assert.strictEqual(await page.locator("#dishSheet .me-open").count(), 1);
    await page.evaluate(() => openHowTo("된장찌개"));
    await page.click('#dishSheet [data-serv="2"]');
    assert.match(await qty(page, "된장"), /2큰술/);
    await page.click("#dishSheet .dish-close");
    await page.evaluate(() => { $("dishSearch").value = ""; renderDishSearch(); });
    assert.match(await page.locator("#dishResults .df-mine").innerText(), /📒 된장찌개 \(내 레시피\)/);
  });
});

test("복사본 요리 모드", async () => {
  await withApp(async page => {
    await page.evaluate(() => openHowTo("된장찌개"));
    await page.click("#dishSheet .me-copy");
    await save(page);
    await page.waitForSelector("#dishSheet .dish-cook");
    await page.click("#dishSheet .dish-close");
    await cookTo(page, "된장찌개 (내 레시피)", 3);
    assert.strictEqual(await timerText(page), "⏱ 7:00 타이머 시작");
    const src = await page.evaluate(() => { const h = HOME.find(h => !h.mine && Array.isArray(h.why) && h.why[0] && h.why[0].w); return { name: h.name, w: h.why[0].w, sig: h.why[0].sig }; });
    await page.click('#dishSheet [data-ck="exit"]');
    await page.evaluate(n => openHowTo(n), src.name);
    await page.click("#dishSheet .me-copy");
    await save(page);
    await page.waitForSelector("#dishSheet .dish-cook");
    await page.click("#dishSheet .dish-close");
    await cookTo(page, src.name + " (내 레시피)", 1);
    const why = await page.locator("#dishSheet .cook-card.now .cook-why").textContent();
    assert.ok(why.includes(src.w)); if (src.sig) assert.ok(why.includes(src.sig));
  });
});

test("복사 취소", async () => {
  await withApp(async page => {
    await page.evaluate(() => openHowTo("된장찌개"));
    await page.click("#dishSheet .me-copy");
    await page.click(".me-cancel");
    await page.waitForSelector("#dishSheet .dish-cook");
    assert.match(await page.locator("#dishSheet h3").innerText(), /^🍲 된장찌개 ·/);
    assert.deepStrictEqual(await saved(page), null);
  });
});

test("복사본도 💡 팁 유지", async () => {
  await withApp(async page => {
    await page.evaluate(() => openHowTo("된장찌개"));
    await page.click("#dishSheet .me-copy");
    await save(page);
    await page.waitForSelector("#dishSheet .dish-cook");
    assert.match(await page.locator("#dishSheet .howto-tip").innerText(), /된장은 집마다 짠 정도가 달라요/);
  });
});

test("망가진 재료가 있어도 고치기 열림", async () => {
  const bad = { ...R, ingredients: [null, { n: "계란", a: 6, u: "개" }, "x"] };
  await withApp(async page => {
    await openEdit(page);
    assert.strictEqual(await page.locator(".me-irow").count(), 1);
  }, { storage: { cj_my_recipes: JSON.stringify([bad]) } });
});

test("저장 버튼 글씨가 잘 보임", async () => {
  await withApp(async page => {
    await openEdit(page);
    const c = await page.locator(".me-save").evaluate(el => getComputedStyle(el).color);
    assert.notStrictEqual(c, "rgb(255, 255, 255)");
    const h = await page.locator(".me-open, .me-add-ing").evaluateAll(els => els.map(e => e.getBoundingClientRect().height));
    for (const x of h) assert.ok(x >= 44, String(x));
  }, { storage: st() });
});
