/* 요리 모드에서 미뤄 뒀던 불편 7가지 */
const { test } = require("node:test");
const assert = require("node:assert");
const { withApp, withClock, openCook, toStep } = require("./cookhelpers");

const DISH = "돼지고기 숙주볶음"; // 2단계 1:00, 3단계 3:00, 4단계 1:00, 5단계 시간 없음
const REDUCE = { reducedMotion: "reduce" }; // 가짜 시계에선 부드러운 스크롤이 끝나지 않아 즉시 스크롤로 확인
const card = n => `#dishSheet .cook-card[data-step="${n}"]`;
const startAt = (page, n) => page.click(`${card(n)} [data-ck="timer"]`);
const taste = page => page.click('#dishSheet [data-ck="taste"]');

/* 1 */
test("타이머 두 개가 같은 순간 끝나면 알림 문구에 두 단계가 모두 나온다", () => withClock(async page => {
  await openCook(page, DISH);
  await startAt(page, 2); await startAt(page, 3);
  await page.evaluate(() => { const t = Date.now() + 1500; _cook.timers[1].endAt = t; _cook.timers[2].endAt = t; });
  await page.clock.runFor(2500);
  assert.strictEqual(await page.textContent("#toastMsg"), "⏰ 2단계·3단계 시간 됐어요!");
}, REDUCE));

/* 2 */
test("맛보기 화면에서 넘침 경고가 몇 단계인지와 함께 보이고, 스크롤해도 화면 안에 있다", () => withClock(async page => {
  await openCook(page, DISH);
  await startAt(page, 2);
  await taste(page);
  await page.clock.runFor(60000 + 30000);
  assert.strictEqual(await page.locator("#dishSheet .cook-overs .cook-warn").count(), 0);
  await page.clock.runFor(40000);
  const w = page.locator("#dishSheet .cook-overs .cook-warn");
  assert.strictEqual(await w.count(), 1);
  assert.match(await w.innerText(), /⚠️ 2단계.*눌어붙기 시작해요/s);
  assert.match(await page.innerText("#dishSheet"), /이제 맛을 보세요/);
  await page.locator('#dishSheet [data-ck="close"]').scrollIntoViewIfNeeded();
  assert.ok(await w.evaluate(el => { const r = el.getBoundingClientRect(), b = el.closest(".cookmode").getBoundingClientRect(); return r.top >= b.top && r.bottom <= b.bottom; }));
}));

test("맛보기 화면의 넘침 경고: 두 단계면 두 줄, 심해지면 ‼️로, 됐어요를 누르면 그 줄만 사라진다", () => withClock(async page => {
  await openCook(page, DISH);
  await startAt(page, 2); await startAt(page, 4);
  await page.clock.runFor(60000 + 70000);
  await taste(page); // 이미 넘친 채로 들어와도 보인다
  const w = page.locator("#dishSheet .cook-overs .cook-warn");
  assert.strictEqual(await w.count(), 2);
  await page.clock.runFor(130000);
  assert.match(await w.first().innerText(), /‼️ 2단계/);
  assert.match(await w.nth(1).innerText(), /‼️ 4단계/);
  await w.first().locator('[data-ck="dismiss"]').click();
  assert.strictEqual(await w.count(), 1);
  assert.match(await w.innerText(), /4단계/);
  await page.clock.runFor(3000);
  assert.strictEqual(await w.count(), 1);
}));

/* 3 */
test("시계 버튼 이름에 단계 번호와 누르면 하는 일이 들어 있다 (시작·멈춤·이어서)", () => withClock(async page => {
  await openCook(page, DISH);
  const label = () => page.locator(`${card(3)} [data-ck="timer"]`).getAttribute("aria-label");
  assert.strictEqual(await label(), "3단계 3분 타이머 시작");
  await startAt(page, 3);
  await page.clock.runFor(5000);
  assert.match(await label(), /^3단계 2:5\d 남음, 누르면 멈춤$/);
  await startAt(page, 3);
  assert.match(await label(), /^3단계 2:5\d 남기고 멈춤, 누르면 이어서$/);
}));

/* 4 */
test("요리 모드의 '← 만드는 법'·'← 마지막 단계' 버튼은 높이가 44px 이상", () => withApp(async page => {
  await openCook(page, DISH);
  const h = ck => page.locator(`#dishSheet [data-ck="${ck}"]`).evaluate(el => el.getBoundingClientRect().height);
  assert.ok(await h("exit") >= 44, String(await h("exit")));
  await taste(page);
  assert.ok(await h("back") >= 44, String(await h("back")));
}));

