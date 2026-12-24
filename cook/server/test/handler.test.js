import { test } from "node:test";
import assert from "node:assert/strict";
import { handle } from "../src/index.js";
import { kstDay } from "../src/limits.js";

const NOW = Date.parse("2026-12-10T15:30:00Z");
const DAY = "2026-12-11";
const DEV = "abcdefgh-1234-5678";
const ID = "abcdefghijk";
const PASTE = "마약계란 레시피: 계란 6개 삶고 간장 5큰술 설탕 2큰술 물 반컵에 하루 재워요";
const MENU_RAW = { ok: true, year: 2026, month: 12, days: [{ day: 1, lunch: ["카레라이스"], snack: ["바나나"] }] };
const IMG = "aGVsbG8=";
const RAW = {
  ok: true, name: "마약계란", servings: 2,
  ingredients: [{ n: "계란", a: 6, u: "개" }],
  steps: [{ text: "중불에서 7분 삶아요.", sec: 420, estimated: false, sig: "" }],
  warnings: [], kid: { tip: "", changes: [], allergens: [], choking: [], splitBefore: 0 },
};

function setup({ ai = async () => RAW, yt, menu = async () => MENU_RAW, channel = async (h) => ({ handle: h, title: "요리곰", videos: [{ id: ID, title: "마약계란", thumb: "", published: "2026-12-01T00:00:00Z" }] }), kv: init = {}, env: envOver = {} } = {}) {
  const store = new Map(Object.entries(init));
  const puts = [];
  const QUOTA = {
    get: async (k) => (store.has(k) ? store.get(k) : null),
    put: async (k, v, o) => { store.set(k, v); puts.push(o); },
  };
  const calls = { yt: 0, ai: 0, menu: 0, ch: 0 };
  const deps = {
    now: () => NOW,
    fetchVideoText: async (...a) => { calls.yt++; return yt ? yt(...a) : { title: "초간단 마약계란", channel: "요리곰", text: "글" }; },
    askClaude: async (...a) => { calls.ai++; return ai(...a); },
    askMenu: async (...a) => { calls.menu++; return menu(...a); },
    fetchChannelVideos: async (...a) => { calls.ch++; return channel(...a); },
  };
  const env = { ANTHROPIC_API_KEY: "x", YOUTUBE_API_KEY: "y", MODEL: "m", DEVICE_DAILY: "10", GLOBAL_DAILY: "300", QUOTA, ...envOver };
  const call = (body, { origin = "https://localhost", device = DEV, method = "POST", path = "/api/recipe", raw } = {}) => {
    const headers = { "Content-Type": "application/json" };
    if (origin) headers.Origin = origin;
    if (device) headers["X-Device-Id"] = device;
    const init = { method, headers };
    if (method === "POST") init.body = raw ?? JSON.stringify(body);
    return handle(new Request("https://w.test" + path, init), env, deps);
  };
  return { call, store, calls, puts, env };
}
const json = async (r) => r.json();

test("kstDay", () => {
  assert.equal(kstDay(Date.parse("2026-12-10T15:30:00Z")), "2026-12-11");
  assert.equal(kstDay(Date.parse("2026-12-10T14:59:59Z")), "2026-12-10");
});

test("정상 링크", async () => {
  const t = setup();
  const r = await t.call({ url: `https://youtube.com/shorts/${ID}` });
  assert.equal(r.status, 200);
  const b = await json(r);
  assert.equal(b.ok, true);
  assert.equal(b.source.videoId, ID);
  assert.equal(b.source.title, "초간단 마약계란");
  assert.equal(r.headers.get("Access-Control-Allow-Origin"), "https://localhost");
  assert.equal(t.store.get(`d:${DAY}:${DEV}`), "1");
  assert.equal(t.store.get(`g:${DAY}`), "1");
  assert.ok(t.puts.every((o) => o && o.expirationTtl === 172800));
});

test("글 붙여넣기", async () => {
  const t = setup();
  const r = await t.call({ text: PASTE });
  assert.equal(r.status, 200);
  const b = await json(r);
  assert.equal(b.ok, true);
  assert.equal(b.source, null);
  assert.equal(t.calls.yt, 0);
});

test("허용 안 된 출처", async () => {
  for (const origin of ["https://evil.example", null]) {
    const t = setup();
    const r = await t.call({ url: `https://youtu.be/${ID}` }, { origin });
    assert.equal(r.status, 403);
    assert.equal((await json(r)).reason, "origin");
    assert.equal(t.calls.yt + t.calls.ai, 0);
  }
  const t = setup();
  const r = await t.call(null, { origin: "capacitor://localhost", method: "OPTIONS" });
  assert.equal(r.status, 204);
  assert.equal(r.headers.get("Access-Control-Allow-Origin"), "capacitor://localhost");
  assert.match(r.headers.get("Access-Control-Allow-Headers"), /X-Device-Id/);
  assert.match(r.headers.get("Access-Control-Allow-Methods"), /POST/);
  const g = await setup().call(null, { origin: "https://mungbws1031.github.io", method: "OPTIONS" });
  assert.equal(g.status, 204);
});

