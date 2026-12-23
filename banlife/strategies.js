/*
 * strategies.js — 밸런스 점검용 자동 플레이 전략 (Node 전용)
 * 전략은 (state) → {alloc, choose(card, state) → choiceIdx}. playGame(seed, strategy)가 한 판(다시 하기 포함)을 끝까지 돈다.
 */
const S = require('./sim.js');

// 마음이 가장 낮은(또는 단짝 후보로 가장 가까운) 모둠 친구·반 친구를 챙길 대상으로
function careTarget(s) {
  const hurt = S.buddies(s).sort((a, b) => s.kids[a].bond - s.kids[b].bond)[0];
  if (hurt && s.kids[hurt].bond < 45) return hurt;
  const g = S.groupOf(s).filter(id => !s.kids[id].buddy).sort((a, b) => s.kids[a].like - s.kids[b].like);
  if (g.length && s.kids[g[0]].like < 30) return g[0];
  const near = Object.keys(s.kids).filter(id => !s.kids[id].buddy).sort((a, b) => s.kids[b].like - s.kids[a].like);
  return near[0] || 'seoa';
}
// 선택지 고르기: 0번(그냥 넘어감) / 1번 / 친절한 쪽(대개 마지막에서 두 번째 이전의 '말하기' 계열)
const pick0 = () => 0;
function pickKind(card) {
  // gossip 태그가 없는 선택지 중, 마음(like) 합이 가장 큰 것
  let best = 0, bestV = -1e9;
  card.choices.forEach((c, i) => {
    if (c.tag) return;
    const fx = c.fx || {};
    let v = (fx.all || 0) * 6 + (fx.group || 0) * 3 - (fx.lonely || 0) - (fx.mis || 0) * 0.5 + (fx.bond ? 20 : 0) - (fx.unbuddy ? 30 : 0);
    if (fx.like) for (const k of Object.keys(fx.like)) v += fx.like[k];
    if (c.later && c.later.fx && c.later.fx.like) for (const k of Object.keys(c.later.fx.like)) v += c.later.fx.like[k] * 0.8;
    if (v > bestV) { bestV = v; best = i; }
  });
  return best;
}
function pickGossip(card) {
  const i = card.choices.findIndex(c => c.tag === 'gossip');
  return i >= 0 ? i : pickKind(card);
}

const STRATEGIES = {
  studyOnly: { plan: () => ({ study: 5 }), choose: pick0 },
  studyRest: { plan: (s) => (s.energy < 30 ? { study: 3, rest: 2 } : { study: 4, rest: 1 }), choose: pick0 },
  playOnly: { plan: (s) => (s.energy < 30 ? { play: 3, rest: 2 } : { play: 4, rest: 1 }), choose: pickKind },
  balanced: {
    plan: (s) => {
      if (s.energy < 25) return { study: 2, play: 1, rest: 2 };
      const t = careTarget(s);
      return s.week % 4 === 2 ? { study: 2, play: 1, look: 1, rest: 1 } : { study: 2, play: 1, care: 1, rest: 1, target: t };
    },
    choose: pickKind,
  },
  balancedRaise: {
    plan: (s) => {
      if (s.energy < 25) return { study: 2, play: 1, rest: 2 };
      return { study: 2, raise: 1, play: 1, care: 1, target: careTarget(s) };
    },
    choose: pickKind,
  },
  showoff: { plan: (s) => (s.energy < 30 ? { study: 2, raise: 2, rest: 1 } : { study: 2, raise: 3 }), choose: pick0 },
  teacherPet: { plan: (s) => (s.energy < 30 ? { study: 1, teacher: 3, rest: 1 } : { study: 2, teacher: 3 }), choose: pick0 },
  gossiper: {
    plan: (s) => (s.energy < 25 ? { study: 2, play: 1, rest: 2 } : { study: 2, play: 2, rest: 1 }),
    choose: pickGossip,
  },
  // 무난한 한 해: 공부 조금, 하루는 같이 놀고, 넉넉히 쉰다. 사건은 나서지 않고 넘긴다 → '나답게'
  easygoing: { plan: () => ({ study: 2, play: 1, rest: 2 }), choose: pick0 },
  // 공부를 좀 더 하는 무난한 한 해 → '나답게' 또는 모둠장
  quiet: { plan: (s) => (s.energy < 30 ? { study: 2, play: 1, rest: 2 } : { study: 3, play: 1, rest: 1 }), choose: pick0 },
  // 놀기 없이 친구를 한 명씩 챙긴다 → 단짝이 많아져 '모두의 친구'
  carer: { plan: (s) => ({ study: 2, care: 2, rest: 1, target: careTarget(s) }), choose: pickKind },
};

// 한 판: 위기면 다시 하기(최대 maxRetries). 결과 {ending, retries, crises:[...], weeks, state}
function playGame(seed, strat, maxRetries) {
  if (typeof strat === 'string') strat = STRATEGIES[strat];
  maxRetries = maxRetries === undefined ? 5 : maxRetries;
  let s = S.newGame(seed);
  const crises = [];
  let guard = 0;
  while (!s.ending && guard++ < 500) {
    const plan = strat.plan(s);
    const b = S.beginWeek(s, plan);
    const idx = strat.choose(b.card, b.state);
    const f = S.finishWeek(b.state, idx);
    s = f.state;
    if (s.ending && S.CRISES.includes(s.ending)) {
      crises.push({ ending: s.ending, week: s.week });
      if (crises.length > maxRetries) break;
      s = S.retryTerm(s);
    }
  }
  return { ending: s.ending, retries: s.retries, crises, state: s };
}

module.exports = { STRATEGIES, playGame, careTarget, pickKind };
