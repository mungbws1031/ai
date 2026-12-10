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
ok('intel:5 → gossip 그대로(정보 수집은 뒷말을 늘리지 않는다)', it.gossip === g.gossip);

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
const CORE5 = ['kim', 'park', 'lee', 'choi', 'yoon'];
ok('핵심 NPC 5명: 메모 + 파벌이 sim과 일치', CORE5.every(id => { const n = NPCS.find(x => x.id === id); return n && n.memo && n.memo.성격 && n.memo.공략법 && n.faction === g.npcs[n.id].faction; }), JSON.stringify(NPCS.map(n => n.id)));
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
ok('rivalScore = perf×vis + 박대리 세력', Math.abs(S.rivalScore(rv1) - (rv1.rival.perf * rv1.rival.vis + S.power(rv1, 'rival'))) < 1e-9);
const rvOrig = JSON.stringify(rv0);
S.rivalWeek(rv0);
ok('rivalWeek 불변', JSON.stringify(rv0) === rvOrig);
// 탈락 누적 규칙(held → paeng)은 MAX_FAILS=2로 놓고 검사한다(출시 계수도 2 — Task 5b)
const withMax2 = (f) => { const m = S.E.MAX_FAILS; S.E.MAX_FAILS = 2; try { return f(); } finally { S.E.MAX_FAILS = m; } };
// perf 높고 vis 0.1 → 낮은 점수, held
const lowVis = withMax2(() => S.evaluate(ev({ perf: 300, vis: 0.1, rival: { perf: 0, vis: 0 } })));
ok('perf 높고 vis 0.1 → held', lowVis.lastEval === 'held' && S.score(ev({ perf: 300, vis: 0.1 })) < T[0] && lowVis.rank === 0 && lowVis.fails === 1 && lowVis.paengRisk === 45, JSON.stringify([lowVis.lastEval, lowVis.fails, lowVis.paengRisk]));
// 기준선 이상이지만 라이벌보다 낮음 → held
const lostRival = withMax2(() => S.evaluate(ev({ perf: 200, vis: 1, rival: { perf: 5000, vis: 1 } })));
ok('기준선 이상이어도 라이벌보다 낮으면 held', S.score(ev({ perf: 200, vis: 1 })) >= T[0] && lostRival.lastEval === 'held', lostRival.lastEval);
// 통과
const won = S.evaluate(ev({ perf: 200, vis: 1, fails: 1, rival: { perf: 0, vis: 0 } }));
ok('통과 → promoted, rank+1, fails=0, 다음 시즌 week=1', won.lastEval === 'promoted' && won.rank === 1 && won.fails === 0 && won.week === 1 && won.season === 2 && won.perf < 200 && won.ending === null, JSON.stringify([won.lastEval, won.rank, won.fails, won.week, won.season, won.perf]));
ok('evaluate 불변', (() => { const o = ev({ perf: 200, vis: 1 }); const j = JSON.stringify(o); S.evaluate(o); return JSON.stringify(o) === j; })());
// 연속 2회 탈락 → paeng
const f1 = withMax2(() => S.evaluate(ev({ perf: 0, vis: 0.1 })));
ok('1회 탈락은 아직 진행', f1.lastEval === 'held' && f1.ending === null && f1.season === 2 && f1.week === 1);
const f2 = withMax2(() => S.evaluate(Object.assign(f1, { week: 6 })));
ok('연속 2회 탈락 → paeng', f2.lastEval === 'paeng' && f2.ending === 'paeng' && f2.fails === 2, JSON.stringify([f2.lastEval, f2.ending, f2.fails]));
// Task 5b: 세력 층이 생겨 출시 계수를 두 번 기회(MAX_FAILS=2)로 복원
const one = S.evaluate(ev({ perf: 0, vis: 0.1 }));
const two = S.evaluate(Object.assign(one, { week: 6 }));
ok(`출시 계수 MAX_FAILS=${S.E.MAX_FAILS}: 첫 탈락 held, 연속 두 번째 → paeng`, S.E.MAX_FAILS === 2 && one.lastEval === 'held' && !one.ending && two.ending === 'paeng', JSON.stringify([one.lastEval, two.lastEval]));
// paengRisk 100 → 첫 탈락이어도 paeng
const risky = S.evaluate(ev({ perf: 0, paengRisk: 100 }));
ok('paengRisk 100 → 첫 탈락이어도 paeng', risky.ending === 'paeng' && risky.lastEval === 'paeng' && risky.fails === 1);
// 임원 통과 → ceo
const ceoBase = ev({ rank: 4, perf: 5000, vis: 1, rival: { perf: 0, vis: 0 } });
for (const id of ['kang', 'ryu', 'hong', 'baek', 'nam', 'lim', 'jo', 'shin']) { ceoBase.npcs[id].side = 'me'; ceoBase.npcs[id].loyalty = 80; }
const ceo = S.evaluate(ceoBase);
ok('임원 통과 → ceo', ceo.lastEval === 'ceo' && ceo.ending === 'ceo' && ceo.rank === 5, JSON.stringify([ceo.lastEval, ceo.ending, ceo.rank]));
// reorg
const rg0 = S.newGame(8, 'flatter'); rg0.season = 3; rg0.npcs.kim.like = 60; rg0.npcs.yoon.like = 60;
const rg = S.reorg(rg0);
ok('reorg: weakFaction 기록(A|B)', /^[AB]$/.test(rg.weakFaction), String(rg.weakFaction));
const weakId = ['kim', 'lee', 'park', 'choi', 'yoon'].find(id => rg.npcs[id].faction === rg.weakFaction);
const strongId = ['kim', 'lee', 'park', 'choi', 'yoon'].find(id => rg.npcs[id].faction !== rg.weakFaction);
ok('reorg: 약해진 파벌 호감 효과 × WEAK_FACTOR', S.likeEffect(rg, weakId) === rg.npcs[weakId].like * S.E.WEAK_FACTOR && S.likeEffect(rg, strongId) === rg.npcs[strongId].like);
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
const ev3 = S.evaluate(ev({ season: 3, perf: 500, vis: 1, rival: { perf: 0, vis: 0 } }));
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

