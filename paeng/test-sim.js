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

// 11. 인사철 평가 (Task 2)
const { NPCS } = require('./npcs.js');
ok('NPCS 5명 + 파벌이 sim과 일치', NPCS.length === 5 && NPCS.every(n => n.memo && n.memo.성격 && n.memo.공략법 && n.faction === g.npcs[n.id].faction), JSON.stringify(NPCS.map(n => n.id)));
const T = S.THRESHOLDS;
ok('THRESHOLDS 5개 오름차순', T.length === 5 && T.every((v, i) => i === 0 || v > T[i - 1]));
const ev = (o) => Object.assign(S.newGame(11, 'flatter'), { week: 6 }, o);
// 일만 하는 플레이어는 사원 기준선 미달
let wk = S.newGame(21, 'flatter');
for (let i = 0; i < 6; i++) wk = S.planWeek(wk, A({ work: 5 }));
ok('work만 6주 → score < 사원 기준선', S.score(wk) < T[0], String(S.score(wk)));
// 라이벌 주간 성장 + 결정성
const rv0 = S.newGame(3, 'flatter');
const rv1 = S.planWeek(rv0, A({ rest: 5 }));
ok('planWeek마다 라이벌 성장', rv1.rival.perf > rv0.rival.perf, JSON.stringify(rv1.rival));
ok('rivalScore = perf×vis', Math.abs(S.rivalScore(rv1) - rv1.rival.perf * rv1.rival.vis) < 1e-9);
const rvOrig = JSON.stringify(rv0);
S.rivalWeek(rv0);
ok('rivalWeek 불변', JSON.stringify(rv0) === rvOrig);
// perf 높고 vis 0.1 → 낮은 점수, held
const lowVis = S.evaluate(ev({ perf: 300, vis: 0.1, rival: { perf: 0, vis: 0 } }));
ok('perf 높고 vis 0.1 → held', lowVis.lastEval === 'held' && S.score(ev({ perf: 300, vis: 0.1 })) < T[0] && lowVis.rank === 0 && lowVis.fails === 1 && lowVis.paengRisk === 45, JSON.stringify([lowVis.lastEval, lowVis.fails, lowVis.paengRisk]));
// 기준선 이상이지만 라이벌보다 낮음 → held
const lostRival = S.evaluate(ev({ perf: 200, vis: 1, rival: { perf: 5000, vis: 1 } }));
ok('기준선 이상이어도 라이벌보다 낮으면 held', S.score(ev({ perf: 200, vis: 1 })) >= T[0] && lostRival.lastEval === 'held', lostRival.lastEval);
// 통과
const won = S.evaluate(ev({ perf: 200, vis: 1, fails: 1, rival: { perf: 0, vis: 0 } }));
ok('통과 → promoted, rank+1, fails=0, 다음 시즌 week=1', won.lastEval === 'promoted' && won.rank === 1 && won.fails === 0 && won.week === 1 && won.season === 2 && won.perf < 200 && won.ending === null, JSON.stringify([won.lastEval, won.rank, won.fails, won.week, won.season, won.perf]));
ok('evaluate 불변', (() => { const o = ev({ perf: 200, vis: 1 }); const j = JSON.stringify(o); S.evaluate(o); return JSON.stringify(o) === j; })());
// 연속 2회 탈락 → paeng
const f1 = S.evaluate(ev({ perf: 0, vis: 0.1 }));
ok('1회 탈락은 아직 진행', f1.lastEval === 'held' && f1.ending === null && f1.season === 2 && f1.week === 1);
const f2 = S.evaluate(Object.assign(f1, { week: 6 }));
ok('연속 2회 탈락 → paeng', f2.lastEval === 'paeng' && f2.ending === 'paeng' && f2.fails === 2, JSON.stringify([f2.lastEval, f2.ending, f2.fails]));
// paengRisk 100 → 첫 탈락이어도 paeng
const risky = S.evaluate(ev({ perf: 0, paengRisk: 100 }));
ok('paengRisk 100 → 첫 탈락이어도 paeng', risky.ending === 'paeng' && risky.lastEval === 'paeng' && risky.fails === 1);
// 임원 통과 → ceo
const ceo = S.evaluate(ev({ rank: 4, perf: 5000, vis: 1, rival: { perf: 0, vis: 0 } }));
ok('임원 통과 → ceo', ceo.lastEval === 'ceo' && ceo.ending === 'ceo' && ceo.rank === 5, JSON.stringify([ceo.lastEval, ceo.ending, ceo.rank]));
// reorg
const rg0 = S.newGame(8, 'flatter'); rg0.season = 3; rg0.npcs.kim.like = 60; rg0.npcs.yoon.like = 60;
const rg = S.reorg(rg0);
ok('reorg: weakFaction 기록(A|B)', /^[AB]$/.test(rg.weakFaction), String(rg.weakFaction));
const weakId = ['kim', 'lee', 'park', 'choi', 'yoon'].find(id => rg.npcs[id].faction === rg.weakFaction);
const strongId = ['kim', 'lee', 'park', 'choi', 'yoon'].find(id => rg.npcs[id].faction !== rg.weakFaction);
ok('reorg: 약해진 파벌 호감 효과 절반', S.likeEffect(rg, weakId) === rg.npcs[weakId].like * 0.5 && S.likeEffect(rg, strongId) === rg.npcs[strongId].like);
ok('reorg: 기대던(≥50) 사람이 약해지면 paengRisk +20', rg.paengRisk === rg0.paengRisk + 20, `${rg0.paengRisk} -> ${rg.paengRisk}`);
const rg1 = S.newGame(8, 'flatter'); rg1.season = 3;
ok('reorg: 기대지 않았으면 paengRisk 그대로', S.reorg(rg1).paengRisk === rg1.paengRisk);
const rg2 = S.newGame(8, 'flatter'); rg2.season = 2; rg2.npcs.kim.like = 80;
ok('reorg: season%3≠0 이면 무변화', JSON.stringify(S.reorg(rg2)) === JSON.stringify(rg2));
// score는 약해진 파벌의 호감을 절반만 반영
const sc = S.newGame(8, 'flatter'); sc.vis = 0; sc.npcs.kim.like = 40; sc.npcs.lee.like = 0;
const scA = S.score(sc); sc.weakFaction = 'A';
ok('score: weakFaction 호감 절반 반영', S.score(sc) < scA && S.score(sc) > 0, `${scA} -> ${S.score(sc)}`);
// 시즌 3에서 evaluate가 reorg까지 호출
const ev3 = S.evaluate(ev({ season: 3, perf: 0 }));
ok('evaluate: season 3 끝에 reorg 호출', /^[AB]$/.test(ev3.weakFaction), String(ev3.weakFaction));
ok('결정성: 같은 입력 → 같은 evaluate', JSON.stringify(S.evaluate(ev({ season: 3 }))) === JSON.stringify(S.evaluate(ev({ season: 3 }))));

