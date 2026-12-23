// node banlife/test-sim.js — 화면과 무관한 계산 점검. 모든 항목이 통과해야 한다.
const assert = require('assert');
const S = require('./sim.js');
const { EVENTS, SPECIAL } = require('./events.js');
const { KIDS, GROUPS, RIVAL } = require('./kids.js');
const { HEROES } = require('./heroes.js');
const { STRATEGIES, playGame } = require('./strategies.js');

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + e.message); }
}
const KID_IDS = KIDS.map(k => k.id);
const HERO_IDS = HEROES.map(h => h.id);
const FX_KEYS = ['energy', 'skill', 'vis', 'mis', 'lonely', 'like', 'all', 'group', 'bond', 'unbuddy'];

console.log('데이터');
t('친구 12명, id 겹치지 않음, 라이벌은 한결', () => {
  assert.strictEqual(KIDS.length, 12);
  assert.strictEqual(new Set(KID_IDS).size, 12);
  assert.ok(KID_IDS.includes(RIVAL));
});
t('모둠은 학기마다 3명, 라이벌 없음, 겹치지 않음', () => {
  for (const term of [1, 2]) {
    assert.strictEqual(GROUPS[term].length, 3);
    for (const id of GROUPS[term]) { assert.ok(KID_IDS.includes(id)); assert.notStrictEqual(id, RIVAL); }
  }
  assert.ok(!GROUPS[1].some(id => GROUPS[2].includes(id)));
});
t('카드 id 겹치지 않음, 덱 크기(1학기 ≥10, 2학기 ≥10 포함 공용)', () => {
  assert.strictEqual(new Set(EVENTS.map(e => e.id)).size, EVENTS.length);
  const t1 = EVENTS.filter(e => e.term === 1 || e.term === 'any').length;
  const t2 = EVENTS.filter(e => e.term === 2 || e.term === 'any').length;
  assert.ok(t1 >= 10 && t2 >= 10, t1 + '/' + t2);
  for (const id of SPECIAL) assert.ok(EVENTS.find(e => e.id === id && e.term === 'special'), id);
});
t('카드의 who·fx·hero·later가 모두 알려진 값', () => {
  for (const e of EVENTS) {
    if (e.who && e.who !== '$who' && e.who !== 'teacher') assert.ok(KID_IDS.includes(e.who), e.id + ' who ' + e.who);
    assert.ok(e.choices.length >= 2 && e.choices.length <= 4, e.id);
    for (const c of e.choices) {
      const fxs = [c.fx || {}].concat(c.later ? [c.later.fx] : []);
      for (const fx of fxs) for (const k of Object.keys(fx)) {
        assert.ok(FX_KEYS.includes(k), e.id + ' fx ' + k);
        for (const sub of ['like', 'bond']) if (k === sub) for (const id of Object.keys(fx[k]))
          assert.ok(id === 'teacher' || id === '$who' || KID_IDS.includes(id), e.id + ' ' + sub + ' ' + id);
      }
      if (c.hero) assert.ok(HERO_IDS.includes(c.hero), e.id + ' hero ' + c.hero);
      if (c.later) assert.ok(c.later.weeks >= 1 && c.later.text, e.id);
      if (c.tag) assert.strictEqual(c.tag, 'gossip');
    }
  }
});
t('일반 카드의 0번 선택지는 뒷말(gossip)이 아니다', () => {
  for (const e of EVENTS) assert.ok(!e.choices[0].tag, e.id);
});
t('위인 문장은 80자 이하', () => { for (const h of HEROES) assert.ok(h.line.length <= 80, h.id + ' ' + h.line.length); });