// ---- Task 4: 주간 루프·엔딩·저장 ----
{
  const noop = () => 0;
  const C = (id, rank, choices) => ({ id, rank, text: id, choices });
  const rest = A({ rest: 5 });
  // 기본 한 주: 달력은 정확히 한 번 진행
  let a0 = S.newGame(21, 'ally');
  const a1 = S.advance(a0, rest, noop);
  ok('advance: week 1→2 정확히 한 번', a1.week === 2 && a1.season === 1 && a0.week === 1, `${a1.week}`);
  ok('advance: 사건이 사용 기록됨', a1.usedEvents.length === 1 && a1.log.length >= 1);
  // 6주 → 평가 후 다음 시즌 또는 held
  let a = S.newGame(21, 'ally');
  for (let i = 0; i < 6; i++) a = S.advance(a, rest, noop);
  ok('advance ×6 → 시즌 평가(season 2, week 1) 또는 엔딩', (a.season === 2 && a.week === 1 && !a.ending) || a.ending, `${a.season}/${a.week}/${a.ending}`);
  ok('시즌 시작 checkpoint 갱신', a.ending || (a.checkpoint && a.checkpoint.season === 2 && a.checkpoint.week === 1 && !a.checkpoint.checkpoint));
  // 번아웃
  const dying = Object.assign(S.newGame(5, 'flatter'), { hp: 3 });
  const bo = S.advance(dying, A({ work: 5 }), noop);
  ok('hp 0 → burnout, 주 진행 없음', bo.ending === 'burnout' && bo.week === 1 && bo.hp === 0, JSON.stringify([bo.ending, bo.week, bo.hp]));
  ok('ending 있으면 advance는 그대로', S.advance(bo, rest, noop).week === bo.week && S.advance(bo, rest, noop).ending === 'burnout');
  // 6주차 평가 연결: 점수 충분하면 승진
  let pr = Object.assign(S.newGame(8, 'ally'), { week: 6, perf: 500, vis: 1 });
  const pro = S.advance(pr, rest, noop);
  ok('6주차 + 점수 충분 → 승진 후 새 시즌', pro.rank === 1 && pro.season === 2 && pro.week === 1 && pro.checkpoint.rank === 1);
  // 연속 탈락 → paeng
  let lose = Object.assign(S.newGame(8, 'ally'), { week: 6, fails: 1 });
  ok('6주차 + 탈락 2회 → paeng', S.advance(lose, rest, noop).ending === 'paeng');
  // pending이 advance 중 만기 처리
  const dk = [C('p1', 'any', [{ label: 'x', fx: {}, later: { weeks: 1, fx: { perf: 7 }, text: 'later' } }], { once: true }), C('f1', 'any', [{ label: 'x', fx: {} }])];
  let pp = S.advance(S.newGame(3, 'ally'), rest, noop, dk);
  ok('later 지연 효과 등록', pp.pending.length === 1 && pp.perf === 0);
  pp = S.advance(pp, rest, noop, dk);
  ok('다음 주 advance에서 만기 적용', pp.pending.length === 0 && pp.perf === 7, `${pp.perf} ${pp.pending.length}`);
  // 2인자 엔딩: shadow 카드
  const sh = [C('shadow', 4, [{ label: '수락', fx: { ending: 'second' } }, { label: '거절', fx: {} }])];
  const at4 = Object.assign(S.newGame(4, 'ally'), { rank: 4, week: 3 });
  const sec = S.advance(at4, rest, () => 0, sh);
  ok('shadow 수락 → second, 주 진행 없음', sec.ending === 'second' && sec.week === 3, JSON.stringify([sec.ending, sec.week]));
  const dec = S.advance(at4, rest, () => 1, sh);
  ok('shadow 거절 → 계속', !dec.ending && dec.week === 4);
  // canQuit / quit
  const base = Object.assign(S.newGame(1, 'ally'), { rank: 2, perf: 100 });
  for (const id of Object.keys(base.npcs)) base.npcs[id].like = 40;
  ok('canQuit: 조건 충족', S.canQuit(base) === true);
  ok('canQuit: 직급 부족', S.canQuit(Object.assign(S.clamp(base), { rank: 1 })) === false);
  ok('canQuit: perf 부족', S.canQuit(Object.assign(S.clamp(base), { perf: 5 })) === false);
  const lowLike = S.clamp(base); for (const id of Object.keys(lowLike.npcs)) lowLike.npcs[id].like = 10;
  ok('canQuit: 평균 호감 부족', S.canQuit(lowLike) === false);
  ok('canQuit: 이미 엔딩', S.canQuit(Object.assign(S.clamp(base), { ending: 'paeng' })) === false);
  const q = S.quit(base);
  ok('quit → fanli, 원본 불변', q.ending === 'fanli' && base.ending === null);
  ok('quit 불가 상태 → throw', throws(() => S.quit(S.newGame(1, 'ally'))));
  // 체크포인트·재시도
  ok('newGame에 checkpoint', S.newGame(9, 'ally').checkpoint && !S.newGame(9, 'ally').checkpoint.checkpoint);
  let rs = S.newGame(30, 'ally');
  for (let i = 0; i < 6 && !rs.ending; i++) rs = S.advance(rs, rest, noop);
  let mid = rs;
  if (!mid.ending) { mid = S.advance(mid, A({ work: 5 }), noop); mid = Object.assign(S.clamp(mid), { ending: 'paeng' }); }
  const re = S.retrySeason(mid);
  ok('retrySeason: 시즌 시작으로 복원·ending 해제', re.ending === null && re.week === 1 && re.season === mid.checkpoint.season && re.hp === mid.checkpoint.hp && re.checkpoint && re.checkpoint.season === re.season, JSON.stringify([re.ending, re.week, re.season]));
  const fcp = Object.assign(S.newGame(2, 'ally'), { ending: 'paeng' }); fcp.checkpoint = Object.assign(S.clamp(S.newGame(2, 'ally')), { fails: 1, paengRisk: 90 });
  const fr = S.retrySeason(fcp);
  ok('retrySeason: 공정한 재도전(fails 0, paengRisk ≤ 50)', fr.fails === 0 && fr.paengRisk === 50 && fr.ending === null, JSON.stringify([fr.fails, fr.paengRisk]));
  ok('retrySeason: checkpoint 없으면 null', S.retrySeason(Object.assign(S.newGame(1, 'ally'), { checkpoint: undefined })) === null);
  // 직렬화
  const sz = S.serialize(mid);
  const pj = JSON.parse(sz);
  ok('serialize: v:2 + checkpoint 포함', pj.v === 2 && pj.checkpoint && pj.season === mid.season);
  const dz = S.deserialize(sz);
  ok('deserialize 왕복', dz && dz.season === mid.season && dz.hp === mid.hp && dz.checkpoint.season === mid.checkpoint.season && dz.v === undefined);
  ok("deserialize('garbage') → null", S.deserialize('garbage') === null);
  ok("deserialize('{\"v\":0}') → null", S.deserialize('{"v":0}') === null);
  ok('deserialize: 필수 필드 누락 → null', S.deserialize('{"v":2,"week":1}') === null);
  ok('deserialize: null/비문자열 → null', S.deserialize(null) === null && S.deserialize(undefined) === null && S.deserialize('null') === null);
  // 저장소
  const mem = () => { const d = {}; return { getItem: k => (k in d ? d[k] : null), setItem: (k, v) => { d[k] = String(v); }, d }; };
  const bad = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  const st = mem();
  ok('saveGame → true, 키 paeng.save.v2', S.saveGame(mid, st) === true && typeof st.d['paeng.save.v2'] === 'string');
  const ld = S.loadGame(st);
  ok('loadGame 왕복', ld && ld.season === mid.season);
  ok('loadGame 빈 저장소 → null', S.loadGame(mem()) === null);
  ok('loadGame 깨진 데이터 → null', S.loadGame({ getItem: () => 'garbage' }) === null);
  ok('saveGame/loadGame: 예외 저장소 안전', S.saveGame(mid, bad) === false && S.loadGame(bad) === null);
  ok('loadMeta 기본값', JSON.stringify(S.loadMeta(mem())) === JSON.stringify({ bestRank: 0, endings: [] }));
  ok('saveMeta/loadMeta 왕복, 키 paeng.meta.v1', (() => { const m = mem(); S.saveMeta({ bestRank: 3, endings: ['paeng'] }, m); const r = S.loadMeta(m); return 'paeng.meta.v1' in m.d && r.bestRank === 3 && r.endings[0] === 'paeng'; })());
  ok('loadMeta 예외/깨진 데이터 → 기본값', S.loadMeta(bad).bestRank === 0 && S.loadMeta({ getItem: () => '{x' }).endings.length === 0 && S.saveMeta({ bestRank: 1, endings: [] }, bad) === false);
}

// ---- Task 4 보완: 사건 뒤 번아웃, deserialize NPC 검증 ----
{
  const C = (id, rank, choices) => ({ id, rank, text: id, choices });
  const hurt = [C('hurt', 'any', [{ label: 'x', fx: { hp: -50 } }])];
  const weak = Object.assign(S.newGame(5, 'ally'), { hp: 20 });
  const hb = S.advance(weak, A({ rest: 1, boss: 4 }), () => 0, hurt);
  ok('사건 효과로 hp 0 → burnout, 주 진행 없음', hb.ending === 'burnout' && hb.hp === 0 && hb.week === 1, JSON.stringify([hb.ending, hb.hp, hb.week]));
  const lateHurt = [C('lh', 'any', [{ label: 'x', fx: {}, later: { weeks: 1, fx: { hp: -100 }, text: '몸살' } }])];
  let lb = S.advance(S.newGame(5, 'ally'), A({ rest: 5 }), () => 0, lateHurt);
  ok('지연 효과 전엔 진행', !lb.ending && lb.week === 2 && lb.pending.length === 1);
  lb = S.advance(lb, A({ rest: 5 }), () => 0, lateHurt);
  ok('지연 효과로 hp 0 → burnout', lb.ending === 'burnout' && lb.hp === 0 && lb.week === 2, JSON.stringify([lb.ending, lb.hp, lb.week]));
  const full = S.serialize(S.newGame(1, 'ally'));
  ok('deserialize: NPC 5명 모두 있으면 로드', S.deserialize(full) !== null);
  for (const id of ['kim', 'park', 'lee', 'choi', 'yoon']) {
    const o = JSON.parse(full); delete o.npcs[id];
    ok(`deserialize: npcs.${id} 누락 → null`, S.deserialize(JSON.stringify(o)) === null);
  }
  const o2 = JSON.parse(full); o2.npcs = {};
  ok('deserialize: npcs {} → null', S.deserialize(JSON.stringify(o2)) === null);
  const o3 = JSON.parse(full); o3.npcs.kim = { faction: 'A' };
  ok('deserialize: NPC like 숫자 아님 → null', S.deserialize(JSON.stringify(o3)) === null);
}