/* 5 */
test("마지막 단계 타이머가 끝나면 맛보기 버튼이 화면에 보이고, 30초 더 버튼도 가리지 않는다", () => withClock(async page => {
  await openCook(page, "토마토 스파게티"); // 마지막 단계 1:00
  const n = await page.locator("#dishSheet .cook-card").count();
  await toStep(page, n);
  // 마지막 카드가 화면 가운데지만 맛보기 버튼은 아래로 밀려난 상태를 만든다
  await page.setViewportSize({ width: 412, height: 560 });
  await toStep(page, n);
  await startAt(page, n);
  const inView = s => page.locator(s).evaluate(el => { const r = el.getBoundingClientRect(), b = el.closest(".cookmode").getBoundingClientRect(),
    hd = document.querySelector("#dishSheet .cook-head").getBoundingClientRect().bottom; return r.top >= hd && r.bottom <= b.bottom; });
  assert.strictEqual(await inView('#dishSheet [data-ck="taste"]'), false, "시작할 때는 안 보여야 뜻있는 시험");
  await page.clock.runFor(61500);
  assert.strictEqual(await inView('#dishSheet [data-ck="taste"]'), true);
  assert.strictEqual(await inView(`${card(n)} [data-ck="more30"]`), true);
}, REDUCE));

test("다른 단계를 보고 있으면 마지막 단계 타이머가 끝나도 화면이 움직이지 않는다", () => withClock(async page => {
  await openCook(page, "토마토 스파게티");
  const n = await page.locator("#dishSheet .cook-card").count();
  await startAt(page, n);
  await toStep(page, 1);
  const top = () => page.locator("#dishSheet .cookmode").evaluate(el => el.scrollTop);
  await page.clock.runFor(50000);
  await toStep(page, 1);
  const a = await top();
  await page.clock.runFor(12000);
  assert.strictEqual(await top(), a);
}, REDUCE));

/* 6 */
test("stepFires: 단계 안에서 바뀌는 불을 순서대로, 중약불은 약불로 세지 않고, 피하라는 불은 뺀다", () => withApp(async page => {
  const r = await page.evaluate(() => [
    "센 불에서 끓으면 중불로 줄여 5분 끓여요", "물을 붓고 센 불에서 끓어오르면 중약불로 줄여 20분 끓여요",
    "중불에서 3분, 뒤집어 약불에서 8분 익혀요", "중불에서 2분 볶다가 물을 붓고 센 불로 끓여요",
    "중약불에서 5분", "중불에서 볶다가 중불에서 더 볶아요", "중불에서 3분 구워요. 양념이 잘 타니 센 불은 피하세요.", "감자를 썰어요"].map(stepFires));
  assert.deepStrictEqual(r, [["high", "mid"], ["high", "mid"], ["mid", "low"], ["mid", "high"], ["mid"], ["mid"], ["mid"], []]);
}));

test("센 불에서 끓으면 중불로 줄이는 단계에는 강불과 중불 배지가 차례로 보인다", () => withApp(async page => {
  await openCook(page, "콩나물국");
  const t = await page.innerText(`${card(2)} .cook-fire`);
  assert.match(t, /🔥 강불[\s\S]*큰 기포가 팔팔[\s\S]*→[\s\S]*🍳 중불[\s\S]*가장자리만 보글보글/);
  await page.evaluate(() => closeDishSheet());
  await openCook(page, "된장찌개");
  assert.ok(!(await page.innerText(`${card(3)} .cook-fire`)).includes("→"));
}));

/* 7 */
test("토마토 스파게티: 면 삶기는 7분, 고기 볶기는 3분을 따로 세고, 면 경고는 면 단계에서만 나온다", () => withApp(async page => {
  const r = await page.evaluate(() => { const d = findDish("토마토 스파게티").dish;
    return dishSteps(d).steps.map((t, i) => ({ t, sec: cookStepSec(d, i), kind: overWarn(t, 60, 999).kind, move: stepMove(t), why: !!stepWhy(d, i) })); });
  const noodle = r.filter(s => /스파게티면/.test(s.t)), meat = r.filter(s => /소고기/.test(s.t));
  assert.strictEqual(noodle.length, 1); assert.strictEqual(meat.length, 1);
  assert.deepStrictEqual([noodle[0].sec, noodle[0].kind, noodle[0].move], [420, "noodle", null]);
  assert.deepStrictEqual([meat[0].sec, meat[0].kind, meat[0].move], [180, "stirfry", "toss"]);
  assert.ok(r.every(s => s.why));
}));
