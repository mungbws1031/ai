const { test } = require("node:test");
const assert = require("node:assert");
const { withApp, SAVED, store, cookTo, timerText } = require("./myhelpers");

test("sec가 글보다 우선", async () => {
  await withApp(async page => {
    await cookTo(page, "버터 계란빵", 1);
    assert.strictEqual(await timerText(page), "⏱ 5:00 타이머 시작");
    await page.click("#dishSheet .cook-timer");
    assert.match(await timerText(page), /^⏸ (5:00|4:5\d) 남음$/);
  }, { storage: store(SAVED) });
});

test("추정 시간은 \"약\"", async () => {
  await withApp(async page => {
    await cookTo(page, "버터 계란빵", 2);
    assert.strictEqual(await timerText(page), "⏱ 약 2:00 타이머 시작");
  }, { storage: store(SAVED) });
});

test("시간 없는 단계", async () => {
  await withApp(async page => {
    await cookTo(page, "버터 계란빵", 3);
    assert.strictEqual(await page.locator("#dishSheet .cook-timer").count(), 0);
  }, { storage: store(SAVED) });
});

test("확인 신호", async () => {
  await withApp(async page => {
    await cookTo(page, "버터 계란빵", 1);
    assert.strictEqual(await page.locator("#dishSheet .cook-why .cook-sig").innerText(), "👀 껍질에 금이 가지 않게 살살");
    assert.ok((await page.locator("#dishSheet .cook-why > p").first().innerText()).length > 5);
    await page.click('#dishSheet [data-ck="next"]');
    assert.strictEqual(await page.locator("#dishSheet .cook-why").count(), 0);
  }, { storage: store(SAVED) });
  // 불 단계가 아니고 sig만 있으면 일반 설명
  const s2 = JSON.parse(JSON.stringify(SAVED));
  s2.steps[1].sig = "가장자리가 노릇하면 됨";
  await withApp(async page => {
    await cookTo(page, "버터 계란빵", 2);
    const why = await page.locator("#dishSheet .cook-why").textContent();
    assert.match(why, /다음으로 넘어가도 되는지 이렇게 확인해요/);
    assert.match(why, /👀 가장자리가 노릇하면 됨/);
  }, { storage: store(s2) });
});

test("아이 몫 덜기", async () => {
  const LINE = "👶 이 단계 전에 아이 몫을 덜어 두세요";
  await withApp(async page => {
    await cookTo(page, "버터 계란빵", 1);
    assert.doesNotMatch(await page.locator("#dishSheet").innerText(), new RegExp(LINE));
    await page.click('#dishSheet [data-ck="next"]');
    assert.doesNotMatch(await page.locator("#dishSheet").innerText(), new RegExp(LINE));
    await page.click('#dishSheet [data-ck="next"]');
    assert.match(await page.locator("#dishSheet").innerText(), new RegExp(LINE));
  }, { storage: store(SAVED) });
});

test("기본 요리 타이머 그대로", async () => {
  await withApp(async page => {
    await cookTo(page, "돼지고기 숙주볶음", 3);
    assert.strictEqual(await timerText(page), "⏱ 3:00 타이머 시작");
  });
});

test("옛 저장 형식", async () => {
  const old = { name: "옛 레시피", servings: 2, id: "m2", ingredients: [{ n: "계란", a: 2, u: "개" }],
    steps: [{ text: "계란을 7분 삶아요." }, { text: "식혀요." }] };
  await withApp(async page => {
    await cookTo(page, "옛 레시피", 1);
    assert.strictEqual(await timerText(page), "⏱ 7:00 타이머 시작");
  }, { storage: store(old) });
});


test("원본 영상 보기", async () => {
  const paste = { ...SAVED, name: "붙여넣은 빵", id: "m3", source: null };
  await withApp(async page => {
    await page.evaluate(() => { window.__opened = []; window.open = u => { window.__opened.push(u); return null; }; });
    await page.evaluate(() => openHowTo("버터 계란빵"));
    await page.click("#dishSheet .src-open");
    assert.deepStrictEqual(await page.evaluate(() => window.__opened), ["https://www.youtube.com/watch?v=abcdefghijk"]);
    await page.evaluate(() => openHowTo("붙여넣은 빵"));
    assert.strictEqual(await page.locator("#dishSheet .src-open").count(), 0);
  }, { storage: store(SAVED, paste) });
});

test("👶 상자(내 레시피)", async () => {
  const r = { ...SAVED, kid: { tip: "매운 고춧가루는 빼 주세요", changes: ["간장 반만"], allergens: ["참깨"], choking: [], splitBefore: 0 } };
  await withApp(async page => {
    await page.evaluate(() => openHowTo("버터 계란빵"));
    const box = await page.locator("#dishSheet .howto-kid").innerText();
    assert.match(box, /매운 고춧가루는 빼 주세요/);
    assert.match(box, /간장 반만/);
    assert.match(box, /⚠️ 알레르기 확인: 계란·우유·밀·대두·참깨/);
    assert.match(box, /아이 알레르기는 꼭 직접 확인하세요/);
  }, { storage: store(r) });
});

test("장바구니 담기", async () => {
  await withApp(async page => {
    await page.evaluate(() => openHowTo("버터 계란빵"));
    await page.click("#dishSheet .dish-add");
    const cart = await page.evaluate(() => JSON.parse(localStorage.getItem("et_cart") || "[]"));
    assert.ok(JSON.stringify(cart).includes("계란"));
  }, { storage: store(SAVED) });
});