// ---- Task 5: 밸런스 시뮬레이션 (시드 1~100) ----
{
  const C = (id, rank, choices) => ({ id, rank, text: id, choices });
  const P = require('./strategies.js');
  const t0 = Date.now();
  const dist = (st, onCard) => {
    const d = {};
    for (let seed = 1; seed <= 100; seed++) {
      const strat = onCard ? Object.assign({}, st, { choose: (c, s) => { onCard(c); return st.choose(c, s); } }) : st;
      const e = P.playOut(seed, strat);
      d[e] = (d[e] || 0) + 1;
    }
    return d;
  };
  ok('STRATEGIES: grinder·balanced·flatter', ['grinder', 'balanced', 'flatter'].every(k => P.STRATEGIES[k] && P.STRATEGIES[k].alloc && typeof P.STRATEGIES[k].choose === 'function'));
  ok('grinder: alloc {work:5}, 항상 0번', P.STRATEGIES.grinder.alloc.work === 5 && P.STRATEGIES.grinder.choose({ choices: [{}, {}] }) === 0);
  const bal = P.STRATEGIES.balanced;
  const ba = bal.alloc(S.newGame(1, 'appeal'));
  ok('balanced: 업무2·어필1·상사1·등용1(대상 지정)', ba.work === 2 && ba.pitch === 1 && ba.boss === 1 && ba.recruit === 1 && typeof ba.target === 'string', JSON.stringify(ba));
  const tired = bal.alloc(Object.assign(S.newGame(1, 'appeal'), { hp: 29 }));
  ok('balanced: 체력 30 미만 → 휴식', tired.rest >= 1 && !tired.work, JSON.stringify(tired));
  const card = { choices: [{ fx: { like: { kim: 1 } } }, { fx: { like: { kim: 9 } }, tag: 'flatter' }, { fx: { like: { kim: 3, lee: 2 } } }, { fx: {} }] };
  ok('balanced: tag 없는 선택지 중 like 합 최대', bal.choose(card) === 2);
  ok('flatter: tag 선택지 고름', P.STRATEGIES.flatter.choose(card) === 1);
  const fa = P.STRATEGIES.flatter.alloc(S.newGame(1, 'flatter'));
  ok('flatter: 상사4·어필1', fa.boss === 4 && fa.pitch === 1);
  ok('playOut: 결정적 + 엔딩 문자열', P.playOut(7, bal) === P.playOut(7, bal) && typeof P.playOut(7, bal) === 'string');

  const g = dist(P.STRATEGIES.grinder);
  const b = dist(bal);
  let exposes = 0;
  const f = dist(P.STRATEGIES.flatter, (c) => { if (c.id === 'expose') exposes++; });
  console.log('      grinder', JSON.stringify(g), '| balanced', JSON.stringify(b), '| flatter', JSON.stringify(f), 'expose', exposes);
  ok('grinder: 사장 0회', !g.ceo, JSON.stringify(g));
  ok('grinder: 일만 하면 팽(paeng ≥ 50회)', (g.paeng || 0) >= 50, JSON.stringify(g));
  ok('balanced: 사장 60~95회', (b.ceo || 0) >= 60 && (b.ceo || 0) <= 95, JSON.stringify(b));
  ok('balanced: 사장 ≤ 88회(상한 95에서 여유)', (b.ceo || 0) <= 88, JSON.stringify(b));
  // 회귀 방지: 관계를 무시하거나 뒷말로 이기는 길이 없어야 한다
  const gr = dist(P.STRATEGIES.grinderRest), wp = dist(P.STRATEGIES.workPitch), tg = dist(P.STRATEGIES.tagged);
  console.log('      grinderRest', JSON.stringify(gr), '| workPitch', JSON.stringify(wp), '| tagged', JSON.stringify(tg));
  ok('grinderRest(일5, 지치면 일4+휴식1): 사장 0회', !gr.ceo, JSON.stringify(gr));
  ok('workPitch(일4+어필1, 관계 무시): 사장 ≤ 20회', (wp.ceo || 0) <= 20, JSON.stringify(wp));
  ok('tagged(일2+상사2+어필1, 늘 tag 선택): 사장 ≤ 20회', (tg.ceo || 0) <= 20, JSON.stringify(tg));
  // 핵심 메시지 '일은 사람이 한다': 등용 칸을 동료 칸으로 바꾼 균형형은 사장이 확연히 적어야 한다
  const nr = dist(P.STRATEGIES.balancedNoRecruit);
  console.log('      balancedNoRecruit', JSON.stringify(nr));
  ok('balancedNoRecruit: 업무2·어필1·상사1·동료1', JSON.stringify(P.STRATEGIES.balancedNoRecruit.alloc(S.newGame(1, 'appeal'))) === JSON.stringify({ work: 2, pitch: 1, boss: 1, peers: 1 }));
  ok('등용 없는 균형형은 사장이 확연히 적다(≤ 등용 균형형 − 40)', (nr.ceo || 0) <= (b.ceo || 0) - 40, `${nr.ceo || 0} vs ${b.ceo || 0}`);
  // fix round 1: 몰아서 등용하기·일찍 막히기·재도전·일벌레 체력 여유
  const med = (a) => { a = a.slice().sort((x, y) => x - y); return a[Math.floor((a.length - 1) / 2)]; };
  const lc = dist(P.STRATEGIES.lateCram);
  const wpRanks = [], grHp = [];
  for (let seed = 1; seed <= 100; seed++) {
    const w = P.playOutFull(seed, P.STRATEGIES.workPitch); if (w.ending === 'paeng') wpRanks.push(w.rank);
    const gq = P.playOutFull(seed, P.STRATEGIES.grinder); if (gq.ending === 'paeng') grHp.push(gq.hp);
  }
  console.log('      lateCram', JSON.stringify(lc), '| workPitch 팽 직급 중앙값', med(wpRanks), '| grinder 팽 시 hp 중앙값', med(grHp));
  ok('lateCram(임원까지 사람 무시, 임원에서 몰아서 등용): 사장 ≤ 20회', (lc.ceo || 0) <= 20, JSON.stringify(lc));
  ok('workPitch: 팽 당하는 직급 중앙값 ≤ 3(과장·팀장 즈음 이전)', wpRanks.length > 0 && med(wpRanks) <= 3, String(med(wpRanks)));
  ok('grinder: 팽 당할 때 hp 중앙값 ≥ 30 (사건 hp 비용 여유)', grHp.length > 0 && med(grHp) >= 30, String(med(grHp)));
  // 재도전: workPitch로 팽 → '이 시즌부터 다시' → balanced로 재도전한 그 시즌에 승진
  let rtN = 0, rtOk = 0, rtFair = true;
  for (let seed = 1; seed <= 100; seed++) {
    const end = P.playOutFull(seed, P.STRATEGIES.workPitch, undefined, { keepCheckpoint: true });
    if (end.ending !== 'paeng') continue;
    rtN++;
    const r0 = S.retrySeason(end);
    if (r0.fails !== 0 || r0.paengRisk > S.E.RETRY_RISK_CAP || r0.ending) rtFair = false;
    let r = r0;
    while (!r.ending && r.season === r0.season) { const cur = r; r = S.advance(r, bal.alloc(r), (c) => bal.choose(c, cur)); }
    if (r.rank > r0.rank) rtOk++;
  }
  console.log(`      재도전(workPitch 팽 → balanced): 재도전 시즌 승진 ${rtOk}/${rtN}`);
  ok('retrySeason: fails 0, paengRisk ≤ 상한', rtN > 0 && rtFair);
  ok('재도전 시즌에 승진 ≥ 40/100', rtN === 100 && rtOk >= 40, `${rtOk}/${rtN}`);
  const gs = Object.assign(S.newGame(1, 'ally'), { gossip: 0 });
  ok('gossip은 점수에 보탬이 안 된다', S.score(Object.assign(S.clamp(gs), { gossip: 50 })) <= S.score(gs));
  ok('flatter: 폭로 최소 1번', exposes >= 1, String(exposes));
  // 사건 덕을 못 보는 중립 덱에서도 균형형이 통해야 한다(본 카드 교체에 덜 흔들리게)
  const EVS = require('./events.js').EVENTS;
  const neutral = [C('n1', 'any', [{ label: 'x', fx: {} }]), C('n2', 'any', [{ label: 'x', fx: {} }]), EVS.find(c => c.id === 'expose')];
  const bn = {};
  for (let seed = 1; seed <= 100; seed++) { const e = P.playOut(seed, bal, neutral); bn[e] = (bn[e] || 0) + 1; }
  console.log('      balanced(중립 덱)', JSON.stringify(bn));
  // 중립 덱에선 시즌 3 인사 개편의 동전(어느 파벌이 약해지나)이 거의 그대로 결과를 가른다(~50%)
  ok('balanced: 중립 덱에서도 사장 ≥ 40회', (bn.ceo || 0) >= 40, JSON.stringify(bn));
  ok('grinder: 중립 덱에서도 사장 0회', [...Array(100)].every((_, i) => P.playOut(i + 1, P.STRATEGIES.grinder, neutral) !== 'ceo'));
  console.log(`      밸런스 시뮬레이션 ${Date.now() - t0}ms`);
  ok('밸런스 시뮬레이션 < 30초', Date.now() - t0 < 30000, `${Date.now() - t0}ms`);
}