console.log('규칙');
t('newGame: 시작 값과 첫 카드', () => {
  const s = S.newGame(1);
  assert.strictEqual(s.week, 1); assert.strictEqual(s.energy, 80);
  assert.ok(s.nextCard && S.EV_BY[s.nextCard]);
  assert.ok(s.checkpoint && !s.checkpoint.checkpoint);
});
t('checkAlloc: 합 5, 모르는 행동·대상 없는 챙기기 거부', () => {
  assert.throws(() => S.checkAlloc({ study: 4 }));
  assert.throws(() => S.checkAlloc({ study: 4, dance: 1 }));
  assert.throws(() => S.checkAlloc({ study: 4, care: 1 }));
  assert.throws(() => S.checkAlloc({ study: 4, care: 1, target: 'nobody' }));
  assert.throws(() => S.checkAlloc({ study: 4.5, rest: 0.5 }));
  assert.deepStrictEqual(S.checkAlloc({ study: 4, care: 1, target: 'seoa' }).target, 'seoa');
});
t('같은 시드·같은 선택이면 같은 결과', () => {
  const a = playGame(7, 'balanced'), b = playGame(7, 'balanced');
  assert.strictEqual(JSON.stringify(a.state), JSON.stringify(b.state));
});
t('원본 state는 바뀌지 않는다', () => {
  const s = S.newGame(3); const snap = JSON.stringify(s);
  const b = S.beginWeek(s, { study: 5 }); S.finishWeek(b.state, 0);
  assert.strictEqual(JSON.stringify(s), snap);
});
t('공부: 실력 오름, 존재감 매주 줄어듦, 놀기 0칸이면 마음 −1', () => {
  const s = S.newGame(2);
  const b = S.beginWeek(s, { study: 5 });
  assert.ok(b.state.skill >= 5 * 6 * 0.9 - 1e-9);
  assert.ok(Math.abs(b.state.vis - (0.3 - S.K.VIS_DECAY)) < 1e-9);
  assert.strictEqual(b.state.kids.seoa.like, 9);
});
t('손들기 2칸째부터, 선생님 돕기 3칸째부터 반 친구 마음이 준다', () => {
  const s = S.newGame(2);
  assert.strictEqual(S.beginWeek(s, { raise: 1, rest: 4 }).state.kids.jiho.like, 10 - 1);
  assert.strictEqual(S.beginWeek(s, { raise: 3, rest: 2 }).state.kids.jiho.like, 10 - 1 - 4);
  assert.strictEqual(S.beginWeek(s, { teacher: 2, rest: 3 }).state.kids.jiho.like, 10 - 1);
  assert.strictEqual(S.beginWeek(s, { teacher: 4, rest: 1 }).state.kids.jiho.like, 10 - 1 - 4);
});
t('같이 놀기: 첫 칸 +2, 다음 칸 +1, 모둠 친구는 칸마다 +1 더', () => {
  const s = S.newGame(2);
  const b = S.beginWeek(s, { play: 3, rest: 2 }).state;
  assert.strictEqual(b.kids.jiho.like, 10 + 2 + 1 + 1);
  assert.strictEqual(b.kids.seoa.like, 10 + 4 + 3);
});
t('마음 챙기기: +15, 60 넘으면 단짝 시도(확률은 마음이 높을수록 큼)', () => {
  const s = S.newGame(4);
  s.kids.seoa.like = 50;
  assert.ok(S.buddyChance(s, 'seoa') === 0);
  s.kids.seoa.like = 60; const p60 = S.buddyChance(s, 'seoa');
  s.kids.seoa.like = 90; const p90 = S.buddyChance(s, 'seoa');
  assert.ok(p60 > 0 && p90 > p60);
  let got = false;
  for (let seed = 1; seed < 40 && !got; seed++) {
    const g = S.newGame(seed); g.kids.seoa.like = 70;
    const b = S.beginWeek(g, { care: 1, rest: 4, target: 'seoa' });
    if (b.state.kids.seoa.buddy) { got = true; assert.strictEqual(b.state.kids.seoa.bond, S.K.BUDDY_BOND0); }
  }
  assert.ok(got);
});
t('값은 늘 범위 안 (여러 전략·시드)', () => {
  for (const name of Object.keys(STRATEGIES)) for (let seed = 1; seed <= 15; seed++) {
    let s = S.newGame(seed), guard = 0;
    while (!s.ending && guard++ < 40) {
      const b = S.beginWeek(s, STRATEGIES[name].plan(s));
      s = S.finishWeek(b.state, STRATEGIES[name].choose(b.card, b.state)).state;
      assert.ok(s.energy >= 0 && s.energy <= 100 && s.vis >= 0 && s.vis <= 1 && s.lonely >= 0 && s.lonely <= 100);
      assert.ok(s.skill >= 0 && s.mis >= 0);
      for (const id of KID_IDS) { const k = s.kids[id]; assert.ok(k.like >= -100 && k.like <= 100 && k.bond >= 0 && k.bond <= 100); }
    }
  }
});
t('기운이 0이 되면 끝나지 않고 몸살(기운 40)', () => {
  const s = S.newGame(5); s.energy = 4;
  const b = S.beginWeek(s, { study: 5 });
  const f = S.finishWeek(b.state, 0);
  assert.ok(f.report.notes.includes('sick'));
  assert.ok(!f.state.ending);
  assert.ok(f.state.energy >= S.K.SICK_EN - 20); // 카드 효과로 조금 바뀔 수 있음
});
t('뒷말(gossip)을 고르면 오해 +20, 60↑이면 다음 카드는 오해 풀기', () => {
  const s = S.newGame(6);
  s.nextCard = 't1_heard_secret';
  const b = S.beginWeek(s, { study: 2, play: 1, rest: 2 });
  const f = S.finishWeek(b.state, 1);
  assert.strictEqual(f.state.mis, 20 - S.K.MIS_DECAY);
  const g = S.newGame(6); g.mis = 70;
  g.nextCard = null;
  const b2 = S.beginWeek(g, { study: 2, play: 1, rest: 2 });
  assert.strictEqual(b2.card.id, 'clear_up');
});
t('지연 효과는 정한 주에 돌아온다', () => {
  let s = S.newGame(8); s.nextCard = 't1_dodgeball';
  let b = S.beginWeek(s, { study: 2, play: 1, rest: 2 });
  let f = S.finishWeek(b.state, 1);
  assert.strictEqual(f.state.pending.length, 1);
  b = S.beginWeek(f.state, { study: 2, play: 1, rest: 2 }); f = S.finishWeek(b.state, 0);
  assert.strictEqual(f.report.later.length, 0);
  b = S.beginWeek(f.state, { study: 2, play: 1, rest: 2 }); f = S.finishWeek(b.state, 0);
  assert.ok(f.report.later.some(x => /도윤/.test(x)));
});
t('단짝 우정이 30 아래면 서운함 카드, 대상은 그 단짝', () => {
  const s = S.newGame(9); s.kids.yujun.buddy = true; s.kids.yujun.bond = 20; s.nextCard = null;
  const b = S.beginWeek(s, { study: 5 });
  assert.strictEqual(b.card.id, 'hurt'); assert.strictEqual(b.state.card.who, 'yujun');
  const f = S.finishWeek(b.state, 0); // 넘긴다 → 단짝 풀림
  assert.strictEqual(f.state.kids.yujun.buddy, false);
  const b2 = S.beginWeek(s, { study: 5 }); const f2 = S.finishWeek(b2.state, 1);
  assert.ok(f2.state.kids.yujun.buddy && f2.state.kids.yujun.bond >= 50);
});
t('미리 보기: 분위기 살피기 한 주 뒤 예고한 카드가 그대로 나온다', () => {
  let s = S.newGame(11);
  for (let i = 0; i < 8; i++) {
    const b = S.beginWeek(s, { study: 2, play: 1, look: 1, rest: 1 });
    s = S.finishWeek(b.state, 1).state;
    if (s.ending) break;
    assert.ok(s.looked);
    const want = s.nextCard;
    const b2 = S.beginWeek(s, { study: 2, play: 1, look: 1, rest: 1 });
    assert.strictEqual(b2.card.id, want);
    s = S.finishWeek(b2.state, 1).state;
    if (s.ending) break;
  }
});
t('5주차 모둠 발표회: 모둠 친구 마음이 다 낮으면 모둠 해체', () => {
  const r = playGame(1, 'studyOnly', 0);
  assert.strictEqual(r.crises[0].ending, 'breakup');
  assert.strictEqual(r.crises[0].week, 5);
});
t('다시 하기: 학기 처음으로, 외톨이 위험 30 이하, retries +1', () => {
  let s = S.newGame(12);
  while (!s.ending) { const b = S.beginWeek(s, { study: 5 }); s = S.finishWeek(b.state, 0).state; }
  assert.strictEqual(s.ending, 'breakup');
  const r = S.retryTerm(s);
  assert.strictEqual(r.week, 1); assert.strictEqual(r.retries, 1); assert.ok(r.lonely <= 30); assert.ok(!r.ending);
});
t('2학기: 11주에 모둠이 바뀌고 체크포인트도 11주', () => {
  let s = S.newGame(13);
  const st = STRATEGIES.balanced;
  while (s.week < 11 && !s.ending) { const b = S.beginWeek(s, st.plan(s)); s = S.finishWeek(b.state, st.choose(b.card, b.state)).state; }
  assert.strictEqual(s.week, 11);
  assert.deepStrictEqual(S.groupOf(s), GROUPS[2]);
  assert.strictEqual(s.checkpoint.week, 11);
});
t('반장 선거는 10주, 지면 다음 카드는 lost_vote', () => {
  let s = S.newGame(14), seen = null;
  const st = STRATEGIES.balanced;
  while (!s.ending && s.week <= 10) {
    const b = S.beginWeek(s, st.plan(s)); const f = S.finishWeek(b.state, st.choose(b.card, b.state));
    if (f.report.event && f.report.event.kind === 'election') seen = f;
    s = f.state;
  }
  assert.ok(seen); assert.strictEqual(seen.report.week, 10);
  assert.strictEqual(seen.report.event.total, 11);
  if (!seen.report.event.win) assert.strictEqual(s.nextCard, 'lost_vote');
});

