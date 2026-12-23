const { test } = require("node:test");
const assert = require("node:assert");
const { openApp, toFind, toStep } = require("./helpers");

async function withApp(fn) {
  const { browser, page } = await openApp({ device: "Pixel 7" });
  page.setDefaultTimeout(4000);
  try { await fn(page); assert.deepStrictEqual(page.__errors, []); } finally { await browser.close(); }
}
/* 이름: 음식 종류 칩 */
const MEALS = {
  "소고기 소보로덮밥": "main", "채소 밥전": "main", "단호박죽": "main", "간장 찜닭": "main", "수제 치킨너겟": "main",
  "돈가스": "main", "토마토 미트볼": "main", "동태전": "main", "두부강정": "side", "참치 채소전": "side",
  "감자샐러드": "side", "맑은 순두부국": "soup", "간장 비빔국수": "noodle", "크림우동": "noodle", "맥앤치즈": "noodle",
};
const SNACKS = ["바나나 오트밀쿠키", "고구마 치즈구이", "닭고기 퀘사디아", "딸기 요거트바", "계란빵",
  "감자 치즈볼", "식빵 러스크", "수제 딸기우유", "햄치즈 롤샌드위치", "옥수수전"];
const ALL = [...Object.keys(MEALS), ...SNACKS];

test("새 아이 요리는 형식을 다 갖춘다: 아이용, 팁, 단계마다 왜와 확인 신호, 요령", () => withApp(async page => {
  const bad = await page.evaluate(names => {
    const out = [];
    for (const n of names) {
      const d = HOME_DISHES.find(x => x.name === n);
      if (!d) { out.push(n + ":없음"); continue; }
      if (!d.kid || (d.kidTip || "").length < 10) out.push(n + ":아이");
      if (!Array.isArray(d.why) || d.why.length !== d.steps.length || d.why.some(y => !y || !y.w || !y.sig)) out.push(n + ":왜");
      if (!d.tip || !d.emoji || !d.time || !d.tools.length || !d.alias.length || ![1, 2, 3].includes(d.level)) out.push(n + ":필드");
    }
    return out;
  }, ALL);
  assert.deepStrictEqual(bad, []);
}));

test("요리 이름과 다른 이름이 앱의 다른 요리와 겹치지 않는다", () => withApp(async page => {
  const bad = await page.evaluate(names => {
    const k = s => s.replace(/\s+/g, ""), out = [];
    const others = [...RECIPES.map(r => r.name), ...Object.values(TASTE_DISHES).flat().map(d => d.name)].map(k);
    for (const n of names) {
      const d = HOME_DISHES.find(x => x.name === n);
      if (!d) { out.push(n + ":없음"); continue; }
      const mine = [...new Set([d.name, ...d.alias].map(k))];
      const rest = HOME_DISHES.filter(x => x !== d).flatMap(x => [x.name, ...x.alias]).map(k);
      for (const m of mine) if (rest.includes(m) || others.includes(m)) out.push(n + "=" + m);
    }
    return out;
  }, ALL);
  assert.deepStrictEqual(bad, []);
}));

test("새 요리의 알레르기 표시", () => withApp(async page => {
  const want = {
    "맥앤치즈": ["우유", "밀"], "닭고기 퀘사디아": ["우유", "밀", "토마토", "닭고기"], "계란빵": ["계란", "우유", "밀"],
    "돈가스": ["계란", "밀", "대두", "돼지고기"], "맑은 순두부국": ["계란", "대두", "새우"], "햄치즈 롤샌드위치": ["우유", "밀", "돼지고기"],
    "토마토 미트볼": ["계란", "밀", "토마토", "돼지고기", "쇠고기"], "수제 딸기우유": ["우유"],
  };
  const got = await page.evaluate(names => Object.fromEntries(names.map(n => {
    const d = HOME_DISHES.find(x => x.name === n);
    return [n, d ? kidSafety(d.ing.map(i => i.n)).allergens : null];
  })), Object.keys(want));
  for (const n in want) assert.ok(got[n] && want[n].every(a => got[n].includes(a)), n + " " + got[n]);
}));

test("밀이 든 가공 재료(굴소스·어묵·짜장 가루 등)도 밀로 표시한다", () => withApp(async page => {
  const miss = await page.evaluate(() => ["핫케이크 가루", "어묵", "굴소스", "짜장 가루", "하이라이스 가루", "돈가스소스", "마카로니", "또띠아"]
    .filter(n => !kidSafety([n]).allergens.includes("밀")));
  assert.deepStrictEqual(miss, []);
}));

test("새 요리는 음식 종류와 아이식사에서 보인다", () => withApp(async page => {
  await toFind(page);
  await page.click(".pick-tab[data-pick='kind']");
  const want = { kid: ALL, snack: SNACKS };
  for (const n in MEALS) (want[MEALS[n]] = want[MEALS[n]] || []).push(n);
  for (const kind in want) {
    await page.click(`.kind-chip[data-kind='${kind}']`);
    const list = await page.$$eval("#kindDetail .kind-dish", b => b.map(x => x.dataset.dish));
    assert.deepStrictEqual(want[kind].filter(n => !list.includes(n)), [], kind);
  }
}));

test("간식은 저녁 추천과 오늘 추천에 끼지 않는다", () => withApp(async page => {
  const r = await page.evaluate(snacks => {
    const pool = dinnerPool().map(h => h.name), shown = [];
    for (let i = 0; i < HOME.length; i++) {
      const p = pickToday({ who: "kid", time: 0, spicy: false }, shown).dish;
      if (shown.includes(p.name)) break;
      shown.push(p.name);
    }
    return { exist: snacks.filter(s => HOME.some(h => h.name === s)).length, dinner: snacks.filter(s => pool.includes(s)), today: snacks.filter(s => shown.includes(s)), n: shown.length };
  }, SNACKS);
  assert.strictEqual(r.exist, SNACKS.length);
  assert.deepStrictEqual(r.dinner, []);
  assert.deepStrictEqual(r.today, []);
  assert.ok(r.n > 50, String(r.n));
}));

test("새 요리를 찾기에서 열어 요리 모드 끝까지 간다", () => withApp(async page => {
  for (const n of ALL) {
    await toFind(page);
    await page.fill("#dishSearch", n);
    await page.click(`#dishResults [data-dish="${n}"]`);
    await page.click("#dishSheet .dish-cook");
    for (const c of await page.locator("#dishSheet .cook-prep input").all()) await c.check();
    await page.click('#dishSheet [data-ck="prepdone"]');
    const len = await page.evaluate(n => HOME_DISHES.find(d => d.name === n).steps.length, n);
    assert.strictEqual(await page.locator("#dishSheet .cook-card[data-step]").count(), len, n);
    await toStep(page, len);
    await page.click('#dishSheet [data-ck="taste"]');
    assert.match(await page.innerText("#dishSheet"), /이제 맛을 보세요/, n);
    await page.reload();
  }
}));
