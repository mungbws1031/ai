/*
 * ui.js — '팽 당하지 마' 화면. 계산은 전부 sim.js(window.PaengSim)가 하고, 여기는 그리기와 입력만 한다.
 * 흐름: 시작 → 주간 계획 → (명단에서 챙길 사람 고르기) → 사건(대화 장면: 대사 → 선택 → 반응) → 결과 → [6주차면 인사철] → … → 결말 → 회고
 * 한 주는 S.beginWeek(계획 적용 + 카드 뽑기) → 선택 → S.finishWeek(선택·지연 효과·평가)로 나눠 진행한다.
 * 저장은 finishWeek 뒤에만 한다(계획만 적용된 중간 상태를 저장하면 다시 계획할 때 두 번 적용된다).
 */
(function () {
  'use strict';
  const S = window.PaengSim;
  const NPCS = window.PaengNPCS.NPCS;
  const HIST = window.PaengHistory.HISTORY;
  const BY = {};
  NPCS.forEach(function (n, i) { BY[n.id] = n; n.order = i; });
  const RANKS = S.RANKS;
  const STAT_KEYS = [['work', '실무'], ['talk', '화술'], ['net', '인맥'], ['ambition', '야망']];
  // 체력 증감은 sim.js 상수에서 읽는다(숫자를 여기 복사하지 않는다)
  const HP_OF = { work: S.K.WORK_HP, pitch: S.K.PITCH_HP, boss: S.K.BOSS_HP, peers: S.K.PEERS_HP, intel: S.K.INTEL_HP, rest: S.K.REST_HP, recruit: S.K.RECRUIT_HP, gym: S.K.GYM_HP };
  function hpTag(k) {
    const v = HP_OF[k];
    return '체력 ' + (v > 0 ? '+' : '−') + Math.abs(v);
  }
  const ACTIONS = [
    { k: 'work', name: '업무', hint: '실제 성과 ↑' },
    { k: 'pitch', name: '보고·어필', hint: '가시성 ↑, 동료는 "나대네"' },
    { k: 'boss', name: '상사 관리', hint: '상사 호감 ↑' },
    { k: 'peers', name: '동료와 밥·커피', hint: '동료 호감 ↑' },
    { k: 'intel', name: '정보 수집', hint: '다음 주 사건 미리 보기, 팽 위험이 정확해진다' },
    { k: 'rest', name: '휴식', hint: '' },
    // 운동: 숫자는 sim.js 상수에서 (예: 체력 +4 · 단련 +1 (행동 체력 소모 −3%))
    { k: 'gym', name: '운동', hint: '' },
    { k: 'recruit', name: '사람 챙기기', hint: '한 사람 호감 크게 ↑, 내 사람 제안' },
  ];
  const LOW_HP = 30;
  function hintOf(x) {
    if (x.k === 'gym') return '단련 +' + S.K.GYM_FIT + ', 행동 체력 소모 −' + r0(S.K.FIT_CUT * S.K.GYM_FIT * 100) + '%' + hpPill('gym');
    return esc(x.hint) + hpPill(x.k, !x.hint);
  }
  function hpPill(k, solo) { return '<span class="hp' + (solo ? ' solo' : '') + '">' + hpTag(k) + '</span>'; }
  const ACT = {}; ACTIONS.forEach(function (a) { ACT[a.k] = a; });
  const DAYS = ['월', '화', '수', '목', '금'];
  const TRAITS = [
    { k: 'flatter', name: '아부형', d: '김팀장이 처음부터 나를 좋게 본다' },
    { k: 'appeal', name: '실력·어필형', d: '내 일이 처음부터 눈에 띈다' },
    { k: 'network', name: '인맥·여론형', d: '이과장·최주임과 이미 말을 튼 사이' },
    { k: 'ally', name: '연대형', d: '이과장과 가까운 사이고 체력이 넉넉하다' },
  ];
  const ENDINGS = {
    ceo: { name: '사장', stamp: '취임', ok: true, line: '사장실 문패에 내 이름이 붙었다. 박대리가 제일 먼저 박수를 쳤다.' },
    paeng: { name: '팽', stamp: '팽', line: '쓸모가 다했다고 한다. 짐 상자는 생각보다 가벼웠다.', history: 'hanxin' },
    burnout: { name: '번아웃', stamp: '방전', line: '어느 월요일 아침, 몸이 출근을 거부했다.' },
    fanli: { name: '범려', stamp: '퇴사', ok: true, line: '공을 세우고 내 발로 나왔다. 새 간판엔 내 이름이 걸렸다.', history: 'fanli' },
    second: { name: '2인자', stamp: '실세', ok: true, line: '사장 의자는 남전무 것. 결재는 내 손을 거쳐 간다.', history: 'xiaohe' },
  };
  const ENDING_ORDER = ['ceo', 'fanli', 'second', 'paeng', 'burnout'];
  const RESULT = { promoted: '승진', held: '유지', paeng: '팽', ceo: '사장' };
  const SIDE = { me: '내 사람', rival: '박대리 편', none: '중립' };
  const DEPT_COLOR = { 영업기획팀: '#2f5d8a', 경영지원팀: '#5b8c5a', 인사팀: '#a05195', 사업본부: '#2d2d34', 개발팀: '#2a7f86', 재무팀: '#8a6a2f' };
  const FACTION_NAME = { A: '김팀장·이과장 라인', B: '윤상무 라인' };
  const PEER_POOL = ['kim', 'lee', 'choi', 'park'];

  const app = document.getElementById('app');
  const zero = function () { const a = {}; S.KEYS.forEach(function (k) { a[k] = 0; }); return a; };
  const ui = {
    screen: 'start', state: null, alloc: zero(), target: null,
    pre: null, mid: null, card: null, scene: null, choice: -1, fired: [], notes: [], evaluated: false,
    rosterMode: 'view', rosterSort: 'rank', quitArm: false, trait: 'appeal', name: '', avatar: S.normAvatar(null),
    focus: null,
  };

  // ---------- 작은 도구 ----------
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function batchim(word) {
    const c = String(word).charCodeAt(String(word).length - 1);
    return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0;
  }
  function josa(word, a, b) { return word + (batchim(word) ? a : b); }
  function clamp01(v) { return Math.max(0, Math.min(1, v)); }
  function r0(v) { return Math.round(v); }
  function sumAlloc(a) { return S.KEYS.reduce(function (t, k) { return t + (a[k] || 0); }, 0); }
  function bar(v, max, cls) {
    return '<div class="bar ' + (cls || '') + '" aria-hidden="true"><i style="width:' + (clamp01(v / max) * 100).toFixed(1) + '%"></i></div>';
  }
  // −100..100 를 가운데 기준으로
  function midBar(v) {
    const p = clamp01(Math.abs(v) / 100) * 50;
    const left = v >= 0 ? 50 : 50 - p;
    return '<div class="bar mid ' + (v < 0 ? 'neg' : '') + '" aria-hidden="true"><i style="left:' + left.toFixed(1) + '%;width:' + p.toFixed(1) + '%"></i></div>';
  }
  function signed(v) { return (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v); }
  function seasonLabel(s) { return s.season + '시즌 ' + s.week + '주차'; }
  function kicker(parts) { return '<p class="kicker">' + parts.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</p>'; }
  function bossOf(s) { return S.bossOf(s); }
  function peersOf(s) { const b = bossOf(s); return PEER_POOL.filter(function (id) { return id !== b; }); }
  function peerAvg(s) { const p = peersOf(s); return p.reduce(function (t, id) { return t + s.npcs[id].like; }, 0) / p.length; }
  function lanOf(n) { return n.lan || DEPT_COLOR[n.dept] || '#8fa3b8'; }
  function roleOf(n) { return '<span>' + esc(n.title || RANKS[n.rank]) + '</span><span class="dp">' + esc(n.dept) + '</span>' + (n.nick ? '<span class="dp">"' + esc(n.nick) + '"</span>' : ''); }

  // ---------- 초상화 ----------
  // 핵심 5명: npcs.js의 svg. 일반 직원: id로 정하는 단순한 얼굴(같은 그림체).
  function hash(str) { let h = 7; for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0; return h; }
  const SKINS = ['#f1cfb4', '#e8b996', '#f5dcc6', '#dcae8a'];
  const HAIRS = ['#2b2622', '#4a3b30', '#1c1c1c', '#6b5444'];
  const SHIRTS = ['#3b4a5c', '#6b5b4a', '#8fa3b8', '#1f2733'];
  function genPortrait(n) {
    const h = hash(n.id), acc = lanOf(n);
    const skin = SKINS[h % 4], hair = n.rank >= 4 ? '#b9bcc2' : HAIRS[(h >> 2) % 4];
    const style = (h >> 4) % 4, glasses = (h >> 6) % 3 === 0, eyes = (h >> 8) % 2, mouth = (h >> 9) % 3;
    const shirt = SHIRTS[(h >> 11) % 4];
    let g = '<rect x="22" y="96" width="60" height="30" rx="14" fill="' + shirt + '"/>'
      + '<path d="M46 96h12l-6 16z" fill="' + acc + '"/>';
    if (style === 2) g += '<path d="M24 60c-2-26 12-34 28-34s30 8 28 34l2 22H70V54c-8 2-26 0-36-8v36H22z" fill="' + hair + '"/>';
    g += '<ellipse cx="52" cy="60" rx="25" ry="30" fill="' + skin + '"/>';
    g += '<path d="' + [
      'M27 54c0-18 12-26 25-26s25 8 25 26c-6-8-14-11-25-11s-19 3-25 11z',
      'M27 52c0-18 14-24 25-24s25 6 25 24c-10-8-16-10-22-10l-3 8-2-8c-10 0-16 4-23 10z',
      'M30 50c6-12 30-16 44-4-14 0-30 0-44 4z',
      'M26 54c-2-22 20-30 36-24 10 3 16 10 16 22-8-10-22-14-40-8z'][style] + '" fill="' + hair + '"/>';
    g += eyes === 0
      ? '<circle cx="42" cy="62" r="3" fill="#1f2733"/><circle cx="62" cy="62" r="3" fill="#1f2733"/>'
      : '<path d="M37 63q5-4 10 0M57 63q5-4 10 0" stroke="#1f2733" stroke-width="3" fill="none" stroke-linecap="round"/>';
    if (glasses) g += '<circle cx="42" cy="62" r="7.5" fill="none" stroke="#1f2733" stroke-width="2.5"/><circle cx="62" cy="62" r="7.5" fill="none" stroke="#1f2733" stroke-width="2.5"/><path d="M49.5 62h5" stroke="#1f2733" stroke-width="2.5"/>';
    g += ['<path d="M44 79h16" stroke="#1f2733" stroke-width="3" stroke-linecap="round"/>',
      '<path d="M42 77q10 7 20 0" stroke="#1f2733" stroke-width="3" fill="none" stroke-linecap="round"/>',
      '<ellipse cx="52" cy="79" rx="4" ry="3" fill="#1f2733"/>'][mouth];
    return g;
  }
  // 일러스트 초상화(사용자 제공 시트에서 잘라 냄, img/npc/<id>.webp). 대체 문구는 생김새 묘사.
  const LOOK = {
    nam: '뒤로 넘긴 순백 장발, 짧은 흰 수염, 남색 핀스트라이프 수트, 와인색 스카프, 금색 회중시계', kim: '부드럽게 넘긴 갈색 머리, 금테 안경, 카멜 오버핏 블레이저, 아이보리 니트 폴로, 베이지 와이드 슬랙스',
    yoon: '은발, 차콜 캐시미어 터틀넥, 블랙 롱 블레이저, 와이드 슬랙스', baek: '흰 브리지가 섞인 검은 물결 머리, 호피 무늬 안경, 청록 더블 재킷, 명함을 내미는 손',
    lee: '갈색 웨이브 머리, 브라운 스웨이드 트러커 재킷, 흰 티셔츠, 은 체인 팔찌', ryu: '풍성한 초콜릿색 뽀글 펌, 마젠타 재킷, 금색 체인 목걸이, 장부를 끼고 호탕하게 웃는 얼굴', hong: '높게 넘긴 푸른 흑발, 치켜든 눈썹, 테라코타 하프집업 니트, 태블릿과 터치펜',
    shin: '옆머리가 희끗한 밤색 머리, 눈가 웃음 주름, 숲색 카디건, 다육 화분', kang: '뒤로 묶은 진갈색 머리, 투명한 안경, 올리브색 재킷, 머그잔, 무덤덤한 표정',
    jo: '체리레드 짧은 머리, 금색 후프 귀걸이, 바이올렛 새틴 블라우스, 펼쳐 든 평가지', lim: '아주 짧은 검은 머리, 구릿빛 피부, 코발트블루 재킷, 손바닥을 내민 자신만만한 웃음',
    park: '넘긴 검은 머리, 크림 오버핏 셔츠, 연회색 니트 베스트, 은 목걸이', seo: '높이 올린 캐러멜색 똥머리, 토마토레드 재킷, 클립보드와 펜, 야무진 미소', oh: '남빛 칼단발, 아이스블루 줄무늬 셔츠, 검은 넥타이, 영수증을 든 옅은 미소',
    jang: '애쉬브라운 울프컷, 눈물점, 라벤더 더블 재킷, 휴대폰을 들고 귓속말하는 능청스러운 웃음', choi: '앞머리 단발, 동그란 안경, 크게 웃음',
    jung: '검은 머쉬룸 컷, 검은 뿔테 안경, 머스터드 후드 집업, 헤드폰, 노트북을 안은 수줍은 표정', song: '한쪽으로 땋은 오렌지브라운 머리, 베이비핑크 스웨터, 도시락 가방을 든 수줍은 미소',
    han: '새까만 긴 생머리, 은테 안경, 민트색 셔츠와 검은 베스트, 가죽 수첩, 차분한 미소', noh: '꿀색 곱슬머리, 주근깨, 데님 재킷과 빨강 줄무늬 티, 계산기를 들고 활짝 웃는 얼굴',
    duke: '검은 머리, 은회색 눈, 검은 가죽 라이더 재킷, 차콜 니트 터틀넥, 검은 슬랙스'
  };
  // 로판 웹툰 스타일 허리 위 포즈 그림(GPT로 생성, img/v2/<id>.webp). 핵심 5명 + 설태하 본부장(duke) + 일반 직원 15명 + 주인공 2명(m1·f1).
  // 표정 그림: img/v2/<id>-angry|flustered|happy.webp — V2_EXPR에 있는 사람은 대사 기분에 맞는 진짜 표정 그림을 쓰고,
  // 없는 사람(일반 직원)은 기본 그림 + CSS 필터 연출(index.html .vn-pt.mood-*)을 쓴다.
  const V2 = { kim: 1, park: 1, lee: 1, choi: 1, yoon: 1, duke: 1,
    jung: 1, seo: 1, noh: 1, song: 1, han: 1, oh: 1, jang: 1, kang: 1, jo: 1, lim: 1, shin: 1, ryu: 1, hong: 1, baek: 1, nam: 1 };
  // 작은 원형 초상에서 얼굴이 가운데 오도록 자르는 자리(위 오른쪽 아래 왼쪽). 없으면 index.html img.pt.v2 기본값.
  const CROP = { jung: '4% 24% 56% 24%', seo: '3% 26% 57% 22%', noh: '0 21% 60% 27%', song: '0 28% 60% 20%', han: '5% 24% 55% 24%', oh: '0 27% 60% 21%',
    jang: '2% 20% 58% 28%', kang: '0 32% 60% 16%', jo: '3% 17% 57% 31%', lim: '0 29% 60% 19%', shin: '0 27% 60% 21%', ryu: '0 24% 60% 24%', hong: '0 23% 60% 25%', baek: '0 21% 60% 27%', nam: '0 19% 60% 29%' };
  const V2_EXPR = { kim: 1, park: 1, lee: 1, choi: 1, yoon: 1, duke: 1, m1: 1, f1: 1 };
  // 대사 기분(events.js mood) → 표정 그림 이름. sad는 '당황' 그림으로.
  const EXPR_OF = { angry: 'angry', sad: 'flustered', happy: 'happy' };
  const EXPR_WORD = { angry: '화난 표정', flustered: '당황한 표정', happy: '기쁜 표정' };
  // 대체 문구는 그림의 포즈대로. 없으면 EXPR_WORD
  const EXPR_ALT = {
    'yoon-angry': '허리에 손을 짚고 서류를 내려다보며 노려보는 표정', 'yoon-flustered': '손목시계를 보다 멈칫한 절제된 놀람', 'yoon-happy': '서류를 들고 옅게 입꼬리를 올린 미소',
    'kim-angry': '팔짱을 끼고 미간을 찌푸린 표정', 'kim-flustered': '금테 안경을 고쳐 쓰며 시선을 피하는 표정', 'kim-happy': '셔츠 깃을 매만지며 우쭐하게 웃는 얼굴',
    'park-angry': '서류철을 쥐고 몸을 돌린 차가운 표정', 'park-flustered': '뒷머리를 긁으며 물러서는 표정', 'park-happy': '엄지를 세우고 윙크하는 얼굴',
    'lee-angry': '턱을 괴고 실눈으로 계산하는 표정', 'lee-flustered': '머리를 긁으며 머쓱해하는 표정', 'lee-happy': '검지를 입술에 대고 "쉿" 하는 얼굴',
    'duke-angry': '턱을 들고 차갑게 내려다보는 화난 표정', 'duke-flustered': '손등으로 입을 가리고 얼굴을 붉힌 당황한 표정',
    'duke-happy': '머리를 쓸어 넘기며 입꼬리만 올린 미소',
    'm1-angry': '주먹을 꼭 쥐고 입술을 삐죽 내민, 눈가가 촉촉한 서운한 표정', 'm1-flustered': '서류 더미를 끌어안고 볼이 발그레해진 당황한 표정', 'm1-happy': '주먹을 번쩍 들고 눈웃음 지으며 활짝 웃는 얼굴',
    'f1-angry': '사원증 끈을 움켜쥐고 입술을 깨문 표정', 'f1-flustered': '서류 더미를 안고 당황한 표정', 'f1-happy': '두 손을 모으고 활짝 웃는 얼굴',
  };
  // id와 기분('angry'|'sad'|'happy')으로 표정 그림 이름. 표정 그림이 없으면 ''.
  function exprOf(id, mood) { return V2_EXPR[id] && EXPR_OF[mood] || ''; }
  function exprAlt(id, ex) { return EXPR_ALT[id + '-' + ex] || EXPR_WORD[ex]; }
  function portrait(n) {
    if (V2[n.id]) {
      return '<img class="pt pi v2" src="img/v2/' + n.id + '.webp" alt="' + esc(n.name + ' 초상: ' + LOOK[n.id]) + '" style="--lan:' + lanOf(n) + (CROP[n.id] ? ';object-view-box:inset(' + CROP[n.id] + ')' : '') + '" loading="lazy" decoding="async">';
    }
    if (LOOK[n.id]) {
      return '<img class="pt pi" src="img/npc/' + n.id + '.webp" alt="' + esc(n.name + ' 초상: ' + LOOK[n.id]) + '" style="--lan:' + lanOf(n) + '" loading="lazy" decoding="async">';
    }
    const inner = n.svg || genPortrait(n);
    const label = n.name + ' 초상' + (n.look ? ': ' + n.look : '');
    return '<svg class="pt" viewBox="0 0 104 121" role="img" aria-label="' + esc(label) + '" style="--lan:' + lanOf(n) + '">' + inner + '</svg>';
  }
  function npcRole(id, st) {
    const n = BY[id];
    if (id === 'park') return '입사 동기 · 라이벌';
    if (st && id === bossOf(st)) return '직속 상사';
    if (id === 'yoon') return '윗선 · 인사권자';
    if (id === 'lee') return '줄 잘 서는 선배';
    if (id === 'choi') return '인사팀 동기 · 정보통';
    if (id === 'duke') return '본부장 · 북부대공';
    return RANKS[n.rank];
  }

  // ---------- 내 아바타 ----------
  // 고른 값(avatar.hero)은 State에, 표정·직급 장식은 상태(mood)에서 그때그때 CSS로: myPortrait는 순수 함수다.
  const HEROES = {
    m1: ['남자 신입', '순한 강아지상, 니트 조끼'],
    f1: ['여자 신입', '베이지 카디건, 단정한 머리'],
  };
  // 직급이 오를수록 사원증 끈 색(초상 배경)이 바뀐다(사원→사장). 사장은 금색 테.
  const RANK_LAN = ['#8fa3b8', '#4f9a8c', '#2f5d8a', '#6a4c93', '#2d2d34', '#b08a2e'];
  function moodOf(st) { return { rank: st ? st.rank : 0, hp: st ? st.hp : 80, ending: st ? st.ending : null }; }
  function isTired(mood) { return mood.ending === 'burnout' || mood.ending === 'paeng' || (typeof mood.hp === 'number' && mood.hp < LOW_HP); }
  function avatarLabel(av, mood, name) {
    av = S.normAvatar(av);
    const m = mood || moodOf(null);
    const feel = isTired(m) ? '지친 얼굴' : m.hp >= 70 || m.ending === 'ceo' ? '웃는 얼굴' : '';
    return (name || '나') + ' 초상: ' + HEROES[av.hero][0] + ', ' + HEROES[av.hero][1] + (feel ? ', ' + feel : '');
  }
  function myPortrait(av, mood, cls, name) {
    mood = mood || moodOf(null);
    av = S.normAvatar(av);
    const lan = RANK_LAN[mood.rank || 0] || RANK_LAN[0];
    return '<img class="pt pi me' + (cls ? ' ' + cls : '') + (mood.ending === 'ceo' ? ' gold' : '') + (isTired(mood) ? ' tired' : '') + '" data-me data-hero="' + av.hero
      + '" src="img/v2/' + av.hero + '.webp" alt="' + esc(avatarLabel(av, mood, name)) + '" style="--lan:' + lan + '" decoding="async">';
  }
  // 대화 장면의 큰 내 초상(말하는 사람이 나일 때)
  // feel: 대사 기분('angry'|'sad'|'happy'|'') → 주인공 표정 그림(img/v2/m1-happy.webp 등)
  function bigHero(st, cls, feel) {
    const m = moodOf(st), av = S.normAvatar(st.avatar), ex = exprOf(av.hero, feel);
    const alt = ex ? (st.name || '나') + ' 초상: ' + HEROES[av.hero][0] + ', ' + exprAlt(av.hero, ex) : avatarLabel(av, m, st.name);
    return '<img class="vn-pt hero' + (ex ? ' expr' : '') + cls + (isTired(m) ? ' tired' : '') + '" data-me data-hero="' + av.hero + '"' + (ex ? ' data-expr="' + ex + '"' : '')
      + ' src="img/v2/' + av.hero + (ex ? '-' + ex : '') + '.webp" alt="' + esc(alt) + '" decoding="async">';
  }
  // 인사철·결말 시트의 큰 그림: 노을 배경 + 내 초상 + 인장 + 이름표
  function heroArt(st, seal) {
    const m = moodOf(st), av = S.normAvatar(st.avatar);
    return '<div class="art' + (m.ending === 'ceo' ? ' gold' : '') + '">' + seal
      + '<img class="' + (isTired(m) ? 'tired' : '') + '" src="img/v2/' + av.hero + '.webp" alt="' + esc(avatarLabel(av, m, st.name)) + '" decoding="async">'
      + '<p class="art-cap"><b>' + esc(st.name || '나') + '</b><span>' + esc(RANKS[st.rank]) + '</span></p></div>';
  }
  // 내 ID 칩: 사진·부서·이름·직급 (+ 인장)
  function myBadge(av, mood, name, opts) {
    opts = opts || {};
    const lan = RANK_LAN[mood.rank || 0] || RANK_LAN[0];
    return '<section class="person mine' + (mood.ending === 'ceo' ? ' gold' : '') + '" style="--lan:' + lan + '"' + (opts.id ? ' id="' + opts.id + '"' : '') + ' aria-label="내 사원증"><div class="badge">'
      + (opts.stamp ? '<span class="stamp me-stamp drop" role="img" aria-label="' + opts.stamp + ' 도장">' + opts.stamp + '</span>' : '')
      + '<div class="id">' + myPortrait(av, mood, '', name) + '<div><p class="dept">영업기획팀</p><p class="name" data-me-name>' + esc(name || '나') + '</p><p class="role">' + esc(RANKS[mood.rank || 0])
      + (opts.sub ? ' <span class="muted">' + esc(opts.sub) + '</span>' : '') + '</p></div></div>' + (opts.quote ? '<p class="quote">' + opts.quote + '</p>' : '') + '</div></section>';
  }

  // ---------- 저장 ----------
  function save() { if (ui.state) S.saveGame(ui.state); }
  function recordMeta() {
    if (!ui.state) return;
    const m = S.loadMeta();
    m.bestRank = Math.max(m.bestRank, ui.state.rank);
    if (ui.state.ending && m.endings.indexOf(ui.state.ending) < 0) m.endings.push(ui.state.ending);
    S.saveMeta(m);
  }

  // ---------- 화면: 시작 ----------
  function vStart() {
    const saved = S.loadGame();
    const meta = S.loadMeta();
    const cont = saved && !saved.ending;
    const ended = saved && saved.ending;
    let h = '<p class="eyebrow">오피스 생존 시뮬레이션</p><h1 class="title" tabindex="-1">팽 당하지 <span class="p">마</span></h1>'
      + '<p class="lede">맡은 일만 열심히 했는데, 공은 남이 가져갔다. 이번엔 다르게 해 본다.</p>';
    if (cont) {
      h += '<button class="btn primary" data-act="continue">이어 하기 <span style="opacity:.7;font-weight:500;margin-left:8px">' + esc(RANKS[saved.rank]) + ' ' + esc(seasonLabel(saved)) + '</span>' + '</button>'
        + '<p class="small muted center" style="margin-top:8px">새로 시작하면 이어 하던 판은 지워져요.</p>';
    } else if (ended) {
      h += '<button class="btn" data-act="continue">지난 판 결말 보기 <span class="muted" style="font-weight:500;margin-left:8px">' + esc((ENDINGS[saved.ending] || ENDINGS.paeng).name) + ' 엔딩</span></button>';
    }
    h += '<h2 class="sec-h">내 사원증</h2>' + myBadge(ui.avatar, moodOf(null), ui.name.trim() || '나', { id: 'me-preview' })
      + '<label class="field" for="nm">내 이름</label>'
      + '<input class="input" id="nm" data-fk="nm" maxlength="8" autocomplete="off" placeholder="예: 정민" value="' + esc(ui.name) + '">'
      + '<fieldset class="heroes"><legend>나는 어떤 신입인가요?</legend><div class="hero-row">';
    Object.keys(HEROES).forEach(function (k) {
      h += '<label class="hero-card"><input type="radio" name="av-hero" value="' + k + '"' + (ui.avatar.hero === k ? ' checked' : '') + ' data-fk="av-hero-' + k + '">'
        + '<img src="img/v2/' + k + '.webp" alt="" decoding="async"><b>' + HEROES[k][0] + '</b><span>' + HEROES[k][1] + '</span></label>';
    });
    h += '</div></fieldset>'
      + '<fieldset><legend>일하는 스타일은요?</legend><div class="traits">';
    TRAITS.forEach(function (t) {
      h += '<label class="trait"><input type="radio" name="trait" value="' + t.k + '"' + (ui.trait === t.k ? ' checked' : '')
        + ' data-fk="t-' + t.k + '"><b>' + t.name + '</b><span>' + t.d + '</span></label>';
    });
    h += '</div></fieldset><div style="margin-top:20px"><button class="btn' + (cont ? '' : ' primary') + '" data-act="new">이 모습으로 입사하기</button></div>';
    h += '<div class="record">최고 직급 <b>' + esc(RANKS[meta.bestRank] || '사원') + '</b><span style="margin-left:14px">본 결말 <b>' + meta.endings.length + '/5</b></span>'
      + '<div class="seen">' + ENDING_ORDER.map(function (k) {
        const on = meta.endings.indexOf(k) >= 0;
        return '<span class="' + (on ? 'on' : '') + '">' + (on ? ENDINGS[k].name : '?') + '</span>';
      }).join('') + '</div></div>';
    return h;
  }

  // ---------- 화면: 주간 계획 ----------
  function vPlan() {
    const s = ui.state, a = ui.alloc;
    const used = sumAlloc(a), left = S.SLOTS - used;
    const boss = BY[bossOf(s)];
    const recog = s.perf * s.vis;
    const pw = S.power(s, 'me'), pwMin = S.E.POWER_MIN[s.rank] || 0;
    let h = '<div class="top"><div class="who-me">' + myPortrait(s.avatar, moodOf(s), 'sm', s.name) + '<p class="where"><b>' + esc(RANKS[s.rank]) + '</b> ' + esc(s.name || '나') + '<br>' + esc(seasonLabel(s)) + ' <span>/ 6주</span></p></div>'
      + '<div class="acts">'
      + (S.canQuit(s) ? '<button class="link danger" data-act="quit" data-fk="quit">' + (ui.quitArm ? '정말 사표 내기' : '사표 내기') + '</button>' : '')
      + '<button class="link" data-act="roster" data-fk="roster">명단</button></div></div>';
    h += '<h1 class="sr" tabindex="-1">주간 계획</h1>';
    // 수치 카드
    h += '<div class="card"><div class="stats">'
      + stat('체력 <small class="fit">단련 ' + r0(s.fitness || 0) + '/' + S.K.FIT_MAX + '</small>', r0(s.hp), bar(s.hp, 100))
      + stat('세력', r0(pw) + (pwMin ? ' / ' + pwMin : ''), bar(pw, Math.max(pwMin, pw, 1) * (pwMin ? 1 : 1.5)))
      + stat(esc(boss.name) + '(상사) 호감', signed(r0(s.npcs[boss.id].like)), midBar(s.npcs[boss.id].like))
      + stat('동료 평판', signed(r0(peerAvg(s))), midBar(peerAvg(s)))
      + '</div><p class="formula">인정 성과 <b>' + r0(recog) + '</b> = 실제 성과 ' + r0(s.perf) + ' × 가시성 ' + r0(s.vis * 100) + '%'
      + (pwMin ? '<br>다음 승진엔 세력 ' + pwMin + ' 이상이 필요하다' : '') + gossipLine(s) + '</p>'
      + riskGauge(S.riskView(s))
      + (s.hp < LOW_HP ? '<p class="warn" role="status">체력이 바닥이에요. 쉬거나 운동을 넣어 보세요.</p>' : '')
      + '</div></div>';
    // 월~금
    const fill = [];
    ACTIONS.forEach(function (x) { for (let i = 0; i < a[x.k]; i++) fill.push(x.k); });
    h += '<section class="week" aria-labelledby="wk"><h2 id="wk">이번 주 5칸 <span class="left' + (left === 0 ? ' done' : '') + '" aria-live="polite">'
      + (left === 0 ? '다 채웠어요' : left + '칸 남음') + '</span></h2><div class="slots" aria-hidden="true">';
    for (let i = 0; i < S.SLOTS; i++) {
      const k = fill[i];
      h += k ? '<div class="slot on" style="--c:var(--a-' + k + ')"><span class="d">' + DAYS[i] + '</span><span class="a">' + ACT[k].name + '</span></div>'
        : '<div class="slot"><span class="d">' + DAYS[i] + '</span><span class="a"></span></div>';
    }
    h += '</div></section><div class="acts-list">';
    ACTIONS.forEach(function (x) {
      const v = a[x.k];
      h += '<div class="act"><span class="sw" style="background:var(--a-' + x.k + ')"></span><div><div class="nm">' + x.name + '</div><div class="ht">'
        + (x.k === 'boss' ? '상사(' + esc(boss.name) + ') 호감 ↑' + hpPill('boss') : hintOf(x)) + '</div></div>'
        + '<div class="step"><button data-act="dec" data-k="' + x.k + '" data-fk="dec-' + x.k + '"' + (v === 0 ? ' disabled' : '') + ' aria-label="' + x.name + ' 한 칸 빼기">−</button>'
        + '<output aria-label="' + x.name + ' ' + v + '칸">' + v + '</output>'
        + '<button data-act="inc" data-k="' + x.k + '" data-fk="inc-' + x.k + '"' + (left === 0 ? ' disabled' : '') + ' aria-label="' + x.name + ' 한 칸 더하기">+</button></div>';
      if (x.k === 'recruit' && (v > 0 || ui.target)) {
        const t = ui.target && BY[ui.target];
        h += '<div class="target">' + (t ? '<span>챙길 사람 <b>' + esc(t.name) + '</b> <span class="muted">호감 ' + signed(r0(s.npcs[t.id].like)) + '</span></span>' : '<span class="muted">아직 안 골랐어요</span>')
          + '<button class="link" data-act="pick" data-fk="pick">' + (t ? '바꾸기' : '고르기') + '</button></div>';
      }
      h += '</div>';
    });
    h += '</div>';
    const needTarget = a.recruit > 0 && !ui.target;
    const ready = left === 0 && !needTarget;
    h += '<div class="dock"><p class="why" aria-live="polite">' + (left > 0 ? left + '칸을 더 채워야 확정할 수 있어요' : needTarget ? '챙길 사람을 골라 주세요' : '')
      + '</p><button class="btn primary" data-act="confirm" data-fk="confirm"' + (ready ? '' : ' disabled') + '>이번 주 확정</button></div>';
    return h;
  }
  // 정보 수집을 최근에 했으면 정확한 값, 아니면 범위(흐린 구간)로
  function riskGauge(rv) {
    const calm = rv.hi < 40 ? ' calm' : '';
    if (rv.exact) return '<div class="risk' + calm + '"><span class="lbl">팽 위험 ' + r0(rv.lo) + '</span>' + bar(rv.lo, 100) + '</div>';
    return '<div class="risk' + calm + '"><span class="lbl">팽 위험 ' + rv.lo + '~' + rv.hi + '</span><div class="bar band" aria-hidden="true"><i style="left:' + rv.lo + '%;width:' + (rv.hi - rv.lo) + '%"></i></div></div>'
      + '<p class="small muted" style="margin-top:4px">정확한 값은 정보 수집을 해야 보인다</p>';
  }
  function stat(label, val, barHtml) {
    return '<div class="stat"><div class="lb"><span>' + label + '</span><b>' + val + '</b></div>' + barHtml + '</div>';
  }
  // 이번 시즌에 정보 수집을 한 적이 있으면 뒷말(숨은 수치)의 수위를 말로 알려 준다
  function gossipLine(s) {
    const heard = s.log.some(function (e) { return e.alloc && e.season === s.season && e.alloc.intel > 0; });
    if (!heard) return '';
    const g = s.gossip;
    const t = g < 15 ? '조용하다' : g < 35 ? '수군수군한다' : g < 55 ? '내 얘기가 꽤 돈다' : '곧 터질 것 같다';
    return '<br>탕비실 공기: <b>' + t + '</b>';
  }

  // ---------- 화면: 명단 ----------
  function vRoster() {
    const s = ui.state, pick = ui.rosterMode === 'pick';
    const ids = NPCS.map(function (n) { return n.id; });
    const sideRank = { me: 0, rival: 1, none: 2 };
    const total = function (id) { const t = BY[id].stats; return t.work + t.talk + t.net + t.ambition; };
    ids.sort(function (x, y) {
      if (ui.rosterSort === 'stat') return total(y) - total(x) || BY[y].rank - BY[x].rank;
      if (ui.rosterSort === 'side') return sideRank[s.npcs[x].side] - sideRank[s.npcs[y].side] || BY[y].rank - BY[x].rank || BY[x].order - BY[y].order;
      return BY[y].rank - BY[x].rank || BY[x].order - BY[y].order;
    });
    const cnt = function (side) { return ids.filter(function (id) { return s.npcs[id].side === side; }).length; };
    let h = '<div class="top"><h1 tabindex="-1" style="margin:0;font-size:22px">' + (pick ? '누구를 챙길까요?' : '사내 명단') + '</h1>'
      + '<button class="link" data-act="back" data-fk="back">' + (pick ? '계획으로' : '돌아가기') + '</button></div>';
    if (pick) h += '<p class="small muted" style="margin-bottom:10px">챙기면 호감이 크게 오른다. 호감 60부터 "내 사람" 제안이 통할 수 있다.</p>';
    h += '<div class="sum"><div class="mine"><span>내 사람</span><b>' + cnt('me') + '명</b><small>세력 ' + r0(S.power(s, 'me')) + '</small></div>'
      + '<div><span>박대리 편</span><b>' + cnt('rival') + '명</b><small>세력 ' + r0(S.power(s, 'rival')) + '</small></div></div>';
    h += '<div class="sorts" role="group" aria-label="정렬">'
      + [['rank', '직급순'], ['stat', '능력치순'], ['side', '소속순']].map(function (o) {
        return '<button data-act="sort" data-k="' + o[0] + '" data-fk="sort-' + o[0] + '" aria-pressed="' + (ui.rosterSort === o[0]) + '">' + o[1] + '</button>';
      }).join('') + '</div><ul class="people">';
    ids.forEach(function (id) {
      const n = BY[id], x = s.npcs[id];
      const blocked = S.NO_RECRUIT.indexOf(id) >= 0;
      const chance = S.recruitChance(s, id);
      h += '<li class="pc side-' + x.side + (pick && ui.target === id ? ' sel' : '') + '" style="--lan:' + lanOf(n) + '">' + portrait(n) + '<div>'
        + '<div class="nm">' + esc(n.name) + '<span class="side ' + x.side + '">' + SIDE[x.side] + '</span></div>'
        + '<div class="sub">' + roleOf(n) + '</div><div class="mini">'
        + STAT_KEYS.map(function (k) { return stat(k[1], n.stats[k[0]], bar(n.stats[k[0]], 100)); }).join('')
        + '</div><div class="rel">' + stat('호감', signed(r0(x.like)), midBar(x.like))
        + stat('충성', x.side === 'me' ? r0(x.loyalty) : '—', x.side === 'me' ? bar(x.loyalty, 100) : bar(0, 100)) + '</div>'
        + (!blocked && x.side !== 'me' && chance > 0 ? '<div class="sub" style="margin-top:4px">지금 제안하면 성공 가능성 ' + r0(chance * 100) + '%</div>' : '')
        + '</div>';
      if (pick) {
        if (blocked) h += '<p class="no">' + (id === 'park' ? '라이벌은 내 사람이 되지 않는다' : '윗선은 줄을 설 대상이지, 내 사람이 아니다') + '</p>';
        else h += '<button class="btn pick' + (ui.target === id ? ' primary' : '') + '" data-act="choose-target" data-k="' + id + '" data-fk="ct-' + id + '">'
          + (x.side === 'me' ? josa(n.name, '을', '를') + ' 계속 챙기기' : josa(n.name, '을', '를') + ' 챙기기') + '</button>';
      }
      h += '</li>';
    });
    h += '</ul>';
    return h;
  }

  // ---------- 화면: 사건 ----------
  function cardWho(card, st) {
    if (card.who === 'betrayer') return st.betrayer || S.betrayalCheck(st);
    return card.who && BY[card.who] ? card.who : null;
  }
  // {who}·{who}이(가)·은(는)·을(를)·과(와)를 그 사람 이름으로(betray 카드: 배신자)
  const JOSA = { '이(가)': ['이', '가'], '은(는)': ['은', '는'], '을(를)': ['을', '를'], '과(와)': ['과', '와'] };
  function subst(t, card, st) {
    const who = cardWho(card, st);
    if (!who) return t;
    const nm = BY[who].name;
    return String(t).replace(/\{who\}(이\(가\)|은\(는\)|을\(를\)|과\(와\))/g, function (m, j) { return josa(nm, JOSA[j][0], JOSA[j][1]); }).replace(/\{who\}/g, nm);
  }
  function cardText(card, st) { return subst(card.text, card, st); }

  // ---------- 화면: 사건(대화 장면) ----------
  // 미연시처럼: 대사 한 줄씩(탭·클릭·Enter·Space) → 선택지 → 그 사람의 반응(reply) → 결과 화면.
  // 대사 데이터는 events.js(lines·reply). 엔진은 이걸 읽지 않는다.
  const reduceMotion = function () { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  function newScene(card, st) {
    const lines = window.PaengEvents.sceneLines(card).map(function (l) { return { who: l.who, text: subst(l.text, card, st), mood: l.mood }; });
    return { step: lines.length ? 'line' : 'choice', i: 0, ri: 0, lines: lines, reply: [], typed: false, likes: null };
  }
  function sceneCur(sc) {
    if (sc.step === 'reply') return sc.reply[sc.ri];
    if (sc.step === 'choice') return sc.lines[sc.lines.length - 1] || null;
    return sc.lines[sc.i];
  }
  // 무대에 선 사람: 지금 말하는 NPC, 아니면 바로 전에 말한 NPC, 아니면 카드의 who
  function stageNpc(sc, card, st) {
    let seq = sc.step === 'line' ? sc.lines.slice(0, sc.i + 1) : sc.lines.slice();
    if (sc.step === 'reply') seq = seq.concat(sc.reply.slice(0, sc.ri + 1));
    for (let k = seq.length - 1; k >= 0; k--) if (BY[seq[k].who]) return seq[k].who;
    return cardWho(card, st);
  }
  function moodOfLine(line, sc) {
    if (!line || !BY[line.who]) return '';
    if (line.mood) return line.mood;
    const d = sc.likes && sc.likes[line.who];
    return !d ? '' : d >= 5 ? 'happy' : d <= -8 ? 'angry' : d < 0 ? 'sad' : '';
  }
  // 내 대사의 기분: 데이터의 mood가 먼저. 없으면 반응(reply) 단계에서만 고른 선택의 결과로 가늠한다
  // (호감 합 +6 이상이면 기쁨, 호감 합 −8 이하이거나 체력 −5 이하면 당황). 그 밖엔 기본 그림.
  function moodOfMe(line, sc, card) {
    if (!line || line.who !== 'me') return '';
    if (line.mood) return line.mood;
    const ch = sc.step === 'reply' && card && card.choices[ui.choice];
    if (!ch) return '';
    const fx = ch.fx || {}, likes = Object.keys(fx.like || {}).reduce(function (t, id) { return t + fx.like[id]; }, 0);
    return likes >= 6 ? 'happy' : likes <= -8 || (fx.hp || 0) <= -5 ? 'sad' : '';
  }
  // 큰 초상: 표정 그림이 있는 사람은 그 그림(필터 연출 없음, .expr), 없는 사람은 기본 그림 + mood-* 필터 연출
  function bigPortrait(n, cls) {
    const m = /mood-(\w+)/.exec(cls || ''), ex = m ? exprOf(n.id, m[1]) : '';
    if (V2[n.id]) {
      return '<img class="vn-pt v2' + (ex ? ' expr' : '') + cls + '"' + (ex ? ' data-expr="' + ex + '"' : '') + ' src="img/v2/' + n.id + (ex ? '-' + ex : '') + '.webp" alt="'
        + esc(n.name + ' 초상: ' + (ex ? exprAlt(n.id, ex) : LOOK[n.id])) + '" decoding="async">';
    }
    if (LOOK[n.id]) return '<img class="vn-pt' + cls + '" src="img/npc/' + n.id + '.webp" alt="' + esc(n.name + ' 초상: ' + LOOK[n.id]) + '" decoding="async">';
    return '<svg class="vn-pt svgp' + cls + '" viewBox="0 0 104 121" role="img" aria-label="' + esc(n.name + ' 초상') + '">' + (n.svg || genPortrait(n)) + '</svg>';
  }
  function likeFloats(sc, speaker) {
    if (sc.step !== 'reply' || sc.ri !== 0 || !sc.likes) return '';
    const ids = Object.keys(sc.likes).filter(function (id) { return BY[id] && sc.likes[id]; });
    ids.sort(function (a, b) { return (b === speaker) - (a === speaker); });
    if (!ids.length) return '';
    return '<div class="floats" aria-hidden="true">' + ids.slice(0, 3).map(function (id, k) {
      const d = sc.likes[id];
      return '<span class="fl ' + (d > 0 ? 'up' : 'down') + '" style="animation-delay:' + (k * 120) + 'ms">' + (id === speaker ? '' : '<small>' + esc(BY[id].name) + '</small> ')
        + (d > 0 ? '♥ +' + d : '💔 −' + Math.abs(d)) + '</span>';
    }).join('') + '</div>';
  }
  function vEvent() {
    const c = ui.card, st = ui.mid, sc = ui.scene;
    const cur = sceneCur(sc);
    const npc = stageNpc(sc, c, st);
    const speakerNpc = cur && BY[cur.who] ? cur.who : null;
    const meTalk = cur && cur.who === 'me';
    const mood = speakerNpc === npc ? moodOfLine(cur, sc) : '';
    const meMood = meTalk ? moodOfMe(cur, sc, c) : '';
    let h = '<div class="scene">' + kicker([RANKS[st.rank], seasonLabel(st), '이번 주 사건']) + '<h1 class="sr" tabindex="-1">이번 주 사건</h1>'
      + '<p class="logline">' + esc(firstLine(cardText(c, st))) + '</p>';
    // 무대: 사무실 배경 + 말하는 사람 초상(없으면 지문 장면)
    h += '<div class="stage' + (sc.step === 'line' && sc.i === 0 && !sc.typed ? ' enter' : '') + (npc || meTalk ? '' : ' empty') + (meTalk ? ' me-talk' : '') + (mood || meMood ? ' mood-' + (mood || meMood) : '') + '"' + (meTalk ? ' style="--lan:' + (RANK_LAN[st.rank] || RANK_LAN[0]) + '"' : npc ? ' style="--lan:' + lanOf(BY[npc]) + '"' : '') + '>'
      + '<i class="win" aria-hidden="true"></i><i class="desk" aria-hidden="true"></i>';
    if (npc) h += bigPortrait(BY[npc], (mood ? ' mood-' + mood : '') + (meTalk ? ' behind' : '') + (cur && cur.who === 'narr' ? ' still' : ''));
    if (meTalk) h += bigHero(st, meMood ? ' mood-' + meMood : '', meMood);
    if (!npc && !meTalk) h += '<p class="stage-cap">' + (c.id === 'expose' ? '단톡방' : '사내 공기') + '</p>';
    if (c.id === 'betray') h += '<span class="stamp mini" aria-hidden="true">배신</span>';
    h += likeFloats(sc, npc) + '</div>';
    // 대화 상자
    const tag = !cur || cur.who === 'narr' ? '' : meTalk ? esc(st.name || '나') : esc(BY[cur.who] ? BY[cur.who].name : '');
    const role = speakerNpc ? '<span>' + esc(npcRole(speakerNpc, st)) + '</span>' : '';
    const text = cur ? cur.text : '';
    const typing = (sc.step === 'line' || sc.step === 'reply') && !sc.typed && !reduceMotion();
    const total = sc.step === 'reply' ? sc.reply.length : sc.lines.length;
    const at = sc.step === 'reply' ? sc.ri + 1 : sc.step === 'line' ? sc.i + 1 : total;
    const last = sc.step === 'reply' && sc.ri >= sc.reply.length - 1;
    h += '<div class="dlg' + (cur && cur.who === 'narr' ? ' narr' : '') + (meTalk ? ' me' : '') + '" data-step="' + sc.step + '" role="region" aria-label="대화"' + (npc ? ' style="--lan:' + lanOf(BY[npc]) + '"' : '') + '>'
      + '<figure class="vs-me' + (meTalk ? ' on' : '') + '">' + myPortrait(st.avatar, moodOf(st), 'sm', st.name) + '<figcaption>나</figcaption></figure>'
      + (tag ? '<p class="tag">' + tag + role + '</p>' : '')
      + '<p class="say"><span class="shown">' + (typing ? '' : esc(text)) + '</span><span class="rest">' + (typing ? esc(text) : '') + '</span></p>';
    if (sc.step === 'choice') {
      h += '<div class="dlg-ctl"><span class="prompt">어떻게 할까?</span></div></div>';
      // 포커스는 선택지 묶음에(첫 선택지가 아니라): Enter를 연타하다 실수로 1번을 고르지 않게. Tab으로 선택지, 1~4 키로 바로 고르기.
      h += '<div class="choices" role="group" aria-label="어떻게 할까요? 1~' + c.choices.length + ' 키로도 고를 수 있어요" tabindex="-1" data-fk="choices">';
      c.choices.forEach(function (ch, i) {
        h += '<button class="choice" data-act="choose" data-i="' + i + '" data-fk="ch-' + i + '"><span class="n">' + (i + 1) + '.</span>' + esc(ch.label) + '</button>';
      });
      return h + '</div></div>';
    }
    h += '<div class="dlg-ctl"><span class="prog" aria-hidden="true">' + at + ' / ' + total + '</span>'
      + '<button class="link skip" data-act="skip" data-fk="skip">건너뛰기</button>'
      + '<button class="link adv" data-act="adv" data-fk="adv">' + (last ? '결과 보기' : '다음') + ' <span aria-hidden="true">▸</span></button></div></div>';
    if (sc.step === 'reply') h += '<p class="picked-mini">내 선택: ' + esc(c.choices[ui.choice].label) + '</p>';
    return h + '</div>';
  }
  // 새 대사를 읽어 주는 곳(#vn-live, 화면을 다시 그려도 남는다)과 글자 나타내기
  let typer = null;
  function announce(t) { const el = document.getElementById('vn-live'); if (el) { el.textContent = ''; el.textContent = t; } }
  function afterScene() {
    const sc = ui.scene, cur = sceneCur(sc);
    if (sc.step === 'choice') { announce('어떻게 할까요? 선택지 ' + ui.card.choices.length + '개'); return; }
    if (!cur) return;
    const who = cur.who === 'narr' ? '' : cur.who === 'me' ? (ui.mid.name || '나') + ': ' : (BY[cur.who] ? BY[cur.who].name + ': ' : '');
    let t = who + cur.text;
    if (sc.step === 'reply' && sc.ri === 0 && sc.likes) {
      Object.keys(sc.likes).forEach(function (id) { if (BY[id] && sc.likes[id]) t += ' (' + BY[id].name + ' 호감 ' + signed(sc.likes[id]) + ')'; });
    }
    announce(t);
    if (sc.typed || reduceMotion()) { sc.typed = true; return; }
    const shown = app.querySelector('.dlg .shown'), rest = app.querySelector('.dlg .rest');
    if (!shown || !rest) return;
    const full = cur.text; let k = 0;
    typer = setInterval(function () {
      k = Math.min(full.length, k + 2);
      shown.textContent = full.slice(0, k); rest.textContent = full.slice(k);
      if (k >= full.length) stopTyping();
    }, 28);
  }
  function stopTyping() {
    if (typer) { clearInterval(typer); typer = null; }
    const sc = ui.scene; if (!sc) return;
    sc.typed = true;
    const cur = sceneCur(sc), shown = app.querySelector('.dlg .shown'), rest = app.querySelector('.dlg .rest');
    if (cur && shown && rest) { shown.textContent = cur.text; rest.textContent = ''; }
  }
  function advance() {
    const sc = ui.scene;
    if (!sc || ui.screen !== 'event' || sc.step === 'choice') return;
    if (typer) return stopTyping(); // 나오는 중이면 먼저 한 줄을 다 보여 준다
    if (sc.step === 'line') {
      if (sc.i < sc.lines.length - 1) { sc.i++; sc.typed = false; ui.focus = 'adv'; return render(); }
      sc.step = 'choice'; ui.focus = 'choices'; return render();
    }
    if (sc.ri < sc.reply.length - 1) { sc.ri++; sc.typed = false; ui.focus = 'adv'; return render(); }
    go('result');
  }
  function skipScene() {
    const sc = ui.scene;
    if (!sc || ui.screen !== 'event') return;
    if (typer) { clearInterval(typer); typer = null; }
    if (sc.step === 'line') { sc.step = 'choice'; ui.focus = 'choices'; return render(); }
    if (sc.step === 'reply') go('result');
  }

  // ---------- 화면: 결과 ----------
  function fxChips(fx) {
    const out = [];
    const add = function (label, v, pos) { if (v) out.push('<span class="chip ' + ((v > 0) === pos ? 'up' : 'down') + '">' + label + ' ' + signed(v) + '</span>'); };
    fx = fx || {};
    add('체력', fx.hp, true); add('실제 성과', fx.perf, true);
    if (fx.vis) add('가시성', r0(fx.vis * 100), true);
    add('팽 위험', fx.paengRisk, false);
    Object.keys(fx.like || {}).forEach(function (id) { if (BY[id]) add(BY[id].name + ' 호감', fx.like[id], true); });
    return out;
  }
  function vResult() {
    const c = ui.card, ch = c.choices[ui.choice], st = ui.state;
    const who = cardWho(c, ui.mid);
    let h = kicker([seasonLabel(ui.mid), '결과']) + '<h1 class="sr" tabindex="-1">결과</h1>'
      + '<div class="res-hd">' + (who ? portrait(BY[who]) : myPortrait(st.avatar, moodOf(st), '', st.name)) + '<div><p class="eyebrow-s">내 선택</p><p class="picked">' + esc(ch.label) + '</p></div></div>';
    const planChips = planDelta(ui.pre, ui.mid);
    if (planChips.length) h += '<div class="sec"><h3>이번 주 계획으로</h3><div class="chips">' + planChips.join('') + '</div></div>';
    const chips = fxChips(ch.fx);
    h += '<div class="sec"><h3>선택으로 생긴 일</h3>' + (chips.length ? '<div class="chips">' + chips.join('') + '</div>' : '<p class="muted small">겉으로는 아무 일도 없었다.</p>') + '</div>';
    if (c.id === 'betray' && st.lastBetrayer) {
      const nm = BY[st.lastBetrayer].name;
      h += '<div class="sec"><p class="note">' + josa(nm, '은', '는') + ' 이제 ' + SIDE[st.npcs[st.lastBetrayer].side] + '이다.</p></div>';
    }
    if (ch.later) h += '<div class="sec"><h3>나중에 돌아올 일</h3><p class="later">이 선택은 몇 주 뒤에 다시 찾아올 것 같다.</p></div>';
    if (ui.fired.length) {
      h += '<div class="sec"><h3>그때 그 선택이 돌아왔다</h3>' + ui.fired.map(function (t) { return '<p class="back">' + esc(t) + '</p>'; }).join('') + '</div>';
    }
    if (ui.notes.length) {
      h += '<div class="sec"><h3>이번 주 사람 일</h3>' + ui.notes.map(function (t) { return '<p class="note">' + esc(t) + '</p>'; }).join('') + '</div>';
    }
    const hist = ch.history && HIST.find(function (x) { return x.id === ch.history; });
    if (hist) h += postit(hist);
    if (st.nextCard && !st.ending) {
      const nc = window.PaengEvents.EVENTS.find(function (x) { return x.id === st.nextCard; });
      if (nc) h += '<div class="sec"><h3>다음 주 예고</h3><div class="notice preview"><span class="tag">정보 수집으로 들은 얘기</span><p>' + esc(firstLine(cardText(nc, st))) + '</p></div></div>';
    }
    let next = '다음 주 계획하기';
    if (ui.evaluated) next = '인사철 결과 보기';
    else if (st.ending) next = '결말 보기';
    h += '<div class="dock"><button class="btn primary" data-act="next" data-fk="next">' + next + '</button></div>';
    return h;
  }
  // 예고는 첫 문장만(너무 짧으면 한 문장 더): 내용은 알려 주되 대사는 아껴 둔다
  function firstLine(t) {
    const parts = t.match(/[^.!?…]+[.!?…]+["']?(\s|$)|[^.!?…]+$/g) || [t];
    let out = '';
    for (const p of parts) { out += p; if (out.trim().length >= 15) break; }
    out = out.trim();
    return (out.split('"').length % 2 === 0) ? out + '"' : out; // 따옴표가 열린 채 끝나면 닫는다
  }
  // 계획(5칸)만으로 바뀐 수치: beginWeek 전(pre)과 후(mid)
  function planDelta(pre, mid) {
    if (!pre || !mid) return [];
    const out = [];
    const add = function (label, v) { if (v) out.push('<span class="chip ' + (v > 0 ? 'up' : 'down') + '">' + label + ' ' + signed(v) + '</span>'); };
    add('체력', r0(mid.hp - pre.hp)); add('단련', r0((mid.fitness || 0) - (pre.fitness || 0))); add('실제 성과', r0(mid.perf - pre.perf)); add('가시성', r0((mid.vis - pre.vis) * 100));
    const b = bossOf(mid);
    add(BY[b].name + ' 호감', r0(mid.npcs[b].like - pre.npcs[b].like));
    return out;
  }
  function postit(hist, rot) {
    return '<aside class="hist" aria-label="역사에서도 이랬다"><p class="hl">' + esc(hist.line) + '</p><p class="hw">역사에서도 이랬다<b>' + esc(hist.who) + '</b></p></aside>';
  }
  // 이번 주 계획 단계에서 생긴 사람 일(등용 결과, 박대리가 데려간 사람)
  function peopleNotes(pre, mid, alloc, target) {
    const notes = [];
    if (alloc.recruit > 0 && target) {
      const n = BY[target], a = pre.npcs[target], b = mid.npcs[target];
      if (a.side !== 'me' && b.side === 'me') notes.push(josa(n.name, '이', '가') + ' 내 사람이 됐다. "앞으로 잘 부탁드려요."');
      else if (a.side === 'me') notes.push(n.name + ' 충성 ' + r0(b.loyalty) + '. 챙긴 만큼 마음이 남는다.');
      else if (b.like >= S.E.RECRUIT_MIN_LIKE) notes.push(n.name + ' 호감 ' + signed(r0(b.like)) + '. 제안은 했지만 아직은 웃기만 한다.');
      else notes.push(n.name + ' 호감 ' + signed(r0(b.like)) + '. 아직 내 사람이 되자고 할 사이는 아니다.');
    }
    Object.keys(mid.npcs).forEach(function (id) {
      if (pre.npcs[id].side === 'none' && mid.npcs[id].side === 'rival' && BY[id]) notes.push('박대리가 ' + josa(BY[id].name, '을', '를') + ' 자기 편으로 데려갔다.');
    });
    return notes;
  }

  // ---------- 화면: 인사철 ----------
  function vReview() {
    const st = ui.state, rp = st.lastReport;
    const res = rp.result;
    const top = Math.max(rp.score, rp.rival, rp.threshold) * 1.15 || 1;
    const pct = function (v) { return (clamp01(Math.max(0, v) / top) * 100).toFixed(1); };
    const th = pct(rp.threshold);
    let h = kicker([rp.season + '시즌 인사철', RANKS[rp.rank]])
      + heroArt(st, '<div class="stamp big' + (res === 'promoted' || res === 'ceo' ? ' ok' : '') + '" aria-hidden="true">' + RESULT[res] + '</div>')
      + '<h1 class="big-h center" tabindex="-1">' + reviewHead(rp, st) + '</h1>';
    h += '<div class="card vs"><h2>점수</h2>'
      + vrow('나', rp.score, pct(rp.score), th, '')
      + vrow('박대리', rp.rival, pct(rp.rival), th, 'rv')
      + '<p class="legend"><span class="dash"></span>승진 기준선 ' + r0(rp.threshold) + '</p>';
    if (rp.powerMin > 0) {
      const ptop = Math.max(rp.power, rp.powerMin) * 1.2;
      h += '<h2 style="margin-top:20px">세력 <span class="muted" style="font-weight:500">내 사람</span></h2>'
        + vrow('나', rp.power, (clamp01(rp.power / ptop) * 100).toFixed(1), (clamp01(rp.powerMin / ptop) * 100).toFixed(1), '')
        + '<p class="legend"><span class="dash"></span>이 직급에서 필요한 세력 ' + rp.powerMin + '</p>';
    }
    h += '<ul class="why-list">'
      + li(rp.score >= rp.threshold, '점수 ' + r0(rp.score) + (rp.score >= rp.threshold ? ' — 기준선을 넘었다' : ' — 기준선 ' + r0(rp.threshold) + '에 못 미쳤다'))
      + li(rp.score > rp.rival, rp.score > rp.rival ? '박대리(' + r0(rp.rival) + ')보다 높았다' : '박대리(' + r0(rp.rival) + ')가 더 높았다')
      + (rp.powerMin > 0 ? li(rp.power >= rp.powerMin, rp.power >= rp.powerMin ? '세력이 충분했다' : '내 사람이 모자랐다 (세력 ' + r0(rp.power) + ' / ' + rp.powerMin + ')') : '')
      + '</ul></div>';
    if (!st.ending && st.weakFaction && rp.season % S.E.REORG_EVERY === 0) {
      h += '<div class="card"><h2 style="margin-bottom:6px">인사 개편</h2><p>' + esc(FACTION_NAME[st.weakFaction]) + '이 힘을 잃었다. 그쪽에 기댄 호감은 예전만 못하다.</p></div>';
    }
    if (res === 'held') h += '<p class="small muted center" style="margin-top:12px">팽 위험이 올랐다. 한 번 더 밀리면 끝이다.</p>';
    h += '<div class="dock"><button class="btn primary" data-act="after-review" data-fk="ar">' + (st.ending ? '결말 보기' : '다음 시즌 시작') + '</button></div>';
    return h;
  }
  function reviewHead(rp, st) {
    if (rp.result === 'promoted') return esc(josa(RANKS[st.rank], '으로', '로')) + ' 승진했다';
    if (rp.result === 'ceo') return '사장이 됐다';
    if (rp.result === 'paeng') return '자리가 없어졌다';
    return '이번엔 ' + esc(RANKS[rp.rank]) + ' 그대로';
  }
  function vrow(label, v, p, th, cls) {
    return '<div class="vrow"><span>' + label + '</span><div class="vbar ' + cls + '" aria-hidden="true"><i style="width:' + p + '%"></i><span class="th" style="left:' + th + '%"></span></div><span class="v">' + r0(v) + '</span></div>';
  }
  function li(ok, t) { return '<li class="' + (ok ? 'ok' : 'no') + '">' + t + '</li>'; }

  // ---------- 화면: 결말 ----------
  function vEnding() {
    const st = ui.state, e = ENDINGS[st.ending] || ENDINGS.paeng;
    const meta = S.loadMeta();
    let h = kicker([st.season + '시즌', '결말'])
      + heroArt(st, '<div class="stamp big' + (e.ok ? ' ok' : '') + '" role="img" aria-label="' + e.stamp + ' 인장">' + e.stamp + '</div>')
      + '<div class="center"><h1 class="big-h" tabindex="-1">' + e.name + ' 엔딩</h1><p class="sheet-line">' + e.line + '</p></div>';
    const hist = e.history && HIST.find(function (x) { return x.id === e.history; });
    if (hist) h += postit(hist, true);
    h += '<p class="record">본 결말 ' + meta.endings.length + '/5</p>';
    h += '<div class="dock"><button class="btn primary" data-act="retro" data-fk="retro">회고 보기</button></div>';
    return h;
  }

  // ---------- 화면: 회고 ----------
  function vRetro() {
    const st = ui.state;
    const weeks = [];
    let hi = 0;
    st.log.forEach(function (e) { if (e.alloc) { weeks.push({ season: e.season, rank: st.history[hi] ? st.history[hi].rank : st.rank, alloc: e.alloc }); hi++; } });
    const seasons = [];
    weeks.forEach(function (w) {
      let sn = seasons[seasons.length - 1];
      if (!sn || sn.season !== w.season) { sn = { season: w.season, rank: w.rank, tot: zero(), n: 0 }; seasons.push(sn); }
      S.KEYS.forEach(function (k) { sn.tot[k] += w.alloc[k] || 0; }); sn.n++;
    });
    const all = zero(); let allN = 0;
    seasons.forEach(function (sn) { S.KEYS.forEach(function (k) { all[k] += sn.tot[k]; }); allN += sn.n; });
    const reps = {}; (st.reports || []).forEach(function (r) { reps[r.season] = r.result; });
    let h = '<div class="who-me">' + myPortrait(st.avatar, moodOf(st), '', st.name) + '<div><h1 tabindex="-1" style="font-size:24px;margin:0">이번 판 회고</h1>'
      + '<p class="muted small">내 시간은 어디로 갔나. ' + allN + '주, ' + allN * S.SLOTS + '칸.</p></div></div>';
    h += '<div class="card" style="margin-top:18px"><h2 style="margin-bottom:12px">전체</h2>' + stack(all, allN) + '<div class="keys">'
      + ACTIONS.filter(function (x) { return all[x.k]; }).map(function (x) { return '<span style="--c:var(--a-' + x.k + ')">' + x.name + '<b>' + r0(all[x.k] / Math.max(1, allN * S.SLOTS) * 100) + '%</b></span>'; }).join('') + '</div></div>';
    h += '<div class="card"><h2>시즌별</h2>';
    seasons.forEach(function (sn) {
      const r = reps[sn.season];
      const label = r ? RESULT[r] : (st.ending ? ENDINGS[st.ending].name : '진행 중');
      const cls = r || (st.ending === 'ceo' || st.ending === 'fanli' || st.ending === 'second' ? 'promoted' : 'end');
      h += '<div class="season"><div class="hd"><span>' + sn.season + '시즌 <span class="muted">' + esc(RANKS[sn.rank]) + '</span></span><span class="res ' + cls + '">' + label + '</span></div>' + stack(sn.tot, sn.n) + '</div>';
    });
    h += '</div>';
    h += '<p class="small muted" style="margin-top:14px">' + retroLine(all, allN) + '</p>';
    const canRetry = st.checkpoint && (st.ending === 'paeng' || st.ending === 'burnout');
    h += '<div class="dock">' + (canRetry ? '<button class="btn primary" data-act="retry" data-fk="retry">이 시즌부터 다시</button>' : '')
      + '<button class="btn' + (canRetry ? '' : ' primary') + '" data-act="restart" data-fk="restart">새 게임</button></div>';
    return h;
  }
  function stack(tot, n) {
    const t = Math.max(1, n * S.SLOTS);
    return '<div class="stack" role="img" aria-label="' + ACTIONS.filter(function (x) { return tot[x.k]; }).map(function (x) { return x.name + ' ' + r0(tot[x.k] / t * 100) + '%'; }).join(', ') + '">'
      + ACTIONS.map(function (x) { return tot[x.k] ? '<i style="width:' + (tot[x.k] / t * 100).toFixed(2) + '%;background:var(--a-' + x.k + ')"></i>' : ''; }).join('') + '</div>';
  }
  // 설교 대신 숫자로만 한 줄
  function retroLine(all, n) {
    const t = Math.max(1, n * S.SLOTS);
    const work = all.work / t, people = (all.boss + all.peers + all.recruit) / t;
    return '업무 ' + r0(work * 100) + '%, 사람(상사·동료·챙기기) ' + r0(people * 100) + '%, 어필 ' + r0(all.pitch / t * 100) + '%' + (all.gym ? ', 운동 ' + r0(all.gym / t * 100) + '%' : '') + '. 다음 판엔 비율을 바꿔 볼까?';
  }

  // ---------- 그리기 ----------
  const VIEWS = { start: vStart, plan: vPlan, roster: vRoster, event: vEvent, result: vResult, review: vReview, ending: vEnding, retro: vRetro };
  let lastScreen = null;
  // 다시 그린 뒤 포커스: ui.focus(명시) > 같은 화면이면 방금 누른 요소 > 새 화면이면 제목
  function render() {
    const active = document.activeElement;
    const want = ui.focus;
    const same = lastScreen === ui.screen;
    const fk = want || (same && active && active.getAttribute && active.getAttribute('data-fk'));
    ui.focus = null;
    if (typer) { clearInterval(typer); typer = null; }
    app.innerHTML = VIEWS[ui.screen]();
    lastScreen = ui.screen;
    if (!same) window.scrollTo(0, 0);
    let el = fk ? app.querySelector('[data-fk="' + fk + '"]') : null;
    // 누른 +/−가 비활성으로 바뀌면 같은 줄의 반대 버튼으로
    if (el && el.disabled && /^(inc|dec)-/.test(fk)) el = app.querySelector('[data-fk="' + (fk.indexOf('inc-') === 0 ? 'dec-' : 'inc-') + fk.slice(4) + '"]');
    if (el && !el.disabled) el.focus({ preventScroll: same });
    else if (!same) { const hd = app.querySelector('h1'); if (hd) hd.focus({ preventScroll: true }); }
    if (ui.screen === 'event') afterScene();
  }
  function go(screen) { ui.screen = screen; render(); }

  // ---------- 동작 ----------
  function startNew() {
    const input = document.getElementById('nm');
    ui.name = (input ? input.value : ui.name).trim().slice(0, 8);
    const seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) | 0;
    const s = S.newGame(seed, ui.trait, ui.avatar);
    s.name = ui.name || '나';
    // name은 checkpoint에도 둔다(이 시즌부터 다시 할 때 남도록)
    if (s.checkpoint) s.checkpoint.name = s.name;
    ui.state = s; ui.alloc = zero(); ui.target = null; ui.quitArm = false;
    save();
    go('plan');
  }
  function confirmWeek() {
    const a = ui.alloc;
    if (sumAlloc(a) !== S.SLOTS || (a.recruit > 0 && !ui.target)) return;
    const alloc = Object.assign({}, a);
    if (a.recruit > 0) alloc.target = ui.target;
    ui.pre = ui.state;
    const b = S.beginWeek(ui.state, alloc);
    ui.quitArm = false;
    if (!b.card) { ui.state = b.state; finishGame(); return; }
    ui.mid = b.state; ui.card = b.card;
    ui.notes = peopleNotes(ui.pre, ui.mid, a, ui.target);
    ui.scene = newScene(b.card, ui.mid);
    ui.focus = ui.scene.step === 'choice' ? 'choices' : 'adv';
    go('event');
  }
  function choose(i) {
    const mid = ui.mid;
    const after = S.finishWeek(mid, ui.card.id, i);
    ui.choice = i;
    ui.fired = after.log.slice(mid.log.length).filter(function (e) { return e.text; }).map(function (e) { return e.text; });
    ui.evaluated = mid.week === S.WEEKS && (after.reports || []).length > (mid.reports || []).length;
    ui.state = after;
    if (after.name == null) after.name = mid.name;
    save();
    if (after.ending || ui.evaluated) recordMeta();
    // 고른 뒤: 그 사람의 반응(reply)을 대화 장면에서 보여 주고 결과 화면으로
    const ch = ui.card.choices[i], sc = ui.scene;
    const reply = (ch.reply || []).map(function (l) { return { who: l.who, text: subst(l.text, ui.card, mid), mood: l.mood }; });
    if (!sc || !reply.length) return go('result');
    sc.step = 'reply'; sc.ri = 0; sc.reply = reply; sc.typed = false;
    sc.likes = {};
    Object.keys((ch.fx && ch.fx.like) || {}).forEach(function (id) { sc.likes[id] = ch.fx.like[id]; });
    ui.focus = 'adv';
    render();
  }
  function finishGame() {
    save(); recordMeta();
    go('ending');
  }
  function afterResult() {
    if (ui.evaluated) return go('review');
    if (ui.state.ending) return finishGame();
    go('plan');
  }
  function retry() {
    const s = S.retrySeason(ui.state);
    if (!s) return;
    if (!s.name) s.name = ui.state.name;
    if (!s.avatar) s.avatar = ui.state.avatar;
    s.seenReport = s.lastReport ? s.lastReport.season : null; // 되돌아간 시즌의 지난 성적표는 이미 봤다
    ui.state = s; ui.alloc = zero(); ui.quitArm = false;
    save();
    go('plan');
  }

  app.addEventListener('click', function (ev) {
    const b = ev.target.closest('[data-act]');
    // 대화 상자·무대 아무 데나 눌러도 다음 줄로
    if (!b && ui.screen === 'event' && ev.target.closest('.dlg, .stage')) return advance();
    if (!b || b.disabled) return;
    const act = b.getAttribute('data-act'), k = b.getAttribute('data-k');
    if (act === 'new') return startNew();
    if (act === 'continue') {
      const s = S.loadGame();
      if (!s) return render();
      ui.state = s; ui.alloc = zero(); ui.target = null;
      const last = s.log.filter(function (e) { return e.alloc; }).pop();
      if (last) { S.KEYS.forEach(function (x) { ui.alloc[x] = last.alloc[x] || 0; }); ui.target = last.alloc.target || null; }
      // 인사철 화면을 보기 전에 닫았으면 그 화면부터, 끝난 판이면 결말부터
      if (s.lastReport && s.seenReport !== s.lastReport.season) return go('review');
      return go(s.ending ? 'ending' : 'plan');
    }
    if (act === 'inc' || act === 'dec') {
      if (act === 'inc' && sumAlloc(ui.alloc) >= S.SLOTS) return;
      if (act === 'dec' && ui.alloc[k] <= 0) return;
      ui.alloc[k] += act === 'inc' ? 1 : -1;
      ui.quitArm = false;
      if (act === 'inc' && k === 'recruit' && !ui.target) { ui.rosterMode = 'pick'; return go('roster'); }
      return render();
    }
    if (act === 'pick') { ui.rosterMode = 'pick'; return go('roster'); }
    if (act === 'roster') { ui.rosterMode = 'view'; return go('roster'); }
    if (act === 'sort') { ui.rosterSort = k; return render(); }
    if (act === 'choose-target') { ui.target = k; ui.focus = 'pick'; return go('plan'); }
    if (act === 'back') {
      // 대상을 안 고르고 돌아오면 챙기기 칸을 되돌린다
      if (ui.rosterMode === 'pick' && !ui.target && ui.alloc.recruit > 0) ui.alloc.recruit = 0;
      ui.focus = ui.rosterMode === 'pick' ? 'pick' : 'roster';
      return go('plan');
    }
    if (act === 'confirm') return confirmWeek();
    if (act === 'choose') return choose(+b.getAttribute('data-i'));
    if (act === 'adv') return advance();
    if (act === 'skip') return skipScene();
    if (act === 'next') return afterResult();
    if (act === 'after-review') {
      ui.state.seenReport = ui.state.lastReport.season;
      return ui.state.ending ? finishGame() : (save(), go('plan'));
    }
    if (act === 'quit') {
      if (!ui.quitArm) { ui.quitArm = true; return render(); }
      ui.state = S.quit(ui.state); ui.quitArm = false;
      return finishGame();
    }
    if (act === 'retro') return go('retro');
    if (act === 'retry') return retry();
    if (act === 'restart') { ui.state = null; return go('start'); }
  });
  // 대화 장면 키보드: Enter·Space 다음 줄(버튼에 포커스가 있으면 버튼이 처리), Esc 건너뛰기, 1~4 선택
  document.addEventListener('keydown', function (ev) {
    if (ui.screen !== 'event' || !ui.scene || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    const t = ev.target, onCtl = t && t.closest && t.closest('button, input, a, select, textarea');
    const sc = ui.scene;
    if (sc.step === 'choice') {
      const n = +ev.key;
      if (n >= 1 && n <= ui.card.choices.length && !onCtl) { ev.preventDefault(); choose(n - 1); }
      return;
    }
    if ((ev.key === 'Enter' || ev.key === ' ') && !onCtl) { ev.preventDefault(); advance(); }
    else if (ev.key === 'Escape') { ev.preventDefault(); skipScene(); }
  });
  app.addEventListener('change', function (ev) {
    if (ev.target.name === 'trait') ui.trait = ev.target.value;
    if (/^av-/.test(ev.target.name)) { ui.avatar[ev.target.name.slice(3)] = ev.target.value; refreshPreview(); }
  });
  app.addEventListener('input', function (ev) {
    if (ev.target.id === 'nm') { ui.name = ev.target.value; refreshPreview(); }
  });
  // 시작 화면 미리보기만 제자리에서 다시 그린다(고르는 중인 라디오의 포커스를 지키려고)
  function refreshPreview() {
    const old = document.getElementById('me-preview');
    if (!old) return;
    const t = document.createElement('div');
    t.innerHTML = myBadge(ui.avatar, moodOf(null), ui.name.trim() || '나', { id: 'me-preview' });
    old.replaceWith(t.firstChild);
  }
  // 그림 점검용(순수 함수만 내보낸다)
  window.PaengAvatar = { myPortrait: myPortrait };
  render();
})();
