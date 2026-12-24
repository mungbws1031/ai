/* 우리 집 입맛 기억: 요리 모드 끝에서 고른 맛 보정을 기억했다가 다음 요리의 양념 양에 반영한다 */
const { test } = require("node:test");
const assert = require("node:assert");
const { openApp, toFind } = require("./helpers");

async function withApp(fn, opts = {}) {
  const { browser, page } = await openApp({ device: "Pixel 7", ...opts });
  page.setDefaultTimeout(4000);
  try { await fn(page); assert.deepStrictEqual(page.__errors, []); } finally { await browser.close(); }
}
async function openDish(page, name) {
  await toFind(page);
  await page.fill("#dishSearch", name);
  await page.click(`#dishResults [data-dish="${name}"]`);
}
async function toTaste(page, name) {
  await openDish(page, name);
  await page.click("#dishSheet .dish-cook");
  for (const c of await page.locator("#dishSheet .cook-prep input").all()) await c.check();
  await page.click('#dishSheet [data-ck="prepdone"]');
  await page.click('#dishSheet [data-ck="taste"]');
}
const qtyOf = (page, dish, ing) => page.evaluate(([d, n]) => {
  const f = findDish(d); return dishLines(f.styleId, f.dish, 2).find(l => l.name === n);
}, [dish, ing]);
const memo = page => page.evaluate(() => JSON.parse(localStorage.getItem("cj_taste_memo") || "{}"));

test("짜기만 해요를 고르면 다음에 된장찌개의 짠맛 양념이 줄고 안내가 보인다", () => withApp(async page => {
  const before = await qtyOf(page, "된장찌개", "된장");
  assert.strictEqual(before.qty, "2큰술");
  assert.strictEqual(before.tune, undefined);
  await toTaste(page, "된장찌개");
  await page.click('#dishSheet [data-fix="too_salty"]');
  assert.match(await page.innerText("#dishSheet .tune-saved"), /짠맛 양념을 조금 줄여 둘게요/);
  assert.deepStrictEqual((await memo(page))["된장찌개"].salt, -1);

  await page.reload();
  const after = await qtyOf(page, "된장찌개", "된장");
  assert.strictEqual(after.qty, "1.5큰술");
  assert.strictEqual(after.tune, "down");
  assert.strictEqual((await qtyOf(page, "된장찌개", "애호박")).tune, undefined); // 양념이 아닌 재료는 그대로
  await openDish(page, "된장찌개");
  assert.match(await page.innerText("#dishSheet .tune-note"), /짠맛 양념을 15% 줄였어요/);
  assert.ok(await page.isVisible("#dishSheet .howto-ing .tune-mark"));
  // 요리 모드 준비 칸에도 같은 안내가 보인다
  await page.click("#dishSheet .dish-cook");
  assert.ok(await page.isVisible("#dishSheet .cook-prepcard .tune-note"));
}));

test("칩을 바꾸면 마지막 선택만 남고, 딱 좋아요를 누르면 고른 보정은 지워진다", () => withApp(async page => {
  await toTaste(page, "된장찌개");
  await page.click('#dishSheet [data-fix="too_salty"]');
  await page.click('#dishSheet [data-fix="too_sweet"]');
  assert.deepStrictEqual((await memo(page))["된장찌개"].salt, undefined);
  assert.strictEqual((await memo(page))["된장찌개"].sweet, -1);
  await page.click('#dishSheet [data-fix="too_sweet"]'); // 같은 칩을 다시 눌러도 두 번 세지 않는다
  assert.strictEqual((await memo(page))["된장찌개"].sweet, -1);
  await page.click('#dishSheet [data-ck="good"]');
  assert.strictEqual((await memo(page))["된장찌개"], undefined);
}));

test("원래 양으로를 누르면 기억이 지워지고 레시피 양이 돌아온다", () => withApp(async page => {
  await openDish(page, "된장찌개");
  assert.ok(await page.isVisible("#dishSheet .tune-note"));
  await page.click("#dishSheet .tune-reset");
  assert.strictEqual(await page.locator("#dishSheet .tune-note").count(), 0);
  assert.strictEqual((await qtyOf(page, "된장찌개", "된장")).qty, "2큰술");
  assert.strictEqual((await memo(page))["된장찌개"], undefined);
}, { storage: { cj_taste_memo: JSON.stringify({ "된장찌개": { salt: -1, last: 1 } }) } }));

test("두 번 짜다고 하면 두 칸, 그 뒤로는 더 줄이지 않는다", () => withApp(async page => {
  const r = await page.evaluate(() => {
    for (let i = 0; i < 4; i++) recordTasteFix("김치볶음밥", "too_salty");
    return { t: tasteTune("김치볶음밥"), f: tuneFactor(tasteTune("김치볶음밥"), "간장") };
  });
  assert.deepStrictEqual(r.t, { salt: -2 });
  assert.strictEqual(r.f, 0.7);
}));

test("감칠맛이 없어요처럼 양으로 못 고치는 보정은 기억하지 않는다", () => withApp(async page => {
  await toTaste(page, "된장찌개");
  await page.click('#dishSheet [data-fix="shallow"]');
  assert.strictEqual(await page.locator("#dishSheet .tune-saved").count(), 0);
  assert.deepStrictEqual(await memo(page), {});
}));

test("깨진 저장값이어도 오류 없이 원래 양으로 보인다", () => withApp(async page => {
  assert.strictEqual((await qtyOf(page, "된장찌개", "된장")).qty, "2큰술");
  await openDish(page, "된장찌개");
  assert.strictEqual(await page.locator("#dishSheet .tune-note").count(), 0);
}, { storage: { cj_taste_memo: "{oops" } }));
