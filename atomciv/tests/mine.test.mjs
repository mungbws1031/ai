// 광부 자동 채굴: 정산 로직 + 휴대폰 화면 테스트
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const PAGE = pathToFileURL(path.join(here, '..', 'index.html')).href;
const PHONE = { width: 390, height: 844 };
const STONE = ['H2', 'H2O', 'O2', 'fire', 'stone_axe', 'charcoal', 'pottery'];
const MIN = 60000, HOUR = 3600000;

let browser, page;
before(async () => { browser = await chromium.launch(); page = await browser.newPage(); await page.goto(PAGE); });
after(async () => { await browser.close(); });
const run = (fn, arg) => page.evaluate(([src, a]) => new Function('A', 'arg', `return (${src})(A, arg);`)(window.AtomCiv, a), [fn.toString(), arg]);

// 저장을 미리 넣은 새 휴대폰 화면. 저장이 없을 때만 넣으므로 새로고침하면 게임이 저장한 값을 쓴다.
// (file:// 에서는 새로고침 때 sessionStorage가 가끔 비어서 표시용으로 쓸 수 없다)
async function phone(save) {
  const ctx = await browser.newContext({ viewport: PHONE, hasTouch: true });
  if (save !== undefined) await ctx.addInitScript(s => { if (!localStorage.getItem('atomciv.v1')) localStorage.setItem('atomciv.v1', s); }, JSON.stringify(save));
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(String(e)));
  p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await p.goto(PAGE);
  return { ctx, p, errors };
}
const stored = p => p.evaluate(() => JSON.parse(localStorage.getItem('atomciv.v1')));

/* ---------- 로직 ---------- */
test('only raw materials the player already used in an invention can be mined', async () => {
  assert.deepEqual(await run(A => A.mineableRaws([])), []);
  assert.deepEqual(await run(A => A.mineableRaws(['fire'])), ['wood', 'flint']);
  assert.deepEqual(await run((A, f) => A.mineableRaws(f), STONE), ['wood', 'flint', 'clay']);
  // 구리광석은 청동기시대가 열려도 구리를 직접 만들기 전엔 못 캔다
  assert.ok(!(await run((A, f) => A.mineableRaws(f), STONE)).includes('copper_ore'));
  assert.ok(await run((A, f) => A.mineableRaws([...f, 'copper']).includes('copper_ore'), STONE));
});

test('every raw material is used by some recipe, so each can be unlocked by playing', async () => {
  const unused = await run(A => Object.keys(A.ITEMS).filter(k => A.ITEMS[k].raw && !A.RECIPES.some(r => r.inputs.includes(k))));
  assert.deepEqual(unused, []);
});

test('loop mining: 10 minutes at level 1 gives 60, and many small settles equal one big settle', async () => {
  const r = await run((A, f) => {
    const mk = () => { const m = A.defaultMine(0); A.hireMiner(m); A.assignMiner(m, 0, 'wood', f); m.village = 2; return m; };
    const one = mk(); A.settleMine(one, 10 * 60000);
    const many = mk(); for (let t = 1000; t <= 10 * 60000; t += 1000) A.settleMine(many, t);
    const odd = mk(); for (let t = 0; t < 10 * 60000;) { t = Math.min(10 * 60000, t + 777); A.settleMine(odd, t); }
    const lvl1 = A.defaultMine(0); A.hireMiner(lvl1); A.assignMiner(lvl1, 0, 'wood', f); A.settleMine(lvl1, 60000);
    return { one: one.store.wood, many: many.store.wood, odd: odd.store.wood, lvl1: lvl1.store.wood };
  }, STONE);
  assert.equal(r.lvl1, 6);                        // 6개/분 × 1분 (경험치 10 전이라 1레벨)
  assert.ok(Math.abs(r.one - r.many) <= 1, JSON.stringify(r));
  assert.ok(Math.abs(r.one - r.odd) <= 1, JSON.stringify(r));
});

test('settling the same moment twice pays nothing the second time', async () => {
  const r = await run((A, f) => {
    const m = A.defaultMine(0); A.hireMiner(m); A.assignMiner(m, 0, 'wood', f);
    const a = A.settleMine(m, 20 * 60000), b = A.settleMine(m, 20 * 60000);
    return [a.gains.wood, b.gains.wood || 0, m.store.wood];
  }, STONE);
  assert.ok(r[0] > 0); assert.equal(r[1], 0); assert.equal(r[2], r[0]);
});

