/*
 * sim.js — '팽 당하지 마'의 화면과 무관한 계산 (상태 + 주간 계획)
 * 브라우저(window.PaengSim)와 Node(require) 공용.
 *
 * 규칙 요약
 *  · 한 주 = 시간대 5칸. 칸을 work/pitch/boss/peers/intel/rest/recruit/gym 에 나눠 쓴다(합 5).
 *    gym(운동)은 체력을 조금 채우고 단련(fitness 0..10)을 쌓는다. 단련은 행동의 체력 소모를 줄이고,
 *    운동 없이 6주가 지날 때마다 1씩 빠진다(한 번 사 두는 게 아니라 습관).
 *    recruit > 0 이면 alloc.target(npc id)이 필요하다(스펙 5.9, 인물 명단과 등용).
 *  · 브라우저에선 npcs.js, events.js를 sim.js보다 먼저 로드한다.
 *  · 인정 성과 = perf × vis (vis 0..1). 일만 하면 vis가 매주 -0.05씩 줄어든다.
 *  · 모든 값은 항상 범위 안(hp 0..100, like -100..100, vis 0..1, paengRisk 0..100).
 */
(function (root) {
  const RANKS = ['사원', '대리', '과장', '팀장', '임원', '사장'];
  const KEYS = ['work', 'pitch', 'boss', 'peers', 'intel', 'rest', 'recruit', 'gym'];
  const SLOTS = 5, WEEKS = 6;
  // 사건 카드 목록: Node는 require, 브라우저는 window.PaengEvents (events.js를 먼저 로드)
  const EVENTS = (typeof module !== 'undefined' && module.exports)
    ? require('./events.js').EVENTS
    : (root.PaengEvents ? root.PaengEvents.EVENTS : []);
  // 인물 명단(21명): 능력치·직급은 npcs.js가 원본, State에는 관계 수치(like/side/loyalty)만 둔다
  const ROSTER_MOD = (typeof module !== 'undefined' && module.exports) ? require('./npcs.js') : (root.PaengNPCS || { NPCS: [], DEPT_FACTION: {} });
  const ROSTER = ROSTER_MOD.NPCS;
  const STATS = {}, NPC_RANK = {};
  for (const n of ROSTER) { STATS[n.id] = n.stats; NPC_RANK[n.id] = n.rank; }
  const CORE = ['kim', 'park', 'lee', 'choi', 'yoon'];
  const NO_RECRUIT = ['park', 'yoon'];      // 등용 불가
  const SIDES = ['me', 'rival', 'none'];
  const SPECIAL_EVENTS = ['expose', 'betray']; // 조건으로만 강제되는 카드(일반 뽑기·usedEvents 제외)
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
    WORK_HP: -0.5,        // [Task 5b: -2.5→-1→-0.5] 두 번 기회(MAX_FAILS 2)에서도 일벌레는 체력 여유(중앙값 ~40)를 두고 팽 당한다
    PITCH_HP: -2, PITCH_PEER_LIKE: -2, PITCH_RIVAL_LIKE: -3, // '나대네'
    BOSS_LIKE: 4, BOSS_HP: -2,
    PEERS_LIKE: 4, PEERS_HP: -1,
    INTEL_HP: -1,     // 정보 수집은 뒷말을 늘리지 않는다(뒷말은 아부·거짓말 같은 선택의 대가)
    REST_HP: 8,
    // Task 5b: 등용·내 사람
    RECRUIT_LIKE: 20,      // recruit 1칸당 대상 호감
    RECRUIT_LOYALTY: 20,   // 이미 내 사람이면 1칸당 충성
    RECRUIT_HP: -1,
    ALLY_WORK: 0.04,       // 내 사람 실무 1당 주간 perf
    ALLY_TALK: 0.0004,     // 내 사람 화술 1당 주간 vis
    ALLY_NET: 0.02,        // 내 사람 인맥 1당 주간 동료(상사 아닌 kim/lee/choi) 호감
    LOYALTY_DECAY: 3,      // 내 사람 충성 주간 감소
    // 운동·단련: 휴식은 그 주를 메우고, 운동은 다음 주들을 버티게 한다
    GYM_HP: 4,             // gym 1칸당 즉시 체력 (5면 '업무 1칸 대신 운동, 휴식 없음'이 사장 100/100 — 4로)
    GYM_FIT: 1,            // gym 1칸당 단련
    FIT_MAX: 10,           // 단련 상한
    FIT_CUT: 0.03,         // 단련 1당 행동(일·어필·상사·동료·정보·등용)의 체력 소모 감소 비율 → 10이면 30%. 사건 hp는 그대로
    FIT_DECAY_WEEKS: 6,    // 운동 없이 이만큼 주가 지날 때마다 단련 −1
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
    MAX_FAILS: 2,          // 연속 탈락 한도. Task 5b: 세력 층이 생겨 두 번 기회로 복원(Task 5 임시 1)
    REORG_EVERY: 3,        // 몇 시즌마다 개편
    QUIT_RANK: 2,          // 사표(범려 엔딩) 가능 최소 직급: 과장
    QUIT_PERF: 60,         // 사표 가능 최소 perf
    QUIT_LIKE: 30,         // 사표 가능 최소 NPC 평균 호감(핵심 5명)
    // Task 5b: 세력·등용·배신
    POWER_W: 0.05,         // 세력 = 해당 편 인물 stats(실무+화술+인맥+야망) 합 × 이 값
    // 승진에 필요한 최소 내 세력(현재 직급별). 대리→과장부터 오른다 — 사람 없이 버티면 일찍(과장·팀장 즈음) 막히고,
    // 임원에서 몰아서 등용해도 이미 늦다(fix round 1: 단일 사장 문턱 CEO_POWER 43 대체)
    POWER_MIN: [0, 8, 18, 30, 44], // Task 6: 본 카드(like 많은 선택지)로 균형형 사장 84→93이 돼 임원 43→44로 되돌림(→90)
    RECRUIT_MIN_LIKE: 60,  // 이 호감 이상이어야 '내 사람 제안'이 가능
    RC_BASE: 0.28,         // [운동 튜닝: 0.35→0.28, 운동 카드 4장으로 균형형 사장 94→84] 등용 확률 = BASE + (호감−60)×LIKE + (내 직급−상대 직급)×RANK − (야망−50)×AMB
    RC_LIKE: 0.01, RC_RANK: 0.1, RC_AMB: 0.006,
    RC_RIVAL: 0.3,         // 박대리 편이면 확률 × 이 값
    RC_MIN: 0.02, RC_MAX: 0.9,
    RECRUIT_LOYALTY0: 60,  // 등용 직후 충성
    RIVAL_RECRUIT_P: 0.1,  // 박대리가 한 주에 중립 1명을 데려갈 확률
    BETRAY_LOYALTY: 30,    // 충성이 이 값 미만이고
    BETRAY_AMBITION: 60,   // 야망이 이 값 이상이면 배신
    BETRAY_LIKE: -30,      // 배신 해결 시 그 인물 호감 변화
    REORG_LOYALTY: 25,     // 개편: 약해진 파벌 소속 내 사람 충성 감소
    RETRY_RISK_CAP: 50,    // '이 시즌부터 다시' 때 팽 위험 상한
  };
  // 사원→대리, 대리→과장, 과장→팀장, 팀장→임원, 임원→사장
  // Task 5 밸런스: 균형형 전략 시드 1~100 사장 도달 60~95%
  const THRESHOLDS = [50, 75, 108, 141, 174];
  // 박대리 주간 성장: 직급(내 rank)별 고정량 × (0.8~1.2 난수)
  const RIVAL_PERF = [4.5, 5, 5.5, 6.5, 7]; // Task 5 밸런스
  const RIVAL_VIS = [0.03, 0.03, 0.025, 0.025, 0.02];

  // 초기 파벌: kim·lee·park = A, yoon·choi = B (박대리는 라이벌이지만 A 라인)
  // 소속(side): 박대리만 'rival', 나머지는 'none'. 충성(loyalty)은 내 사람일 때만 의미가 있다.
  const NPC0 = {
    kim: { like: 0, faction: 'A', role: '팀장', side: 'none', loyalty: 0 },
    park: { like: 0, faction: 'A', role: '대리(라이벌)', side: 'rival', loyalty: 0 },
    lee: { like: 0, faction: 'A', role: '과장', side: 'none', loyalty: 0 },
    choi: { like: 0, faction: 'B', role: '주임', side: 'none', loyalty: 0 },
    yoon: { like: 0, faction: 'B', role: '상무', side: 'none', loyalty: 0 },
  };
  // 일반 직원 15명 + 설태하: 파벌은 부서로 정한다(npcs.js DEPT_FACTION)
  for (const n of ROSTER) if (!NPC0[n.id]) {
    const f = ROSTER_MOD.DEPT_FACTION[n.dept];
    if (!f) throw new Error('unknown dept (DEPT_FACTION에 없음): ' + n.dept + ' / ' + n.id);
    NPC0[n.id] = { like: 0, faction: f, side: 'none', loyalty: 0 };
  }

  const TRAITS = ['flatter', 'appeal', 'network', 'ally'];
  // 내 아바타(사원증 사진): 일러스트 주인공 둘 중 하나(m1 남자 신입 · f1 여자 신입). 표정·직급 장식은 화면(ui.js)이 상태에서 정한다.
  const AVATAR_HEROES = ['m1', 'f1'];
  const AVATAR_DEFAULT = { hero: 'm1' };
  // 모르는 값·옛 저장(얼굴·머리·안경·옷 조합)·없음은 기본 주인공으로 (던지지 않는다: 저장은 지우지 않는다)
  function normAvatar(a) {
    return { hero: a && typeof a === 'object' && AVATAR_HEROES.includes(a.hero) ? a.hero : AVATAR_DEFAULT.hero };
  }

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

  function newGame(seed, trait, avatar) {
    if (!TRAITS.includes(trait)) throw new Error('unknown trait: ' + trait);
    const s = {
      seed, rngState: seed | 0, avatar: normAvatar(avatar),
      week: 1, season: 1, rank: 0,
      hp: 80, perf: 0, vis: 0.3, gossip: 0, paengRisk: 10, fails: 0,
      fitness: 0, lastGym: 1, // 단련, 마지막으로 운동한(또는 단련이 빠진) 절대 주
      npcs: copy(NPC0),
      rival: { perf: 0, vis: 0.3 },
      pending: [], log: [], ending: null, history: [], usedEvents: [], reports: [],
    };
    // 특성: 시작 이점
    if (trait === 'flatter') { s.npcs.kim.like += 15; s.npcs.yoon.like += 5; }
    if (trait === 'appeal') { s.vis += 0.15; }
    if (trait === 'network') { s.npcs.lee.like += 8; s.npcs.choi.like += 8; }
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
    if (typeof s.fitness === 'number') s.fitness = clampN(s.fitness, 0, K.FIT_MAX);
    for (const id of Object.keys(s.npcs)) {
      s.npcs[id].like = clampN(s.npcs[id].like, -100, 100);
      if (typeof s.npcs[id].loyalty === 'number') s.npcs[id].loyalty = clampN(s.npcs[id].loyalty, 0, 100);
    }
    s.rival.vis = clampN(s.rival.vis, 0, 1);
    s.rival.perf = Math.max(0, s.rival.perf);
    return s;
  }

  function checkAlloc(alloc) {
    if (!alloc || typeof alloc !== 'object') throw new Error('alloc required');
    for (const k of Object.keys(alloc)) if (!KEYS.includes(k) && k !== 'target') throw new Error('unknown action: ' + k);
    let sum = 0;
    const a = {};
    for (const k of KEYS) {
      const v = alloc[k] === undefined ? 0 : alloc[k];
      if (!Number.isInteger(v) || v < 0) throw new Error('bad slot count: ' + k + '=' + v);
      a[k] = v; sum += v;
    }
    if (sum !== SLOTS) throw new Error('alloc must sum to ' + SLOTS + ' (got ' + sum + ')');
    if (a.recruit > 0) {
      if (typeof alloc.target !== 'string') throw new Error('recruit needs target');
      if (!STATS[alloc.target]) throw new Error('unknown target: ' + alloc.target);
      if (NO_RECRUIT.includes(alloc.target)) throw new Error('cannot recruit: ' + alloc.target);
      a.target = alloc.target;
    }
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
    // 단련(이번 주 운동 전 값)만큼 행동의 체력 소모가 준다. 휴식·운동의 회복은 그대로.
    const fit = s.fitness || 0, cut = 1 - fit * K.FIT_CUT;
    s.hp += (a.work * K.WORK_HP + a.pitch * K.PITCH_HP + a.boss * K.BOSS_HP
      + a.peers * K.PEERS_HP + a.intel * K.INTEL_HP) * cut + a.rest * K.REST_HP;
    // 운동: 체력 +, 단련 +. 운동 없이 FIT_DECAY_WEEKS주가 지나면 단련 −1(그때부터 다시 센다)
    const nowAbs = absWeek(s);
    if (typeof s.lastGym !== 'number') s.lastGym = nowAbs;
    if (a.gym > 0) {
      s.hp += a.gym * K.GYM_HP;
      s.fitness = Math.min(K.FIT_MAX, fit + a.gym * K.GYM_FIT);
      s.lastGym = nowAbs;
    } else if (nowAbs - s.lastGym >= K.FIT_DECAY_WEEKS) {
      s.fitness = Math.max(0, fit - 1);
      s.lastGym = nowAbs;
    } else s.fitness = fit;
    s.npcs[boss].like += a.boss * K.BOSS_LIKE;
    for (const id of peerIds) s.npcs[id].like += a.peers * K.PEERS_LIKE;
    // 나대면 동료(상사 아닌 kim/lee/choi)와 라이벌이 싫어한다
    for (const id of peerIds) s.npcs[id].like += a.pitch * K.PITCH_PEER_LIKE;
    s.npcs.park.like += a.pitch * K.PITCH_RIVAL_LIKE;

    // 일은 사람이 한다: 내 사람의 실무→perf, 화술→vis, 인맥→동료 호감. 충성은 매주 조금씩 떨어진다.
    for (const id of sideIds(s, 'me')) {
      const st = STATS[id];
      s.perf += st.work * K.ALLY_WORK;
      s.vis += st.talk * K.ALLY_TALK;
      for (const p of peerIds) s.npcs[p].like += st.net * K.ALLY_NET;
      s.npcs[id].loyalty -= K.LOYALTY_DECAY;
    }
    if (a.recruit > 0) {
      s.hp += a.recruit * K.RECRUIT_HP * cut;
      const n = s.npcs[a.target];
      if (n.side === 'me') { n.loyalty += a.recruit * K.RECRUIT_LOYALTY; n.like = clampN(n.like + a.recruit * K.RECRUIT_LIKE, -100, 100); }
      else {
        n.like = clampN(n.like + a.recruit * K.RECRUIT_LIKE, -100, 100);
        if (n.like >= E.RECRUIT_MIN_LIKE && rng(s) < recruitChance(s, a.target)) { n.side = 'me'; n.loyalty = E.RECRUIT_LOYALTY0; }
      }
    }

    Object.assign(s, rivalWeek(s));
    s.betrayer = betrayalCheck(s); // 화면이 배신 카드의 {who}를 채울 수 있게 기록

    s.history.push({ rank: s.rank, alloc: a });
    s.log.push({ season: s.season, week: s.week, alloc: a });
    if (s.week < WEEKS) s.week += 1;
    return clamp(s);
  }

  // 시즌을 이어 센 절대 주(1시즌 1주 = 1)
  function absWeek(state) { return (state.season - 1) * WEEKS + state.week; }

  // 박대리가 한 주 성장한 새 State (seeded rng 사용)
  function rivalWeek(state) {
    const s = copy(state);
    const r = Math.min(s.rank, RIVAL_PERF.length - 1);
    s.rival.perf += RIVAL_PERF[r] * (0.8 + 0.4 * rng(s));
    s.rival.vis += RIVAL_VIS[r] * (0.8 + 0.4 * rng(s));
    // 박대리도 일정 확률로 중립 1명을 자기 편으로 데려간다(윤상무 제외)
    if (rng(s) < E.RIVAL_RECRUIT_P) {
      const pool = Object.keys(s.npcs).filter(id => s.npcs[id].side === 'none' && !NO_RECRUIT.includes(id));
      if (pool.length) s.npcs[pool[Math.floor(rng(s) * pool.length)]].side = 'rival';
    }
    return clamp(s);
  }
  function rivalScore(state) { return state.rival.perf * state.rival.vis + power(state, 'rival'); }

  // ---- 인물: 세력·등용·배신 ----
  function sideIds(state, side) { return Object.keys(state.npcs).filter(id => state.npcs[id].side === side && STATS[id]); }
  // 세력 = 해당 편 인물 능력치 합 × POWER_W
  function power(state, side) {
    let sum = 0;
    for (const id of sideIds(state, side)) { const st = STATS[id]; sum += st.work + st.talk + st.net + st.ambition; }
    return sum * E.POWER_W;
  }
  // '내 사람 제안' 성공 확률: 호감↑, 나보다 직급이 낮을수록↑, 야망↑이면↓, 박대리 편이면 낮음
  function recruitChance(state, id) {
    const n = state.npcs[id];
    if (!n || !STATS[id] || NO_RECRUIT.includes(id) || n.side === 'me' || n.like < E.RECRUIT_MIN_LIKE) return 0;
    let p = E.RC_BASE + (n.like - 60) * E.RC_LIKE + (state.rank - NPC_RANK[id]) * E.RC_RANK
      - (STATS[id].ambition - 50) * E.RC_AMB;
    if (n.side === 'rival') p *= E.RC_RIVAL;
    return clampN(p, E.RC_MIN, E.RC_MAX);
  }
  // 배신할 내 사람(충성 < 30, 야망 ≥ 60) 중 명단 순서로 첫 사람의 id, 없으면 null
  function betrayalCheck(state) {
    for (const n of ROSTER) {
      const x = state.npcs[n.id];
      if (x && x.side === 'me' && x.loyalty < E.BETRAY_LOYALTY && n.stats.ambition >= E.BETRAY_AMBITION) return n.id;
    }
    return null;
  }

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
      + peerAvg * E.PEER_LIKE_W + state.gossip * E.NETWORK_W + power(state, 'me');
  }

  // 인사 개편: season % 3 === 0 일 때 한쪽 파벌이 약해진다
  function reorg(state) {
    if (state.season % E.REORG_EVERY !== 0) return state;
    const s = copy(state);
    s.weakFaction = rng(s) < 0.5 ? 'A' : 'B';
    const leaned = CORE.some(id => s.npcs[id].faction === s.weakFaction && s.npcs[id].like >= E.REORG_LEAN);
    if (leaned) s.paengRisk += E.REORG_RISK;
    // 약해진 파벌 소속 내 사람은 충성이 크게 떨어진다
    for (const id of sideIds(s, 'me')) if (s.npcs[id].faction === s.weakFaction) s.npcs[id].loyalty -= E.REORG_LOYALTY;
    return clamp(s);
  }

  // 6주차 끝에 호출. 결과를 lastEval에 기록하고 달력을 넘긴다.
  function evaluate(state) {
    let s = copy(state);
    const sc = score(s), rv = rivalScore(s);
    // 직급별 세력 하한(대리→과장부터): 내 사람이 없으면 위로 못 간다
    const pw = power(s, 'me'), pwMin = E.POWER_MIN[s.rank] || 0;
    const powerOk = pw >= pwMin;
    // 인사철 화면·회고가 읽는 성적표(평가 직전 수치). result는 아래에서 채운다.
    const report = { season: s.season, rank: s.rank, score: sc, rival: rv, threshold: THRESHOLDS[s.rank],
      power: pw, powerMin: pwMin, result: null };
    if (sc >= THRESHOLDS[s.rank] && sc > rv && powerOk) {
      s.rank += 1; s.fails = 0; s.perf *= E.PERF_KEEP; s.rival.perf *= E.RIVAL_KEEP;
      if (s.rank >= RANKS.length - 1) { s.lastEval = 'ceo'; s.ending = 'ceo'; }
      else s.lastEval = 'promoted';
    } else {
      s.fails += 1; s.paengRisk += E.FAIL_RISK;
      s = clamp(s);
      if (s.fails >= E.MAX_FAILS || s.paengRisk >= 100) { s.lastEval = 'paeng'; s.ending = 'paeng'; }
      else s.lastEval = 'held';
    }
    report.result = s.lastEval;
    s.lastReport = report;
    s.reports = (s.reports || []).concat([report]);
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
    if (betrayalCheck(state)) {
      const bt = EVENTS.find(c => c.id === 'betray') || deck.find(c => c.id === 'betray');
      if (bt) return bt;
    }
    const used = state.usedEvents || [];
    const fresh = (c) => !SPECIAL_EVENTS.includes(c.id) && !used.includes(c.id);
    const r = { rngState: state.rngState };
    const pick = (list) => list[Math.floor(rng(r) * list.length)];
    const notLast = (list) => { const l = list.filter(c => c.id !== state.lastEvent); return l.length ? l : list; };
    const anyCards = (d) => d.filter(c => c.rank === 'any' && !SPECIAL_EVENTS.includes(c.id) && !(c.once && used.includes(c.id)));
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
    if (card.id === 'betray') {
      // 배신자(런타임 대상)는 선택에 따라 박대리 편 또는 중립이 된다
      const who = (state.betrayer && state.npcs[state.betrayer] && state.npcs[state.betrayer].side === 'me')
        ? state.betrayer : betrayalCheck(state);
      if (who) {
        s.npcs[who].side = ch.betray === 'rival' ? 'rival' : 'none';
        s.npcs[who].loyalty = 0;
        s.npcs[who].like += E.BETRAY_LIKE;
        s.lastBetrayer = who;
      }
      s.betrayer = null;
    }
    if (ch.history) s.lastHistory = ch.history;
    if (ch.later) {
      const abs = (s.season - 1) * WEEKS + s.week + ch.later.weeks; // 시즌을 이어 센 절대 주
      s.pending.push({
        dueSeason: Math.floor((abs - 1) / WEEKS) + 1, dueWeek: (abs - 1) % WEEKS + 1,
        fx: ch.later.fx, text: ch.later.text,
      });
    }
    s.usedEvents = (s.usedEvents || []).slice();
    if (!SPECIAL_EVENTS.includes(card.id) && !s.usedEvents.includes(card.id)) s.usedEvents.push(card.id);
    // 공용 카드를 한 바퀴 다 쓰면 once 아닌 공용 id만 비워 다음 바퀴를 연다
    const anys = (deck || EVENTS).filter(c => c.rank === 'any' && !SPECIAL_EVENTS.includes(c.id) && !c.once);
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

  // 한 주를 끝까지 진행한 새 State. choose(card, state) → 선택지 index.
  // (betray 카드면 state.betrayer가 대상 npc id — 화면은 카드 문구의 {who}를 그 이름으로 바꾼다)
  // planWeek는 week를 올려 두므로, 사건·지연효과는 원래 주 기준으로 처리하고 달력은 마지막에 한 번만 넘긴다.
  function advance(state, alloc, choose, deck) {
    if (state.ending) return state;
    const b = beginWeek(state, alloc, deck);
    if (!b.card) return b.state;
    return finishWeek(b.state, b.card.id, choose(b.card, b.state), deck);
  }

  // 화면용 두 단계(advance와 같은 계산을 둘로 나눔): 계획 확정 → 카드 보여 주기 → 선택 → 마무리.
  // beginWeek: 계획을 적용하고 이번 주 카드를 뽑는다. week는 그대로(사건은 이 주 기준).
  //   → { state, card } — 체력 0이면 card는 null이고 state.ending === 'burnout'.
  //   이 중간 state는 저장하지 않는다(다시 계획하면 두 번 적용된다). 저장은 finishWeek 뒤에.
  function beginWeek(state, alloc, deck) {
    if (state.ending) return { state, card: null };
    const wk = state.week;
    const s = planWeek(state, alloc);
    s.week = wk;
    if (s.hp <= 0) { s.ending = 'burnout'; return { state: s, card: null }; }
    // 정보 수집으로 미리 본 카드(nextCard)가 있으면 그 카드. 단, 강제 카드(폭로·배신)가 우선이다.
    const preview = s.nextCard;
    delete s.nextCard;
    let card = drawEvent(s, deck);
    if (preview && !SPECIAL_EVENTS.includes(card.id)) {
      const pc = (deck || EVENTS).find(c => c.id === preview) || EVENTS.find(c => c.id === preview);
      if (pc) card = pc;
    }
    return { state: s, card };
  }
  // finishWeek: beginWeek가 준 state에 선택을 적용하고, 지연 효과·(6주차면) 인사철 평가·달력 넘김까지 한다.
  function finishWeek(state, cardId, choiceIdx, deck) {
    const wk = state.week;
    let s = resolveEvent(state, cardId, choiceIdx, deck);
    s = tickPending(s);
    if (s.ending) return s;
    if (s.hp <= 0) { s.ending = 'burnout'; return s; } // 사건·지연 효과로 쓰러진 경우
    if (wk >= WEEKS) s = evaluate(s);
    else s.week = wk + 1;
    return withPreview(s, deck);
  }

  // 이번 주에 정보 수집(intel ≥ 1)을 했으면 다음 주 카드를 지금 뽑아 nextCard(id)에 둔다("다음 사건 미리 보기").
  // 강제 카드(폭로·배신)는 미리 볼 수 없다. drawEvent는 state를 바꾸지 않으므로 결정성은 그대로다.
  function withPreview(state, deck) {
    if (state.ending) return state;
    const last = state.history[state.history.length - 1];
    if (!last || !(last.alloc.intel >= 1)) return state;
    const c = drawEvent(state, deck);
    if (SPECIAL_EVENTS.includes(c.id)) return state;
    const s = copy(state);
    s.nextCard = c.id;
    return s;
  }

  // 화면용 팽 위험 표시. 최근 2주 안에 정보 수집을 했으면 정확한 값, 아니면 5 단위로 반올림한 ±15 범위.
  const RISK_BAND = 15;
  function riskView(state) {
    const v = state.paengRisk;
    const recent = state.history.slice(-2);
    if (recent.some(h => h.alloc && h.alloc.intel >= 1)) return { lo: v, hi: v, exact: true };
    const c = Math.round(v / 5) * 5;
    return { lo: Math.max(0, c - RISK_BAND), hi: Math.min(100, c + RISK_BAND), exact: false };
  }

  function npcLikeAvg(state) {
    return CORE.reduce((a, id) => a + state.npcs[id].like, 0) / CORE.length;
  }
  // 사표(범려 엔딩) 조건: 과장 이상, perf 기준 이상, 핵심 5명 평균 호감 30 이상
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
  // 공정한 재도전: 탈락 횟수는 0으로, 팽 위험은 RETRY_RISK_CAP 이하로 되돌린다(바로 다시 팽 당하지 않게)
  function retrySeason(state) {
    if (!state.checkpoint) return null;
    const s = copy(state.checkpoint);
    s.ending = null;
    s.fails = 0;
    s.paengRisk = Math.min(s.paengRisk, E.RETRY_RISK_CAP);
    return withCheckpoint(s);
  }

  // 나중에 명단에 들어온 인물: 그 전 저장에 없으면 기본값으로 채운다(저장을 버리지 않는다). 다른 인물이 빠진 저장은 여전히 null.
  const ADDED_LATER = ['duke'];
  function fillAdded(npcs) {
    for (const id of ADDED_LATER) if (NPC0[id] && npcs && typeof npcs === 'object' && !npcs[id]) npcs[id] = copy(NPC0[id]);
  }
  // v2(Task 5b): npcs가 20명(지금은 21명)이고 각자 side/loyalty를 가진다. v1 저장은 읽지 않는다(null) — 키도 v2로 바꿔 옛 저장과 섞이지 않게 한다.
  const SAVE_VERSION = 2, SAVE_KEY = 'paeng.save.v2', META_KEY = 'paeng.meta.v1';
  const REQUIRED = { week: 'number', season: 'number', rank: 'number', hp: 'number', perf: 'number', vis: 'number',
    gossip: 'number', paengRisk: 'number', fails: 'number', rngState: 'number' };
  function serialize(state) { return JSON.stringify(Object.assign({ v: SAVE_VERSION }, state)); }
  function deserialize(str) {
    let o;
    try { o = JSON.parse(str); } catch (e) { return null; }
    if (!o || typeof o !== 'object' || o.v !== SAVE_VERSION) return null;
    for (const k of Object.keys(REQUIRED)) if (typeof o[k] !== REQUIRED[k]) return null;
    if (!o.npcs || typeof o.npcs !== 'object' || !o.rival || typeof o.rival !== 'object') return null;
    fillAdded(o.npcs);
    if (o.checkpoint && typeof o.checkpoint === 'object') fillAdded(o.checkpoint.npcs);
    for (const id of Object.keys(NPC0)) {
      const n = o.npcs[id];
      if (!n || typeof n.like !== 'number' || typeof n.loyalty !== 'number' || !SIDES.includes(n.side)) return null;
    }
    if (!Array.isArray(o.pending) || !Array.isArray(o.log) || !Array.isArray(o.history)) return null;
    // 운동이 생기기 전 저장도 읽는다: 단련 0, 마지막 운동 = 지금
    if (o.fitness === undefined) o.fitness = 0;
    if (o.lastGym === undefined) o.lastGym = absWeek(o);
    if (typeof o.fitness !== 'number' || typeof o.lastGym !== 'number') return null;
    // 아바타가 생기기 전 저장도 읽는다: 기본 모습(저장은 지우지 않는다). checkpoint도 같이 맞춘다(이 시즌부터 다시)
    o.avatar = normAvatar(o.avatar);
    if (o.checkpoint && typeof o.checkpoint === 'object') o.checkpoint.avatar = normAvatar(o.checkpoint.avatar || o.avatar);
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
    advance, beginWeek, finishWeek, riskView, canQuit, quit, retrySeason, serialize, deserialize, saveGame, loadGame, saveMeta, loadMeta,
    CORE, NO_RECRUIT, ADDED_LATER, AVATAR_HEROES, AVATAR_DEFAULT, normAvatar, power, recruitChance, betrayalCheck, absWeek };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PaengSim = api;
})(typeof window !== 'undefined' ? window : this);
