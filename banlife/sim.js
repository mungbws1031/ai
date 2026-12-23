/*
 * sim.js — '우리 반 생존기'의 화면과 무관한 계산 (UMD: window.BanSim / require)
 * 브라우저에선 kids.js, events.js를 sim.js보다 먼저 로드한다.
 *
 * 흐름(한 주): beginWeek(state, alloc) → {state, card}  // 계획 적용 + 이번 주 카드
 *              finishWeek(state, choiceIdx) → {state, report}  // 선택 효과·지연 효과·한 주 마무리·행사·엔딩
 *  · 1학기 1~10주, 2학기 11~20주. 5·15주 모둠 발표회, 10주 반장 선거, 20주 학예회(엔딩).
 *  · 위기(모둠 해체 'breakup', 외톨이 위기 'alone')는 retryTerm으로 그 학기 처음부터 다시(횟수 제한 없음).
 *  · 모든 값은 늘 범위 안: energy 0..100, vis 0..1, lonely 0..100, like −100..100, bond 0..100, skill·mis ≥ 0.
 */
(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const KM = isNode ? require('./kids.js') : root.BanKids;
  const EM = isNode ? require('./events.js') : root.BanEvents;
  const KIDS = KM.KIDS, GROUPS = KM.GROUPS, RIVAL = KM.RIVAL;
  const EVENTS = EM.EVENTS;
  const EV_BY = {}; for (const e of EVENTS) EV_BY[e.id] = e;
  const POWER = {}; for (const k of KIDS) POWER[k.id] = k.power;
  const KID_IDS = KIDS.map(k => k.id);

  const KEYS = ['study', 'raise', 'teacher', 'play', 'care', 'look', 'rest'];
  const SLOTS = 5, TERM_WEEKS = 10, LAST_WEEK = 20;
  const GROUP_WEEKS = [5, 15], ELECTION_WEEK = 10;

  // 칸 1개당 효과
  const K = {
    STUDY_SKILL: 6, STUDY_EN: -2,
    RAISE_VIS: 0.08, RAISE_EN: -2, RAISE_FREE: 1, RAISE_LIKE: -2,  // 2칸째부터 칸마다 반 친구 마음 −2
    TEACHER_LIKE: 5, TEACHER_EN: -1, TEACHER_FREE: 2, TEACHER_PEER: -2, // 3칸째부터 칸마다 반 친구 −2
    PLAY_ALL: 2, PLAY_ALL_MORE: 1, PLAY_GROUP: 1,  // 놀기 첫 칸은 반 친구 +2, 그다음 칸은 +1
    PLAY_BOND: 2, PLAY_LONELY: -2, PLAY_EN: -1,
    CARE_LIKE: 15, CARE_BOND: 15, CARE_EN: -1,
    REST_EN: 10,
    VIS_DECAY: 0.04,
    NO_PLAY_DRIFT: -1,     // 같이 놀기 0칸인 주: 반 친구 마음 −1
    BOND_DECAY: 3, HURT_BOND: 30,
    MIS_DECAY: 2, GOSSIP_MIS: 20, GOSSIP_ALL: -1, CLEAR_AT: 60,
    MIS_BUZZ: 30, MIS_BUZZ_LIKE: -1, MIS_BUZZ_LONELY: 2, // 오해 30↑인 주: 수군거림(반 친구 −1, 외톨이 위험 +2)
    SICK_EN: 40, SICK_SKILL: -5, SICK_LIKE: -2,
    BUDDY_MIN_LIKE: 60, BUDDY_P: 0.45, BUDDY_P_LIKE: 0.015, BUDDY_BOND0: 60,
    LONELY_LOW: 15, LONELY_LOW_UP: 8, LONELY_MID: 30, LONELY_MID_UP: 2, LONELY_OK_DOWN: -4, LONELY_BUDDY: -3,
    RIVAL_VIS: 0.03,
    VACATION_EN: 20,
    RETRY_LONELY: 30,
  };
  // 행사 계수
  const E = {
    G_SKILL: 0.35, G_VIS: 20, G_POWER: 4, G_LIKE: 0.3, G_TEACHER: 0.1,
    HELP_LIKE: 20,                 // 이 마음 이상인 모둠 친구만 힘을 보탠다
    BREAKUP_LIKE: 15,              // 돕는 친구 0명 + 평균 마음 이것 미만 → 모둠 해체
    STARS: { 5: [40, 70, 88], 15: [70, 125, 150] }, // 별 1·2·3 기준
    V_LIKE: 0.5, V_BUDDY: 20, V_VIS: 60, V_MIS: 0.3, V_RIVAL_BASE: 25, V_RIVAL_VIS: 40, V_RAND: 20, V_WIN: 6,
    // '모두의 친구': 평균 마음이 END_FRIENDS 이상이거나, 단짝이 END_BUDDIES명 이상이면서 평균 END_FRIENDS_CARE 이상.
    // 한 주에 놀기 1칸만 넣어도 평균이 50 안팎이 되므로, 40 하나로 자르면 '나답게'가 나올 자리가 없다.
    END_FRIENDS: 60, END_FRIENDS_CARE: 40, END_BUDDIES: 4, END_LEADER_STARS: 5, END_RIVAL_FRIEND: 50,
  };
  const ENDING_ORDER = ['president', 'leader', 'friends', 'myself', 'breakup', 'alone'];
  const CRISES = ['breakup', 'alone'];

  const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
  const copy = (s) => JSON.parse(JSON.stringify(s));

  // mulberry32 — state.rngState를 진행시킨다
  function rng(state) {
    state.rngState = (state.rngState + 0x6D2B79F5) | 0;
    let t = state.rngState;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function termOf(week) { return week <= TERM_WEEKS ? 1 : 2; }
  function groupOf(state) { return GROUPS[termOf(state.week)]; }
  function classmates() { return KID_IDS; }

  function newGame(seed) {
    const s = {
      v: 1, seed: seed | 0, rngState: seed | 0,
      week: 1, energy: 80, skill: 0, vis: 0.3, mis: 0, lonely: 10,
      kids: {}, teacher: 10, rivalVis: 0.4,
      pending: [], usedEvents: [], log: [], stars: {}, president: null,
      nextCard: null, looked: false, hurtBy: null, lostVote: false, retries: 0,
      plan: null, card: null, ending: null, badges: [],
    };
    for (const id of KID_IDS) s.kids[id] = { like: 10, buddy: false, bond: 0 };
    s.nextCard = pickNext(s);
    return withCheckpoint(clamp(s));
  }

  function withCheckpoint(state) {
    const s = copy(state);
    delete s.checkpoint;
    s.checkpoint = copy(s);
    return s;
  }

  function clamp(state) {
    const s = state;
    s.energy = clampN(s.energy, 0, 100);
    s.vis = clampN(s.vis, 0, 1);
    s.skill = Math.max(0, s.skill);
    s.mis = Math.max(0, s.mis);
    s.lonely = clampN(s.lonely, 0, 100);
    s.teacher = clampN(s.teacher, -100, 100);
    s.rivalVis = clampN(s.rivalVis, 0, 1);
    for (const id of KID_IDS) {
      const k = s.kids[id];
      k.like = clampN(k.like, -100, 100);
      k.bond = clampN(k.bond, 0, 100);
    }
    return s;
  }

  function checkAlloc(alloc) {
    if (!alloc || typeof alloc !== 'object') throw new Error('alloc required');
    for (const k of Object.keys(alloc)) if (!KEYS.includes(k) && k !== 'target') throw new Error('unknown action: ' + k);
    const a = {}; let sum = 0;
    for (const k of KEYS) {
      const v = alloc[k] === undefined ? 0 : alloc[k];
      if (!Number.isInteger(v) || v < 0) throw new Error('bad slot count: ' + k + '=' + v);
      a[k] = v; sum += v;
    }
    if (sum !== SLOTS) throw new Error('alloc must sum to ' + SLOTS + ' (got ' + sum + ')');
    if (a.care > 0) {
      if (!KID_IDS.includes(alloc.target)) throw new Error('care needs target');
      a.target = alloc.target;
    }
    return a;
  }

  // ---- 마음 바꾸기 도우미 ----
  function addLike(s, id, n) {
    if (id === 'teacher') s.teacher += n;
    else if (s.kids[id]) s.kids[id].like += n;
  }
  function addAll(s, n) { for (const id of KID_IDS) s.kids[id].like += n; }
  function avgLike(s, ids) {
    ids = ids || KID_IDS;
    return ids.reduce((a, id) => a + s.kids[id].like, 0) / ids.length;
  }
  function buddies(s) { return KID_IDS.filter(id => s.kids[id].buddy); }

  // fx 적용. who는 '$who'를 바꿀 실제 id
  function applyFx(s, fx, who) {
    if (!fx) return;
    const rid = (id) => (id === '$who' ? who : id);
    if (fx.energy) s.energy += fx.energy;
    if (fx.skill) s.skill += fx.skill;
    if (fx.vis) s.vis += fx.vis;
    if (fx.mis) s.mis += fx.mis;
    if (fx.lonely) s.lonely += fx.lonely;
    if (fx.all) addAll(s, fx.all);
    if (fx.group) for (const id of groupOf(s)) s.kids[id].like += fx.group;
    if (fx.like) for (const id of Object.keys(fx.like)) { const r = rid(id); if (r) addLike(s, r, fx.like[id]); }
    if (fx.bond) for (const id of Object.keys(fx.bond)) { const r = rid(id); if (r && s.kids[r]) s.kids[r].bond += fx.bond[id]; }
    if (fx.unbuddy) { const r = rid(fx.unbuddy); if (r && s.kids[r]) { s.kids[r].buddy = false; s.kids[r].bond = 0; } }
  }

  // ---- 카드 고르기 ----
  // 강제 카드(우선순위): 선거 진 뒤 → 서운함 → 오해 풀기. 없으면 이번 학기 + 공용에서 아직 안 나온 카드.
  function forcedNext(s) {
    if (s.lostVote) return 'lost_vote';
    const hurt = buddies(s).find(id => s.kids[id].bond < K.HURT_BOND);
    if (hurt) return 'hurt';
    if (s.mis >= K.CLEAR_AT) return 'clear_up';
    return null;
  }
  function pickNext(s) {
    const f = forcedNext(s);
    if (f) return f;
    const term = termOf(s.week);
    let pool = EVENTS.filter(e => (e.term === term || e.term === 'any') && !s.usedEvents.includes(e.id));
    if (!pool.length) pool = EVENTS.filter(e => e.term === term || e.term === 'any');
    return pool[Math.floor(rng(s) * pool.length)].id;
  }
  // 카드의 실제 대상(hurt면 우정이 가장 낮은 단짝)
  function cardWho(s, card) {
    if (card.who !== '$who') return card.who || null;
    const list = buddies(s).sort((a, b) => s.kids[a].bond - s.kids[b].bond);
    return list[0] || null;
  }

  // ---- 한 주 시작: 계획 적용 + 카드 ----
  function beginWeek(state, alloc) {
    if (state.ending) throw new Error('game over');
    if (state.plan) throw new Error('week already begun');
    const a = checkAlloc(alloc);
    const s = copy(state);
    const notes = [];
    s.skill += a.study * K.STUDY_SKILL * (0.9 + 0.2 * rng(s));
    s.vis += a.raise * K.RAISE_VIS - K.VIS_DECAY;
    s.energy += a.study * K.STUDY_EN + a.raise * K.RAISE_EN + a.teacher * K.TEACHER_EN
      + a.play * K.PLAY_EN + a.care * K.CARE_EN + a.rest * K.REST_EN;
    addAll(s, Math.max(0, a.raise - K.RAISE_FREE) * K.RAISE_LIKE);
    s.teacher += a.teacher * K.TEACHER_LIKE;
    addAll(s, Math.max(0, a.teacher - K.TEACHER_FREE) * K.TEACHER_PEER);
    if (a.play > 0) {
      addAll(s, K.PLAY_ALL + (a.play - 1) * K.PLAY_ALL_MORE);
      for (const id of groupOf(s)) s.kids[id].like += a.play * K.PLAY_GROUP;
      for (const id of buddies(s)) s.kids[id].bond += a.play * K.PLAY_BOND;
      s.lonely += a.play * K.PLAY_LONELY;
    } else addAll(s, K.NO_PLAY_DRIFT);
    if (a.care > 0) {
      const k = s.kids[a.target];
      k.like += a.care * K.CARE_LIKE;
      if (k.buddy) k.bond += a.care * K.CARE_BOND;
      else if (k.like >= K.BUDDY_MIN_LIKE) {
        if (rng(s) < buddyChance(s, a.target)) { k.buddy = true; k.bond = K.BUDDY_BOND0; notes.push({ kind: 'buddy', id: a.target }); }
        else notes.push({ kind: 'buddy_no', id: a.target });
      }
    }
    s.plan = a;
    s.planNotes = notes;
    const id = s.nextCard || pickNext(s);
    s.nextCard = null;
    s.card = { id, who: cardWho(s, EV_BY[id]) };
    return { state: clamp(s), card: EV_BY[id] };
  }
  function buddyChance(s, id) {
    const k = s.kids[id];
    if (!k || k.buddy || k.like < K.BUDDY_MIN_LIKE) return 0;
    return clampN(K.BUDDY_P + (k.like - K.BUDDY_MIN_LIKE) * K.BUDDY_P_LIKE, 0.05, 0.95);
  }

  // ---- 한 주 마무리 ----
  function finishWeek(state, choiceIdx) {
    if (!state.plan || !state.card) throw new Error('beginWeek first');
    const s = copy(state);
    const card = EV_BY[s.card.id];
    const ch = card.choices[choiceIdx];
    if (!ch) throw new Error('bad choice: ' + choiceIdx);
    const who = s.card.who;
    const report = { week: s.week, card: card.id, choice: choiceIdx, who, hero: ch.hero || null,
      planNotes: s.planNotes || [], later: [], notes: [], event: null };

    // 1) 선택 효과
    applyFx(s, ch.fx, who);
    if (ch.tag === 'gossip') { s.mis += K.GOSSIP_MIS; addAll(s, K.GOSSIP_ALL); }
    if (ch.later) s.pending.push({ due: s.week + ch.later.weeks, fx: ch.later.fx, text: ch.later.text, who });
    if (card.id === 'lost_vote') s.lostVote = false;
    if (card.term !== 'special' && !s.usedEvents.includes(card.id)) s.usedEvents.push(card.id);

    // 2) 지연 효과(이번 주에 돌아오는 것)
    const due = s.pending.filter(p => p.due <= s.week);
    s.pending = s.pending.filter(p => p.due > s.week);
    for (const p of due) { applyFx(s, p.fx, p.who); report.later.push(p.text); }

    // 3) 한 주 마무리: 단짝 우정·오해·라이벌·외톨이 위험·몸살
    for (const id of buddies(s)) s.kids[id].bond -= K.BOND_DECAY;
    if (s.mis >= K.MIS_BUZZ) { addAll(s, K.MIS_BUZZ_LIKE); s.lonely += K.MIS_BUZZ_LONELY; report.notes.push('buzz'); }
    s.mis -= K.MIS_DECAY;
    s.rivalVis += K.RIVAL_VIS;
    clamp(s);
    const avg = avgLike(s);
    s.lonely += avg < K.LONELY_LOW ? K.LONELY_LOW_UP : avg < K.LONELY_MID ? K.LONELY_MID_UP : K.LONELY_OK_DOWN;
    s.lonely += Math.min(3, buddies(s).length) * K.LONELY_BUDDY;
    if (s.energy <= 0) {
      s.energy = K.SICK_EN; s.skill += K.SICK_SKILL; addAll(s, K.SICK_LIKE);
      report.notes.push('sick');
    }
    clamp(s);

    s.log.push({ week: s.week, plan: s.plan, card: card.id, choice: choiceIdx });
    s.looked = s.plan.look > 0;
    s.plan = null; s.card = null; s.planNotes = null;

    // 4) 행사
    if (GROUP_WEEKS.includes(s.week)) {
      const g = groupShow(s);
      report.event = Object.assign({ kind: 'group' }, g);
      if (g.breakup) return endWith(s, 'breakup', report);
      s.stars[s.week] = g.stars;
    }
    if (s.week === ELECTION_WEEK) {
      const v = election(s);
      report.event = Object.assign({ kind: 'election' }, v);
      s.president = v.win;
      if (v.win) { s.vis += 0.05; s.teacher += 5; } else s.lostVote = true;
    }
    // 5) 외톨이 위기
    if (s.lonely >= 100) return endWith(s, 'alone', report);
    // 6) 다음 주
    if (s.week === LAST_WEEK) {
      report.event = { kind: 'festival', avg: avgLike(s) };
      return endWith(s, finalEnding(s), report);
    }
    s.week += 1;
    let out = s;
    if (s.week === TERM_WEEKS + 1) {
      s.energy += K.VACATION_EN;
      report.notes.push('term2');
      clamp(s);
      s.nextCard = pickNext(s);
      out = withCheckpoint(s);
    } else s.nextCard = pickNext(s);
    return { state: clamp(out), report };
  }

  function endWith(s, ending, report) {
    s.ending = ending;
    s.badges = badgesOf(s);
    report.ending = ending;
    return { state: clamp(s), report };
  }

  // 모둠 발표회: 돕는 친구(마음 20↑)의 힘 + 실력 + 존재감 + 평균 마음 + 선생님
  function groupShow(s) {
    const g = groupOf(s);
    const members = g.map(id => ({ id, like: Math.round(s.kids[id].like), helps: s.kids[id].like >= E.HELP_LIKE }));
    const helpers = members.filter(m => m.helps);
    const avg = avgLike(s, g);
    const score = s.skill * E.G_SKILL + s.vis * E.G_VIS + helpers.reduce((a, m) => a + POWER[m.id] * E.G_POWER, 0)
      + avg * E.G_LIKE + Math.max(0, s.teacher) * E.G_TEACHER;
    const breakup = helpers.length === 0 && avg < E.BREAKUP_LIKE;
    const cut = E.STARS[s.week] || E.STARS[15];
    const stars = breakup ? 0 : 1 + (score >= cut[1] ? 1 : 0) + (score >= cut[2] ? 1 : 0);
    return { score: Math.round(score), stars, members, breakup, avg: Math.round(avg) };
  }

  // 반장 선거: 한결 빼고 11명. 난수는 state rng를 쓴다(같은 시드면 같은 결과)
  function election(s) {
    const voters = KID_IDS.filter(id => id !== RIVAL);
    const votes = [];
    let mine = 0;
    for (const id of voters) {
      const k = s.kids[id];
      const me = k.like * E.V_LIKE + (k.buddy ? E.V_BUDDY : 0) + s.vis * E.V_VIS - s.mis * E.V_MIS;
      const them = E.V_RIVAL_BASE + s.rivalVis * E.V_RIVAL_VIS + rng(s) * E.V_RAND;
      const forMe = me > them;
      if (forMe) mine++;
      votes.push({ id, me: forMe });
    }
    return { mine, total: voters.length, win: mine >= E.V_WIN, votes };
  }

  function totalStars(s) { return Object.values(s.stars).reduce((a, b) => a + b, 0); }
  function isEveryonesFriend(s) {
    const avg = avgLike(s);
    return avg >= E.END_FRIENDS || (avg >= E.END_FRIENDS_CARE && buddies(s).length >= E.END_BUDDIES);
  }
  function badgesOf(s) {
    const b = [];
    if (s.president) b.push('president');
    if (totalStars(s) >= E.END_LEADER_STARS) b.push('leader');
    if (isEveryonesFriend(s)) b.push('friends');
    if (s.kids[RIVAL].like >= E.END_RIVAL_FRIEND) b.push('rivalFriend');
    if (buddies(s).length) b.push('buddy');
    return b;
  }
  function finalEnding(s) {
    if (s.president) return 'president';
    if (totalStars(s) >= E.END_LEADER_STARS) return 'leader';
    if (isEveryonesFriend(s)) return 'friends';
    return 'myself';
  }

  // 위기 뒤 이 학기 처음부터 다시: 외톨이 위험은 30 이하로, 난수 흐름은 바꿔서
  function retryTerm(state) {
    if (!state.checkpoint) throw new Error('no checkpoint');
    const s = copy(state.checkpoint);
    s.retries = (state.retries || 0) + 1;
    s.lonely = Math.min(s.lonely, K.RETRY_LONELY);
    s.rngState = (s.rngState ^ Math.imul(s.retries, 0x9E3779B1)) | 0;
    s.nextCard = pickNext(s);
    return withCheckpoint(clamp(s));
  }

  // 화면용: 외톨이 위험 범위(분위기 살피기 안 했을 때)
  function lonelyBand(state) {
    const v = state.lonely;
    if (v < 25) return '낮음';
    if (v < 50) return '조금';
    if (v < 75) return '높음';
    return '아주 높음';
  }

  const api = {
    KEYS, SLOTS, TERM_WEEKS, LAST_WEEK, GROUP_WEEKS, ELECTION_WEEK, K, E, ENDING_ORDER, CRISES,
    newGame, beginWeek, finishWeek, retryTerm, checkAlloc, buddyChance, groupShow, avgLike, buddies,
    termOf, groupOf: (s) => groupOf(s), lonelyBand, totalStars, EV_BY, clamp,
  };
  if (isNode) module.exports = api;
  else root.BanSim = api;
})(typeof window !== 'undefined' ? window : globalThis);
