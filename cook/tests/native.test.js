const { test } = require("node:test");
const assert = require("node:assert");
const { APP_URL, loadPlaywright, toFind } = require("./helpers");

/* 앱(Capacitor) 흉내: 가짜 플러그인이 받은 호출을 window.__calls 에 쌓는다 */
async function withNative(fn, { perm = "granted", plugins = ["LocalNotifications", "KeepAwake"], native = true } = {}) {
  const pw = loadPlaywright();
  const browser = await pw.chromium.launch();
  try {
    const ctx = await browser.newContext(pw.devices["Pixel 7"]);
    const page = await ctx.newPage();
    page.setDefaultTimeout(4000);
    const errors = [], dialogs = [];
    page.on("pageerror", e => errors.push(String(e)));
    page.on("dialog", d => { dialogs.push(d.message()); d.dismiss(); });
    page.__dialogs = dialogs;
    if (native) await page.addInitScript(({ perm, plugins }) => {
      window.__calls = [];
      const fake = name => new Proxy({}, { get: (_, fn) => async arg => {
        window.__calls.push({ p: name, fn, arg: arg === undefined ? null : JSON.parse(JSON.stringify(arg)) });
        if (fn === "checkPermissions") return { display: perm };
        if (fn === "requestPermissions") return { display: perm === "prompt" ? "granted" : perm };
        return {};
      } });
      const P = {}; for (const n of plugins) P[n] = fake(n);
      window.Capacitor = { isNativePlatform: () => true, Plugins: P };
    }, { perm, plugins });
    await page.clock.install({ time: new Date("2026-12-10T09:00:00") });
    await page.goto(APP_URL);
    await fn(page);
    assert.deepStrictEqual(errors, []);
  } finally { await browser.close(); }
}
async function openCook(page, name) {
  await toFind(page);
  await page.fill("#dishSearch", name);
  await page.click(`#dishResults [data-dish="${name}"]`);
  await page.click("#dishSheet .dish-cook");
  for (const c of await page.locator("#dishSheet .cook-prep input").all()) await c.check();
  await page.click('#dishSheet [data-ck="prepdone"]');
}
const { toStep } = require("./helpers");
const calls = (page, p) => page.evaluate(p => window.__calls.filter(c => !p || c.p === p), p);
const notif = page => calls(page, "LocalNotifications");
const tick = page => page.evaluate(() => new Promise(r => setTimeout(r, 0)));
const DISH = "돼지고기 숙주볶음";
/* 시계가 실제로 흐르므로 클릭까지 걸린 시간(2초 이내)은 허용 */
const near = (at, want) => { const t = new Date(at).getTime(); assert.ok(t >= want && t <= want + 2000, `${t} vs ${want}`); };

/* ── Task 1: 휴대폰 알림 ── */
test("타이머를 켜면 끝 시각에 알림을 예약한다", () => withNative(async page => {
  await openCook(page, DISH); await toStep(page, 3);
  const t0 = await page.evaluate(() => Date.now());
  await page.click('#dishSheet .cook-card.now [data-ck="timer"]'); await tick(page);
  const s = (await notif(page)).filter(c => c.fn === "schedule");
  assert.strictEqual(s.length, 1, JSON.stringify(s));
  const n = s[0].arg.notifications[0];
  assert.strictEqual(n.id, 7103); // 7101 + 단계(0부터) — 3단계
  near(n.schedule.at, t0 + 180000);
  assert.strictEqual(n.title, "⏰ 시간 됐어요!");
  assert.strictEqual(n.body, "돼지고기 숙주볶음 3단계 — 상태를 보고 다음 단계로");
  assert.strictEqual(n.schedule.allowWhileIdle, true);
}));

