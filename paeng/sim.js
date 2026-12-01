/*
 * sim.js — '팽 당하지 마'의 화면과 무관한 계산 (상태 + 주간 계획)
 * 브라우저(window.PaengSim)와 Node(require) 공용.
 *
 * 규칙 요약
 *  · 한 주 = 시간대 5칸. 칸을 work/pitch/boss/peers/intel/rest 에 나눠 쓴다(합 5).
 *  · 인정 성과 = perf × vis (vis 0..1). 일만 하면 vis가 매주 -0.05씩 줄어든다.
 *  · 모든 값은 항상 범위 안(hp 0..100, like -100..100, vis 0..1, paengRisk 0..100).
 */
(function (root) {
  const RANKS = ['사원', '대리', '과장', '팀장', '임원', '사장'];
  const KEYS = ['work', 'pitch', 'boss', 'peers', 'intel', 'rest'];
  const SLOTS = 5, WEEKS = 6;

  // 칸 1개당 효과(계수)
  const K = {
    VIS_DECAY: 0.05,      // 매주 vis 자연 감소
    PITCH_VIS: 0.08,      // pitch 1칸당 vis
    WORK_PERF: 10,        // work 1칸당 perf (±10% 난수)
    WORK_HP: -6,
    PITCH_HP: -2, PITCH_PEER_LIKE: -2, PITCH_RIVAL_LIKE: -3, // '나대네'
    BOSS_LIKE: 4, BOSS_HP: -2,
    PEERS_LIKE: 4, PEERS_HP: -1,
    INTEL_GOSSIP: 1, INTEL_HP: -1,
    REST_HP: 8,
  };

  // 초기 파벌: kim·lee·park = A, yoon·choi = B (박대리는 라이벌이지만 A 라인)
  const NPC0 = {
    kim: { like: 0, faction: 'A', role: '팀장' },
    park: { like: 0, faction: 'A', role: '대리(라이벌)' },
    lee: { like: 0, faction: 'A', role: '과장' },
    choi: { like: 0, faction: 'B', role: '주임' },
    yoon: { like: 0, faction: 'B', role: '상무' },
  };

  const TRAITS = ['flatter', 'appeal', 'network', 'ally'];

  const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
  const copy = (s) => JSON.parse(JSON.stringify(s));

  // mulberry32 — state.rngState를 진행시킨다(전달받은 state를 직접 바꿈)
  function rng(state) {
    state.rngState = (state.rngState + 0x6D2B79F5) | 0;
    let t = state.rngState;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function newGame(seed, trait) {
    if (!TRAITS.includes(trait)) throw new Error('unknown trait: ' + trait);
    const s = {
      seed, rngState: seed | 0,
      week: 1, season: 1, rank: 0,
      hp: 80, perf: 0, vis: 0.3, gossip: 0, paengRisk: 10, fails: 0,
      npcs: copy(NPC0),
      rival: { perf: 0, vis: 0.3 },
      pending: [], log: [], ending: null, history: [],
    };
    // 특성: 시작 이점
    if (trait === 'flatter') { s.npcs.kim.like += 15; s.npcs.yoon.like += 5; }
    if (trait === 'appeal') { s.vis += 0.15; }
    if (trait === 'network') { s.gossip += 3; s.npcs.lee.like += 8; s.npcs.choi.like += 8; }
    if (trait === 'ally') { s.npcs.lee.like += 20; s.hp += 10; }
    return clamp(s);
  }

  // 사원~대리는 김팀장, 과장 이상(임원 포함)은 윤상무
  function bossOf(state) { return state.rank <= 1 ? 'kim' : 'yoon'; }

  // 값 범위를 항상 지킨 새 State를 돌려준다
  function clamp(state) {
    const s = copy(state);
    s.hp = clampN(s.hp, 0, 100);
    s.vis = clampN(s.vis, 0, 1);
    s.perf = Math.max(0, s.perf);
    s.gossip = Math.max(0, s.gossip);
    s.paengRisk = clampN(s.paengRisk, 0, 100);
    for (const id of Object.keys(s.npcs)) s.npcs[id].like = clampN(s.npcs[id].like, -100, 100);
    s.rival.vis = clampN(s.rival.vis, 0, 1);
    s.rival.perf = Math.max(0, s.rival.perf);
    return s;
  }

  function checkAlloc(alloc) {
    if (!alloc || typeof alloc !== 'object') throw new Error('alloc required');
    for (const k of Object.keys(alloc)) if (!KEYS.includes(k)) throw new Error('unknown action: ' + k);
    let sum = 0;
    const a = {};
    for (const k of KEYS) {
      const v = alloc[k] === undefined ? 0 : alloc[k];
      if (!Number.isInteger(v) || v < 0) throw new Error('bad slot count: ' + k + '=' + v);
      a[k] = v; sum += v;
    }
    if (sum !== SLOTS) throw new Error('alloc must sum to ' + SLOTS + ' (got ' + sum + ')');
    return a;
  }

  // 한 주를 진행한 새 State. 원본은 바꾸지 않는다.
  // week는 6에서 멈춘다(시즌 평가·다음 시즌으로의 넘김은 이후 단계 몫).
  function planWeek(state, alloc) {
    const a = checkAlloc(alloc);
    const s = copy(state);
    const boss = bossOf(s);
    const peerIds = ['kim', 'lee', 'choi'].filter(id => id !== boss);

    s.perf += a.work * K.WORK_PERF * (0.9 + 0.2 * rng(s));
    s.vis += a.pitch * K.PITCH_VIS - K.VIS_DECAY;
    s.hp += a.work * K.WORK_HP + a.pitch * K.PITCH_HP + a.boss * K.BOSS_HP
      + a.peers * K.PEERS_HP + a.intel * K.INTEL_HP + a.rest * K.REST_HP;
    s.gossip += a.intel * K.INTEL_GOSSIP;
    s.npcs[boss].like += a.boss * K.BOSS_LIKE;
    for (const id of peerIds) s.npcs[id].like += a.peers * K.PEERS_LIKE;
    // 나대면 동료(상사 아닌 kim/lee/choi)와 라이벌이 싫어한다
    for (const id of peerIds) s.npcs[id].like += a.pitch * K.PITCH_PEER_LIKE;
    s.npcs.park.like += a.pitch * K.PITCH_RIVAL_LIKE;

    s.history.push({ rank: s.rank, alloc: a });
    s.log.push({ season: s.season, week: s.week, alloc: a });
    if (s.week < WEEKS) s.week += 1;
    return clamp(s);
  }

  const api = { RANKS, KEYS, SLOTS, WEEKS, K, TRAITS, newGame, planWeek, clamp, rng, bossOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PaengSim = api;
})(typeof window !== 'undefined' ? window : this);
