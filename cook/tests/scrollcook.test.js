const { test } = require("node:test");
const assert = require("node:assert");
const { openApp, toFind, APP_URL, loadPlaywright, NOW, toStep } = require("./helpers");
const { withApp: withMy, SAVED, store } = require("./myhelpers");

const DISH = "돼지고기 숙주볶음"; // 2단계 1:00, 3단계 3:00(3~4분), 5단계
async function withApp(fn) {
  const { browser, page } = await openApp({ device: "Pixel 7" });
  page.setDefaultTimeout(4000);
  try { await fn(page); assert.deepStrictEqual(page.__errors, []); } finally { await browser.close(); }
}
async function withClock(fn, { reducedMotion } = {}) {
  const pw = loadPlaywright();
  const browser = await pw.chromium.launch();
  try {
    const ctx = await browser.newContext(pw.devices["Pixel 7"]);
    const page = await ctx.newPage();
    page.setDefaultTimeout(4000);
    const errors = [];
    page.on("pageerror", e => errors.push(String(e)));
    await page.clock.install({ time: new Date("2026-12-13T09:00:00") });
    if (reducedMotion) await page.emulateMedia({ reducedMotion });
    await page.goto(APP_URL);
    await fn(page);
    assert.deepStrictEqual(errors, []);
  } finally { await browser.close(); }
}
async function openCook(page, name = DISH) {
  await toFind(page);
  await page.fill("#dishSearch", name);
  await page.click(`#dishResults [data-dish="${name}"]`);
  await page.click("#dishSheet .dish-cook");
  for (const c of await page.locator("#dishSheet .cook-prep input").all()) await c.check();
  await page.click('#dishSheet [data-ck="prepdone"]');
}
const card = n => `#dishSheet .cook-card[data-step="${n}"]`;
const startAt = async (page, n) => page.click(`${card(n)} [data-ck="timer"]`);

test("단계가 모두 한 화면에 있고 다음/이전 버튼이 없다", () => withApp(async page => {
  await openCook(page);
  assert.strictEqual(await page.locator("#dishSheet .cook-card").count(), 5);
  assert.strictEqual(await page.locator('#dishSheet [data-ck="next"], #dishSheet [data-ck="prev"]').count(), 0);
  assert.strictEqual(await page.locator('#dishSheet [data-ck="taste"]').count(), 1);
  assert.match(await page.innerText('#dishSheet [data-ck="taste"]'), /다 했어요! 맛보기 ▶/);
}));

test("스크롤한 단계가 지금 단계가 된다", () => withApp(async page => {
  await openCook(page);
  await toStep(page, 3);
  assert.match(await page.innerText("#dishSheet .cook-prog"), /3 \/ 5/);
  assert.strictEqual(await page.locator(`${NOW}[data-step="3"]`).count(), 1);
  assert.strictEqual(await page.locator(`${card(1)}.past`).count(), 1);
  assert.strictEqual(await page.locator(`${card(4)}.past`).count(), 0);
}));

test("타이머 두 개가 동시에 돌고, 하나를 멈춰도 다른 하나는 계속", () => withClock(async page => {
  await openCook(page);
  await toStep(page, 2); await startAt(page, 2);
  await toStep(page, 3); await startAt(page, 3);
  await page.clock.runFor(10000);
  assert.match(await page.innerText(`${card(2)} .cook-timer`), /0:[45]\d 남음/);
  assert.match(await page.innerText(`${card(3)} .cook-timer`), /2:5\d 남음/);
  await startAt(page, 2); // 멈춤
  await page.clock.runFor(5000);
  assert.match(await page.innerText(`${card(2)} .cook-timer`), /이어서 \(0:[45]\d\)/);
  assert.match(await page.innerText(`${card(3)} .cook-timer`), /2:4\d 남음/);
}));