test("단계마다 예약 하나: 새로 걸기 전엔 그 번호만 취소, 멈춤은 그 단계만 취소", () => withNative(async page => {
  await openCook(page, DISH); await toStep(page, 3);
  await page.clock.setFixedTime(1000000);
  await page.click('#dishSheet .cook-card.now [data-ck="timer"]'); await tick(page);
  await page.clock.setFixedTime(1010250);
  let mark = (await notif(page)).length;
  await page.click('#dishSheet .cook-card.now [data-ck="timer"]'); await tick(page); // 멈춤
  let after = (await notif(page)).slice(mark);
  assert.ok(after.length && after.every(c => c.fn === "cancel"), JSON.stringify(after));
  await page.clock.setFixedTime(1020000);
  mark = (await notif(page)).length;
  await page.click('#dishSheet .cook-card.now [data-ck="timer"]'); await tick(page); // 이어서
  after = (await notif(page)).slice(mark);
  const sc = after.filter(c => c.fn === "schedule");
  assert.strictEqual(sc.length, 1);
  assert.strictEqual(Date.parse(sc[0].arg.notifications[0].schedule.at), 1020000 + 169750);
  // 2단계 타이머를 따로 켜면 7102로 예약, 3단계 예약은 건드리지 않음
  await toStep(page, 2);
  mark = (await notif(page)).length;
  await page.click('#dishSheet .cook-card.now [data-ck="timer"]'); await tick(page);
  after = (await notif(page)).slice(mark).filter(c => c.fn !== "checkPermissions");
  assert.deepStrictEqual(after.map(c => [c.fn, c.arg.notifications.map(n => n.id)]), [["cancel", [7102]], ["schedule", [7102]]]);
  // 3단계를 멈추면 7103만 취소
  await toStep(page, 3);
  mark = (await notif(page)).length;
  await page.click('#dishSheet .cook-card.now [data-ck="timer"]'); await tick(page);
  after = (await notif(page)).slice(mark);
  assert.deepStrictEqual(after.map(c => [c.fn, c.arg.notifications.map(n => n.id)]), [["cancel", [7103]]]);
  const all = await notif(page);
  all.forEach((c, k) => { if (c.fn === "schedule") {
    const id = c.arg.notifications[0].id;
    const prev = all.slice(0, k).filter(x => (x.fn === "schedule" || x.fn === "cancel") && x.arg.notifications.some(n => n.id === id)).pop();
    assert.ok(prev && prev.fn === "cancel", "schedule 앞에 같은 번호 cancel");
  } });
}));

test("나가면 전부 취소, 맛보기는 그대로: 두 타이머가 돌다 나가면 두 알림 다 지운다", () => withNative(async page => {
  await page.evaluate(() => { window.confirm = () => true; }); // 타이머가 돌 때 나가기 확인 → 나간다
  await openCook(page, DISH); await toStep(page, 2);
  await page.click('#dishSheet .cook-card.now [data-ck="timer"]'); await tick(page);
  await toStep(page, 3);
  await page.click('#dishSheet .cook-card.now [data-ck="timer"]'); await tick(page);
  await page.click('#dishSheet [data-ck="exit"]'); await tick(page);
  let all = (await notif(page)).filter(c => c.fn !== "checkPermissions");
  const last = all[all.length - 1];
  assert.strictEqual(last.fn, "cancel");
  const ids = last.arg.notifications.map(n => n.id);
  assert.ok(ids.includes(7102) && ids.includes(7103), JSON.stringify(ids));
  await page.click("#dishSheet .dish-cook");
  for (const c of await page.locator("#dishSheet .cook-prep input").all()) await c.check();
  await page.click('#dishSheet [data-ck="prepdone"]');
  await toStep(page, 3);
  await page.click('#dishSheet .cook-card.now [data-ck="timer"]'); await tick(page);
  await page.click('#dishSheet [data-ck="taste"]'); await tick(page); // 맛보기
  assert.ok(await page.locator("#dishSheet .cook-taste").count());
  all = (await notif(page)).filter(c => c.fn !== "checkPermissions");
  assert.strictEqual(all[all.length - 1].fn, "schedule", "맛보기 중에도 타이머 알림은 남는다");
}));

test("권한 거부: 예약하지 않고 화면 타이머는 돌며, 안내는 한 번만", () => withNative(async page => {
  await openCook(page, DISH); await toStep(page, 3);
  await page.click('#dishSheet .cook-card.now [data-ck="timer"]'); await tick(page);
  assert.ok((await page.innerText("#dishSheet .cook-card.now .cook-timer")).includes("남음"));
  assert.strictEqual((await notif(page)).filter(c => c.fn === "schedule").length, 0);
  assert.strictEqual(await page.innerText("#toastMsg"), "알림이 꺼져 있어요. 타이머는 화면을 켜 두면 울려요");
  const n0 = (await notif(page)).filter(c => /Permissions/.test(c.fn)).length;
  await page.click('#dishSheet .cook-card.now [data-ck="timer"]'); await page.click('#dishSheet .cook-card.now [data-ck="timer"]'); await tick(page);
  assert.strictEqual((await notif(page)).filter(c => /Permissions/.test(c.fn)).length, n0);
}, { perm: "denied" }));

