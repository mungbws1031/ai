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

/* ───── Task 3: 저녁 고르기 규칙 + 이번 주 저녁 ───── */
const WEEK_MENU = JSON.stringify({
  "2026-12-07": { lunch: ["카레라이스", "미역국"], snack: ["바나나"] },
  "2026-12-08": { lunch: ["닭갈비덮밥", "콩나물국"], snack: ["고구마"] },
  "2026-12-09": { lunch: ["짜장밥", "계란국"], snack: ["우유"] },
  "2026-12-10": { lunch: ["잔치국수"], snack: ["떡"] },
  "2026-12-11": { lunch: ["고등어구이", "된장찌개"], snack: ["사과"] },
});

test("sameDish: 포함·공백·한 글자", () => withApp(async page => {
  const r = await page.evaluate(() => [["닭갈비덮밥", "닭갈비"], ["카레 라이스", "카레라이스"], ["국", "미역국"], ["김밥", "김치"], ["미역국", "미역국"]].map(([a, b]) => sameDish(a, b)));
  assert.deepStrictEqual(r, [true, true, false, false, true]);
}));

test("mainProtein·dishType 낱말표", () => withApp(async page => {
  const r = await page.evaluate(() => ["닭갈비덮밥", "고등어구이", "미역국", "새우볶음밥", "두부조림", "짜장면", "돈까스", "고구마맛탕", "잡곡밥"].map(t => [mainProtein(t), dishType(t)]));
  assert.deepStrictEqual(r, [["닭", "밥"], ["생선", null], [null, "국"], ["해물", "밥"], ["두부", null], [null, "면"], ["돼지", "튀김"], [null, null], [null, null]]);
}));

test("점심과 같은 요리는 저녁에 안 나온다 (이름·별칭)", () => withApp(async page => {
  const bad = await page.evaluate(() => {
    const out = [];
    for (const lunch of [["카레라이스"], ["카레"], ["된찌"]]) for (let i = 0; i < 50; i++) {
      const p = pickDinner({ iso: "2026-12-09", day: { lunch, snack: [] }, usedNames: [], prevProtein: null, exclude: [] });
      if (p.dish && dishHits(p.dish, lunch)) out.push(lunch[0] + "→" + p.dish.name);
    }
    return out;
  });
  assert.deepStrictEqual(bad, []);
}));

test("되도록 점심 주재료를 피한다", () => withApp(async page => {
  const n = await page.evaluate(() => {
    let c = 0;
    for (let i = 0; i < 50; i++) { const p = pickDinner({ iso: "2026-12-08", day: { lunch: ["닭갈비덮밥"], snack: [] }, usedNames: [], prevProtein: null, exclude: [] }); if (dishProtein(p.dish) === "닭") c++; }
    return c;
  });
  assert.strictEqual(n, 0);
}));

test("되도록 규칙이 다 막아도 하나는 고른다", () => withApp(async page => {
  const r = await page.evaluate(() => {
    const kids = HOME.filter(h => h.kid && !h.mine).map(h => h.name);
    const last = kids[kids.length - 1];
    const a = pickDinner({ iso: "2026-12-09", day: null, usedNames: kids.slice(0, -1), prevProtein: null, exclude: [] });
    const b = pickDinner({ iso: "2026-12-09", day: null, usedNames: kids, prevProtein: null, exclude: [] });
    return [a.dish.name === last, a.relaxed, !!b.dish, b.relaxed];
  });
  assert.deepStrictEqual(r, [true, false, true, true]);
}));