console.log('밸런스 (시드 1~100)');
function run(name, retries) {
  const c = {}; let crisis = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const r = playGame(seed, name, retries);
    c[r.ending] = (c[r.ending] || 0) + 1;
    if (r.crises.length) crisis++;
  }
  return { c, crisis };
}
t('공부만 하면 대부분 위기를 만난다(≥90%)', () => {
  const r = run('studyOnly', 0); assert.ok(r.crisis >= 90, JSON.stringify(r));
});
t('나대기·선생님 껌딱지도 대부분 위기(≥80%)', () => {
  assert.ok(run('showoff', 0).crisis >= 80);
  assert.ok(run('teacherPet', 0).crisis >= 80);
});
t('균형형은 다시 하기 없이 좋은 엔딩 ≥80%', () => {
  for (const name of ['balanced', 'balancedRaise']) {
    const r = run(name, 0);
    const good = (r.c.president || 0) + (r.c.leader || 0) + (r.c.friends || 0) + (r.c.myself || 0);
    assert.ok(good >= 80, name + ' ' + JSON.stringify(r));
  }
});
t('놀기만 하면 위기는 드물지만 모둠장·반장은 어렵다', () => {
  const r = run('playOnly', 0);
  assert.ok(r.crisis <= 10, JSON.stringify(r));
  assert.ok((r.c.leader || 0) + (r.c.president || 0) <= 20, JSON.stringify(r));
});
t('손들기도 하는 균형형만 반장·모둠장이 자주 나온다', () => {
  const a = run('balancedRaise', 0).c, b = run('balanced', 0).c;
  assert.ok((a.leader || 0) + (a.president || 0) > (b.leader || 0) + (b.president || 0));
});
t("무난한 한 해면 '나답게'가 나온다(위기 없이 easygoing ≥80%, quiet ≥30%)", () => {
  const a = run('easygoing', 0), b = run('quiet', 0);
  assert.ok((a.c.myself || 0) >= 80 && a.crisis === 0, JSON.stringify(a));
  assert.ok((b.c.myself || 0) >= 30 && b.crisis === 0, JSON.stringify(b));
});
t("친구를 챙기거나 잘 어울리면 '나답게'가 아니라 더 좋은 엔딩(≥90%)", () => {
  for (const name of ['balanced', 'balancedRaise', 'carer', 'playOnly']) {
    const c = run(name, 0).c;
    assert.ok((c.president || 0) + (c.leader || 0) + (c.friends || 0) >= 90, name + ' ' + JSON.stringify(c));
  }
});

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
