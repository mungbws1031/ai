/*
 * strategies.js — 밸런스 시뮬레이션용 자동 플레이 전략 (UMD: window.PaengStrategies / require)
 *  · grinder : 업무 5칸 몰빵, 사건은 항상 0번 선택지('참는다/그냥 일한다' 계열)
 *  · balanced: 업무 2 · 어필 1 · 상사 1 · 등용 1(recruitTarget). 체력 30 미만이면 그 주는 휴식.
 *              사건은 tag 없는 선택지 중 like 합이 가장 큰 것
 *  · balancedNoRecruit: 업무 2 · 어필 1 · 상사 1 · 동료 1 (등용의 효과를 재는 대조군)
 *  · lateCram: 임원 전까지 workPitch, 임원부터 등용 2 · 업무 2 · 어필 1 (몰아서 등용하기 회귀 검사)
 *  · flatter : 상사 4 · 어필 1 몰빵, 사건은 항상 tag 선택지(있으면). 체력 30 미만이면 휴식.
 *  · balancedGym: balanced와 같되 3주마다 등용 칸을 운동으로, 체력 45 미만이면 업무 1칸을 운동으로(30 미만이면 휴식)
 *  · gymInsteadOfWork: 업무1·어필1·상사1·등용1·운동1, 휴식 없음 (운동이 지배 전략이 아닌지 검사)
 *  · grinderGym : 업무 4 · 운동 1 (운동이 일벌레를 구하지 않는지 회귀 검사)
 * playOut(seed, strategy, deck?) → 엔딩 문자열 (20시즌 안에 안 끝나면 'timeout')
 * playOutFull(seed, strategy, deck?, opts?) → 마지막 State. opts.keepCheckpoint면 시즌 checkpoint를 남긴다(재도전 검사용)
 */