// ---- Task 5b: 인물 명단과 등용 (스펙 5.9) ----
{
  const { NPCS } = require('./npcs.js');
  const R = (o) => Object.assign(A({}), o);
  ok('NPCS 21명(설태하 포함), id 유일', NPCS.length === 21 && new Set(NPCS.map(n => n.id)).size === 21, String(NPCS.length));
  ok('NPCS: rank 0..4, stats 4개 1~100', NPCS.every(n => Number.isInteger(n.rank) && n.rank >= 0 && n.rank <= 4
    && ['work', 'talk', 'net', 'ambition'].every(k => Number.isInteger(n.stats[k]) && n.stats[k] >= 1 && n.stats[k] <= 100)));
  ok('NPCS: 사원~임원 모두 있음', [0, 1, 2, 3, 4].every(r => NPCS.some(n => n.rank === r)));
  ok('NPCS: 이름 유일', new Set(NPCS.map(n => n.name)).size === NPCS.length);
  const core = { kim: '그거, 내가 예전에 얘기했던 거잖아.', park: '아 그거요? 제가 정리해서 공유드릴게요~', lee: '야, 이번 개편 때 누가 올라갈지 알아?', choi: '이건 진짜 우리끼리 얘긴데…', yoon: '결론부터.' };
  ok('핵심 5명 문구 그대로', Object.keys(core).every(id => NPCS.find(n => n.id === id).quote === core[id]));
  const g0 = S.newGame(3, 'appeal');
  ok('State.npcs 21명, side/loyalty 초기값(park=rival, 나머지 none)', Object.keys(g0.npcs).length === 21
    && NPCS.every(n => g0.npcs[n.id] && g0.npcs[n.id].side === (n.id === 'park' ? 'rival' : 'none') && typeof g0.npcs[n.id].loyalty === 'number' && /^[AB]$/.test(g0.npcs[n.id].faction)));
  ok('KEYS 8개, recruit·gym 포함', S.KEYS.length === 8 && S.KEYS.includes('recruit') && S.KEYS.includes('gym'));
  ok('recruit > 0 인데 target 없음 → throw', throws(() => S.planWeek(g0, R({ work: 4, recruit: 1 }))));
  ok('recruit 대상이 없는 id → throw', throws(() => S.planWeek(g0, R({ work: 4, recruit: 1, target: 'nobody' }))));
  ok('park 등용 → throw', throws(() => S.planWeek(g0, R({ work: 4, recruit: 1, target: 'park' }))));
  ok('yoon 등용 → throw', throws(() => S.planWeek(g0, R({ work: 4, recruit: 1, target: 'yoon' }))));
  ok('recruit 0이면 target 없어도 됨', !throws(() => S.planWeek(g0, R({ work: 5 }))));
  const r1 = S.planWeek(g0, R({ work: 4, recruit: 1, target: 'jung' }));
  ok('recruit → 대상 호감 크게 증가', r1.npcs.jung.like - g0.npcs.jung.like >= 15, String(r1.npcs.jung.like));
  ok('호감 60 미만이면 등용 안 됨', r1.npcs.jung.side === 'none');
  ok('recruitChance: 호감 60 미만 → 0', S.recruitChance(g0, 'jung') === 0);
  const hi = (o) => { const x = S.clamp(g0); Object.assign(x.npcs.jung, o); return x; };
  ok('recruitChance: 호감↑ → 확률↑', S.recruitChance(hi({ like: 90 }), 'jung') > S.recruitChance(hi({ like: 60 }), 'jung'));
  ok('recruitChance: 나보다 직급 낮을수록↑', S.recruitChance(Object.assign(hi({ like: 80 }), { rank: 3 }), 'jung') > S.recruitChance(hi({ like: 80 }), 'jung'));
  ok('recruitChance: 야망 높으면↓ (seo 야망70 < jung 야망40)', (() => { const x = hi({ like: 80 }); x.npcs.seo.like = 80; return S.recruitChance(x, 'seo') < S.recruitChance(x, 'jung'); })());
  ok('recruitChance: 박대리 편이면↓', S.recruitChance(hi({ like: 80, side: 'rival' }), 'jung') < S.recruitChance(hi({ like: 80 }), 'jung'));
  ok('recruitChance: park/yoon → 0', S.recruitChance(g0, 'park') === 0 && S.recruitChance(g0, 'yoon') === 0);
  // 호감 60 이상이면 (시드 고정으로) 등용 성공 가능
  let won = null;
  for (let seed = 1; seed <= 50 && !won; seed++) {
    const x = S.newGame(seed, 'appeal'); x.npcs.jung.like = 70;
    const y = S.planWeek(x, R({ work: 4, recruit: 1, target: 'jung' }));
    if (y.npcs.jung.side === 'me') won = { seed, y };
  }
  ok('호감 ≥ 60 → 등용 성공 가능(시드 고정), loyalty 60', won && won.y.npcs.jung.loyalty === 60, won ? 'seed ' + won.seed : 'none');
  const fixed = S.newGame(won.seed, 'appeal'); fixed.npcs.jung.like = 70;
  ok('등용 결정성(같은 시드 → 같은 결과)', S.planWeek(fixed, R({ work: 4, recruit: 1, target: 'jung' })).npcs.jung.side === 'me');
  // 내 사람: 실무→perf, 화술→vis, 인맥→동료 호감, 충성 매주 감소
  const mineBase = () => { const x = S.newGame(5, 'appeal'); x.npcs.kang.side = 'me'; x.npcs.kang.loyalty = 60; return x; };
  const plain = S.planWeek(S.newGame(5, 'appeal'), R({ rest: 5 }));
  const withMe = S.planWeek(mineBase(), R({ rest: 5 }));
  ok('내 사람의 실무 → 내 perf에 보탬', withMe.perf > plain.perf, `${plain.perf} -> ${withMe.perf}`);
  ok('내 사람의 화술 → vis에 보탬', withMe.vis > plain.vis, `${plain.vis} -> ${withMe.vis}`);
  ok('내 사람의 인맥 → 동료 호감에 보탬', withMe.npcs.lee.like > plain.npcs.lee.like && withMe.npcs.choi.like > plain.npcs.choi.like);
  ok('충성 매주 감소', withMe.npcs.kang.loyalty < 60, String(withMe.npcs.kang.loyalty));
  const kept = S.planWeek(mineBase(), R({ rest: 4, recruit: 1, target: 'kang' }));
  ok('이미 내 사람이면 recruit → 충성 증가', kept.npcs.kang.loyalty > 60 && kept.npcs.kang.side === 'me', String(kept.npcs.kang.loyalty));
  let dec = mineBase(); dec.npcs.kang.loyalty = 1;
  dec = S.planWeek(dec, R({ rest: 5 }));
  ok('충성은 0 아래로 안 내려감', dec.npcs.kang.loyalty === 0);
  // 세력
  const pw = mineBase();
  const st = NPCS.find(n => n.id === 'kang').stats;
  ok('power(me) = 내 사람 stats 합 × 계수', Math.abs(S.power(pw, 'me') - (st.work + st.talk + st.net + st.ambition) * S.E.POWER_W) < 1e-9, String(S.power(pw, 'me')));
  ok('power(rival)에 박대리 포함', S.power(g0, 'rival') > 0 && S.power(g0, 'me') === 0);
  ok('score에 power(me) 반영', Math.abs(S.score(pw) - S.score(S.newGame(5, 'appeal')) - S.power(pw, 'me')) < 1e-9);
  // 박대리 데려가기
  let rv = S.newGame(2, 'appeal'), took = false;
  for (let i = 0; i < 60 && !took; i++) { rv = S.rivalWeek(rv); took = Object.keys(rv.npcs).some(id => id !== 'park' && rv.npcs[id].side === 'rival'); }
  ok('rivalWeek: 박대리가 중립 인물을 데려갈 수 있음', took);
  ok('rivalWeek: yoon·내 사람은 안 데려감', (() => { let x = mineBase(); for (let i = 0; i < 200; i++) x = S.rivalWeek(x); return x.npcs.yoon.side === 'none' && x.npcs.kang.side === 'me'; })());
  // 배신
  const bt = mineBase(); bt.npcs.kang.loyalty = 10; // kang 야망 45 → 배신 안 함
  ok('betrayalCheck: 야망 60 미만이면 null', S.betrayalCheck(bt) === null);
  bt.npcs.hong.side = 'me'; bt.npcs.hong.loyalty = 20; // hong 야망 72
  ok('betrayalCheck: 충성<30 & 야망≥60 → 그 사람', S.betrayalCheck(bt) === 'hong');
  ok('배신 카드 강제(id betray)', S.drawEvent(bt).id === 'betray' && S.drawEvent(bt, [{ id: 'x', rank: 'any', text: 'x', choices: [{ label: 'x', fx: {} }] }]).id === 'betray');
  const bt2 = S.clamp(bt); bt2.npcs.hong.loyalty = 30;
  ok('충성 30이면 배신 없음', S.betrayalCheck(bt2) === null && S.drawEvent(bt2).id !== 'betray');
  const btCard = require('./events.js').EVENTS.find(c => c.id === 'betray');
  ok('events.js: betray 카드, 선택지가 rival/none', btCard && btCard.choices.every(c => c.betray === 'rival' || c.betray === 'none') && btCard.choices.some(c => c.betray === 'rival') && btCard.choices.some(c => c.betray === 'none'));
  const wk = S.planWeek(bt, R({ rest: 5 }));
  ok('planWeek가 state.betrayer 기록', wk.betrayer === 'hong', String(wk.betrayer));
  const ri = btCard.choices.findIndex(c => c.betray === 'rival'), ni = btCard.choices.findIndex(c => c.betray === 'none');
  const toRival = S.resolveEvent(wk, 'betray', ri), toNone = S.resolveEvent(wk, 'betray', ni);
  ok('배신 해결 → rival 또는 none, betrayer 비움', toRival.npcs.hong.side === 'rival' && toNone.npcs.hong.side === 'none' && !toRival.betrayer && !toNone.betrayer);
  ok('배신 해결 후 다시 강제되지 않음', S.drawEvent(toNone).id !== 'betray');
  ok('betray는 usedEvents에 안 들어감', !toNone.usedEvents.includes('betray'));
  ok('일반 뽑기에선 betray 안 나옴', (() => { let q = S.newGame(4, 'ally'); for (let i = 0; i < 40; i++) { const c = S.drawEvent(q); if (c.id === 'betray') return false; q = S.resolveEvent(q, c.id, 0); } return true; })());
  // 인사 개편: 약해진 파벌의 내 사람 충성 −25
  const rg0 = S.newGame(8, 'appeal'); rg0.season = 3;
  for (const id of ['kang', 'jo']) { rg0.npcs[id].side = 'me'; rg0.npcs[id].loyalty = 70; } // kang A(개발팀), jo B(인사팀)
  const rg = S.reorg(rg0);
  const weakId = rg0.npcs.kang.faction === rg.weakFaction ? 'kang' : 'jo', strongId = weakId === 'kang' ? 'jo' : 'kang';
  ok('reorg: 약해진 파벌 내 사람 loyalty −25, 다른 쪽 그대로', rg.npcs[weakId].loyalty === 45 && rg.npcs[strongId].loyalty === 70, JSON.stringify([weakId, rg.npcs[weakId].loyalty, rg.npcs[strongId].loyalty]));
  // 사장 승진에 세력 필요
  const top = Object.assign(S.newGame(11, 'appeal'), { week: 6, rank: 4, perf: 5000, vis: 1, rival: { perf: 0, vis: 0 } });
  const noPow = S.evaluate(top);
  ok('임원: 점수 충분해도 power 부족 → 사장 못 됨', noPow.ending !== 'ceo' && noPow.rank === 4, JSON.stringify([noPow.lastEval, S.power(top, 'me'), S.E.POWER_MIN[4]]));
  const top2 = S.clamp(top);
  for (const id of ['kang', 'ryu', 'hong', 'baek', 'nam', 'lim', 'jo', 'shin']) { top2.npcs[id].side = 'me'; top2.npcs[id].loyalty = 80; }
  ok('임원: power ≥ POWER_MIN[4] → 사장', S.power(top2, 'me') >= S.E.POWER_MIN[4] && S.evaluate(top2).ending === 'ceo');
  const low = Object.assign(S.newGame(11, 'appeal'), { week: 6, rank: 0, perf: 500, vis: 1, rival: { perf: 0, vis: 0 } });
  ok('사원→대리엔 power 조건 없음', S.E.POWER_MIN[0] === 0 && S.evaluate(low).lastEval === 'promoted');
  // fix round 1: 직급별 세력 하한(대리→과장부터 오름)
  const PM = S.E.POWER_MIN;
  ok('POWER_MIN: 5개, 대리부터 0보다 크고 오름차순', PM.length === 5 && PM[1] > 0 && PM.every((v, i) => i === 0 || v > PM[i - 1]), JSON.stringify(PM));
  const dae = Object.assign(S.newGame(11, 'appeal'), { week: 6, rank: 1, perf: 500, vis: 1, rival: { perf: 0, vis: 0 } });
  const daeNo = S.evaluate(dae);
  ok('대리: 점수 충분해도 세력 0 → 승진 못 함', daeNo.lastEval !== 'promoted' && daeNo.rank === 1, daeNo.lastEval);
  const dae2 = S.clamp(dae); dae2.npcs.kang.side = 'me'; dae2.npcs.kang.loyalty = 80;
  ok('대리: 내 사람 1명(세력 ≥ POWER_MIN[1]) → 승진', S.power(dae2, 'me') >= PM[1] && S.evaluate(dae2).lastEval === 'promoted', String(S.power(dae2, 'me')));
  ok('npcs.js: 일반 직원 부서는 모두 DEPT_FACTION 키', NPCS.every(n => n.faction || require('./npcs.js').DEPT_FACTION[n.dept]));
  // clamp / 저장
  const cl = S.clamp(Object.assign(S.newGame(1, 'ally'))); cl.npcs.jung.loyalty = 500; cl.npcs.seo.loyalty = -5;
  const cl2 = S.clamp(cl);
  ok('clamp: loyalty 0..100', cl2.npcs.jung.loyalty === 100 && cl2.npcs.seo.loyalty === 0);
  const sv = S.serialize(withMe);
  const back = S.deserialize(sv);
  ok('직렬화 왕복: side/loyalty 유지', back && back.npcs.kang.side === 'me' && back.npcs.kang.loyalty === withMe.npcs.kang.loyalty && Object.keys(back.npcs).length === 21);
  const old = JSON.parse(sv); old.v = 1;
  ok('옛 저장(v:1) → null', S.deserialize(JSON.stringify(old)) === null);
  const noSide = JSON.parse(sv); delete noSide.npcs.jung.side;
  ok('side 없는 저장 → null', S.deserialize(JSON.stringify(noSide)) === null);
  const noLoy = JSON.parse(sv); delete noLoy.npcs.kim.loyalty;
  ok('loyalty 없는 저장 → null', S.deserialize(JSON.stringify(noLoy)) === null);
  const badSide = JSON.parse(sv); badSide.npcs.jung.side = 'boss';
  ok('잘못된 side → null', S.deserialize(JSON.stringify(badSide)) === null);
  const missing = JSON.parse(sv); delete missing.npcs.nam;
  ok('일반 인물 누락 → null', S.deserialize(JSON.stringify(missing)) === null);
  // 설태하 본부장(duke): 데이터·파벌·등용·옛 저장
  const duke = NPCS.find(n => n.id === 'duke');
  ok('duke: 설태하 본부장, 북부사업본부, 임원급, 별명 북부대공', duke && duke.name === '설태하' && duke.title === '본부장' && duke.dept === '북부사업본부'
    && duke.rank === 4 && duke.nick === '북부대공' && duke.stats.work >= 90 && duke.stats.ambition >= 75);
  ok('duke: 핵심 인물처럼 quote·memo(성격·원하는것·약점·공략법)·look', duke && typeof duke.quote === 'string' && duke.look
    && ['성격', '원하는것', '약점', '공략법'].every(k => typeof duke.memo[k] === 'string' && duke.memo[k].length > 0));
  ok('duke: 윤상무(B)의 맞수 → A 파벌, CORE 아님, NO_RECRUIT 아님', g0.npcs.duke.faction === 'A' && g0.npcs.yoon.faction === 'B'
    && !S.CORE.includes('duke') && !S.NO_RECRUIT.includes('duke'));
  const dk = (rank, like) => { const x = S.clamp(g0); x.rank = rank; x.npcs.duke.like = like; x.npcs.jung.like = like; return x; };
  ok('duke 등용: 가능하지만 아주 어렵다(사원·호감 60이면 최저, 같은 조건 일반 사원의 절반 미만)',
    S.recruitChance(dk(0, 60), 'duke') === S.E.RC_MIN && S.recruitChance(dk(4, 100), 'duke') > 0
    && S.recruitChance(dk(3, 80), 'duke') < S.recruitChance(dk(3, 80), 'jung') / 2,
    JSON.stringify([S.recruitChance(dk(0, 100), 'duke'), S.recruitChance(dk(3, 80), 'duke'), S.recruitChance(dk(4, 100), 'duke')]));
  const noDuke = JSON.parse(sv); delete noDuke.npcs.duke; if (noDuke.checkpoint) delete noDuke.checkpoint.npcs.duke;
  const nd = S.deserialize(JSON.stringify(noDuke));
  ok('옛 저장(duke 없음) → 거절하지 않고 duke를 기본값으로 채움, 나머지 그대로', nd && nd.npcs.duke && nd.npcs.duke.side === 'none'
    && nd.npcs.duke.like === 0 && nd.npcs.duke.loyalty === 0 && nd.npcs.duke.faction === 'A' && nd.npcs.kang.side === 'me'
    && Object.keys(nd.npcs).length === 21 && (!nd.checkpoint || nd.checkpoint.npcs.duke));
  ok('옛 저장(duke 없음) → 로드 뒤 한 주 진행·등용 대상 지정 가능', nd && !throws(() => S.planWeek(nd, R({ work: 4, recruit: 1, target: 'duke' }))));
  // 전략: 등용 대상 고르기
  const P = require('./strategies.js');
  const pick = P.recruitTarget;
  const t0 = S.newGame(1, 'appeal'); t0.npcs.jo.like = 30; t0.npcs.park.like = 90; t0.npcs.yoon.like = 95;
  ok('recruitTarget: 호감 높은 비-me(park·yoon 제외)', pick(t0) === 'jo', pick(t0));
  t0.npcs.kang.side = 'me'; t0.npcs.kang.loyalty = 35;
  ok('recruitTarget: 충성 40 미만 내 사람 우선', pick(t0) === 'kang', pick(t0));
  // 배신 카드: 진짜 선택(공을 내주면 중립, 공을 지키면 박대리 편)
  const bNone = btCard.choices[ni], bRival = btCard.choices[ri];
  ok('betray: none 쪽은 성과를 잃고, rival 쪽은 성과·가시성을 지킨다', (bNone.fx.perf || 0) < 0 && !(bRival.fx.perf < 0) && (bRival.fx.vis || 0) > 0);
  ok('betray: rival 쪽을 고르면 박대리 세력이 커진다', S.power(toRival, 'rival') > S.power(toNone, 'rival'));
  ok('balanced: 체력 30 미만 → 휴식 5', JSON.stringify(P.STRATEGIES.balanced.alloc(Object.assign(S.newGame(1, 'appeal'), { hp: 20 }))) === JSON.stringify({ rest: 5 }));
}