test("입력 오류", async () => {
  const cases = [
    [{ url: `https://youtu.be/${ID}` }, { device: null }],
    [{ url: `https://youtu.be/${ID}` }, { device: "short" }],
    [null, { raw: "not json" }],
    [{ text: "짧아" }, {}],
    [{ text: "가".repeat(8001) }, {}],
    [{}, {}],
    [{ url: "hello" }, {}],
  ];
  for (const [body, opt] of cases) {
    const t = setup();
    const r = await t.call(body, opt);
    assert.equal(r.status, 400, JSON.stringify(opt));
    assert.equal((await json(r)).reason, "bad_input");
    assert.equal(t.store.size, 0);
  }
});

test("인스타 링크", async () => {
  const t = setup();
  const r = await t.call({ url: "https://www.instagram.com/reel/abc" });
  assert.equal(r.status, 400);
  assert.equal((await json(r)).reason, "not_youtube");
  assert.equal(t.store.size, 0);
});

test("영상 없음은 세지 않는다", async () => {
  const t = setup({ yt: async () => { throw { code: "video_not_found" }; } });
  const r = await t.call({ url: `https://youtu.be/${ID}` });
  assert.equal(r.status, 404);
  assert.equal((await json(r)).reason, "video_not_found");
  assert.equal(t.store.size, 0);
});

test("기기 한도", async () => {
  const t = setup({ kv: { [`d:${DAY}:${DEV}`]: "10" } });
  const r = await t.call({ text: PASTE });
  assert.equal(r.status, 429);
  assert.equal((await json(r)).reason, "device_limit");
  assert.equal(t.calls.ai, 0);
  const r2 = await t.call({ text: PASTE }, { device: "other-device-000001" });
  assert.equal(r2.status, 200);
});

test("전체 한도", async () => {
  const t = setup({ kv: { [`g:${DAY}`]: "300" } });
  const r = await t.call({ text: PASTE });
  assert.equal(r.status, 429);
  assert.equal((await json(r)).reason, "global_limit");
  const t2 = setup({ kv: { [`g:${DAY}`]: "5" }, env: { GLOBAL_DAILY: "5" } });
  assert.equal((await t2.call({ text: PASTE })).status, 429);
});

test("레시피 없음도 한 번으로 센다", async () => {
  const t = setup({ ai: async () => ({ ...RAW, ok: false }) });
  const r = await t.call({ text: PASTE });
  assert.equal(r.status, 200);
  assert.deepEqual(await json(r), { ok: false, reason: "no_recipe" });
  assert.equal(t.store.get(`g:${DAY}`), "1");
});

test("AI 실패", async () => {
  const t = setup({ ai: async () => { throw new Error("boom " + PASTE); } });
  const r = await t.call({ text: PASTE });
  assert.equal(r.status, 502);
  assert.equal((await json(r)).reason, "upstream");
  assert.equal(r.headers.get("Access-Control-Allow-Origin"), "https://localhost");
});

test("다른 경로·방법", async () => {
  assert.equal((await setup().call({}, { path: "/" })).status, 404);
  assert.equal((await setup().call(null, { method: "GET" })).status, 405);
});

test("기록 안 남김", async () => {
  const logged = [];
  const orig = { log: console.log, error: console.error, warn: console.warn, info: console.info };
  for (const k of Object.keys(orig)) console[k] = (...a) => logged.push(a.map((x) => (typeof x === "string" ? x : JSON.stringify(x) ?? String(x))).join(" "));
  try {
    await setup().call({ url: `https://youtu.be/${ID}` });
    await setup().call({ text: PASTE });
    await setup({ ai: async () => { throw new Error("boom " + PASTE + ID + DEV); } }).call({ text: PASTE });
    await setup({ yt: async () => { throw new Error("yt " + ID); } }).call({ url: `https://youtu.be/${ID}` });
    await setup().call({ url: "https://www.instagram.com/reel/abc" });
  } finally { Object.assign(console, orig); }
  const all = logged.join("\n");
  assert.ok(!all.includes(ID), all);
  assert.ok(!all.includes(DEV), all);
  assert.ok(!all.includes("간장 5큰술"), all);
});

function captureLogs() {
  const logged = [];
  const orig = { log: console.log, error: console.error, warn: console.warn, info: console.info };
  for (const k of Object.keys(orig)) console[k] = (...a) => logged.push(a);
  return { logged, restore: () => Object.assign(console, orig) };
}

test("식단 사진: 정상", async () => {
  const t = setup();
  const r = await t.call({ image: IMG }, { path: "/api/menu" });
  assert.equal(r.status, 200);
  assert.deepEqual(await json(r), MENU_RAW);
  assert.equal(t.calls.menu, 1);
  assert.equal(t.calls.ai, 0);
  assert.equal(t.store.get(`d:${DAY}:${DEV}`), "1");
  assert.equal(t.store.get(`g:${DAY}`), "1");
});

test("식단 사진: 잘못된 몸통은 bad_input, AI 호출 없음", async () => {
  for (const body of [{}, { image: 5 }, { image: "" }, { image: "a".repeat(4000001) }]) {
    const t = setup();
    const r = await t.call(body, { path: "/api/menu" });
    assert.equal(r.status, 400);
    assert.equal((await json(r)).reason, "bad_input");
    assert.equal(t.calls.menu, 0);
  }
});

