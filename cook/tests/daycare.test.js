const { test } = require("node:test");
const assert = require("node:assert");
const { APP_URL, loadPlaywright } = require("./helpers");

const HDR = { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" };
const NOTICE = "사진은 메뉴를 읽는 데만 쓰고 저장하지 않아요. 아이 이름이 보이면 가리고 올려 주세요.";
// 1×1 PNG
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const MENU = { ok: true, year: 2026, month: 12, days: [
  { day: 1, lunch: ["카레라이스", "미역국"], snack: ["바나나"] },
  { day: 2, lunch: ["닭갈비덮밥", "콩나물국"], snack: ["고구마"] },
] };

/* reply(req) → {status, body} | "abort" */
async function withApp(fn, { override = true, storage = null, reply = () => ({ status: 200, body: MENU }), now = "2026-12-09T09:00:00", dialog = "accept" } = {}) {
  const pw = loadPlaywright();
  const browser = await pw.chromium.launch();
  try {
    const ctx = await browser.newContext(pw.devices["Pixel 7"]);
    const page = await ctx.newPage();
    page.setDefaultTimeout(5000);
    const errors = [], reqs = [], dialogs = [];
    page.on("pageerror", e => errors.push(String(e)));
    page.on("dialog", d => { dialogs.push(d.message()); return page.__dialog === "dismiss" ? d.dismiss() : d.accept(); });
    page.__dialog = dialog;
    await page.clock.setFixedTime(new Date(now));
    await page.addInitScript(({ override, storage }) => {
      if (override) window.RECIPE_API_OVERRIDE = "https://api.test/api/recipe";
      if (storage && !sessionStorage.getItem("__seeded")) {
        for (const [k, v] of Object.entries(storage)) localStorage.setItem(k, v);
        sessionStorage.setItem("__seeded", "1");
      }
    }, { override, storage });
    await page.route("https://api.test/**", async route => {
      const req = route.request();
      if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { ...HDR, "Access-Control-Allow-Headers": "*" } });
      reqs.push({ url: req.url(), body: JSON.parse(req.postData() || "null") });
      const r = await reply(req, reqs.length);
      if (r === "abort") return route.abort();
      return route.fulfill({ status: r.status, headers: HDR, body: JSON.stringify(r.body) });
    });
    await page.goto(APP_URL);
    page.__reqs = reqs; page.__dialogs = dialogs;
    await fn(page);
    assert.deepStrictEqual(errors, []);
  } finally { await browser.close(); }
}
const open = async (page) => { await page.click("#nav [data-view=more]"); await page.click('[data-go="daycare"]'); };
const upload = async (page, buf = PNG) => {
  await page.setInputFiles("#dcFile", { name: "menu.png", mimeType: "image/png", buffer: buf });
};
const store = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("cj_daycare_menu") || "{}"));

test("더보기에 🏫 어린이집 식단이 있고 누르면 화면이 열린다", () => withApp(async page => {
  await page.click("#nav [data-view=more]");
  assert.ok((await page.innerText('[data-go="daycare"]')).includes("어린이집 식단"));
  await page.click('[data-go="daycare"]');
  assert.ok(await page.isVisible("#view-daycare.active"));
  assert.ok((await page.innerText("#view-daycare .hd .name")).includes("어린이집 식단"));
}));

test("서버 주소가 없으면 사진 넣기 버튼이 숨는다", () => withApp(async page => {
  await open(page);
  assert.strictEqual(await page.isVisible("#dcPick"), false);
}, { override: false }));

test("첫 사진 때만 안내를 보여 준다", () => withApp(async page => {
  await open(page);
  await page.click("#dcPick");
  assert.ok((await page.innerText("#view-daycare")).includes(NOTICE));
  await page.click("#dcNoticeOk");
  assert.strictEqual(await page.isVisible("#dcNotice"), false);
  assert.strictEqual(await page.evaluate(() => localStorage.getItem("cj_daycare_notice_seen")), "1");
  await page.click("#dcPick");
  assert.strictEqual(await page.isVisible("#dcNotice"), false);
}));

test("사진을 보내고 읽은 식단을 날짜별로 보여 준다", () => withApp(async page => {
  let release; const gate = new Promise(r => (release = r));
  page.__gate = gate;
  await open(page);
  await upload(page);
  await page.waitForFunction(() => document.getElementById("dcStatus").innerText.includes("읽는 중이에요"));
  release();
  await page.waitForSelector('.dc-row[data-day="2026-12-01"]');
  const r = page.__reqs[0];
  assert.ok(r.url.endsWith("/api/menu"), r.url);
  assert.strictEqual(typeof r.body.image, "string");
  assert.ok(!r.body.image.startsWith("data:"));
  assert.strictEqual(await page.inputValue('.dc-row[data-day="2026-12-01"] input[data-k=lunch]'), "카레라이스, 미역국");
  assert.strictEqual(await page.inputValue('.dc-row[data-day="2026-12-02"] input[data-k=snack]'), "고구마");
  assert.ok(!(await page.innerText("#dcStatus")).includes("읽는 중"));
}, { reply: async () => { await new Promise(r => setTimeout(r, 300)); return { status: 200, body: MENU }; } }));