(function (root) {
  const S = (typeof module !== 'undefined' && module.exports) ? require('./sim.js') : root.PaengSim;
  const MAX_SEASONS = 20;
  const LOW_HP = 30;
  const GYM_HP = 45; // balancedGym: 이 체력 미만이면 운동

  const likeSum = (ch) => Object.values((ch.fx && ch.fx.like) || {}).reduce((a, v) => a + v, 0);

  // tag 없는 선택지 중 like 합 최대(동점이면 앞쪽). 전부 tag면 0번.
  function bestUntagged(card) {
    let best = -1;
    card.choices.forEach((ch, i) => {
      if (ch.tag) return;
      if (best < 0 || likeSum(ch) > likeSum(card.choices[best])) best = i;
    });
    return best < 0 ? 0 : best;
  }

  // tag 선택지가 있으면 그것, 없으면 like 합 최대
  function firstTagged(card) {
    const i = card.choices.findIndex(ch => ch.tag);
    return i >= 0 ? i : bestUntagged(card);
  }

  // 등용 대상: 충성 40 미만인 내 사람(가장 낮은 사람)이 있으면 그 사람,
  // 아니면 호감이 가장 높은 비-내 사람(박대리·윤상무 제외, 중립 우선, 동점이면 명단 순서)
  function recruitTarget(s) {
    const ids = Object.keys(s.npcs);
    const shaky = ids.filter(id => s.npcs[id].side === 'me' && s.npcs[id].loyalty < 40);
    if (shaky.length) return shaky.reduce((a, id) => s.npcs[id].loyalty < s.npcs[a].loyalty ? id : a);
    const cand = ids.filter(id => s.npcs[id].side !== 'me' && !S.NO_RECRUIT.includes(id));
    const none = cand.filter(id => s.npcs[id].side === 'none');
    const pool = none.length ? none : cand;
    if (!pool.length) return ids.filter(id => s.npcs[id].side === 'me').reduce((a, id) => s.npcs[id].loyalty < s.npcs[a].loyalty ? id : a);
    return pool.reduce((a, id) => s.npcs[id].like > s.npcs[a].like ? id : a);
  }

  const STRATEGIES = {
    grinder: { trait: 'ally', alloc: { work: 5 }, choose: () => 0 },
    balanced: {
      trait: 'appeal',
      // 체력이 낮으면 한 주 쉬고, 아니면 다섯째 칸으로 사람을 챙긴다(등용·충성 관리)
      alloc: (s) => s.hp < LOW_HP ? { rest: 5 }
        : { work: 2, pitch: 1, boss: 1, recruit: 1, target: recruitTarget(s) },
      choose: bestUntagged,
    },
    // 운동하는 균형형: 3주마다(절대 주 기준) 등용 칸을 운동으로, 체력 45 미만이면 업무 1칸을 운동으로,
    // 체력 30 미만이면 balanced처럼 한 주 휴식. (체력이 낮을 때도 등용 칸을 빼면 내 사람이 무너져 사장 0회 — 등용은 매주 필요)
    balancedGym: {
      trait: 'appeal',
      alloc: (s) => s.hp < LOW_HP ? { rest: 5 }
        : s.hp < GYM_HP ? { work: 1, pitch: 1, boss: 1, recruit: 1, gym: 1, target: recruitTarget(s) }
        : S.absWeek(s) % 3 === 0 ? { work: 2, pitch: 1, boss: 1, gym: 1 }
        : { work: 2, pitch: 1, boss: 1, recruit: 1, target: recruitTarget(s) },
      choose: bestUntagged,
    },
    // 업무 1칸을 운동으로, 휴식 없음: 운동이 좋지만 지배적이진 않아야 한다(사장 60~95)
    gymInsteadOfWork: { trait: 'appeal', alloc: (s) => ({ work: 1, pitch: 1, boss: 1, recruit: 1, gym: 1, target: recruitTarget(s) }), choose: bestUntagged },
    // 일벌레 + 운동 1칸
    grinderGym: { trait: 'ally', alloc: { work: 4, gym: 1 }, choose: () => 0 },
    // 대조군: 등용 칸을 동료 칸으로 바꾼 균형형
    balancedNoRecruit: {
      trait: 'appeal',
      alloc: (s) => s.hp < LOW_HP ? { rest: 5 } : { work: 2, pitch: 1, boss: 1, peers: 1 },
      choose: bestUntagged,
    },
    flatter: {
      trait: 'flatter',
      alloc: (s) => s.hp < LOW_HP ? { rest: 5 } : { boss: 4, pitch: 1 },
      choose: firstTagged,
    },
    // ---- 밸런스 회귀 검사용 (관계를 무시하거나 뒷말로 이기려는 전략) ----
    // 일만 하되 체력이 바닥나면 한 칸 쉬는 일벌레
    grinderRest: { trait: 'ally', alloc: (s) => s.hp < LOW_HP ? { work: 4, rest: 1 } : { work: 5 }, choose: () => 0 },
    // 일 + 어필만, 상사·동료는 무시
    workPitch: { trait: 'appeal', alloc: (s) => s.hp < LOW_HP ? { rest: 5 } : { work: 4, pitch: 1 }, choose: bestUntagged },
    // 임원 전까지 사람을 무시하다가 임원에서 몰아서 등용
    lateCram: {
      trait: 'appeal',
      alloc: (s) => s.hp < LOW_HP ? { rest: 5 }
        : s.rank < 4 ? { work: 4, pitch: 1 } : { recruit: 2, work: 2, pitch: 1, target: recruitTarget(s) },
      choose: bestUntagged,
    },
    // 섞어 하되 사건에선 늘 아부·배신(tag)
    tagged: { trait: 'flatter', alloc: (s) => s.hp < LOW_HP ? { rest: 5 } : { work: 2, boss: 2, pitch: 1 }, choose: firstTagged },
  };

  function playOutFull(seed, strategy, deck, opts) {
    const keep = opts && opts.keepCheckpoint;
    let s = (opts && opts.from) ? S.clamp(opts.from) : S.newGame(seed, strategy.trait || 'ally'); // clamp = 복사본
    while (!s.ending && s.season <= MAX_SEASONS) {
      const alloc = typeof strategy.alloc === 'function' ? strategy.alloc(s) : strategy.alloc;
      const cur = s, cp = s.checkpoint;
      delete s.checkpoint; // 매주 checkpoint까지 복사하지 않게 떼어 둔다(새 시즌이면 evaluate가 새로 만든다)
      s = S.advance(s, alloc, (card) => strategy.choose(card, cur), deck);
      if (keep && !s.checkpoint) s.checkpoint = cp; // 시즌 안이면 그 시즌 시작 checkpoint를 다시 붙인다
      // 기록(log·history·checkpoint)은 결과에 영향이 없으니 비워서 시뮬레이션을 빠르게 한다
      s.log = []; s.history = []; if (!keep) delete s.checkpoint;
    }
    return s;
  }
  function playOut(seed, strategy, deck) { return playOutFull(seed, strategy, deck).ending || 'timeout'; }

  const api = { STRATEGIES, playOut, playOutFull, bestUntagged, firstTagged, recruitTarget, MAX_SEASONS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PaengStrategies = api;
})(typeof window !== 'undefined' ? window : this);