test('clock going backwards pays nothing and later pays only the new time', async () => {
  const r = await run((A, f) => {
    const m = A.defaultMine(10 * 60000); A.hireMiner(m); A.assignMiner(m, 0, 'wood', f);
    const back = A.settleMine(m, 0);                 // 10분 거꾸로
    const fwd = A.settleMine(m, 60000);              // 그 뒤 1분
    return { back, fwd: fwd.gains.wood, tick: m.lastTick };
  }, STONE);
  assert.equal(r.back.reversed, true);
  assert.deepEqual(r.back.gains, {});
  assert.equal(r.fwd, 6);
  assert.equal(r.tick, 60000);
});

test('offline time counts only up to 8 hours', async () => {
  const r = await run((A, f) => {
    const m = A.defaultMine(0); A.hireMiner(m); A.assignMiner(m, 0, 'wood', f); m.village = 6; // 창고 999
    const res = A.settleMine(m, 30 * 3600000);
    return { capped: res.capped, ms: res.ms, cap: A.MINE_OFFLINE_CAP, tick: m.lastTick };
  }, STONE);
  assert.equal(r.capped, true); assert.equal(r.ms, r.cap); assert.equal(r.tick, 30 * HOUR);
});

test('target mode stops exactly at the target, even after a long time away', async () => {
  const r = await run((A, f) => {
    const m = A.defaultMine(0); A.hireMiner(m); A.assignMiner(m, 0, 'clay', f); A.setMinerMode(m, 0, 'target', 25);
    const res = A.settleMine(m, 8 * 3600000);
    const again = A.settleMine(m, 8 * 3600000 + 600000);
    return { clay: m.store.clay, got: m.miners[0].got, running: m.miners[0].running, done: res.done, again: again.gains, st: A.minerStatus(m.miners[0], m) };
  }, STONE);
  assert.equal(r.clay, 25); assert.equal(r.got, 25); assert.equal(r.running, false);
  assert.deepEqual(r.done, ['돌쇠']); assert.deepEqual(r.again, {}); assert.equal(r.st, 'done');
});

test('storage fills up to the village capacity and never past it', async () => {
  const r = await run((A, f) => {
    const m = A.defaultMine(0); A.hireMiner(m); A.assignMiner(m, 0, 'wood', f);
    A.settleMine(m, 3 * 3600000);
    return { wood: m.store.wood, cap: A.VILLAGE_LEVELS[0].cap, st: A.minerStatus(m.miners[0], m) };
  }, STONE);
  assert.equal(r.wood, r.cap); assert.equal(r.st, 'full');
});

test('paused miner mines nothing; resuming continues', async () => {
  const r = await run((A, f) => {
    const m = A.defaultMine(0); A.hireMiner(m); A.assignMiner(m, 0, 'wood', f);
    A.settleMine(m, 60000); A.toggleMiner(m, 0);
    A.settleMine(m, 10 * 60000); const paused = m.store.wood;
    A.toggleMiner(m, 0); A.settleMine(m, 11 * 60000);
    return { paused, after: m.store.wood, st: A.minerStatus(m.miners[0], m) };
  }, STONE);
  assert.equal(r.paused, 6); assert.equal(r.after, 12); assert.equal(r.st, 'run');
});

test('miners level up from experience and get faster', async () => {
  const r = await run((A, f) => {
    const m = A.defaultMine(0); A.hireMiner(m); A.assignMiner(m, 0, 'wood', f); m.village = 6;
    const r1 = A.minerRate(m.miners[0], m);
    const res = A.settleMine(m, 3600000);
    return { lv: [A.minerLevel(0), A.minerLevel(9), A.minerLevel(10), A.minerLevel(40), A.minerLevel(1e9)], r1, r2: A.minerRate(m.miners[0], m), ups: res.levelUps.length };
  }, STONE);
  assert.deepEqual(r.lv, [1, 1, 2, 3, 10]);
  assert.ok(r.r2 > r.r1); assert.ok(r.ups >= 1);
});

