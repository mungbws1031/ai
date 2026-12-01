/*
 * ui.js — '우리 반 생존기' 화면. 계산은 전부 sim.js(window.BanSim), 여기는 그리기와 입력만 한다.
 * 흐름: 시작(아바타) → 주간 계획 → 사건 → 결과 → … → 엔딩(위기면 이 학기 처음부터 다시)
 * 저장(기기 안 localStorage만): 진행 banlife.save.v1 · 기록 banlife.meta.v1 · 아바타 banlife.avatar.v1
 * 저장은 finishWeek 뒤에만 한다(계획만 적용된 중간 상태를 저장하면 다시 계획할 때 두 번 적용된다).
 */
(function () {
  'use strict';
  const S = window.BanSim;
  const KIDS = window.BanKids.KIDS;
  const TEACHER = window.BanKids.TEACHER;
  const HEROES = window.BanHeroes.HEROES;
  const BY = { teacher: TEACHER };
  KIDS.forEach(function (k) { BY[k.id] = k; });
  const HERO = {}; HEROES.forEach(function (h) { HERO[h.id] = h; });

  const KEY_SAVE = 'banlife.save.v1', KEY_META = 'banlife.meta.v1', KEY_AV = 'banlife.avatar.v1';
  const ACTIONS = [
    { k: 'study', name: '공부', color: 'var(--a-study)', hint: '실력 ↑ · 기운 −2' },
    { k: 'raise', name: '손들기', color: 'var(--a-raise)', hint: '존재감 ↑ · 기운 −2 · 2칸부터 친구들이 "나댄다"' },
    { k: 'teacher', name: '선생님 돕기', color: 'var(--a-teacher)', hint: '선생님 마음 ↑ · 3칸부터 친구들이 "껌딱지"' },
    { k: 'play', name: '같이 놀기', color: 'var(--a-play)', hint: '반 친구 모두 마음 ↑ · 외톨이 위험 ↓ · 기운 −1' },
    { k: 'care', name: '마음 챙기기', color: 'var(--a-care)', hint: '친구 1명 마음 크게 ↑ · 친해지면 "단짝 하자!"' },
    { k: 'look', name: '분위기 살피기', color: 'var(--a-look)', hint: '다음 주 일 미리 보기 · 외톨이 위험 정확히 보기' },
    { k: 'rest', name: '쉬기·뛰어놀기', color: 'var(--a-rest)', hint: '기운 +10' },
  ];
  const ACT = {}; ACTIONS.forEach(function (a) { ACT[a.k] = a; });
  const DAYS = ['월', '화', '수', '목', '금'];
  const ENDINGS = {
    president: { name: '반장', stamp: '반장!', line: '칠판에 바른 글씨로 내 이름이 적혔다. 친구들 표가 모여 만든 이름이다.' },
    leader: { name: '든든한 모둠장', stamp: '모둠장', line: '"너랑 같은 모둠이면 든든해." 학예회 무대 뒤에서 들은 말이다.' },
    friends: { name: '모두의 친구', stamp: '친구 부자', line: '졸업 사진을 찍는 날, 서로 내 옆에 서겠다고 했다.' },
    myself: { name: '나답게', stamp: '나답게', line: '반장도 1등도 아니었지만, 나다운 1년이었다. 내년엔 조금 더 용기 내 볼까?' },
    breakup: { name: '모둠 해체', stamp: '모둠 해체', crisis: true, line: '발표 날, 모둠 친구들이 아무도 나를 돕지 않았다. 혼자 다 준비했는데…' },
    alone: { name: '외톨이 위기', stamp: '외톨이 위기', crisis: true, line: '쉬는 시간이 너무 길다. 같이 놀 친구가 아무도 없다.' },
  };
  const BADGE = { president: '반장', leader: '모둠장', friends: '친구 부자', rivalFriend: '한결이와 친구', buddy: '단짝 있음' };
  const LESSON = {
    president: '친구들이 나를 뽑은 건 내가 잘나서가 아니라, 친구들 마음을 알아줬기 때문이야.',
    leader: '내 실력에 친구들의 힘이 더해지면, 혼자일 때보다 훨씬 멀리 갈 수 있어.',
    friends: '같이 놀고 마음을 챙기면, 1등이 아니어도 매일이 즐거워져.',
    myself: '잘하는 것과 친구 마음 챙기기, 둘 다 조금씩이면 충분해.',
  };
  const SKINS = ['#f6dcc6', '#f1cfb4', '#e8bd98', '#c98f65'];
  const HAIRS = ['#1f1a17', '#4a3020', '#8a5a2b', '#c7a15a'];
  const STYLES = ['짧은 머리', '단발', '묶은 머리'];
  const SHIRTS = ['#d9622b', '#3a6ea5', '#2f8a5b', '#d1477a', '#e9b52f'];

  const app = document.getElementById('app');
  let G = null;           // 게임 state
  let AV = null;          // 아바타 {name, skin, hair, style, shirt}
  let screen = 'start';
  let draft = null;       // 주간 계획 초안
  let lastCard = null, lastChoice = null, lastReport = null, before = null;
  let sheet = null;       // 'kids' | 'help' | null

  // ---------- 저장 (막혀 있어도 게임은 동작) ----------
  function load(k) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 저장이 막혀도 계속 */ } }
  function drop(k) { try { localStorage.removeItem(k); } catch (e) { /* 무시 */ } }
  function meta() { return load(KEY_META) || { endings: [], plays: 0 }; }

  // ---------- 그림 ----------
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  // 단순한 어린이 얼굴 SVG. look {skin, hair, hairStyle(0 짧은·1 단발·2 묶음), shirt}
  function face(look, w) {
    const st = look.hairStyle || 0;
    const back = st === 1 ? '<path d="M22 50c0-24 14-36 30-36s30 12 30 36v26H22z" fill="' + look.hair + '"/>'
      : st === 2 ? '<circle cx="84" cy="34" r="11" fill="' + look.hair + '"/><circle cx="20" cy="34" r="11" fill="' + look.hair + '"/>' : '';
    const top = st === 0 ? '<path d="M26 46c0-20 12-30 26-30s26 10 26 30c-6-8-16-12-26-12s-20 4-26 12z" fill="' + look.hair + '"/>'
      : '<path d="M25 48c0-21 12-32 27-32s27 11 27 32c-4-10-14-16-27-16s-23 6-27 16z" fill="' + look.hair + '"/>';
    return '<svg viewBox="0 0 104 114" width="' + w + '" height="' + Math.round(w * 114 / 104) + '" aria-hidden="true">'
      + back
      + '<path d="M16 114c2-20 16-30 36-30s34 10 36 30z" fill="' + look.shirt + '"/>'
      + '<rect x="44" y="72" width="16" height="16" rx="6" fill="' + look.skin + '"/>'
      + '<ellipse cx="52" cy="52" rx="26" ry="28" fill="' + look.skin + '"/>'
      + top
      + '<circle cx="42" cy="54" r="3.6" fill="#24323a"/><circle cx="62" cy="54" r="3.6" fill="#24323a"/>'
      + '<circle cx="36" cy="63" r="4.5" fill="#f19a9a" opacity=".45"/><circle cx="68" cy="63" r="4.5" fill="#f19a9a" opacity=".45"/>'
      + '<path d="M44 66q8 7 16 0" stroke="#24323a" stroke-width="3" fill="none" stroke-linecap="round"/>'
      + '</svg>';
  }
  function myLook() { return { skin: AV.skin, hair: AV.hair, hairStyle: AV.style, shirt: AV.shirt }; }
  function pic(id, w) { return id === 'me' ? face(myLook(), w) : face(BY[id].look, w); }
  function nm(id) { return id === 'me' ? AV.name : BY[id].name; }
  // 받침에 따라 이/가, 을/를, 와/과, 은/는
  function josa(word, pair) {
    const c = word.charCodeAt(word.length - 1);
    const has = c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 > 0;
    const p = pair.split('/');
    return word + (has ? p[0] : p[1]);
  }
  function fill(text, who) {
    return text.replace(/\{who\}가/g, who ? josa(nm(who), '이가/가') : '친구가')
      .replace(/\{who\}/g, who ? nm(who) : '친구').replace(/\{me\}/g, AV ? AV.name : '나');
  }
  function feel(like) {
    if (like < 0) return ['서운함', '#b42318'];
    if (like < 20) return ['아직 어색', '#8a959c'];
    if (like < 40) return ['괜찮은 사이', '#3a6ea5'];
    if (like < 60) return ['친함', '#2f8a5b'];
    return ['아주 친함', '#d1477a'];
  }
  function barHtml(v, max, color) {
    const p = Math.max(0, Math.min(100, Math.round(v / max * 100)));
    return '<div class="bar"><i style="width:' + p + '%;background:' + color + '"></i></div>';
  }

  // ---------- 공통 머리 ----------
  function nextEventText(w) {
    const evs = [[5, '모둠 발표회'], [10, '반장 선거'], [15, '모둠 발표회'], [20, '학예회']];
    for (const e of evs) if (e[0] >= w) return e[0] === w ? '이번 주: ' + e[1] + '!' : (e[0] - w) + '주 뒤 ' + e[1];
    return '';
  }
  function boardHead() {
    const term = S.termOf(G.week), wk = G.week - (term - 1) * S.TERM_WEEKS;
    return '<header class="board"><div class="row"><p class="when"><b>' + term + '학기 ' + wk + '주</b> 전체 ' + G.week + '/' + S.LAST_WEEK + '주</p>'
      + '<div class="acts"><button class="chip" data-act="sheet-kids">친구들</button><button class="chip" data-act="sheet-help" aria-label="도움말">?</button></div></div>'
      + '<p class="next">' + esc(nextEventText(G.week)) + '</p></header>';
  }
  function meCard() {
    const lonelyTxt = G.looked ? String(Math.round(G.lonely)) : S.lonelyBand(G);
    const lonelyWarn = G.lonely >= 50;
    const bud = S.buddies(G);
    let h = '<section class="paper"><div class="me"><div class="pic">' + pic('me', 60) + '</div><div><p class="who">' + esc(AV.name) + '</p>'
      + '<p class="small muted">5학년 2반 · 모둠: ' + S.groupOf(G).map(nm).join(', ') + '</p></div></div><div class="stats">'
      + '<div class="stat' + (G.energy < 30 ? ' warn' : '') + '"><div class="lab"><span>기운</span><b>' + Math.round(G.energy) + '</b></div>' + barHtml(G.energy, 100, G.energy < 30 ? 'var(--warn)' : 'var(--good)') + '</div>'
      + '<div class="stat"><div class="lab"><span>실력</span><b>' + Math.round(G.skill) + '</b></div>' + barHtml(G.skill, 250, 'var(--a-study)') + '</div>'
      + '<div class="stat"><div class="lab"><span>존재감</span><b>' + Math.round(G.vis * 100) + '</b></div>' + barHtml(G.vis, 1, 'var(--a-raise)') + '</div>'
      + '<div class="stat' + (lonelyWarn ? ' warn' : '') + '"><div class="lab"><span>외톨이 위험</span><b>' + esc(lonelyTxt) + '</b></div>' + (G.looked ? barHtml(G.lonely, 100, 'var(--warn)') : '<div class="bar"></div>') + '</div>'
      + '</div>';
    if (G.mis >= 10) h += '<p class="alert">오해 ' + Math.round(G.mis) + ' — 친구들 사이에 내 얘기가 돌고 있어요.' + (G.mis >= 30 ? ' 30이 넘으면 매주 친구들 마음이 조금씩 식어요.' : '') + '</p>';
    if (bud.length) h += '<div class="buddies">' + bud.map(function (id) { return '<span class="tag">단짝 ' + esc(nm(id)) + ' · 우정 ' + Math.round(G.kids[id].bond) + '</span>'; }).join('') + '</div>';
    return h + '</section>';
  }

  // ---------- 시작 ----------
  function renderStart() {
    const m = meta();
    const saved = load(KEY_SAVE);
    const canResume = saved && saved.game && !saved.game.ending && saved.game.v === 1;
    if (!AV) AV = load(KEY_AV) || { name: '', skin: SKINS[1], hair: HAIRS[0], style: 0, shirt: SHIRTS[0] };
    function sw(list, key, label) {
      return '<div class="field"><span>' + label + '</span><div class="swatches">' + list.map(function (c, i) {
        return '<button class="sw" style="background:' + c + '" data-act="av" data-k="' + key + '" data-v="' + c + '" aria-pressed="' + (AV[key] === c) + '" aria-label="' + label + ' ' + (i + 1) + '"></button>';
      }).join('') + '</div></div>';
    }
    app.innerHTML = '<div class="title"><h1 tabindex="-1">우리 반 생존기</h1><p>혼자 잘해도, 친구 마음을 모르면 모둠이 무너진다</p></div>'
      + '<section class="paper"><h2>내 분신 만들기</h2><div class="maker"><div class="big" id="avbig">' + face(myLook(), 116) + '</div><div>'
      + '<label class="field"><span>별명 (진짜 이름 말고 별명!)</span><input id="nm" class="name" maxlength="8" autocomplete="off" value="' + esc(AV.name) + '" placeholder="예: 반짝이"></label>'
      + '<div class="field"><span>머리 모양</span><div class="seg">' + STYLES.map(function (s, i) { return '<button data-act="av" data-k="style" data-v="' + i + '" aria-pressed="' + (AV.style === i) + '">' + s + '</button>'; }).join('') + '</div></div>'
      + '</div></div>' + sw(SKINS, 'skin', '피부색') + sw(HAIRS, 'hair', '머리색') + sw(SHIRTS, 'shirt', '옷 색')
      + '<p class="safe">별명과 꾸민 모습은 이 기기 안에만 저장돼요. 인터넷으로 보내지 않아요.</p></section>'
      + '<section class="paper"><h2>어떻게 하는 게임이야?</h2><p>5학년 2반에서 1년(20주)을 보내요. 매주 시간 5칸을 공부·놀기·친구 챙기기 등에 나눠 쓰고, 생기는 일에 어떻게 할지 골라요. 모둠 발표회·반장 선거·학예회가 기다려요. 위기가 와도 몇 번이든 다시 할 수 있어요.</p>'
      + (m.endings.length ? '<p class="small muted" style="margin-top:8px">본 엔딩 ' + m.endings.length + '/6: ' + m.endings.map(function (e) { return ENDINGS[e] ? ENDINGS[e].name : e; }).join(', ') + '</p>' : '')
      + '</section>'
      + '<div class="dock"><p class="why" id="why"></p>'
      + (canResume ? '<button class="btn" data-act="resume">이어 하기 (' + saved.game.week + '주)</button>' : '')
      + '<button class="btn primary" data-act="new">' + (canResume ? '새로 시작' : '5학년 2반 들어가기') + '</button></div>';
    updateStartWhy();
  }
  function updateStartWhy() {
    const el = document.getElementById('why');
    if (el) el.textContent = AV.name.trim() ? '' : '별명을 적어 주세요';
  }

  // ---------- 주간 계획 ----------
  function newDraft() {
    const last = G.log.length ? G.log[G.log.length - 1].plan : null;
    const d = { study: 0, raise: 0, teacher: 0, play: 0, care: 0, look: 0, rest: 0, target: null };
    if (last) for (const k of S.KEYS) d[k] = last[k] || 0;
    if (last && last.target) d.target = last.target;
    if (G.energy < 25 && d.rest < 2) { // 기운이 바닥이면 쉬기 2칸을 먼저 넣어 둔다
      while (sum(d) > 3) { const k = S.KEYS.filter(function (x) { return x !== 'rest' && d[x] > 0; })[0]; d[k]--; }
      d.rest += 5 - sum(d);
    }
    return d;
  }
  function sum(d) { return S.KEYS.reduce(function (a, k) { return a + d[k]; }, 0); }
  function renderPlan() {
    if (!draft) draft = newDraft();
    const used = sum(draft);
    let slots = '', i = 0;
    for (const a of ACTIONS) for (let n = 0; n < draft[a.k]; n++) {
      slots += '<div class="slot on" style="background:' + a.color + ';border-color:' + a.color + '"><b>' + DAYS[i] + '</b>' + a.name + '</div>'; i++;
    }
    for (; i < 5; i++) slots += '<div class="slot"><b>' + DAYS[i] + '</b>비었음</div>';
    let h = boardHead() + meCard();
    if (G.looked && G.nextCard) {
      const c = S.EV_BY[G.nextCard];
      const first = fill(c.text, c.who === '$who' ? lowestBuddy() : c.who).split(/(?<=[.!?])\s/)[0];
      h += '<section class="paper"><p class="peek"><b>분위기를 살펴보니…</b> 다음 주에 이런 일이 생길 것 같아요: “' + esc(first) + '”</p></section>';
    }
    h += '<section class="paper"><h2 tabindex="-1">이번 주 시간표</h2><div class="week">' + slots + '</div>';
    for (const a of ACTIONS) {
      h += '<div class="act"><span class="dot" style="background:' + a.color + '"></span><div><p class="nm">' + a.name + '</p><p class="hint">' + a.hint + '</p></div>'
        + '<div class="step"><button data-act="dec" data-k="' + a.k + '" aria-label="' + a.name + ' 빼기"' + (draft[a.k] ? '' : ' disabled') + '>−</button><output aria-label="' + a.name + ' 칸 수">' + draft[a.k] + '</output>'
        + '<button data-act="inc" data-k="' + a.k + '" aria-label="' + a.name + ' 더하기"' + (used < 5 ? '' : ' disabled') + '>+</button></div></div>';
    }
    h += '</section>';
    if (draft.care > 0) {
      h += '<section class="paper"><h2>누구 마음을 챙길까?</h2><p class="small muted">마음이 "아주 친함"(60)이 넘으면 단짝 하자고 말할 수 있어요.</p><div class="kids">'
        + KIDS.map(function (k) { return kidBtn(k.id, 'pick', draft.target === k.id); }).join('') + '</div></section>';
    }
    const why = used < 5 ? '시간 ' + (5 - used) + '칸이 남았어요' : (draft.care > 0 && !draft.target ? '챙길 친구를 골라 주세요' : '');
    h += '<div class="dock"><p class="why">' + why + '</p><button class="btn primary" data-act="confirm"' + (why ? ' disabled' : '') + '>이번 주 시작!</button></div>';
    app.innerHTML = h;
  }
  function lowestBuddy() {
    return S.buddies(G).sort(function (a, b) { return G.kids[a].bond - G.kids[b].bond; })[0] || null;
  }
  function kidBtn(id, act, pressed) {
    const k = G.kids[id], f = feel(k.like);
    const tags = (S.groupOf(G).includes(id) ? ' · 모둠' : '') + (k.buddy ? ' · 단짝' : '') + (BY[id].rival ? ' · 라이벌' : '');
    return '<button class="kid" data-act="' + act + '" data-id="' + id + '" aria-pressed="' + !!pressed + '"><span class="pic">' + pic(id, 42) + '</span>'
      + '<span><span class="k-nm">' + esc(BY[id].name) + '</span><br><span class="heart" style="color:' + f[1] + '">' + f[0] + '</span><span class="k-sub">' + tags + '</span></span></button>';
  }

  // ---------- 사건 ----------
  function renderEvent() {
    const c = lastCard, who = G.card.who;
    let h = boardHead() + '<section class="paper event"><h2 tabindex="-1" class="sr">이번 주에 생긴 일</h2>';
    if (who) h += '<div class="who"><span class="pic">' + pic(who, 56) + '</span><div><p style="font-weight:800">' + esc(nm(who)) + '</p><p class="small muted">' + esc(BY[who].mood) + '</p></div></div>';
    h += '<p class="text">' + esc(fill(c.text, who)) + '</p>';
    c.choices.forEach(function (ch, i) { h += '<button class="choice" data-act="choose" data-i="' + i + '">' + esc(fill(ch.label, who)) + '</button>'; });
    app.innerHTML = h + '</section>';
  }

  // ---------- 결과 ----------
  function diffLines() {
    const out = [];
    function add(label, d, unit) {
      if (Math.abs(d) < 0.5) return;
      out.push({ t: label + ' ' + (d > 0 ? '+' : '−') + Math.abs(Math.round(d)) + (unit || ''), up: d > 0 });
    }
    add('기운', G.energy - before.energy);
    add('실력', G.skill - before.skill);
    add('존재감', (G.vis - before.vis) * 100);
    add('선생님 마음', G.teacher - before.teacher);
    const ch = KIDS.map(function (k) { return { id: k.id, d: G.kids[k.id].like - before.kids[k.id].like }; })
      .filter(function (x) { return Math.abs(x.d) >= 1; }).sort(function (a, b) { return Math.abs(b.d) - Math.abs(a.d); });
    const allSame = ch.length === KIDS.length && ch.every(function (x) { return Math.round(x.d) === Math.round(ch[0].d); });
    if (allSame) add('반 친구 모두 마음', ch[0].d);
    else ch.slice(0, 4).forEach(function (x) { add(BY[x.id].name + ' 마음', x.d); });
    const ld = G.lonely - before.lonely;
    if (Math.abs(ld) >= 0.5) out.push({ t: '외톨이 위험 ' + (ld > 0 ? '+' : '−') + Math.abs(Math.round(ld)), up: ld < 0 });
    const md = G.mis - before.mis;
    if (md >= 1) out.push({ t: '오해 +' + Math.round(md), up: false });
    else if (md <= -1 && before.mis >= 5) out.push({ t: '오해 −' + Math.round(-md), up: true });
    return out;
  }
  function renderResult() {
    const r = lastReport, c = lastCard, ch = c.choices[lastChoice];
    const who = r.who;
    let h = boardHead() + '<section class="paper"><h2 tabindex="-1">이번 주 결과</h2><p class="small muted">내 선택</p><p style="font-weight:700">' + esc(fill(ch.label, who)) + '</p>';
    const lines = diffLines();
    if (lines.length) h += '<ul class="fx">' + lines.map(function (l) { return '<li class="' + (l.up ? 'up' : 'down') + '">' + esc(l.t) + '</li>'; }).join('') + '</ul>';
    r.planNotes.forEach(function (n) {
      if (n.kind === 'buddy') h += '<p class="back">“단짝 할래?” ' + esc(josa(nm(n.id), '이가/가')) + ' 활짝 웃으며 고개를 끄덕였다! 이제 ' + esc(josa(nm(n.id), '이와/와')) + ' 단짝이에요. 우정은 같이 놀고 챙겨야 유지돼요.</p>';
      if (n.kind === 'buddy_no') h += '<p class="back">' + esc(nm(n.id)) + '에게 단짝 하자고 했더니 “음… 조금만 더 친해지자!” 하고 웃었다. 다음에 또 말해 보자.</p>';
    });
    r.later.forEach(function (t) { h += '<p class="back"><b>그때 그 선택이 돌아왔다.</b> ' + esc(fill(t, who)) + '</p>'; });
    if (r.hero && HERO[r.hero]) h += '<div class="hero"><b>이런 사람도 있었어 — ' + esc(HERO[r.hero].who) + '</b>' + esc(HERO[r.hero].line) + '</div>';
    if (r.notes.includes('sick')) h += '<p class="alert">기운이 바닥나서 몸살이 났다. 이틀 결석했다. (기운 40으로 회복, 실력 −5, 친구들 마음 조금 ↓) 쉬기도 중요해요!</p>';
    if (r.notes.includes('buzz')) h += '<p class="alert">친구들이 내 얘기를 수군거린다. 오해가 쌓이면 친구들 마음이 조금씩 식어요.</p>';
    if (r.event) h += eventBlock(r.event);
    if (r.notes.includes('term2')) h += '<p class="back"><b>여름 방학이 끝났다!</b> 기운 +20. 2학기 모둠은 ' + S.groupOf(G).map(nm).join(', ') + '예요.</p>';
    h += '</section><div class="dock"><button class="btn primary" data-act="next">' + (G.ending ? '결과 보기' : '다음 주로') + '</button></div>';
    app.innerHTML = h;
  }
  function starHtml(n) { let s = ''; for (let i = 0; i < 3; i++) s += i < n ? '★' : '<span class="off">★</span>'; return '<p class="stars" aria-label="별 ' + n + '개">' + s + '</p>'; }
  function eventBlock(e) {
    if (e.kind === 'group') {
      let h = '<div class="show"><h3>모둠 발표회</h3>';
      if (e.breakup) h += '<p>모둠 친구 누구도 나를 도와주지 않았다…</p>';
      else h += starHtml(e.stars);
      h += '<p class="small">' + e.members.map(function (m) { return esc(nm(m.id)) + (m.helps ? ' 도와줌' : ' 시큰둥'); }).join(' · ') + '</p>'
        + '<p class="small muted">모둠 친구 마음이 “괜찮은 사이”(20) 이상이어야 힘을 보태 줘요.</p>';
      return h + '</div>';
    }
    if (e.kind === 'election') {
      let h = '<div class="show"><h3>반장 선거: ' + (e.win ? '당선!' : '아쉽게 낙선') + '</h3><p>' + e.mine + '표 / ' + e.total + '표</p><div class="vote">'
        + e.votes.map(function (v) { return '<span class="' + (v.me ? 'y' : 'n') + '" title="' + esc(nm(v.id)) + '">' + esc(nm(v.id).slice(0, 1)) + '</span>'; }).join('') + '</div>'
        + '<p class="small muted" style="margin-top:6px">친구 마음과 존재감(손들기)이 함께 있어야 표가 모여요.</p>';
      return h + '</div>';
    }
    if (e.kind === 'festival') return '<div class="show"><h3>학예회</h3><p>1년 동안 함께한 반 친구들과 무대에 섰다.</p></div>';
    return '';
  }

  // ---------- 엔딩 ----------
  function crisisWhy() {
    if (G.ending === 'breakup') {
      const g = S.groupOf(G);
      return '모둠 친구(' + g.map(nm).join(', ') + ') 중 마음이 20 넘는 친구가 한 명도 없었어요. 공부만 하면 실력은 오르지만, 같이 놀거나 마음을 챙기지 않으면 아무도 돕지 않아요. 이번엔 “같이 놀기”와 “마음 챙기기”를 넣어 볼까요?';
    }
    return '반 친구들과 멀어져서 외톨이 위험이 100이 됐어요. 같이 놀기 한 칸, 친구 한 명 챙기기부터 다시 해 봐요. 단짝이 있으면 외톨이 위험이 줄어요.';
  }
  function renderEnd() {
    const e = ENDINGS[G.ending];
    const m = meta();
    let h = '<div class="title"><h1 tabindex="-1">' + (e.crisis ? '위기!' : '1년 끝!') + '</h1></div><section class="paper end">'
      + '<div style="display:flex;justify-content:center">' + face(myLook(), 110) + '</div>'
      + '<p class="stamp' + (e.crisis ? ' crisis' : '') + '">' + esc(e.stamp) + '</p><p class="line">' + esc(e.line) + '</p>';
    if (e.crisis) {
      h += '<div class="why-box"><b>왜 이렇게 됐을까?</b><br>' + esc(crisisWhy()) + '</div>';
    } else {
      h += '<div class="badges">' + Object.keys(BADGE).map(function (b) { return '<span class="badge' + (G.badges.includes(b) ? '' : ' off') + '">' + BADGE[b] + '</span>'; }).join('') + '</div>';
      if (G.badges.includes('rivalFriend')) h += '<p class="back">늘 겨루던 한결이가 말했다. “너랑 친구 돼서 다행이야.”</p>';
      h += '<p class="small muted">모둠 발표회 별 ' + S.totalStars(G) + '/6 · 반 친구 평균 마음 ' + Math.round(S.avgLike(G)) + ' · 단짝 ' + S.buddies(G).length + '명' + (G.retries ? ' · 다시 하기 ' + G.retries + '번' : '') + '</p>'
        + '<div class="lesson"><b>오늘 배운 것</b><br>' + esc(LESSON[G.ending]) + '</div>';
    }
    h += '<p class="small muted" style="margin-top:12px">본 엔딩 ' + m.endings.length + '/6</p></section><div class="dock">';
    if (e.crisis) h += '<button class="btn primary" data-act="retry">이 학기 처음부터 다시</button>';
    h += '<button class="btn' + (e.crisis ? '' : ' primary') + '" data-act="home">처음 화면으로</button></div>';
    app.innerHTML = h;
  }

  // ---------- 겹창 ----------
  function renderSheet() {
    const old = document.querySelector('.sheet'); if (old) old.remove();
    if (!sheet) return;
    const el = document.createElement('div');
    el.className = 'sheet'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    let body = '';
    if (sheet === 'kids') {
      body = '<div class="hd"><h2>우리 반 친구들</h2><button class="close" data-act="sheet-close">닫기</button></div><div class="roster">'
        + ['teacher'].concat(KIDS.map(function (k) { return k.id; })).map(function (id) {
          const k = BY[id];
          const like = id === 'teacher' ? G.teacher : G.kids[id].like;
          const f = feel(like);
          const tags = id === 'teacher' ? '' : (S.groupOf(G).includes(id) ? '<span class="tag group">모둠</span> ' : '') + (G.kids[id].buddy ? '<span class="tag">단짝 · 우정 ' + Math.round(G.kids[id].bond) + '</span> ' : '') + (k.rival ? '<span class="tag rival">라이벌</span>' : '');
          return '<div class="row"><span class="pic">' + pic(id, 54) + '</span><div><p><b>' + esc(k.name) + '</b> <span class="heart" style="color:' + f[1] + '">' + f[0] + '</span></p>'
            + '<p class="small">잘하는 것: ' + esc(k.good) + ' · ' + esc(k.mood) + '</p><p class="q">“' + esc(k.quote) + '”</p>' + (tags ? '<p>' + tags + '</p>' : '') + '</div></div>';
        }).join('') + '</div>';
    } else {
      body = '<div class="hd"><h2>도움말</h2><button class="close" data-act="sheet-close">닫기</button></div><ul class="help">'
        + '<li>한 주에 시간 5칸을 나눠 써요. 공부만 하면 실력은 오르지만 친구들과 멀어져요.</li>'
        + '<li><b>모둠 발표회</b>(5주·15주): 내 실력 + 모둠 친구들의 힘. 친구 마음이 “괜찮은 사이” 이상이어야 힘을 보태 줘요. 아무도 안 도우면 <b>모둠 해체</b>.</li>'
        + '<li><b>반장 선거</b>(10주): 친구 마음과 존재감(손들기)이 함께 필요해요.</li>'
        + '<li><b>단짝</b>: 아주 친한 친구를 “마음 챙기기”하면 단짝이 될 수 있어요. 우정이 30 아래로 떨어지면 서운해해요.</li>'
        + '<li><b>오해</b>: 들은 말을 옮기거나 흉을 보면 오해가 쌓여요. 60이 넘으면 오해를 풀어야 해요.</li>'
        + '<li><b>외톨이 위험</b>이 100이 되면 위기. 같이 놀기와 단짝이 위험을 줄여 줘요.</li>'
        + '<li>기운이 0이 되면 몸살이 나요. 쉬기도 계획에 넣어요.</li>'
        + '<li>위기가 와도 “이 학기 처음부터 다시”를 몇 번이든 할 수 있어요.</li>'
        + '<li>별명과 진행 상황은 이 기기 안에만 저장돼요.</li></ul>'
        + '<button class="btn" data-act="quit" style="margin-top:12px">그만하고 처음 화면으로</button>';
    }
    el.innerHTML = '<div class="in">' + body + '</div>';
    document.body.appendChild(el);
    const c = el.querySelector('.close'); if (c) c.focus();
  }

  // ---------- 진행 ----------
  function show(next) {
    screen = next;
    if (screen === 'start') renderStart();
    else if (screen === 'plan') renderPlan();
    else if (screen === 'event') renderEvent();
    else if (screen === 'result') renderResult();
    else if (screen === 'end') renderEnd();
    window.scrollTo(0, 0);
    const hd = app.querySelector('h1,h2'); if (hd && hd.hasAttribute('tabindex')) hd.focus({ preventScroll: true });
  }
  function persist() { save(KEY_SAVE, { game: G }); }
  function recordEnding(e) {
    const m = meta();
    if (!m.endings.includes(e)) m.endings.push(e);
    if (!S.CRISES.includes(e)) m.plays = (m.plays || 0) + 1;
    save(KEY_META, m);
  }
  function startNew() {
    AV.name = AV.name.trim().slice(0, 8);
    save(KEY_AV, AV);
    G = S.newGame((Date.now() ^ Math.floor(Math.random() * 1e9)) | 0);
    draft = null;
    persist();
    show('plan');
  }
  function confirmPlan() {
    const alloc = {}; for (const k of S.KEYS) if (draft[k]) alloc[k] = draft[k];
    if (draft.care > 0) alloc.target = draft.target;
    before = JSON.parse(JSON.stringify(G));
    const b = S.beginWeek(G, alloc);
    G = b.state; lastCard = b.card;
    show('event');
  }
  function choose(i) {
    const f = S.finishWeek(G, i);
    G = f.state; lastChoice = i; lastReport = f.report;
    if (G.ending) recordEnding(G.ending);
    persist();
    draft = null;
    show('result');
  }

  app.addEventListener('input', function (ev) {
    if (ev.target.id === 'nm') { AV.name = ev.target.value; updateStartWhy(); }
  });
  document.addEventListener('click', function (ev) {
    const t = ev.target.closest('[data-act]'); if (!t) return;
    const act = t.getAttribute('data-act');
    if (act === 'av') {
      const k = t.getAttribute('data-k'), v = t.getAttribute('data-v');
      AV[k] = k === 'style' ? Number(v) : v;
      const nmEl = document.getElementById('nm'); if (nmEl) AV.name = nmEl.value;
      renderStart();
      const again = document.querySelector('[data-act="av"][data-k="' + k + '"][data-v="' + v + '"]'); if (again) again.focus();
    } else if (act === 'new') {
      const nmEl = document.getElementById('nm'); if (nmEl) AV.name = nmEl.value;
      if (!AV.name.trim()) { const w = document.getElementById('why'); if (w) w.textContent = '별명을 적어 주세요'; if (nmEl) nmEl.focus(); return; }
      startNew();
    } else if (act === 'resume') {
      const sv = load(KEY_SAVE); G = sv.game; AV = load(KEY_AV) || AV; draft = null;
      if (G.plan) { G.plan = null; G.card = null; } // 혹시 중간 상태면 계획부터
      show('plan');
    } else if (act === 'inc' || act === 'dec') {
      const k = t.getAttribute('data-k');
      if (act === 'inc' && sum(draft) < 5) draft[k]++;
      if (act === 'dec' && draft[k] > 0) draft[k]--;
      if (k === 'care' && draft.care === 0) draft.target = null;
      const y = window.scrollY; renderPlan(); window.scrollTo(0, y);
      const same = document.querySelector('[data-act="' + act + '"][data-k="' + k + '"]');
      if (same && !same.disabled) same.focus({ preventScroll: true });
    } else if (act === 'pick') {
      draft.target = t.getAttribute('data-id');
      const y = window.scrollY; renderPlan(); window.scrollTo(0, y);
    } else if (act === 'confirm') confirmPlan();
    else if (act === 'choose') choose(Number(t.getAttribute('data-i')));
    else if (act === 'next') show(G.ending ? 'end' : 'plan');
    else if (act === 'retry') { G = S.retryTerm(G); draft = null; persist(); show('plan'); }
    else if (act === 'home') { if (G && G.ending) drop(KEY_SAVE); G = null; show('start'); }
    else if (act === 'sheet-kids') { sheet = 'kids'; renderSheet(); }
    else if (act === 'sheet-help') { sheet = 'help'; renderSheet(); }
    else if (act === 'sheet-close') { sheet = null; renderSheet(); }
    else if (act === 'quit') { sheet = null; renderSheet(); G = null; show('start'); }
  });
  document.addEventListener('click', function (ev) { if (ev.target.classList && ev.target.classList.contains('sheet')) { sheet = null; renderSheet(); } });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && sheet) { sheet = null; renderSheet(); } });

  show('start');
})();
