// node paeng/test-sim.js — 팽 당하지 마: 상태·주간 계획(sim.js 핵심) 테스트
const S = require('./sim.js');
let pass = 0, fail = 0;
const ok = (name, cond, info = '') => { cond ? pass++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : '  ' + info}`); };
const A = (o) => Object.assign({ work: 0, pitch: 0, boss: 0, peers: 0, intel: 0, rest: 0 }, o);
const throws = (f) => { try { f(); return false; } catch (e) { return true; } };
const avgPeers = (s) => (s.npcs.lee.like + s.npcs.choi.like + s.npcs.park.like) / 3;

// 1. 초기 상태
const g = S.newGame(42, 'flatter');
ok('newGame 기본값', g.week === 1 && g.season === 1 && g.rank === 0 && g.ending === null && g.fails === 0 && Array.isArray(g.pending) && Array.isArray(g.log) && Array.isArray(g.history), JSON.stringify(g));
ok('NPC 5명 + 파벌 A|B', ['kim', 'park', 'lee', 'choi', 'yoon'].every(id => g.npcs[id] && /^[AB]$/.test(g.npcs[id].faction) && typeof g.npcs[id].like === 'number'));
ok('rival 존재', g.rival && typeof g.rival.perf === 'number' && typeof g.rival.vis === 'number');
ok('알 수 없는 trait → throw', throws(() => S.newGame(1, 'nope')));

// 2. 합이 5가 아니면 throw
ok('합 4 → throw', throws(() => S.planWeek(g, A({ work: 4 }))));
ok('합 6 → throw', throws(() => S.planWeek(g, A({ work: 3, pitch: 3 }))));
ok('음수 슬롯 → throw', throws(() => S.planWeek(g, A({ work: 6, rest: -1 }))));
ok('알 수 없는 키 → throw', throws(() => S.planWeek(g, Object.assign(A({ work: 5 }), { dance: 1 }))));

// 3. work:5 한 주
const w = S.planWeek(g, A({ work: 5 }));
ok('work:5 → perf 증가', w.perf > g.perf, `${g.perf} -> ${w.perf}`);
ok('work:5 → vis 감소 또는 그대로', w.vis <= g.vis, `${g.vis} -> ${w.vis}`);
ok('work:5 → hp 감소', w.hp < g.hp, `${g.hp} -> ${w.hp}`);
ok('주 진행·기록', w.week === 2 && w.history.length === 1 && w.history[0].rank === 0 && w.history[0].alloc.work === 5);
ok('불변 복사본(원본 안 바뀜)', g.week === 1 && g.perf === 0 && g.history.length === 0 && w !== g);

// 4. 일만 하면 vis는 0.2 이하로 수렴
let s = S.newGame(7, 'flatter');
for (let i = 0; i < 5; i++) s = S.planWeek(s, A({ work: 5 }));
ok('work만 5주 → vis ≤ 0.2', s.vis <= 0.2 + 1e-9, String(s.vis));

// 5. pitch 1칸당 vis +0.08 (그 주 -0.05 포함)
const p1 = S.planWeek(S.newGame(7, 'flatter'), A({ pitch: 1, work: 4 }));
ok('pitch 1칸: vis 변화 = +0.08 -0.05', Math.abs(p1.vis - (S.newGame(7, 'flatter').vis + 0.03)) < 1e-9, String(p1.vis));

// 6. pitch:5 세 주 → 동료 평균 호감 감소
s = S.newGame(3, 'flatter');
const before = avgPeers(s);
for (let i = 0; i < 3; i++) s = S.planWeek(s, A({ pitch: 5 }));
ok('pitch:5 ×3주 → 동료 평균 호감 감소', avgPeers(s) < before, `${before} -> ${avgPeers(s)}`);

// 7. boss / peers 호감 + (상사는 bossOf)
ok('bossOf 사원 → kim', S.bossOf(g) === 'kim');
const r1 = Object.assign(S.newGame(1, 'flatter'), { rank: 1 });
ok('bossOf 대리 → kim', S.bossOf(r1) === 'kim');
for (const [rk, who] of [[2, 'yoon'], [3, 'yoon'], [4, 'yoon']]) ok(`bossOf rank ${rk} → ${who}`, S.bossOf(Object.assign(S.newGame(1, 'flatter'), { rank: rk })) === who);
const b = S.planWeek(g, A({ boss: 5 }));
ok('boss:5 → 상사(kim) 호감 증가, 다른 사람은 그대로', b.npcs.kim.like > g.npcs.kim.like && b.npcs.yoon.like === g.npcs.yoon.like);
const b2 = S.planWeek(Object.assign(S.newGame(1, 'flatter'), { rank: 3 }), A({ boss: 5 }));
ok('팀장은 boss가 yoon', b2.npcs.yoon.like > 0 && b2.npcs.kim.like === S.newGame(1, 'flatter').npcs.kim.like);
const pe = S.planWeek(g, A({ peers: 5 }));
ok('peers:5 → lee·choi 호감 증가(상사 kim 제외), park/yoon 제외', pe.npcs.lee.like > g.npcs.lee.like && pe.npcs.choi.like > g.npcs.choi.like && pe.npcs.kim.like === g.npcs.kim.like && pe.npcs.park.like === g.npcs.park.like && pe.npcs.yoon.like === g.npcs.yoon.like);
const pe3 = S.planWeek(Object.assign(S.newGame(1, 'flatter'), { rank: 2 }), A({ peers: 5 }));
ok('rank≥2 peers → kim 호감 증가', pe3.npcs.kim.like > 0);
const it = S.planWeek(g, A({ intel: 5 }));
ok('intel:5 → gossip 증가', it.gossip > g.gossip);

// 8. 클램프
let h = Object.assign(S.newGame(5, 'flatter'), { hp: 100 });
h = S.planWeek(h, A({ rest: 5 }));
ok('rest:5 → hp ≤ 100', h.hp <= 100 && h.hp === 100, String(h.hp));
let low = Object.assign(S.newGame(5, 'flatter'), { hp: 3 });
low = S.planWeek(low, A({ work: 5 }));
ok('hp:3 work:5 → hp ≥ 0', low.hp >= 0, String(low.hp));
let hot = S.newGame(5, 'flatter'); hot.npcs.kim.like = 99; hot.vis = 0.99;
hot = S.planWeek(Object.assign(hot, { rank: 0 }), A({ boss: 3, pitch: 2 }));
ok('like ≤ 100, vis ≤ 1', hot.npcs.kim.like <= 100 && hot.vis <= 1, `${hot.npcs.kim.like} ${hot.vis}`);
let cold = S.newGame(5, 'flatter'); cold.npcs.lee.like = -99;
cold = S.planWeek(cold, A({ pitch: 5 }));
ok('like ≥ -100', cold.npcs.lee.like >= -100, String(cold.npcs.lee.like));
const wild = S.clamp(Object.assign(S.newGame(1, 'ally'), { hp: 500, vis: -3, paengRisk: 999, gossip: -4, perf: -2 }));
ok('clamp: hp/vis/paengRisk/gossip/perf', wild.hp === 100 && wild.vis === 0 && wild.paengRisk === 100 && wild.gossip === 0 && wild.perf === 0, JSON.stringify(wild));
const wild2 = S.clamp(Object.assign(S.newGame(1, 'ally'), { hp: -9, paengRisk: -9 }));
ok('clamp 하한', wild2.hp === 0 && wild2.paengRisk === 0);
let rv = S.newGame(1, 'ally'); rv.npcs.park.like = 500; rv.npcs.kim.like = -500; rv.rival.vis = 5;
rv = S.clamp(rv);
ok('clamp: npc like, rival.vis', rv.npcs.park.like === 100 && rv.npcs.kim.like === -100 && rv.rival.vis === 1);

// 9. 결정성 / rng
const run = (seed) => { let x = S.newGame(seed, 'appeal'); for (let i = 0; i < 4; i++) x = S.planWeek(x, A({ work: 2, pitch: 1, boss: 1, intel: 1 })); return JSON.stringify(x); };
ok('같은 seed·같은 입력 → 같은 State', run(99) === run(99));
const x1 = S.newGame(5, 'flatter'), x2 = S.newGame(5, 'flatter');
const seq1 = [S.rng(x1), S.rng(x1), S.rng(x1)], seq2 = [S.rng(x2), S.rng(x2), S.rng(x2)];
ok('rng: [0,1), 결정적, rngState 진행', seq1.every(v => v >= 0 && v < 1) && seq1.join() === seq2.join() && x1.rngState !== S.newGame(5, 'flatter').rngState);
ok('rng: 다른 seed → 다른 수열', S.rng(S.newGame(1, 'flatter')) !== S.rng(S.newGame(2, 'flatter')));

// 10. trait 차이
const tr = ['flatter', 'appeal', 'network', 'ally'].map(t => JSON.stringify(S.newGame(1, t)));
ok('trait마다 초기 상태가 다름', new Set(tr).size === 4);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
