const assert = require("node:assert");
const { APP_URL, loadPlaywright, toFind } = require("./helpers");
const API = "https://api.test/api/recipe";
const RECIPE = {
  ok: true, name: "곰네 달걀장", servings: 4,
  ingredients: [{ n: "계란", a: 6, u: "개" }, { n: "간장", a: 5, u: "큰술" }, { n: "소금", a: null, u: "약간" }],
  steps: [{ text: "끓는 물에 계란을 넣고 중불에서 7분 삶아요.", sec: 420, estimated: false, sig: "" },
          { text: "껍질을 까서 간장에 담가요.", sec: 0, estimated: false, sig: "" }],
  source: { videoId: "abcdefghijk", title: "초간단 마약계란", channel: "요리하는곰" },
  warnings: ["영상 글에 소금 양이 없어서 '약간'으로 적었어요"],
  kid: { tip: "", changes: [], allergens: ["계란"], choking: [], splitBefore: 0 },
};
const HDR = { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" };

/* reply(req) → {status, body} | "abort" | "hang" | Promise */
async function withApp(fn, { override = true, storage = null, reply = () => ({ status: 200, body: RECIPE }), clock = false, init = null } = {}) {
  const pw = loadPlaywright();
  const browser = await pw.chromium.launch();
  try {
    const ctx = await browser.newContext(pw.devices["Pixel 7"]);
    const page = await ctx.newPage();
    page.setDefaultTimeout(5000);
    const errors = [], reqs = [];
    page.on("pageerror", e => errors.push(String(e)));
    page.on("dialog", d => d.accept());
    await page.addInitScript(({ override, storage }) => {
      if (override) window.RECIPE_API_OVERRIDE = "https://api.test/api/recipe";
      if (storage && !sessionStorage.getItem("__seeded")) {
        for (const [k, v] of Object.entries(storage)) localStorage.setItem(k, v);
        sessionStorage.setItem("__seeded", "1");
      }
    }, { override, storage });
    if (init) await page.addInitScript(init);
    await page.route("https://api.test/**", async route => {
      const req = route.request();
      if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { ...HDR, "Access-Control-Allow-Headers": "*" } });
      reqs.push({ body: JSON.parse(req.postData() || "null"), headers: req.headers() });
      const r = await reply(req, reqs.length);
      if (r === "abort") return route.abort();
      if (r === "hang") return;
      return route.fulfill({ status: r.status, headers: HDR, body: JSON.stringify(r.body) });
    });
    if (clock) await page.clock.install({ time: new Date("2026-12-11T09:00:00") });
    await page.goto(APP_URL);
    page.__reqs = reqs;
    await fn(page);
    assert.deepStrictEqual(errors, []);
  } finally { await browser.close(); }
}
const mine = page => page.evaluate(() => JSON.parse(localStorage.getItem("cj_my_recipes") || "null"));
async function convert(page, url = "https://youtube.com/shorts/abcdefghijk") {
  await toFind(page);
  await page.fill("#shortsUrl", url);
  await page.click("#shortsGo");
}
const qty = (page, n) => page.locator("#dishSheet .howto-ing li", { hasText: n }).first().innerText();
async function closeSheet(page) { await page.click("#dishSheet .dish-close"); }
/* 저장된 내 레시피 하나(요리 모드 확인용) */
const SAVED = {
  name: "버터 계란빵", servings: 2, id: "m1", savedAt: 1,
  ingredients: [{ n: "계란", a: 2, u: "개" }, { n: "버터", a: 1, u: "큰술" }, { n: "간장", a: 1, u: "큰술" }],
  steps: [
    { text: "계란을 중불에서 7분 삶아요.", sec: 300, estimated: false, sig: "껍질에 금이 가지 않게 살살" },
    { text: "팬에 버터를 녹이고 빵을 구워요.", sec: 120, estimated: true, sig: "" },
    { text: "간장 양념을 부어요.", sec: 0, estimated: false, sig: "" },
  ],
  source: { videoId: "abcdefghijk", title: "버터빵", channel: "빵곰" }, warnings: [],
  kid: { tip: "", changes: [], allergens: [], choking: [], splitBefore: 3 },
};
const store = (...rs) => ({ cj_my_recipes: JSON.stringify(rs) });

/* 만드는 법 → 요리 시작 → 준비 체크 → n단계(1부터)까지 */
async function cookTo(page, name, n) {
  await page.evaluate(nm => openHowTo(nm), name);
  await page.click("#dishSheet .dish-cook");
  for (const c of await page.locator("#dishSheet [data-prep]").all()) await c.check();
  await page.click('#dishSheet [data-ck="prepdone"]');
  await require("./helpers").toStep(page, n);
  await page.waitForSelector(`#dishSheet .cook-prog:has-text("${n} /")`);
}
const timerText = page => page.locator("#dishSheet .cook-card.now .cook-timer").innerText();

module.exports = { API, RECIPE, HDR, withApp, mine, convert, qty, closeSheet, SAVED, store, cookTo, timerText };