test('village development spends stored resources and adds a miner slot', async () => {
  const r = await run(A => {
    const m = A.defaultMine(0);
    const no = A.upgradeVillage(m);
    m.store = { wood: 25, clay: 10 };
    const yes = A.upgradeVillage(m);
    return { no, yes, village: m.village, store: m.store, h1: A.hireMiner(m), h2: A.hireMiner(m), h3: A.hireMiner(m) };
  });
  assert.equal(r.no, false); assert.equal(r.yes, true); assert.equal(r.village, 1);
  assert.deepEqual(r.store, { wood: 5 });
  assert.deepEqual([r.h1, r.h2, r.h3], [true, true, false]);
});

test('cleanMine rejects broken or locked data', async () => {
  const r = await run((A, f) => A.cleanMine({ lastTick: 'x', village: 99, store: { wood: -3, clay: 1e9, gold: 5, H2O: 3 },
    miners: [{ res: 'oil', running: true, xp: -1 }, { res: 'wood', mode: 'target', target: 5, got: 50, running: true }, null, 7, {}, {}] }, f, 123), STONE);
  assert.equal(r.lastTick, 123); assert.equal(r.village, 6);
  assert.deepEqual(r.store, { clay: 999 });
  assert.equal(r.miners.length, 4);
  assert.equal(r.miners[0].res, null); assert.equal(r.miners[0].running, false); assert.equal(r.miners[0].xp, 0);
  assert.equal(r.miners[1].got, 5); assert.equal(r.miners[1].running, false);
});

test('export/import keeps the mine but restarts the clock (no free harvest from re-importing)', async () => {
  const r = await run((A, f) => {
    const s = { found: f, mode: 'normal', placed: {}, mine: { lastTick: Date.now() - 5 * 3600000, village: 1, store: { wood: 40 },
      miners: [{ res: 'wood', mode: 'loop', running: true, xp: 12 }] } };
    const before = Date.now();
    const back = A.importSave(A.exportSave(s));
    const old = A.importSave(JSON.stringify({ app: 'atomciv', version: 1, state: { found: f } }));
    return { store: back.mine.store, miner: back.miners, w: back.mine.miners[0], fresh: back.mine.lastTick >= before, old: old.mine };
  }, STONE);
  assert.deepEqual(r.store, { wood: 40 });
  assert.equal(r.w.res, 'wood'); assert.equal(r.w.running, true); assert.equal(r.w.xp, 12);
  assert.equal(r.fresh, true);
  assert.deepEqual(r.old.miners, []); assert.deepEqual(r.old.store, {});
});

