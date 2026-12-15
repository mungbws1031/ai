/* 챙겨줘 트립 — 플랜 엔진 (화면과 분리된 순수 함수들)
 * 입력: trip { courseId, start, nights, from, members[] }
 * 출력: 일정(days), D-day 할 일(tasks), 준비물(packing)
 */
window.TripEngine = (function () {
  const { COUNTRIES, COURSES, CLIMATE, FARE, FERRY, HOTELS } = window.TRIP_DATA;
  const byShip = (trip) => trip.mode === 'ship' && !!FERRY[trip.courseId];
  /* 🚗 국내 자동차 여행 — 서울에서 편도 거리(km)·통행료(만원). 제주는 섬이라 현지 렌터카로만 다녀요 */
  const DRIVE = { 'kr-busan': { km: 400, toll: 2.2 }, 'kr-gangneung': { km: 230, toll: 1.3 }, 'kr-gyeongju': { km: 370, toll: 2.0 }, 'kr-yeosu': { km: 400, toll: 2.1 } };
  const RENT_DAY = [7, 12]; // 렌터카 하루 (만원, 보험 포함 어림)
  const byCar = (trip) => trip.mode === 'car' && !!DRIVE[trip.courseId];
  const byRent = (trip) => trip.mode === 'rent' && !!DRIVE[trip.courseId];
  const rentsCar = (trip) => byRent(trip) || trip.courseId === 'kr-jeju'; // 현지에서 렌터카 빌림
  // 기름값(연비 11km/L · 1L 1,700원) + 통행료, 왕복
  const driveCost = (id) => { const d = DRIVE[id]; return Math.round((d.km * 2 / 11) * 1700 + d.toll * 2 * 1e4); };

  /* ── 날짜 (현지 자정 기준, 'YYYY-MM-DD') ── */
  const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return fmt(d); };
  const today = () => fmt(new Date());
  const diff = (a, b) => Math.round((parse(b) - parse(a)) / 86400000); // b - a (일)
  const WD = ['일', '월', '화', '수', '목', '금', '토'];
  const label = (s) => { const d = parse(s); return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WD[d.getDay()]})`; };

  const course = (id) => COURSES.find((c) => c.id === id);
  /* 국내 여행인지, 기차(KTX)로 가는지 */
  const isKr = (trip) => { const c = course(trip.courseId); return !!(c && COUNTRIES[c.c].domestic); };
  const goOf = (c) => c.go || 'air'; // air 비행기 · ktx 기차

  /* ── 구성원 성격 ── */
  function crew(members) {
    const has = (fn) => members.some(fn);
    return {
      infant: has((m) => m.type === 'infant'),
      child: has((m) => m.type === 'child'),
      kids: has((m) => m.type === 'infant' || m.type === 'child'),
      senior: has((m) => m.type === 'senior'),
      mobility: has((m) => (m.tags || []).includes('mobility') || m.type === 'senior'),
      meds: members.filter((m) => (m.tags || []).includes('meds')),
      allergy: members.filter((m) => (m.tags || []).includes('allergy')),
      veg: has((m) => (m.tags || []).includes('veg')),
      nospicy: has((m) => (m.tags || []).includes('nospicy') || m.type === 'child' || m.type === 'infant'),
      motion: has((m) => (m.tags || []).includes('motion'))
    };
  }

  /* ── 일정: 박 수에 맞춰 날 고르기 ──
   * 첫날·마지막 날은 고정. 가운데 날은 우선순위(p) 높은 것부터 채우고
   * 원래 순서는 유지. 모자라면 '자유 일정' 날을 넣는다. */
  function itinerary(trip) {
    const c = course(trip.courseId);
    const total = Math.max(2, trip.nights + 1);
    const first = c.days[0], last = c.days[c.days.length - 1];
    const middle = c.days.slice(1, -1).map((d, i) => ({ ...d, _i: i }));
    const need = total - 2;
    let picked = [...middle].sort((a, b) => (b.p || 0) - (a.p || 0) || a._i - b._i).slice(0, need).sort((a, b) => a._i - b._i);
    while (picked.length < need) picked.push({ t: '자유 일정 · 숙소 근처에서 쉬기', s: [], f: [], free: true });
    const cr = crew(trip.members), car = byCar(trip);
    return [first, ...picked, last].map((d, i) => ({
      ...d,
      date: addDays(trip.start, i),
      no: i + 1,
      // 역을 건너뛰어도 기존 여행에서 체크한 예약의 ID는 그대로 유지한다.
      s: (d.s || []).map((sp, index) => ({
        ...sp, index, t: car && sp.drive ? sp.drive : sp.t,
        warn: cr.mobility && sp.s ? (sp.alt || '계단·오르막이 많아요') : ''
      })).filter((sp) => !car || !sp.railOnly)
    }));
  }

  /* ── D-day 할 일 ── */
  function tasks(trip) {
    const c = course(trip.courseId);
    const k = COUNTRIES[c.c];
    const cr = crew(trip.members);
    const end = addDays(trip.start, trip.nights);
    const sixMonth = (() => { const d = parse(end); d.setMonth(d.getMonth() + 6); return fmt(d); })();
    const list = [];
    const add = (id, off, t, o = {}) => list.push({ id, off, t, date: addDays(trip.start, off), red: !!o.red, why: o.why || '', link: o.link || '', cat: o.cat || '준비' });

    const sky = `https://www.skyscanner.co.kr/transport/flights/${trip.from.toLowerCase()}/${c.air.toLowerCase()}/${trip.start.slice(2).replace(/-/g, '')}/${end.slice(2).replace(/-/g, '')}/?adults=${trip.members.filter((m) => m.type === 'adult' || m.type === 'senior').length || 1}&children=${trip.members.filter((m) => m.type === 'child').length}&infants=${trip.members.filter((m) => m.type === 'infant').length}`;

    const kr = !!k.domestic, car = byCar(trip), ktx = goOf(c) === 'ktx' && !car, rent = byRent(trip);
    // 여권 — 사람마다 (국내 여행은 여권이 필요 없어요)
    if (!kr) trip.members.forEach((m) => {
      // 만료일을 넣은 사람만 확인 (안 넣으면 할 일을 만들지 않음)
      if (m.passport && m.passport < sixMonth) {
        add(`pp-${m.id}`, -90, `${m.name} 여권 새로 발급받기`, { red: true, cat: '서류', link: 'https://www.passport.go.kr/', why: `만료일 ${m.passport} — 귀국일 기준 6개월 미만이라 입국을 거절당할 수 있어요. 발급까지 1~2주 걸려요.` });
      }
    });

    const fy = byShip(trip) ? FERRY[trip.courseId] : null;
    if (car) { /* 자차: 표 예매 없음 */ }
    else if (kr && ktx) add('flight', -30, 'KTX 승차권 예매하기', { cat: '예약', red: true, link: 'https://www.letskorail.com/', why: 'KTX는 출발 한 달 전 오전 7시에 예매가 열려요. 가족이 붙어 앉으려면 열리자마자 예매하세요. 만 6세 미만 아이는 어른 1명당 1명 무료(좌석 없이)이고, 좌석이 필요하면 어린이 요금으로 사요. 수서역에서 타면 SRT도 함께 비교해 보세요.' });
    else if (kr) add('flight', -45, '국내선 항공권 예약하기', { cat: '예약', link: `https://flight.naver.com/flights/domestic/${trip.from}-${c.air}-${trip.start.replace(/-/g, '')}/${c.air}-${trip.from}-${end.replace(/-/g, '')}?adult=${trip.members.filter((m) => m.type === 'adult' || m.type === 'senior').length || 1}&child=${trip.members.filter((m) => m.type === 'child').length}&infant=${trip.members.filter((m) => m.type === 'infant').length}&fareType=YC`, why: '국내선은 저가 항공사 특가가 자주 열려요. 만 2세 미만은 무릎에 앉고, 아이도 신분 확인 서류(주민등록등본·건강보험증 등)가 필요해요.' });
    else if (fy) add('flight', -60, `배편(승선권) 예약하기 — ${fy.from} → ${fy.to}`, { cat: '예약', red: true, link: `https://www.google.com/search?q=${encodeURIComponent(fy.search)}`, why: `${fy.time}. 운항 일정이 자주 바뀌니 운항사 공지에서 출항 요일·시간을 먼저 확인하세요. ${fy.tip}` });
    else add('flight', -60, '항공권 예약하기', { cat: '예약', link: sky, why: cr.infant ? '아기는 좌석 없이 무릎에 앉아요(만 2세 미만). 예약할 때 배시넷 좌석을 같이 요청하세요.' : '아이 요금은 만 나이 기준이에요. 가족이 붙어 앉도록 좌석 지정까지 해두세요.' });
    const myHotel = (HOTELS[trip.courseId] || []).find((h) => h.n === trip.hotel);
    if (myHotel) add('hotel', -45, `숙소 예약하기 — ${myHotel.n}`, { cat: '예약', link: `https://www.google.com/travel/hotels?q=${encodeURIComponent(myHotel.n + ' ' + c.base)}&hl=ko&curr=KRW`, why: `예산 탭에서 고른 우리 숙소예요. 패밀리룸·엘리베이터·아기 침대 가능 여부를 확인하세요.` });
    else add('hotel', -45, '숙소 예약하기', { cat: '예약', link: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(kr ? c.base + ' 가족 숙소' : 'family hotel near ' + c.base + ' ' + k.name)}`, why: `추천 위치: ${c.base}. ${c.tip} 패밀리룸·엘리베이터·아기 침대 가능 여부를 확인하세요. 예산 탭에서 숙소를 고르면 여기에 반영돼요.` });

    // 코스 속 예약 필요 장소
    itinerary(trip).forEach((d) => d.s.forEach((sp) => {
      if (sp.r) add(`r-${c.id}-${d.no}-${sp.index}`, -sp.r[0], /예약$/.test(sp.r[1]) ? sp.r[1] : `${sp.r[1]} 예약`, { cat: '예약', link: `https://www.google.com/search?q=${encodeURIComponent(sp.n + ' 예약')}`, why: `${d.no}일차 (${label(d.date)}) 일정이에요. 아이 키 제한·나이별 요금도 함께 확인하세요.` });
    }));
    (c.extra || []).forEach((e, i) => add(`x-${c.id}-${i}`, e.off, e.t, { red: e.red, why: e.why, link: e.link, cat: '예약' }));

    // 입국·나라별 (해외만)
    if (!kr) add('safety', -30, '외교부 해외안전여행 — 여행경보·입국 규정 확인', { cat: '서류', link: 'https://www.0404.go.kr/', why: `${k.name}: ${k.visa}` });
    k.entry.forEach((e, i) => add(`en-${c.c}-${i}`, e.off, e.t, { red: e.red, why: e.why || '', link: e.link || '', cat: '서류' }));

    if (!kr) add('insurance', -21, '여행자 보험 가입 (가족 모두)', { cat: '준비', why: cr.kids ? '아이는 현지에서 열·장염으로 병원 갈 일이 잦아요. 해외 의료비 한도를 넉넉히.' : '해외 의료비·휴대품 보장을 확인하세요.' });
    if (fy) add('seasick', -7, '멀미약·멀미 밴드 챙기기 (가족 모두)', { cat: '준비', why: '아이용 멀미약은 나이 제한이 있어요. 약국에서 아이 나이를 말하고 사세요. 배 안에선 창가·아래층·가운데가 덜 흔들려요.' });
    if (fy || ktx || car) { /* 배·기차·차로 가면 항공사 신청 항목은 건너뜀 */ } else {
    if (cr.infant && !kr) add('bassinet', -14, '항공사에 배시넷·아기 기내식 요청', { cat: '예약', why: '배시넷은 선착순이라 일찍 요청할수록 좋아요. 유모차는 탑승구까지 가져갈 수 있는지 확인하세요.' });
    if (cr.kids && !kr) add('kidmeal', -14, '아이 기내식(차일드밀) 신청', { cat: '예약', why: '출발 24~48시간 전에 마감되는 항공사가 많아요.' });
    if (cr.mobility) add('assist', -14, '항공사·공항 휠체어 서비스 신청', { cat: '예약', why: '어르신·거동이 불편한 가족을 위해 미리 신청하면 공항 이동이 훨씬 편해요.' });
    }
    cr.meds.forEach((m) => add(`meds-${m.id}`, -10, kr ? `${m.name} 복용약 준비` : `${m.name} 복용약 + 영문 처방전 준비`, { cat: '준비', why: kr ? '여행 중에 쓸 약을 손에 닿는 가방에 챙기세요.' : '여행 일수 + 3일치를 챙기고, 약은 기내 가방에 넣으세요.' }));
    if (!kr) cr.allergy.forEach((m) => add(`allergy-${m.id}`, -7, `${m.name} 알레르기 카드 만들기 (현지어)`, { cat: '준비', link: `https://translate.google.com/?sl=ko&tl=auto&text=${encodeURIComponent(`저는 ${m.allergy || '음식'} 알레르기가 있어요. ${m.allergy || '이 재료'}를 빼 주세요.`)}`, why: `식당에서 보여줄 문장을 번역해 휴대폰에 저장하세요. (${m.allergy || '알레르기 재료'})` }));
    if (!kr) add('esim', -7, 'eSIM·로밍 준비', { cat: '준비', why: '지도·번역·그랩이 데이터로 돌아가요. 아이와 떨어질 때를 대비해 어른 2명 모두 준비하세요.' });
    if (!kr) add('money', -7, `환전·트래블카드 — ${k.cur}`, { cat: '준비', why: '트래블카드(해외 수수료 없는 체크카드)를 기본으로, 비상용 현금을 조금 챙기세요.' });
    if (k.adapter) add('adapter', -5, '콘센트 어댑터 사기', { cat: '준비', why: k.plug });
    add('coupon', -3, '일정별 특가 쿠폰 챙기기', { cat: '준비', why: kr ? '일정 탭의 날짜마다 "이 날 챙길 특가 쿠폰"을 열어 입장권 할인을 미리 받아 두세요. 온라인으로 사면 현장보다 싼 곳이 많아요.' : '일정 탭의 날짜마다 "이 날 챙길 특가 쿠폰"을 열어 미리 받아 두세요. 회원가입·앱 설치가 필요한 쿠폰이 많아서 현지에서 받으려면 번거로워요.' });
    add('pack1', -3, '날씨 확인하고 짐 1차 싸기', { cat: '짐', why: '준비물 탭에서 70% 이상 체크해 두세요. 날씨에 따라 우산·겉옷을 더해요.' });
    if (rent) add('rent', -30, '렌터카 + 카시트 예약', { cat: '예약', red: true, link: `https://www.google.com/search?q=${encodeURIComponent(c.air + ' 렌터카')}`, why: `${c.air}에 내려서 바로 빌릴 수 있게 역 앞 렌터카를 예약하세요. 만 6세 미만은 카시트가 의무라 함께 신청하고, 운전자 운전면허증을 꼭 챙기세요.` });
    if (car) {
      add('car-check', -7, '차 점검하기 (타이어·엔진오일·와이퍼·워셔액)', { cat: '준비', why: `편도 약 ${DRIVE[c.id].km}km예요. 타이어 공기압과 경고등을 미리 보고, 하이패스 카드 잔액도 확인하세요.` });
      if (cr.infant || cr.kids) add('carseat', -7, '카시트·부스터 챙기기', { cat: '준비', why: '만 6세 미만은 카시트가 법으로 의무예요. 큰 아이도 키 140cm 전까지는 부스터가 안전해요.' });
    }
    if (car) add('route', -2, '출발 시간 정하기 — 막히는 시간 피하기', { cat: '짐', why: '금요일 오후·토요일 오전과 연휴 첫날은 많이 막혀요. 아이와는 2시간마다 휴게소에서 쉬어 가세요. 내비 앱의 "출발 시간 예측"으로 비교해 보세요.' });
    else if (kr && ktx) add('route', -2, '역 가는 방법 정하기', { cat: '짐', why: '출발 20분 전 승강장 도착을 기준으로 잡으세요. 짐이 많으면 택시가 편해요. 서울역·용산역은 역이 넓어 걷는 시간이 길어요.' });
    else if (kr) add('route', -2, '공항 가는 방법 정하기', { cat: '짐', why: '국내선은 출발 1시간 전 도착이면 충분해요(연휴는 1시간 30분). 공항 주차장은 주말에 빨리 차니 미리 예약하세요.' });
    else if (fy) add('route', -2, `${fy.from} 가는 방법 정하기`, { cat: '짐', why: '출항 2시간 전까지 터미널에 도착하세요. 승선 수속이 출항 1시간 전쯤 마감돼요.' });
    else add('route', -2, '공항 가는 방법 정하기', { cat: '짐', why: '아이와 짐을 생각해 출발 3시간 전 도착 기준으로. 공항 주차장은 미리 예약하면 싸요.' });
    if (car) add('checkin', -1, '내비 경로·휴게소 정하기 + 짐 싸기 마감', { cat: '짐', why: '차에서 쓸 간식·물·물티슈·멀미약은 트렁크 말고 앞좌석 가방에 넣으세요.' });
    else if (kr && ktx) add('checkin', -1, '승차권 앱에서 다시 확인 + 짐 싸기 마감', { cat: '짐', why: '가족 승차권을 한 사람 휴대폰(코레일톡)에 모아 두세요. 아이 간식·물티슈는 손에 드는 가방에.' });
    else if (kr) add('checkin', -1, '모바일 탑승권 받기 + 짐 싸기 마감', { cat: '짐', why: '보조배터리는 국내선도 기내 가방으로. 아이 신분 확인 서류(등본·건강보험증 등)를 꼭 챙기세요.' });
    else if (fy) add('checkin', -1, '출항 시간·결항 여부 다시 확인 + 짐 싸기 마감', { cat: '짐', why: '파도가 높으면 결항될 수 있어요. 운항사 문자·공지를 확인하세요. 배 안에서 쓸 간식·여벌옷은 작은 가방에.' });
    else add('checkin', -1, '온라인 체크인 + 짐 싸기 마감', { cat: '짐', why: '보조배터리는 꼭 기내 가방으로. 아이 간식·여벌옷·물티슈는 손에 드는 가방에.' });
    if (kr && car) add('door', 0, '집 나서기 전 문 앞 체크 (차 키·신분증·휴대폰·충전기·약)', { red: true, cat: '출발', why: '창문·가스·전기를 확인하고, 아이 카시트 벨트를 한 번 더 당겨 보세요.' });
    else if (kr) add('door', 0, '집 나서기 전 문 앞 체크 (신분증·지갑·휴대폰·충전기·약)', { red: true, cat: '출발', why: ktx ? '승차권은 앱에 있어요. 휴대폰 배터리를 넉넉히 채워 두세요.' : '국내선은 어른 신분증과 아이 신분 확인 서류가 꼭 필요해요.' });
    else add('door', 0, '집 나서기 전 문 앞 체크 (여권·지갑·휴대폰·충전기·약)', { red: true, cat: '출발', why: '가족 여권은 한 사람이 모두 들고 다니세요.' });
    add('checkout', trip.nights, '체크아웃 전에 두고 온 것 확인 (충전기·아이 인형·옷장·금고)', { cat: '귀국' });
    if (!kr) add('customs', trip.nights, '면세 한도 확인 — 1인 800달러', { cat: '귀국', why: '아이도 1인 한도가 따로 있어요. 넘으면 자진 신고하면 세금 감면이 돼요.' });

    return list.sort((a, b) => a.off - b.off);
  }

  /* ── 준비물 ── */
  function packing(trip) {
    const c = course(trip.courseId);
    const k = COUNTRIES[c.c];
    const cr = crew(trip.members);
    const month = parse(trip.start).getMonth();
    const clim = CLIMATE[c.climate[month]];
    const days = trip.nights + 1;
    const ground = k.domestic && goOf(c) === 'ktx';
    const groups = [];
    const g = (title, items, who) => { if (items.length) groups.push({ title, who, items: items.map((n) => ({ id: `${title}:${n}`, n })) }); };

    if (k.domestic) g('서류·돈', ['신분증 (어른)', ...(rentsCar(trip) || byCar(trip) ? ['운전면허증'] : []), ...(goOf(c) === 'air' ? ['아이 신분 확인 서류 (주민등록등본·건강보험증 등)'] : []), '카드·간편결제', '예약 확인 화면 캡처']);
    else g('서류·돈', ['여권 (가족 모두)', '여권 사본·사진 (휴대폰에도)', '트래블카드·신용카드', `현지 현금 (${k.cur.split(' ')[0]})`, '예약 확인 화면 캡처']);
    if (byCar(trip)) g('🚗 차에서', ['하이패스 카드', '차량용 충전기·거치대', '간식·물', '멀미약·비닐봉지', '쓰레기봉투', ...(cr.kids || cr.infant ? ['카시트·부스터', '아이 목베개·담요'] : [])]);
    g('전자기기', ['휴대폰 충전기', ground ? '보조배터리' : '보조배터리 (기내 가방)', ...(k.adapter ? [`콘센트 어댑터 — ${k.plug}`] : []), '멀티탭']);
    g('가족 공통', ['상비약 (해열제·소화제·지사제·밴드)', '세면도구', `속옷·양말 ${days}일치`, '잠옷', '물티슈·손소독제', '지퍼백 (젖은 옷)']);
    g(`날씨 — ${clim.name}`, [...clim.items, ...(['vn', 'th', 'ph', 'my', 'sg'].includes(c.c) ? ['모기 기피제 (아이용)', '수영복·래시가드', '물놀이 튜브·구명조끼'] : [])]);

    trip.members.forEach((m) => {
      const it = [];
      if (m.type === 'infant') it.push(`기저귀 ${days * 7}개`, '분유·젖병 / 이유식', '보온병', '휴대용 유모차', '아기띠', '아기 해열제(시럽)·체온계', '턱받이·손수건', '아기 여벌옷 넉넉히', ...(ground ? [] : ['이륙·착륙 때 물릴 젖병·쪽쪽이']));
      if (m.type === 'child') it.push('아이 여벌옷 (하루 2벌 기준)', ground ? '이동 중 놀잇감·색칠책' : '기내 놀잇감·색칠책', '태블릿 + 아이 헤드폰 (영상 미리 다운로드)', '좋아하는 간식', '아이 해열제·체온계', '보호자 연락처 팔찌·이름표');
      if (m.type === 'senior') it.push('편한 신발', '보온 겉옷', '돋보기');
      if (m.sex === 'f' && (m.type === 'adult' || (m.type === 'child' && m.age >= 10))) it.push('여성용품 (필요하면)');
      if (m.sex === 'm' && (m.type === 'adult' || m.type === 'senior')) it.push('면도기');
      if ((m.tags || []).includes('meds')) it.push('복용약 (여행일수 + 3일치)', ...(k.domestic ? [] : ['영문 처방전']));
      if ((m.tags || []).includes('allergy')) it.push(`알레르기 카드 (${m.allergy || '재료'})`, '항히스타민제 / 처방받은 응급약');
      if ((m.tags || []).includes('mobility')) it.push('무릎 보호대·지팡이');
      if ((m.tags || []).includes('motion')) it.push('멀미약');
      g(m.name, it, m);
    });

    if (c.days.some((d) => d.s.some((s) => s.c))) g('사원·성당 방문', ['긴 바지·긴 치마', '어깨 가리는 옷 (아이 것도)']);
    return groups;
  }

  /* 문 앞 체크 — 출발 당일 */
  const DOOR = ['가족 여권', '지갑·카드', '휴대폰', '충전기·보조배터리', '약'];
  const DOOR_KR = ['신분증', '지갑·카드', '휴대폰', '충전기·보조배터리', '약'];
  const DOOR_CAR = ['차 키·하이패스', '신분증', '휴대폰', '충전기·보조배터리', '약'];
  const doorOf = (trip) => byCar(trip) ? DOOR_CAR : isKr(trip) ? DOOR_KR : DOOR;


  /* ── 예상 경비 (항공 + 숙소만, 대략) ──
   * 항공: 아기(0~1세)는 성인 요금의 약 10%, 나머지는 1인 요금으로 계산.
   * 숙소: 인기 숙소 중 가장 싼 1박 가격 × 박 수 × 객실 수(4명당 1실). */
  function cost(trip) {
    const fare = byShip(trip) ? FERRY[trip.courseId].fare : FARE[trip.courseId], hs = HOTELS[trip.courseId] || [];
    const ms = trip.members || [];
    const seats = ms.reduce((n, m) => n + (m.type === 'infant' ? 0.1 : 1), 0) || 1;
    const rooms = Math.max(1, Math.ceil(ms.length / 4));
    const pick = hs.find((h) => h.n === trip.hotel); // 고른 숙소가 있으면 그 가격, 없으면 가장 싼 곳
    const night = pick ? pick.krw : hs.length ? Math.min(...hs.map((h) => h.krw)) : 0;
    const hotel = night * trip.nights * rooms;
    const cars = Math.max(1, Math.ceil(ms.length / 5)), days = trip.nights + 1;
    let air = fare ? [fare[0] * 10000 * seats, fare[1] * 10000 * seats] : [0, 0];
    if (byCar(trip)) { const d = driveCost(trip.courseId) * cars; air = [d, Math.round(d * 1.2)]; } // 막히면 기름이 더 들어요
    if (rentsCar(trip)) air = [air[0] + RENT_DAY[0] * 1e4 * days * cars, air[1] + RENT_DAY[1] * 1e4 * days * cars];
    return { air, hotel, night, rooms, pick: pick ? pick.n : '', total: [air[0] + hotel, air[1] + hotel] };
  }

  /* ── 예산 (실제 지출 기록) ── */
  // 예산 기본값: 항공(배)+숙소 예상 최댓값 + 1인 하루 7만원(식비·교통·입장료), 10만원 단위 올림
  function budgetDefault(trip) {
    const co = cost(trip), days = trip.nights + 1;
    return Math.ceil((co.total[1] + trip.members.length * days * 70000) / 1e5) * 1e5;
  }
  // 남은 예산·하루에 쓸 수 있는 돈·경고 단계
  function budget(trip, on) {
    const day = on || today(), list = trip.spend || [], total = trip.budget || budgetDefault(trip);
    const spent = list.reduce((a, x) => a + x.krw, 0), left = total - spent;
    const end = addDays(trip.start, trip.nights);
    const during = diff(trip.start, day) >= 0 && diff(day, end) >= 0;
    const daysLeft = during ? diff(day, end) + 1 : diff(trip.start, day) > 0 ? null : trip.nights + 1;
    const todaySpent = list.filter((x) => x.on === day).reduce((a, x) => a + x.krw, 0);
    const perDay = daysLeft ? Math.max(0, Math.floor((left + (during ? todaySpent : 0)) / daysLeft)) : 0;
    const pct = total ? spent / total : 0;
    const level = pct >= 1 ? 'over' : pct >= 0.8 ? 'warn' : 'ok';
    const byCat = {};
    list.forEach((x) => { byCat[x.cat] = (byCat[x.cat] || 0) + x.krw; });
    return { total, spent, left, pct, level, during, daysLeft, perDay, todaySpent, byCat, after: diff(end, day) > 0 };
  }
  // 정산: 어른·어르신끼리 똑같이 나눈다고 보고, 누가 누구에게 얼마 보내면 되는지
  function settle(trip) {
    const list = trip.spend || [];
    const payers = trip.members.filter((m) => m.type === 'adult' || m.type === 'senior');
    if (payers.length < 2 || !list.length) return { share: 0, paid: {}, moves: [] };
    const sum = list.reduce((a, x) => a + x.krw, 0), share = sum / payers.length, paid = {};
    payers.forEach((m) => { paid[m.id] = 0; });
    list.forEach((x) => { if (x.who in paid) paid[x.who] += x.krw; else payers.forEach((m) => { paid[m.id] += x.krw / payers.length; }); });
    const bal = payers.map((m) => ({ id: m.id, v: paid[m.id] - share }));
    const give = bal.filter((b) => b.v < -0.5).sort((a, b) => a.v - b.v), get = bal.filter((b) => b.v > 0.5).sort((a, b) => b.v - a.v);
    const moves = [];
    let i = 0, j = 0;
    while (i < give.length && j < get.length) {
      const amt = Math.min(-give[i].v, get[j].v);
      if (amt >= 1) moves.push({ from: give[i].id, to: get[j].id, krw: Math.round(amt) });
      give[i].v += amt; get[j].v -= amt;
      if (give[i].v > -0.5) i++;
      if (get[j].v < 0.5) j++;
    }
    return { share: Math.round(share), paid, moves };
  }

  return { byShip, byCar, byRent, rentsCar, DRIVE, isKr, goOf, doorOf, cost, course, crew, itinerary, tasks, packing, DOOR, parse, fmt, addDays, today, diff, label, budget, budgetDefault, settle };
})();