// ---- Task 6: 콘텐츠 — 사건 카드와 역사 카드 ----
{
  const { EVENTS } = require('./events.js');
  const { NPCS } = require('./npcs.js');
  let H = null;
  try { H = require('./history.js'); } catch (e) { H = null; }
  const HISTORY = (H && H.HISTORY) || [];
  const npcIds = new Set(NPCS.map(n => n.id));
  const SPECIAL = ['expose', 'betray'];
  const byRank = (r) => EVENTS.filter(c => c.rank === r && !SPECIAL.includes(c.id));
  ok('history.js: HISTORY 배열 export', H && Array.isArray(H.HISTORY));
  ok('HISTORY 8명(한신·범려·소하장량·정도전·황희·한명회·이순신·조광조)', HISTORY.length === 8
    && ['한신', '범려', '소하', '장량', '정도전', '황희', '한명회', '이순신', '조광조'].every(n => HISTORY.some(h => h.who.includes(n))),
    JSON.stringify(HISTORY.map(h => h.who)));
  ok('HISTORY: id 유일, {id, who, line} 모두 문자열', new Set(HISTORY.map(h => h.id)).size === HISTORY.length
    && HISTORY.every(h => ['id', 'who', 'line'].every(k => typeof h[k] === 'string' && h[k].length > 0)));
  const longH = HISTORY.filter(h => h.line.length > 80);
  ok('HISTORY: line ≤ 80자', longH.length === 0, longH.map(h => h.id + ':' + h.line.length).join(','));
  ok('HISTORY: 설교 문구 없음(~해야 한다)', HISTORY.every(h => !/해야 한다|해야 합니다|하라(?![가-힣])/.test(h.line)));
  // 덱 구성(직급별 장수)
  const counts = [0, 1, 2, 3, 4].map(r => byRank(r).length);
  ok('덱 장수: 사원 9 · 대리 9 · 과장 5(운동 r2_hiking·설태하 r2_duke_three_sec) · 팀장 4(설태하 r3_duke_or_yoon) · 임원 3', JSON.stringify(counts) === JSON.stringify([9, 9, 5, 4, 3]), JSON.stringify(counts));
  ok('공용(any) 12장(운동 카드 3장·설태하 야근 1장 포함, expose·betray 제외)', byRank('any').length === 12, String(byRank('any').length));
  ok('expose 1장 · betray 1장', EVENTS.filter(c => c.id === 'expose').length === 1 && EVENTS.filter(c => c.id === 'betray').length === 1);
  ok('전체 장수 = 9+9+12+5+4+3+expose+betray', EVENTS.length === 44, String(EVENTS.length));
  // 설태하 본부장 카드 3장: 대사·반응이 있고, 0번은 '하던 대로'(tag 없음), 조작적 선택에 tag, later 효과
  const dukeCards = ['r2_duke_three_sec', 'any_duke_night', 'r3_duke_or_yoon'].map(id => EVENTS.find(c => c.id === id));
  ok('설태하 카드 3장(과장·공용·팀장), who duke, lines·reply·later·tag', dukeCards.every(Boolean)
    && JSON.stringify(dukeCards.map(c => c.rank)) === JSON.stringify([2, 'any', 3])
    && dukeCards.every(c => c.who === 'duke' && c.lines && c.lines.some(l => l.who === 'duke') && c.choices.every(ch => ch.reply && ch.reply.length)
      && c.choices[0].label.startsWith('하던 대로') && !c.choices[0].tag && c.choices.some(ch => ch.tag) && c.choices.some(ch => ch.later)
      && c.choices.some(ch => ch.reply.some(l => l.who === 'duke'))));
  const r3d = EVENTS.find(c => c.id === 'r3_duke_or_yoon');
  ok('r3_duke_or_yoon: 윤상무 줄 vs 설태하 줄(둘의 호감이 반대로 움직인다)', r3d && r3d.choices.some(ch => ch.fx.like && ch.fx.like.yoon > 0 && ch.fx.like.duke < 0)
    && r3d.choices.some(ch => ch.fx.like && ch.fx.like.duke > 0 && ch.fx.like.yoon < 0));
  ok('카드 id 중복 없음', new Set(EVENTS.map(c => c.id)).size === EVENTS.length);
  ok('rank는 0~4 또는 any', EVENTS.every(c => c.rank === 'any' || [0, 1, 2, 3, 4].includes(c.rank)));
  const shadow = EVENTS.find(c => c.id === 'shadow');
  ok('shadow: 임원 덱, 수락하면 2인자 엔딩', shadow && shadow.rank === 4 && shadow.choices.some(ch => ch.fx.ending === 'second'));
  ok('shadow: 0번 선택지는 엔딩 아님', shadow && !shadow.choices[0].fx.ending);
  // 카드 형식
  const badN = EVENTS.filter(c => !(c.choices.length >= 2 && c.choices.length <= 4));
  ok('모든 카드 선택지 2~4개', badN.length === 0, badN.map(c => c.id).join(','));
  ok('모든 카드 text·선택지 label 문자열', EVENTS.every(c => typeof c.text === 'string' && c.text && c.choices.every(ch => typeof ch.label === 'string' && ch.label && ch.fx && typeof ch.fx === 'object')));
  const hIds = new Set(HISTORY.map(h => h.id));
  const refs = EVENTS.flatMap(c => c.choices.filter(ch => ch.history).map(ch => c.id + '→' + ch.history));
  const badRef = refs.filter(r => !hIds.has(r.split('→')[1]));
  ok('history 참조가 모두 HISTORY에 있음', refs.length > 0 && badRef.length === 0, badRef.join(','));
  ok('역사 카드 8개 모두 어딘가에 연결됨', [...hIds].every(id => refs.some(r => r.endsWith('→' + id))), [...hIds].filter(id => !refs.some(r => r.endsWith('→' + id))).join(','));
  const badWho = EVENTS.filter(c => c.who !== undefined && c.id !== 'betray' && !npcIds.has(c.who));
  ok('who가 NPCS에 있음(betray는 런타임 대상)', badWho.length === 0, badWho.map(c => c.id + ':' + c.who).join(','));
  ok('betray의 who는 betrayer', EVENTS.find(c => c.id === 'betray').who === 'betrayer');
  const fxs = EVENTS.flatMap(c => c.choices.flatMap(ch => [ch.fx, ch.later && ch.later.fx].filter(Boolean).map(fx => ({ id: c.id, fx }))));
  const badLike = fxs.filter(x => Object.keys(x.fx.like || {}).some(id => !npcIds.has(id)));
  ok('like 대상이 모두 NPCS에 있음(지연 효과 포함)', badLike.length === 0, badLike.map(x => x.id).join(','));
  const FX_KEYS = ['hp', 'perf', 'vis', 'gossip', 'paengRisk', 'like', 'ending'];
  ok('fx 키는 엔진이 아는 것만', fxs.every(x => Object.keys(x.fx).every(k => FX_KEYS.includes(k))), fxs.filter(x => Object.keys(x.fx).some(k => !FX_KEYS.includes(k))).map(x => x.id).join(','));
  ok('later는 {weeks ≥ 1, fx, text}', EVENTS.every(c => c.choices.every(ch => !ch.later || (Number.isInteger(ch.later.weeks) && ch.later.weeks >= 1 && ch.later.fx && typeof ch.later.text === 'string' && ch.later.text))));
  const TAGS = ['flatter', 'steal', 'betray', 'lie'];
  ok('tag는 flatter·steal·betray·lie 중 하나', EVENTS.every(c => c.choices.every(ch => !ch.tag || TAGS.includes(ch.tag))));
  const card0Tagged = EVENTS.filter(c => !SPECIAL.includes(c.id) && c.choices[0].tag);
  ok('0번 선택지(참는다 계열)엔 tag 없음', card0Tagged.length === 0, card0Tagged.map(c => c.id).join(','));
  const normal = EVENTS.filter(c => !SPECIAL.includes(c.id));
  const withLater = normal.filter(c => c.choices.some(ch => ch.later));
  ok('지연 효과(later) 있는 카드가 절반 이상', withLater.length * 2 >= normal.length, `${withLater.length}/${normal.length}`);
  ok('tag 선택지가 있는 카드가 1/3 이상', normal.filter(c => c.choices.some(ch => ch.tag)).length * 3 >= normal.length);
  ok('일반 직원(핵심 5명 외)을 who로 쓰는 카드 ≥ 5장', normal.filter(c => c.who && !S.CORE.includes(c.who)).length >= 5);
  // 스펙 5.5 예시 카드
  const plan = EVENTS.find(c => c.rank === 0 && /김팀장이 내 기획서를 자기 이름으로 올렸다/.test(c.text));
  ok('사원 카드: 김팀장이 내 기획서를 자기 이름으로 올렸다(4지선다, who kim)', plan && plan.choices.length === 4 && plan.who === 'kim');
  ok('기획서 카드: 참는다 → 한신(토사구팽) + 지연 효과', plan && /참는다/.test(plan.choices[0].label) && plan.choices[0].history === 'hanxin' && !!plan.choices[0].later);
  // 금지어(실제 기업명 예시) — 모든 문구
  const BANNED = ['삼성', '현대', 'LG', '엘지', 'SK', '카카오', '네이버', '쿠팡', '롯데', '배민', '토스', '구글', '애플'];
  const texts = [].concat(
    EVENTS.flatMap(c => [c.text].concat(c.choices.flatMap(ch => [ch.label, ch.later && ch.later.text].filter(Boolean)))),
    HISTORY.flatMap(h => [h.who, h.line]));
  const hits = texts.filter(t => BANNED.some(w => t.includes(w)));
  ok('문구에 금지어(실제 기업명) 없음', hits.length === 0, hits.join(' | '));
  const PREACH = /해야 한다|해야 합니다|하라(?![가-힣])/;
  ok('문구(사건·고사 모두)에 설교("~해야 한다/~하라") 없음', texts.every(t => !PREACH.test(t)), texts.filter(t => PREACH.test(t)).join(' | '));
}