test("식단 사진: 4,000,000자는 받는다", async () => {
  const t = setup();
  assert.equal((await t.call({ image: "a".repeat(4000000) }, { path: "/api/menu" })).status, 200);
});

test("식단 사진: 레시피와 같은 하루 한도", async () => {
  const t = setup({ kv: { [`d:${DAY}:${DEV}`]: "10" } });
  const r = await t.call({ image: IMG }, { path: "/api/menu" });
  assert.equal(r.status, 429);
  assert.equal((await json(r)).reason, "device_limit");
  assert.equal(t.calls.menu, 0);
});

test("식단 사진: 식단표가 아니면 not_menu", async () => {
  const t = setup({ menu: async () => ({ ok: false, year: null, month: null, days: [] }) });
  const r = await t.call({ image: IMG }, { path: "/api/menu" });
  assert.equal(r.status, 200);
  assert.deepEqual(await json(r), { ok: false, reason: "not_menu" });
});

test("식단 사진: AI 오류는 upstream, 기록은 코드만", async () => {
  const c = captureLogs();
  let r;
  try { r = await setup({ menu: async () => { throw { code: "upstream" }; } }).call({ image: IMG }, { path: "/api/menu" }); }
  finally { c.restore(); }
  assert.equal(r.status, 502);
  assert.equal((await json(r)).reason, "upstream");
  assert.deepEqual(c.logged, [["menu_error", "upstream"]]);
});

test("식단 사진: OPTIONS와 출처", async () => {
  const t = setup();
  assert.equal((await t.call(null, { path: "/api/menu", method: "OPTIONS" })).status, 204);
  const bad = await t.call({ image: IMG }, { path: "/api/menu", origin: "https://evil.example" });
  assert.equal(bad.status, 403);
  assert.equal(t.calls.menu, 0);
});

test("식단 사진: base64가 아니면 bad_input, 횟수 안 씀", async () => {
  for (const image of ["사진", "abc def", "data:image/jpeg;base64,aGVsbG8=", "a=b"]) {
    const t = setup();
    const r = await t.call({ image }, { path: "/api/menu" });
    assert.equal(r.status, 400, image);
    assert.equal(t.calls.menu, 0);
    assert.equal(t.store.size, 0);
  }
});

test("채널 영상: 목록을 주고 레시피 횟수는 안 쓴다", async () => {
  const t = setup();
  const r = await t.call({ handle: "@요리곰" }, { path: "/api/channel" });
  assert.equal(r.status, 200);
  const b = await json(r);
  assert.equal(b.ok, true);
  assert.equal(b.title, "요리곰");
  assert.equal(b.videos[0].id, ID);
  assert.equal(t.calls.ch, 1);
  assert.equal(t.store.get(`cd:${DAY}:${DEV}`), "1");
  assert.equal(t.store.get(`cg:${DAY}`), "1");
  assert.equal(t.store.get(`d:${DAY}:${DEV}`), undefined);
  assert.equal(r.headers.get("Access-Control-Allow-Origin"), "https://localhost");
});

test("채널 영상: 주소로도 되고, 이상한 입력은 bad_input", async () => {
  const t = setup();
  const ok = await t.call({ handle: "https://www.youtube.com/@1mincook/shorts" }, { path: "/api/channel" });
  assert.equal(ok.status, 200);
  for (const handle of ["", "@a b", "https://example.com/@x", 7, null]) {
    const r = await t.call({ handle }, { path: "/api/channel" });
    assert.equal(r.status, 400, String(handle));
  }
  assert.equal(t.calls.ch, 1);
});

test("채널 영상: 채널 없음 404, 출처·기기 확인, 하루 한도", async () => {
  const none = setup({ channel: async () => { throw { code: "channel_not_found" }; } });
  const r = await none.call({ handle: "@nobody" }, { path: "/api/channel" });
  assert.equal(r.status, 404);
  assert.equal((await json(r)).reason, "channel_not_found");

  const t = setup();
  assert.equal((await t.call({ handle: "@a" }, { path: "/api/channel", origin: "https://evil.example" })).status, 403);
  assert.equal((await t.call({ handle: "@a" }, { path: "/api/channel", device: "" })).status, 400);
  assert.equal(t.calls.ch, 0);

  const full = setup({ kv: { [`cd:${DAY}:${DEV}`]: "40" } });
  const lim = await full.call({ handle: "@a" }, { path: "/api/channel" });
  assert.equal(lim.status, 429);
  assert.equal((await json(lim)).reason, "device_limit");
  assert.equal(full.calls.ch, 0);
});

test("채널 영상: 오류 기록은 코드만", async () => {
  const c = captureLogs();
  let r;
  try { r = await setup({ channel: async () => { throw { code: "upstream" }; } }).call({ handle: "@비밀채널" }, { path: "/api/channel" }); }
  finally { c.restore(); }
  assert.equal(r.status, 502);
  assert.deepEqual(c.logged, [["channel_error", "upstream"]]);
});