// ---- 사건 엔진 (Task 3) ----
{
const C = (id, rank, choices, extra) => Object.assign({ id, rank, text: id, choices }, extra || {});
const deckR0 = [C('a', 0, [{ label: 'x', fx: { hp: -5 } }]), C('b', 0, [{ label: 'x', fx: {} }]),
  C('g1', 'any', [{ label: 'x', fx: {} }])];
let es = S.newGame(5, 'flatter');
const d1 = S.drawEvent(es, deckR0);
ok('drawEvent: 직급 덱에서 뽑음', d1 && d1.rank === 0 && ['a', 'b'].includes(d1.id), JSON.stringify(d1));
es = S.resolveEvent(es, d1.id, 0, deckR0);
const d2 = S.drawEvent(es, deckR0);
ok('drawEvent: 이미 쓴 카드는 안 뽑음', d2.id !== d1.id && d2.rank === 0);
es = S.resolveEvent(es, d2.id, 0, deckR0);
const d3 = S.drawEvent(es, deckR0);
ok('덱 소진 → 공용(any) 카드', d3 && d3.id === 'g1' && d3.rank === 'any');
es = S.resolveEvent(es, 'g1', 0, deckR0);
ok('공용도 소진되면 재사용(undefined 아님)', S.drawEvent(es, deckR0).id === 'g1');
ok('기본 deck(EVENTS)로 항상 카드 반환', S.drawEvent(S.newGame(1, 'ally')).id !== undefined);
ok('usedEvents 기록', es.usedEvents.includes('a') && es.usedEvents.includes('b'));
ok('drawEvent는 결정적', S.drawEvent(S.newGame(9, 'flatter'), deckR0).id === S.drawEvent(S.newGame(9, 'flatter'), deckR0).id);

// 즉시 효과 + like + clamp + ending
const deckFx = [C('f', 0, [
  { label: 'a', fx: { hp: -200, perf: 5, vis: 2, gossip: 3, paengRisk: 7, like: { kim: 10, yoon: -300 } } },
  { label: 'b', fx: { ending: 'quit' } }])];
const f0 = S.newGame(1, 'ally');
const f1 = S.resolveEvent(f0, 'f', 0, deckFx);
ok('즉시 fx 적용 + clamp', f1.hp === 0 && f1.vis === 1 && f1.perf === f0.perf + 5 && f1.gossip === f0.gossip + 3 && f1.paengRisk === f0.paengRisk + 7 && f1.npcs.kim.like === f0.npcs.kim.like + 10 && f1.npcs.yoon.like === -100, JSON.stringify(f1));
ok('원본 불변', f0.hp === 90 && !(f0.usedEvents && f0.usedEvents.length));
ok('fx.ending → state.ending', S.resolveEvent(f0, 'f', 1, deckFx).ending === 'quit');
ok('잘못된 cardId/choice → throw', throws(() => S.resolveEvent(f0, 'zz', 0, deckFx)) && throws(() => S.resolveEvent(f0, 'f', 9, deckFx)));

// tag → gossip +15, history 저장
const deckTag = [C('t', 0, [{ label: 'a', fx: {}, tag: 'flatter', history: 'h1' }, { label: 'b', fx: {} }])];
const t1 = S.resolveEvent(S.newGame(1, 'ally'), 't', 0, deckTag);
ok('tag → gossip +15', t1.gossip === S.newGame(1, 'ally').gossip + 15, String(t1.gossip));
ok('history → lastHistory', t1.lastHistory === 'h1');
ok('tag 없으면 gossip 그대로', S.resolveEvent(S.newGame(1, 'ally'), 't', 1, deckTag).gossip === S.newGame(1, 'ally').gossip);

// 지연 효과: later 2주 뒤
const deckLater = [C('l', 0, [{ label: 'a', fx: {}, later: { weeks: 2, fx: { hp: -10, like: { lee: -5 } }, text: '소문이 돌았다' } }])];
let l = S.resolveEvent(S.newGame(1, 'ally'), 'l', 0, deckLater);
ok('later → pending에 절대 만기', l.pending.length === 1 && l.pending[0].dueSeason === 1 && l.pending[0].dueWeek === 3, JSON.stringify(l.pending));
const hp0 = l.hp, lee0 = l.npcs.lee.like;
l = S.tickPending(l);
ok('만기 전엔 미적용', l.hp === hp0 && l.pending.length === 1);
l.week = 3; l = S.tickPending(l);
ok('2주 뒤 적용 + log text + pending 비움', l.hp === hp0 - 10 && l.npcs.lee.like === lee0 - 5 && l.pending.length === 0 && l.log.some(e => e === '소문이 돌았다' || e.text === '소문이 돌았다'), JSON.stringify(l.log));
// 시즌 경계
let lb = S.newGame(1, 'ally'); lb.week = 5;
lb = S.resolveEvent(lb, 'l', 0, deckLater);
ok('시즌 경계: 5주+2 → 다음 시즌 1주', lb.pending[0].dueSeason === 2 && lb.pending[0].dueWeek === 1, JSON.stringify(lb.pending));
const lbH = lb.hp;
let lb2 = S.tickPending(Object.assign(JSON.parse(JSON.stringify(lb)), { week: 6 }));
ok('시즌 경계: 6주엔 미적용', lb2.hp === lbH && lb2.pending.length === 1);
lb2.season = 2; lb2.week = 1; lb2 = S.tickPending(lb2);
ok('시즌 경계: 다음 시즌 1주에 적용', lb2.hp === lbH - 10 && lb2.pending.length === 0);
// 한참 지난 시즌이면 일괄 적용(<=)
let lb3 = S.resolveEvent(Object.assign(S.newGame(1, 'ally'), { week: 5 }), 'l', 0, deckLater);
lb3.season = 4; lb3.week = 1; lb3 = S.tickPending(lb3);
ok('이미 지난 만기도 적용', lb3.pending.length === 0);
// ending 이후 pending 무시
let le = S.resolveEvent(S.newGame(1, 'ally'), 'l', 0, deckLater);
le.ending = 'paeng'; le.week = 6; const leHp = le.hp; le = S.tickPending(le);
ok('ending 이후 pending 무시/비움', le.pending.length === 0 && le.hp === leHp);
// later fx가 ending을 일으키면 이후 pending은 버린다
const deckEnd = [C('e', 0, [{ label: 'a', fx: {}, later: { weeks: 1, fx: { ending: 'paeng' }, text: '팽' } }, { label: 'b', fx: {}, later: { weeks: 1, fx: { hp: -1 }, text: 'z' } }])];
let ee = S.resolveEvent(S.resolveEvent(S.newGame(1, 'ally'), 'e', 0, deckEnd), 'e', 1, deckEnd);
ee.week = 2; ee = S.tickPending(ee);
ok('지연 ending 발생 → pending 비움', ee.ending === 'paeng' && ee.pending.length === 0);

// 폭로
let ex = S.newGame(2, 'ally'); ex.gossip = 60;
const xd = S.drawEvent(ex, deckR0);
ok('gossip≥60 → expose 강제', xd.id === 'expose');
ok('gossip 59 → 폭로 아님', S.drawEvent(Object.assign(S.newGame(2, 'ally'), { gossip: 59 }), deckR0).id !== 'expose');
const xr = S.resolveEvent(ex, 'expose', 0, deckR0);
ok('폭로 해결 → gossip -40', xr.gossip === 20, String(xr.gossip));
{
  const dk = [C('r1', 0, [{ label: 'x', fx: {} }]), C('r2', 0, [{ label: 'x', fx: {} }]),
    C('g1', 'any', [{ label: 'x', fx: {} }]), C('g2', 'any', [{ label: 'x', fx: {} }]), C('g3', 'any', [{ label: 'x', fx: {} }]),
    C('o1', 'any', [{ label: 'x', fx: {} }], { once: true })];
  let q = S.newGame(11, 'ally'), prev = null, rep = false, onceN = 0; const seen = new Set();
  for (let i = 0; i < 40; i++) {
    const c = S.drawEvent(q, dk);
    if (c.id === prev) rep = true;
    if (c.id === 'o1') onceN++;
    seen.add(c.id); prev = c.id;
    q = S.resolveEvent(q, c.id, 0, dk);
  }
  ok('40회 draw/resolve: 연속 중복 없음', !rep);
  ok('once 카드는 한 번만', onceN === 1, String(onceN));
  ok('공용 카드 모두 순환', ['g1', 'g2', 'g3'].every(id => seen.has(id)));
  ok('resolveEvent가 rngState 진행', S.resolveEvent(S.newGame(11, 'ally'), 'r1', 0, dk).rngState !== S.newGame(11, 'ally').rngState);
}
ok('EVENTS: rank0·any·expose 포함', E_ok());
function E_ok() { const E = require('./events.js').EVENTS; return E.some(c => c.rank === 0) && E.some(c => c.rank === 'any') && E.some(c => c.id === 'expose') && E.every(c => c.choices.length >= 1); }
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