test("weekRange 경계", () => withApp(async page => {
  const r = await page.evaluate(() => ["2026-12-09", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-30"].map(s => weekRange(new Date(s + "T09:00:00"))));
  assert.strictEqual(r[0].start, "2026-12-07");
  assert.deepStrictEqual(r[0].active, [false, false, true, true, true]);
  assert.deepStrictEqual(r[1].active, [false, false, false, false, true]);
  assert.strictEqual(r[2].start, "2026-12-14");
  assert.deepStrictEqual(r[2].active, [true, true, true, true, true]);
  assert.strictEqual(r[3].start, "2026-12-14");
  assert.deepStrictEqual(r[4].days, ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01"]);
}));

test("이번 주 저녁: 5줄, 주 안 중복 없음, 다시 열어도 같다", () => withApp(async page => {
  await open(page);
  const rows = await page.$$eval("#dcWeek .wk-row", rs => rs.map(r => ({ iso: r.dataset.iso, past: r.classList.contains("past"), name: r.querySelector(".wk-dinner") ? r.querySelector(".wk-dinner").dataset.name : null, text: r.innerText })));
  assert.strictEqual(rows.length, 5);
  assert.deepStrictEqual(rows.map(r => r.past), [true, true, false, false, false]);
  assert.deepStrictEqual(rows.slice(0, 2).map(r => r.name), [null, null]);
  assert.ok(rows[0].text.includes("카레라이스"), rows[0].text);
  const names = rows.slice(2).map(r => r.name);
  assert.ok(names.every(Boolean));
  assert.strictEqual(new Set(names).size, 3);
  assert.ok((await page.innerText("#dcWeek")).includes("12/7~12/11"));
  await page.reload();
  await open(page);
  const again = await page.$$eval("#dcWeek .wk-dinner", bs => bs.map(b => b.dataset.name));
  assert.deepStrictEqual(again, names);
}, { storage: { cj_daycare_menu: WEEK_MENU } }));

test("🔄은 그 날만 바꾸고 낮 메뉴·주 중복 규칙을 지킨다", () => withApp(async page => {
  await open(page);
  const before = await page.$$eval("#dcWeek .wk-dinner", bs => bs.map(b => b.dataset.name));
  for (let k = 0; k < 10; k++) {
    await page.click('#dcWeek .wk-swap[data-i="3"]');
    const now = await page.$$eval("#dcWeek .wk-dinner", bs => bs.map(b => b.dataset.name));
    assert.strictEqual(now[0], before[0]); assert.strictEqual(now[2], before[2]);
    assert.strictEqual(new Set(now).size, 3);
    assert.strictEqual(await page.evaluate(n => dishHits(HOME.find(h => h.name === n), ["잔치국수", "떡"]), now[1]), false);
  }
}, { storage: { cj_daycare_menu: WEEK_MENU } }));

test("식단을 다시 저장하면 주 저녁을 새로 짠다", () => withApp(async page => {
  await open(page);
  assert.ok(await page.evaluate(() => localStorage.getItem("cj_week_dinner")));
  await page.evaluate(() => saveDaycareMonth(2026, 12, [{ day: 9, lunch: ["떡국"], snack: [] }]));
  assert.strictEqual(await page.evaluate(() => localStorage.getItem("cj_week_dinner")), null);
}, { storage: { cj_daycare_menu: WEEK_MENU } }));

test("식단 없는 주는 평소 규칙 + 한 줄", () => withApp(async page => {
  await open(page);
  assert.ok((await page.innerText("#dcWeek .wk-note")).includes("식단표를 넣으면 더 잘 맞춰요"));
  const names = await page.$$eval("#dcWeek .wk-dinner", bs => bs.map(b => b.dataset.name));
  assert.strictEqual(names.length, 5);
  assert.ok((await page.innerText("#dcWeek")).includes("다음 주"));
}, { now: "2026-12-12T09:00:00" }));

test("장바구니에 남은 날 재료를 한 번에 담는다", () => withApp(async page => {
  await open(page);
  assert.ok((await page.innerText("#wkCart")).includes("3가지"));
  const names = await page.$$eval("#dcWeek .wk-dinner", bs => bs.map(b => b.dataset.name));
  await page.click("#wkCart");
  const from = await page.evaluate(() => [...new Set(loadCart().flatMap(i => i.from || []))]);
  for (const n of names) assert.ok(from.includes(n), n + " " + from);
  assert.ok((await page.innerText("#toastMsg")).includes("담았어요"));
}, { storage: { cj_daycare_menu: WEEK_MENU } }));

test("저녁 이름을 누르면 만드는 법 시트가 열린다", () => withApp(async page => {
  await open(page);
  await page.click("#dcWeek .wk-dinner");
  assert.ok(await page.isVisible("#dishSheet.show"));
}, { storage: { cj_daycare_menu: WEEK_MENU } }));

/* ───── 최종 검토 고침 ───── */
test("읽은 달이 이번 달·다음 달이 아니면 다시 묻는다", () => withApp(async page => {
  await open(page);
  await upload(page);
  await page.waitForSelector("#dcMonthAsk [data-m=next]");
  await page.click("#dcMonthAsk [data-m=next]");
  await page.click("#dcSave");
  const s = await store(page);
  assert.ok(s["2027-01-01"], JSON.stringify(s));
  assert.ok(!s["2026-01-01"]);
}, { reply: () => ({ status: 200, body: { ...MENU, year: 2026, month: 1 } }) }));

test("읽은 달이 맞아도 머리줄에서 달을 바꿀 수 있다", () => withApp(async page => {
  await open(page);
  await upload(page);
  await page.waitForSelector('.dc-row[data-day="2026-12-01"]');
  await page.click('#dcEdit [data-m="next"]');
  await page.waitForSelector('.dc-row[data-day="2027-01-01"]');
  assert.strictEqual(await page.inputValue('.dc-row[data-day="2027-01-01"] input[data-k=lunch]'), "카레라이스, 미역국");
}));

test("열 수 없는 사진 형식이면 스크린샷 안내, 서버로 안 보낸다", () => withApp(async page => {
  await open(page);
  await upload(page, Buffer.from("this is not an image at all"));
  await page.waitForFunction(() => document.getElementById("dcStatus").innerText.includes("이 사진 형식은 못 읽어요"));
  assert.strictEqual(page.__reqs.length, 0);
}));