test("고쳐서 저장하면 쉼표로 나뉘어 저장된다", () => withApp(async page => {
  await open(page);
  await upload(page);
  await page.fill('.dc-row[data-day="2026-12-01"] input[data-k=lunch]', "짜장밥, 계란국 ,");
  await page.click("#dcSave");
  const s = await store(page);
  assert.deepStrictEqual(s["2026-12-01"], { lunch: ["짜장밥", "계란국"], snack: ["바나나"] });
  assert.deepStrictEqual(s["2026-12-02"].lunch, ["닭갈비덮밥", "콩나물국"]);
  assert.strictEqual(await page.isVisible("#dcEdit .dc-row"), false);
}));

test("월을 못 읽으면 묻고, 12월의 다음 달은 다음 해 1월", () => withApp(async page => {
  await open(page);
  await upload(page);
  await page.waitForSelector("#dcMonthAsk [data-m=next]");
  assert.ok((await page.innerText("#dcMonthAsk")).includes("몇 월 식단인가요?"));
  assert.strictEqual(await page.isVisible("#dcSave"), false);
  await page.click("#dcMonthAsk [data-m=next]");
  await page.click("#dcSave");
  const s = await store(page);
  assert.ok(s["2027-01-01"], JSON.stringify(s));
  assert.ok(!s["2026-12-01"]);
}, { reply: () => ({ status: 200, body: { ...MENU, year: null, month: null } }) }));

test("같은 달을 다시 넣으면 덮어쓰기 전에 묻는다", () => withApp(async page => {
  page.__dialog = "dismiss";
  await open(page);
  await upload(page);
  await page.click("#dcSave");
  const s = await store(page);
  assert.ok(page.__dialogs.some(m => m.includes("덮어")), page.__dialogs.join("|"));
  assert.deepStrictEqual(s["2026-12-01"], { lunch: ["떡국"], snack: [] });
}, { storage: { cj_daycare_menu: JSON.stringify({ "2026-12-01": { lunch: ["떡국"], snack: [] } }) } }));

test("3달 지난 식단은 지운다", () => withApp(async page => {
  await open(page);
  await upload(page);
  await page.click("#dcSave");
  const s = await store(page);
  assert.ok(!s["2026-08-05"]);
  assert.ok(s["2026-09-05"]);
}, { storage: { cj_daycare_menu: JSON.stringify({ "2026-08-05": { lunch: ["a"], snack: [] }, "2026-09-05": { lunch: ["b"], snack: [] } }) } }));

test("큰 사진은 1600px로 줄여 보낸다", () => withApp(async page => {
  const b64 = await page.evaluate(() => {
    const c = document.createElement("canvas"); c.width = 4000; c.height = 2000;
    const g = c.getContext("2d");
    for (let i = 0; i < 400; i++) { g.fillStyle = `hsl(${i * 37 % 360},70%,50%)`; g.fillRect((i * 97) % 4000, (i * 53) % 2000, 120, 80); }
    return c.toDataURL("image/png").split(",")[1];
  });
  await open(page);
  await upload(page, Buffer.from(b64, "base64"));
  await page.waitForSelector('.dc-row[data-day="2026-12-01"]');
  const sent = page.__reqs[0].body.image;
  assert.ok(sent.length < 4000000, String(sent.length));
  const w = await page.evaluate(src => new Promise(r => { const im = new Image(); im.onload = () => r([im.naturalWidth, im.naturalHeight]); im.src = "data:image/jpeg;base64," + src; }), sent);
  assert.deepStrictEqual(w, [1600, 800]);
}));

test("서버 오류면 안내하고 기존 식단은 그대로", async () => {
  const cases = [
    [() => ({ status: 502, body: { ok: false, reason: "upstream" } }), "잠시 뒤 다시"],
    [() => ({ status: 200, body: { ok: false, reason: "not_menu" } }), "식단표 사진이 아닌 것 같아요"],
    [() => "abort", "인터넷 연결"],
    [() => ({ status: 429, body: { ok: false, reason: "device_limit" } }), "오늘은 더 읽을 수 없어요"],
    [() => ({ status: 400, body: { ok: false, reason: "bad_input" } }), "사진이 너무 커요"],
  ];
  for (const [reply, msg] of cases) {
    await withApp(async page => {
      await open(page);
      await upload(page);
      await page.waitForFunction(m => document.getElementById("dcStatus").innerText.includes(m), msg);
      assert.strictEqual(await page.isVisible("#dcEdit .dc-row"), false);
      assert.deepStrictEqual((await store(page))["2026-12-01"], { lunch: ["떡국"], snack: [] });
    }, { reply, storage: { cj_daycare_menu: JSON.stringify({ "2026-12-01": { lunch: ["떡국"], snack: [] } }) } });
  }
});

test("사진은 어디에도 저장하지 않는다", () => withApp(async page => {
  await open(page);
  await upload(page);
  await page.click("#dcSave");
  const sent = page.__reqs[0].body.image;
  const all = await page.evaluate(() => Object.keys(localStorage).map(k => k + "=" + localStorage.getItem(k)).join("\n"));
  assert.ok(!all.includes("data:image"));
  assert.ok(!all.includes(sent.slice(0, 40)));
  assert.ok(!all.includes("base64"));
}));
