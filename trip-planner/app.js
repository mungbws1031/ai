/* 챙겨줘 트립 — 화면 · 저장 · 알림 */
(function () {
  const { COUNTRIES, COURSES, AIRPORTS, RANK, FARE, FERRY, HOTELS, HOTEL_QUERY, TICKETS, BAG_RULES, PACK_TIPS, STYLES, FIT, CLIMATE, COUPONS, HOT, SHOP, EATS, QUICK, HIDDEN } = window.TRIP_DATA;
  const E = window.TripEngine;
  const ART = window.TripArt || { scene: () => '' };
  /* ── 이모지 그림말: 글자에서 키워드를 찾아 어울리는 그림을 붙인다 (첫 번째로 맞는 것) ── */
  const EMO_PACK = [[/상비약/, '💊'], [/사본|캡처/, '📄'], [/여권/, '🛂'], [/카드/, '💳'], [/현금/, '💵'], [/보조배터리/, '🔋'], [/충전기|어댑터|멀티탭/, '🔌'], [/해열제|체온계/, '🌡️'],
    [/기저귀/, '🧷'], [/분유|젖병|쪽쪽이|이유식/, '🍼'], [/보온병|물병/, '🚰'], [/유모차/, '👶'], [/아기띠/, '🤱'], [/턱받이|손수건/, '🧣'],
    [/상비약|복용약|처방|항히스타민|멀미약|약/, '💊'], [/알레르기/, '⚠️'], [/세면/, '🪥'], [/면도/, '🪒'], [/속옷|양말/, '🧦'], [/잠옷/, '🛌'], [/물티슈|소독/, '🧻'], [/지퍼백|방수 가방/, '🎒'],
    [/패딩|외투|겉옷/, '🧥'], [/핫팩/, '🔥'], [/장갑|목도리/, '🧤'], [/선크림|보습|립밤/, '🧴'], [/여성용품/, '🌸'], [/여벌옷|반팔|어깨/, '👕'], [/놀잇감|색칠/, '🖍️'],
    [/태블릿/, '📱'], [/간식/, '🍪'], [/팔찌|이름표/, '🏷️'], [/아쿠아슈즈|샌들/, '🩴'], [/신발/, '👟'], [/돋보기/, '🔍'], [/긴팔|긴바지|긴 바지|치마/, '👖'], [/모기/, '🦟'],
    [/수영복|래시/, '🩱'], [/튜브|구명/, '🛟'], [/선글라스/, '🕶️'], [/모자/, '🧢'], [/선풍기/, '🪭'], [/우비|우산/, '☂️'], [/보호대|지팡이/, '🦯']];
  const EMO_GROUP = [[/서류/, '📑'], [/전자/, '🔌'], [/공통/, '🧳'], [/추움/, '❄️'], [/선선/, '🍂'], [/따뜻/, '🌤️'], [/비 잦음/, '🌧️'], [/더움/, '☀️'], [/사원|성당/, '🛕']];
  const EMO_SPOT = [[/천등|소원등/, '🏮'], [/페리/, '⛴️'], [/장성/, '🧱'], [/글리코|도톤보리/, '🌃'], [/하나미코지|보행가/, '🏘️'], [/공항|→/, '✈️'], [/디즈니/, '🏰'], [/유니버설/, '🎢'], [/페리|보트|바구니배|나룻배|스피드보트/, '⛴️'], [/호핑|스노클/, '🤿'], [/반딧불/, '✨'],
    [/수족관|아쿠아리움|씨라이프|츄라우미|마린월드/, '🐠'], [/나이트 사파리|사파리/, '🦁'], [/동물원|판다/, '🐼'], [/사슴/, '🦌'], [/원숭이/, '🐒'],
    [/워터파크|물놀이|수영장|키즈클럽/, '🏊'], [/놀이공원|빈원더스|판타지/, '🎡'], [/대관람차/, '🎡'], [/로프웨이|곤돌라|케이블카|피크트램/, '🚡'],
    [/신사(?!이바시)|텐만구|신궁/, '⛩️'], [/성당|십자가/, '⛪'], [/사원|왓|데라|대불|부다|참탑|성황묘|센소지|도다이지|천단/, '🛕'], [/오사카성|자금성|왕궁/, '🏯'], [/장성/, '🧱'],
    [/타워|스카이트리|동방명주|101/, '🗼'], [/천등|소원등/, '🏮'], [/야시장|포장마차/, '🏮'], [/시장|마켓/, '🛍️'], [/온천|가족탕|머드/, '♨️'],
    [/선셋/, '🌅'], [/야경|분수|라이트|랩소디/, '🌃'], [/열차|기찻길/, '🚂'], [/운하/, '🛶'], [/오르골/, '🎶'], [/르타오|시로이/, '🍰'],
    [/건담/, '🤖'], [/팀랩/, '🎨'], [/포켓몬/, '⚡'], [/키자니아/, '👷'], [/교차로/, '🚦'], [/근위병/, '💂'], [/렌터카/, '🚗'], [/마사지/, '💆'],
    [/비치|해변|섬|해양공원/, '🏖️'], [/대교|골든브릿지/, '🌉'], [/산|만좌모|오행산|전망/, '⛰️'], [/광장|기념당|고궁|박물관/, '🏛️'],
    [/공원|가든|가로수|호수|플라워|지질|폭포/, '🌳'], [/마을|올드타운|옛거리|수향/, '🏘️'], [/거리|상점가|몰|빌리지|신톈디|시먼딩|융캉제|차이나타운|아이콘시암/, '🛍️']];
  const EMO_FOOD = [[/텐동|튀김/, '🍤'], [/쿠시카츠|사테|꼬치/, '🍢'], [/몬자야키/, '🍳'], [/함바그|버거/, '🍔'], [/나베|샤브/, '🍲'], [/모치|경단/, '🍡'], [/고로케/, '🧆'], [/타코라이스/, '🌮'],
    [/샤오룽바오|딘타이펑/, '🥟'], [/쫑즈|오니기리|가마메시/, '🍙'], [/카오야|오리/, '🦆'], [/송어|생선/, '🐟'], [/찻집/, '🍵'], [/반쎄오/, '🥞'], [/뷔페|푸드코트|호커/, '🍱'],
    [/반미|토스트/, '🥖'], [/까오러우|미꽝|팟타이|락사|반깐/, '🍜'], [/넴느엉/, '🌯'], [/쏨땀/, '🥗'], [/레촌|돼지/, '🐖'], [/카오만가이/, '🍗'], [/라멘|우동|소바|국수|쌀국수|면|누들|미엔|퍼|포 /, '🍜'], [/스시|초밥/, '🍣'], [/타코야키|오코노미/, '🐙'], [/딤섬|만두|샤오롱|교자/, '🥟'], [/카레|커리/, '🍛'],
    [/야키니쿠|고기|바비큐|BBQ|스테이크|돈카츠|규/, '🍖'], [/해산물|씨푸드|크랩|게|새우|굴/, '🦀'], [/빙수|아이스|젤라또|디저트|케이크|푸딩|망고/, '🍧'], [/카페|커피|차/, '🍵'],
    [/치킨|닭/, '🍗'], [/빵|베이커리|타르트/, '🥐'], [/밥|덮밥|볶음밥|나시/, '🍚'], [/버거/, '🍔'], [/피자/, '🍕']];
  const emo = (t, table, dflt) => { for (const [re, e] of table) if (re.test(t)) return e; return dflt; };
  const ico = (e, cls) => `<span class="${cls || 'ico'}" aria-hidden="true">${e}</span>`;
  const WHO_EMO = (m) => m.type === 'infant' ? '👶' : m.type === 'child' ? (m.sex === 'f' ? '👧' : '👦') : m.type === 'senior' ? (m.sex === 'f' ? '👵' : '👴') : (m.sex === 'f' ? '👩' : '👨');
  const wxEmo = (w) => !w ? '' : w.rain >= 50 ? '🌧️' : w.max <= 3 ? '❄️' : w.max >= 28 ? '☀️' : w.rain >= 30 ? '🌦️' : '⛅';
  const DOOR_EMO = { '가족 여권': '🛂', '신분증': '🪪', '차 키·하이패스': '🔑', '지갑·카드': '👛', '휴대폰': '📱', '충전기·보조배터리': '🔋', '약': '💊' };

  const $ = (s) => document.querySelector(s);
  const app = $('#app');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const won = (n) => n >= 1e8 ? `${(n / 1e8).toFixed(1)}억원` : `${Math.round(n / 1e4).toLocaleString('ko-KR')}만원`;
  const wonRange = ([a, b]) => won(a) === won(b) ? won(a) : `${won(a)}~${won(b)}`;
  // 고를 때마다 옆에 붙는 빨간 어림 금액
  const est = (t, cls = '') => `<span class="est${cls ? ' ' + cls : ''}">≈ ${t}</span>`;
  // 그룹 카드 맨 아래 '항목 ······ ≈ 금액' 한 줄
  const estRow = (k, v, note = '') => `<p class="est-row"><span class="er-k">${k}</span>${est(v)}${note ? `<small class="er-note">${note}</small>` : ''}</p>`;
  const estTotal = (trip) => { const co = E.cost(trip), ship = E.byShip(trip), n = (trip.members || []).length; return `<p class="est-total" aria-live="polite"><span class="est-k">💸 지금 고른 대로면</span> ${est(wonRange(co.total), 'big')}<small>${moveName(trip)}${n ? ` ${n}명` : ' 1명'} + 숙소 ${trip.nights}박${co.rooms > 1 ? ` ${co.rooms}실` : ''}${co.pick ? ` (${esc(co.pick)})` : ''} · 식비·입장료 빼고 · 어림값이에요</small></p>`; };
  const rankBadge = (id) => RANK[id] ? `<span class="rank${RANK[id][0] <= 3 ? ' rank-top' : ''}">추천 ${RANK[id][0]}위</span>` : '';
  const flights = (from, to, a, b) => `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights from ${from} to ${to} on ${a} through ${b}`)}&hl=ko&curr=KRW`;
  const hotelLink = (n, c) => `https://www.google.com/travel/hotels?q=${encodeURIComponent(`${n} ${c}`)}&hl=ko&curr=KRW`;
  const cheapest = (id) => (HOTELS[id] || []).reduce((m, h) => Math.min(m, h.krw), Infinity);
  const uid = () => Math.random().toString(36).slice(2, 9);
  const maps = (q) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
  /* 🇰🇷 국내 여행 — KTX(기차)로 가거나 국내선(김포 등)으로 가요 */
  const STATIONS = [['서울', '서울역'], ['용산', '용산역'], ['수서', '수서역 (SRT)'], ['청량리', '청량리역'], ['광명', '광명역'], ['대전', '대전역'], ['동대구', '동대구역'], ['광주송정', '광주송정역'], ['부산', '부산역']];
  const isDom = (c) => !!(c && COUNTRIES[c.c] && COUNTRIES[c.c].domestic);
  const byTrain = (c) => isDom(c) && c.go === 'ktx';
  const goName = (c) => byTrain(c) ? 'KTX' : '항공';
  const fromList = (c) => byTrain(c) ? STATIONS.filter(([, n]) => n !== c.air) : isDom(c) ? AIRPORTS.filter(([k]) => k !== 'CJU' && k !== 'ICN') : AIRPORTS;
  // 이 여행은 무엇으로 가나요 (금액 설명에 써요)
  const moveName = (trip) => { const c = E.course(trip.courseId); return E.byShip(trip) ? '배' : E.byCar(trip) ? '자차(기름값·통행료)' : E.byRent(trip) ? 'KTX·렌터카' : c && c.id === 'kr-jeju' ? '항공·렌터카' : goName(c); };
  const MODE_KR = [['air', '🚄 KTX'], ['car', '🚗 자차'], ['rent', '🚙 KTX+렌터카']];
  const homeFrom = (c) => byTrain(c) ? '서울' : isDom(c) ? 'GMP' : 'ICN';
  // 코스를 바꾸면 출발지도 맞춰요 (기차역 ↔ 공항)
  function fixFrom(t) { const c = E.course(t.courseId); if (c && !fromList(c).some(([k]) => k === t.from)) t.from = homeFrom(c); }

  /* 🌡 출발 달의 날씨로 따뜻한/시원한 나라 나누기 — w 따뜻함·h 더움·r 덥고 비 → 따뜻 / c 추움·m 선선함 → 시원 */
  const monthOf = (d) => Number(String(d).slice(5, 7)) - 1;
  const tempCode = (c, m) => c.climate[m];
  const isWarm = (code) => 'whr'.includes(code);
  const tempOk = (c, temp, m) => !temp || (temp === 'warm') === isWarm(tempCode(c, m));
  /* 🎯 고른 여행 스타일로 코스 점수 매기기 — 스타일 점수 + 그 달 날씨 */
  function courseFit(c, styles, m) {
    const f = FIT[c.id] || [], code = tempCode(c, m), why = [];
    let score = 0;
    STYLES.forEach((st, i) => { if (styles.includes(st.id)) { score += (f[i] || 0) * 10; if ((f[i] || 0) >= 2) why.push(`${st.e} ${st.why}`); } });
    if (styles.includes('sea')) { if (code === 'c' || code === 'm') { score -= 25; why.push(`🥶 ${m + 1}월엔 ${CLIMATE[code].name} — 물놀이는 힘들어요`); } else if (code === 'r') { score -= 6; why.push(`🌧️ ${m + 1}월엔 비가 잦아요`); } }
    else if (styles.includes('active') && code === 'r') { score -= 4; why.push(`🌧️ ${m + 1}월엔 비가 잦아요 — 실내 놀거리도 챙기세요`); }
    if (styles.includes('rest') && c.nights <= 3 && (f[6] || 0) >= 2) score += 3;
    score -= (RANK[c.id] ? RANK[c.id][0] : 12) * 0.3; // 같은 점수면 인기 순
    return { score, why: why.slice(0, 3) };
  }
  const tempBadge = (c, m) => { const code = tempCode(c, m); return `<span class="temp-b ${isWarm(code) ? 'warm' : 'cool'}">${isWarm(code) ? '☀️' : '❄️'} ${m + 1}월 ${esc(CLIMATE[code].name)}</span>`; };

  /* 🗺 숙소 위치 지도 (OpenStreetMap 타일 3×3을 이어 붙인 그림, 가운데 핀이 숙소) */
  function miniMap(lat, lng, name) {
    const z = 15, n = 2 ** z, x = (lng + 180) / 360 * n, r = lat * Math.PI / 180;
    const y = (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n;
    const tx = Math.floor(x), ty = Math.floor(y), fx = Math.round((x - tx) * 256), fy = Math.round((y - ty) * 256);
    let tiles = '';
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) tiles += `<img src="https://tile.openstreetmap.org/${z}/${tx + dx}/${ty + dy}.png" alt="" width="256" height="256" loading="lazy" style="left:${(dx + 1) * 256}px;top:${(dy + 1) * 256}px">`;
    return `<div class="mini-map" role="img" aria-label="${esc(name)} 위치 지도 — 가운데 핀이 숙소예요"><div class="mm-tiles" aria-hidden="true" style="left:calc(50% - ${256 + fx}px);top:calc(50% - ${256 + fy}px)">${tiles}</div><span class="mm-pin" aria-hidden="true">📍</span><span class="mm-attr">© OpenStreetMap</span></div>`;
  }
  const dir = (a, b) => `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(a)}&destination=${encodeURIComponent(b)}&travelmode=transit`;

  /* ── 저장 (기기 안에만) ── */
  const KEY = 'chaenggyeo-trip-v1';
  let S = { trips: [], family: [], settings: { intensity: 'normal' } };
  try { const raw = localStorage.getItem(KEY); if (raw) S = { ...S, ...JSON.parse(raw) }; } catch (e) { /* 비공개 모드 등 */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('이 브라우저에선 저장이 안 돼요. 일반 창에서 열어 주세요.'); } };

  const SEX = { m: '남', f: '여' };
  const TYPES = { adult: '어른', child: '아이 (2~12세)', infant: '아기 (0~1세)', senior: '어르신' };
  const TAGS = { allergy: '음식 알레르기', meds: '매일 먹는 약', mobility: '오래 걷기 힘듦', nospicy: '매운 음식 못 먹음', veg: '채식', motion: '멀미' };
  const PARTY = { solo: ['🧳', '혼자'], kids: ['🧒', '아이와'], parents: ['👵', '부모님과'], friends: ['🙌', '친구와'], couple: ['💑', '연인·부부와'] };
  /* 여행 유형: 직접 고른 값이 없으면 함께 가는 사람으로 짐작 */
  function partyOf(t) {
    if (t.party && t.party.length) return t.party;
    const ms = t.members || [], out = [];
    if (ms.length === 1) out.push('solo');
    if (ms.some((m) => m.type === 'child' || m.type === 'infant')) out.push('kids');
    if (ms.some((m) => m.type === 'senior')) out.push('parents');
    return out;
  }
  const partyLabel = (t) => partyOf(t).map((k) => PARTY[k].join(' ')).join(' · ');
  const partyChips = (sel, act, extra = '') => `<div class="chips party" role="group" aria-label="여행 유형">${Object.entries(PARTY).map(([k, [ic, n]]) =>
    `<button class="chip${sel.includes(k) ? ' on' : ''}" aria-pressed="${sel.includes(k)}" data-act="${act}" data-id="${k}" ${extra}>${ic} ${n}</button>`).join('')}</div>`;
  const INTENSITY = { gentle: ['순하게', '하루 한 번', 24], normal: ['보통', '반나절마다', 12], persistent: ['끈질기게', '3시간마다', 3] };

  // act: { label, fn } — 되돌리기 같은 버튼을 붙이면 8초 동안 보여줌
  function toast(msg, act) {
    document.querySelectorAll('.toast').forEach((x) => x.remove());
    const t = document.createElement('div'); t.className = 'toast' + (act ? ' has-act' : ''); t.setAttribute('role', 'status');
    const span = document.createElement('span'); span.textContent = msg; t.appendChild(span);
    if (act) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'toast-act'; b.textContent = act.label;
      b.addEventListener('click', () => { t.remove(); act.fn(); });
      t.appendChild(b);
    }
    document.body.appendChild(t); setTimeout(() => t.remove(), act ? 8000 : 2600);
  }

  /* ── 여행 상태 계산 ── */
  const tripOf = (id) => S.trips.find((t) => t.id === id);
  function phase(trip) {
    const t = E.today(), d = E.diff(t, trip.start), end = E.addDays(trip.start, trip.nights);
    if (d > 0) return { kind: 'before', d, text: `D-${d}` };
    if (d === 0) return { kind: 'day', d, text: 'D-DAY' };
    if (E.diff(t, end) >= 0) return { kind: 'during', d, text: `${1 - d}일차` };
    return { kind: 'after', d, text: '다녀옴' };
  }
  function taskList(trip) {
    const st = trip.state || {};
    return E.tasks(trip).map((x) => ({ ...x, ...(st[x.id] || {}), done: !!(st[x.id] && st[x.id].done) }));
  }
  function dueTasks() {
    const t = E.today(), out = [];
    S.trips.forEach((trip) => {
      if (phase(trip).kind === 'after') return;
      taskList(trip).forEach((x) => { if (!x.done && x.date <= t) out.push({ ...x, trip }); });
    });
    return out.sort((a, b) => (b.red - a.red) || a.date.localeCompare(b.date));
  }
  function nextTrip() {
    return S.trips.filter((t) => phase(t).kind !== 'after').sort((a, b) => a.start.localeCompare(b.start))[0];
  }

  /* ── 공통 조각 ── */
  function board(trip, big) {
    const c = E.course(trip.courseId), ph = phase(trip);
    const cells = ph.text.split('').map((ch, i) => `<span class="flap" style="--i:${i}">${esc(ch)}</span>`).join('');
    return `<section class="board${big ? ' big' : ''}${flipOnce ? ' flip' : ''}" aria-label="${esc(c.name)} ${esc(ph.text)}">
      <div class="flaps" aria-hidden="true">${cells}</div>
      <div class="board-meta">
        <strong>${esc(trip.title || c.name)}</strong>
        <span class="route">${E.byShip(trip) ? `<b>${esc(FERRY[trip.courseId].from.split(' ')[0])}</b> ⛴ <b>${esc(FERRY[trip.courseId].to.split(' ')[0])}</b>` : E.byCar(trip) ? `<b>${esc(trip.from)}</b> 🚗 <b>${esc(c.base.split(/[·,]/)[0])}</b>` : `<b>${esc(trip.from)}</b> ${byTrain(c) ? '🚄' : '✈'} <b>${esc(c.air)}</b>`}</span>
        <span>${esc(E.label(trip.start))} 출발 · ${trip.nights}박 ${trip.nights + 1}일 · ${trip.members.length}명${esc(sexCount(trip.members))}</span>
        ${partyOf(trip).length ? `<span class="party-tag">${esc(partyLabel(trip))}</span>` : ''}
        ${(trip.spend || []).length ? (() => { const bb = E.budget(trip); return `<span class="bud-tag${bb.level !== 'ok' ? ' ' + bb.level : ''}">💰 남은 예산 ${bb.left < 0 ? '−' : ''}${krwText(Math.abs(bb.left))}</span>`; })() : ''}
      </div></section>`;
  }
  /* 날짜가 지난 이유: 여행을 늦게 만들어서 처음부터 지났는지, 체크를 안 해서 지났는지 */
  // 할 일마다 늦으면 생기는 손해 (없으면 빈 문자열)
  function lateTip(x) {
    const id = x.id;
    if (id.startsWith('pp-')) return '여권은 발급까지 1~2주 걸려요. 오늘 신청하세요.';
    if (id === 'flight' && /KTX/.test(x.t)) return 'KTX는 주말·연휴 가족 좌석이 금방 매진돼요.';
    if (id === 'flight') return /배편/.test(x.t) ? '배편은 늦을수록 자리가 줄어요.' : '항공권은 늦을수록 비싸지고, 가족이 붙어 앉을 자리가 줄어요.';
    if (id === 'hotel') return '숙소는 늦을수록 비싸지고 패밀리룸이 먼저 마감돼요.';
    if (id.startsWith('r-') || id.startsWith('x-')) return '인기 장소는 늦으면 원하는 날짜가 매진될 수 있어요.';
    if (id.startsWith('en-')) return '입국 서류는 승인까지 시간이 걸릴 수 있어요.';
    if (id === 'insurance') return '보험은 집을 나서기 전까지 가입해야 보장돼요.';
    if (id === 'bassinet') return '배시넷은 선착순이라 늦을수록 못 받을 수 있어요.';
    if (id === 'kidmeal') return '차일드밀은 보통 출발 24~48시간 전에 마감돼요.';
    if (id === 'assist') return '휠체어 서비스는 보통 출발 48시간 전까지 신청해야 해요.';
    if (id.startsWith('meds-')) return '영문 처방전은 병원에서 받아야 해서 하루 이틀 걸려요.';
    return '';
  }

  /* ⚡ 벼락치기: 여행을 만들 때 이미 권장 날짜가 지난 일은 '지났다'가 아니라 '지금 바로' 할 일이에요 */
  const madeDay = (trip) => trip.created ? E.fmt(new Date(trip.created)) : E.today();
  const bornLate = (x, trip) => !!trip && x.off < 0 && E.diff(x.date, madeDay(trip)) > 0 && E.diff(trip.start, E.today()) <= 0;
  // 지금 해도 시간이 모자랄 수 있는 일 — 안 될 수도 있다고 솔직하게, 대안과 함께
  function rushRisk(x, trip) {
    const toGo = E.diff(E.today(), trip.start), id = x.id;
    if (id.startsWith('pp-')) return toGo < 7 ? '일반 여권은 발급까지 1~2주라 출발 전에 못 받을 수 있어요. 공항 영사민원실 등에서 긴급여권(1회용)을 당일 받을 수 있는지 바로 알아보세요.' : toGo < 14 ? '일반 여권 발급(1~2주)이 빠듯해요. 오늘 신청하고, 늦어지면 긴급여권을 알아보세요.' : '';
    if (id === 'kidmeal' && toGo < 2) return '차일드밀은 보통 출발 24~48시간 전에 마감돼서 안 될 수 있어요. 항공사에 바로 물어보고, 안 되면 아이 간식을 넉넉히 챙기세요.';
    if (id === 'assist' && toGo < 2) return '휠체어 서비스는 보통 48시간 전 마감이에요. 항공사 고객센터에 바로 전화하세요. 공항 현장에서도 도움을 받을 수 있어요.';
    if (id === 'bassinet') return '배시넷은 선착순이라 이미 찼을 수 있어요. 항공사에 바로 물어보세요.';
    if (id.startsWith('en-')) return '입국 서류는 승인까지 시간이 걸릴 수 있어요. 오늘 바로 신청하고 승인 메일을 확인하세요.';
    if (id.startsWith('r-') || id.startsWith('x-')) return '인기 날짜는 이미 매진일 수 있어요. 남은 날짜부터 확인하고, 없으면 일정의 다른 날로 바꿔요.';
    if (id === 'flight' || id === 'hotel') return toGo <= 7 ? '임박해서 값이 오르고 가족이 붙어 앉을 자리가 적을 수 있어요. 오늘 같이 잡으세요.' : '';
    return '';
  }
  function rushWhy(x, trip) {
    const by = `출발 ${-x.off}일 전`, risk = rushRisk(x, trip);
    return `⚡ 벼락치기 여행이라 보통 ${by}에 하는 일을 지금 하는 거예요. 지금 하면 돼요.${risk ? ` ⚠️ ${esc(risk)}` : ''}`;
  }

  function lateWhy(x, trip, late) {
    if (bornLate(x, trip)) return rushWhy(x, trip);
    const by = x.off < 0 ? `출발 ${-x.off}일 전` : x.off === 0 ? '출발 당일' : `여행 ${x.off + 1}일째`;
    const made = trip.created ? E.fmt(new Date(trip.created)) : '';
    const tip = lateTip(x);
    const paren = tip ? ` (${tip})` : '';
    const gone = x.off < 0 && E.diff(trip.start, E.today()) > 0; // 출발이 이미 지난 출발 전 할 일
    if (!gone && made && E.diff(x.date, made) > 0) {
      const gap = E.diff(made, trip.start);
      return `왜 지났나요? ${by}(${esc(E.label(x.date))})까지 하면 좋은 일인데, 여행을 출발 ${gap}일 전(${esc(E.label(made))})에 만들어서 처음부터 날짜가 지나 있었어요. 권장 날짜는 지났지만 아직 할 수 있어요. 오늘 해 두세요.${esc(paren)}`;
    }
    return `왜 지났나요? ${by}(${esc(E.label(x.date))})까지 하기로 했는데 아직 체크하지 않아서 ${late}일 지났어요.${x.snooze ? ` 미루기 ${x.snooze}번 했어요.` : ''} 이미 했다면 체크해 주세요.${gone ? '' : ` 아직이라면 오늘 해 두세요.${esc(paren)}`}`;
  }

  /* 🔗 예약 할 일에 바로 보이는 예약 사이트 링크 (검색 결과 페이지로 열려요) */
  function taskBookLinks(x, trip) {
    const c = E.course(trip.courseId), end = E.addDays(trip.start, trip.nights), ms = trip.members || [];
    const ad = ms.filter((m) => m.type === 'adult' || m.type === 'senior').length || 1, ch = ms.filter((m) => m.type === 'child').length, inf = ms.filter((m) => m.type === 'infant').length;
    const ymd = (d) => d.replace(/-/g, '');
    const L = (t, u) => ({ t, u });
    if (x.id === 'rent') return [L('렌터카 검색', x.link), L('쏘카', 'https://www.socar.kr/'), L('그린카', 'https://www.greencar.co.kr/')];
    if (x.id === 'flight' && byTrain(c)) return [L('코레일 (KTX)', 'https://www.letskorail.com/'), L('SRT (수서 출발)', 'https://etk.srail.kr/')];
    if (x.id === 'flight' && isDom(c)) return [L('네이버 국내선', x.link), L('구글 항공권', flights(trip.from, c.air, trip.start, end))];
    if (x.id === 'flight' && !E.byShip(trip)) return [
      L('스카이스캐너', x.link),
      L('네이버 항공권', `https://flight.naver.com/flights/international/${trip.from}-${c.air}-${ymd(trip.start)}/${c.air}-${trip.from}-${ymd(end)}?adult=${ad}&child=${ch}&infant=${inf}&fareType=Y`),
      L('구글 항공권', `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights from ${trip.from} to ${c.air} on ${trip.start} through ${end}`)}&hl=ko&curr=KRW`)];
    if (x.id === 'flight') return [L('운항사 찾기', x.link)];
    if (x.id === 'hotel') {
      const q = trip.hotel || (isDom(c) ? c.base : `${c.base} ${COUNTRIES[c.c].name}`);
      const kids = ms.filter((m) => m.type !== 'adult' && m.type !== 'senior');
      return [
        L('구글 호텔', hotelLink(q, trip.hotel ? c.base : '')),
        L('아고다', `https://www.agoda.com/ko-kr/search?textToSearch=${encodeURIComponent(q)}&checkIn=${trip.start}&checkOut=${end}&rooms=1&adults=${ad}&children=${kids.length}`),
        L('부킹닷컴', `https://www.booking.com/searchresults.ko.html?ss=${encodeURIComponent(q)}&checkin=${trip.start}&checkout=${end}&group_adults=${ad}&group_children=${kids.length}${kids.map((m) => `&age=${Math.max(0, Math.min(17, m.age || (m.type === 'infant' ? 1 : 7)))}`).join('')}&no_rooms=1`)];
    }
    if (/^(r|x)-/.test(x.id)) {
      const q = x.t.replace(/\s*예약(하기)?\s*$/, '');
      return [L('공식·검색', x.link || `https://www.google.com/search?q=${encodeURIComponent(q + ' 예약')}`),
        L('클룩', `https://www.klook.com/ko/search/result/?query=${encodeURIComponent(q)}`),
        L('KKday', `https://www.kkday.com/ko/product/productlist?keyword=${encodeURIComponent(q)}`)];
    }
    if (x.id === 'coupon') return [L('일정 탭에서 쿠폰 보기', `#/trip/${trip.id}/plan`)];
    if (x.id === 'insurance') return [L('보험 비교 검색', `https://www.google.com/search?q=${encodeURIComponent('가족 여행자보험 비교')}`)];
    if (x.id === 'esim') return [L('클룩 eSIM', `https://www.klook.com/ko/search/result/?query=${encodeURIComponent(COUNTRIES[c.c].name + ' eSIM')}`), L('KKday eSIM', `https://www.kkday.com/ko/product/productlist?keyword=${encodeURIComponent(COUNTRIES[c.c].name + ' eSIM')}`)];
    return [];
  }

  /* 🔥 그날의 핫한 정보 — 정리해 둔 최신 정보 + 실시간으로 찾는 링크 (블로그 최신순·유튜브 최신·인스타·뉴스) */
  const dayText = (d) => [d.t, ...d.s.map((sp) => sp.n)].join(' ');
  const hotOf = (trip, d) => (HOT[trip.courseId] || []).filter((h) => new RegExp(h.m).test(dayText(d)));
  function liveLinks(q) {
    const tag = q.replace(/[\s·()\-+]/g, '');
    return [['블로그 최신순', `https://search.naver.com/search.naver?where=blog&query=${encodeURIComponent(q)}&nso=so%3Add`], ['유튜브 최신', `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&sp=CAI%253D`], ['인스타', `https://www.instagram.com/explore/tags/${encodeURIComponent(tag)}/`], ['뉴스', `https://news.google.com/search?q=${encodeURIComponent(q)}&hl=ko&gl=KR&ceid=KR%3Ako`]]
      .map(([t, u]) => `<a class="book-link" href="${esc(u)}" target="_blank" rel="noopener">${t}<span class="sr-only"> (${esc(q)} · 새 창)</span> ↗</a>`).join('');
  }
  function hotBox(trip, d) {
    const hs = hotOf(trip, d), spots = d.s.filter((sp) => !sp.port && !isAirport(sp) && !/→/.test(sp.n)).slice(0, 2);
    if (!hs.length && !spots.length) return '';
    return `<details class="hot"><summary>🔥 이 날 핫한 정보 <small>${hs.length ? `꼭 알아둘 것 ${hs.length}개 · ` : ''}요즘 정보 찾기</small></summary>
      ${hs.length ? `<ul class="hot-list">${hs.map((h) => `<li><b>${h.e} ${esc(h.n)}</b><span>${esc(h.t)}</span></li>`).join('')}</ul>` : ''}
      ${spots.map((sp) => `<div class="hot-live"><span class="hl-t">📱 ${esc(sp.n)} 요즘 정보</span><div class="t-book">${liveLinks(sp.n)}</div></div>`).join('')}
      <p class="note">정리한 정보는 2026년 말 기준이에요. 개장·운영 시간은 바뀔 수 있으니 최신순 링크로 한 번 더 확인하세요.</p></details>`;
  }

  /* 🛍️ 쇼핑 순위 — 뭘 어디서 살까. trip이 있으면 "살 거예요" 체크 + 아이 선물 먼저 보기 */
  let shopOpen = false;
  function shopList(k, trip) {
    const list = (SHOP[k] || []).map((x, i) => ({ ...x, rank: i + 1 }));
    return trip && trip.shopSort === 'kid' ? list.slice().sort((a, b) => (b.k || 0) - (a.k || 0) || a.rank - b.rank) : list;
  }
  function shopBlock(k, trip) {
    const list = shopList(k, trip); if (!list.length) return '';
    const want = (trip && trip.shop) || {}, n = list.filter((x) => want[x.n]).length;
    return `<details class="shop"${trip && shopOpen ? ' open' : ''}><summary>🛍️ 쇼핑 순위 — 뭘 어디서 살까 <small>${COUNTRIES[k].name} 인기 ${list.length}가지${trip ? ` · 살 것 ${n}개` : ''}</small></summary>
      ${trip ? `<div class="seg-tabs" role="group" aria-label="쇼핑 순서">${[['pop', '🔥 인기순'], ['kid', '🧸 아이 선물 먼저']].map(([v, l]) => `<button type="button" data-act="shop-sort" data-trip="${trip.id}" data-v="${v}" aria-pressed="${(trip.shopSort || 'pop') === v}">${l}</button>`).join('')}</div>` : ''}
      <ol class="shop-list">${list.map((x) => `<li${want[x.n] ? ' class="want"' : ''}><span class="sh-rank" aria-label="인기 ${x.rank}위">${x.rank}</span>
        <div class="sh-main"><b>${x.e} ${esc(x.n)}</b>${x.k ? ' <span class="badge kid">🧸 아이 선물</span>' : ''}
          <span class="sh-where">📍 ${esc(x.where)} · 💰 ${esc(x.p)}</span><span class="sh-tip">${esc(x.tip)}</span>
          ${trip ? `<label class="sh-want"><input type="checkbox" data-act="shop-want" data-trip="${trip.id}" data-key="${esc(x.n)}" ${want[x.n] ? 'checked' : ''}> 살 거예요</label>` : ''}</div></li>`).join('')}</ol>
      <p class="note">순위는 여행객이 많이 사는 순서를 대략 정리한 거예요. 가격은 어림값이고 가게마다 달라요.${trip ? ' "살 거예요"로 고른 것은 일정의 그날에 ★로 보여줘요.' : ''}</p></details>`;
  }
  function dayShop(trip, d, last) {
    const c = E.course(trip.courseId), want = trip.shop || {}, txt = dayText(d);
    const xs = shopList(c.c).filter((x) => (x.m ? new RegExp(x.m).test(txt) : last));
    if (!xs.length) return '';
    return `<div class="day-shop"><span class="ds-t">🛍️ ${last ? '귀국 전에 살 수 있는 것' : '이 날 살 수 있는 것'}</span><ul>${xs.map((x) => `<li${want[x.n] ? ' class="want"' : ''}>${want[x.n] ? '<span aria-label="살 거예요">★</span> ' : ''}${x.e} ${esc(x.n)} <small>${x.rank}위 · ${esc(x.where.split(/[,(]/)[0].trim())}</small></li>`).join('')}</ul></div>`;
  }

  /* 🎟️ 일정별 특가 쿠폰 — 그날 갈 곳에 맞는 추천 쿠폰 + 내가 받은 쿠폰 */
  let cpnOpen = 0; // 방금 쿠폰을 만진 날은 펼친 채로 다시 그려요
  function dayCoupons(trip, d) {
    const c = E.course(trip.courseId), text = [d.t, ...d.s.map((sp) => sp.n)].join(' '), out = [];
    [...(isDom(c) ? [] : COUPONS.all || []), ...(COUPONS[c.c] || [])].forEach((x) => {
      if (x.m ? new RegExp(x.m).test(text) : d.no === 1) out.push(x);
    });
    d.s.forEach((sp) => { if (sp.r || TICKETS[sp.n]) out.push({ e: '🎟️', n: `${sp.n} 입장권 할인 비교`, how: '클룩·KKday 가격을 비교하고, 앱 첫 구매 할인 쿠폰이 있는지 확인하세요.', q: sp.n }); });
    return out.map((x) => ({ ...x, key: `${d.no}|${x.n}` }));
  }
  function couponLinks(q) {
    return [['클룩', `https://www.klook.com/ko/search/result/?query=${encodeURIComponent(q)}`], ['KKday', `https://www.kkday.com/ko/product/productlist?keyword=${encodeURIComponent(q)}`], ['쿠폰 검색', `https://www.google.com/search?q=${encodeURIComponent(q + ' 쿠폰')}`]]
      .map(([t, u]) => `<a class="book-link" href="${esc(u)}" target="_blank" rel="noopener">${t}<span class="sr-only"> (새 창)</span> ↗</a>`).join('');
  }
  function couponBox(trip, d) {
    const cp = trip.cpn || {}, got = cp.got || {}, mine = (cp.mine || []).filter((x) => x.day === d.no), sug = dayCoupons(trip, d);
    const n = sug.filter((x) => got[x.key]).length;
    return `<details class="cpn"${cpnOpen === d.no ? ' open' : ''}><summary>🎟️ 이 날 챙길 특가 쿠폰 <small>${sug.length ? `추천 ${sug.length}개 중 ${n}개 챙김` : '받은 쿠폰 저장하기'}${mine.length ? ` · 내 쿠폰 ${mine.length}개` : ''}</small></summary>
      ${sug.length ? `<ul class="cpn-list">${sug.map((x) => `<li><label class="cpn-chk"><input type="checkbox" data-act="cpn-got" data-trip="${trip.id}" data-day="${d.no}" data-key="${esc(x.key)}" ${got[x.key] ? 'checked' : ''}><span><b>${x.e} ${esc(x.n)}</b><small>${esc(x.how)}</small><small class="cpn-state">${got[x.key] ? '✓ 챙겼어요' : '받았으면 체크하세요'}</small></span></label>
        <div class="t-book">${couponLinks(x.q)}</div></li>`).join('')}</ul>` : '<p class="note">이 날은 추천 쿠폰이 없어요. 받은 쿠폰이 있으면 아래에 저장해 두세요.</p>'}
      <h4 class="cpn-h">내가 받은 쿠폰</h4>
      ${mine.length ? `<ul class="cpn-list mine">${mine.map((x) => { const exp = x.until && E.diff(d.date, x.until) < 0; return `<li class="${x.used ? 'used' : ''}"><label class="cpn-chk"><input type="checkbox" data-act="cpn-used" data-trip="${trip.id}" data-day="${d.no}" data-id="${x.id}" ${x.used ? 'checked' : ''}><span><b>${esc(x.n)}</b>${x.memo ? `<small>코드·메모: <span class="cpn-code">${esc(x.memo)}</span></small>` : ''}${x.until ? `<small class="${exp ? 'cpn-exp' : ''}">${exp ? `⚠️ 이 날(${esc(E.label(d.date))})보다 먼저 만료돼요 — ` : ''}${esc(E.label(x.until))}까지</small>` : ''}<small class="cpn-state">${x.used ? '✓ 썼어요' : '쓰면 체크하세요'}</small></span></label>
        <button type="button" class="btn small ghost" data-act="cpn-del" data-trip="${trip.id}" data-day="${d.no}" data-id="${x.id}" aria-label="${esc(x.n)} 쿠폰 지우기">지우기</button></li>`; }).join('')}</ul>` : ''}
      <div class="cpn-add" role="group" aria-label="${d.no}일차 쿠폰 저장">
        <label>쿠폰 이름<input id="cpn-n-${d.no}" type="text" maxlength="40" placeholder="예: 돈키호테 10% 쿠폰"></label>
        <label>코드·메모 <span class="hint">(선택)</span><input id="cpn-m-${d.no}" type="text" maxlength="60" placeholder="예: 앱 화면 보여주기"></label>
        <label>만료일 <span class="hint">(선택)</span><input id="cpn-u-${d.no}" type="date"></label>
        <button type="button" class="btn small" data-act="cpn-add" data-trip="${trip.id}" data-day="${d.no}">쿠폰 저장</button></div>
    </details>`;
  }

  /* 일정 탭 — 예약이 필요한 곳의 마감일 배지 (할 일과 같은 날짜) */
  function rDue(trip, tl, dayNo, sp) {
    const x = tl.find((t) => t.id.startsWith(`r-${trip.courseId}-${dayNo}-`) && t.t === `${sp.r[1]} 예약`);
    if (!x) return '<span class="badge book">📅 미리 예약</span>';
    if (x.done) return '<span class="badge book done">✓ 예약 완료</span>';
    const left = E.diff(E.today(), x.date);
    const when = `${E.label(x.date)}까지 예약 (출발 ${sp.r[0]}일 전)`;
    if (left < 0 && bornLate(x, trip)) return `<span class="badge book late">⚡ 지금 바로 예약 — 벼락치기라 남은 날짜부터 확인하세요</span>`;
    if (left < 0) return `<span class="badge book late">⚠️ 예약 마감 ${-left}일 지남 — ${esc(when)}. 아직 할 수 있으면 오늘 하세요</span>`;
    return `<span class="badge book">📅 ${esc(when)} · ${left === 0 ? '오늘 마감' : `${left}일 남음`}</span>`;
  }

  function taskRow(x, opts = {}) {
    const t = E.today(), late = E.diff(x.date, t);
    const trip = opts.trip, rush = !x.done && late > 0 && bornLate(x, trip);
    const when = x.done ? '완료' : rush ? `⚡ 지금 바로${rushRisk(x, trip) ? ' · 빠듯해요' : ''}` : late > 0 ? `${late}일 지남` : late === 0 ? '오늘' : `${E.label(x.date)} · D${x.off >= 0 ? '+' : ''}${x.off}`;
    const owner = trip && x.owner ? (trip.members.find((m) => m.id === x.owner) || {}).name : '';
    const why = !x.done && late > 0 && trip ? lateWhy(x, trip, late) : '';
    return `<li class="task${x.red ? ' red' : ''}${x.done ? ' done' : ''}${!x.done && late > 0 ? ' late' : ''}">
      <label class="check"><input type="checkbox" data-act="toggle" data-trip="${trip.id}" data-task="${x.id}" ${x.done ? 'checked' : ''}>
        <span class="box" aria-hidden="true"></span>
        <span class="t-body"><span class="t-title">${esc(x.t)}</span>
          <span class="t-when">${esc(when)}${owner ? ` <b class="own">담당 ${esc(owner)}</b>` : ''}${opts.showTrip ? ` · ${esc(E.course(trip.courseId).name)}` : ''}</span>${why ? `<span class="t-late">${why}</span>` : ''}</span></label>
      ${!x.done && trip ? (() => { const bl = taskBookLinks(x, trip); return bl.length ? `<div class="t-book" role="group" aria-label="${esc(x.t)} 예약 링크">${bl.map((l) => l.u.startsWith('#') ? `<a class="book-link" href="${esc(l.u)}">${esc(l.t)} ›</a>` : `<a class="book-link" href="${esc(l.u)}" target="_blank" rel="noopener">${esc(l.t)}<span class="sr-only"> (새 창)</span> ↗</a>`).join('')}</div>` : ''; })() : ''}
      ${opts.expand ? `<details class="t-more"><summary>자세히</summary>
        ${x.why ? `<p>${esc(x.why)}</p>` : ''}
        <div class="t-actions">
          ${x.link ? `<a class="btn small" href="${esc(x.link)}" target="_blank" rel="noopener">바로 하러 가기</a>` : ''}
          ${!x.done && late >= 0 && (x.snooze || 0) < 3 ? `<button class="btn small ghost" data-act="snooze" data-trip="${trip.id}" data-task="${x.id}">이따 다시 알려줘 (${3 - (x.snooze || 0)}번 남음)</button>` : ''}
          <label class="owner">담당 <select data-act="owner" data-trip="${trip.id}" data-task="${x.id}"><option value="">정하지 않음</option>${trip.members.filter((m) => m.type === 'adult' || m.type === 'senior').map((m) => `<option value="${m.id}" ${x.owner === m.id ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label>
        </div></details>` : ''}
    </li>`;
  }

  /* ── 소개 (첫 방문) ── */
  const INTRO = [
    ['🎯', '키워드만 고르면 맞춤 코스', '조용한 쉼, 숨겨진 찐 여행지, 엄마랑 여행, 부모님 효도처럼 원하는 여행을 고르거나 적으면 맞는 코스부터 순위로 보여드려요.'],
    ['🗺', '코스만 고르면 일정 완성', '하루하루 갈 곳과 이동 방법, 역·출구, 점심·저녁까지 짜드려요. 지도에서 이동경로가 움직이며 보여요.'],
    ['🍽', '날짜마다 맛집·쇼핑·쿠폰', '그날 갈 곳 근처 맛집 순위, 어디서 뭘 살지, 챙길 특가 쿠폰과 핫한 정보까지 날짜별로 모아요.'],
    ['👨‍👩‍👧', '함께 가는 사람에 맞춰서', '아이·아기·부모님·친구, 남녀 인원만 넣으면 준비물과 할 일이 사람에 맞게 바뀌어요.'],
    ['⏰', 'D-day 거꾸로 할 일 알림', '여권 확인, 항공·숙소 예약, 환전까지 출발일에서 거꾸로 날짜를 잡고 끝낼 때까지 알려드려요.'],
    ['⚡', '갑자기 떠나도 OK', '2주 안에 떠나는 벼락치기 여행은 바로 준비되는 짧은 코스와 급한 순서로 챙겨드려요.']
  ];
  function viewIntro() {
    const again = !!S.settings.introSeen;
    return `<main class="intro">
      <div class="intro-hero">
        <p class="intro-gate"><span>ICN</span> 탑승 안내</p>
        <div class="board big flip" aria-hidden="true"><div class="flaps">${'출발!'.split('').map((ch, i) => `<span class="flap" style="--i:${i}">${ch}</span>`).join('')}</div></div>
        <h1>챙겨줘 트립</h1>
        <p class="intro-lead">아이랑, 부모님이랑, 친구랑 떠나는 여행.<br>일정·맛집·준비물·할 일을 한 번에 챙겨드려요.</p>
      </div>
      <ul class="intro-list">${INTRO.map(([ic, t, d]) => `<li><span class="i-ic" aria-hidden="true">${ic}</span><div><strong>${t}</strong><p>${d}</p></div></li>`).join('')}</ul>
      <p class="note intro-note">가입 없이 바로 써요. 입력한 내용은 이 기기에만 저장돼요.</p>
      <div class="intro-cta">
        <button class="btn primary wide" data-act="intro-start" data-to="new">${again ? '여행 만들기' : '시작하기'}</button>
        <button class="btn ghost wide" data-act="intro-start" data-to="explore">먼저 나라별로 둘러보기</button>
        ${again ? '<a class="btn ghost wide" href="#/">첫 화면으로</a>' : ''}
      </div></main>`;
  }

  /* 🎯 키워드로 찾기 — 적은 말에서 테마를 찾아요 (예: "엄마랑 조용한 온천") */
  function kwMatch(text) {
    const t = String(text || '');
    const ids = STYLES.filter((st) => st.kw && new RegExp(st.kw).test(t)).map((st) => st.id);
    const temp = /따뜻|더운|더운 나라|여름 나라/.test(t) ? 'warm' : /눈|겨울 나라|시원|선선|설경/.test(t) ? 'cool' : '';
    return { ids, temp };
  }
  let hhTab = 'theme'; // 첫 화면: 테마로 / 돈에 맞춰 찾기
  const HOME_KW = ['quiet', 'hidden', 'mom', 'parents', 'friends', 'active', 'onsen', 'budget'];
  const kwForm = (id, ph) => `<form class="kw-form" role="search" aria-label="키워드로 여행 찾기"><label class="sr-only" for="${id}">원하는 여행을 적어 보세요</label>
    <input class="kw-input" id="${id}" type="search" placeholder="${ph}" autocomplete="off" enterkeyhint="search"><button type="submit" class="btn primary small">찾기</button></form>`;
  function homeHero() {
    return `<section class="home-hero" aria-labelledby="hh-h">
      <svg class="hh-art" viewBox="0 0 390 170" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false"><defs><linearGradient id="hhs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#13203B"/><stop offset=".5" stop-color="#4B4584"/><stop offset="1" stop-color="#F29A72"/></linearGradient><radialGradient id="hhg"><stop offset="0" stop-color="#FFE3A3" stop-opacity=".9"/><stop offset="1" stop-color="#FFE3A3" stop-opacity="0"/></radialGradient></defs>
        <rect width="390" height="170" fill="url(#hhs)"/><circle cx="292" cy="112" r="74" fill="url(#hhg)"/><circle cx="292" cy="112" r="30" fill="#FFD98A"/>
        <g fill="#fff"><ellipse cx="78" cy="58" rx="34" ry="9" opacity=".55"/><ellipse cx="100" cy="50" rx="22" ry="8" opacity=".55"/><ellipse cx="330" cy="46" rx="28" ry="7" opacity=".4"/></g>
        <path d="M30 104 C90 96 150 88 214 70" stroke="#fff" stroke-opacity=".7" stroke-width="2" stroke-dasharray="2 7" stroke-linecap="round" fill="none"/>
        <g transform="translate(222 64) rotate(-14)" fill="#fff"><path d="M0 6 L26 2 L30 6 L26 10 Z"/><path d="M10 6 L4 -8 L9 -8 L18 4 Z"/><path d="M10 6 L4 20 L9 20 L18 8 Z"/></g>
        <path d="M0 150 C60 124 110 128 170 144 C230 158 300 120 390 140 L390 170 L0 170 Z" fill="#2A2C5E" opacity=".75"/><path d="M0 160 C70 140 140 150 210 158 C280 166 340 148 390 156 L390 170 L0 170 Z" style="fill:var(--board)"/></svg>
      <p class="intro-gate"><span>ICN</span> 탑승 안내</p>
      <h2 id="hh-h">누구나 쉽게 떠나는 여행</h2>
      <p class="hh-lead">국내인지 해외인지만 고르세요. 코스·일정·맛집·준비물·할 일은 다 챙겨드려요.</p>
      <button type="button" class="quick-go hh-quick" data-act="go-quick"><span aria-hidden="true">⚡</span><span class="nt-t"><b>급하게 떠나요? 벼락치기 여행</b><small>2주 안에 출발 — 지금 할 일부터 순서대로 챙겨드려요</small></span></button>
      <button type="button" class="hh-paste" data-act="go-paste">📋 이미 예약했어요? <b>예약 내용 붙여넣기</b></button>
      <div class="hh-scope" role="group" aria-label="국내 또는 해외">
        <button type="button" class="hh-go" data-act="go-scope" data-v="kr"><span aria-hidden="true">🇰🇷</span><span><b>국내 여행</b><small>KTX·국내선 · 신분증만 챙겨요</small></span></button>
        <button type="button" class="hh-go" data-act="go-scope" data-v="intl"><span aria-hidden="true">✈️</span><span><b>해외 여행</b><small>${countryIds().filter((id) => !COUNTRIES[id].domestic).length}개 나라 · 여권·환전까지</small></span></button></div>
      <div class="seg-tabs hh-tabs" role="group" aria-label="찾는 방법">${[['theme', '🎯 테마로 찾기'], ['budget', '💰 돈에 맞춰 찾기']].map(([v, l]) => `<button type="button" data-act="hh-tab" data-v="${v}" aria-pressed="${hhTab === v}">${l}</button>`).join('')}</div>
      ${hhTab === 'theme' ? `<div class="hh-kw" role="group" aria-label="테마 키워드">${HOME_KW.map((id) => { const st = STYLES.find((x) => x.id === id); return `<button type="button" class="hh-chip" data-act="go-theme" data-v="${id}">${st.e} ${esc(st.n)}</button>`; }).join('')}</div>`
      : `<div class="hh-kw" role="group" aria-label="돈에 맞춰 가기">${[['kr', 100, '4'], ['kr', 200, '4'], ['intl', 300, '4'], ['intl', 500, '4']].map(([sc, v, p]) => `<button type="button" class="hh-chip" data-act="go-budget" data-s="${sc}" data-v="${v}" data-p="${p}">${sc === 'kr' ? '🇰🇷 국내' : '✈️ 해외'} ${v}만원 · 4인</button>`).join('')}</div>`}
      ${kwForm('home-kw', '예: 엄마랑 조용한 온천')}
      <ul class="hh-feat">${INTRO.slice(1, 5).map(([ic, t]) => `<li><span aria-hidden="true">${ic}</span>${esc(t)}</li>`).join('')}</ul>
      <a class="hh-more" href="#/intro">챙겨줘 트립 자세히 알아보기 ›</a>
    </section>`;
  }
  /* 일정 탭: 고른 테마 팁 + 💎 숨겨진 찐 여행지 */
  function themeBox(trip) {
    const sts = (trip.styles || []).map((id) => STYLES.find((x) => x.id === id)).filter((x) => x && x.tip);
    if (!sts.length) return '';
    return `<details class="theme-box" open><summary>🎯 우리 여행 테마 <small>${sts.map((x) => `${x.e} ${esc(x.n)}`).join(' · ')}</small></summary>
      <ul>${sts.map((x) => `<li><b>${x.e} ${esc(x.n)}</b><span>${esc(x.tip)}</span></li>`).join('')}</ul></details>`;
  }
  function gemBox(trip) {
    const hs = HIDDEN[trip.courseId] || []; if (!hs.length) return '';
    const want = (trip.styles || []).includes('hidden');
    return `<details class="gem"${want ? ' open' : ''}><summary>💎 숨겨진 찐 여행지 <small>덜 알려진 곳 ${hs.length}곳</small></summary>
      <ul class="gem-list">${hs.map((h) => `<li><b>${esc(h.n)}</b><span>${esc(h.why)}</span>
        <div class="t-book"><a class="book-link" href="${maps(h.q)}" target="_blank" rel="noopener">지도<span class="sr-only"> (${esc(h.n)} · 새 창)</span> ↗</a><a class="book-link" href="https://search.naver.com/search.naver?where=blog&query=${encodeURIComponent(h.n.split(' (')[0] + ' 후기')}&nso=so%3Add" target="_blank" rel="noopener">최신 후기<span class="sr-only"> (${esc(h.n)} · 새 창)</span> ↗</a></div></li>`).join('')}</ul>
      <p class="note">관광객이 덜 가는 곳을 골랐어요. 운영 시간·교통은 바뀔 수 있으니 최신 후기로 확인하고, 가고 싶은 날의 일정 하나와 바꿔 가 보세요.</p></details>`;
  }


  /* ── 📋 예약 내용 붙여넣기 — 기기 안에서만 읽어 코스·날짜·인원을 채워요 ── */
  const PLACE = { 'jp-kansai': ['오사카', '간사이', '교토', 'KIX', 'OSAKA', 'KANSAI'], 'jp-tokyo': ['도쿄', '동경', '나리타', '하네다', 'NRT', 'HND', 'TOKYO'], 'jp-fukuoka': ['후쿠오카', '유후인', 'FUK', 'FUKUOKA'], 'jp-okinawa': ['오키나와', '나하', 'OKA', 'OKINAWA'], 'jp-hokkaido': ['삿포로', '홋카이도', '신치토세', 'CTS', 'SAPPORO'],
    'cn-shanghai': ['상하이', '상해', '푸둥', 'PVG', 'SHANGHAI'], 'cn-beijing': ['베이징', '북경', 'PEK', 'PKX', 'BEIJING'], 'hk-hkmo': ['홍콩', '마카오', 'HKG', 'HONG KONG', 'MACAU'], 'tw-taipei': ['타이베이', '타이페이', '타오위안', 'TPE', 'TAIPEI'],
    'vn-danang': ['다낭', '호이안', 'DAD', 'DA NANG', 'DANANG'], 'vn-nhatrang': ['나트랑', '나짱', '깜란', 'CXR', 'NHA TRANG'], 'th-bangkok': ['방콕', '수완나품', 'BKK', 'DMK', 'BANGKOK'], 'th-phuket': ['푸껫', '푸켓', 'HKT', 'PHUKET'], 'ph-cebu': ['세부', '막탄', 'CEB', 'CEBU'], 'my-kk': ['코타키나발루', 'BKI', 'KOTA KINABALU'], 'sg-singapore': ['싱가포르', '싱가폴', '창이', 'SINGAPORE'],
    'kr-jeju': ['제주', 'CJU', 'JEJU'], 'kr-busan': ['부산', '해운대', '광안리', 'BUSAN'], 'kr-gangneung': ['강릉', '정동진'], 'kr-gyeongju': ['경주', '보문'], 'kr-yeosu': ['여수', '순천'] };
  const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  function parseBooking(text) {
    const up = text.toUpperCase(), out = { courseId: '', dates: [], adult: 0, child: 0, infant: 0, nights: 0 };
    // 1) 어디로 — 가장 많이 나온 도시·공항
    let best = 0;
    Object.entries(PLACE).forEach(([id, ks]) => { if (!COURSES.some((c) => c.id === id)) return;
      const n = ks.reduce((a, k) => a + (/^[A-Z ]+$/.test(k) ? (up.match(new RegExp(`(^|[^A-Z])${k}([^A-Z]|$)`, 'g')) || []).length : up.split(k).length - 1), 0);
      if (n > best) { best = n; out.courseId = id; } });
    // 2) 날짜 — 2027-01-20 · 2027.1.20 · 2027년 1월 20일 · 1월 20일 · 20 Jan 2027 · Jan 20, 2027
    const ok = (y, m, d) => { const dt = new Date(y, m - 1, d); return m >= 1 && m <= 12 && d >= 1 && d <= 31 && dt.getMonth() === m - 1 ? E.fmt(dt) : ''; };
    const push = (v) => { if (v && !out.dates.includes(v)) out.dates.push(v); };
    let rest = text.replace(/(20\d{2})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})/g, (_, y, m, d) => { push(ok(+y, +m, +d)); return ' '; });
    rest = rest.replace(/(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?,?\s+(20\d{2})/g, (_, d, mo, y) => { const m = MON[mo.toLowerCase()]; if (m) push(ok(+y, m, +d)); return ' '; });
    rest = rest.replace(/([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(20\d{2})/g, (_, mo, d, y) => { const m = MON[mo.toLowerCase()]; if (m) push(ok(+y, m, +d)); return ' '; });
    const now = new Date(), near = (m, d) => { let v = ok(now.getFullYear(), m, d); if (v && v < E.today()) v = ok(now.getFullYear() + 1, m, d); return v; };
    rest.replace(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/g, (_, m, d) => { push(near(+m, +d)); return ' '; });
    out.dates.sort();
    const nt = text.match(/(\d{1,2})\s*박/); if (nt) out.nights = +nt[1];
    // 3) 몇 명 — 성인 2 · 소아 1 · 유아 1 / 2 adults
    const cnt = (ko, en) => { const a = text.match(new RegExp(`(?:${ko})\\s*[:：]?\\s*(\\d{1,2})\\s*(?:명|인)?`)) || text.match(new RegExp(`(\\d{1,2})\\s*(?:${en})`, 'i')) || text.match(new RegExp(`(?:${en})\\s*[:：x×]?\\s*(\\d{1,2})`, 'i')); return a ? Math.min(9, +a[1]) : 0; };
    out.adult = cnt('성인|어른|대인', 'adults?'); out.child = cnt('소아|아동|어린이|아이', 'child(?:ren)?|kids?'); out.infant = cnt('유아|영아|아기', 'infants?|bab(?:y|ies)');
    return out;
  }
  function applyBooking(text) {
    const r = parseBooking(text), got = [];
    if (r.dates.length) { const fut = r.dates.filter((d) => d >= E.today()); W.start = (fut.length ? fut : r.dates)[0]; got.push(`${E.label(W.start)} 출발`); }
    const last = r.dates[r.dates.length - 1], span = r.dates.length > 1 ? E.diff(W.start, last) : 0;
    const nights = r.nights || (span >= 1 && span <= 30 ? span : 0);
    const n = r.adult + r.child + r.infant;
    if (n) { const c = {}; W.members = [['adult', '어른', r.adult], ['child', '아이', r.child], ['infant', '아기', r.infant]].flatMap(([type, nm, k]) => Array.from({ length: k }, () => { c[nm] = (c[nm] || 0) + 1; return { id: uid(), name: `${nm} ${c[nm]}`, type, sex: '', age: type === 'child' ? 7 : type === 'infant' ? 1 : null, passport: '', tags: [], allergy: '' }; }));
      got.push([r.adult && `어른 ${r.adult}`, r.child && `아이 ${r.child}`, r.infant && `아기 ${r.infant}`].filter(Boolean).join(' · ')); }
    if (r.courseId) { const c = E.course(r.courseId); W.scope = isDom(c) ? 'kr' : 'intl'; W.c = c.c; W.courseId = c.id; W.nights = nights || c.nights; W.mode = 'air'; got.unshift(c.name); if (nights) got.push(`${nights}박`); }
    else if (nights) { W.pnights = nights; got.push(`${nights}박`); }
    return { r, got };
  }
  function pasteBlock() {
    return `<details class="quick paste"${W.popen ? ' open' : ''}><summary>📋 예약 내용 붙여넣기 <small>이미 예약했다면 — 날짜·인원을 알아서 채워요</small></summary>
      <form data-form="paste"><label for="w-paste">항공권·숙소 예약 확인 메일이나 문자를 그대로 붙여 넣으세요</label>
        <textarea id="w-paste" name="t" rows="5" placeholder="예) 인천(ICN) → 후쿠오카(FUK) 2027.01.20 / 귀국 2027.01.23 · 성인 2 소아 1">${esc(W.ptext || '')}</textarea>
        <button class="btn primary" type="submit">읽어서 채우기</button></form>
      ${W.pmsg ? `<p class="note paste-msg" role="status">${W.pmsg}</p>` : ''}
      <p class="note">붙여 넣은 글은 이 휴대폰 안에서만 읽고, 저장하거나 어디로도 보내지 않아요. 사진·캡처는 아직 못 읽어요.</p></details>`;
  }

  /* ── 👨‍👩‍👧 가족에게 보내기 — 여행과 끝낸 일을 링크 하나에 담아요 (서버 없음) ── */
  const b64e = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const b64d = (t) => { try { return JSON.parse(decodeURIComponent(escape(atob(t.replace(/-/g, '+').replace(/_/g, '/'))))); } catch (e) { return null; } };
  function shareLink(trip) {
    const done = Object.entries(trip.state || {}).filter(([, v]) => v && v.done).map(([k]) => k);
    const p = { v: 1, sid: trip.sid || trip.id, c: trip.courseId, s: trip.start, n: trip.nights, f: trip.from, m: trip.mode, mb: trip.members.map((m) => [m.name, m.type, m.sex || '', m.age == null ? '' : m.age, m.passport || '', m.tags || [], m.allergy || '']), p: trip.party || [], st: trip.styles || [], b: trip.budget || 0, d: done, o: Object.fromEntries(Object.entries(trip.state || {}).filter(([, v]) => v && v.owner).map(([k, v]) => [k, trip.members.findIndex((m) => m.id === v.owner)]).filter(([, i]) => i >= 0)), cr: trip.created || 0 };
    return `${location.origin}${location.pathname}#/join/${b64e(p)}`;
  }
  function tripFromShare(p) {
    if (!p || p.v !== 1 || !COURSES.some((c) => c.id === p.c) || !/^\d{4}-\d{2}-\d{2}$/.test(p.s || '') || !Array.isArray(p.mb)) return null;
    const types = Object.keys(TYPES);
    const t = { id: uid(), sid: String(p.sid || '').slice(0, 20), courseId: p.c, start: p.s, nights: Math.max(1, Math.min(30, Number(p.n) || 1)), from: String(p.f || 'ICN').slice(0, 20), mode: ['air', 'ship', 'car', 'rent'].includes(p.m) ? p.m : 'air',
      members: p.mb.slice(0, 12).map((a) => ({ id: uid(), name: String(a[0] || '가족').slice(0, 20), type: types.includes(a[1]) ? a[1] : 'adult', sex: a[2] === 'm' || a[2] === 'f' ? a[2] : '', age: a[3] === '' || a[3] == null ? null : Number(a[3]) || 0, passport: /^\d{4}-\d{2}(-\d{2})?$/.test(a[4] || '') ? a[4] : '', tags: (Array.isArray(a[5]) ? a[5] : []).filter((t) => TAGS[t]), allergy: String(a[6] || '').slice(0, 60) })),
      party: (p.p || []).filter((k) => PARTY[k]), styles: (p.st || []).filter((id) => STYLES.some((x) => x.id === id)), ...(Number(p.b) > 0 ? { budget: Number(p.b) } : {}),
      state: Object.fromEntries((Array.isArray(p.d) ? p.d : []).slice(0, 200).map((k) => [String(k).slice(0, 40), { done: true, doneAt: Date.now() }])), packed: {}, memo: {}, created: Number(p.cr) || Date.now() };
    if (p.o && typeof p.o === 'object') Object.entries(p.o).slice(0, 300).forEach(([k, i]) => { const m = t.members[Number(i)]; if (m && (m.type === 'adult' || m.type === 'senior')) t.state[String(k).slice(0, 40)] = { ...(t.state[String(k).slice(0, 40)] || {}), owner: m.id }; });
    return t;
  }
  async function sendTrip(trip) {
    const c = E.course(trip.courseId), left = taskList(trip).filter((x) => !x.done).sort((a, b) => a.date.localeCompare(b.date));
    const text = `[챙겨줘 트립] ${c.name} · ${E.label(trip.start)} 출발 ${trip.nights}박\n남은 할 일 ${left.length}개${left.length ? `\n${left.slice(0, 5).map((x) => `· ${x.t}`).join('\n')}${left.length > 5 ? `\n… 외 ${left.length - 5}개` : ''}` : ''}\n\n아래 링크를 열면 같은 여행이 내 휴대폰에 담겨요.`;
    const url = shareLink(trip);
    if (navigator.share) { try { await navigator.share({ title: `${c.name} 여행 준비`, text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(`${text}\n${url}`); toast('링크를 복사했어요. 카카오톡·문자에 붙여 넣어 보내세요.'); }
    catch (e) { toast('복사가 안 됐어요. 주소창의 링크를 길게 눌러 복사해 주세요.'); location.hash = url.split('#')[1]; }
  }
  function viewJoin(data) {
    const t = tripFromShare(b64d(data || ''));
    if (!t) return `<header class="top"><a class="back" href="#/" aria-label="홈으로">‹</a><h1>여행 받기</h1></header><main class="home"><section class="empty"><h2>링크를 읽지 못했어요</h2><p>링크가 중간에 잘렸을 수 있어요. 보낸 사람에게 다시 보내 달라고 해 주세요.</p><a class="btn primary" href="#/">홈으로</a></section></main>`;
    const c = E.course(t.courseId), mine = S.trips.find((x) => (x.sid || x.id) === t.sid), doneK = Object.keys(t.state).filter((k) => t.state[k].done), nDone = doneK.length, nOwn = Object.keys(t.state).filter((k) => t.state[k].owner).length;
    const add = mine ? doneK.filter((k) => !(mine.state && mine.state[k] && mine.state[k].done)).length : 0;
    return `<header class="top"><a class="back" href="#/" aria-label="홈으로">‹</a><h1>여행 받기</h1></header>
      <main class="home join">${board(t, false)}
        <section class="confirm"><h2>${esc(c.name)} 여행이 도착했어요</h2>
        <ul class="summary"><li><b>${E.label(t.start)}</b> 출발 · <b>${t.nights}박</b></li><li>함께 가는 사람 <b>${t.members.length}명</b> — ${t.members.map((m) => esc(m.name)).join(', ')}</li><li>끝낸 일 <b>${nDone}개</b>가 표시돼 있어요</li>${nOwn ? `<li>담당이 정해진 일 <b>${nOwn}개</b></li>` : ''}</ul>
        ${mine ? `<p class="note">이 여행은 이미 내 휴대폰에 있어요. 상대가 끝낸 일 <b>${add}개</b>를 내 목록에도 끝냄으로 합칠게요. 내가 끝낸 일은 그대로 남아요.</p>
          <button class="btn primary wide" data-act="join-save" data-d="${esc(data)}">${add ? `끝낸 일 ${add}개 합치기` : '내 여행 열기'}</button>`
        : `<button class="btn primary wide" data-act="join-save" data-d="${esc(data)}">내 휴대폰에 담기</button>`}
        <p class="note">자동으로 맞춰지지는 않아요. 일을 끝낸 뒤 "가족에게 보내기"를 다시 누르면 상대가 합칠 수 있어요.</p></section></main>`;
  }

  /* ── 홈 ── */
  function viewHome() {
    const nt = nextTrip(), due = dueTasks(), past = S.trips.filter((t) => phase(t).kind === 'after');
    if (!S.trips.length) {
      return `<header class="top"><h1>챙겨줘 트립</h1><span class="top-links"><a class="icon-link" href="#/intro" aria-label="앱 소개">ⓘ</a><a class="icon-link" href="#/settings" aria-label="설정">⚙</a></span></header>
      <main class="home">${homeHero()}<section class="empty">
        <div class="board big demo" aria-hidden="true"><div class="flaps">${'D-60'.split('').map((c, i) => `<span class="flap" style="--i:${i}">${c}</span>`).join('')}</div></div>
        <h2>어디로, 누구랑 가요?</h2>
        <p>나라와 코스, 함께 갈 가족만 고르면 준비물·일정·맛집·D-day 할 일을 한 번에 짜드려요. 할 일은 끝낼 때까지 계속 알려드려요.</p>
        <a class="new-trip" href="#/new"><span class="nt-plus" aria-hidden="true">＋</span><span class="nt-t"><b>새 여행 만들기</b><small>나라·코스·가족만 고르면 끝</small></span></a>
      </section>
      ${exploreBlock()}</main>`;
    }
    return `<header class="top"><h1>챙겨줘 트립</h1><span class="top-links"><a class="icon-link" href="#/intro" aria-label="앱 소개">ⓘ</a><a class="icon-link" href="#/settings" aria-label="설정">⚙</a></span></header>
      <main class="home">${homeHero()}${nt ? `<a class="board-link" href="#/trip/${nt.id}/tasks">${board(nt, true)}</a>` : ''}
      ${nt && phase(nt).d <= 1 && phase(nt).kind !== 'during' ? departCard(nt, { home: true }) : ''}
      <section class="today">
        <h2>오늘 할 일 <span class="count">${due.length}</span></h2>
        ${due.length ? `<ul class="tasks">${due.slice(0, 3).map((x) => taskRow(x, { trip: x.trip, showTrip: S.trips.length > 1 })).join('')}</ul>
          ${due.length > 3 ? `<p class="more">나머지 ${due.length - 3}개는 여행 화면에 있어요. 하나씩 끝내면 다음 걸 보여드릴게요.</p>` : ''}`
        : `<p class="calm">오늘은 할 일이 없어요. 다음 할 일 날짜가 되면 알려드릴게요.</p>`}
      </section>
      <a class="new-trip" href="#/new"><span class="nt-plus" aria-hidden="true">＋</span><span class="nt-t"><b>새 여행 만들기</b><small>나라·코스·가족만 고르면 끝</small></span></a>
      <section class="trips">
        <h2>내 여행</h2>
        <ul class="trip-list">${S.trips.filter((t) => phase(t).kind !== 'after').sort((a, b) => a.start.localeCompare(b.start)).map((t) => tripLine(t)).join('')}</ul>
        ${past.length ? `<details class="past"><summary>다녀온 여행 ${past.length}개</summary><ul class="trip-list">${past.map((t) => tripLine(t)).join('')}</ul></details>` : ''}
      </section>
      ${exploreBlock()}</main>`;
  }

  /* ── 나라별로 둘러보기 ── */
  const FAM3 = [{ type: 'adult' }, { type: 'adult' }, { type: 'child' }];
  const estOf = (c) => E.cost({ courseId: c.id, nights: c.nights, members: FAM3 }).total;
  const countryIds = () => Object.keys(COUNTRIES).filter((id) => COURSES.some((c) => c.c === id));
  function exploreBlock() {
    const regions = [...new Set(countryIds().map((id) => COUNTRIES[id].region))];
    return `<section class="explore"><h2>나라별로 둘러보기</h2>
      <p class="note">여행을 만들기 전에 나라마다 코스·가격·숙소를 비교해 보세요.</p>
      ${regions.map((r) => `<h3 class="region">${esc(r)}</h3><div class="x-grid">${countryIds().filter((id) => COUNTRIES[id].region === r).map((id) => {
        const cs = COURSES.filter((c) => c.c === id), best = cs.filter((c) => RANK[c.id]).sort((a, b) => RANK[a.id][0] - RANK[b.id][0])[0];
        const min = Math.min(...cs.map((c) => estOf(c)[0]));
        return `<a class="x-card" href="#/explore/${id}">${ART.scene((best || cs[0]).id, 'x-art')}<strong>${esc(COUNTRIES[id].name)}</strong>
          <span>코스 ${cs.length}개${best ? ` · 인기 ${RANK[best.id][0]}위` : ''}</span><span class="x-min">${won(min)}부터</span></a>`;
      }).join('')}</div>`).join('')}</section>`;
  }
  function viewExplore(id) {
    const ids = countryIds(); if (!COUNTRIES[id] || !ids.includes(id)) id = ids[0];
    const k = COUNTRIES[id], cs = COURSES.filter((c) => c.c === id).sort((a, b) => (RANK[a.id] ? RANK[a.id][0] : 99) - (RANK[b.id] ? RANK[b.id][0] : 99));
    return `<header class="top sub"><a class="icon-link" href="#/" aria-label="홈으로">←</a><h1>나라별로 둘러보기</h1><a class="home-btn" href="#/" aria-label="맨 처음 화면으로">🏠<span class="hb-t"> 처음으로</span></a></header>
      <nav class="x-tabs" aria-label="나라">${ids.map((x) => `<a href="#/explore/${x}" ${x === id ? 'aria-current="page"' : ''}>${esc(COUNTRIES[x].name)}</a>`).join('')}</nav>
      <main class="x-body">
        <section class="info"><h2>${esc(k.name)} 기본 정보</h2>
          <dl><dt>비자</dt><dd>${esc(k.visa)}</dd><dt>돈</dt><dd>${esc(k.cur)}</dd><dt>전기</dt><dd>${esc(k.plug)}</dd></dl>${payBlock(k)}${shopBlock(id)}</section>
        ${cs.map((c) => {
          const hs = (HOTELS[c.id] || []).slice().sort((a, b) => b.reviews - a.reviews);
          return `<article class="x-course">${ART.scene(c.id, 'xc-art')}
            <h2>${rankBadge(c.id)}${esc(c.name)}</h2>
            <p class="c-meta">${c.nights}박 ${c.nights + 1}일 · ${esc(c.airName)} · 숙소 ${esc(c.base)}</p>${shipBadge(c.id)}
            <p class="x-price"><b>${wonRange(estOf(c))}</b><small>어른 2 + 아이 1 · ${goName(c)}+숙소 예상</small></p>
            ${RANK[c.id] ? `<p class="note">${esc(RANK[c.id][1])}</p>` : ''}
            <ol class="x-days">${c.days.map((d, i) => `<li><b>${i + 1}일</b> ${esc(d.t)}</li>`).join('')}</ol>
            <p class="c-tip">${esc(c.tip)}</p>
            ${hs.length ? `<details class="x-hotels"><summary>인기 숙소 ${hs.length}곳 · 1박 ${won(Math.min(...hs.map((h) => h.krw)))}부터</summary><ul>${hs.map((h) => `<li><a href="${maps(h.n)}" target="_blank" rel="noopener">${esc(h.n)}</a> <small>${h.star ? `${'★'.repeat(h.star)} · ` : ''}평점 ${h.score} · ${won(h.krw)}</small></li>`).join('')}</ul></details>` : ''}
            <button class="btn primary wide" data-act="start-course" data-id="${c.id}">이 코스로 여행 만들기</button>
          </article>`;
        }).join('')}
        <p class="note">항공권은 비수기 대략 범위, 숙소는 trivago ${esc(HOTEL_QUERY.checked)} 조회 최저가예요. 식비·입장료는 빠져 있어요.</p>
      </main>`;
  }
  function tripLine(t) {
    const c = E.course(t.courseId), ph = phase(t), tl = taskList(t), done = tl.filter((x) => x.done).length;
    return `<li><a href="#/trip/${t.id}/tasks"><span class="tl-thumb">${ART.scene(c.id, 'tl-art')}<span class="tl-d">${esc(ph.text)}</span></span>
      <span class="tl-main"><strong>${esc(c.name)}</strong><span>${esc(COUNTRIES[c.c].name)} · ${esc(E.label(t.start))} · 할 일 ${done}/${tl.length}</span>${partyOf(t).length ? `<span class="tl-party">${esc(partyLabel(t))}</span>` : ''}</span></a>
      <span class="tl-btns">${phase(t).kind === 'after' ? `<button class="tl-again" data-act="again" data-trip="${t.id}" aria-label="${esc(c.name)} 여행 그대로 다시 가기">🔁 다시 가기</button>` : ''}<button class="tl-del" data-act="delete-trip" data-trip="${t.id}" aria-label="${esc(c.name)} ${esc(E.label(t.start))} 여행 지우기">지우기</button></span></li>`;
  }

  /* ⚡ 벼락치기 여행 — 출발까지 며칠 남았는지 고르면, 그 안에 준비가 되는 짧은 코스부터 보여줘요 */
  const QLEADS = [['wk', '이번 주말'], ['3', '3일 뒤'], ['7', '1주 뒤'], ['14', '2주 뒤']];
  const weekendLead = () => ((6 - E.parse(E.today()).getDay() + 7) % 7) || 7; // 다가오는 토요일까지
  const qLeadDays = (v) => (v === 'wk' ? weekendLead() : Number(v || 7));
  function quickBlock() {
    const lv = W.qlead || '7', lead = qLeadDays(lv), start = E.addDays(E.today(), lead);
    const rows = QUICK.map((q, i) => {
      const c = E.course(q.id), t = { courseId: q.id, nights: q.n, start, members: FAM3, from: 'ICN', mode: 'air' };
      const resv = E.itinerary(t).reduce((n, d) => n + d.s.filter((sp) => sp.r).length, 0);
      return { q, c, i, resv, tight: q.lead > lead, cost: E.cost(t).total };
    }).sort((a, b) => a.tight - b.tight || a.i - b.i);
    return `<details class="quick qk"${W.qopen ? ' open' : ''}><summary>⚡ 벼락치기 여행 <small>2주 안에 떠나도 준비되는 짧은 코스</small></summary>
      <div class="seg-tabs q-lead" role="group" aria-label="출발까지 남은 날">${QLEADS.map(([v, l]) => `<button type="button" data-act="q-lead" data-v="${v}" aria-pressed="${lv === v}">${l}</button>`).join('')}</div>
      <p class="note">출발 <b>${esc(E.label(start))}</b> (${lead}일 뒤) 기준이에요. 코스를 누르면 이 날짜와 추천 박 수로 바로 채워요.</p>
      <ol class="rank-list q-list">${rows.map(({ q, c, resv, tight, cost }, i) => `<li><button class="rank-row q-row${tight ? ' tight' : ''}" data-act="pick-quick" data-id="${q.id}">
        <span class="rk">${i + 1}</span>
        <span class="rk-main"><strong>${esc(c.name)} · ${q.n}박 ${q.n + 1}일</strong><small>✈ ${esc(q.fly)} · ${esc(COUNTRIES[c.c].visa.split(/[·(]/)[0].trim())} · ${resv ? `미리 예약 ${resv}곳` : '미리 예약할 곳 없음'}</small>
          <span class="q-why">👍 ${esc(q.why)}</span><span class="q-risk">⚠️ ${esc(q.risk)}</span>
          ${tight ? `<span class="q-tight">⏳ ${lead}일이면 빠듯해요 — ${q.lead}일 이상 여유가 있으면 좋아요</span>` : ''}</span>
        <span class="rk-price">${won(cost[0])}~</span></button></li>`).join('')}</ol>
      <p class="note">⚡ 벼락치기 3가지 먼저: ① 가족 모두 여권 만료일이 6개월 이상 남았는지 ② 항공권과 숙소를 같은 날 잡기 ③ 꼭 갈 곳은 입장권 남은 날짜부터 확인. 금액은 어른 2 + 아이 1 · 비수기 항공+숙소 어림값이라 임박한 표는 더 비쌀 수 있어요.</p></details>`;
  }

  /* 💰 돈에 맞춰 가기 — 예산·인원을 고르면 교통+숙소+식비·놀거리까지 넣어 갈 수 있는 코스를 찾아요 */
  const DAILY = { kr: 6, jp: 8, cn: 6, hk: 9, tw: 6, vn: 4, th: 4, ph: 4, my: 4, sg: 9 }; // 1인 하루 식비·현지 교통·입장료 어림 (만원)
  const BPAX = [['2', '2명', ['adult', 'adult']], ['3', '3인 가족', ['adult', 'adult', 'child']], ['4', '4인 가족', ['adult', 'adult', 'child', 'child']], ['5', '5인 가족', ['adult', 'adult', 'child', 'child', 'child']]];
  const BUDGETS = { kr: [50, 100, 150, 200, 300], intl: [150, 200, 300, 400, 500] };
  const paxTypes = (k) => (BPAX.find((x) => x[0] === k) || BPAX[2])[2];
  const W8 = { adult: 1, senior: 1, child: 0.7, infant: 0.2 }; // 아이는 덜 먹고 입장료도 싸요
  // 교통+숙소(E.cost) + 식비·놀거리 어림 → 만원 단위 [적게, 많게]
  function planCost(trip) {
    const c = E.course(trip.courseId), co = E.cost(trip), ms = trip.members || [];
    const live = Math.round((DAILY[c.c] || 6) * 1e4 * ms.reduce((n, m) => n + (W8[m.type] || 1), 0) * (trip.nights + 1));
    return { move: co.total, live, total: [co.total[0] + live, co.total[1] + live] };
  }
  function budgetPlans(scope, man, paxKey, start) {
    const types = paxTypes(paxKey), budget = man * 1e4, fit = [], over = [];
    COURSES.filter((c) => isDom(c) === (scope === 'kr') && FARE[c.id]).forEach((c) => {
      const minN = Math.min(c.nights, scope === 'kr' ? 1 : 2);
      let best = null, low = null;
      const mid = (p) => (p.total[0] + p.total[1]) / 2;
      for (let n = c.nights; n >= minN; n--) {
        // 국내 KTX 코스는 자차가 더 싸면 자차로 (가족이 많을수록 자차가 싸요)
        const opts = (E.DRIVE[c.id] ? ['air', 'car'] : ['air']).map((mode) => { const t = { courseId: c.id, nights: n, start, from: homeFrom(c), mode, members: types.map((type) => ({ type })) }; return { mode, p: planCost(t) }; }).sort((a, b) => mid(a.p) - mid(b.p));
        const { mode, p } = opts[0];
        low = { c, n, p, mode };
        if (mid(p) <= budget) { best = { c, n, p, mode }; break; }
      }
      if (best) fit.push(best); else over.push(low);
    });
    const rk = (x) => (RANK[x.c.id] ? RANK[x.c.id][0] : 50);
    fit.sort((a, b) => (b.n === b.c.nights) - (a.n === a.c.nights) || rk(a) - rk(b));
    over.sort((a, b) => a.p.total[0] - b.p.total[0]);
    return { fit, over, budget };
  }
  const manText = (v) => `${Math.round(v / 1e4).toLocaleString('ko-KR')}만원`;
  function budgetBlock() {
    const scope = W.scope === 'kr' ? 'kr' : 'intl', list = BUDGETS[scope], man = W.budget, pk = W.bpax || '4';
    const head = `<p class="kw-g">몇 명이에요?</p><div class="chips" role="group" aria-label="인원">${BPAX.map(([k, l]) => `<button type="button" class="tag-btn" data-act="b-pax" data-v="${k}" aria-pressed="${pk === k}">${l}</button>`).join('')}</div>
      <p class="kw-g">예산은 얼마예요? <small>교통·숙소·식비·놀거리 다 합쳐서</small></p><div class="chips" role="group" aria-label="예산">${list.map((v) => `<button type="button" class="tag-btn" data-act="b-amt" data-v="${v}" aria-pressed="${man === v}">${v}만원</button>`).join('')}</div>`;
    let body = '';
    if (man) {
      const { fit, over, budget } = budgetPlans(scope, man, pk, W.start), who = BPAX.find((x) => x[0] === pk)[1];
      const row = ({ c, n, p, mode }, i, bad) => `<li><button class="rank-row b-row${bad ? ' tight' : ''}" data-act="pick-budget" data-id="${c.id}" data-n="${n}" data-m="${mode}">
        <span class="rk">${bad ? '–' : i + 1}</span>
        <span class="rk-main"><strong>${esc(c.name)} · ${n}박 ${n + 1}일</strong><small>${isDom(c) ? (mode === 'car' ? '🚗 자차' : byTrain(c) ? '🚄 KTX' : '✈️ 국내선') : esc(COUNTRIES[c.c].name)}${n < c.nights ? ` · 추천 ${c.nights}박보다 ${c.nights - n}박 짧게` : ''}</small>
          <span class="b-split">${mode === 'car' ? '기름값·통행료' : c.id === 'kr-jeju' ? '항공·렌터카' : goName(c)}·숙소 ${wonRange(p.move)} + 식비·놀거리 ${won(p.live)}</span>
          ${bad ? `<span class="q-tight">⚠️ ${manText((p.total[0] + p.total[1]) / 2 - budget)} 정도 모자라요</span>` : budget - p.total[1] >= 0 ? `<span class="b-left">💚 남는 돈 약 ${manText(budget - p.total[1])}</span>` : `<span class="b-left warn">⚠️ 비싼 표·숙소를 고르면 ${manText(p.total[1] - budget)}까지 넘을 수 있어요</span>`}</span>
        <span class="rk-price">${won(p.total[0])}~</span></button></li>`;
      body = fit.length
        ? `<p class="note">${esc(who)} · <b>${man}만원</b>으로 갈 수 있는 ${scope === 'kr' ? '국내' : '해외'} 코스 <b>${fit.length}곳</b>이에요. 누르면 날짜·박 수·인원을 채워 드려요.</p><ol class="rank-list b-list">${fit.slice(0, 8).map((x, i) => row(x, i)).join('')}</ol>${over.length ? `<p class="note">예산을 넘는 코스 ${over.length}곳은 뺐어요.</p>` : ''}`
        : `<p class="note">${esc(who)}가 ${man}만원으로 갈 수 있는 ${scope === 'kr' ? '국내' : '해외'} 코스가 없어요. 가장 가까운 곳이에요.</p><ol class="rank-list b-list">${over.slice(0, 3).map((x, i) => row(x, i, true)).join('')}</ol>`;
      body += `<p class="note">${scope === 'kr' ? '국내는 서울 출발 KTX·김포 국내선과 자차(기름값·통행료) 중 싼 쪽' : '해외는 인천 출발 비수기 항공'} + 가장 싼 인기 숙소(방 ${Math.max(1, Math.ceil(paxTypes(pk).length / 4))}개) + 1인 하루 식비·놀거리(아이는 70%) 어림값이에요. 방학·연휴엔 더 비싸요.</p>`;
    }
    return `<details class="quick budget-fit"${man || W.bopen ? ' open' : ''}><summary>💰 돈에 맞춰 가기 <small>${man ? `${esc(BPAX.find((x) => x[0] === pk)[1])} · ${man}만원` : '예산·인원만 고르면 갈 수 있는 곳'}</small></summary>${head}${body}</details>`;
  }
  const budgetLine = (trip) => { if (!W || !W.budget) return ''; const p = planCost(trip), b = W.budget * 1e4, left = b - p.total[1];
    return `<li class="${b - p.total[0] < 0 ? 'warn' : ''}">💰 예산 <b>${W.budget}만원</b> — ${moveName(trip)}·숙소 ${wonRange(p.move)} + 식비·놀거리 ${won(p.live)} = ${wonRange(p.total)} · ${b - p.total[0] < 0 ? `${manText(p.total[0] - b)} 모자라요` : left >= 0 ? `남는 돈 약 ${manText(left)}` : '빠듯해요'}</li>`; };

  /* ── 새 여행 (5단계) ── */
  let W = null;
  let rankSort = 'pop'; // TOP 10 기준: pop 인기순, price 가격순
  const newW = () => ({ step: 1, scope: 'intl', region: '일본', c: '', courseId: '', start: E.addDays(E.today(), 60), nights: 0, from: 'ICN', mode: 'air', members: [], styles: [], temp: '' });
  function viewNew() {
    if (!W) W = newW();
    if (W.courseId) fixFrom(W);
    const steps = ['어디로', '코스', '날짜', '가족', '확인'];
    const head = `<header class="top sub"><a class="icon-link" href="#/" aria-label="닫기">✕</a><h1>여행 만들기</h1><a class="home-btn" href="#/" aria-label="맨 처음 화면으로">🏠<span class="hb-t"> 처음으로</span></a></header>`;
    const stepsBar = `<ol class="steps" aria-label="진행 단계">${steps.map((s, i) => `<li class="${i + 1 === W.step ? 'on' : i + 1 < W.step ? 'past' : ''}" ${i + 1 === W.step ? 'aria-current="step"' : ''}>${s}</li>`).join('')}</ol>`;
    let body = '';
    if (W.step === 1) {
      const dom = W.scope === 'kr';
      const regions = dom ? [] : [...new Set(Object.values(COUNTRIES).filter((k) => !k.domestic).map((k) => k.region))];
      const fam = [{ type: 'adult' }, { type: 'adult' }, { type: 'child' }];
      const est = (c) => E.cost({ courseId: c.id, nights: c.nights, members: fam }).total;
      const m = monthOf(W.start), styles = W.styles, temp = W.temp;
      const mode = styles.length ? (rankSort === 'price' ? 'price' : 'fit') : rankSort === 'fit' ? 'pop' : rankSort;
      const byPrice = mode === 'price';
      const pool = COURSES.filter((c) => isDom(c) === dom && tempOk(c, temp, m));
      const ranked = mode === 'fit'
        ? pool.map((c) => ({ c, f: courseFit(c, styles, m) })).sort((a, b) => b.f.score - a.f.score).slice(0, 10)
        : (byPrice ? pool.filter((c) => FARE[c.id]).sort((a, b) => est(a)[0] - est(b)[0]) : pool.filter((c) => RANK[c.id]).sort((a, b) => RANK[a.id][0] - RANK[b.id][0])).slice(0, 10).map((c) => ({ c }));
      const tempName = temp === 'warm' ? '따뜻한 나라' : temp === 'cool' ? '시원한 나라' : '';
      const scopeTabs = `<div class="seg-tabs scope-tabs" role="group" aria-label="국내 또는 해외">${[['kr', '🇰🇷 국내 여행'], ['intl', '✈️ 해외 여행']].map(([v, l]) => `<button type="button" data-act="w-scope" data-v="${v}" aria-pressed="${W.scope === v}">${l}</button>`).join('')}</div>`;
      body = `<p class="scope-q">먼저, 국내예요? 해외예요?</p>${scopeTabs}
        ${dom ? '' : quickBlock()}
        ${pasteBlock()}
        <h2 class="q">${dom ? '국내 어디로 가요?' : '어느 나라로 가요?'}</h2>
        ${dom ? '<p class="note">🇰🇷 국내 여행은 여권·환전·eSIM이 필요 없어요. 할 일과 준비물도 국내에 맞게 줄여 드려요.</p>' : ''}
        <details class="top10" open><summary>${mode === 'fit' ? `우리 가족 맞춤 순위 <small>${styles.map((id) => STYLES.find((x) => x.id === id).e).join('')}${tempName ? ` · ${tempName}` : ''} · ${m + 1}월</small>` : dom ? `국내 추천 순위 <small>서울 출발 기준</small>` : `아이 동반 추천 TOP 10 <small>${tempName ? `${tempName} · ${m + 1}월` : '겨울방학 · 인천 출발 기준'}</small>`}</summary>
          <div class="seg-tabs" role="group" aria-label="순위 기준">
            <button type="button" aria-pressed="${!byPrice}" data-act="rank-sort" data-v="${styles.length ? 'fit' : 'pop'}">${styles.length ? '맞춤순' : '인기순'}</button>
            <button type="button" aria-pressed="${byPrice}" data-act="rank-sort" data-v="price">가격순</button></div>
          ${ranked.length ? `<ol class="rank-list">${ranked.map(({ c, f }, i) => `<li><button class="rank-row" data-act="pick-ranked" data-id="${c.id}">
            <span class="rk">${i + 1}</span>
            <span class="rk-main"><strong>${esc(c.name)}</strong><small>${isDom(c) ? (byTrain(c) ? '🚄 KTX' : '✈️ 국내선') : esc(COUNTRIES[c.c].name)} · ${c.nights}박${mode === 'pop' ? ` · ${esc(RANK[c.id][1])}` : RANK[c.id] ? ` · 인기 ${RANK[c.id][0]}위` : ''}</small>${tempBadge(c, m)}${f && f.why.length ? `<span class="rk-why">${f.why.map(esc).join('<br>')}</span>` : ''}</span>
            <span class="rk-price">${byPrice ? `<b>${won(est(c)[0])}~</b>` : `${won(est(c)[0])}~`}</span></button></li>`).join('')}</ol>` : `<p class="note">${m + 1}월에 ${tempName}인 코스가 없어요. 날씨를 "상관없음"으로 바꾸거나 다른 달을 골라 보세요.</p>`}
          <p class="note">${byPrice
            ? '가격은 어른 2명 + 아이 1명이 추천 박 수로 갈 때의 항공(비수기 대략) + 인기 숙소 최저가 합계예요. 식비·입장료는 빠져 있어요.'
            : mode === 'fit' ? '맞춤순은 고른 여행 스타일에 코스가 얼마나 맞는지(놀거리·휴양·테마파크·바다 등)와 그 달 날씨로 매겼어요. 점수가 같으면 인기 순이에요.'
            : dom ? '국내 순위는 이동 시간·아이 즐길 거리·숙소 선택지로 매겼어요. 금액은 어른 2 + 아이 1 기준 교통(서울역 KTX·김포 국내선 왕복)+숙소 최저 예상이에요.'
            : '인기 순위는 비행시간·렌터카 필요 여부·계절·치안·아이 즐길 거리로 매겼어요. 금액은 어른 2 + 아이 1 기준 항공+숙소 최저 예상이에요.'}</p></details>
        <p class="more-ways">이렇게도 찾을 수 있어요</p>
        <details class="quick wish"${styles.length || temp || W.wopen ? ' open' : ''}><summary>🎯 원하는 여행으로 좁히기 <small>${styles.length ? styles.map((id) => STYLES.find((x) => x.id === id).e).join('') + ' 골랐어요' : '누구랑·테마·달 — 안 골라도 돼요'}</small></summary>
          ${kwForm('w-kw', '직접 적어도 돼요 — 예: 부모님이랑 조용한 바다')}
          ${[['who', '누구랑'], ['what', '어떤 여행']].map(([g, l]) => `<p class="kw-g">${l}</p><div class="chips style-chips" role="group" aria-label="${l}">${STYLES.filter((st) => st.g === g).map((st) => `<button type="button" class="tag-btn" data-act="w-style" data-v="${st.id}" aria-pressed="${styles.includes(st.id)}">${st.e} ${esc(st.n)}</button>`).join('')}</div>`).join('')}
          <div class="wish-row"><label class="w-month">언제 가요? <select id="w-month" data-act="w-month">${Array.from({ length: 12 }, (_, i) => `<option value="${i}" ${i === m ? 'selected' : ''}>${i + 1}월</option>`).join('')}</select></label>
            ${dom ? '' : `<div class="seg-tabs temp-tabs" role="group" aria-label="날씨">${[['', '🌏 상관없음'], ['warm', '☀️ 따뜻한 나라'], ['cool', '❄️ 시원한 나라']].map(([v, l]) => `<button type="button" data-act="w-temp" data-v="${v}" aria-pressed="${temp === v}">${l}</button>`).join('')}</div>`}</div>
          ${temp ? `<p class="note">${m + 1}월 날씨 기준이에요. ${temp === 'warm' ? '☀️ 따뜻함·더움인 곳' : '❄️ 선선함·추움인 곳'}만 보여줘요.</p>` : ''}</details>
        ${budgetBlock()}
        ${regions.map((r) => `<h3 class="region">${esc(r)}</h3><div class="chips">${Object.entries(COUNTRIES).filter(([, k]) => k.region === r).map(([id, k]) => {
          const n = COURSES.filter((c) => c.c === id && tempOk(c, temp, m)).length;
          return `<button class="chip${W.c === id ? ' on' : ''}${temp && !n ? ' dim' : ''}" data-act="pick-country" data-id="${id}">${esc(k.name)}<small>${temp ? (n ? `${tempName} 코스 ${n}` : `${m + 1}월엔 ${temp === 'warm' ? '추워요' : '더워요'}`) : `코스 ${n}`}</small></button>`;
        }).join('')}</div>`).join('')}`;
    }
    if (W.step === 2) {
      const m2 = monthOf(W.start), all2 = COURSES.filter((c) => c.c === W.c);
      const ok2 = all2.filter((c) => tempOk(c, W.temp, m2)), list2 = ok2.length ? ok2 : all2;
      const sorted2 = W.styles.length
        ? list2.map((c) => ({ c, f: courseFit(c, W.styles, m2) })).sort((a, b) => b.f.score - a.f.score)
        : list2.sort((a, b) => (RANK[a.id] ? RANK[a.id][0] : 99) - (RANK[b.id] ? RANK[b.id][0] : 99)).map((c) => ({ c }));
      body = `<h2 class="q">${esc(COUNTRIES[W.c].name)} — 어떤 코스로 갈까요?</h2>
        ${W.temp && !ok2.length ? `<p class="note">${m2 + 1}월엔 ${W.temp === 'warm' ? '따뜻한' : '시원한'} 코스가 없어서 모든 코스를 보여드려요.</p>` : W.temp && ok2.length < all2.length ? `<p class="note">${m2 + 1}월에 ${W.temp === 'warm' ? '따뜻한' : '시원한'} 코스만 보여드려요.</p>` : ''}
        ${W.styles.length ? '<p class="note">🎯 고른 여행 스타일에 잘 맞는 코스부터 보여드려요.</p>' : ''}
        <ul class="courses">${sorted2.map(({ c, f }) => `<li><button class="course${W.courseId === c.id ? ' on' : ''}" data-act="pick-course" data-id="${c.id}">${ART.scene(c.id, 'c-art')}
          <strong>${rankBadge(c.id)}${esc(c.name)}</strong>${tempBadge(c, m2)}${f && f.why.length ? `<span class="rk-why">${f.why.map(esc).join('<br>')}</span>` : ''}
          ${FARE[c.id] ? `<span class="c-price">${est(`${goName(c)} 1인 왕복 ${FARE[c.id][0]}~${FARE[c.id][1]}만원`)}${isFinite(cheapest(c.id)) ? ` ${est(`숙소 1박 ${won(cheapest(c.id))}부터`)}` : ''}</span>` : ''}<span class="c-meta">${c.nights}박 ${c.nights + 1}일 · ${esc(c.airName)} · 숙소 ${esc(c.base)}</span>${shipBadge(c.id)}
          <span class="c-days">${c.days.map((d) => esc(d.t)).join(' → ')}</span>
          <span class="c-tip">${esc(c.tip)}</span></button></li>`).join('')}</ul>`;
    }
    if (W.step === 3) {
      const c = E.course(W.courseId);
      const co3 = E.cost(W), f3 = FARE[W.courseId], ship3 = W.mode === 'ship' && FERRY[W.courseId];
      body = `<h2 class="q">언제 떠나요?</h2>
        <div class="form">
          <fieldset class="fgroup"><legend>📅 날짜·기간</legend>
            <label>출발일<input type="date" id="w-start" value="${W.start}" min="${E.today()}"></label>
            <label>며칠 묵어요? <span class="hint">추천 ${c.nights}박 — 줄이면 덜 중요한 날부터 빠지고, 늘리면 쉬는 날이 들어가요.</span>
              <div class="stepper"><button class="btn ghost" data-act="nights" data-d="-1" aria-label="하루 줄이기">−</button><output id="w-nights">${W.nights}박 ${W.nights + 1}일</output><button class="btn ghost" data-act="nights" data-d="1" aria-label="하루 늘리기">+</button></div></label>
            ${co3.night ? estRow(`🏨 숙소 ${W.nights}박`, won(co3.hotel), `1박 ${won(co3.night)}부터 · 객실 1개 기준`) : ''}
          </fieldset>
          <fieldset class="fgroup"><legend>${ship3 ? '⛴️' : E.byCar(W) ? '🚗' : byTrain(c) ? '🚄' : '✈️'} 어떻게 가요</legend>
            ${FERRY[W.courseId] ? `<div class="seg-tabs" role="group" aria-label="이동 수단">
              <button type="button" aria-pressed="${W.mode !== 'ship'}" data-act="w-mode" data-v="air"><span>✈ 비행기</span>${f3 ? est(`1인 ${f3[0]}~${f3[1]}만원`, 'in-btn') : ''}</button>
              <button type="button" aria-pressed="${W.mode === 'ship'}" data-act="w-mode" data-v="ship"><span>⛴ 배</span>${est(`1인 ${FERRY[W.courseId].fare[0]}~${FERRY[W.courseId].fare[1]}만원`, 'in-btn')}</button></div>` : ''}
            ${E.DRIVE[W.courseId] ? `<div class="seg-tabs mode3" role="group" aria-label="이동 수단">${MODE_KR.map(([v, l]) => `<button type="button" aria-pressed="${(W.mode || 'air') === v}" data-act="w-mode" data-v="${v}"><span>${l}</span></button>`).join('')}</div>` : ''}
            ${W.mode === 'car' && E.DRIVE[W.courseId] ? `<p class="note">🚗 우리 차로 가요. 서울에서 편도 약 ${E.DRIVE[W.courseId].km}km — 막히지 않으면 ${Math.round(E.DRIVE[W.courseId].km / 85 * 10) / 10}시간쯤, 아이와는 휴게소를 2번쯤 들러요.</p>`
              : `${ship3 ? ferryBox(FERRY[W.courseId]) : airportField(c)}${W.mode === 'rent' && E.DRIVE[W.courseId] ? `<p class="note">🚙 KTX로 가서 ${esc(c.air)} 앞에서 렌터카를 빌려요. 짐이 많거나 바다·시골을 돌 때 편해요.</p>` : ''}`}${byTrain(c) && W.mode !== 'car' ? '<p class="note">🚄 기차로 가요. 출발 한 달 전 오전 7시에 승차권 예매가 열려요. 만 6세 미만은 어른 1명당 1명 무료(좌석 없이)예요.</p>' : ''}
            ${E.byCar(W) ? estRow('🚗 기름값+통행료 왕복', wonRange(co3.air), '차 1대 · 연비 11km/L 기준') : E.byRent(W) ? estRow('🚄 KTX + 🚙 렌터카', wonRange(co3.air), `렌터카 하루 7~12만원 × ${W.nights + 1}일 포함`)
              : ship3 ? estRow('⛴️ 배 왕복 1인', `${FERRY[W.courseId].fare[0]}~${FERRY[W.courseId].fare[1]}만원`, '객실 등급에 따라 달라요')
              : f3 ? estRow(byTrain(c) ? '🚄 KTX 왕복 1인 (어른)' : '✈️ 항공 왕복 1인', `${f3[0]}~${f3[1]}만원`, W.from && W.from !== homeFrom(c) ? (byTrain(c) ? '서울역 출발 기준이라 출발역에 따라 달라요' : '지방 공항은 편수가 적어 더 비쌀 수 있어요') : byTrain(c) ? '아이는 할인 요금이에요' : '') : ''}
          </fieldset>
          ${estTotal(W)}
        </div>`;
    }
    if (W.step === 4) {
      const saved = S.family.filter((f) => !W.members.some((m) => m.id === f.id));
      body = `<h2 class="q">누구랑 가요?</h2>
        <h3 class="region">어떤 여행이에요? <small>여러 개 골라도 돼요</small></h3>
        ${partyChips(W.party || [], 'w-party')}
        <h3 class="region">함께 가는 사람${W.members.length ? ` <small>${W.members.length}명${esc(sexCount(W.members))}</small>` : ''}</h3>
        <p class="lead">아이 나이·여권 만료일·알레르기를 넣으면 준비물과 할 일이 사람에 맞게 바뀌어요.</p>
        ${W.members.length ? `<ul class="members">${W.members.map((m) => memberLine(m, 'w-remove')).join('')}</ul>` : ''}
        ${saved.length ? `<h3 class="region">저장된 가족</h3><div class="chips">${saved.map((f) => `<button class="chip" data-act="w-add-saved" data-id="${f.id}">+ ${esc(f.name)}<small>${esc(TYPES[f.type].split(' ')[0])}</small></button>`).join('')}</div>` : ''}
        ${headcount()}
        <details class="detail-add"${W.members.length ? '' : ' open'}><summary>한 명씩 자세히 넣기 (이름·나이·여권·알레르기)</summary>${memberForm()}</details>`;
    }
    if (W.step === 5) {
      const trip = { ...W, id: 'preview' };
      const cr = E.crew(W.members), tk = E.tasks(trip), late = tk.filter((x) => x.date < E.today());
      body = `<h2 class="q">이렇게 짜드릴게요</h2>
        ${board(trip, false)}
        <ul class="summary">
          ${partyOf(trip).length ? `<li><b>${esc(partyLabel(trip))}</b> 여행</li>` : ''}
          <li><b>${E.itinerary(trip).length}일</b> 일정, 장소 ${E.itinerary(trip).reduce((n, d) => n + d.s.length, 0)}곳</li>
          <li><b>${tk.length}개</b> 할 일 — 출발일에서 거꾸로 날짜를 잡았어요</li>
          <li><b>${E.packing(trip).reduce((n, g) => n + g.items.length, 0)}개</b> 준비물${cr.infant ? ' (아기 용품 포함)' : cr.child ? ' (아이 용품 포함)' : ''}</li>
          ${E.byCar(trip) ? `<li><b>🚗 우리 차로 가요</b> — 서울에서 편도 약 ${E.DRIVE[trip.courseId].km}km</li>` : E.byRent(trip) ? `<li><b>🚙 KTX + 렌터카</b> — ${esc(E.course(trip.courseId).air)}에서 빌려요</li>` : ''}
          ${E.byShip(trip) ? `<li><b>⛴ 배로 가요</b> — ${esc(FERRY[trip.courseId].from)} → ${esc(FERRY[trip.courseId].to)}</li>` : ''}
          ${budgetLine(trip)}
          <li><b>${wonRange(E.cost(trip).total)}</b> 예상 경비 (${moveName(trip)}+숙소만 · 식비·입장료 제외)</li>
          ${late.length ? (() => { const hard = late.filter((x) => rushRisk(x, trip)).length; return `<li class="warn">⚡ <b>${late.length}개</b>는 벼락치기라 지금 바로 할 일이에요. 맨 위에 "지금 바로 할 일"로 모아 드릴게요.${hard ? ` 그중 ${hard}개는 시간이 빠듯할 수 있어서 대안도 적어 드려요.` : ''}</li>`; })() : ''}
        </ul>`;
    }
    const can = (W.step === 1 && W.c) || (W.step === 2 && W.courseId) || W.step === 3 || (W.step === 4 && W.members.length) || W.step === 5;
    const foot = `<footer class="wiz-foot">
      ${W.step > 1 ? '<button class="btn ghost" data-act="w-back">이전</button>' : '<span></span>'}
      ${W.step < 5 ? `<button class="btn primary" data-act="w-next" ${can ? '' : 'disabled'}>${W.step === 4 && !W.members.length ? '가족을 1명 이상 넣어 주세요' : '다음'}</button>`
        : '<button class="btn primary" data-act="w-create">여행 만들기</button>'}${!can ? `<p class="foot-why" role="status">${W.step === 1 ? '나라를 먼저 골라 주세요' : W.step === 2 ? '코스를 하나 골라 주세요' : '함께 갈 사람을 한 명 이상 넣어 주세요'}</p>` : ''}</footer>`;
    return head + `<main class="wiz-main">${stepsBar}<div class="wiz">${body}</div></main>` + foot;
  }
  /* 🏨 가족 구성에 맞춘 숙소 순위 — 추천순(평점·후기 + 가족 적합 시설) / 가격순 */
  function hotelFor(trip) {
    const cr = E.crew(trip.members), n = trip.members.length, rooms = Math.ceil(n / 4), bits = [];
    if (cr.infant) bits.push('아기'); if (cr.child) bits.push('아이'); if (cr.senior) bits.push('어르신');
    const st = (trip.styles || []).map((id) => STYLES.find((x) => x.id === id)).filter(Boolean);
    return `${n}명${bits.length ? ` (${bits.join('·')} 포함)` : ''} 기준${rooms > 1 ? ` · 방 ${rooms}개` : ''}${st.length ? ` · ${st.map((x) => x.n).join('·')}` : ''}으로 순위를 매겼어요.`;
  }
  function rankHotels(trip, hs) {
    const cr = E.crew(trip.members), n = trip.members.length, min = Math.min(...hs.map((h) => h.krw));
    const has = (h, w) => (h.am || '').includes(w);
    const rows = hs.map((h) => {
      let fit = h.score * 10 + Math.log10(h.reviews || 1) * 4 - (h.krw / min - 1) * 4; // 너무 비싸면 감점
      const pros = [];
      if (h.score >= 9) pros.push(`평점 ${h.score} — 후기가 아주 좋아요`);
      else if (h.reviews >= 15000) pros.push(`후기 ${Math.floor(h.reviews / 1000)}천 개 넘는 인기 숙소`);
      if (h.krw === min) { pros.push('이 목록에서 가장 싸요'); fit += 3; }
      if (has(h, '수영장')) { pros.push(cr.kids ? '수영장 — 아이들이 좋아해요' : '수영장 있음'); fit += cr.kids ? 8 : 2; }
      if (h.bf) { pros.push(cr.kids ? '조식 포함 요금 있음 — 아침 챙기기 편해요' : '조식 포함 요금 있음'); fit += cr.kids ? 3 : 1; }
      if (h.fc) { pros.push('무료 취소 요금 있음'); fit += 2; }
      if (has(h, '스파')) { pros.push(cr.senior ? '스파·대욕장 — 어르신 피로 풀기 좋아요' : '스파·대욕장 있음'); fit += cr.senior ? 4 : 1; }
      if (h.star >= 4 && (n >= 3 || cr.kids)) { pros.push(`${h.star}성급 — 방이 넓은 편이라 ${n}명이 지내기 편해요`); fit += 3 + (n >= 4 ? 2 : 0); }
      if (cr.senior && h.star >= 4) fit += 2;
      const km = parseFloat(((h.dist || '').match(/([\d.]+)\s*km/) || [])[1]);
      if (km <= 1) { pros.push(`${h.dist} — 이동이 편해요`); fit += cr.kids || cr.senior ? 3 : 1; }
      const st = trip.styles || [];
      if (st.includes('rest')) { if (has(h, '스파') || has(h, '수영장')) { fit += 5; pros.unshift('🛋️ 편하게 쉬기 좋은 시설이 있어요'); } if (h.star >= 4) fit += 2; }
      if (st.includes('active') && km <= 1) { fit += 3; if (!pros.some((p) => p.includes('이동이 편해요'))) pros.push('🏃 놀러 다니기 좋은 위치'); }
      if (st.includes('sea') && /해변|비치|beach/i.test(`${h.n} ${h.dist} ${h.am}`)) { fit += 4; pros.unshift('🏖️ 바다가 가까워요'); }
      return { h, fit, pros: pros.slice(0, 4) };
    });
    return (trip.hsort || 'fit') === 'price' ? rows.sort((a, b) => a.h.krw - b.h.krw) : rows.sort((a, b) => b.fit - a.fit);
  }
  /* 🇯🇵 일본 숙소, 알고 가면 좋은 것 */
  function jpStay() {
    const T = [
      ['🛏️', '방이 좁아요', '비즈니스호텔 더블룸은 12~15㎡ 정도라 캐리어 2개 펴기도 빠듯해요. 가족이면 트리플·패밀리룸이나 4성급 이상을 고르세요.'],
      ['👶', '아이 소이네(添い寝)', '미취학 아이가 부모 침대에서 같이 자면 무료이거나 싼 곳이 많아요. 나이 기준은 호텔마다 달라서 예약할 때 아이 나이를 꼭 넣으세요.'],
      ['🛁', '욕조·샤워 일체형 욕실', '좁은 유닛배스가 흔해요. 대욕장(공용 온천탕)이 있는 호텔은 아이와 가기 좋지만 수영복·문신은 안 돼요.'],
      ['⏰', '체크인 15시 · 체크아웃 10~11시', '일찍 도착하거나 늦게 떠나도 프런트에 짐을 맡길 수 있어요.'],
      ['💴', '숙박세는 현장에서 따로', '도쿄·오사카·교토·후쿠오카 등은 1인 1박 수백 엔 정도를 체크인 때 따로 내요. 비싼 방일수록 더 내요.'],
      ['🧺', '코인 세탁기·전자레인지', '있는 곳이 많아요. 아이 옷 빨래, 이유식 데우기에 좋아요.'],
      ['🩴', '잠옷·슬리퍼 제공, 전 객실 금연', '칫솔·면도기는 로비에서 필요한 만큼 가져가는 곳이 늘었어요.'],
      ['🏯', '료칸은 1인 요금 + 식사 포함', '다다미에 이불을 깔아 아이가 침대에서 떨어질 걱정이 없어요. 저녁 식사 시간이 정해져 있어요.']
    ];
    return `<details class="pack-tips jp-stay"><summary>🇯🇵 일본 숙소, 알고 가면 좋은 것 <small>${T.length}가지</small></summary>
      <ol class="tips">${T.map(([e, t, d]) => `<li><span class="tip-e" aria-hidden="true">${e}</span><span><b>${esc(t)}</b><small>${esc(d)}</small></span></li>`).join('')}</ol></details>`;
  }

  /* 🚇 가까운 역 · 출구 — 역 지도 + 역에서 걸어가는 길 */
  function stationRow(sp) {
    const [st, ex, q] = sp.x;
    const walk = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(q)}&destination=${encodeURIComponent(sp.q)}&travelmode=walking`;
    return `<div class="st-row"><p class="st-name"><span aria-hidden="true">🚇</span> <b>${esc(st)}</b></p>
      <p class="st-exit"><span aria-hidden="true">🚪</span> ${esc(ex)}</p>
      <p class="st-links"><a href="${maps(q)}" target="_blank" rel="noopener">역 지도<span class="sr-only"> (새 창)</span></a><a href="${walk}" target="_blank" rel="noopener">역에서 걸어가는 길<span class="sr-only"> (새 창)</span></a></p></div>`;
  }

  /* 💳 그 나라 결제 — 현금/카드/애플페이/삼성페이 */
  function payBlock(k) {
    const P = k.pay; if (!P) return '';
    const LV = [['❌', '거의 안 돼요'], ['🔶', '일부만'], ['✅', '잘 돼요']], CASH = [['❌', '거의 안 써요'], ['🔶', '조금 챙겨요'], ['✅', '많이 써요']];
    const row = (lab, v, cash) => { const [e, w] = (cash ? CASH : LV)[v[0]]; return `<li class="pay-row"><span class="pay-k">${lab}</span><span class="pay-lv lv${v[0]}"><span aria-hidden="true">${e}</span> ${w}</span><small>${esc(v[1])}</small></li>`; };
    return `<div class="pay"><h3>💳 결제는 이렇게 해요</h3><ul class="pay-list">${row('💵 현금', P.cash, 1)}${row('💳 카드', P.card)}${row('📲 Apple Pay', P.apple)}${row('📱 Samsung Pay', P.samsung)}</ul>
      <p class="pay-tip">💡 ${esc(P.tip)}</p>
      ${k.domestic ? '' : `<p class="note">삼성페이는 해외에서 마그네틱(MST) 결제가 안 되고, 애플페이·삼성페이 모두 해외 결제가 되는 카드를 넣어야 돼요. 출발 전에 카드사 앱에서 '해외 결제'를 켜 두세요.</p>`}</div>`;
  }

  /* 🎟️ 디즈니 입장권 종류 — 인기순 + 우리 가족 합계 어림값 */
  function ticketBox(trip, name) {
    const T = TICKETS && TICKETS[name]; if (!T) return '';
    const price = (it, m) => m.type === 'infant' ? [0, 0] : m.type === 'senior' ? (it.s || it.a) : m.type === 'child' ? (m.age >= 12 && it.j ? it.j : it.c) : it.a;
    const sum = (it) => trip.members.reduce((r, m) => { const p = price(it, m); return [r[0] + p[0], r[1] + p[1]]; }, [0, 0]);
    const kinds = [['adult', '어른'], ['child', '아이'], ['senior', '65세+'], ['infant', '아기']].filter(([k]) => trip.members.some((m) => m.type === k));
    const per = (it) => kinds.map(([k, l]) => k === 'infant' ? `${l} 무료` : `${l} ${wonRange(k === 'senior' ? (it.s || it.a) : k === 'child' ? it.c : it.a)}`).join(' · ');
    const top = sum(T.items[0]);
    return `<details class="tix"><summary>🎟️ 입장권 종류 · 인기순 <span class="tix-sum">${est(`우리 가족 ${wonRange(top)}`)}</span></summary>
      <ol class="tix-list">${T.items.map((it, i) => `<li><p class="tix-h"><span class="rank${i === 0 ? ' rank-top' : ''}">인기 ${i + 1}위</span><b>${it.e} ${esc(it.n)}</b></p>
        <p class="tix-fit">${esc(it.fit)}</p>
        <p class="tix-per">1인 ${esc(per(it))}</p>
        ${estRow(`${trip.members.length}명 합계`, wonRange(sum(it)))}</li>`).join('')}</ol>
      <p class="note">${esc(T.free)} · 날짜·시즌마다 가격이 달라서 어림값이에요. 12~17세는 따로 요금이 있는 곳도 있어요. <a href="${T.site}" target="_blank" rel="noopener">공식 사이트에서 날짜별 가격 보기<span class="sr-only"> (새 창)</span></a></p></details>`;
  }

  /* 출발 공항 한 번에 바꾸기 — 칩을 누르면 바로 적용 */
  function fromChips(trip, idp) {
    const c = E.course(trip.courseId), tr = byTrain(c);
    return `<div class="from-chips" role="group" aria-labelledby="${idp}">${fromList(c).map(([code, n]) => `<button type="button" class="tag-btn" data-act="trip-from" data-trip="${trip.id}" data-v="${esc(code)}" aria-pressed="${trip.from === code}">${esc(tr ? n : n.replace(/\(.*\)/, ''))}${tr ? '' : `<small>${code}</small>`}</button>`).join('')}</div>`;
  }
  const fromTitle = (trip) => byTrain(E.course(trip.courseId)) ? '🚄 출발역' : '🛫 출발 공항';
  function airportField(c) {
    const tr = byTrain(c);
    return `<label>${tr ? '출발역' : '출발 공항'}<select id="w-from" data-act="w-from">${fromList(c).map(([code, n]) => `<option value="${esc(code)}" ${W.from === code ? 'selected' : ''}>${esc(tr ? n : `${n} (${code})`)}</option>`).join('')}</select></label>`;
  }
  function shipBadge(id) {
    const fy = FERRY[id];
    return fy ? `<span class="ship-badge">⛴ 배로도 갈 수 있어요 · ${esc(fy.from.split(' ')[0])} 출발</span>` : '';
  }
  function ferryBox(fy) {
    return `<div class="ferry-box"><strong>⛴ ${esc(fy.from)} → ${esc(fy.to)}</strong>
      <span>${esc(fy.time)}</span>
      <p class="note">${esc(fy.tip)} 운항사·시간표가 자주 바뀌니 예약 전에 꼭 운항 여부를 확인하세요.</p>
      <a class="btn small" href="https://www.google.com/search?q=${encodeURIComponent(fy.search)}" target="_blank" rel="noopener">배편 시간표·예약 찾아보기</a></div>`;
  }
  function memberLine(m, act, opt = {}) {
    const bits = [TYPES[m.type].split(' ')[0] + (SEX[m.sex] ? `·${SEX[m.sex]}` : ''), m.age ? `${m.age}세` : '', m.passport ? `여권 ~${m.passport}` : '', ...(m.tags || []).map((t) => TAGS[t])].filter(Boolean);
    return `<li><span><strong>${esc(m.name)}</strong><small>${esc(bits.join(' · '))}</small></span>${opt.edit ? `<button class="btn small ghost" data-act="mem-edit" data-scope="${opt.edit}" data-id="${m.id}" aria-label="${esc(m.name)} 정보 고치기">고치기</button>` : ''}<button class="btn small ghost" data-act="${act}" data-id="${m.id}"${opt.attr || ''} aria-label="${esc(m.name)} 빼기">빼기</button></li>`;
  }
  /* 인원 수로 빠르게 넣기 — 구분 × 성별 */
  const QC_ROWS = [['adult', '어른'], ['child', '아이'], ['infant', '아기'], ['senior', '어르신']];
  let QC = {};
  function sexCount(ms) {
    const m = ms.filter((x) => x.sex === 'm').length, f = ms.filter((x) => x.sex === 'f').length;
    return m || f ? ` (남 ${m}·여 ${f}${ms.length - m - f ? `·미정 ${ms.length - m - f}` : ''})` : '';
  }
  function headcount(tripId, draft) {
    const tot = Object.values(QC).reduce((a, b) => a + b, 0), at = (tripId ? ` data-trip="${tripId}"` : '') + (draft ? ' data-draft="1"' : '');
    return `<section class="headcount"><h3 class="region">인원 수로 빠르게 넣기 <small>이름은 나중에 바꿔도 돼요</small></h3>
      <table><caption class="sr-only">나이대·성별 인원</caption><thead><tr><th scope="col"><span class="sr-only">나이대</span></th><th scope="col">남</th><th scope="col">여</th></tr></thead><tbody>
      ${QC_ROWS.map(([k, n]) => `<tr><th scope="row">${n}</th>${['m', 'f'].map((sx) => {
        const v = QC[`${k}-${sx}`] || 0;
        return `<td data-l="${SEX[sx]}"><div class="stepper"><button type="button" data-act="qc" data-k="${k}-${sx}" data-d="-1"${at} aria-label="${n} ${SEX[sx]} 빼기" ${v ? '' : 'disabled'}>−</button><output aria-label="${n} ${SEX[sx]}">${v}</output><button type="button" data-act="qc" data-k="${k}-${sx}" data-d="1"${at} aria-label="${n} ${SEX[sx]} 더하기">+</button></div></td>`;
      }).join('')}</tr>`).join('')}</tbody></table>
      <button class="btn wide" data-act="qc-apply"${at} ${tot ? '' : 'disabled'}>${tot ? `${tot}명 추가하기` : '인원을 골라 주세요'}</button>${hcEst(tripId, draft)}</section>`;
  }
  // 인원 고르는 중에도 (아직 추가 안 한 사람까지 넣어서) 어림 총액
  function hcEst(tripId, draft) {
    const t = tripId ? tripOf(tripId) : W; if (!t || !t.courseId) return '';
    const base = tripId ? (draft && FD ? FD.members : t.members) : W.members;
    const ms = base.concat(qcMembers(base));
    return ms.length ? estTotal({ ...t, members: ms }) : '';
  }
  function qcMembers(existing) {
    const out = [];
    QC_ROWS.forEach(([k, n]) => ['m', 'f'].forEach((sx) => {
      for (let i = 0; i < (QC[`${k}-${sx}`] || 0); i++) {
        const same = existing.concat(out).filter((x) => x.type === k && x.sex === sx).length;
        out.push({ id: uid(), name: `${n}(${SEX[sx]}) ${same + 1}`, type: k, sex: sx, age: null, passport: '', tags: [], allergy: '' });
      }
    }));
    return out;
  }
  // o: { act, attr, legend, submit, m(고칠 사람), keep(저장 체크박스 보이기) }
  function memberForm(o = {}) {
    const m = o.m || {}, sel = (a, b) => (a === b ? ' selected' : '');
    return `<form class="form member-form" data-act="${o.act || 'w-add'}"${o.attr || ''}>
      <fieldset><legend>${esc(o.legend || '가족 추가')}</legend>
      <label>이름<input name="name" required placeholder="예: 엄마, 하준" maxlength="12" value="${esc(m.name || '')}"></label>
      <div class="row">
        <label>구분<select name="type">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}"${sel(k, m.type)}>${v}</option>`).join('')}</select></label>
        <label>성별<select name="sex"><option value="">선택 안 함</option><option value="m"${sel('m', m.sex)}>남</option><option value="f"${sel('f', m.sex)}>여</option></select></label>
        <label>나이<input name="age" type="number" min="0" max="110" inputmode="numeric" placeholder="선택" value="${m.age ?? ''}"></label>
      </div>
      <label>여권 만료일 <span class="hint">선택 — 넣으면 귀국일 기준 6개월이 안 남았을 때 알려드려요</span><input name="passport" type="date" value="${esc(m.passport || '')}"></label>
      <div class="tags" role="group" aria-label="챙길 점">${Object.entries(TAGS).map(([k, v]) => `<label class="tag"><input type="checkbox" name="tag" value="${k}"${(m.tags || []).includes(k) ? ' checked' : ''}><span>${v}</span></label>`).join('')}</div>
      <label>알레르기 재료 <span class="hint">알레르기가 있을 때만</span><input name="allergy" placeholder="예: 땅콩, 새우" maxlength="30" value="${esc(m.allergy || '')}"></label>
      ${o.keep === false ? '' : '<label class="tag inline"><input type="checkbox" name="keep" checked><span>다음 여행에도 쓰게 가족 정보 저장</span></label>'}
      <div class="form-btns"><button class="btn wide${o.m ? ' primary' : ''}" type="submit">${esc(o.submit || '이 사람 추가')}</button>${o.cancel ? `<button class="btn ghost wide" type="button" data-act="${o.cancel}">취소</button>` : ''}</div></fieldset></form>`;
  }

  function memberFromForm(fd, id) {
    const m = { id: id || uid(), name: (fd.get('name') || '').trim(), type: fd.get('type'), sex: fd.get('sex') || '', age: fd.get('age') ? Number(fd.get('age')) : null, passport: fd.get('passport') || '', tags: fd.getAll('tag'), allergy: (fd.get('allergy') || '').trim() };
    if (m.allergy && !m.tags.includes('allergy')) m.tags.push('allergy');
    return m;
  }
  const keepFamily = (ms) => { ms.forEach((m) => { S.family = S.family.filter((x) => x.id !== m.id); S.family.push({ ...m }); }); };

  /* ── 가족 다시 설정 (#/trip/<id>/family) ── */
  let FD = null;      // 처음부터 다시: { tripId, members: [] } — "이 가족으로 바꾸기" 전까지 저장 안 함
  let memEdit = null; // 고치는 중인 사람 { scope: 'trip' | 'fam', id }
  function viewFamily(id) {
    const trip = tripOf(id);
    if (!trip) return viewTrip(id, 'tasks');
    const draft = FD && FD.tripId === trip.id, list = draft ? FD.members : trip.members;
    const head = `<header class="top sub"><a class="icon-link" href="#/trip/${trip.id}/tasks" aria-label="여행으로 돌아가기">←</a><h1>가족 다시 설정</h1><a class="home-btn" href="#/" aria-label="맨 처음 화면으로">🏠<span class="hb-t"> 처음으로</span></a></header>`;
    const inTrip = (m) => list.some((x) => x.id === m.id);
    const saved = S.family.filter((m) => !inTrip(m));
    const line = (m) => memEdit && memEdit.scope === 'trip' && memEdit.id === m.id
      ? `<li class="mem-editing">${memberForm({ act: 'mem-save', attr: ` data-scope="trip" data-trip="${trip.id}" data-id="${m.id}"`, legend: `${m.name} 고치기`, submit: '고친 내용 저장', m, keep: false, cancel: 'mem-cancel' })}</li>`
      : memberLine(m, 'fam-remove-member', { edit: 'trip', attr: ` data-trip="${trip.id}"` });
    const at = ` data-trip="${trip.id}"${draft ? ' data-draft="1"' : ''}`;
    return head + `<main class="family">
      ${draft ? `<section class="fam-draft" role="status"><p><b>처음부터 다시 넣는 중이에요.</b> 아래에서 가족을 넣고 "이 가족으로 바꾸기"를 눌러야 바뀌어요. 지금 가족(${trip.members.length}명)은 그대로 있어요.</p></section>`
        : `<p class="lead">${esc(E.course(trip.courseId).name)} 여행에 함께 가는 사람이에요. 바꾸면 할 일·준비물·경비·정산이 바로 다시 계산돼요.</p>`}
      <section class="fam-now"><h2>${draft ? '새로 넣은 가족' : '지금 가족'} <small>${list.length}명${esc(sexCount(list))}</small></h2>
        ${list.length ? `<ul class="members">${list.map(line).join('')}</ul>` : '<p class="note">아직 아무도 없어요. 아래에서 넣어 주세요.</p>'}
      </section>
      ${saved.length ? `<section><h2>저장된 가족에서 넣기</h2><div class="chips">${saved.map((m) => `<button class="chip" data-act="fam-add-saved" data-id="${m.id}"${at}>+ ${esc(m.name)}<small>${esc(TYPES[m.type].split(' ')[0])}</small></button>`).join('')}</div></section>` : ''}
      ${headcount(trip.id, draft)}
      <details class="detail-add"${!list.length && !saved.length ? ' open' : ''}><summary>한 명씩 자세히 넣기 (이름·나이·여권·알레르기)</summary>${memberForm({ act: 'fam-add', attr: at })}</details>
      ${draft ? `<div class="fam-actions"><button class="btn primary wide" data-act="fam-apply" data-trip="${trip.id}" ${list.length ? '' : 'disabled'}>${list.length ? `이 가족으로 바꾸기 (${list.length}명)` : '1명 이상 넣어 주세요'}</button>
          <button class="btn ghost wide" data-act="fam-cancel">취소하고 지금 가족 그대로 두기</button></div>`
        : `<section class="fam-tools"><h2>여행 유형</h2>${partyChips(partyOf(trip), 'trip-party', `data-trip="${trip.id}"`)}
          <div class="fam-actions"><button class="btn wide" data-act="fam-keep" data-trip="${trip.id}">지금 가족을 다음 여행용으로 저장</button>
          <button class="btn ghost wide" data-act="fam-restart" data-trip="${trip.id}">처음부터 다시 넣기</button></div></section>`}
      <a class="btn primary wide fam-done" href="#/trip/${trip.id}/tasks">${draft ? '여행으로 돌아가기' : '다 했어요'}</a>
    </main>`;
  }

  /* ── 여행 화면 ── */
  const TABS = [['tasks', '할 일'], ['plan', '일정'], ['money', '예산'], ['pack', '준비물'], ['memo', '메모']];
  function viewTrip(id, tab) {
    const trip = tripOf(id);
    if (!trip) return `<section class="empty"><h2>여행을 찾을 수 없어요</h2><p>지워졌거나 다른 기기에서 만든 여행이에요.</p><a class="btn primary" href="#/">홈으로</a></section>`;
    const c = E.course(trip.courseId);
    let body = '';
    if (tab === 'tasks') body = viewTasks(trip);
    if (tab === 'plan') body = viewPlan(trip);
    if (tab === 'money') body = viewMoney(trip);
    if (tab === 'pack') body = viewPack(trip);
    if (tab === 'memo') body = viewMemo(trip);
    return `<header class="top sub"><a class="icon-link" href="#/" aria-label="홈으로">←</a><h1>${esc(c.name)}</h1><a class="home-btn" href="#/" aria-label="맨 처음 화면으로">🏠<span class="hb-t"> 처음으로</span></a></header>
      <div class="trip-hero${tab === 'tasks' ? '' : ' sm'}">${ART.scene(c.id, 'hero-art')}</div>
      ${board(trip, false)}
      <details class="trip-set"${dateOpen === trip.id ? ' open' : ''}><summary><span>⚙️ 여행 설정</span><small>${esc(E.label(trip.start))} · ${trip.nights}박 · ${trip.members.length}명</small></summary>
      <div class="ts-body" role="region" aria-label="여행 설정 내용">
      <details class="date-edit"${dateOpen === trip.id ? ' open' : ''}><summary>📅 출발일·귀국일 바꾸기 <small>${esc(E.label(trip.start))} · ${trip.nights}박</small></summary>
        <div class="row">
          <label>출발일<input type="date" data-act="trip-start" data-trip="${trip.id}" value="${trip.start}" min="${E.today()}"></label>
          <label>귀국일<input type="date" data-act="trip-end" data-trip="${trip.id}" value="${E.addDays(trip.start, trip.nights)}" min="${E.addDays(trip.start, 1)}" max="${E.addDays(trip.start, 30)}"></label>
        </div>
        <p class="note">지금 ${trip.nights}박 ${trip.nights + 1}일이에요. 출발일만 바꾸면 기간은 그대로 두고 귀국일이 함께 옮겨가요. 귀국일을 바꾸면 일정 일수·숙박비·준비물 양이 다시 계산돼요. 이미 체크한 할 일은 그대로 남아요.</p></details>
        ${E.byShip(trip) || E.byCar(trip) ? '' : `<div class="from-set"><p class="fs-t" id="fs-${trip.id}">${fromTitle(trip)} <small>누르면 바로 바뀌어요</small></p>${fromChips(trip, `fs-${trip.id}`)}</div>`}
        <a class="fam-link" href="#/trip/${trip.id}/family"><span class="fl-t">👨‍👩‍👧 가족 다시 설정</span> <small>${trip.members.length}명${esc(sexCount(trip.members))}</small><span aria-hidden="true">›</span></a>
        <button class="trip-del" data-act="delete-trip" data-trip="${trip.id}">🗑 여행 지우기</button>
      </div></details>
      <nav class="tabs" aria-label="여행 메뉴">${TABS.map(([k, v]) => `<a href="#/trip/${id}/${k}" ${k === tab ? 'aria-current="page"' : ''}>${v}</a>`).join('')}</nav>
      <main class="trip-body">${body}</main>`;
  }


  /* ── 🧭 출발하기: 집 → 공항·여객터미널 내비 연결 ──
   * 좌표는 터미널 입구 근처 대략값. 내비는 현재 위치에서 출발해요(집 주소는 저장하지 않음). */
  const DEP = {
    ICN: [{ n: '인천국제공항 제1여객터미널', k: 'T1', lat: 37.4492, lng: 126.4505 }, { n: '인천국제공항 제2여객터미널', k: 'T2', lat: 37.4691, lng: 126.4330 }],
    GMP: [{ n: '김포국제공항 국제선청사', lat: 37.5624, lng: 126.8015 }],
    PUS: [{ n: '김해국제공항 국제선청사', lat: 35.1734, lng: 128.9467 }],
    CJU: [{ n: '제주국제공항', lat: 33.5070, lng: 126.4929 }],
    TAE: [{ n: '대구국제공항', lat: 35.8963, lng: 128.6553 }],
    CJJ: [{ n: '청주국제공항', lat: 36.7166, lng: 127.4991 }],
    MWX: [{ n: '무안국제공항', lat: 34.9914, lng: 126.3828 }],
    '부산항 국제여객터미널': [{ n: '부산항국제여객터미널', lat: 35.1163, lng: 129.0458 }],
    '인천항 국제여객터미널': [{ n: '인천항국제여객터미널', lat: 37.3490, lng: 126.5950 }],
    // 국내 여행: 국내선 청사 · KTX 역
    'd:GMP': [{ n: '김포국제공항 국내선청사', lat: 37.5586, lng: 126.8028 }],
    'd:PUS': [{ n: '김해국제공항 국내선청사', lat: 35.1795, lng: 128.9382 }],
    'st:서울': [{ n: '서울역', lat: 37.5547, lng: 126.9707 }], 'st:용산': [{ n: '용산역', lat: 37.5299, lng: 126.9648 }],
    'st:수서': [{ n: '수서역', lat: 37.4873, lng: 127.1015 }], 'st:청량리': [{ n: '청량리역', lat: 37.5803, lng: 127.0470 }],
    'st:광명': [{ n: '광명역', lat: 37.4163, lng: 126.8846 }], 'st:대전': [{ n: '대전역', lat: 36.3324, lng: 127.4342 }],
    'st:동대구': [{ n: '동대구역', lat: 35.8793, lng: 128.6286 }], 'st:광주송정': [{ n: '광주송정역', lat: 35.1374, lng: 126.7930 }],
    'st:부산': [{ n: '부산역', lat: 35.1151, lng: 129.0422 }]
  };
  function depInfo(trip) {
    const c = E.course(trip.courseId), ship = E.byShip(trip), car = E.byCar(trip), train = byTrain(c) && !car, dom = isDom(c);
    if (car) { const hs = (HOTELS[trip.courseId] || []).filter((h) => h.lat), h = hs.find((x) => x.n === trip.hotel) || hs[0]; const spot = h ? { n: h.n, lat: h.lat, lng: h.lng } : DEP['st:서울'][0]; return { car, dom, list: [spot], spot, early: 0, time: '', arrive: '' }; }
    const key = ship ? FERRY[trip.courseId].from : train ? `st:${trip.from}` : dom ? `d:${trip.from}` : trip.from;
    const list = DEP[key] || (dom && !train ? DEP[trip.from] : null) || (train ? DEP['st:서울'] : DEP.ICN), spot = list.find((x) => x.k === trip.term) || list[0];
    const early = ship ? 90 : train ? 20 : dom ? 60 : trip.from === 'ICN' ? 180 : 150; // 분: 출발 전 도착 권장
    const m = trip.depTime || (((trip.memo || {}).flightOut || '').match(/([01]?\d|2[0-3]):([0-5]\d)/) || [])[0] || '';
    let arrive = '';
    if (m) { const [h, mi] = m.split(':').map(Number), x = (h * 60 + mi - early + 1440) % 1440; arrive = `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; }
    return { ship, train, dom, list, spot, early, time: m, arrive };
  }
  const NAV = {
    kakao: { n: '카카오맵', e: '🟡', web: (p) => `https://map.kakao.com/link/to/${encodeURIComponent(p.n)},${p.lat},${p.lng}` },
    naver: { n: '네이버지도', e: '🟢', app: (p) => `nmap://route/car?dlat=${p.lat}&dlng=${p.lng}&dname=${encodeURIComponent(p.n)}&appname=chaenggyeo-trip.vercel.app`, web: (p) => `https://map.naver.com/p/search/${encodeURIComponent(p.n)}` },
    tmap: { n: 'T맵', e: '🔵', app: (p) => `tmap://route?goalname=${encodeURIComponent(p.n)}&goalx=${p.lng}&goaly=${p.lat}`, web: (p) => `https://map.kakao.com/link/to/${encodeURIComponent(p.n)},${p.lat},${p.lng}` },
    google: { n: '구글지도', e: '🔴', web: (p) => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}&travelmode=driving` }
  };
  // 앱 주소(nmap:// 등)로 먼저 열고, 1.5초 안에 앱이 안 뜨면 웹 지도로
  function openNav(app, p) {
    const x = NAV[app]; if (!x) return;
    if (!x.app) { window.open(x.web(p), '_blank', 'noopener'); return; }
    let left = false; const mark = () => { left = true; };
    document.addEventListener('visibilitychange', mark, { once: true }); window.addEventListener('pagehide', mark, { once: true });
    location.href = x.app(p);
    setTimeout(() => { if (!left && !document.hidden) window.open(x.web(p), '_blank', 'noopener'); }, 1500);
  }
  function departCard(trip, opt = {}) {
    const ph = phase(trip); if (ph.kind === 'after' || ph.kind === 'during') return '';
    const soon = ph.d <= 3, i = depInfo(trip), p = i.spot;
    const what = i.ship ? '배' : i.train ? '기차' : '비행기', where = i.ship ? '터미널' : i.train ? '역' : '공항';
    if (i.car) {
      const cb = `<p class="dep-to"><span class="dep-pin" aria-hidden="true">🚗</span><span><small>목적지 (숙소)</small><b>${esc(p.n)}</b></span></p>
      <p class="dep-goal">🕒 금요일 오후·토요일 오전은 막혀요. 내비의 "출발 시간 예측"으로 가장 덜 막히는 시간에 나서세요. 아이와는 2시간마다 휴게소에서 쉬어요.</p>
      <p class="nav-h">🚗 길안내 앱 고르기</p><div class="nav-grid">${Object.entries(NAV).map(([k, x]) => `<a class="nav-btn" href="${x.web(p)}" target="_blank" rel="noopener" data-act="nav" data-app="${k}" data-trip="${trip.id}"><span aria-hidden="true">${x.e}</span>${x.n}<span class="sr-only"> 길안내 열기</span></a>`).join('')}</div>`;
      if (opt.home) return `<section class="depart soon" aria-label="출발하기"><h2>🧭 ${ph.kind === 'day' ? '오늘 출발해요' : `${ph.text} · 곧 출발해요`}</h2>${cb}</section>`;
      return `<details class="depart${soon ? ' soon' : ''}"${soon || depOpen === trip.id ? ' open' : ''}><summary>🧭 출발하기 <small>${esc(p.n)}까지</small></summary>${cb}</details>`;
    }
    const body = `
      <p class="dep-to"><span class="dep-pin" aria-hidden="true">${i.ship ? '⛴️' : i.train ? '🚄' : '✈️'}</span><span><small>목적지</small><b>${esc(p.n)}</b></span></p>
      ${i.list.length > 1 ? `<div class="dep-term" role="group" aria-label="터미널 고르기">${i.list.map((x) => `<button type="button" class="tag-btn" data-act="dep-term" data-trip="${trip.id}" data-v="${x.k}" aria-pressed="${x === p}">${x.k}</button>`).join('')}<small>항공권·e티켓에 적힌 터미널을 골라 주세요. 대한항공·델타·에어프랑스·KLM 등은 제2터미널이에요.</small></div>` : ''}
      <label class="dep-time"><span>${i.ship ? '⛴️ 배' : i.train ? '🚄 기차' : '✈️ 비행기'} 출발 시각</span><input type="time" data-act="dep-time" data-trip="${trip.id}" value="${esc(i.time)}"></label>
      <p class="dep-goal">${i.arrive ? `🕒 <b>${i.arrive}</b>까지 ${where} 도착 <small>(${what} 출발 ${i.early >= 60 ? `${Math.floor(i.early / 60)}시간` : ''}${i.early % 60 ? ` ${i.early % 60}분` : ''} 전 · ${i.train ? '아이와 승강장 찾기 여유 포함' : i.dom ? '아이와 수속·짐 맡기기 여유 포함' : '아이와 수속·짐 맡기기·출국심사 여유 포함'})</small>` : `🕒 ${what} 출발 시각을 넣으면 ${where}에 몇 시까지 가야 하는지 알려드려요.`}</p>
      <p class="note">🚗 집에서 걸리는 시간은 아래 내비에서 확인하고, 그만큼 더 일찍 나서세요. 내비는 지금 위치에서 출발해요.</p>
      <p class="nav-h">🚗 길안내 앱 고르기</p><div class="nav-grid">${Object.entries(NAV).map(([k, x]) => `<a class="nav-btn" href="${x.web(p)}" target="_blank" rel="noopener" data-act="nav" data-app="${k}" data-trip="${trip.id}"><span aria-hidden="true">${x.e}</span>${x.n}<span class="sr-only"> 길안내 열기</span></a>`).join('')}</div>
      <a class="more-link" href="https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}&travelmode=transit" target="_blank" rel="noopener">🚌 대중교통·${i.ship ? '버스' : i.train ? '지하철' : '공항 리무진'}으로 가는 길 보기</a>`;
    if (opt.home) return `<section class="depart soon" aria-label="출발하기"><h2>🧭 ${ph.kind === 'day' ? '오늘 출발해요' : `${ph.text} · 곧 출발해요`}</h2>${body}</section>`;
    return `<details class="depart${soon ? ' soon' : ''}"${soon || depOpen === trip.id ? ' open' : ''}><summary>🧭 출발하기 <small>${esc(p.n)}${i.arrive ? ` · ${i.arrive} 도착` : ''}</small></summary>${body}</details>`;
  }
  let depOpen = null;

  /* ── 🎫 남은 좌석 바로 찾기 (항공권·배편) — 날짜·인원을 채운 검색 결과를 연다 ── */
  const ymd = (d) => d.replace(/-/g, '');
  function paxOf(trip) {
    const n = (t) => trip.members.filter((m) => t.includes(m.type)).length;
    return { a: n(['adult', 'senior']) || 1, c: n(['child']), i: n(['infant']) };
  }
  function bookLinks(trip) {
    const c = E.course(trip.courseId), back = E.addDays(trip.start, trip.nights), x = paxOf(trip);
    if (E.byShip(trip)) {
      const fy = FERRY[trip.courseId], q = (t) => `https://search.naver.com/search.naver?query=${encodeURIComponent(t)}`;
      return [
        { e: '🟢', n: '네이버 검색', h: q(`${fy.search} ${E.label(trip.start).replace(/ \(.\)/, '')}`) },
        ...(fy.ops || []).map((o) => ({ e: o[2] || '⛴️', n: o[1], h: q(o[0]) })),
        { e: '🔴', n: '구글 검색', h: `https://www.google.com/search?q=${encodeURIComponent(fy.search)}` }
      ];
    }
    if (byTrain(c)) return [
      { e: '🚄', n: '코레일 승차권', h: 'https://www.letskorail.com/' },
      { e: '🚅', n: 'SRT 승차권', h: 'https://etk.srail.kr/' },
      { e: '🟢', n: '네이버 기차 시간표', h: `https://search.naver.com/search.naver?query=${encodeURIComponent(`${trip.from}역 ${c.air} KTX 시간표`)}` }
    ];
    const from = trip.from, to = c.air, a = trip.start, b = back;
    if (isDom(c)) return [
      { e: '🟢', n: '네이버 국내선', h: `https://flight.naver.com/flights/domestic/${from}-${to}-${ymd(a)}/${to}-${from}-${ymd(b)}?adult=${x.a}&child=${x.c}&infant=${x.i}&fareType=YC` },
      { e: '🔵', n: '스카이스캐너', h: `https://www.skyscanner.co.kr/transport/flights/${from.toLowerCase()}/${to.toLowerCase()}/${ymd(a).slice(2)}/${ymd(b).slice(2)}/?adults=${x.a}&children=${x.c}&infants=${x.i}` },
      { e: '🔴', n: '구글 항공권', h: flights(from, to, a, b) }
    ];
    return [
      { e: '🟢', n: '네이버 항공권', h: `https://flight.naver.com/flights/international/${from}-${to}-${ymd(a)}/${to}-${from}-${ymd(b)}?adult=${x.a}&child=${x.c}&infant=${x.i}&fareType=Y` },
      { e: '🔵', n: '스카이스캐너', h: `https://www.skyscanner.co.kr/transport/flights/${from.toLowerCase()}/${to.toLowerCase()}/${ymd(a).slice(2)}/${ymd(b).slice(2)}/?adults=${x.a}&children=${x.c}&infants=${x.i}` },
      { e: '🔴', n: '구글 항공권', h: flights(from, to, a, b) },
      { e: '🟣', n: '트립닷컴', h: `https://kr.trip.com/flights/showfarefirst?dcity=${from.toLowerCase()}&acity=${to.toLowerCase()}&ddate=${a}&rdate=${b}&triptype=rt&class=y&quantity=${x.a}&childqty=${x.c}&babyqty=${x.i}&locale=ko-KR&curr=KRW` }
    ];
  }
  function bookCard(trip, opt = {}) {
    const ph = phase(trip); if (ph.kind !== 'before' || E.byCar(trip)) return '';
    const ship = E.byShip(trip), c = E.course(trip.courseId), x = paxOf(trip), back = E.addDays(trip.start, trip.nights);
    const fy = ship ? FERRY[trip.courseId] : null;
    const who = [`어른 ${x.a}`, x.c ? `아이 ${x.c}` : '', x.i ? `아기 ${x.i}` : ''].filter(Boolean).join(' · ');
    const tr = byTrain(c), tk = ship ? '배편' : tr ? 'KTX 승차권' : '항공권';
    const route = ship ? `${fy.from} → ${fy.to}` : tr ? `${trip.from}역 → ${c.air}` : `${trip.from} → ${c.air} (${c.airName})`;
    const body = `
      <p class="bk-route"><span class="dep-pin" aria-hidden="true">${ship ? '⛴️' : tr ? '🚄' : '✈️'}</span><span><b>${esc(route)}</b><small>${esc(E.label(trip.start))} 가는 날 · ${esc(E.label(back))} 오는 날 · ${esc(who)}</small></span></p>
      ${ship ? '' : `<p class="fs-t" id="bk-fs-${trip.id}">${fromTitle(trip)} 바꾸기 <small>누르면 검색 링크가 바로 바뀌어요</small></p>${fromChips(trip, `bk-fs-${trip.id}`)}`}
      <div class="nav-grid bk-grid">${bookLinks(trip).map((l) => `<a class="nav-btn bk-btn" href="${esc(l.h)}" target="_blank" rel="noopener"><span aria-hidden="true">${l.e}</span>${esc(l.n)}<span class="sr-only"> (새 창)</span></a>`).join('')}</div>
      <p class="note">${tr ? 'KTX는 출발 한 달 전 오전 7시에 예매가 열려요. 가족이 붙어 앉으려면 열리자마자 예매하세요. 만 6세 미만은 어른 1명당 1명 무료(좌석 없이)이고, 수서역에서 타면 SRT도 비교해 보세요.' : ship ? '배편은 운항 요일이 정해져 있고 자주 바뀌어요. 남은 객실·가격은 운항사 예약 화면에서 확인하세요. 가족실은 빨리 마감돼요.' : '날짜·인원을 채워서 열어요. 남은 좌석과 가격은 열린 화면에서 실시간으로 보여요. 아이 나이를 물으면 돌아오는 날 기준 만 나이로 넣으세요.'}</p>`;
    if (opt.section) return `<section class="book" aria-label="${tk} 바로 찾기"><h2>🎫 ${tk} 남은 자리 바로 찾기</h2>${body}</section>`;
    const done = (taskList(trip).find((t) => t.id === 'flight') || {}).done;
    return `<details class="depart book"${done ? '' : ' open'}><summary>🎫 ${tk} 남은 자리 찾기 <small>${done ? '예약 완료' : esc(route)}</small></summary>${body}</details>`;
  }

  /* ⚡ 벼락치기 순서 — 출발이 2주 안인데 밀린 일이 많으면, 날짜 대신 급한 순서로 묶어요 */
  const qPri = (x) => (/^(pp-|r-)/.test(x.id) || ['flight', 'hotel', 'safety'].includes(x.id) ? 1
    : /^(x-|en-|meds-|allergy-)/.test(x.id) || ['insurance', 'esim', 'money', 'bassinet', 'kidmeal', 'assist', 'adapter', 'coupon', 'seasick'].includes(x.id) ? 2 : 3);
  const QSTEPS = [['🔥 오늘 바로', 1, '여권 확인·항공권·숙소·입장권은 늦을수록 자리가 없어져요. 이것부터 끝내세요.'], ['⏩ 내일까지', 2, '보험·eSIM·환전·기내 요청은 출발 하루 이틀 전에도 돼요.'], ['🧳 출발 전까지', 3, '']];
  /* ── 👥 담당자 나누기 ── */
  let OF = {};   // 여행별 담당 필터: '' 전체 · '-' 담당 없음 · 멤버 id
  const ownerCrew = (trip) => trip.members.filter((m) => m.type === 'adult' || m.type === 'senior');
  function ownerBar(trip, all, who, ofv) {
    if (who.length < 2) return '';
    const cnt = (id) => all.filter((x) => !x.done && (id === '-' ? !x.owner : x.owner === id)).length, left = all.filter((x) => !x.done).length;
    const chip = (id, label, n) => `<button type="button" class="of-chip" aria-pressed="${ofv === id}" data-act="of" data-trip="${trip.id}" data-v="${id}">${esc(label)} <small>${n}</small></button>`;
    return `<details class="owners"${ofv ? ' open' : ''}><summary><span>👥 담당자별로 보기</span><small>${ofv ? (ofv === '-' ? '담당 없음' : esc((who.find((m) => m.id === ofv) || {}).name || '')) : '엄마·아빠 나눠서'}</small></summary><div class="of-row" role="group" aria-label="담당자별로 보기">${chip('', '전체', left)}${who.map((m) => chip(m.id, m.name, cnt(m.id))).join('')}${chip('-', '담당 없음', cnt('-'))}</div>
      <button type="button" class="btn small" data-act="split" data-trip="${trip.id}">👥 알아서 나누기</button>
      <p class="note">담당이 없는 일을 어른끼리 고르게 나눠 제안해요. 이미 정한 담당은 그대로 두고, 각 일의 "자세히"에서 언제든 바꿀 수 있어요.</p></details>`;
  }
  /* 정해진 담당이 없는 할 일을 어른끼리 나눠요: 여권은 본인, 나머지는 같은 종류(cat)끼리 묶어서 일이 적은 사람에게 */
  function splitOwners(trip) {
    const who = ownerCrew(trip); if (who.length < 2) return [];
    const open = taskList(trip).filter((x) => !x.done && !x.owner), load = Object.fromEntries(who.map((m) => [m.id, 0])), put = [];
    taskList(trip).filter((x) => !x.done && x.owner && load[x.owner] != null).forEach((x) => { load[x.owner]++; });
    const rest = [];
    open.forEach((x) => { const pm = /^pp-/.test(x.id) ? trip.members.find((m) => `pp-${m.id}` === x.id) : null; if (pm && load[pm.id] != null) { put.push([x.id, pm.id]); load[pm.id]++; } else rest.push(x); });
    const groups = {}; rest.forEach((x) => { (groups[x.cat || '기타'] = groups[x.cat || '기타'] || []).push(x); });
    Object.values(groups).sort((a, b) => b.length - a.length).forEach((g) => {
      const m = who.slice().sort((a, b) => load[a.id] - load[b.id])[0]; g.forEach((x) => put.push([x.id, m.id])); load[m.id] += g.length;
    });
    return put;
  }
  function viewTasks(trip) {
    const all = taskList(trip), t = E.today();
    const who = ownerCrew(trip), ofv = OF[trip.id] || '', shown = all.filter((x) => !ofv || (ofv === '-' ? !x.owner : x.owner === ofv));
    const late = shown.filter((x) => !x.done && x.date < t), now = shown.filter((x) => !x.done && x.date === t);
    const rush = late.filter((x) => bornLate(x, trip)), over = late.filter((x) => !bornLate(x, trip));
    const soon = shown.filter((x) => !x.done && x.date > t), done = shown.filter((x) => x.done), doneAll = all.filter((x) => x.done);
    const pct = Math.round((doneAll.length / all.length) * 100);
    const k = COUNTRIES[E.course(trip.courseId).c];
    const sec = (title, list, note) => list.length ? `<section class="t-sec"><h2>${title}<span class="count">${list.length}</span></h2>${note ? `<p class="note">${note}</p>` : ''}<ul class="tasks">${list.map((x) => taskRow(x, { trip, expand: true })).join('')}</ul></section>` : '';
    const toGo = E.diff(t, trip.start), urgent = [...late, ...now], quick = toGo >= 0 && toGo <= 14 && late.length >= 2;
    const notifOn = 'Notification' in window && Notification.permission === 'granted';
    return `<div class="progress" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="할 일 진행률"><span style="width:${pct}%"></span><em>${doneAll.length}/${all.length} 끝냄</em></div>
      ${(() => { const cand = [...late, ...now].sort((a, b) => (b.red - a.red) || a.date.localeCompare(b.date)), x = cand[0] || soon.slice().sort((a, b) => a.date.localeCompare(b.date))[0]; if (!x) return '';
        const lt = E.diff(x.date, t), ow = x.owner ? (trip.members.find((m) => m.id === x.owner) || {}).name : '';
        const wh = bornLate(x, trip) ? '⚡ 지금 바로' : lt > 0 ? `${lt}일 지났어요` : lt === 0 ? '오늘까지' : `${E.label(x.date)}까지`;
        return `<section class="nextup" aria-labelledby="nu-h"><p class="nu-k" id="nu-h">지금 하나만 한다면</p><h2 class="nu-t">${esc(x.t)}</h2><p class="nu-w">${esc(wh)}${ow ? ` · 담당 ${esc(ow)}` : ''}${x.red ? ' · 놓치면 되돌릴 수 없어요' : ''}</p>${x.why ? `<p class="nu-why">${esc(x.why)}</p>` : ''}
          <div class="nu-a"><button class="btn primary" data-act="nu-done" data-trip="${trip.id}" data-task="${x.id}">✔ 끝냈어요</button>${x.link ? `<a class="btn" href="${esc(x.link)}" target="_blank" rel="noopener">바로 하러 가기<span class="sr-only"> (새 창)</span></a>` : ''}</div></section>`; })()}
      ${(() => { const dc = departCard(trip), bc = bookCard(trip), ph = phase(trip); return dc || bc ? `<details class="grp-d"${ph.kind === 'day' || (ph.kind === 'before' && ph.d <= 3) ? ' open' : ''}><summary><span>🧳 출발 준비</span><small>공항·항공권·숙소 확인</small></summary><section class="grp-stack" aria-label="출발 준비">${dc}${bc}</section></details>` : ''; })()}
      ${ownerBar(trip, all, who, ofv)}
      ${!notifOn ? `<div class="banner"><p>알림을 켜면 할 일을 끝낼 때까지 ${INTENSITY[S.settings.intensity][1]} 알려드려요.</p><button class="btn small primary" data-act="notif">알림 켜기</button></div>` : ''}
      ${quick ? `<section class="q-mode" aria-labelledby="q-mode-h"><h2 id="q-mode-h">⚡ 벼락치기 순서 <small>출발까지 ${toGo === 0 ? '오늘 출발' : `${toGo}일`}</small></h2>
        <p class="note">지금 바로 할 일과 오늘 할 일을 급한 순서로 모았어요. 위에서부터 하나씩 끝내면 돼요. "빠듯해요"는 시간이 모자랄 수 있는 일이라 대안도 적었어요.</p>
        ${QSTEPS.map(([h, f, n]) => sec(h, urgent.filter((x) => qPri(x) === f), n)).join('')}</section>`
        : `${sec('⚡ 지금 바로 할 일', rush, '벼락치기 여행이라 보통 더 일찍 하는 일들이에요. 지금 하면 돼요. "빠듯해요"는 시간이 모자랄 수 있는 일이라 대안도 적었어요.')}
      ${sec('지금 처리할 것', over, '날짜가 지났어요. 빨간 줄은 놓치면 되돌릴 수 없는 일이에요.')}
      ${sec('오늘', now)}`}
      ${(() => { const left = (x) => -E.diff(x.date, t);
        const W4 = [['⏳ 7일 안에', (n) => n <= 7], ['📆 2주 안에', (n) => n > 7 && n <= 14], ['🗓️ 한 달 안에', (n) => n > 14 && n <= 30], ['🧭 한 달 넘게 남음', (n) => n > 30]];
        return W4.map(([h, f]) => sec(h, soon.filter((x) => f(left(x))))).join(''); })()}
      ${done.length ? `<details class="t-sec"><summary>끝낸 일 ${done.length}개</summary><ul class="tasks">${done.map((x) => taskRow(x, { trip, expand: true })).join('')}</ul></details>` : ''}
      <section class="info">
        <h2>${esc(k.name)} 입국·생활 정보</h2>
        <dl><dt>비자</dt><dd>${esc(k.visa)}</dd><dt>돈</dt><dd>${esc(k.cur)}</dd><dt>전기</dt><dd>${esc(k.plug)}</dd></dl>
        ${payBlock(k)}
        <p class="note">입국 규정은 자주 바뀌어요. 출발 전 <a href="https://www.0404.go.kr/" target="_blank" rel="noopener">외교부 해외안전여행</a>에서 한 번 더 확인하세요.</p>
      </section>
      <section class="tools">
        <button class="btn wide" data-act="again" data-trip="${trip.id}">🔁 이 여행 그대로 다시 가기</button>
        <p class="note">코스·가족·이동 수단을 그대로 가져와서 새 출발일만 고르면 새 여행이 만들어져요. 이 여행의 끝낸 일은 가져가지 않아요.</p>
        <button class="btn wide primary" data-act="send-trip" data-trip="${trip.id}">👨‍👩‍👧 가족에게 보내기</button>
        <p class="note">여행과 남은 할 일을 링크 하나로 카카오톡·문자에 보내요. 받은 사람이 열면 같은 여행이 담기고, 서로 끝낸 일을 합칠 수 있어요. 링크에는 가족 이름·나이·여권 만료일이 들어가니 가족에게만 보내세요.</p>
        <button class="btn wide" data-act="ics" data-trip="${trip.id}">휴대폰 캘린더에 할 일 넣기</button>
        <p class="note">앱을 닫아도 캘린더가 날짜마다 알려줘요. 아이폰·갤럭시 기본 캘린더에서 열 수 있어요.</p>
      </section>`;
  }

  /* 맛집 필터 (아이 동반·채식·안 매운 것) */
  function foodFilter(trip) {
    const cr = E.crew(trip.members), f = trip.filters || { k: cr.kids, v: cr.veg, nh: cr.nospicy };
    return { f, ok: (tags) => (!f.k || tags.includes('k')) && (!f.v || tags.includes('v')) && (!f.nh || !tags.includes('h')) };
  }
  /* 하루 동선에 식사 끼워 넣기: 맛집 1번은 점심(일정 중간), 2번은 저녁(마지막). 공항으로 끝나는 날은 공항 전에 점심만. */
  const isAirport = (x) => /공항|Airport/i.test(`${x.n} ${x.q}`);
  function dayStops(trip, d) {
    const foods = (d.f || []).filter((x) => foodFilter(trip).ok(x[2]));
    const fy = E.byShip(trip) && FERRY[trip.courseId];
    const hid = new Set(trip.hidden || []);
    const out = d.s.filter((x) => !hid.has(`${d.no}|${x.n}`)).map((x) => (fy && isAirport(x) ? { n: fy.to, q: fy.toQ, t: '⛴ 배 — 항구에서 숙소로', port: true } : { ...x }));
    if (!out.length || !foods.length) return { stops: out, used: 0 };
    const meal = (fd, label) => ({ n: fd[0], q: fd[1], tags: fd[2], meal: label, t: label === '점심' ? '근처에서 점심 — 도보·택시' : '저녁 식사 — 숙소 가는 길' });
    const endsAtAirport = isAirport(out[out.length - 1]) || !!out[out.length - 1].port;
    const body = endsAtAirport ? out.length - 1 : out.length;
    let used = 0;
    const lunchAt = Math.max(1, Math.ceil(body / 2));
    out.splice(Math.min(lunchAt, body), 0, meal(foods[0], '점심')); used = 1;
    if (!endsAtAirport && foods[1] && d.s.length > 1) { out.push(meal(foods[1], '저녁')); used = 2; }
    return { stops: out, used };
  }
  /* 🍽️ 그날 맛집 순위 — 그날 갈 곳 근처 유명 맛집(EATS) + 그 동네 대표 음식(d.f)을
   * 인기(pop) + 우리 가족 맞춤(아이 동반·채식·안 매운 것)으로 순위 매김. 평점은 실시간이 아니라 정리해 둔 어림값. */
  function dayEats(trip, d, stops) {
    const cr = E.crew(trip.members), { f, ok } = foodFilter(trip), txt = dayText(d);
    const meals = {}; stops.filter((x) => x.meal).forEach((x) => { meals[x.n] = x.meal; });
    const cur = (EATS[trip.courseId] || []).filter((x) => new RegExp(x.m).test(txt)).map((x) => ({ ...x }));
    const names = new Set(cur.map((x) => x.n));
    const gen = (d.f || []).filter(([n]) => !names.has(n)).map(([n, q, tags]) => ({ n, q, tags, e: emo(n, EMO_FOOD, '🍽️'), pop: 1, gen: true }));
    const all = [...cur, ...gen], shown = all.filter((x) => ok(x.tags));
    const score = (x) => x.pop * 10 + (cr.kids && x.tags.includes('k') ? 3 : 0) + (f.v && x.tags.includes('v') ? 2 : 0) + (x.tags.includes('h') ? -1 : 0) + (meals[x.n] ? 1 : 0);
    shown.sort((a, b) => score(b) - score(a));
    return { list: shown, hidden: all.length - shown.length, meals };
  }
  function eatBlock(trip, d, stops) {
    const { list, hidden, meals } = dayEats(trip, d, stops);
    const near = (d.s[d.s.length - 1] || d.s[0]);
    const blog = (q) => `https://search.naver.com/search.naver?where=blog&query=${encodeURIComponent(q + ' 후기')}&nso=so%3Add`;
    return `<div class="food eats"><h3>🍽️ 이 날 맛집 순위 <small>${list.length ? `${list.length}곳 · 우리 가족 맞춤` : '추천 없음'}${hidden ? ` · 필터로 ${hidden}곳 숨김` : ''}</small></h3>
      ${list.length ? `<ol class="eat-list">${list.map((x, i) => `<li${meals[x.n] ? ' class="in-plan"' : ''}><span class="eat-rank${i === 0 ? ' top' : ''}" aria-label="${i + 1}위">${i + 1}</span>
        <div class="eat-main"><b>${x.e} ${esc(x.n)}</b>
          <div class="sp-tags">${x.pop >= 3 ? '<span class="badge hot-b">🔥 꼭 가는 명물</span>' : ''}${meals[x.n] ? `<span class="meal-tag">🍴 일정 속 ${meals[x.n]}</span>` : ''}${x.tags.includes('k') ? '<span class="badge kid">🧒 아이 동반 무난</span>' : ''}${x.tags.includes('v') ? '<span class="badge">🥗 채식 메뉴</span>' : ''}${x.tags.includes('h') ? '<span class="badge">🌶️ 매움</span>' : ''}</div>
          ${x.what ? `<span class="eat-what">🍴 ${esc(x.what)} · 💰 ${esc(x.p)}</span>` : `<span class="eat-what">이 동네 대표 음식 — 지도에서 가까운 가게를 골라요</span>`}
          ${x.w ? `<span class="eat-tip">⏱ ${esc(x.w)}</span>` : ''}
          <div class="t-book"><a class="book-link" href="${maps(x.q)}" target="_blank" rel="noopener">지도·평점<span class="sr-only"> (${esc(x.n)} · 새 창)</span> ↗</a><a class="book-link" href="${esc(blog(x.n))}" target="_blank" rel="noopener">최신 후기<span class="sr-only"> (${esc(x.n)} · 새 창)</span> ↗</a></div></div></li>`).join('')}</ol>`
        : '<p class="note">필터에 맞는 추천이 없어요. 아래 지도에서 찾아보세요.</p>'}
      <a class="more-link" href="${maps(`${near.q} 맛집`)}" target="_blank" rel="noopener">이 근처 맛집 지도에서 더 보기</a>
      <p class="note">순위는 유명도와 우리 가족 구성·필터를 더해 매긴 어림 순위예요. 가격·웨이팅은 2026년 말 기준 대략이고, 지금 평점은 "지도·평점"에서 확인하세요.</p></div>`;
  }
  /* 예상 경비 · 항공권(배편) · 인기 숙소 — 예산 탭에 한 번만 보여줌 */
  function costBlock(trip) {
    const c = E.course(trip.courseId);
    const ship = E.byShip(trip), co = E.cost(trip), hs = HOTELS[trip.courseId] || [], back = E.addDays(trip.start, trip.nights), tr = byTrain(c);
    const money = `<section class="money"><h2>예상 경비 <small>${moveName(trip)}+숙소 · ${trip.members.length}명 · ${trip.nights}박</small></h2>
        <p class="m-total">${wonRange(co.total)}</p>
        <dl><dt>${ship ? '배편' : E.byCar(trip) ? '기름값·통행료' : E.byRent(trip) ? 'KTX·렌터카' : c.id === 'kr-jeju' ? '항공·렌터카' : tr ? 'KTX' : '항공권'}</dt><dd>${co.air[1] ? `${wonRange(co.air)} <small>(${E.byCar(trip) ? '차 1대 · 연비 11km/L · 통행료 포함 왕복' : `왕복 1인 ${(ship ? FERRY[trip.courseId].fare : FARE[trip.courseId]).join('~')}만원 기준${E.rentsCar(trip) ? ' + 렌터카 하루 7~12만원' : ''}${trip.members.some((m) => m.type === 'infant') ? ' · 아기는 약 10%' : ''}`})</small>` : '정보 없음'}</dd>
          <dt>숙소</dt><dd>${co.hotel ? `${won(co.hotel)} <small>(${co.pick ? esc(co.pick) + ' · ' : '가장 싼 인기 숙소 · '}1박 ${won(co.night)} × ${trip.nights}박${co.rooms > 1 ? ` × ${co.rooms}실` : ''})</small>` : '정보 없음'}</dd></dl>
        ${ship ? `<p class="note">⛴ ${esc(FERRY[trip.courseId].from)} → ${esc(FERRY[trip.courseId].to)} · ${esc(FERRY[trip.courseId].time)}. 운항 여부·요금은 운항사에서 꼭 확인하세요.</p>` : ''}
        <p class="note">${tr ? 'KTX는 서울역 출발 어른 요금 기준이고 아이는 할인돼요. 주말·연휴엔 숙소가 더 비싸요.' : `${ship ? '배편' : '항공권'}은 비수기 대략 범위예요. 방학·연휴엔 더 비싸요.`} 식비·입장료·교통비는 빠져 있어요.</p></section>
      ${hs.length ? `<section class="hotels"><h2>우리 가족 숙소 순위 <small>${esc(c.base)} 근처</small></h2>
        <p class="h-for">${esc(hotelFor(trip))}</p>
        <p class="h-chosen">${co.pick ? `🏨 우리 숙소: <b>${esc(co.pick)}</b> — 예상 경비도 이 숙소 가격으로 계산해요. 다시 누르면 선택이 풀려요.` : '마음에 드는 숙소에서 "이 숙소로 정하기"를 누르면 우리 숙소로 저장되고, 예상 경비·할 일에 반영돼요.'}</p>
        <div class="seg-tabs h-sort" role="group" aria-label="숙소 정렬">${[['fit', '👍 추천순'], ['price', '💰 가격순']].map(([k, l]) => `<button type="button" data-act="hotel-sort" data-trip="${trip.id}" data-v="${k}" aria-pressed="${(trip.hsort || 'fit') === k}">${l}</button>`).join('')}</div>
        <ol class="h-list">${rankHotels(trip, hs).map(({ h, pros }, i) => `<li class="hotel${co.pick === h.n ? ' on' : ''}">
          ${h.img ? `<div class="h-img"><img src="${esc(h.img)}" alt="${esc(h.n)} 사진" loading="lazy" width="400" height="267" referrerpolicy="no-referrer" onerror="this.remove()"><span class="rank${i === 0 ? ' rank-top' : ''}">${(trip.hsort || 'fit') === 'price' ? '싼 순' : '추천'} ${i + 1}위</span></div>` : `<span class="rank${i === 0 ? ' rank-top' : ''} h-rank">${(trip.hsort || 'fit') === 'price' ? '싼 순' : '추천'} ${i + 1}위</span>`}
          <div class="h-main"><a class="h-name" href="${maps(h.n)}" target="_blank" rel="noopener">${esc(h.n)}</a>
            <span class="h-meta">${h.star ? `${'★'.repeat(h.star)} · ` : '펜션·게스트하우스 · '}평점 ${h.score} · 리뷰 ${h.reviews.toLocaleString('ko-KR')}개${h.dist ? ` · ${esc(h.dist)}` : ''}</span></div>
          ${pros.length ? `<ul class="h-pros" aria-label="주요 장점">${pros.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
          <div class="h-cost">
            <dl class="h-nums"><div><dt>1박</dt><dd>${won(h.krw)}~</dd></div><div><dt>${trip.nights}박${co.rooms > 1 ? ` · ${co.rooms}실` : ''} 합계</dt><dd>${est(won(h.krw * trip.nights * co.rooms))}</dd></div></dl>
            <div class="h-acts"><a class="btn small ghost" href="${hotelLink(h.n, c.base)}" target="_blank" rel="noopener">가격 비교</a>
              <button type="button" class="tag-btn h-pick" data-act="pick-hotel" data-trip="${trip.id}" data-v="${esc(h.n)}" aria-pressed="${co.pick === h.n}">${co.pick === h.n ? '✓ 우리 숙소' : '이 숙소로 정하기'}</button></div>
          </div>
          ${h.lat ? `<details class="h-loc"${co.pick === h.n ? ' open' : ''}><summary>📍 위치 보기</summary>${miniMap(h.lat, h.lng, h.n)}<a class="h-maplink" href="${maps(h.n)}" target="_blank" rel="noopener">구글 지도에서 크게 보기</a></details>` : ''}</li>`).join('')}</ol>
        <p class="note">추천순은 평점·후기 수에 우리 가족 구성(아이·어르신·인원)에 맞는 시설을 더해 매긴 순서예요. 사진은 trivago 제공. trivago에서 ${esc(HOTEL_QUERY.who)}, ${esc(E.label(HOTEL_QUERY.date))} 1박으로 조회한 최저가예요 (${esc(HOTEL_QUERY.checked)} 기준). 날짜·인원에 따라 달라지니 예약 전 "가격 비교"로 확인하세요.</p></section>` : ''}
      ${c.c === 'jp' ? jpStay() : ''}`;
    return money;
  }
  function viewPlan(trip) {
    const days = E.itinerary(trip), c = E.course(trip.courseId), cr = E.crew(trip.members);
    const f = trip.filters || { k: cr.kids, v: cr.veg, nh: cr.nospicy };
    const wx = trip.weather || {};
    const co = E.cost(trip);
    const costLink = `<a class="plan-cost-link" href="#/trip/${trip.id}/money"><span class="pcl-t">💰 예상 경비 <b>${wonRange(co.total)}</b><small>${byTrain(c) ? '승차권' : '항공권'}·숙소 찾기는 예산 탭에서</small></span><span aria-hidden="true">›</span></a>`;
    const hpick = co.pick && (HOTELS[trip.courseId] || []).find((h) => h.n === co.pick);
    const tl = taskList(trip);
    return `${hpick ? `<p class="plan-hotel">🏨 우리 숙소 <a href="${maps(hpick.n)}" target="_blank" rel="noopener">${esc(hpick.n)}</a> <a href="#/trip/${trip.id}/money">위치·바꾸기</a></p>` : ''}<section class="plan-top" aria-label="경비·맛집 필터">${costLink}<div class="filter" role="group" aria-label="맛집 필터">
        <span>🍽️ 맛집 고르기</span>
        ${[['k', '아이 동반'], ['v', '채식'], ['nh', '안 매운 것']].map(([key, n]) => `<label class="tag"><input type="checkbox" data-act="filter" data-trip="${trip.id}" data-key="${key}" ${f[key] ? 'checked' : ''}><span>${n}</span></label>`).join('')}
      </div></section>
      ${(() => { const rs = tl.filter((x) => x.id.startsWith('r-') && !x.done).sort((x, y) => x.date.localeCompare(y.date)); return rs.length ? `<p class="note plan-due">📅 미리 예약할 곳 ${rs.length}곳 — 가장 빠른 마감은 <b>${esc(E.label(rs[0].date))}</b> (${esc(rs[0].t.replace(/ 예약$/, ''))})예요. 각 장소에 마감일을 적었어요.</p>` : ''; })()}
      <details class="plan-tips"><summary>💡 일정 보는 법 <small>역·출구 · 핫한 정보 · 특가 쿠폰</small></summary><div class="pt-body">
      ${cr.mobility ? '<p class="note">어르신·걷기 힘든 가족이 있어 계단·오르막 많은 곳에 쉬운 길을 함께 적었어요.</p>' : ''}
      ${days.some((d) => d.s.some((sp) => sp.x)) ? '<p class="note">🚇 지하철·전철로 가는 곳엔 가까운 역과 나갈 출구를 적었어요. 출구 번호는 공사로 바뀔 수 있으니 역 안내판도 함께 보세요.</p>' : ''}
      ${(() => { const got = (trip.cpn || {}).got || {}, all = days.flatMap((d) => dayCoupons(trip, d)), mine = (trip.cpn || {}).mine || [];
        const exp = mine.filter((x) => !x.used && x.until && E.diff((days.find((d) => d.no === x.day) || {}).date || trip.start, x.until) < 0).length;
        const city = c.name.split(/[·+ ]/)[0], mo = Number(trip.start.slice(5, 7)), hotN = days.reduce((n, d) => n + hotOf(trip, d).length, 0);
        const fest = `<p class="note plan-hot">🔥 날짜마다 "이 날 핫한 정보"에 꼭 알아둘 것${hotN ? ` ${hotN}개` : ''}와 최신 후기 찾기 링크를 넣었어요. <a href="https://www.google.com/search?q=${encodeURIComponent(`${city} ${mo}월 축제 행사 ${trip.start.slice(0, 4)}`)}" target="_blank" rel="noopener">여행 기간(${mo}월) ${esc(city)} 축제·행사 찾기<span class="sr-only"> (새 창)</span> ↗</a></p>`;
        return fest + (all.length || mine.length ? `<p class="note plan-cpn">🎟️ 날짜마다 아래 "이 날 챙길 특가 쿠폰"에 모았어요 — 추천 ${all.length}개 중 ${all.filter((x) => got[x.key]).length}개 챙김${mine.length ? ` · 내 쿠폰 ${mine.filter((x) => !x.used).length}개 아직 안 씀` : ''}${exp ? ` · <b class="cpn-exp">⚠️ 쓰기 전에 만료되는 쿠폰 ${exp}개</b>` : ''}</p>` : ''); })()}
      </div></details>
      ${themeBox(trip)}${gemBox(trip)}
      ${shopBlock(c.c, trip)}
      <ol class="days">${days.map((d) => {
        const w = wx[d.date];
        const { stops } = dayStops(trip, d);
        let prev = d.no === 1 ? (E.byShip(trip) ? FERRY[trip.courseId].to : c.airName) : null;
        return `<li class="day"><header><span class="d-no">${d.no}일차</span><h2>${esc(d.t)}</h2><span class="d-date">${esc(E.label(d.date))}${w ? ` · <span aria-hidden="true">${wxEmo(w)}</span> ${w.min}~${w.max}°${w.rain >= 50 ? ` · 비 ${w.rain}%` : ''}` : ''}</span></header>
          ${(() => { const n = (trip.hidden || []).filter((x) => x.startsWith(`${d.no}|`)).length; return n ? `<button class="btn small ghost" data-act="spot-restore" data-trip="${trip.id}" data-day="${d.no}">↺ 뺀 곳 ${n}개 되돌리기</button>` : ''; })()}
          ${d.s.length ? `<button class="btn small ghost route-btn" data-act="route" data-trip="${trip.id}" data-day="${d.no}">🗺 이동경로 지도로 보기</button><div class="route-slot"></div>` : ''}
          ${d.s.length && !stops.length ? '<p class="note">이 날 갈 곳을 모두 뺐어요. 숙소 근처에서 자유롭게 보내는 날이에요. 위의 "되돌리기"로 다시 넣을 수 있어요.</p>' : ''}
          ${d.free ? `<p class="note">${cr.kids ? '아이 컨디션에 맞춰 숙소 수영장이나 근처 공원에서 쉬어 가는 날이에요.' : '숙소에서 쉬거나 근처를 천천히 둘러보는 자유 일정이에요.'}</p>` : ''}
          <ol class="spots">${stops.map((sp) => {
            const from = prev; prev = sp.q;
            if (sp.meal) return `<li class="spot meal">
              <div class="leg">${esc(sp.t)}${from ? ` <a href="${dir(from, sp.q)}" target="_blank" rel="noopener">길찾기</a>` : ''}</div>
              <div class="sp-card"><div class="sp-main">${ico(emo(sp.n, EMO_FOOD, '🍽️'), 'sp-ico food-ico')}<a class="sp-name" href="${maps(sp.q)}" target="_blank" rel="noopener">${esc(sp.n)}</a></div>
                <div class="sp-tags"><span class="meal-tag">🍴 ${sp.meal}</span>${sp.tags.includes('k') ? '<span class="badge kid">🧒 아이 동반 무난</span>' : ''}${sp.tags.includes('v') ? '<span class="badge">🥗 채식 가능</span>' : ''}${sp.tags.includes('h') ? '<span class="badge">🌶️ 매움</span>' : ''}</div></div>
            </li>`;
            return `<li class="spot">
              <div class="leg">${esc(sp.t || '')}${from ? ` <a href="${dir(from, sp.q)}" target="_blank" rel="noopener">${sp.x ? '대중교통 길찾기' : '길찾기'}</a>` : ''}</div>
              <div class="sp-card"><div class="sp-main">${ico(emo(sp.n, EMO_SPOT, '📍'), 'sp-ico')}<a class="sp-name" href="${maps(sp.q)}" target="_blank" rel="noopener">${esc(sp.n)}</a></div>
                ${sp.warn ? `<p class="warn">${esc(sp.warn)}</p>` : ''}
                ${sp.k || sp.c || sp.r || (!sp.port && !isAirport(sp)) ? `<div class="sp-tags">${sp.k ? '<span class="badge kid">🧸 아이들이 좋아해요</span>' : ''}${sp.c ? '<span class="badge">👗 복장 규정</span>' : ''}${sp.r ? rDue(trip, tl, d.no, sp) : ''}
                ${!sp.port && !isAirport(sp) ? `<button class="sp-del" data-act="spot-hide" data-trip="${trip.id}" data-key="${esc(`${d.no}|${sp.n}`)}" aria-label="${esc(sp.n)} 일정에서 빼기">빼기</button>` : ''}</div>` : ''}${sp.x ? stationRow(sp) : ''}${ticketBox(trip, sp.n)}</div>
            </li>`;
          }).join('')}</ol>
          ${d.s.length ? eatBlock(trip, d, stops) : ''}
          ${dayShop(trip, d, d.no === days.length)}
          ${hotBox(trip, d)}
          ${couponBox(trip, d)}
        </li>`;
      }).join('')}</ol>`;
  }

  /* ── 예산: 실제 지출을 적으면 남은 돈이 바로 바뀜 ── */
  const CATS = [['food', '🍜', '식비'], ['move', '🚕', '교통'], ['ticket', '🎟', '입장료'], ['shop', '🛍', '쇼핑'], ['stay', '🏨', '숙소'], ['air', '✈', '항공·배'], ['etc', '📦', '기타']];
  const CAT = Object.fromEntries(CATS.map(([k, i, n]) => [k, `${i} ${n}`]));
  const SYM = { JPY: '¥', CNY: '元', HKD: 'HK$', TWD: 'NT$', VND: '₫', THB: '฿', PHP: '₱', MYR: 'RM', SGD: 'S$', KRW: '₩' };
  // 인터넷이 안 될 때 쓰는 대략 환율 (1단위 = 원)
  const FX_FALLBACK = { JPY: 9.3, CNY: 195, HKD: 180, TWD: 44, VND: 0.055, THB: 41, PHP: 24, MYR: 320, SGD: 1060 };
  const curOf = (trip) => ((COUNTRIES[E.course(trip.courseId).c].cur.match(/\(([A-Z]{3})\)/) || [])[1]) || 'KRW';
  const krwText = (n) => `${Math.round(n).toLocaleString('ko-KR')}원`;
  const curText = (amt, cur) => cur === 'KRW' ? krwText(amt) : `${SYM[cur] || cur}${Number(amt).toLocaleString('ko-KR', { maximumFractionDigits: 2 })}`;
  function rateOf(cur) {
    if (cur === 'KRW') return { r: 1, live: true };
    const fx = S.fx && S.fx.rates && S.fx.rates[cur];
    return fx ? { r: fx, live: true, at: S.fx.at } : { r: FX_FALLBACK[cur] || 1, live: false };
  }
  let fxBusy = false;
  async function maybeFx() {
    if (fxBusy || (S.fx && Date.now() - S.fx.at < 12 * 3600e3)) return;
    fxBusy = true;
    try {
      const r = await fetch('https://open.er-api.com/v6/latest/KRW');
      const j = await r.json();
      if (j.result !== 'success') throw new Error('fx');
      const rates = {};
      Object.keys(FX_FALLBACK).forEach((c) => { if (j.rates[c]) rates[c] = 1 / j.rates[c]; });
      S.fx = { at: Date.now(), rates }; save();
      if (/\/money$/.test(location.hash)) render();
    } catch (e) { /* 오프라인이면 마지막 환율이나 대략 환율로 계산 */ } finally { fxBusy = false; }
  }
  let spendCur = ''; // 입력 화폐 (현지 화폐 ↔ 원화)
  let spendCat = 'food';
  let budOpen = ''; // 예산 바꾸기 패널을 다시 그린 뒤에도 열어 두기
  function viewMoney(trip) {
    const b = E.budget(trip), cur = curOf(trip), useCur = spendCur || cur, rt = rateOf(cur);
    const list = (trip.spend || []).slice().sort((a, c) => c.on.localeCompare(a.on) || c.t - a.t);
    const st = E.settle(trip), nameOf = (id) => (trip.members.find((m) => m.id === id) || {}).name || '함께';
    const pct = Math.min(100, Math.round(b.pct * 100));
    const msg = b.level === 'over' ? `예산을 ${krwText(-b.left)} 넘었어요. 남은 날은 쇼핑·간식을 줄여 볼까요?`
      : b.level === 'warn' ? `예산의 ${Math.round(b.pct * 100)}%를 썼어요. 남은 날 계획을 한 번 살펴보세요.`
      : b.after ? '여행이 끝났어요. 아래에서 정산해 보세요.'
      : b.during ? `오늘은 ${krwText(Math.max(0, b.perDay - b.todaySpent))} 더 쓸 수 있어요.`
      : `여행 중엔 하루 ${krwText(b.perDay)}씩 쓸 수 있어요.`;
    const head = `<section class="bud bud-${b.level}" aria-label="예산 현황">
        <p class="bud-label">남은 예산</p>
        <p class="bud-left">${b.left < 0 ? '−' : ''}${krwText(Math.abs(b.left))}</p>
        <div class="bud-bar" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="예산 사용률 ${Math.round(b.pct * 100)}%"><span style="width:${pct}%"></span></div>
        <dl class="bud-nums"><div><dt>예산</dt><dd>${krwText(b.total)}</dd></div><div><dt>쓴 돈</dt><dd>${krwText(b.spent)}</dd></div>${b.daysLeft ? `<div><dt>${b.during ? '오늘 남은 돈' : '하루 예산'}</dt><dd>${krwText(b.during ? Math.max(0, b.perDay - b.todaySpent) : b.perDay)}</dd></div>` : ''}</dl>
        <p class="bud-msg"${b.level !== 'ok' ? ' role="status"' : ''}>${b.level === 'over' ? '⚠️ ' : b.level === 'warn' ? '⚠️ ' : ''}${esc(msg)}</p>
      </section>`;
    const form = `<section class="spend-add"><h2>지출 적기</h2>
      <form class="form spend-form" data-act="spend-add" data-trip="${trip.id}">
        <div class="amt-row">
          <label class="amt"><span class="sr-only">금액</span><input name="amt" type="number" inputmode="decimal" min="0" step="any" required placeholder="금액" aria-describedby="fx-note"></label>
          ${cur !== 'KRW' ? `<div class="seg-tabs cur-tabs" role="group" aria-label="화폐">
            <button type="button" aria-pressed="${useCur === cur}" data-act="spend-cur" data-v="${cur}">${SYM[cur] || cur} ${cur}</button>
            <button type="button" aria-pressed="${useCur === 'KRW'}" data-act="spend-cur" data-v="KRW">₩ 원</button></div>` : ''}
        </div>
        <fieldset class="cat-pick"><legend>어디에 썼어요?</legend><div class="chips">${CATS.map(([k, i, n]) => `<label class="tag"><input type="radio" name="cat" value="${k}" data-act="spend-cat" ${k === spendCat ? 'checked' : ''}><span>${i} ${n}</span></label>`).join('')}</div></fieldset>
        <div class="row2">
          <label>누가 냈어요?<select name="who"><option value="">함께 (나눠 냄)</option>${trip.members.filter((m) => m.type === 'adult' || m.type === 'senior').map((m) => `<option value="${m.id}">${esc(m.name)}</option>`).join('')}</select></label>
          <label>날짜<input name="on" type="date" value="${b.during ? E.today() : E.today() < trip.start ? E.today() : E.addDays(trip.start, trip.nights)}"></label>
        </div>
        <label>메모 <small>(선택)</small><input name="memo" maxlength="30" placeholder="예: 이치란 라멘"></label>
        <button class="btn primary wide" type="submit">적기</button>
        <p class="note" id="fx-note">${cur !== 'KRW' ? `환율 ${SYM[cur]}1 = ${rt.r.toLocaleString('ko-KR', { maximumFractionDigits: rt.r < 1 ? 4 : 1 })}원 · ${rt.live ? `${esc(new Date(rt.at || Date.now()).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' }))} 기준 (자동)` : '대략값 · 인터넷이 연결되면 최신 환율로 바꿔요'}. 적을 때의 환율로 원화가 고정돼요.` : '원화로 적어요.'}</p>
      </form></section>`;
    const cats = Object.entries(b.byCat).sort((a, c) => c[1] - a[1]);
    const top = cats.length ? cats[0][1] : 1;
    const breakdown = cats.length ? `<section class="bud-cats"><h2>어디에 많이 썼나</h2>
      <ul>${cats.map(([k, v]) => `<li><span class="bc-name">${esc(CAT[k] || k)}</span><span class="bc-bar" aria-hidden="true"><span style="width:${Math.max(3, Math.round(v / top * 100))}%"></span></span><span class="bc-val">${krwText(v)} <small>${Math.round(v / b.spent * 100)}%</small></span></li>`).join('')}</ul></section>` : '';
    const days = [...new Set(list.map((x) => x.on))];
    const log = list.length ? `<section class="spend-log"><h2>지출 내역 <small>${list.length}건</small></h2>
      ${days.map((d) => { const xs = list.filter((x) => x.on === d); return `<h3 class="region">${esc(E.label(d))} <small>${krwText(xs.reduce((a, x) => a + x.krw, 0))}</small></h3>
        <ul class="spends">${xs.map((x) => `<li><span class="sp-cat" aria-hidden="true">${(CAT[x.cat] || '📦').split(' ')[0]}</span>
          <span class="sp-main"><strong>${esc(x.memo || (CAT[x.cat] || '').split(' ')[1] || '지출')}</strong><small>${esc(nameOf(x.who))}${x.cur !== 'KRW' ? ` · ${esc(curText(x.amt, x.cur))}` : ''}</small></span>
          <span class="sp-krw">${krwText(x.krw)}</span>
          <button class="btn small ghost" data-act="spend-del" data-trip="${trip.id}" data-id="${x.id}" aria-label="${esc(x.memo || CAT[x.cat] || '지출')} ${krwText(x.krw)} 지우기">지우기</button></li>`).join('')}</ul>`; }).join('')}</section>`
      : `<p class="calm">아직 적은 지출이 없어요. 돈을 쓸 때마다 바로 적으면 남은 예산을 실시간으로 알려드려요.</p>`;
    const settle = st.moves.length || Object.keys(st.paid).length ? `<section class="settle"><h2>정산 <small>어른끼리 똑같이 나눈다면</small></h2>
      <p>1인당 <b>${krwText(st.share)}</b> · ${Object.entries(st.paid).map(([id, v]) => `${esc(nameOf(id))} ${krwText(v)} 냄`).join(' · ')}</p>
      ${st.moves.length ? `<ul class="moves">${st.moves.map((m) => `<li>${esc(nameOf(m.from))} → ${esc(nameOf(m.to))} <b>${krwText(m.krw)}</b></li>`).join('')}</ul>` : '<p class="note">이미 똑같이 냈어요. 보낼 돈이 없어요.</p>'}</section>` : '';
    const edit = `<details class="bud-edit"${budOpen === trip.id ? ' open' : ''}><summary>💰 예산 바꾸기</summary>
      <label>전체 예산 (만원)<input type="number" inputmode="numeric" min="1" step="1" data-act="budget" data-trip="${trip.id}" value="${Math.round(b.total / 1e4)}"></label>
      <p class="note">처음 값은 ${E.byShip(trip) ? '배' : '항공'}+숙소 예상 최댓값에 1인 하루 7만원(식비·교통·입장료)을 더한 금액이에요. 이미 결제한 항공·숙소도 "적기"로 넣어 두면 남은 돈이 정확해져요.</p></details>`;
    return head + form + breakdown + log + settle + edit + `<h2 class="sec-title">예상 경비 · 예약</h2>` + bookCard(trip, { section: true }) + costBlock(trip);
  }
  function viewPack(trip) {
    const groups = E.packing(trip), p = trip.packed || {};
    const total = groups.reduce((n, g) => n + g.items.length, 0), got = groups.reduce((n, g) => n + g.items.filter((i) => p[i.id]).length, 0);
    const doorDone = trip.door || {};
    return `<section class="door"><h2>🚪 집 나서기 전 문 앞 체크</h2>
        <div class="door-row">${E.doorOf(trip).map((n) => `<label class="door-item${doorDone[n] ? ' on' : ''}"><input type="checkbox" data-act="door" data-trip="${trip.id}" data-name="${esc(n)}" ${doorDone[n] ? 'checked' : ''}><span><b class="de" aria-hidden="true">${DOOR_EMO[n] || '✅'}</b> ${esc(n)}</span></label>`).join('')}</div></section>
      <div class="progress" role="progressbar" aria-valuenow="${got}" aria-valuemin="0" aria-valuemax="${total}" aria-label="짐 싸기 진행률"><span style="width:${Math.round(got / total * 100)}%"></span><em>🧳 ${got}/${total} 챙김${got === total && total ? ' · 다 챙겼어요 🎉' : ''}</em></div>
      ${bagRules(trip)}
      ${groups.map((g) => `<section class="pack"><h2>${ico(g.who ? WHO_EMO(g.who) : emo(g.title, EMO_GROUP, '🎒'), 'h-ico')}${esc(g.title)}</h2><ul>${g.items.map((i) => `<li><label class="check"><input type="checkbox" data-act="pack" data-trip="${trip.id}" data-item="${esc(i.id)}" ${p[i.id] ? 'checked' : ''}><span class="box" aria-hidden="true"></span>${ico(emo(i.n, EMO_PACK, '📦'))}<span class="t-title">${esc(i.n)}</span></label></li>`).join('')}</ul></section>`).join('')}`;
  }

  /* 🚫 가방에 넣으면 안 되는 것 (확인 체크) + 🧳 짐싸기 요령 */
  function bagRules(trip) {
    const k = COUNTRIES[E.course(trip.courseId).c], ship = E.byShip(trip), cr = E.crew(trip.members), ok = trip.nogo || {};
    const groups = [BAG_RULES.hand, BAG_RULES.check, BAG_RULES.none].map((g) => ({ h: g.h, items: g.items.slice() }));
    if (cr.infant) groups[0].items.push(BAG_RULES.baby);
    if (ship) groups[2].items.push(BAG_RULES.ship);
    if (k.ban && k.ban.length) groups.push({ h: `${k.name}에 가져가면 안 돼요`, items: k.ban.map((t, i) => [`ban${i}`, t, '']) });
    const all = groups.flatMap((g) => g.items), n = all.filter(([id]) => ok[id]).length, done = n === all.length;
    const row = ([id, t, why]) => `<li><label class="check"><input type="checkbox" data-act="nogo" data-trip="${trip.id}" data-item="${id}" ${ok[id] ? 'checked' : ''}><span class="box" aria-hidden="true"></span><span class="t-body"><span class="t-title">${esc(t)}</span>${why ? `<span class="t-when">${esc(why)}</span>` : ''}</span></label></li>`;
    return `<details class="nogo"${done ? '' : ' open'}><summary>🚫 가방에 넣으면 안 되는 것 <small>${done ? '다 확인했어요' : `${n}/${all.length} 확인`}</small></summary>
        <p class="note">짐을 싸면서 확인했으면 체크하세요. 항공 보안 규정은 바뀔 수 있어요. 탑승 전 항공사 공지를 한 번 더 보세요.</p>
        ${groups.map((g) => `<h3 class="nogo-h">${esc(g.h)}</h3><ul class="tasks nogo-list">${g.items.map(row).join('')}</ul>`).join('')}
      </details>
      <details class="pack-tips"><summary>🧳 짐 싸는 요령 <small>${PACK_TIPS.length}가지</small></summary>
        <ol class="tips">${PACK_TIPS.map(([e, t, d]) => `<li><span class="tip-e" aria-hidden="true">${e}</span><span><b>${esc(t)}</b><small>${esc(d)}</small></span></li>`).join('')}</ol>
      </details>`;
  }

  function viewMemo(trip) {
    const m = trip.memo || {};
    const field = (k, label, ph, area) => `<label>${label}${area ? `<textarea data-act="memo" data-trip="${trip.id}" data-key="${k}" rows="3" placeholder="${ph}">${esc(m[k] || '')}</textarea>` : `<input data-act="memo" data-trip="${trip.id}" data-key="${k}" value="${esc(m[k] || '')}" placeholder="${ph}">`}</label>`;
    return `<p class="lead">예약한 내용을 적어두면 비행기 모드에서도 볼 수 있어요.</p>
      <form class="form" onsubmit="return false">
        ${field('flightOut', '가는 비행기', '예: 7C1302 · 09:10 출발 · 예약번호 ABC123')}
        ${field('flightIn', '오는 비행기', '예: 7C1301 · 13:40 출발')}
        ${field('hotel', '숙소 이름', '예: 호텔 이름')}
        ${field('hotelAddr', '숙소 주소 (현지어)', '택시 기사에게 보여줄 주소를 붙여 넣으세요', true)}
        ${field('emergency', '비상 연락처', '영사콜센터 +82-2-3210-0404 · 보험사 긴급번호', true)}
        ${field('note', '기타 메모', '', true)}
      </form>`;
  }

  /* ── 가족 / 설정 ── */
  function viewSettings() {
    const perm = 'Notification' in window ? Notification.permission : 'unsupported';
    return `<header class="top sub"><a class="icon-link" href="#/" aria-label="홈으로">←</a><h1>설정</h1><a class="home-btn" href="#/" aria-label="맨 처음 화면으로">🏠<span class="hb-t"> 처음으로</span></a></header>
      <main class="settings">
        <section><h2>알림 강도</h2><p class="lead">할 일을 끝낼 때까지 다시 알려주는 간격이에요. 출발 7일 전부터는 두 배로 자주 알려요.</p>
          <div class="seg" role="radiogroup">${Object.entries(INTENSITY).map(([k, [n, d]]) => `<label class="tag"><input type="radio" name="int" data-act="intensity" value="${k}" ${S.settings.intensity === k ? 'checked' : ''}><span>${n}<small>${d}</small></span></label>`).join('')}</div>
          ${perm === 'granted' ? '<p class="note">알림이 켜져 있어요.</p>' : perm === 'denied' ? '<p class="note">브라우저 설정에서 알림이 막혀 있어요. 사이트 설정에서 알림을 허용해 주세요.</p>' : perm === 'unsupported' ? '<p class="note">이 브라우저는 알림을 지원하지 않아요. 여행 화면의 "캘린더에 할 일 넣기"를 써 주세요.</p>' : '<button class="btn primary" data-act="notif">알림 켜기</button>'}
          <p class="note">아이폰은 Safari에서 "홈 화면에 추가"한 뒤에 알림을 켤 수 있어요.</p></section>
        <section><h2>저장된 가족</h2>
          ${S.family.length ? `<ul class="members">${S.family.map((m) => memEdit && memEdit.scope === 'fam' && memEdit.id === m.id ? `<li class="mem-editing">${memberForm({ act: 'mem-save', attr: ` data-scope="fam" data-id="${m.id}"`, legend: `${m.name} 고치기`, submit: '고친 내용 저장', m, keep: false, cancel: 'mem-cancel' })}</li>` : memberLine(m, 'fam-remove', { edit: 'fam' })).join('')}</ul>${S.trips.length ? `<p class="note">여행마다 함께 가는 가족은 각 여행의 "👨‍👩‍👧 가족 다시 설정"에서 바꿔요.</p>` : ''}` : '<p class="note">여행을 만들 때 추가한 가족이 여기에 저장돼요.</p>'}</section>
        <section><h2>데이터</h2><p class="note">모든 정보는 이 기기 안에만 저장돼요. 서버로 보내지 않아요.</p>
          <button class="btn ghost" data-act="reset">모든 데이터 지우기</button></section>
      </main>`;
  }

  /* ── 라우팅 ── */
  let dateOpen = ''; // 날짜 바꾸기 패널을 다시 그린 뒤에도 열어 두기
  let flipOnce = true; // 보드 플립은 화면이 바뀔 때 한 번만
  function render() {
    const h = location.hash.replace(/^#\/?/, '').split('/');
    let html = '';
    if (h[0] === 'new') html = viewNew();
    else if (h[0] === 'trip' && h[2] === 'family') html = viewFamily(h[1]);
    else if (h[0] === 'trip') html = viewTrip(h[1], h[2] || 'tasks');
    else if (h[0] === 'settings') html = viewSettings();
    else if (h[0] === 'join') html = viewJoin(h.slice(1).join('/'));
    else if (h[0] === 'explore') html = viewExplore(h[1]);
    else if (h[0] === 'intro' || (!S.settings.introSeen && !S.trips.length && !h[0])) html = viewIntro();
    else html = viewHome();
    // 다시 그려도 키보드 포커스가 맨 위로 튀지 않게, 같은 버튼을 찾아 포커스를 돌려준다
    const ae = document.activeElement, keep = ae && ae !== document.body && app.contains(ae)
      ? ae.tagName.toLowerCase() + [...ae.attributes].filter((a) => a.name.startsWith('data-') || a.name === 'name' || a.name === 'id').map((a) => `[${a.name}="${CSS.escape(a.value)}"]`).join('') : '';
    app.innerHTML = html;
    if (keep) { const el = app.querySelector(keep); if (el && !el.disabled) el.focus({ preventScroll: true }); }
    flipOnce = false;
    if (h[0] === 'trip') maybeWeather(tripOf(h[1]));
    if (h[0] === 'trip' && h[2] === 'money') maybeFx();
    if (h[0] === 'explore') { const cur = document.querySelector('.x-tabs [aria-current]'); if (cur) cur.scrollIntoView({ inline: 'center', block: 'nearest' }); }
    const h1 = app.querySelector('h1');
    const name = h1 ? h1.textContent.replace(/\s+/g, ' ').trim() : '';
    document.title = name && name !== '챙겨줘 트립' ? `${name} · 챙겨줘 트립` : '챙겨줘 트립 — 아이 동반 여행 플래너';
  }
  // 화면이 바뀌면 새 화면 제목으로 포커스를 옮겨 스크린리더가 바뀐 걸 알게 한다
  function focusHeading() {
    const h1 = app.querySelector('main h1, h1');
    if (!h1) return;
    h1.setAttribute('tabindex', '-1');
    h1.focus({ preventScroll: true });
  }
  window.addEventListener('hashchange', () => { flipOnce = true; QC = {}; FD = null; memEdit = null; render(); window.scrollTo(0, 0); focusHeading(); });

  /* ── 동작 ── */
  function setTask(tripId, taskId, patch) {
    const trip = tripOf(tripId); if (!trip) return;
    trip.state = trip.state || {};
    trip.state[taskId] = { ...(trip.state[taskId] || {}), ...patch };
    save();
  }

  app.addEventListener('submit', (e) => {
    const pf = e.target.closest('[data-form="paste"]');
    if (pf) { e.preventDefault(); if (!W) W = newW(); const text = pf.querySelector('textarea').value.trim();
      if (text.length < 6) { toast('예약 내용을 붙여 넣어 주세요.'); return; }
      const { r, got } = applyBooking(text); W.popen = true;
      if (r.courseId) { W.ptext = ''; W.pmsg = ''; W.step = 3; render(); window.scrollTo(0, 0); toast(`${got.join(' · ')}(으)로 채웠어요. 틀린 곳은 고쳐 주세요.`); return; }
      W.ptext = text; W.pmsg = got.length ? `✅ <b>${esc(got.join(' · '))}</b>까지 읽었어요. 가는 곳은 못 찾았어요 — 아래 순위에서 코스만 골라 주세요.` : '⚠️ 날짜·인원·가는 곳을 못 찾았어요. 도시 이름과 날짜(예: 2027.01.20)가 들어 있는지 봐 주세요.';
      render(); const m = document.querySelector('.paste-msg'); if (m) m.scrollIntoView({ block: 'center' }); return; }
    const f = e.target.closest('.kw-form'); if (!f) return; e.preventDefault();
    const inp = f.querySelector('.kw-input'), { ids, temp } = kwMatch(inp.value);
    if (!ids.length && !temp) { toast('키워드를 못 찾았어요. 예: 조용한, 숨겨진, 엄마랑, 부모님, 온천, 바다, 가성비'); inp.focus(); return; }
    const home = inp.id === 'home-kw';
    if (home || !W) W = newW();
    W.styles = [...new Set([...(W.styles || []), ...ids])]; if (temp) W.temp = temp; rankSort = 'fit';
    const names = [...ids.map((id) => STYLES.find((x) => x.id === id).n), ...(temp ? [temp === 'warm' ? '따뜻한 나라' : '시원한 나라'] : [])];
    toast(`🎯 ${names.join(' · ')} — 맞는 코스부터 보여드려요.`);
    if (home) { location.hash = '#/new'; } else { render(); const t = document.querySelector('.top10'); if (t) t.scrollIntoView(); }
  });
  app.addEventListener('toggle', (e) => { const c = e.target.classList; if (!W || !c || !c.contains('quick')) return; if (c.contains('paste')) W.popen = e.target.open; else if (c.contains('wish')) W.wopen = e.target.open; else if (c.contains('budget-fit')) W.bopen = e.target.open; else W.qopen = e.target.open; }, true);
  app.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b || b.tagName === 'INPUT' || b.tagName === 'SELECT' || b.tagName === 'FORM' || b.tagName === 'TEXTAREA') return;
    const a = b.dataset.act;
    if (a === 'nav') { const t = tripOf(b.dataset.trip); if (t) { e.preventDefault(); openNav(b.dataset.app, depInfo(t).spot); } return; }
    if (a === 'dep-term') { const t = tripOf(b.dataset.trip); t.term = b.dataset.v; depOpen = t.id; save(); render(); return; }
    if (a === 'spend-cur') { spendCur = b.dataset.v; const v = app.querySelector('.spend-form [name=amt]').value; render(); const n = app.querySelector('.spend-form [name=amt]'); if (n) n.value = v; }
    if (a === 'spend-del') {
      const t = tripOf(b.dataset.trip), x = (t.spend || []).find((y) => y.id === b.dataset.id);
      if (!x || !confirm(`${x.memo || CAT[x.cat]} ${krwText(x.krw)}을(를) 지울까요?`)) return;
      t.spend = t.spend.filter((y) => y.id !== x.id); save(); render(); toast('지웠어요.');
    }
    if (a === 'pick-country') { W.c = b.dataset.id; W.courseId = ''; W.step = 2; render(); }
    if (a === 'w-scope') { if (W.scope === b.dataset.v) return; W.scope = b.dataset.v; W.c = W.scope === 'kr' ? 'kr' : ''; W.courseId = ''; W.temp = W.scope === 'kr' ? '' : W.temp; if (W.budget && !BUDGETS[W.scope].includes(W.budget)) W.budget = W.scope === 'kr' ? 100 : 300; render(); const nb = document.querySelector(`[data-act="w-scope"][data-v="${W.scope}"]`); if (nb) nb.focus(); return; }
    if (a === 'hh-tab') { hhTab = b.dataset.v; render(); const nb = document.querySelector(`[data-act="hh-tab"][data-v="${hhTab}"]`); if (nb) nb.focus(); return; }
    if (a === 'b-pax' || a === 'b-amt') { if (a === 'b-pax') W.bpax = b.dataset.v; else W.budget = W.budget === Number(b.dataset.v) ? 0 : Number(b.dataset.v); W.bopen = true; render(); const nb = document.querySelector(`[data-act="${a}"][data-v="${b.dataset.v}"]`); if (nb) nb.focus(); return; }
    if (a === 'pick-budget') { const c = E.course(b.dataset.id); W.c = c.c; W.courseId = c.id; W.nights = Number(b.dataset.n); W.mode = b.dataset.m || 'air'; const cnt = {}; W.members = paxTypes(W.bpax || '4').map((type) => { const nm = type === 'adult' ? '어른' : '아이'; cnt[nm] = (cnt[nm] || 0) + 1; return { id: uid(), name: `${nm} ${cnt[nm]}`, type, sex: '', age: type === 'child' ? 7 : null, passport: '', tags: [], allergy: '' }; }); W.step = 3; render(); window.scrollTo(0, 0); toast(`${W.budget}만원 예산·${W.members.length}명으로 채웠어요. 가족 단계에서 이름·나이를 바꿀 수 있어요.`); return; }
    if (a === 'go-budget') { W = newW(); W.scope = b.dataset.s; if (W.scope === 'kr') W.c = 'kr'; W.budget = Number(b.dataset.v); W.bpax = b.dataset.p; location.hash = '#/new'; if (location.hash === '#/new') render(); setTimeout(() => { const q = document.querySelector('.budget-fit'); if (q) q.scrollIntoView({ block: 'start' }); }, 60); return; }
    if (a === 'go-paste') { W = newW(); W.popen = true; location.hash = '#/new'; if (location.hash === '#/new') render(); setTimeout(() => { const q = document.querySelector('.quick.paste'); if (q) { q.scrollIntoView({ block: 'start' }); const f = q.querySelector('textarea'); if (f) f.focus(); } }, 60); return; }
    if (a === 'go-scope') { W = newW(); W.scope = b.dataset.v; if (W.scope === 'kr') W.c = 'kr'; location.hash = '#/new'; if (location.hash === '#/new') render(); window.scrollTo(0, 0); return; }
    if (a === 'start-course') { const c = E.course(b.dataset.id); W = newW(); W.scope = isDom(c) ? 'kr' : 'intl'; W.c = c.c; W.courseId = c.id; W.nights = c.nights; W.step = 3; location.hash = '#/new'; }
    if (a === 'route') {
      const trip = tripOf(b.dataset.trip), c = E.course(trip.courseId), d = E.itinerary(trip).find((x) => x.no === Number(b.dataset.day));
      const slot = b.nextElementSibling;
      if (!window.TripRoute) { toast('지도를 불러오지 못했어요. 새로고침해 주세요.'); return; }
      window.TripRoute.show(slot, dayStops(trip, d).stops, [c.lat, c.lon]);
    }
    if (a === 'w-party') { W.party = W.party || []; const k = b.dataset.id; W.party = W.party.includes(k) ? W.party.filter((x) => x !== k) : [...W.party, k]; render(); }
    if (a === 'trip-party') { const t = tripOf(b.dataset.trip), cur = partyOf(t), k = b.dataset.id; t.party = cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]; save(); render(); }
    if (a === 'w-mode') { const st = $('#w-start'); if (st && st.value) W.start = st.value; if ($('#w-from')) W.from = $('#w-from').value; W.mode = b.dataset.v; render(); }
    if (a === 'shop-sort') { const t = tripOf(b.dataset.trip); t.shopSort = b.dataset.v; save(); shopOpen = true; render(); const nb = document.querySelector(`[data-act="shop-sort"][data-v="${t.shopSort}"]`); if (nb) nb.focus(); return; }
    if (a === 'cpn-add') {
      const t = tripOf(b.dataset.trip), day = Number(b.dataset.day), n = ($(`#cpn-n-${day}`).value || '').trim();
      if (!n) { toast('쿠폰 이름을 적어 주세요.'); $(`#cpn-n-${day}`).focus(); return; }
      t.cpn = t.cpn || {}; t.cpn.mine = t.cpn.mine || [];
      t.cpn.mine.push({ id: uid(), day, n, memo: ($(`#cpn-m-${day}`).value || '').trim(), until: $(`#cpn-u-${day}`).value || '', used: false });
      save(); cpnOpen = day; render(); toast(`${day}일차에 "${n}" 쿠폰을 저장했어요.`); const f = $(`#cpn-n-${day}`); if (f) f.focus(); return; }
    if (a === 'cpn-del') {
      const t = tripOf(b.dataset.trip), day = Number(b.dataset.day); t.cpn.mine = (t.cpn.mine || []).filter((x) => x.id !== b.dataset.id);
      save(); cpnOpen = day; render(); toast('쿠폰을 지웠어요.'); const f = $(`#cpn-n-${day}`); if (f) f.focus(); return; }
    if (a === 'rank-sort') { rankSort = b.dataset.v; render(); const nb = document.querySelector(`[data-act="rank-sort"][data-v="${rankSort}"]`); if (nb) nb.focus(); }
    if (a === 'w-style') { const v = b.dataset.v; W.styles = W.styles.includes(v) ? W.styles.filter((x) => x !== v) : [...W.styles, v]; if (W.styles.length && rankSort === 'pop') rankSort = 'fit'; render(); const nb = document.querySelector(`[data-act="w-style"][data-v="${v}"]`); if (nb) nb.focus(); }
    if (a === 'go-theme') { W = newW(); W.styles = [b.dataset.v]; rankSort = 'fit'; location.hash = '#/new'; if (location.hash === '#/new') render(); window.scrollTo(0, 0); return; }
    if (a === 'go-quick') { W = newW(); W.qopen = true; if (location.hash === '#/new') render(); else location.hash = '#/new'; setTimeout(() => { const q = document.querySelector('.quick.qk'); if (q) { q.scrollIntoView(); const f = q.querySelector('[aria-pressed="true"]'); if (f) f.focus(); } }, 60); return; }
    if (a === 'q-lead') { W.qlead = b.dataset.v; W.qopen = true; render(); const nb = document.querySelector(`[data-act="q-lead"][data-v="${W.qlead}"]`); if (nb) nb.focus(); return; }
    if (a === 'pick-quick') { const q = QUICK.find((x) => x.id === b.dataset.id); W.c = E.course(q.id).c; W.courseId = q.id; W.nights = q.n; W.start = E.addDays(E.today(), qLeadDays(W.qlead)); W.quick = true; W.step = 3; render(); window.scrollTo(0, 0); return; }
    if (a === 'w-temp') { W.temp = b.dataset.v; render(); const nb = document.querySelector(`[data-act="w-temp"][data-v="${W.temp}"]`); if (nb) nb.focus(); }
    if (a === 'pick-ranked') { W.c = E.course(b.dataset.id).c; W.courseId = b.dataset.id; W.nights = W.pnights || E.course(W.courseId).nights; W.step = 3; render(); window.scrollTo(0, 0); }
    if (a === 'pick-course') { W.courseId = b.dataset.id; W.nights = W.pnights || E.course(W.courseId).nights; W.step = 3; render(); }
    if (a === 'trip-from') { const t = tripOf(b.dataset.trip); if (t.from === b.dataset.v) return; t.from = b.dataset.v; save(); render(); const tc = E.course(t.courseId), ap = fromList(tc).find(([c]) => c === t.from); toast(byTrain(tc) ? `${ap[1]} 출발로 바꿨어요. 승차권 링크·출발 길안내를 다시 맞췄어요.` : `${ap[1].replace(/\(.*\)/, '')}(${ap[0]}) 출발로 바꿨어요. 항공권 검색·출발 길안내·경비를 다시 맞췄어요.`); const nb = document.querySelector(`[data-act="trip-from"][data-v="${t.from}"]`); if (nb) nb.focus(); return; }
    if (a === 'hotel-sort') { const t = tripOf(b.dataset.trip); t.hsort = b.dataset.v; save(); render(); const nb = document.querySelector(`[data-act="hotel-sort"][data-v="${t.hsort}"]`); if (nb) nb.focus(); return; }
    if (a === 'pick-hotel') { const t = tripOf(b.dataset.trip); t.hotel = t.hotel === b.dataset.v ? '' : b.dataset.v; save(); render(); const co = E.cost(t); toast(t.hotel ? `우리 숙소로 정했어요: ${t.hotel}. 숙소 ${won(co.hotel)}, 전체 약 ${wonRange(co.total)}이에요.` : '숙소 선택을 풀었어요. 가장 싼 숙소 기준으로 계산해요.'); const nb = document.querySelector(`[data-act="pick-hotel"][data-v="${CSS.escape(b.dataset.v)}"]`); if (nb) nb.focus(); return; }
    if (a === 'nights') { W.nights = Math.min(14, Math.max(1, W.nights + Number(b.dataset.d))); render(); }
    if (a === 'w-back') { W.step--; render(); }
    if (a === 'w-next') {
      if (W.step === 3) { const s = $('#w-start').value; if (!s) { toast('출발일을 골라 주세요.'); return; } W.start = s; if ($('#w-from')) W.from = $('#w-from').value; }
      W.step++; render(); window.scrollTo(0, 0);
    }
    if (a === 'w-add-saved') { const f = S.family.find((x) => x.id === b.dataset.id); if (f) W.members.push({ ...f }); render(); }
    if (a === 'w-remove') { W.members = W.members.filter((m) => m.id !== b.dataset.id); render(); }
    if (a === 'w-create') {
      const trip = { id: uid(), courseId: W.courseId, start: W.start, nights: W.nights, from: W.from, mode: FERRY[W.courseId] || E.DRIVE[W.courseId] ? W.mode : 'air', members: W.members, party: W.party || [], styles: W.styles || [], ...(W.budget ? { budget: W.budget * 1e4 } : {}), state: {}, packed: {}, memo: {}, created: Date.now(), ...(W.hotel ? { hotel: W.hotel } : {}) };
      S.trips.push(trip); save(); W = null;
      location.hash = `#/trip/${trip.id}/tasks`;
      toast('여행을 만들었어요. 오늘 할 일부터 보여드릴게요.');
    }
    if (a === 'snooze') {
      const trip = tripOf(b.dataset.trip), st = (trip.state || {})[b.dataset.task] || {};
      setTask(b.dataset.trip, b.dataset.task, { snooze: (st.snooze || 0) + 1, last: Date.now() });
      toast(`${INTENSITY[S.settings.intensity][1]} 다시 알려드릴게요.`); render();
    }
    if (a === 'notif') askNotif();
    if (a === 'ics') downloadICS(tripOf(b.dataset.trip));
    if (a === 'nu-done') { const id = b.dataset.task; setTask(b.dataset.trip, id, { done: true, doneAt: Date.now() }); render(); toast('하나 끝냈어요. 다음 일을 보여드릴게요.', { label: '되돌리기', fn: () => { setTask(b.dataset.trip, id, { done: false }); render(); } }); return; }
    if (a === 'of') { OF[b.dataset.trip] = b.dataset.v; render(); const c = document.querySelector(`.of-chip[data-v="${b.dataset.v}"]`); if (c) c.focus(); return; }
    if (a === 'split') {
      const trip = tripOf(b.dataset.trip), put = splitOwners(trip); if (!put.length) { toast('나눌 일이 없어요. 이미 모두 담당이 있어요.'); return; }
      trip.state = trip.state || {}; put.forEach(([id, m]) => { trip.state[id] = { ...(trip.state[id] || {}), owner: m, auto: true }; }); save(); render();
      toast(`${put.length}개를 나눠 제안했어요.`, { label: '되돌리기', fn: () => { put.forEach(([id]) => { if (trip.state[id] && trip.state[id].auto) { delete trip.state[id].owner; delete trip.state[id].auto; } }); save(); render(); } }); return; }
    if (a === 'again') {
      const o = tripOf(b.dataset.trip); if (!o) return; const c = E.course(o.courseId);
      W = newW(); W.scope = isDom(c) ? 'kr' : 'intl'; W.c = c.c; W.courseId = c.id; W.nights = o.nights; W.from = o.from; W.mode = o.mode;
      W.members = o.members.map((m) => ({ ...m, id: uid(), tags: (m.tags || []).slice() })); W.party = (o.party || []).slice(); W.styles = (o.styles || []).slice();
      if (o.budget) W.budget = Math.round(o.budget / 1e4); if (o.hotel) W.hotel = o.hotel;
      let d = o.start; const min = E.addDays(E.today(), 30); for (let i = 0; i < 6 && d < min; i++) d = `${Number(d.slice(0, 4)) + 1}${d.slice(4)}`; if (d < min) d = E.addDays(E.today(), 60); W.start = d;
      W.step = 3; location.hash = '#/new'; if (location.hash === '#/new') render(); window.scrollTo(0, 0);
      toast(`${c.name} 여행을 그대로 가져왔어요. 새 출발일을 고르세요. 아이 나이·여권 만료일은 4단계에서 확인해 주세요.`); return; }
    if (a === 'send-trip') { sendTrip(tripOf(b.dataset.trip)); return; }
    if (a === 'join-save') { const t = tripFromShare(b64d(b.dataset.d)); if (!t) return; const mine = S.trips.find((x) => (x.sid || x.id) === t.sid);
      if (mine) { mine.state = mine.state || {}; let n = 0; Object.keys(t.state).forEach((k) => { const sv = t.state[k], mm = sv.owner ? mine.members.find((m) => m.name === (t.members.find((x) => x.id === sv.owner) || {}).name && (m.type === 'adult' || m.type === 'senior')) : null; if (mm && !(mine.state[k] && mine.state[k].owner)) mine.state[k] = { ...(mine.state[k] || {}), owner: mm.id }; if (sv.done && !(mine.state[k] && mine.state[k].done)) { mine.state[k] = { ...(mine.state[k] || {}), done: true, doneAt: Date.now() }; n++; } }); save(); location.hash = `#/trip/${mine.id}/tasks`; toast(n ? `끝낸 일 ${n}개를 합쳤어요.` : '이미 같은 상태예요.'); }
      else { S.trips.push(t); S.settings.introSeen = true; save(); location.hash = `#/trip/${t.id}/tasks`; toast('여행을 담았어요. 남은 할 일부터 보여드릴게요.'); }
      return; }
    if (a === 'delete-trip') {
      const i = S.trips.findIndex((t) => t.id === b.dataset.trip); if (i < 0) return;
      const t = S.trips[i], name = E.course(t.courseId).name;
      if (!confirm(`"${name}" (${E.label(t.start)} 출발) 여행을 지울까요?\n할 일·일정·예산·메모가 함께 지워져요.`)) return;
      S.trips.splice(i, 1); save();
      if (location.hash === '#/' || location.hash === '') render(); else location.hash = '#/';
      toast(`"${name}" 여행을 지웠어요.`, { label: '되돌리기', fn: () => { if (!tripOf(t.id)) { S.trips.splice(Math.min(i, S.trips.length), 0, t); save(); render(); toast('여행을 되살렸어요.'); } } });
    }
    if (a === 'spot-hide') {
      const t = tripOf(b.dataset.trip), k = b.dataset.key; t.hidden = (t.hidden || []).filter((x) => x !== k).concat(k); save(); render();
      toast(`${k.split('|')[1]}을(를) 일정에서 뺐어요.`, { label: '되돌리기', fn: () => { t.hidden = (t.hidden || []).filter((x) => x !== k); save(); render(); } });
    }
    if (a === 'spot-restore') {
      const t = tripOf(b.dataset.trip), pre = `${b.dataset.day}|`, n = (t.hidden || []).filter((x) => x.startsWith(pre)).length;
      t.hidden = (t.hidden || []).filter((x) => !x.startsWith(pre)); save(); render(); toast(`${b.dataset.day}일차에 뺀 곳 ${n}개를 되돌렸어요.`);
    }
    if (a === 'qc') { const k = b.dataset.k; QC[k] = Math.max(0, Math.min(20, (QC[k] || 0) + Number(b.dataset.d))); render(); }
    if (a === 'qc-apply') {
      const trip = b.dataset.trip ? tripOf(b.dataset.trip) : null, draft = b.dataset.draft && FD, list = draft ? FD.members : trip ? trip.members : W.members;
      const add = qcMembers(list); if (!add.length) return;
      list.push(...add); QC = {}; if (trip && !draft) save(); render();
      toast(`${add.length}명을 추가했어요.${draft ? ' "이 가족으로 바꾸기"를 누르면 적용돼요.' : trip ? ' 할 일·준비물·경비를 다시 짰어요.' : ''}`);
    }
    if (a === 'trip-remove-member') {
      const trip = tripOf(b.dataset.trip);
      if (trip.members.length <= 1) { toast('가족이 최소 1명은 있어야 해요.'); return; }
      trip.members = trip.members.filter((m) => m.id !== b.dataset.id); save(); render(); toast('빼고 할 일·준비물을 다시 짰어요.');
    }
    if (a === 'fam-remove') { S.family = S.family.filter((m) => m.id !== b.dataset.id); if (memEdit && memEdit.id === b.dataset.id) memEdit = null; save(); render(); toast('저장된 가족에서 뺐어요.'); }
    if (a === 'mem-edit') { memEdit = { scope: b.dataset.scope, id: b.dataset.id }; render(); const f = app.querySelector('.mem-editing [name=name]'); if (f) f.focus(); }
    if (a === 'mem-cancel') { memEdit = null; render(); }
    if (a === 'fam-remove-member') {
      const trip = tripOf(b.dataset.trip), draft = FD && FD.tripId === trip.id;
      if (draft) { FD.members = FD.members.filter((m) => m.id !== b.dataset.id); render(); return; }
      if (trip.members.length <= 1) { toast('가족이 최소 1명은 있어야 해요. 바꾸려면 "처음부터 다시 넣기"를 눌러 주세요.'); return; }
      const m = trip.members.find((x) => x.id === b.dataset.id);
      trip.members = trip.members.filter((x) => x.id !== b.dataset.id); save(); render(); toast(`${m ? m.name : ''}을(를) 빼고 할 일·준비물·경비를 다시 짰어요.`);
    }
    if (a === 'fam-add-saved') {
      const trip = tripOf(b.dataset.trip), f = S.family.find((x) => x.id === b.dataset.id); if (!f) return;
      const draft = b.dataset.draft && FD; (draft ? FD.members : trip.members).push({ ...f });
      if (!draft) save(); render(); toast(`${f.name}을(를) 넣었어요.`);
    }
    if (a === 'fam-restart') {
      FD = { tripId: b.dataset.trip, members: [] }; memEdit = null; QC = {}; render();
      const h = app.querySelector('.fam-draft'); if (h) h.scrollIntoView({ block: 'start' });
    }
    if (a === 'fam-cancel') { FD = null; QC = {}; render(); toast('지금 가족을 그대로 뒀어요.'); }
    if (a === 'fam-apply') {
      const trip = tripOf(b.dataset.trip); if (!FD || !FD.members.length) return;
      if (!confirm(`가족을 ${FD.members.length}명으로 바꿀까요? 할 일·준비물·경비가 새 가족에 맞게 다시 짜여요. (끝낸 할 일과 적은 지출은 그대로 남아요)`)) return;
      trip.members = FD.members; FD = null; QC = {}; save(); render();
      toast(`가족을 ${trip.members.length}명${sexCount(trip.members)}으로 바꿨어요. 할 일·준비물·경비를 다시 짰어요.`);
    }
    if (a === 'fam-keep') { const trip = tripOf(b.dataset.trip); keepFamily(trip.members); save(); render(); toast(`${trip.members.length}명을 다음 여행용으로 저장했어요.`); }
    if (a === 'intro-start') { S.settings.introSeen = true; save(); location.hash = b.dataset.to === 'explore' ? '#/explore/' : '#/new'; }
    if (a === 'reset') { if (confirm('모든 여행과 가족 정보가 지워져요. 지울까요?')) { S = { trips: [], family: [], settings: { intensity: 'normal' } }; save(); location.hash = '#/'; render(); } }
  });

  app.addEventListener('change', (e) => {
    const el = e.target, a = el.dataset.act; if (!a) return;
    if (a === 'spend-cat') { spendCat = el.value; return; }
    if (a === 'w-month') { // 고른 달의 15일로 출발일을 옮겨요 (이미 지났으면 내년)
      const mo = Number(el.value);
      if (monthOf(W.start) !== mo) { const t = E.today(); let y = Number(t.slice(0, 4)); let d = `${y}-${String(mo + 1).padStart(2, '0')}-15`; if (E.diff(E.addDays(t, 7), d) < 0) d = `${y + 1}-${String(mo + 1).padStart(2, '0')}-15`; W.start = d; }
      render(); const f = $('#w-month'); if (f) f.focus(); return; }
    if (a === 'w-from') { const st = $('#w-start'); if (st && st.value) W.start = st.value; W.from = el.value; render(); const f = $('#w-from'); if (f) f.focus(); return; }
    if (a === 'dep-time') { const t = tripOf(el.dataset.trip); t.depTime = el.value; depOpen = t.id; save(); render(); const i = depInfo(t); if (i.arrive) toast(`${i.arrive}까지 ${i.ship ? '터미널' : i.train ? '역' : '공항'}에 도착하면 돼요.`); return; }
    if (a === 'budget') {
      const t = tripOf(el.dataset.trip), v = Math.round(Number(el.value));
      if (!(v >= 1)) { toast('1만원 이상으로 넣어 주세요.'); render(); return; }
      t.budget = v * 1e4; budOpen = t.id; save(); render(); toast(`예산을 ${krwText(t.budget)}으로 바꿨어요.`); return;
    }
    if (a === 'toggle') {
      setTask(el.dataset.trip, el.dataset.task, { done: el.checked, doneAt: el.checked ? Date.now() : null });
      if (el.checked) toast('끝냈어요.');
      setTimeout(render, el.checked ? 250 : 0);
    }
    if (a === 'trip-start') {
      const t = tripOf(el.dataset.trip), v = el.value;
      if (!v || v === t.start) return;
      if (v < E.today()) { toast('지난 날짜는 고를 수 없어요.'); el.value = t.start; return; }
      t.start = v; delete t.weather; delete t.weatherAt; dateOpen = t.id; save(); flipOnce = true; render(); maybeWeather(t);
      const late = taskList(t).filter((x) => !x.done && x.date < E.today()).length;
      toast(`${E.label(v)} 출발로 바꿨어요.${late ? ` 날짜가 지난 할 일 ${late}개는 맨 위에 모아 둘게요.` : ''}`);
    }
    if (a === 'trip-end') {
      const t = tripOf(el.dataset.trip), n = E.diff(t.start, el.value);
      if (!el.value || n === t.nights) return;
      if (n < 1 || n > 30) { toast(n < 1 ? '귀국일은 출발 다음 날부터 고를 수 있어요.' : '최대 30박까지 잡을 수 있어요.'); el.value = E.addDays(t.start, t.nights); return; }
      const before = t.nights; t.nights = n; dateOpen = t.id; save(); flipOnce = true; render();
      toast(`${E.label(el.value)} 귀국 · ${n}박 ${n + 1}일로 바꿨어요.${n > before && n + 1 > E.course(t.courseId).days.length ? ' 늘어난 날은 자유 일정으로 넣었어요.' : ''}`);
    }
    if (a === 'owner') setTask(el.dataset.trip, el.dataset.task, { owner: el.value });
    if (a === 'shop-want') { const t = tripOf(el.dataset.trip); t.shop = t.shop || {}; t.shop[el.dataset.key] = el.checked; save(); shopOpen = true; render(); const f = document.querySelector(`[data-act="shop-want"][data-key="${CSS.escape(el.dataset.key)}"]`); if (f) f.focus(); return; }
    if (a === 'cpn-got' || a === 'cpn-used') {
      const t = tripOf(el.dataset.trip); t.cpn = t.cpn || {}; const day = Number(el.dataset.day);
      if (a === 'cpn-got') { t.cpn.got = t.cpn.got || {}; t.cpn.got[el.dataset.key] = el.checked; }
      else { const x = (t.cpn.mine || []).find((m) => m.id === el.dataset.id); if (x) x.used = el.checked; }
      save(); cpnOpen = day; render();
      const f = document.querySelector(a === 'cpn-got' ? `[data-act="cpn-got"][data-key="${CSS.escape(el.dataset.key)}"]` : `[data-act="cpn-used"][data-id="${el.dataset.id}"]`); if (f) f.focus(); return; }
    if (a === 'nogo') { const t = tripOf(el.dataset.trip); t.nogo = t.nogo || {}; t.nogo[el.dataset.item] = el.checked; save(); render(); const f = document.querySelector(`[data-act="nogo"][data-item="${el.dataset.item}"]`); if (f) f.focus(); return; }
    if (a === 'pack') { const t = tripOf(el.dataset.trip); t.packed = t.packed || {}; t.packed[el.dataset.item] = el.checked; save(); render(); }
    if (a === 'door') { const t = tripOf(el.dataset.trip); t.door = t.door || {}; t.door[el.dataset.name] = el.checked; save(); render(); if (E.doorOf(t).every((n) => t.door[n])) toast('다 챙겼어요. 좋은 여행 되세요!'); }
    if (a === 'filter') { const t = tripOf(el.dataset.trip), cr = E.crew(t.members); t.filters = t.filters || { k: cr.kids, v: cr.veg, nh: cr.nospicy }; t.filters[el.dataset.key] = el.checked; save(); render(); }
    if (a === 'memo') { const t = tripOf(el.dataset.trip); t.memo = t.memo || {}; t.memo[el.dataset.key] = el.value; save(); toast('저장했어요.'); }
    if (a === 'intensity') { S.settings.intensity = el.value; save(); toast(`알림을 ${INTENSITY[el.value][1]} 보내요.`); }
  });

  app.addEventListener('submit', (e) => {
    const f = e.target;
    if (f.dataset.act === 'spend-add') {
      e.preventDefault();
      const t = tripOf(f.dataset.trip), fd = new FormData(f), cur = spendCur || curOf(t), amt = Number(fd.get('amt'));
      if (!(amt > 0)) { toast('금액을 넣어 주세요.'); return; }
      const rt = rateOf(cur), krw = Math.round(amt * rt.r);
      const x = { id: uid(), t: Date.now(), on: fd.get('on') || E.today(), amt, cur, rate: rt.r, krw, cat: fd.get('cat') || 'etc', who: fd.get('who') || '', memo: (fd.get('memo') || '').trim() };
      t.spend = (t.spend || []).concat(x); save();
      const b = E.budget(t);
      render();
      const n = app.querySelector('.spend-form [name=amt]'); if (n) n.focus();
      toast(`${cur !== 'KRW' ? `${curText(amt, cur)} (약 ${krwText(krw)})` : krwText(krw)} 적었어요. 남은 예산 ${b.left < 0 ? '−' : ''}${krwText(Math.abs(b.left))}${b.level === 'over' ? ' — 예산을 넘었어요!' : b.level === 'warn' ? ' — 80%를 넘었어요.' : ''}`);
      return;
    }
    if (f.dataset.act === 'fam-add' || f.dataset.act === 'mem-save') {
      e.preventDefault();
      const fd = new FormData(f), editing = f.dataset.act === 'mem-save';
      const m = memberFromForm(fd, editing ? f.dataset.id : '');
      if (!m.name) { toast('이름을 넣어 주세요.'); return; }
      if (editing) {
        const arr = f.dataset.scope === 'fam' ? S.family : (FD && FD.tripId === f.dataset.trip ? FD.members : tripOf(f.dataset.trip).members);
        const i = arr.findIndex((x) => x.id === m.id); if (i >= 0) arr[i] = m;
        const sv = S.family.findIndex((x) => x.id === m.id); if (sv >= 0 && f.dataset.scope !== 'fam') S.family[sv] = { ...m };
        memEdit = null; save(); render(); toast(`${m.name} 정보를 고쳤어요.${f.dataset.scope === 'fam' ? '' : ' 할 일·준비물을 다시 짰어요.'}`);
        return;
      }
      const trip = tripOf(f.dataset.trip), draft = f.dataset.draft && FD;
      (draft ? FD.members : trip.members).push(m);
      if (fd.get('keep')) keepFamily([m]);
      save(); render();
      const d = app.querySelector('.detail-add'); if (d) d.open = true;
      const n = app.querySelector('.detail-add [name=name]'); if (n) n.focus();
      toast(`${m.name}을(를) 넣었어요.${draft ? ' "이 가족으로 바꾸기"를 누르면 적용돼요.' : ' 할 일·준비물을 다시 짰어요.'}`);
      return;
    }
    if (f.dataset.act !== 'w-add') return;
    e.preventDefault();
    const fd = new FormData(f);
    const m = { id: uid(), name: fd.get('name').trim(), type: fd.get('type'), sex: fd.get('sex') || '', age: fd.get('age') ? Number(fd.get('age')) : null, passport: fd.get('passport') || '', tags: fd.getAll('tag'), allergy: (fd.get('allergy') || '').trim() };
    if (!m.name) { toast('이름을 넣어 주세요.'); return; }
    if (m.allergy && !m.tags.includes('allergy')) m.tags.push('allergy');
    W.members.push(m);
    if (fd.get('keep')) { S.family = S.family.filter((x) => x.id !== m.id); S.family.push(m); save(); }
    render();
    toast(`${m.name}을(를) 추가했어요.`);
  });

  /* ── 날씨 (출발 14일 이내, Open-Meteo 무료 예보) ── */
  const wxBusy = {};
  async function maybeWeather(trip) {
    if (!trip || wxBusy[trip.id]) return;
    const d = E.diff(E.today(), trip.start), end = E.addDays(trip.start, trip.nights);
    if (d > 14 || E.diff(E.today(), end) < 0) return;
    if (trip.weatherAt && Date.now() - trip.weatherAt < 6 * 3600e3) return;
    wxBusy[trip.id] = true;
    try {
      const c = E.course(trip.courseId);
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lon}&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=16`);
      const j = await r.json();
      trip.weather = {};
      j.daily.time.forEach((t, i) => { trip.weather[t] = { max: Math.round(j.daily.temperature_2m_max[i]), min: Math.round(j.daily.temperature_2m_min[i]), rain: j.daily.precipitation_probability_max[i] ?? 0 }; });
      trip.weatherAt = Date.now(); save();
      if (location.hash.includes(trip.id)) render();
    } catch (e) { /* 오프라인이면 조용히 건너뜀 */ }
    wxBusy[trip.id] = false;
  }

  /* ── 알림: 끝낼 때까지 다시 ── */
  async function askNotif() {
    if (!('Notification' in window)) { toast('이 브라우저는 알림을 지원하지 않아요. 캘린더에 넣기를 써 주세요.'); return; }
    const p = await Notification.requestPermission();
    if (p === 'granted') { toast('알림을 켰어요.'); nag(true); } else toast('알림이 꺼져 있어요. 브라우저 설정에서 허용할 수 있어요.');
    render();
  }
  async function notify(title, body, url) {
    try {
      const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
      if (reg) return reg.showNotification(title, { body, tag: url, data: { url }, icon: 'icon.svg', badge: 'icon.svg' });
      const n = new Notification(title, { body, tag: url }); n.onclick = () => { window.focus(); location.hash = url; };
    } catch (e) { /* 무시 */ }
  }
  function nag(force) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const base = INTENSITY[S.settings.intensity][2] * 3600e3, now = Date.now();
    let changed = false;
    dueTasks().slice(0, 3).forEach((x) => {
      const close = E.diff(E.today(), x.trip.start) <= 7;
      const gap = close ? base / 2 : base;
      if (!force && x.last && now - x.last < gap) return;
      const ph = phase(x.trip);
      notify(`${ph.text} · ${x.t}`, x.why || '체크하면 더 이상 알리지 않아요.', `#/trip/${x.trip.id}/tasks`);
      x.trip.state = x.trip.state || {};
      x.trip.state[x.id] = { ...(x.trip.state[x.id] || {}), last: now };
      changed = true;
    });
    if (changed) save();
  }

  /* ── 캘린더 파일 (.ics) — 앱을 닫아도 알림 ── */
  function downloadICS(trip) {
    const c = E.course(trip.courseId);
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const fold = (s) => s.replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
    const ev = taskList(trip).filter((x) => !x.done).map((x) => {
      const d = (x.date < E.today() ? E.today() : x.date).replace(/-/g, '');
      return ['BEGIN:VEVENT', `UID:${trip.id}-${x.id}@chaenggyeo`, `DTSTAMP:${stamp}`, `DTSTART:${d}T090000`, 'DURATION:PT15M',
        `SUMMARY:${fold(`[${c.name}] ${x.t}`)}`, `DESCRIPTION:${fold(x.why + (x.link ? `\n${x.link}` : ''))}`,
        'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${fold(x.t)}`, 'TRIGGER:PT0M', 'END:VALARM',
        ...(x.red ? ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${fold('내일까지: ' + x.t)}`, 'TRIGGER:-P1D', 'END:VALARM'] : []),
        'END:VEVENT'].join('\r\n');
    });
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//chaenggyeo-trip//KO', 'CALSCALE:GREGORIAN', ...ev, 'END:VCALENDAR'].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    a.download = `${c.name}-할일.ics`;
    document.body.appendChild(a); a.click(); a.remove();
    toast(`할 일 ${ev.length}개를 캘린더 파일로 만들었어요. 열어서 추가해 주세요.`);
  }

  /* ── 시작 ── */
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
  render();
  nag(false);
  setInterval(() => nag(false), 5 * 60e3);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { nag(false); render(); } });
})();