// Task 7: 화면용 두 단계(beginWeek → finishWeek)는 advance와 같은 결과
{
  const NP = require('./npcs.js').NPCS;
  const pickFirst = () => 0;
  const plans = [A({ work: 2, pitch: 1, boss: 1, rest: 1 }), Object.assign(A({ work: 2, pitch: 1, boss: 1, recruit: 1 }), { target: 'jung' })];
  let same = true, a = S.newGame(11, 'ally'), b = S.newGame(11, 'ally');
  for (let i = 0; i < 30 && !a.ending; i++) {
    const al = plans[i % 2];
    a = S.advance(a, al, pickFirst);
    const st = S.beginWeek(b, al);
    b = st.card ? S.finishWeek(st.state, st.card.id, 0) : st.state;
    if (JSON.stringify(a) !== JSON.stringify(b)) { same = false; break; }
  }
  ok('beginWeek+finishWeek ≡ advance (30주, 등용 포함)', same);
  const g0 = S.newGame(5, 'flatter'), j0 = JSON.stringify(g0);
  const bw = S.beginWeek(g0, A({ rest: 5 }));
  ok('beginWeek: 카드를 주고 week는 그대로, 원본 불변', bw.card && bw.card.id && bw.state.week === 1 && JSON.stringify(g0) === j0);
  const dying = Object.assign(S.clamp(S.newGame(5, 'flatter')), { hp: 1 });
  const bd = S.beginWeek(dying, A({ work: 5 }));
  ok('beginWeek: 체력 0 → card null, burnout', bd.card === null && bd.state.ending === 'burnout');
  // 6주차 마무리 → 인사철 성적표
  let r = S.newGame(9, 'appeal');
  for (let i = 0; i < 6 && !r.ending; i++) { const st = S.beginWeek(r, A({ work: 2, pitch: 1, boss: 1, peers: 1 })); r = st.card ? S.finishWeek(st.state, st.card.id, 0) : st.state; }
  ok('6주 뒤 reports 1개 + lastReport(score·rival·threshold·power·powerMin·result)',
    r.reports.length === 1 && r.lastReport && ['score', 'rival', 'threshold', 'power', 'powerMin'].every(k => typeof r.lastReport[k] === 'number')
    && ['promoted', 'held', 'paeng', 'ceo'].includes(r.lastReport.result) && r.lastReport.season === 1, JSON.stringify(r.lastReport));
  ok('ev() 같은 옛 state(reports 없음)도 evaluate 가능', S.evaluate(Object.assign(S.newGame(2, 'ally'), { week: 6, reports: undefined })).reports.length === 1);
  // 초상화: 핵심 5명은 svg 필드, 사원증 끈 색(lan)
  ok('핵심 5명은 svg·lan 필드를 가짐', S.CORE.every(id => { const n = NP.find(x => x.id === id); return n && /<ellipse/.test(n.svg) && /^#[0-9a-f]{6}$/i.test(n.lan); }));
}

// 리뷰 수정 1: 정보 수집 → 다음 사건 미리 보기, 팽 위험 범위 표시
{
  const step = (st, al, i) => { const b = S.beginWeek(st, al); return b.card ? { s: S.finishWeek(b.state, b.card.id, i || 0), card: b.card } : { s: b.state, card: null }; };
  const intelA = A({ work: 2, pitch: 1, boss: 1, intel: 1 }), plainA = A({ work: 2, pitch: 1, boss: 1, rest: 1 });
  let hits = 0, tries = 0, noneWithout = true, deterministic = true;
  for (let seed = 1; seed <= 40; seed++) {
    let st = S.newGame(seed, 'appeal');
    for (let w = 0; w < 10 && !st.ending; w++) {
      const r = step(st, w % 2 ? intelA : plainA);
      if (r.s.ending) break;
      if (w % 2) {
        const again = step(st, intelA);
        if (JSON.stringify(again.s) !== JSON.stringify(r.s)) deterministic = false;
        if (r.s.nextCard) {
          tries++;
          const nb = S.beginWeek(r.s, plainA);
          if (nb.card && nb.card.id === r.s.nextCard && !('nextCard' in nb.state)) hits++;
        }
      } else if ('nextCard' in r.s) noneWithout = false;
      st = r.s;
    }
  }
  ok('intel 주 → 다음 주 beginWeek 카드 === 미리 본 카드(nextCard는 비워짐)', tries > 20 && hits === tries, `${hits}/${tries}`);
  ok('intel 없는 주 → nextCard 없음', noneWithout);
  ok('미리 보기도 결정적', deterministic);
  // 강제 폭로가 예고보다 우선
  const pv = Object.assign(S.newGame(4, 'ally'), { nextCard: 'any_meeting', gossip: 80 });
  ok('강제 expose가 예고(nextCard)를 이긴다', S.beginWeek(pv, A({ rest: 5 })).card.id === 'expose');
  const pv2 = Object.assign(S.newGame(4, 'ally'), { nextCard: 'any_meeting' });
  ok('예고 카드가 그대로 나온다', S.beginWeek(pv2, A({ rest: 5 })).card.id === 'any_meeting');
  // advance도 같은 규칙(두 단계 ≡ advance)
  let a1 = S.newGame(21, 'network'), a2 = S.newGame(21, 'network'), eq = true;
  for (let i = 0; i < 18 && !a1.ending; i++) { const al = i % 3 ? plainA : intelA; a1 = S.advance(a1, al, () => 0); a2 = step(a2, al).s; if (JSON.stringify(a1) !== JSON.stringify(a2)) { eq = false; break; } }
  ok('intel 포함 advance ≡ beginWeek+finishWeek', eq);
  // riskView
  const g0 = Object.assign(S.newGame(1, 'ally'), { paengRisk: 43 });
  const band = S.riskView(g0);
  ok('정보 수집 없으면 범위(±15, 5 단위)', !band.exact && band.lo === 30 && band.hi === 60, JSON.stringify(band));
  ok('범위는 0..100 안', (() => { const v = S.riskView(Object.assign(S.newGame(1, 'ally'), { paengRisk: 3 })); return v.lo === 0 && v.hi === 20; })());
  const withIntel = Object.assign(S.planWeek(S.newGame(1, 'ally'), intelA), { paengRisk: 43 });
  ok('최근 2주 안 정보 수집 → 정확', S.riskView(withIntel).exact && S.riskView(withIntel).lo === 43);
  const later2 = Object.assign(S.planWeek(S.planWeek(withIntel, plainA), plainA), { paengRisk: 43 });
  ok('정보 수집이 2주 넘게 지나면 다시 범위', !S.riskView(later2).exact);
  ok('riskView는 state를 바꾸지 않음', (() => { const j = JSON.stringify(g0); S.riskView(g0); return JSON.stringify(g0) === j; })());
}

// ---- 운동(gym)·단련(fitness) ----
{
  const P = require('./strategies.js');
  ok('KEYS에 gym 포함(8개)', S.KEYS.length === 8 && S.KEYS.includes('gym'));
  ok('계수: GYM_HP·GYM_FIT·FIT_MAX·FIT_CUT·FIT_DECAY_WEEKS', S.K.GYM_HP === 4 && S.K.GYM_FIT === 1 && S.K.FIT_MAX === 10 && S.K.FIT_CUT === 0.03 && S.K.FIT_DECAY_WEEKS === 6, JSON.stringify(S.K));
  const g0 = Object.assign(S.newGame(3, 'appeal'), { hp: 50 });
  ok('newGame: fitness 0', S.newGame(3, 'appeal').fitness === 0);
  ok('checkAlloc: gym 허용', !throws(() => S.planWeek(g0, A({ gym: 5 }))));
  const g1 = S.planWeek(g0, A({ gym: 1, rest: 4 }));
  const g1r = S.planWeek(g0, A({ rest: 5 }));
  ok('gym 1칸: 체력 +GYM_HP(휴식 1칸 대신), 단련 +1', g1.hp === g1r.hp - S.K.REST_HP + S.K.GYM_HP && g1.fitness === 1, JSON.stringify([g1.hp, g1r.hp, g1.fitness]));
  const g3 = S.planWeek(g0, A({ gym: 3, work: 2 }));
  ok('gym 3칸 → 단련 3', g3.fitness === 3, String(g3.fitness));
  let cap = Object.assign(S.clamp(g0), { fitness: 9 });
  cap = S.planWeek(cap, A({ gym: 5 }));
  ok('단련 상한 10', cap.fitness === 10, String(cap.fitness));
  // 단련 10 → 행동 체력 소모 절반 (사건 hp는 그대로)
  const heavy = A({ work: 1, pitch: 1, boss: 1, peers: 1, intel: 1 });
  const f0 = Object.assign(S.clamp(g0), { fitness: 0 }), f10 = Object.assign(S.clamp(g0), { fitness: 10, lastGym: 1 });
  const d0 = f0.hp - S.planWeek(f0, heavy).hp, d10 = f10.hp - S.planWeek(f10, heavy).hp;
  const keep = 1 - S.K.FIT_MAX * S.K.FIT_CUT;
  ok('단련 10 → 행동 체력 소모 30% 감소(×0.7)', d0 > 0 && Math.abs(keep - 0.7) < 1e-9 && Math.abs(d10 - d0 * keep) < 1e-9, `${d0} vs ${d10}`);
  const rc0 = Object.assign(S.clamp(f0)), rc10 = Object.assign(S.clamp(f10));
  const ra = Object.assign(A({ recruit: 5 }), { target: 'jung' });
  ok('단련 10 → 등용 체력 소모도 30% 감소', Math.abs((rc10.hp - S.planWeek(rc10, ra).hp) - (rc0.hp - S.planWeek(rc0, ra).hp) * keep) < 1e-9);
  const f5 = Object.assign(S.clamp(g0), { fitness: 5, lastGym: 1 });
  ok('단련 5 → 소모 15% 감소', Math.abs((f5.hp - S.planWeek(f5, heavy).hp) - d0 * 0.85) < 1e-9);
  ok('휴식은 단련과 무관', S.planWeek(f10, A({ rest: 5 })).hp === S.planWeek(f0, A({ rest: 5 })).hp);
  const C = (id, rank, choices) => ({ id, rank, text: id, choices });
  const hurtDeck = [C('h', 'any', [{ label: 'x', fx: { hp: -10 } }])];
  const e0 = S.advance(Object.assign(S.clamp(f0)), A({ rest: 5 }), () => 0, hurtDeck), e10 = S.advance(Object.assign(S.clamp(f10)), A({ rest: 5 }), () => 0, hurtDeck);
  ok('사건 hp 비용은 단련과 무관', e0.hp === e10.hp, `${e0.hp} ${e10.hp}`);
  // 습관: 운동 없는 6주마다 단련 −1
  let dk = Object.assign(S.clamp(g0), { fitness: 0 });
  dk = S.planWeek(dk, A({ gym: 5 })); // 1주차 운동 → 5
  const seq = [];
  for (let abs = 2; abs <= 13; abs++) { dk = S.planWeek(Object.assign(dk, { week: (abs - 1) % 6 + 1, season: Math.floor((abs - 1) / 6) + 1 }), A({ rest: 5 })); seq.push(dk.fitness); }
  ok('운동 없는 5주까지는 그대로, 6주째 −1, 12주째 −2', seq[4] === 5 && seq[5] === 4 && seq[10] === 4 && seq[11] === 3, JSON.stringify(seq));
  let kp = Object.assign(S.clamp(g0), { fitness: 0 });
  for (let i = 0; i < 12; i++) kp = S.planWeek(Object.assign(kp, { week: ((i) % 6) + 1, season: Math.floor(i / 6) + 1 }), i % 5 === 0 ? A({ gym: 1, rest: 4 }) : A({ rest: 5 }));
  ok('5주에 한 번 운동하면 줄지 않는다', kp.fitness === 3, String(kp.fitness));
  ok('clamp: fitness 0..10', S.clamp(Object.assign(S.newGame(1, 'ally'), { fitness: 30 })).fitness === 10 && S.clamp(Object.assign(S.newGame(1, 'ally'), { fitness: -3 })).fitness === 0);
  // 저장: 옛 저장(fitness 없음)도 읽는다
  const sv = JSON.parse(S.serialize(Object.assign(S.newGame(8, 'ally'), { season: 2, week: 3 })));
  delete sv.fitness; delete sv.lastGym;
  const back = S.deserialize(JSON.stringify(sv));
  ok('옛 저장(fitness 없음) → 로드, fitness 0, lastGym = 현재 주', back && back.fitness === 0 && back.lastGym === 9, JSON.stringify(back && [back.fitness, back.lastGym]));
  const sv2 = S.deserialize(S.serialize(Object.assign(S.newGame(8, 'ally'), { fitness: 7, lastGym: 4 })));
  ok('fitness 직렬화 왕복', sv2 && sv2.fitness === 7 && sv2.lastGym === 4);
  ok('fitness 숫자 아님 → null', S.deserialize(JSON.stringify(Object.assign({}, sv, { fitness: 'x' }))) === null);
  // 전략
  const bg = P.STRATEGIES.balancedGym, gg = P.STRATEGIES.grinderGym;
  ok('balancedGym: 평소 업무2·어필1·상사1·등용1', (() => { const a = bg.alloc(Object.assign(S.newGame(1, 'appeal'), { week: 1 })); return a.work === 2 && a.pitch === 1 && a.boss === 1 && a.recruit === 1 && !a.gym; })());
  ok('balancedGym: 3주마다 등용 대신 운동, 체력 45 미만이면 업무 1칸 대신 운동, 30 미만이면 휴식', (() => {
    const a = bg.alloc(Object.assign(S.newGame(1, 'appeal'), { week: 3 })), b2 = bg.alloc(Object.assign(S.newGame(1, 'appeal'), { week: 1, hp: 44 })), c2 = bg.alloc(Object.assign(S.newGame(1, 'appeal'), { week: 1, hp: 29 }));
    return a.gym === 1 && !a.recruit && a.work === 2 && b2.gym === 1 && b2.recruit === 1 && b2.work === 1 && c2.rest === 5; })());
  ok('grinderGym: 업무4·운동1', JSON.stringify(gg.alloc) === JSON.stringify({ work: 4, gym: 1 }));
  const dist = (st) => { const d = {}; for (let seed = 1; seed <= 100; seed++) { const e = P.playOut(seed, st); d[e] = (d[e] || 0) + 1; } return d; };
  const gw = P.STRATEGIES.gymInsteadOfWork;
  ok('gymInsteadOfWork: 업무1·어필1·상사1·등용1·운동1(휴식 없음)', (() => { const a = gw.alloc(Object.assign(S.newGame(1, 'appeal'), { hp: 5 })); return a.work === 1 && a.pitch === 1 && a.boss === 1 && a.recruit === 1 && a.gym === 1 && !a.rest; })());
  const db = dist(bg), dg = dist(gg), dw = dist(gw);
  console.log('      balancedGym', JSON.stringify(db), '| grinderGym', JSON.stringify(dg), '| gymInsteadOfWork', JSON.stringify(dw));
  ok('gymInsteadOfWork: 사장 60~95회(운동은 좋지만 지배 전략은 아니다)', (dw.ceo || 0) >= 60 && (dw.ceo || 0) <= 95, JSON.stringify(dw));
  ok('balancedGym: 사장 60~95회, 번아웃 0', (db.ceo || 0) >= 60 && (db.ceo || 0) <= 95 && !db.burnout, JSON.stringify(db));
  ok('grinderGym: 사장 0회(운동이 일벌레를 구하지 않는다)', !dg.ceo, JSON.stringify(dg));
}

// 아바타: 일러스트 주인공 선택({hero:'m1'|'f1'}) · 검증 · 옛 저장(부품 조합·없음) 호환
{
  const D = S.AVATAR_DEFAULT;
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  ok('아바타: 주인공 2명(m1·f1), 기본값은 m1', same(S.AVATAR_HEROES, ['m1', 'f1']) && same(D, { hero: 'm1' }));
  ok('newGame: 아바타 없으면 기본값', same(S.newGame(1, 'appeal').avatar, D));
  const mine = { hero: 'f1' };
  const ga = S.newGame(1, 'appeal', mine);
  ok('newGame: 고른 주인공 그대로', same(ga.avatar, mine));
  ok('newGame: 아바타는 복사본(넘긴 객체를 바꿔도 상태는 그대로)', (() => { const m = { hero: 'f1' }; const g2 = S.newGame(1, 'appeal', m); m.hero = 'm1'; return g2.avatar.hero === 'f1'; })());
  ok('newGame: 모르는 주인공·모르는 키는 기본값', same(S.newGame(1, 'appeal', { hero: 'x9', hat: 'x' }).avatar, D));
  ok('newGame: 아바타가 객체가 아니어도 던지지 않고 기본값', same(S.newGame(1, 'appeal', 'f1').avatar, D) && same(S.newGame(1, 'appeal', null).avatar, D));
  ok('normAvatar: 옛 부품 조합(얼굴·머리·안경·옷)은 기본 주인공으로, 다른 키는 남기지 않는다', same(S.normAvatar({ face: 'square', hair: 'perm', glasses: 'round', outfit: 'green' }), D));
  ok('아바타는 같은 시드의 계산을 바꾸지 않는다', (() => { const x = S.planWeek(S.newGame(5, 'appeal'), A({ work: 3, pitch: 2 })), y = S.planWeek(S.newGame(5, 'appeal', mine), A({ work: 3, pitch: 2 })); return x.perf === y.perf && x.vis === y.vis && x.hp === y.hp; })());
  ok('checkpoint에 아바타 포함', same(ga.checkpoint.avatar, mine));
  const ended = Object.assign(S.planWeek(ga, A({ work: 5 })), { ending: 'paeng' });
  const rt = S.retrySeason(ended);
  ok('이 시즌부터 다시: 아바타 유지', rt && same(rt.avatar, mine) && same(rt.checkpoint.avatar, mine));
  const rtt = S.deserialize(S.serialize(ga));
  ok('아바타 직렬화 왕복', rtt && same(rtt.avatar, mine) && same(rtt.checkpoint.avatar, mine));
  // 옛 저장(아바타 없음 / 부품 조합)은 지우지 않고 기본 주인공으로 읽는다
  const old = JSON.parse(S.serialize(Object.assign(S.newGame(9, 'ally'), { season: 2, week: 4, perf: 33 })));
  delete old.avatar; delete old.checkpoint.avatar;
  const ob = S.deserialize(JSON.stringify(old));
  ok('옛 저장(아바타 없음) → 로드, 기본 주인공, 다른 값은 그대로', ob && same(ob.avatar, D) && ob.season === 2 && ob.week === 4 && ob.perf === 33, JSON.stringify(ob && ob.avatar));
  ok('옛 저장(아바타 없음) → checkpoint도 기본 주인공, 다시 하기에도 유지', ob && same(ob.checkpoint.avatar, D) && same(S.retrySeason(Object.assign(ob, { ending: 'paeng' })).avatar, D));
  const parts = { face: 'square', hair: 'perm', glasses: 'round', outfit: 'green' };
  const op = S.deserialize(JSON.stringify(Object.assign({}, old, { avatar: parts, checkpoint: Object.assign({}, old.checkpoint, { avatar: parts }) })));
  ok('옛 저장(부품 조합 아바타) → 지우지 않고 기본 주인공으로 로드', op && same(op.avatar, D) && same(op.checkpoint.avatar, D) && op.season === 2 && op.perf === 33, JSON.stringify(op && op.avatar));
  const bb = S.deserialize(JSON.stringify(Object.assign({}, old, { avatar: { hero: 42 } })));
  ok('저장의 주인공 값이 틀리면 기본값으로 고쳐 읽는다(null 아님)', bb && same(bb.avatar, D));
  const store = { m: {}, setItem(k, v) { this.m[k] = v; }, getItem(k) { return this.m[k] === undefined ? null : this.m[k]; } };
  S.saveGame(ga, store);
  ok('saveGame/loadGame: 주인공 유지', same(S.loadGame(store).avatar, mine));
}

// 대화 장면(lines·reply): 화면 전용 데이터. 엔진은 읽지 않는다.
{
  const EV = require('./events.js');
  const EVENTS = EV.EVENTS;
  const npcIds = new Set(require('./npcs.js').NPCS.map(n => n.id));
  const okWho = w => npcIds.has(w) || w === 'me' || w === 'narr';
  const MOODS = ['angry', 'happy', 'sad'];
  const okLine = l => l && okWho(l.who) && typeof l.text === 'string' && l.text.trim().length > 0 && (l.mood === undefined || MOODS.includes(l.mood));
  ok('events.js: sceneLines·deriveLines export', typeof EV.sceneLines === 'function' && typeof EV.deriveLines === 'function');
  const emptyScene = EVENTS.filter(c => !(EV.sceneLines(c).length > 0));
  ok('모든 카드: 장면 대사(lines 또는 text에서 만든 것)가 비어 있지 않음', emptyScene.length === 0, emptyScene.map(c => c.id).join(','));
  const emptyDerived = EVENTS.filter(c => { const d = EV.deriveLines(Object.assign({}, c, { lines: undefined })); return !(d.length > 0 && d.every(okLine)); });
  ok('모든 카드: lines를 빼도 text에서 대사가 만들어짐(비지 않음, who 유효)', emptyDerived.length === 0, emptyDerived.map(c => c.id).join(','));
  const badLines = EVENTS.filter(c => c.lines !== undefined && !(Array.isArray(c.lines) && c.lines.length >= 2 && c.lines.length <= 4 && c.lines.every(okLine)));
  ok('lines: 2~4줄, who는 NPC id·me·narr, mood는 angry·happy·sad', badLines.length === 0, badLines.map(c => c.id).join(','));
  const EXERCISE = ['any_gym', 'any_futsal', 'r2_hiking', 'any_marathon'];
  const needLines = EVENTS.filter(c => c.rank === 0 || c.rank === 1 || EXERCISE.includes(c.id));
  ok('사원·대리 카드 전부 + 운동 카드 4장에 lines', needLines.length === 22 && needLines.every(c => c.lines && c.lines.length), needLines.filter(c => !c.lines).map(c => c.id).join(','));
  const allCh = EVENTS.flatMap(c => c.choices.map((ch, i) => ({ id: c.id + '[' + i + ']', ch })));
  const noReply = allCh.filter(x => !(Array.isArray(x.ch.reply) && x.ch.reply.length >= 1 && x.ch.reply.length <= 2));
  ok('모든 카드의 모든 선택지에 reply 1~2줄', noReply.length === 0, noReply.map(x => x.id).join(','));
  const badReply = allCh.filter(x => (x.ch.reply || []).some(l => !okLine(l)));
  ok('reply.who는 NPC id 또는 me·narr, text 문자열, mood 유효', badReply.length === 0, badReply.map(x => x.id).join(','));
  const dialogTexts = EVENTS.flatMap(c => (c.lines || []).concat(...c.choices.map(ch => ch.reply || []))).map(l => l.text);
  const longT = dialogTexts.filter(t => t.length > 70);
  ok('대사 한 줄 ≤ 70자(폰 대화 상자 3줄 안)', longT.length === 0, longT.join(' | '));
  const BANNED = ['삼성', '현대', 'LG', '엘지', 'SK', '카카오', '네이버', '쿠팡', '롯데', '배민', '토스', '구글', '애플'];
  ok('대사에 금지어(실제 기업명) 없음', dialogTexts.every(t => !BANNED.some(w => t.includes(w))));
  ok('대사에 설교("~해야 한다/~하라") 없음', dialogTexts.every(t => !/해야 한다|해야 합니다|하라(?![가-힣])/.test(t)), dialogTexts.filter(t => /해야 한다|해야 합니다|하라(?![가-힣])/.test(t)).join(' | '));
  const braces = EVENTS.filter(c => c.id !== 'betray' && JSON.stringify([c.lines, c.choices.map(ch => ch.reply)]).includes('{who}'));
  ok('{who} 자리표시는 betray 카드에만', braces.length === 0, braces.map(c => c.id).join(','));
  // text에서 대사 만들기: 말머리 지우기, 따옴표 안은 who, 나머지는 지문, 아주 짧은 지문은 합친다
  const d1 = EV.deriveLines({ id: 't', who: 'choi', text: '최주임: "이건 비밀인데…" 회식 자리. 다들 웃는다.', choices: [] });
  ok('deriveLines: 말머리 제거·따옴표=who·짧은 지문 합치기', JSON.stringify(d1) === JSON.stringify([{ who: 'choi', text: '이건 비밀인데…' }, { who: 'narr', text: '회식 자리. 다들 웃는다.' }]), JSON.stringify(d1));
  const d2 = EV.deriveLines({ id: 't', text: '상사가 말한다. "빼지 마!"', choices: [] });
  ok('deriveLines: who 없는 카드의 따옴표는 지문(따옴표 유지)', d2.length === 2 && d2.every(l => l.who === 'narr') && d2[1].text === '"빼지 마!"', JSON.stringify(d2));
  ok('sceneLines: lines가 있으면 그대로', EV.sceneLines(EVENTS[0]) === EVENTS[0].lines);
  // 엔진은 lines·reply를 무시한다: 지운 덱과 같은 결과
  const bare = EVENTS.map(c => Object.assign({}, c, { lines: undefined, choices: c.choices.map(ch => Object.assign({}, ch, { reply: undefined })) }));
  let sameRun = true, a = S.newGame(21, 'network'), b = S.newGame(21, 'network');
  const al = A({ work: 2, pitch: 1, boss: 1, rest: 1 });
  for (let i = 0; i < 24 && !a.ending; i++) {
    const pick = (card) => i % card.choices.length;
    a = S.advance(a, al, pick); b = S.advance(b, al, pick, bare);
    if (JSON.stringify(a) !== JSON.stringify(b)) { sameRun = false; break; }
  }
  ok('엔진은 lines·reply를 읽지 않는다(지운 덱과 24주 결과 동일)', sameRun);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
