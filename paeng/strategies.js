/*
 * strategies.js — 밸런스 시뮬레이션용 자동 플레이 전략 (UMD: window.PaengStrategies / require)
 *  · grinder : 업무 5칸 몰빵, 사건은 항상 0번 선택지('참는다/그냥 일한다' 계열)
 *  · balanced: 업무 2 · 어필 1 · 상사 1 · 동료 또는 휴식 1. 체력 30 미만이면 그 주는 휴식.
 *              사건은 tag 없는 선택지 중 like 합이 가장 큰 것
 *  · flatter : 상사 4 · 어필 1 몰빵, 사건은 항상 tag 선택지(있으면). 체력 30 미만이면 휴식.
 * playOut(seed, strategy, deck?) → 엔딩 문자열 (20시즌 안에 안 끝나면 'timeout')
 */
(function (root) {
  const S = (typeof module !== 'undefined' && module.exports) ? require('./sim.js') : root.PaengSim;
  const MAX_SEASONS = 20;
  const LOW_HP = 30;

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

  const STRATEGIES = {
    grinder: { trait: 'ally', alloc: { work: 5 }, choose: () => 0 },
    balanced: {
      trait: 'appeal',
      // 체력이 낮으면 한 주 쉬고, 아니면 다섯째 칸을 동료(짝수 주)·휴식(홀수 주)으로 번갈아 쓴다
      alloc: (s) => s.hp < LOW_HP ? { rest: 5 }
        : { work: 2, pitch: 1, boss: 1, [s.week % 2 === 0 ? 'peers' : 'rest']: 1 },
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
    // 섞어 하되 사건에선 늘 아부·배신(tag)
    tagged: { trait: 'flatter', alloc: (s) => s.hp < LOW_HP ? { rest: 5 } : { work: 2, boss: 2, pitch: 1 }, choose: firstTagged },
  };

  function playOut(seed, strategy, deck) {
    let s = S.newGame(seed, strategy.trait || 'ally');
    while (!s.ending && s.season <= MAX_SEASONS) {
      const alloc = typeof strategy.alloc === 'function' ? strategy.alloc(s) : strategy.alloc;
      const cur = s;
      s = S.advance(s, alloc, (card) => strategy.choose(card, cur), deck);
      // 기록(log·history·checkpoint)은 결과에 영향이 없으니 비워서 시뮬레이션을 빠르게 한다
      s.log = []; s.history = []; delete s.checkpoint;
    }
    return s.ending || 'timeout';
  }

  const api = { STRATEGIES, playOut, bestUntagged, firstTagged, MAX_SEASONS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PaengStrategies = api;
})(typeof window !== 'undefined' ? window : this);