test("맛보기 중 타이머가 끝나도 맛보기 화면 그대로", () => withClock(async page => {
  await openCook(page);
  await toStep(page, 2); await startAt(page, 2);
  await page.click('#dishSheet [data-ck="taste"]');
  await page.clock.runFor(65000);
  assert.match(await page.innerText("#dishSheet"), /이제 맛을 보세요/);
  assert.match(await page.textContent("#toastMsg"), /2단계 시간 됐어요/);
}));

test("← 마지막 단계로 돌아오면 타이머가 아직 돈다", () => withClock(async page => {
  await openCook(page);
  await toStep(page, 3); await startAt(page, 3);
  await page.click('#dishSheet [data-ck="taste"]');
  await page.clock.runFor(20000);
  await page.click('#dishSheet [data-ck="back"]');
  await page.waitForSelector(`${card(5)}.now`);
  assert.match(await page.innerText(`${card(3)} .cook-timer`), /2:[34]\d 남음/);
}));

test("화면이 다시 켜져도 두 타이머 남은 시간이 맞다", () => withClock(async page => {
  await openCook(page);
  await toStep(page, 2); await startAt(page, 2);
  await toStep(page, 3); await startAt(page, 3);
  await page.clock.pauseAt(new Date("2026-12-13T09:00:40"));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  const t2 = await page.innerText(`${card(2)} .cook-timer`), t3 = await page.innerText(`${card(3)} .cook-timer`);
  assert.match(t2, /0:[12]\d 남음/); assert.match(t3, /2:[12]\d 남음/);
}));

test("시간 없는 단계엔 타이머가 없고, 1단계 요리도 맛보기로 끝난다", () => withMy(async page => {
  await page.evaluate(n => openHowTo(n), "한단계");
  await page.click("#dishSheet .dish-cook");
  for (const c of await page.locator("#dishSheet .cook-prep input").all()) await c.check();
  await page.click('#dishSheet [data-ck="prepdone"]');
  assert.strictEqual(await page.locator("#dishSheet .cook-card").count(), 1);
  assert.strictEqual(await page.locator("#dishSheet .cook-timer").count(), 0);
  await page.click('#dishSheet [data-ck="taste"]');
  assert.match(await page.innerText("#dishSheet"), /이제 맛을 보세요/);
}, { storage: store({ ...SAVED, id: "m9", name: "한단계", steps: [{ text: "간장 양념을 부어요.", sec: 0, estimated: false, sig: "" }], kid: { ...SAVED.kid, splitBefore: 0 } }) }));

test("1초 갱신이 목록을 다시 그리지 않는다", () => withClock(async page => {
  await openCook(page);
  await toStep(page, 3); await startAt(page, 3);
  await page.evaluate(() => { document.querySelector('#dishSheet .cook-card[data-step="3"]').__mark = 1; });
  const why = page.locator("#dishSheet .cook-why").first();
  if (await why.count()) await why.evaluate(d => { d.open = true; });
  await page.clock.runFor(3000);
  assert.strictEqual(await page.evaluate(() => document.querySelector('#dishSheet .cook-card[data-step="3"]').__mark), 1);
  if (await why.count()) assert.strictEqual(await why.evaluate(d => d.open), true);
}));

/* ── Task 2: 시계 아이콘 · 위쪽 모음 · 끝나면 다음 단계로 ── */
test("타이머는 시계 아이콘 버튼: 64px 이상, 이름 '3단계 3분 타이머 시작'", () => withApp(async page => {
  await openCook(page); await toStep(page, 3);
  const b = page.locator(`${NOW} .cook-timer`);
  assert.strictEqual(await b.locator("svg").count(), 1);
  const sz = await b.evaluate(el => [el.offsetWidth, el.offsetHeight]);
  assert.ok(sz[0] >= 64 && sz[1] >= 64, sz.join());
  assert.strictEqual(await b.getAttribute("aria-label"), "3단계 3분 타이머 시작");
  assert.ok((await b.innerText()).includes("3:00"));
}));