test("플러그인 없음: 앱이어도 오류 없이 화면 타이머로", () => withNative(async page => {
  await openCook(page, DISH); await toStep(page, 3);
  await page.click('#dishSheet .cook-card.now [data-ck="timer"]');
  assert.ok((await page.innerText("#dishSheet .cook-card.now .cook-timer")).includes("남음"));
  await page.click('#dishSheet .cook-card.now [data-ck="timer"]');
  await page.click('#dishSheet [data-ck="taste"]');
  await page.click('#dishSheet [data-ck="close"]');
}, { plugins: [] }));

test("웹에서는 예약하지 않는다(회귀)", () => withNative(async page => {
  await openCook(page, DISH); await toStep(page, 3);
  await page.click('#dishSheet .cook-card.now [data-ck="timer"]');
  assert.ok((await page.innerText("#dishSheet .cook-card.now .cook-timer")).includes("남음"));
  await page.click('#dishSheet [data-ck="exit"]');
}, { native: false }));

test("냉장고 알림도 휴대폰 알림으로", () => withNative(async page => {
  await page.evaluate(() => { saveFridge([{ name: "두부", bought: frAddDays(frToday(), -2), days: 3 }]); showView("fridge"); });
  await page.click("#frNotif"); await tick(page); await tick(page);
  const s = (await notif(page)).filter(c => c.fn === "schedule");
  assert.strictEqual(s.length, 1, JSON.stringify(await notif(page)));
  const n = s[0].arg.notifications[0];
  assert.strictEqual(n.id, 7002);
  assert.strictEqual(n.title, "🧊 냉장고 — 곧 써야 해요");
  assert.ok(n.body.includes("두부 (D-1)"), n.body);
  assert.deepStrictEqual(page.__dialogs, []);
}));


/* ── Task 2: 화면 꺼짐 방지 ── */
const wake = page => calls(page, "KeepAwake");
test("요리 모드에서 화면을 켜 둔다, 나가면 풀어 준다", () => withNative(async page => {
  await openCook(page, DISH); await tick(page);
  assert.ok((await wake(page)).some(c => c.fn === "keepAwake"));
  await page.click('#dishSheet [data-ck="exit"]'); await tick(page);
  const w = await wake(page);
  assert.strictEqual(w[w.length - 1].fn, "allowSleep");
}));

test("화면이 다시 켜지면 다시 요청", () => withNative(async page => {
  await openCook(page, DISH); await tick(page);
  const n = (await wake(page)).filter(c => c.fn === "keepAwake").length;
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await tick(page);
  assert.strictEqual((await wake(page)).filter(c => c.fn === "keepAwake").length, n + 1);
}));

test("KeepAwake 없음: 요리 모드 진입·종료 오류 없음", () => withNative(async page => {
  await openCook(page, DISH);
  await page.click('#dishSheet [data-ck="exit"]');
}, { plugins: ["LocalNotifications"] }));

/* ── 검토: 정확한 알람(설정 화면 튀어나옴) 쓰지 않기 ── */
test("검토: 타이머·냉장고 알림은 정확한 알람을 요구하지 않는다(isExactNotification:false)", () => withNative(async page => {
  await openCook(page, DISH); await toStep(page, 3);
  await page.click('#dishSheet .cook-card.now [data-ck="timer"]'); await tick(page);
  await page.click('#dishSheet [data-ck="exit"]');
  await page.evaluate(() => { closeDishSheet && closeDishSheet(); saveFridge([{ name: "두부", bought: frAddDays(frToday(), -2), days: 3 }]); showView("fridge"); });
  await page.click("#frNotif"); await tick(page); await tick(page);
  const s = (await notif(page)).filter(c => c.fn === "schedule").map(c => c.arg.notifications[0]);
  assert.deepStrictEqual(s.map(n => [n.id, n.isExactNotification]), [[7103, false], [7002, false]]);
}));

test("검토: 앱 매니페스트에서 정확한 알람 권한을 뺀다", () => {
  const fs = require("fs"), path = require("path");
  const m = fs.readFileSync(path.join(__dirname, "..", "app/android/app/src/main/AndroidManifest.xml"), "utf8");
  assert.match(m, /<uses-permission android:name="android\.permission\.SCHEDULE_EXACT_ALARM" tools:node="remove" \/>/);
  assert.match(m, /xmlns:tools="http:\/\/schemas\.android\.com\/tools"/);
});

module.exports = { withNative, openCook, toStep, calls };