/* ---------- 휴대폰 화면 ---------- */
test('phone: an old save without a mine still loads, then hire a miner, pick wood, stop and restart', async () => {
  const { ctx, p, errors } = await phone({ found: STONE, mode: 'normal', placed: {} });
  await p.click('[data-tab=mine]');
  assert.match(await p.textContent('#panel-title'), /광산/);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), PHONE.width);
  await p.click('#hire-btn');
  await p.click('.miner-card[data-miner="0"] .res-btn[data-res=wood]');
  await p.waitForSelector('.miner-card[data-miner="0"][data-status=run]');
  assert.match(await p.textContent('[data-live=rate]'), /1분에 6개/);
  assert.equal(await p.locator('#mine-badge').isVisible(), true);
  await p.click('[data-run="0"]');
  await p.waitForSelector('.miner-card[data-miner="0"][data-status=paused]');
  assert.match(await p.textContent('[data-live=rate]'), /쉬는 중/);
  assert.equal((await stored(p)).mine.miners[0].running, false);
  await p.click('[data-run="0"]');
  await p.waitForSelector('.miner-card[data-miner="0"][data-status=run]');
  // 예전 진행 상황(도감)도 그대로
  assert.deepEqual((await stored(p)).found, STONE);
  // 위 막대·광부 카드가 화면 밖으로 나가지 않는다
  const right = await p.evaluate(() => Math.max(...[...document.querySelectorAll('#top > *, .miner-card')].map(e => e.getBoundingClientRect().right)));
  assert.ok(right <= PHONE.width, 'right edge ' + right);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('phone: no miner yet means a friendly note and no hiring', async () => {
  const { ctx, p, errors } = await phone({ found: [], mode: 'normal' });
  await p.click('[data-tab=mine]');
  assert.match(await p.textContent('#panel-body'), /직접 발명/);
  assert.equal(await p.isDisabled('#hire-btn'), true);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('offline harvest is paid once on return; reconnecting right away pays nothing more', async () => {
  const save = { found: STONE, mode: 'normal', mine: { lastTick: Date.now() - 2 * HOUR, village: 1, store: {},
    miners: [{ res: 'wood', mode: 'loop', running: true, xp: 0 }, { res: 'clay', mode: 'target', target: 30, running: true }] } };
  const { ctx, p, errors } = await phone(save);
  await p.waitForSelector('#card:not([hidden])');
  const card = await p.textContent('#card-box');
  assert.match(card, /광부들이 일했어/); assert.match(card, /2시간/); assert.match(card, /점토 \+30/);
  const s1 = await stored(p);
  assert.equal(s1.mine.store.clay, 30);                 // 목표량 초과 없음
  assert.equal(s1.mine.store.wood, 100);                // 창고 한도
  await p.click('#card-ok');
  await ctx.close();
  // 연속 재접속: 저장된 값 그대로 다시 열기를 여러 번 해도 같은 시간을 다시 받지 않는다
  // (file:// 크로미움은 바로 새로고침하면 가끔 빈 저장을 읽으므로, 저장 문자열을 그대로 새 페이지에 넣는다)
  let saved = s1, cur;
  for (let i = 0; i < 3; i++) {
    cur = await phone(saved);
    await cur.p.waitForTimeout(300);
    assert.equal(await cur.p.isHidden('#card'), true, 'no second harvest card');
    saved = await stored(cur.p);
    assert.equal(saved.mine.store.clay, 30);
    assert.equal(saved.mine.store.wood, 100);
    assert.equal(saved.mine.last.at, s1.mine.last.at); // 복귀 기록도 새로 생기지 않는다
    errors.push(...cur.errors);
    if (i < 2) await cur.ctx.close();
  }
  const p2 = cur.p;
  await p2.click('[data-tab=mine]');
  assert.match(await p2.textContent('.mine-sum'), /지난 복귀 수확/);
  assert.match(await p2.textContent('.miner-card[data-miner="1"]'), /목표 달성/);
  assert.deepEqual(errors, []);
  await cur.ctx.close();
});

test('coming back from the background settles once, even if the tab is shown twice', async () => {
  const { ctx, p, errors } = await phone({ found: STONE, mode: 'normal', mine: { lastTick: Date.now(), village: 2, store: {},
    miners: [{ res: 'flint', mode: 'loop', running: true }] } });
  const flip = hidden => p.evaluate(h => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
  await flip(true);
  // 백그라운드에 30분 있었던 것처럼: 숨을 때 저장한 정산 시각을 30분 전으로
  await p.evaluate(() => { state.mine.lastTick -= 30 * 60000; saveState(state); });
  await flip(false);
  await p.waitForSelector('#card:not([hidden])');
  assert.match(await p.textContent('#card-box'), /30분/);
  const first = (await stored(p)).mine.store.flint;
  assert.ok(first >= 190 && first <= 200, String(first)); // 6×1.1/분 × 30분 ≈ 198 (창고 200)
  await p.click('#card-ok');
  await flip(true); await flip(false);
  await p.waitForTimeout(200);
  assert.equal(await p.isHidden('#card'), true);
  assert.ok((await stored(p)).mine.store.flint - first <= 1);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('a save from the future (clock went back) gives no harvest and says so', async () => {
  const { ctx, p, errors } = await phone({ found: STONE, mode: 'normal', mine: { lastTick: Date.now() + 3 * HOUR, village: 0, store: { wood: 3 },
    miners: [{ res: 'wood', mode: 'loop', running: true }] } });
  await p.waitForTimeout(300);
  assert.match(await p.textContent('#toast'), /시계가 거꾸로/);
  const s = await stored(p);
  assert.equal(s.mine.store.wood, 3);
  assert.ok(s.mine.lastTick <= Date.now());
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('miner levels up while working and the screen shows the new level', async () => {
  const { ctx, p, errors } = await phone({ found: STONE, mode: 'normal', mine: { lastTick: Date.now(), village: 6, store: {},
    miners: [{ res: 'wood', mode: 'loop', running: true, xp: 9 }] } });
  await p.click('[data-tab=mine]');
  assert.match(await p.textContent('.miner-lv'), /Lv\.1/);
  await p.evaluate(() => { state.mine.lastTick -= 20000; }); // 20초 더 일한 셈
  await p.waitForFunction(() => /Lv\.2/.test(document.querySelector('.miner-lv').textContent), null, { timeout: 4000 });
  assert.match(await p.textContent('#toast'), /레벨 2/);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('village upgrade on the phone spends warehouse stock and unlocks a second miner', async () => {
  const { ctx, p, errors } = await phone({ found: STONE, mode: 'normal', mine: { lastTick: Date.now(), village: 0, store: { wood: 30, clay: 12 }, miners: [{}] } });
  await p.click('[data-tab=mine]');
  assert.equal(await p.locator('#hire-btn').count(), 0);
  await p.click('#village-up');
  await p.waitForSelector('#card:not([hidden])');
  assert.match(await p.textContent('#card-box'), /광부 오두막/);
  await p.click('#card-ok');
  const s = await stored(p);
  assert.equal(s.mine.village, 1);
  assert.deepEqual(s.mine.store, { wood: 10, clay: 2 });
  await p.click('#hire-btn');
  assert.equal(await p.locator('.miner-card').count(), 2);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('lab still works with an empty warehouse: drawer materials are not limited by mining', async () => {
  const { ctx, p, errors } = await phone({ found: STONE, mode: 'normal', mine: { lastTick: Date.now(), village: 0, store: {}, miners: [] } });
  await p.click('[data-tab=lab]');
  await p.click('#drawer [data-item=wood]');
  await p.click('#drawer [data-item=wood]');
  assert.equal(await p.locator('#tray-items > *').count(), 2);
  assert.deepEqual((await stored(p)).mine.store, {});
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('file save includes the mine and loading it back keeps the warehouse', async () => {
  const { ctx, p, errors } = await phone({ found: STONE, mode: 'normal', mine: { lastTick: Date.now(), village: 1, store: { wood: 42 },
    miners: [{ res: 'wood', mode: 'loop', running: false, xp: 50 }] } });
  await p.click('#save-menu');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#save-file')]);
  const text = await (await dl.createReadStream()).toArray().then(c => Buffer.concat(c).toString('utf8'));
  const file = JSON.parse(text);
  assert.equal(file.state.mine.store.wood, 42);
  await p.evaluate(() => { state.mine.store = {}; saveState(state); });
  await p.setInputFiles('#load-file', { name: 'save.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await p.waitForSelector('#card:not([hidden])');
  await p.click('#card-ok');
  const s = await stored(p);
  assert.equal(s.mine.store.wood, 42); assert.equal(s.mine.miners[0].xp, 50);
  assert.deepEqual(errors, []);
  await ctx.close();
});

/* ---------- 코드 리뷰 수정 ---------- */
test('switching a busy loop miner to target mode starts the count from 0 instead of stopping at once', async () => {
  const r = await run((A, f) => {
    const m = A.defaultMine(0); m.village = 2; A.hireMiner(m); A.assignMiner(m, 0, 'wood', f);
    A.settleMine(m, 10 * 60000);              // 계속 캐기로 한참 캠 (창고 200칸이라 아직 안 참)
    const before = m.miners[0].got;
    A.setMinerMode(m, 0, 'target');           // 기본 목표 20
    const w = m.miners[0];
    const after = { running: w.running, got: w.got };
    A.settleMine(m, 11 * 60000);
    return { before, after, gotLater: w.got };
  }, STONE);
  assert.ok(r.before >= 20, JSON.stringify(r));
  assert.deepEqual(r.after, { running: true, got: 0 });
  assert.ok(r.gotLater > 0);
});

// 같은 저장을 나눠 쓰는 두 탭. 저장은 한 번만 넣는다 (새로고침 때 옛 저장을 다시 넣지 않게)
async function twoTabs(save) {
  const ctx = await browser.newContext({ viewport: PHONE });
  // window.deaf를 켜면 그 탭은 storage 이벤트를 못 받는다 (게임보다 먼저 등록해야 막을 수 있다)
  await ctx.addInitScript(() => window.addEventListener('storage', e => { if (window.deaf) e.stopImmediatePropagation(); }));
  const a = await ctx.newPage(); await a.goto(PAGE);
  await a.evaluate(s => localStorage.setItem('atomciv.v1', s), JSON.stringify(save));
  await a.reload();
  const b = await ctx.newPage(); await b.goto(PAGE);
  return { ctx, a, b };
}

test('two tabs: a resource unlocked in one tab keeps its miner assignment in the other tab', async () => {
  const { ctx, a, b } = await twoTabs({ found: STONE, mode: 'normal', mine: { lastTick: Date.now(), village: 2, store: {}, miners: [] } });
  // 탭 A에서 구리를 발명하고 광부에게 구리광석을 맡긴다
  await a.evaluate(() => {
    state.found.push('copper');
    AtomCiv.hireMiner(state.mine); AtomCiv.assignMiner(state.mine, 0, 'copper_ore', state.found);
    state.mine.lastTick = Date.now() + 5000; saveState(state);
  });
  await b.waitForFunction(() => state.mine.miners.length === 1);
  const inB = await b.evaluate(() => ({ res: state.mine.miners[0].res, running: state.mine.miners[0].running, hasCopper: state.found.includes('copper') }));
  assert.deepEqual(inB, { res: 'copper_ore', running: true, hasCopper: true });
  await b.evaluate(() => saveState(state));   // B가 다시 저장해도 배정이 남는다
  assert.equal((await stored(a)).mine.miners[0].res, 'copper_ore');
  await ctx.close();
});

test('two tabs: starting over in one tab is not undone by the other tab saving its old progress', async () => {
  const { ctx, a, b } = await twoTabs({ found: STONE, mode: 'normal', mine: { lastTick: Date.now(), village: 1, store: { wood: 30 },
    miners: [{ res: 'wood', mode: 'loop', running: true, xp: 0 }] } });
  await a.evaluate(() => resetGame());
  await b.waitForLoadState('load');
  await b.waitForTimeout(2500);               // B의 1초 정산과 닫힐 때 저장이 돌 시간
  await b.close();
  await a.waitForTimeout(300);
  const s = await stored(a);
  assert.ok(!s || (s.found.length === 0 && !(s.mine && s.mine.miners.length)), JSON.stringify(s));
  await ctx.close();
});

test('when saving is impossible (private mode), coming back to the tab keeps the progress', async () => {
  const { ctx, p, errors } = await phone({ found: STONE, mode: 'normal', mine: { lastTick: Date.now(), village: 1, store: {},
    miners: [{ res: 'wood', mode: 'loop', running: true, xp: 0 }] } });
  // 저장이 늘 실패하고 읽으면 비어 있는 브라우저처럼 만든다
  await p.evaluate(() => {
    localStorage.removeItem('atomciv.v1');
    Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); };
    window.__sameDoc = true;
  });
  for (const hidden of [true, false, true, false]) {
    await p.evaluate(h => { Object.defineProperty(document, 'hidden', { value: h, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, hidden);
  }
  await p.waitForTimeout(500);
  const r = await p.evaluate(() => ({ same: window.__sameDoc === true, found: state.found.length, miners: state.mine.miners.length }));
  assert.deepEqual(r, { same: true, found: STONE.length, miners: 1 });
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('two tabs: a building placed and a hint used in one tab survive the other tab auto-saving', async () => {
  const { ctx, a, b } = await twoTabs({ found: STONE, mode: 'hard', mine: { lastTick: Date.now(), village: 1, store: {},
    miners: [{ res: 'wood', mode: 'loop', running: true, xp: 0 }] } });
  // B에서 건물을 놓고 힌트를 쓴 직후, A가 그걸 받기 전에 옛 상태로 1초 정산 저장을 한 상황
  const oldA = await a.evaluate(() => JSON.stringify(state));
  await b.evaluate(() => { state.placed = { ...state.placed, hut: [1, 0] }; state.hintUsed = { fire: 2 }; saveState(state); });
  await a.evaluate(s => { const o = JSON.parse(s); o.mine.lastTick = Date.now(); localStorage.setItem('atomciv.v1', JSON.stringify(o)); }, oldA);
  await b.waitForTimeout(500);
  const inB = await b.evaluate(() => ({ placed: state.placed.hut, hint: state.hintUsed.fire }));
  assert.deepEqual(inB, { placed: [1, 0], hint: 2 });
  await a.waitForFunction(() => state.placed.hut && state.hintUsed && state.hintUsed.fire === 2);
  const s = await stored(a);
  assert.deepEqual(s.placed.hut, [1, 0]); assert.equal(s.hintUsed.fire, 2);
  await ctx.close();
});

/* ---------- 몇 번째 게임인지(gameNo) ---------- */
const saveFile = found => ({ name: 'save.json', mimeType: 'application/json',
  buffer: Buffer.from(JSON.stringify({ app: 'atomciv', version: 1, state: { found, mode: 'normal' } })) });
async function loadFile(p, found) { await p.click('#save-menu'); await p.setInputFiles('#load-file', saveFile(found)); await p.waitForSelector('#card:not([hidden])'); }
const foundOf = p => p.evaluate(() => state.found);
const WORKING = { lastTick: 0, village: 1, store: {}, miners: [{ res: 'wood', mode: 'loop', running: true, xp: 0 }] };
// 멈춰 있어서 storage 이벤트를 못 받는 탭을 흉내 낸다
const deafen = p => p.evaluate(() => { window.deaf = true; });

test('two tabs: the same discoveries in a different order do not make the tabs save forever', async () => {
  const { ctx, a, b } = await twoTabs({ found: ['H2', 'H2O', 'O2'], mode: 'normal', placed: { hut: [1, 0], farm: [2, 0] } });
  for (const p of [a, b]) await p.evaluate(() => { window.saves = 0; const o = Storage.prototype.setItem; Storage.prototype.setItem = function (...x) { window.saves++; return o.apply(this, x); }; });
  await a.evaluate(() => { state.found = ['O2', 'H2', 'H2O']; state.placed = { farm: [2, 0], hut: [1, 0] }; saveState(state); });
  await a.waitForTimeout(1000);
  const n = await a.evaluate(() => window.saves) + await b.evaluate(() => window.saves);
  assert.ok(n < 10, `저장 ${n}번`);
  await ctx.close();
});

test('two tabs: loading a save file replaces the progress in both tabs', async () => {
  const { ctx, a, b } = await twoTabs({ found: STONE, mode: 'normal', mine: { ...WORKING, lastTick: Date.now() } });
  await loadFile(a, ['H2']);
  await b.waitForTimeout(2500);
  assert.deepEqual(await foundOf(a), ['H2']);
  assert.deepEqual(await foundOf(b), ['H2']);
  assert.deepEqual((await stored(a)).found, ['H2']);
  await ctx.close();
});

for (const [name, back] of [['returning to it', () => comeBack()], ['its own timer saving first', () => { state.mine.lastTick -= 60000; settleNow(); }], ['closing it', () => leavePage()]]) {
  test(`a tab that slept through a reset does not bring the old progress back: ${name}`, async () => {
    const { ctx, a, b } = await twoTabs({ found: STONE, mode: 'normal', mine: { ...WORKING, lastTick: Date.now() } });
    await deafen(b); await deafen(a);
    await a.evaluate(() => resetGame());
    await b.evaluate(back);
    await b.waitForTimeout(1500);
    assert.deepEqual((await stored(a)).found, []);
    assert.deepEqual(await foundOf(b), []);
    await ctx.close();
  });
}

test('reloading right after starting over still asks for the difficulty; after choosing it does not', async () => {
  const { ctx, a } = await twoTabs({ found: STONE, mode: 'normal' });
  await a.evaluate(() => resetGame());
  await a.reload();
  assert.equal(await a.locator('#mode-pick').isVisible(), true);
  await a.click('#mode-pick .mode-btn');
  await a.reload();
  assert.equal(await a.locator('#mode-pick').isVisible(), false);
  await ctx.close();
});

test('an idle first-run tab does not wipe the game started in another tab', async () => {
  const ctx = await browser.newContext({ viewport: PHONE });
  const a = await ctx.newPage(); await a.goto(PAGE);
  const b = await ctx.newPage(); await b.goto(PAGE);
  await a.click('#mode-pick .mode-btn');
  await a.evaluate(() => discover('H2'));
  await b.waitForTimeout(500);
  await b.click('#mode-pick .mode-btn');
  await a.waitForTimeout(500);
  assert.deepEqual((await stored(a)).found, ['H2']);
  assert.deepEqual(await foundOf(b), ['H2']);
  await ctx.close();
});