test("돌면 부채꼴이 남은 만큼 줄어든다", () => withClock(async page => {
  await openCook(page); await toStep(page, 3);
  await startAt(page, 3);
  await page.clock.runFor(90000);
  const f = +(await page.locator(`${card(3)} path.ck-wedge`).getAttribute("data-frac"));
  assert.ok(Math.abs(f - 0.5) <= 0.02, String(f));
  assert.match(await page.locator(`${card(3)} .cook-timer`).getAttribute("aria-label"), /1:[23]\d 남음/);
}));

test("도는 타이머가 위쪽 모음에 보이고 누르면 그 단계로", () => withClock(async page => {
  await openCook(page); await toStep(page, 3);
  await startAt(page, 3);
  await toStep(page, 1);
  await page.clock.runFor(2000);
  const d = page.locator("#dishSheet .cook-dock .dock-t");
  assert.strictEqual(await d.count(), 1);
  assert.match(await d.innerText(), /3.*2:\d\d/);
  const h = await d.evaluate(el => el.offsetHeight);
  assert.ok(h >= 44, String(h));
  await d.click();
  await page.waitForSelector(`#dishSheet .cook-card.now[data-step="3"]`);
  assert.match(await page.innerText("#dishSheet .cook-prog"), /3 \//);
}, { reducedMotion: "reduce" })); // 가짜 시계에선 부드러운 스크롤이 끝나지 않아 즉시 스크롤로 확인

test("스크롤해 카드가 안 보여도 위쪽 모음의 시계 부채꼴이 줄어든다", () => withClock(async page => {
  await openCook(page); await toStep(page, 3);
  await startAt(page, 3);
  await toStep(page, 1);
  await page.clock.runFor(1000);
  const w = page.locator("#dishSheet .cook-dock .dock-t svg.ck path.ck-wedge");
  assert.strictEqual(await w.count(), 1);
  const f0 = +(await w.getAttribute("data-frac"));
  await page.clock.runFor(90000);
  const f1 = +(await w.getAttribute("data-frac"));
  assert.ok(f0 > 0.9 && Math.abs(f1 - 0.5) <= 0.02, `${f0} → ${f1}`);
  const inView = await page.evaluate(() => {
    const ck = document.querySelector("#dishSheet .cook-dock .dock-t svg.ck").getBoundingClientRect();
    const box = document.querySelector("#dishSheet .cookmode").getBoundingClientRect();
    return ck.top >= box.top && ck.bottom <= box.bottom && ck.height > 20;
  });
  assert.ok(inView);
}));

test("지금 단계 타이머가 끝나면 다음 단계로 스크롤", () => withClock(async page => {
  await openCook(page); await toStep(page, 3);
  await startAt(page, 3);
  await page.clock.runFor(3 * 60 * 1000 + 1500);
  await page.waitForSelector(`#dishSheet .cook-card.now[data-step="4"]`);
  assert.strictEqual(await page.locator(`${card(3)}.cook-over`).count(), 1);
}));

test("두 타이머가 같은 순간 끝나면 둘 다 넘침, 스크롤은 지금 단계 것만 한 번 (Review 2)", () => withClock(async page => {
  await openCook(page); await toStep(page, 3);
  await startAt(page, 3);
  await toStep(page, 4);
  await startAt(page, 4);
  await page.evaluate(() => { const t = Date.now() + 1500; _cook.timers[2].endAt = t; _cook.timers[3].endAt = t; });
  await page.clock.runFor(2500);
  await page.waitForSelector(`#dishSheet .cook-card.now[data-step="5"]`);
  await page.clock.runFor(2000);
  assert.strictEqual(await page.locator("#dishSheet .cook-card.now").getAttribute("data-step"), "5");
  assert.strictEqual(await page.locator(`${card(3)}.cook-over`).count(), 1);
  assert.strictEqual(await page.locator(`${card(4)}.cook-over`).count(), 1);
  assert.strictEqual(await page.locator("#dishSheet .cook-dock .dock-t").count(), 2);
}, { reducedMotion: "reduce" })); // 가짜 시계에선 부드러운 스크롤이 끝나지 않아 즉시 스크롤로 확인

test("다른 단계를 보는 중 끝나면 스크롤하지 않는다", () => withClock(async page => {
  await openCook(page); await toStep(page, 3);
  await startAt(page, 3);
  await toStep(page, 1);
  await page.clock.runFor(3 * 60 * 1000 + 1500);
  await page.clock.runFor(1000);
  assert.strictEqual(await page.locator("#dishSheet .cook-card.now").getAttribute("data-step"), "1");
  assert.match(await page.locator("#dishSheet .cook-dock .dock-t").innerText(), /⏰ 3단계 \+/);
}));

test("움직임 줄이기면 시계가 깜빡이지 않는다", () => withClock(async page => {
  await openCook(page); await toStep(page, 3);
  await startAt(page, 3);
  await toStep(page, 1);
  await page.clock.runFor(3 * 60 * 1000 + 1500);
  const a = await page.locator(`${card(3)} .ck-over`).first().evaluate(el => getComputedStyle(el).animationName);
  assert.strictEqual(a, "none");
}, { reducedMotion: "reduce" }));

/* ── 최종 검토 수정 ── */
test("검토: 자동 스크롤·모음 누르기 뒤 다음 단계 첫머리가 위쪽 머리에 가리지 않는다", () => withClock(async page => {
  await openCook(page); await toStep(page, 3);
  await startAt(page, 3);
  await page.clock.runFor(3 * 60 * 1000 + 1500);
  await page.waitForSelector(`#dishSheet .cook-card.now[data-step="4"]`);
  const gap = await page.evaluate(() => {
    const head = document.querySelector("#dishSheet .cook-head").getBoundingClientRect().bottom;
    return document.querySelector('#dishSheet .cook-card[data-step="4"] .cook-num').getBoundingClientRect().top - head;
  });
  assert.ok(gap >= 0, String(gap));
  await toStep(page, 1);
  await page.click("#dishSheet .cook-dock .dock-t");
  await page.waitForSelector(`#dishSheet .cook-card.now[data-step="3"]`);
  const gap2 = await page.evaluate(() => document.querySelector('#dishSheet .cook-card[data-step="3"] .cook-num').getBoundingClientRect().top - document.querySelector("#dishSheet .cook-head").getBoundingClientRect().bottom);
  assert.ok(gap2 >= 0, String(gap2));
}, { reducedMotion: "reduce" }));

test("검토: 1초 갱신이 위쪽 모음 버튼을 새로 만들지 않는다 (글자만 바꿈)", () => withClock(async page => {
  await openCook(page); await toStep(page, 3);
  await startAt(page, 3);
  await page.clock.runFor(1000);
  await page.evaluate(() => { document.querySelector("#dishSheet .cook-dock .dock-t").__mark = 1; });
  const t0 = await page.innerText("#dishSheet .cook-dock .dock-t");
  await page.clock.runFor(2000);
  assert.strictEqual(await page.evaluate(() => document.querySelector("#dishSheet .cook-dock .dock-t").__mark), 1);
  assert.notStrictEqual(await page.innerText("#dishSheet .cook-dock .dock-t"), t0);
}));

test("검토: 시작하자마자 멈춰도 '이어서'로 보인다", () => withClock(async page => {
  await openCook(page); await toStep(page, 3);
  await startAt(page, 3);
  await page.click(`${card(3)} [data-ck="timer"]`);
  assert.match(await page.innerText(`${card(3)} .cook-timer`), /▶ 이어서 \(3:00\)/);
}));

/* ── 타이머가 도는 중 나가기 확인 ── */
const LEAVE = "타이머가 돌고 있어요. 나가면 타이머와 알림이 모두 꺼져요. 나갈까요?";
test("타이머가 돌 때 '← 만드는 법'은 한 번 묻고, 취소하면 그대로 요리 모드", () => withApp(async page => {
  await openCook(page); await toStep(page, 3);
  await startAt(page, 3);
  const msgs = [];
  page.once("dialog", d => { msgs.push(d.message()); d.dismiss(); });
  await page.click('#dishSheet [data-ck="exit"]');
  assert.deepStrictEqual(msgs, [LEAVE]);
  assert.strictEqual(await page.locator("#dishSheet .cookmode").count(), 1);
  assert.ok(await page.evaluate(() => !!_cook.timers[2].endAt));
  page.once("dialog", d => d.accept());
  await page.click('#dishSheet [data-ck="exit"]');
  assert.strictEqual(await page.locator("#dishSheet .cookmode").count(), 0);
  assert.strictEqual(await page.evaluate(() => _cook), null);
}));

test("타이머가 돌 때 휴대폰 뒤로가기도 묻고, 취소하면 남고 다시 뒤로가기도 묻는다", () => withApp(async page => {
  await openCook(page); await toStep(page, 3);
  await startAt(page, 3);
  let n = 0;
  page.on("dialog", d => { n++; n === 1 ? d.dismiss() : d.accept(); });
  await page.goBack();
  await page.waitForTimeout(150);
  assert.strictEqual(await page.locator("#dishSheet .cookmode").count(), 1);
  await page.goBack();
  await page.waitForTimeout(150);
  assert.strictEqual(n, 2);
  assert.strictEqual(await page.locator("#dishSheet.show").count(), 0);
}));

test("타이머가 안 돌면 묻지 않고 바로 나간다", () => withApp(async page => {
  await openCook(page);
  let asked = false;
  page.on("dialog", d => { asked = true; d.accept(); });
  await page.click('#dishSheet [data-ck="exit"]');
  assert.strictEqual(asked, false);
  assert.strictEqual(await page.locator("#dishSheet .cookmode").count(), 0);
}));

for (const justExpired of [false, true]) {
  test(justExpired ? "만료 1ms 뒤 멈춤은 즉시 한 번만 종료" : "250ms 남기고 멈춘 단계는 재개 후 250ms에 종료", () => withClock(async page => {
    await openCook(page);
    await page.evaluate(() => {
      window.timerNow = Date.now();
      Date.now = () => window.timerNow;
      window.setInterval = callback => { window.timerTick = callback; return 42; };
      window.terminalEvents = [];
      const showToast = toast;
      toast = message => {
        if (message.includes("단계 시간 됐어요")) window.terminalEvents.push(message);
        showToast(message);
      };
    });
    const advance = ms => page.evaluate(ms => { window.timerNow += ms; }, ms);
    const refresh = () => page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    const events = () => page.evaluate(() => window.terminalEvents);
    await startAt(page, 2);
    await advance(2000);
    await startAt(page, 3);
    await advance(10000);
    await refresh();
    assert.match(await page.innerText(card(2)), /0:48 남음/);
    assert.match(await page.innerText(card(3)), /2:50 남음/);
    await advance(justExpired ? 48001 : 47750);
    await startAt(page, 2);
    if (!justExpired) {
      assert.match(await page.innerText(card(2)), /이어서 \(0:01\)/);
      await advance(5000);
      await startAt(page, 2);
      await advance(249);
      await refresh();
      assert.deepStrictEqual(await events(), []);
      await advance(1);
      await page.evaluate(() => window.timerTick());
    }
    const first = ["⏰ 2단계 시간 됐어요!"];
    assert.deepStrictEqual(await events(), first);
    await refresh();
    await page.evaluate(() => window.timerTick());
    assert.deepStrictEqual(await events(), first);
    await page.click(card(2) + ' [data-ck="more30"]');
    await advance(29999);
    await refresh();
    assert.match(await page.innerText(card(2)), /0:01 남음/);
    await advance(1);
    await refresh();
    await advance(justExpired ? 91999 : 87000);
    await refresh();
    await refresh();
    assert.deepStrictEqual(await events(), [...first, ...first, "⏰ 3단계 시간 됐어요!"]);
  }));
}
