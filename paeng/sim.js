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
  // 사건 카드 목록: Node는 require, 브라우저는 window.PaengEvents (events.js를 먼저 로드)
  const EVENTS = (typeof module !== 'undefined' && module.exports)
    ? require('./events.js').EVENTS
    : (root.PaengEvents ? root.PaengEvents.EVENTS : []);
  const EV = {
    EXPOSE_AT: 60,     // gossip가 이 값 이상이면 폭로 카드 강제
    EXPOSE_DROP: 40,   // 폭로 해결 시 gossip 감소
    TAG_GOSSIP: 15,    // 평판 위험 선택(tag) 시 gossip 증가
  };

  // 칸 1개당 효과(계수)
  const K = {
    VIS_DECAY: 0.05,      // 매주 vis 자연 감소
    PITCH_VIS: 0.08,      // pitch 1칸당 vis
    WORK_PERF: 8,         // work 1칸당 perf (±10% 난수)  [Task 5 fix: 10→8]
    WORK_HP: -2.5,        // [Task 5 fix: -6→-2.5] 일만 해도 첫 인사철까지는 버틴다(그리고 팽)
    PITCH_HP: -2, PITCH_PEER_LIKE: -2, PITCH_RIVAL_LIKE: -3, // '나대네'
    BOSS_LIKE: 4, BOSS_HP: -2,
    PEERS_LIKE: 4, PEERS_HP: -1,
    INTEL_GOSSIP: 1, INTEL_HP: -1,
    REST_HP: 8,
  };

  // 평가·승진·라이벌·인사 개편 계수 (Task 5에서 밸런스 조정)
  const E = {
    BOSS_LIKE_W: 1.0,      // 점수: 상사 호감 × 이 값 (관계가 승진을 가른다)
    PEER_LIKE_W: 1.2,      // 점수: 동료 평균 호감 × 이 값 (나대기만 하면 깎인다)
    NETWORK_W: 0,          // 점수: gossip 1당 보너스 — 0 고정. 뒷말(평판 부채)은 점수에 보탬이 되면 안 된다
    PERF_KEEP: 0.4,        // 승진 시 perf 남기는 비율
    RIVAL_KEEP: 0.5,       // 승진 시 라이벌 perf 남기는 비율
    FAIL_RISK: 35,         // 탈락 시 paengRisk
    REORG_RISK: 20,        // 개편: 약해진 쪽에 기대고 있었을 때 paengRisk
    REORG_LEAN: 50,        // '기대고 있다'의 호감 기준
    WEAK_FACTOR: 0.65,     // 약해진 파벌 호감 효과 배율
    MAX_FAILS: 1,          // 연속 탈락 한도 (Task 5 fix: 2→1, 인사철 한 번 미끄러지면 팽 — '이 시즌부터 다시'로 재도전)
    REORG_EVERY: 3,        // 몇 시즌마다 개편
    QUIT_RANK: 2,          // 사표(범려 엔딩) 가능 최소 직급: 과장
    QUIT_PERF: 60,         // 사표 가능 최소 perf
    QUIT_LIKE: 30,         // 사표 가능 최소 NPC 평균 호감
  };
  // 사원→대리, 대리→과장, 과장→팀장, 팀장→임원, 임원→사장
  // Task 5 밸런스: 균형형 전략 시드 1~100 사장 도달 60~95%
  const THRESHOLDS = [50, 75, 108, 141, 174];
  // 박대리 주간 성장: 직급(내 rank)별 고정량 × (0.8~1.2 난수)
  const RIVAL_PERF = [4.5, 5, 5.5, 6.5, 7]; // Task 5 밸런스
  const RIVAL_VIS = [0.03, 0.03, 0.025, 0.025, 0.02];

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
      pending: [], log: [], ending: null, history: [], usedEvents: [],
    };
    // 특성: 시작 이점
    if (trait === 'flatter') { s.npcs.kim.like += 15; s.npcs.yoon.like += 5; }
    if (trait === 'appeal') { s.vis += 0.15; }
    if (trait === 'network') { s.gossip += 3; s.npcs.lee.like += 8; s.npcs.choi.like += 8; }
    if (trait === 'ally') { s.npcs.lee.like += 20; s.hp += 10; }
    return withCheckpoint(clamp(s));
  }

  // 시즌 시작 상태를 checkpoint에 보관 (checkpoint 자신은 담지 않는다)
  function withCheckpoint(state) {
    const s = copy(state);
    delete s.checkpoint;
    const cp = copy(s);
    s.checkpoint = cp;
    return s;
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

    Object.assign(s, rivalWeek(s));

    s.history.push({ rank: s.rank, alloc: a });
    s.log.push({ season: s.season, week: s.week, alloc: a });
    if (s.week < WEEKS) s.week += 1;
    return clamp(s);
  }

  // 박대리가 한 주 성장한 새 State (seeded rng 사용)
  function rivalWeek(state) {
    const s = copy(state);
    const r = Math.min(s.rank, RIVAL_PERF.length - 1);
    s.rival.perf += RIVAL_PERF[r] * (0.8 + 0.4 * rng(s));
    s.rival.vis += RIVAL_VIS[r] * (0.8 + 0.4 * rng(s));
    return clamp(s);
  }
  function rivalScore(state) { return state.rival.perf * state.rival.vis; }

  // 개편으로 약해진 파벌이면 호감 효과가 절반
  function likeEffect(state, id) {
    const n = state.npcs[id];
    return state.weakFaction && n.faction === state.weakFaction ? n.like * E.WEAK_FACTOR : n.like;
  }

  // 점수 = perf×vis + 상사 호감×k + 동료 평균×k + 인맥 보너스
  function score(state) {
    const boss = bossOf(state);
    const peers = ['kim', 'lee', 'choi', 'park'].filter(id => id !== boss);
    const peerAvg = peers.reduce((a, id) => a + likeEffect(state, id), 0) / peers.length;
    return state.perf * state.vis + likeEffect(state, boss) * E.BOSS_LIKE_W
      + peerAvg * E.PEER_LIKE_W + state.gossip * E.NETWORK_W;
  }

  // 인사 개편: season % 3 === 0 일 때 한쪽 파벌이 약해진다
  function reorg(state) {
    if (state.season % E.REORG_EVERY !== 0) return state;
    const s = copy(state);
    s.weakFaction = rng(s) < 0.5 ? 'A' : 'B';
    const leaned = Object.keys(s.npcs).some(id => s.npcs[id].faction === s.weakFaction && s.npcs[id].like >= E.REORG_LEAN);
    if (leaned) s.paengRisk += E.REORG_RISK;
    return clamp(s);
  }

  // 6주차 끝에 호출. 결과를 lastEval에 기록하고 달력을 넘긴다.
  function evaluate(state) {
    let s = copy(state);
    const sc = score(s), rv = rivalScore(s);
    if (sc >= THRESHOLDS[s.rank] && sc > rv) {
      s.rank += 1; s.fails = 0; s.perf *= E.PERF_KEEP; s.rival.perf *= E.RIVAL_KEEP;
      if (s.rank >= RANKS.length - 1) { s.lastEval = 'ceo'; s.ending = 'ceo'; }
      else s.lastEval = 'promoted';
    } else {
      s.fails += 1; s.paengRisk += E.FAIL_RISK;
      s = clamp(s);
      if (s.fails >= E.MAX_FAILS || s.paengRisk >= 100) { s.lastEval = 'paeng'; s.ending = 'paeng'; }
      else s.lastEval = 'held';
    }
    s = clamp(s);
    if (s.ending) return s;
    s = reorg(s);
    s.week = 1; s.season += 1;
    return withCheckpoint(clamp(s));
  }

  // ---- 사건 엔진 ----

  // Effect를 적용한 새 State (clamp 포함)
  function applyFx(state, fx) {
    const s = copy(state);
    fx = fx || {};
    for (const k of ['hp', 'perf', 'vis', 'gossip', 'paengRisk']) if (fx[k]) s[k] += fx[k];
    for (const id of Object.keys(fx.like || {})) if (s.npcs[id]) s.npcs[id].like += fx.like[id];
    if (fx.ending) s.ending = fx.ending;
    return clamp(s);
  }

  // 이번 사건 카드. state는 바꾸지 않는다(같은 state → 같은 카드).
  function drawEvent(state, deck) {
    deck = deck || EVENTS;
    if (state.gossip >= EV.EXPOSE_AT) {
      const ex = EVENTS.find(c => c.id === 'expose') || deck.find(c => c.id === 'expose');
      if (ex) return ex;
    }
    const used = state.usedEvents || [];
    const fresh = (c) => c.id !== 'expose' && !used.includes(c.id);
    const r = { rngState: state.rngState };
    const pick = (list) => list[Math.floor(rng(r) * list.length)];
    const notLast = (list) => { const l = list.filter(c => c.id !== state.lastEvent); return l.length ? l : list; };
    const anyCards = (d) => d.filter(c => c.rank === 'any' && c.id !== 'expose' && !(c.once && used.includes(c.id)));
    let pool = deck.filter(c => c.rank === state.rank && fresh(c));
    if (!pool.length) pool = notLast(deck.filter(c => c.rank === 'any' && fresh(c)));
    if (!pool.length) pool = notLast(anyCards(deck)); // 한 바퀴 소진: 재사용(직전 카드는 제외)
    if (!pool.length) pool = notLast(anyCards(EVENTS));
    return pick(pool);
  }

  // 선택지를 적용한 새 State. later는 pending으로, tag는 gossip +15.
  function resolveEvent(state, cardId, choiceIdx, deck) {
    const card = (deck || EVENTS).find(c => c.id === cardId) || EVENTS.find(c => c.id === cardId);
    if (!card) throw new Error('unknown event: ' + cardId);
    const ch = card.choices[choiceIdx];
    if (!ch) throw new Error('bad choice: ' + cardId + '[' + choiceIdx + ']');
    let s = applyFx(state, ch.fx);
    if (ch.tag) s.gossip += EV.TAG_GOSSIP;
    if (card.id === 'expose') s.gossip -= EV.EXPOSE_DROP;
    if (ch.history) s.lastHistory = ch.history;
    if (ch.later) {
      const abs = (s.season - 1) * WEEKS + s.week + ch.later.weeks; // 시즌을 이어 센 절대 주
      s.pending.push({
        dueSeason: Math.floor((abs - 1) / WEEKS) + 1, dueWeek: (abs - 1) % WEEKS + 1,
        fx: ch.later.fx, text: ch.later.text,
      });
    }
    s.usedEvents = (s.usedEvents || []).slice();
    if (card.id !== 'expose' && !s.usedEvents.includes(card.id)) s.usedEvents.push(card.id);
    // 공용 카드를 한 바퀴 다 쓰면 once 아닌 공용 id만 비워 다음 바퀴를 연다
    const anys = (deck || EVENTS).filter(c => c.rank === 'any' && c.id !== 'expose' && !c.once);
    if (card.rank === 'any' && anys.length && anys.every(c => s.usedEvents.includes(c.id)))
      s.usedEvents = s.usedEvents.filter(id => !anys.some(c => c.id === id));
    s.lastEvent = card.id;
    rng(s); // 사건마다 rng를 진행시켜 같은 state에서 같은 카드가 반복되지 않게 한다
    return clamp(s);
  }

  // 만기(<= 현재 시즌·주)가 된 지연 효과를 적용한다. ending 이후엔 pending을 비운다.
  function tickPending(state) {
    let s = copy(state);
    if (s.ending) { s.pending = []; return s; }
    const due = (p) => p.dueSeason < s.season || (p.dueSeason === s.season && p.dueWeek <= s.week);
    const now = s.pending.filter(due);
    s.pending = s.pending.filter(p => !due(p));
    for (const p of now) {
      s = applyFx(s, p.fx);
      if (p.text) s.log.push({ season: s.season, week: s.week, text: p.text });
      if (s.ending) { s.pending = []; break; }
    }
    return s;
  }


  // ---- 한 주 진행·엔딩·저장 ----

  // 한 주를 끝까지 진행한 새 State. choose(card) → 선택지 index.
  // planWeek는 week를 올려 두므로, 사건·지연효과는 원래 주 기준으로 처리하고 달력은 마지막에 한 번만 넘긴다.
  function advance(state, alloc, choose, deck) {
    if (state.ending) return state;
    const wk = state.week;
    let s = planWeek(state, alloc);
    s.week = wk;
    if (s.hp <= 0) { s.ending = 'burnout'; return s; }
    const card = drawEvent(s, deck);
    s = resolveEvent(s, card.id, choose(card), deck);
    s = tickPending(s);
    if (s.ending) return s;
    if (s.hp <= 0) { s.ending = 'burnout'; return s; } // 사건·지연 효과로 쓰러진 경우
    if (wk >= WEEKS) return evaluate(s);
    s.week = wk + 1;
    return s;
  }

  function npcLikeAvg(state) {
    const ids = Object.keys(state.npcs);
    return ids.reduce((a, id) => a + state.npcs[id].like, 0) / ids.length;
  }
  // 사표(범려 엔딩) 조건: 과장 이상, perf 기준 이상, 평균 호감 30 이상
  function canQuit(state) {
    return !state.ending && state.rank >= E.QUIT_RANK && state.perf >= E.QUIT_PERF && npcLikeAvg(state) >= E.QUIT_LIKE;
  }
  function quit(state) {
    if (!canQuit(state)) throw new Error('cannot quit');
    const s = copy(state);
    s.ending = 'fanli';
    return s;
  }

  // "이 시즌부터 다시": 시즌 시작 상태로 복원. checkpoint가 없으면 null
  function retrySeason(state) {
    if (!state.checkpoint) return null;
    const s = copy(state.checkpoint);
    s.ending = null;
    return withCheckpoint(s);
  }

  const SAVE_VERSION = 1, SAVE_KEY = 'paeng.save.v1', META_KEY = 'paeng.meta.v1';
  const REQUIRED = { week: 'number', season: 'number', rank: 'number', hp: 'number', perf: 'number', vis: 'number',
    gossip: 'number', paengRisk: 'number', fails: 'number', rngState: 'number' };
  function serialize(state) { return JSON.stringify(Object.assign({ v: SAVE_VERSION }, state)); }
  function deserialize(str) {
    let o;
    try { o = JSON.parse(str); } catch (e) { return null; }
    if (!o || typeof o !== 'object' || o.v !== SAVE_VERSION) return null;
    for (const k of Object.keys(REQUIRED)) if (typeof o[k] !== REQUIRED[k]) return null;
    if (!o.npcs || typeof o.npcs !== 'object' || !o.rival || typeof o.rival !== 'object') return null;
    for (const id of Object.keys(NPC0)) if (!o.npcs[id] || typeof o.npcs[id].like !== 'number') return null;
    if (!Array.isArray(o.pending) || !Array.isArray(o.log) || !Array.isArray(o.history)) return null;
    delete o.v;
    return o;
  }

  const defaultStorage = () => { try { return root.localStorage || null; } catch (e) { return null; } };
  function saveGame(state, storage) {
    try { (storage || defaultStorage()).setItem(SAVE_KEY, serialize(state)); return true; } catch (e) { return false; }
  }
  function loadGame(storage) {
    try { return deserialize((storage || defaultStorage()).getItem(SAVE_KEY)); } catch (e) { return null; }
  }
  const metaDefault = () => ({ bestRank: 0, endings: [] });
  function saveMeta(meta, storage) {
    try { (storage || defaultStorage()).setItem(META_KEY, JSON.stringify(meta)); return true; } catch (e) { return false; }
  }
  function loadMeta(storage) {
    try {
      const m = JSON.parse((storage || defaultStorage()).getItem(META_KEY));
      if (!m || typeof m.bestRank !== 'number' || !Array.isArray(m.endings)) return metaDefault();
      return { bestRank: m.bestRank, endings: m.endings };
    } catch (e) { return metaDefault(); }
  }

  const api = { RANKS, KEYS, SLOTS, WEEKS, K, E, THRESHOLDS, RIVAL_PERF, RIVAL_VIS, TRAITS, newGame, planWeek, clamp, rng, bossOf,
    rivalWeek, rivalScore, likeEffect, score, reorg, evaluate, EV, applyFx, drawEvent, resolveEvent, tickPending,
    advance, canQuit, quit, retrySeason, serialize, deserialize, saveGame, loadGame, saveMeta, loadMeta };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PaengSim = api;
})(typeof window !== 'undefined' ? window : this);
