const { test } = require("node:test");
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
async function withApp(fn, { override = true, storage = null, reply = () => ({ status: 200, body: RECIPE }), clock = false } = {}) {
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

test("서버 주소가 없으면 링크 칸이 숨는다", async () => {
  await withApp(async page => {
    await toFind(page);
    assert.strictEqual(await page.locator("#shortsBox").isVisible(), false);
    assert.ok(await page.locator("#dishSearch").isVisible());
  }, { override: false });
});

test("링크로 만들기 → 내 레시피 저장 → 만드는 법", async () => {
  let release;
  const gate = new Promise(r => (release = r));
  await withApp(async page => {
    await toFind(page);
    assert.ok(await page.locator("#shortsBox").isVisible());
    assert.match(await page.locator("#shortsBox").innerText(), /🎬 쇼츠 링크로 만들기/);
    await convert(page);
    await page.waitForSelector("#shortsMsg:has-text('영상 글을 읽고 있어요… (5~15초)')");
    release();
    await page.waitForSelector("#dishSheet.show .dishsheet");
    const sheet = await page.locator("#dishSheet").innerText();
    assert.match(sheet, /곰네 달걀장/);
    assert.match(sheet, /🎬 초간단 마약계란 · 요리하는곰/);
    assert.match(sheet, /소금 양이 없어서/);
    const r = page.__reqs[0];
    assert.deepStrictEqual(r.body, { url: "https://youtube.com/shorts/abcdefghijk" });
    assert.match(r.headers["x-device-id"], /^[A-Za-z0-9-]{16,64}$/);
    const list = await mine(page);
    assert.strictEqual(list.length, 1);
    assert.strictEqual(list[0].name, "곰네 달걀장");
    await closeSheet(page);
    await convert(page, "https://youtu.be/abcdefghijk");
    await page.waitForSelector("#dishSheet.show .dishsheet");
    assert.strictEqual(page.__reqs[1].headers["x-device-id"], r.headers["x-device-id"]);
  }, { reply: async () => { await gate; return { status: 200, body: RECIPE }; } });
});

test("인분 맞추기: 영상 인분으로 열리고, 2인분 기준으로 바뀐다", async () => {
  await withApp(async page => {
    await convert(page);
    await page.waitForSelector("#dishSheet.show .dishsheet");
    assert.match(await page.locator("#dishSheet h3").innerText(), /4인분/);
    assert.match(await qty(page, "계란"), /6개/);
    await page.click('#dishSheet [data-serv="2"]');
    assert.match(await qty(page, "계란"), /3개/);
    assert.match(await qty(page, "간장"), /2\.5큰술/);
    assert.match(await qty(page, "소금"), /약간/);
    await page.click('#dishSheet [data-serv="1"]');
    assert.match(await qty(page, "간장"), /1\.5큰술|1큰술/);
    const h = await page.evaluate(() => HOME.find(x => x.name === "곰네 달걀장").ing[0]);
    assert.deepStrictEqual(h, { n: "계란", a: 3, u: "개" });
  });
  // 인분이 3이면 칩에 없으니 2인분으로 열린다(양은 2인분 기준으로 바뀐 값)
  await withApp(async page => {
    await convert(page);
    await page.waitForSelector("#dishSheet.show .dishsheet");
    assert.match(await page.locator("#dishSheet h3").innerText(), /2인분/);
    assert.match(await qty(page, "계란"), /4개/);
  }, { reply: () => ({ status: 200, body: { ...RECIPE, servings: 3 } }) });
});

test("요리 모드로 끝까지", async () => {
  await withApp(async page => {
    await convert(page);
    await page.waitForSelector("#dishSheet.show .dishsheet");
    await page.click("#dishSheet .dish-cook");
    for (const c of await page.locator("#dishSheet .cook-prep input").all()) await c.check();
    await page.click('#dishSheet [data-ck="prepdone"]');
    assert.match(await page.locator("#dishSheet .cook-step").innerText(), /중불에서 7분 삶아요/);
    await page.click('#dishSheet [data-ck="next"]');
    assert.match(await page.locator('#dishSheet [data-ck="next"]').innerText(), /다 했어요/);
  });
});

test("같은 이름이면 (내 레시피)를 붙인다", async () => {
  await withApp(async page => {
    const base = await page.evaluate(() => HOME_DISHES[0].name);
    page.__base = base;
    await convert(page);
    await page.waitForSelector("#dishSheet.show .dishsheet");
    await closeSheet(page);
    await convert(page);
    await page.waitForSelector("#dishSheet.show .dishsheet");
    await closeSheet(page);
    const names = (await mine(page)).map(r => r.name).sort().reverse();
    assert.deepStrictEqual(names, [`${base} (내 레시피)`, `${base} (내 레시피 2)`]);
    await page.fill("#dishSearch", "");
    await page.locator("#dishSearch").dispatchEvent("input");
    await page.click(`#dishResults .df-mine [data-dish="${base} (내 레시피)"]`);
    assert.match(await page.locator("#dishSheet .howto-meta").innerText(), /🎬/);
  }, { reply: () => ({ status: 200, body: { ...RECIPE, name: "된장찌개" } }) });
});

test("레시피 글 붙여넣기", async () => {
  await withApp(async page => {
    await toFind(page);
    await page.click("#shortsPasteOpen");
    await page.fill("#shortsText", "계란 6개를 7분 삶고 간장 5큰술에 하루 재워요. 마약계란 완성");
    await page.click("#shortsTextGo");
    await page.waitForSelector("#dishSheet.show .dishsheet");
    assert.deepStrictEqual(page.__reqs[0].body, { text: "계란 6개를 7분 삶고 간장 5큰술에 하루 재워요. 마약계란 완성" });
    assert.match(await page.locator("#dishSheet .howto-meta").innerText(), /📋 붙여넣은 글로 만든 레시피/);
  }, { reply: () => ({ status: 200, body: { ...RECIPE, source: null } }) });
});

test("실패 문구", async () => {
  const cases = [
    [{ status: 200, body: { ok: false, reason: "no_recipe" } }, "이 영상엔 레시피 글이 없어요. 설명란이나 댓글에 레시피가 있는 영상으로 해 보세요. 레시피 글이 있으면 붙여넣어도 돼요", true],
    [{ status: 400, body: { ok: false, reason: "not_youtube" } }, "아직 유튜브만 돼요. 레시피 글이 있으면 붙여넣어도 돼요", true],
    [{ status: 429, body: { ok: false, reason: "device_limit" } }, "오늘은 10번 다 썼어요. 내일 다시 해 보세요"],
    [{ status: 429, body: { ok: false, reason: "global_limit" } }, "오늘은 사람이 많아요. 내일 다시 해 보세요"],
    [{ status: 404, body: { ok: false, reason: "video_not_found" } }, "영상을 찾을 수 없어요. 링크를 다시 확인해 주세요"],
    [{ status: 400, body: { ok: false, reason: "bad_input" } }, "링크나 레시피 글을 다시 확인해 주세요"],
    [{ status: 502, body: { ok: false, reason: "upstream" } }, "잠깐 문제가 생겼어요. 조금 뒤에 다시 해 보세요"],
    [{ status: 200, body: { hello: 1 } }, "잠깐 문제가 생겼어요. 조금 뒤에 다시 해 보세요"],
    ["abort", "인터넷이 연결되지 않았어요. 연결되면 다시 해 보세요"],
  ];
  let i = 0;
  await withApp(async page => {
    for (const [, msg, paste] of cases) {
      await convert(page);
      await page.waitForSelector(`#shortsMsg:has-text("${msg}")`);
      assert.strictEqual(await page.locator("#shortsMsg .shorts-paste").count(), paste ? 1 : 0, msg);
      assert.strictEqual(await page.locator("#shortsGo").isDisabled(), false);
      if (paste) {
        await page.click("#shortsMsg .shorts-paste");
        assert.ok(await page.locator("#shortsText").isVisible());
      }
      assert.strictEqual(await mine(page), null);
      i++;
    }
  }, { reply: (req, n) => cases[n - 1][0] });
});

test("한 번만 보낸다", async () => {
  await withApp(async page => {
    await toFind(page);
    await page.fill("#shortsUrl", "https://youtu.be/abcdefghijk");
    await page.evaluate(() => { for (let i = 0; i < 3; i++) document.getElementById("shortsGo").click(); });
    assert.strictEqual(await page.locator("#shortsGo").isDisabled(), true);
    await page.waitForSelector("#dishSheet.show .dishsheet", { timeout: 8000 });
    assert.strictEqual(page.__reqs.length, 1);
    assert.strictEqual((await mine(page)).length, 1);
  }, { reply: () => new Promise(r => setTimeout(() => r({ status: 200, body: RECIPE }), 2000)) });
});

test("시간 초과", async () => {
  await withApp(async page => {
    await convert(page);
    await page.waitForSelector("#shortsMsg:has-text('영상 글을 읽고 있어요')");
    await page.clock.runFor(36000);
    await page.waitForSelector("#shortsMsg:has-text('잠깐 문제가 생겼어요. 조금 뒤에 다시 해 보세요')");
    assert.strictEqual(await page.locator("#shortsGo").isDisabled(), false);
    assert.strictEqual(await mine(page), null);
  }, { reply: () => "hang", clock: true });
});

test("목록·검색·지우기", async () => {
  const two = JSON.stringify([
    { ...RECIPE, id: "m1", savedAt: 1 },
    { ...RECIPE, name: "버터 감자", id: "m2", savedAt: 2, ingredients: [{ n: "감자", a: 2, u: "개" }] },
  ]);
  await withApp(async page => {
    await toFind(page);
    assert.match(await page.locator("#dishResults").innerText(), /📒 내 레시피 \(2\)/);
    await page.fill("#dishSearch", "간장");
    assert.ok(await page.locator('#dishResults [data-dish="곰네 달걀장"]').count());
    await page.fill("#dishSearch", "");
    await page.locator("#dishSearch").dispatchEvent("input");
    await page.click('#dishResults [data-del-mine="m1"]');
    assert.match(await page.locator("#dishResults").innerText(), /📒 내 레시피 \(1\)/);
    assert.strictEqual((await mine(page)).length, 1);
    await page.fill("#dishSearch", "간장");
    assert.strictEqual(await page.locator('#dishResults [data-dish="곰네 달걀장"]').count(), 0);
  }, { storage: { cj_my_recipes: two } });
});

test("깨진 저장소", async () => {
  for (const [v, n] of [["{", 0], ["{}", 0], [JSON.stringify([{ name: "x" }, { ...RECIPE, id: "m1", savedAt: 1 }, null, 5]), 1]]) {
    await withApp(async page => {
      await toFind(page);
      const t = await page.locator("#dishResults").innerText();
      if (n) assert.match(t, /📒 내 레시피 \(1\)/); else assert.doesNotMatch(t, /📒 내 레시피/);
    }, { storage: { cj_my_recipes: v } });
  }
});

test("검토: 업데이트로 기본 요리와 이름이 겹쳐도 내 레시피가 열린다", async () => {
  // 예전에 저장한 "된장찌개"(그때는 기본 요리에 없었다고 가정) — 지금은 기본 요리와 이름이 같다
  const old = JSON.stringify([{ ...RECIPE, name: "된장찌개", id: "m1", savedAt: 1 }]);
  await withApp(async page => {
    await toFind(page);
    assert.match(await page.locator("#dishResults").innerText(), /된장찌개 \(내 레시피\)/);
    assert.strictEqual((await mine(page))[0].name, "된장찌개 (내 레시피)");
    await page.click('#dishResults .df-mine [data-dish="된장찌개 (내 레시피)"]');
    assert.match(await page.locator("#dishSheet .howto-meta").innerText(), /🎬/);
  }, { storage: { cj_my_recipes: old } });
});
