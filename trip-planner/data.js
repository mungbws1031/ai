/* 챙겨줘 트립 — 큐레이션 데이터
 * 코스·국가 규칙은 손으로 검수한 정적 데이터다. 입국 규정은 자주 바뀌므로
 * 화면에서 항상 "출발 전 공식 사이트 확인"을 함께 안내한다.
 *
 * spot 필드: n 이름, q 지도 검색어, t 이전 장소에서 이동, x [가까운 역, 출구·걷는 길, 역 지도 검색어], k 아이들이 좋아함,
 *   s 계단·오르막·장거리 도보, alt s일 때 대안, c 복장 규정,
 *   r [며칠 전까지 예약, 무엇을] → D-day 할 일로 자동 등록
 * food: [이름, 지도 검색어, 태그] 태그 k=아이 동반 무난, v=채식 가능, h=매움
 * climate: 1~12월 기후 코드 c 추움, m 선선, w 따뜻, h 더움, r 우기(덥고 비)
 */
window.TRIP_DATA = (function () {
  const COUNTRIES = {
    kr: { name: '국내', region: '국내', domestic: true, cur: '원화(KRW)', plug: '220V — 한국 플러그 그대로', adapter: false,
      visa: '여권 필요 없어요 — 신분증만 (국내선은 아이도 신분 확인 서류)',
      ban: [],
      pay: { cash: [1, '시장·노점 일부는 현금이 편해요'], card: [2, '거의 모든 곳에서 카드·간편결제가 돼요'], apple: [1, '애플페이 되는 카드·가게가 늘고 있어요'], samsung: [2, '삼성페이가 거의 어디서나 돼요'], tip: '지역화폐·관광지 할인 앱(지자체)을 미리 받아 두면 입장권이 싸져요.' },
      entry: [] },
    jp: { name: '일본', region: '일본', cur: '엔화(JPY)', plug: 'A타입 100V — 돼지코 어댑터 필요', adapter: true,
      visa: '무비자 90일',
      ban: ['육류·육가공품 (육포·소시지·햄·고기 들어간 라면 스프 포함) — 걸리면 벌금', '생과일·채소·씨앗·흙 묻은 것'],
      pay: { cash: [2, '작은 식당·라멘 식권 자판기·신사·시골은 현금만'], card: [2, '편의점·체인점·백화점은 거의 다 돼요'], apple: [2, '아이폰 지갑에 Suica(교통카드)를 넣어 쓰면 편해요. 한국 카드 애플페이는 컨택리스 단말에서 일부'], samsung: [1, '해외에선 마그네틱 결제가 안 돼요. NFC 해외결제 되는 카드만 일부'], tip: '현금은 1인 하루 5천~1만엔 정도 챙기고, 동전 지갑이 있으면 편해요. 트래블카드(비자·마스터 컨택리스)를 많이 써요.' },
      entry: [{ off: -7, t: 'Visit Japan Web 등록 (입국·세관 QR 미리 만들기)', link: 'https://www.vjw.digital.go.jp/', red: true }] },
    cn: { name: '중국', region: '중국·홍콩·대만', cur: '위안(CNY) — 현금보다 알리페이/위챗페이', plug: 'A·C·I타입 220V — 한국 플러그 대부분 사용 가능', adapter: false,
      visa: '무비자 30일 (한시 정책 — 연장 여부를 출발 전 꼭 확인)',
      ban: ['육류·육가공품·과일·채소', '드론은 신고가 필요할 수 있어요'],
      pay: { cash: [1, '받긴 하지만 거스름돈이 없거나 거절하는 곳이 많아요'], card: [1, '대형 호텔·백화점 외엔 해외 카드가 잘 안 돼요'], apple: [0, '사실상 안 돼요'], samsung: [0, '사실상 안 돼요'], tip: '알리페이·위챗페이에 한국 카드를 연결해 QR로 결제해요. 택시·편의점·노점까지 다 돼요. 비상용 현금 조금만.' },
      entry: [
        { off: -30, t: '중국 무비자 정책 유지 여부 확인', link: 'https://overseas.mofa.go.kr/cn-ko/index.do', red: true, why: '한시 정책이라 종료되면 비자가 필요해요. 비자 발급엔 1~2주 걸려요.' },
        { off: -7, t: '알리페이 설치 + 해외 카드 연결', link: 'https://global.alipay.com/', why: '현지는 거의 모든 결제가 QR이에요. 택시·편의점도 현금을 잘 안 받아요.' },
        { off: -7, t: '구글·카카오톡·인스타 차단 대비 — 로밍 또는 eSIM으로 준비', why: '현지 와이파이에선 막혀요. 한국 통신사 로밍/eSIM 데이터로는 열려요. 지도는 고덕(Amap) 앱을 받아두세요.' }
      ] },
    hk: { name: '홍콩·마카오', region: '중국·홍콩·대만', cur: '홍콩달러(HKD) — 마카오도 HKD 사용 가능', plug: 'G타입 220V — 어댑터 필요', adapter: true,
      visa: '무비자 90일',
      ban: ['전자담배(가열·액상) — 반입 금지, 걸리면 벌금', '육류·과일 (신고 없이)'],
      pay: { cash: [1, '차찬텡 같은 작은 식당·일부 택시·마카오 택시는 현금'], card: [2, '컨택리스 카드가 대부분 돼요'], apple: [2, '컨택리스 단말에서 잘 돼요. 아이폰 지갑에 옥토퍼스 카드도 넣을 수 있어요'], samsung: [1, 'NFC 해외결제 되는 카드만 일부'], tip: '옥토퍼스 카드 하나면 지하철·버스·편의점이 다 돼요. 마카오는 현금(파타카·홍콩달러)을 조금 챙기세요.' },
      entry: [{ off: -7, t: '옥토퍼스 카드 준비 (애플페이/공항 구매)', why: '지하철·버스·편의점·트램 모두 이 카드 하나로 돼요. 아이 요금 카드는 공항에서 따로 사요.' }] },
    tw: { name: '대만', region: '중국·홍콩·대만', cur: '대만달러(TWD)', plug: 'A타입 110V — 돼지코 어댑터 필요', adapter: true,
      visa: '무비자 90일',
      ban: ['돼지고기 들어간 모든 것 (육포·소시지·고기 라면 스프) — 첫 적발에도 벌금이 아주 커요', '생과일·채소'],
      pay: { cash: [2, '야시장·노점·작은 식당은 현금만'], card: [1, '편의점·백화점·호텔은 돼요'], apple: [1, '대형점 일부'], samsung: [1, 'NFC 해외결제 되는 카드만 일부'], tip: '현금 비중이 높아요. 이지카드(悠遊卡)로 지하철·버스·편의점을 결제해요.' },
      entry: [{ off: -3, t: '대만 온라인 입국신고서 작성', link: 'https://niaspeedy.immigration.gov.tw/webacard/', why: '미리 내면 입국 때 종이를 안 써도 돼요. 가족 모두 각자 작성해요.' }] },
    vn: { name: '베트남', region: '동남아', cur: '동(VND) — 0이 많으니 계산기 앱 준비', plug: 'A·C타입 220V — 한국 플러그 대부분 사용 가능', adapter: false,
      visa: '무비자 45일 · 여권 잔여 6개월 이상',
      ban: ['육류·과일은 신고 대상', '전자담배는 판매·사용이 금지돼 있어요'],
      pay: { cash: [2, '시장·노점·작은 식당·마사지는 현금'], card: [1, '호텔·대형 마트·쇼핑몰은 돼요'], apple: [1, '대형점 일부'], samsung: [1, 'NFC 해외결제 되는 카드만 일부'], tip: '그랩 앱에 카드를 연결하면 택시·배달은 카드로 돼요. 큰 지폐는 거스름돈이 없을 수 있어요.' },
      entry: [] },
    th: { name: '태국', region: '동남아', cur: '바트(THB)', plug: 'A·B·C·O타입 220V — 한국 플러그 대부분 사용 가능', adapter: false,
      visa: '무비자 (체류 기간이 자주 바뀌니 출발 전 확인)',
      ban: ['전자담배·액상 — 반입·사용이 불법이에요 (벌금·구금)', '육류·과일 (신고 없이)'],
      pay: { cash: [2, '야시장·툭툭·노점은 현금'], card: [2, '쇼핑몰·호텔·체인점은 잘 돼요'], apple: [1, '쇼핑몰·편의점 일부'], samsung: [1, 'NFC 해외결제 되는 카드만 일부'], tip: '그랩 앱 카드 결제가 편해요. 카드 결제 시 3% 수수료를 붙이는 가게도 있어요.' },
      entry: [{ off: -3, t: '태국 전자입국신고(TDAC) 제출 — 도착 3일 이내', link: 'https://tdac.immigration.go.th/', red: true, why: '도착 3일 전부터 제출할 수 있어요. 아이도 1명씩 따로 내야 해요.' }] },
    ph: { name: '필리핀', region: '동남아', cur: '페소(PHP)', plug: 'A·B타입 220V — 어댑터 필요', adapter: true,
      visa: '무비자 30일 · 여권 잔여 6개월 이상',
      ban: ['육류·과일 (신고 없이)', '모조 총기·장난감 총도 문제될 수 있어요'],
      pay: { cash: [2, '시장·지프니·작은 식당·섬 투어는 현금'], card: [1, '쇼핑몰·호텔은 돼요'], apple: [1, '대형점 일부'], samsung: [1, 'NFC 해외결제 되는 카드만 일부'], tip: '섬·리조트 지역은 ATM이 적어요. 현금을 넉넉히, 그랩은 앱으로 카드 결제.' },
      entry: [{ off: -3, t: '필리핀 eTravel 등록 — 출발 72시간 이내', link: 'https://etravel.gov.ph/', red: true, why: '등록 QR이 없으면 체크인 카운터에서 막혀요.' }] },
    my: { name: '말레이시아', region: '동남아', cur: '링깃(MYR)', plug: 'G타입 240V — 어댑터 필요', adapter: true,
      visa: '무비자 90일',
      ban: ['육류·과일 (신고 없이)', '전자담배 액상은 주마다 규정이 달라요'],
      pay: { cash: [1, '야시장·노점 일부'], card: [2, '컨택리스 카드가 대부분 돼요'], apple: [2, '컨택리스 단말에서 잘 돼요'], samsung: [1, 'NFC 해외결제 되는 카드만 일부'], tip: '그랩·쇼핑몰·편의점 모두 카드로 돼요. 터치앤고 카드로 대중교통을 타요.' },
      entry: [{ off: -3, t: '말레이시아 디지털 입국카드(MDAC) 제출 — 도착 3일 이내', link: 'https://imigresen-online.imi.gov.my/mdac/main', red: true }] },
    sg: { name: '싱가포르', region: '동남아', cur: '싱가포르달러(SGD)', plug: 'G타입 230V — 어댑터 필요', adapter: true,
      visa: '무비자 90일',
      ban: ['껌 (판매·반입 금지)', '전자담배 — 소지만 해도 벌금', '담배는 1개비부터 세금 신고'],
      pay: { cash: [1, '호커센터 일부 가게'], card: [2, '거의 어디서나 컨택리스 카드'], apple: [2, '아주 잘 돼요. 지하철·버스도 컨택리스 카드·폰으로 바로 타요'], samsung: [1, 'NFC 해외결제 되는 카드만 일부'], tip: '비자·마스터 컨택리스 카드 하나면 교통까지 해결돼요. 현금은 조금만.' },
      entry: [{ off: -3, t: 'SG Arrival Card 제출 — 도착 3일 이내', link: 'https://eservices.ica.gov.sg/sgarrivalcard/', red: true, why: '무료예요. 비슷하게 생긴 유료 대행 사이트를 조심하세요.' }] }
  };

  const C = (s) => s.split(''); // 'ccmmmrhhhmmc' → 월별 배열

  const COURSES = [
    /* ───────── 일본 ───────── */
    { id: 'jp-kansai', c: 'jp', name: '오사카·교토·나라 + 유니버설', nights: 4, air: 'KIX', airName: '간사이공항',
      base: '난바', lat: 34.665, lon: 135.501, climate: C('ccmmwrhhhwmc'),
      tip: '난바에 숙소를 잡으면 공항·USJ·교토·나라가 모두 전철 한 번이에요.',
      days: [
        { t: '도착 · 도톤보리', s: [
          { n: '간사이공항 → 난바', q: 'Namba Station', t: '난카이 라피트 약 40분 (짐이 많으면 리무진버스)' },
          { n: '도톤보리 글리코 사인', x: ['난바역 (미도스지선)', '14번 출구 → 도보 3분', 'Namba Station Osaka Metro'], q: 'Dotonbori Glico Sign', t: '숙소에서 도보', k: 1 },
          { n: '신사이바시 상점가', x: ['신사이바시역 (미도스지선)', '6번 출구 → 바로 상점가', 'Shinsaibashi Station'], q: 'Shinsaibashi-suji', t: '도보 5분', k: 1 }],
          f: [['타코야키', 'Dotonbori takoyaki', 'k'], ['오코노미야키', 'Dotonbori okonomiyaki', 'kv'], ['이치란 라멘 도톤보리', 'Ichiran Dotonbori', '']] },
        { t: '유니버설 스튜디오 재팬', p: 3, s: [
          { n: '유니버설 스튜디오 재팬', x: ['JR 유니버설시티역', '개찰구 나와 직진 → 도보 5분', 'Universal City Station'], q: 'Universal Studios Japan', t: 'JR 유니버설시티역 (난바에서 약 25분)', k: 1,
            r: [30, 'USJ 입장권 + 닌텐도 월드 입장 확약권(익스프레스 패스)'] }],
          f: [['파크 안 키노피오 카페', 'Kinopio Cafe USJ', 'k']] },
        { t: '교토', p: 2, s: [
          { n: '후시미 이나리 신사', x: ['JR 이나리역 (나라선)', '역 앞이 바로 입구 (게이한이면 후시미이나리역 도보 5분)', 'Inari Station Kyoto'], q: 'Fushimi Inari Taisha', t: '게이한 전철 약 50분', s: 1, alt: '정상까지 2시간 — 아이와는 입구~첫 갈림길(30분)까지만' },
          { n: '기요미즈데라', q: 'Kiyomizu-dera', t: '택시 15분', s: 1, alt: '언덕길이 길어요 — 택시로 고조자카 위쪽까지 올라가기' },
          { n: '기온 · 하나미코지', x: ['기온시조역 (게이한)', '6·7번 출구 → 도보 5분', 'Gion-Shijo Station'], q: 'Hanamikoji Street', t: '도보 15분' }],
          f: [['교토 우동·소바', 'Gion udon', 'kv'], ['말차 디저트', 'Gion matcha parfait', 'kv']] },
        { t: '나라 사슴공원', p: 2, s: [
          { n: '나라공원 (사슴 센베 주기)', x: ['긴테쓰 나라역', '2번 출구 → 도보 5분', 'Kintetsu Nara Station'], q: 'Nara Park', t: '긴테쓰 난바역 → 나라역 약 40분', k: 1 },
          { n: '도다이지 대불', q: 'Todaiji', t: '도보 10분', k: 1 }],
          f: [['카키노하즈시(감잎 초밥)', 'Nara kakinoha sushi', ''], ['나라 가마메시', 'Nara kamameshi', 'k']] },
        { t: '수족관 · 오사카성', p: 1, s: [
          { n: '가이유칸 수족관', x: ['오사카코역 (주오선)', '1번 출구 → 도보 5분', 'Osakako Station'], q: 'Osaka Aquarium Kaiyukan', t: '지하철 주오선 오사카코역', k: 1 },
          { n: '덴포잔 대관람차', q: 'Tempozan Ferris Wheel', t: '도보 3분', k: 1 },
          { n: '오사카성 공원', x: ['다니마치욘초메역 (주오선·다니마치선)', '9번 출구 → 도보 10분 (JR이면 오사카조코엔역)', 'Tanimachi 4-chome Station'], q: 'Osaka Castle', t: '지하철 약 30분', k: 1 }],
          f: [['쿠시카츠 (신세카이)', 'Shinsekai kushikatsu Daruma', 'k']] },
        { t: '구로몬 시장 · 귀국', s: [
          { n: '구로몬 시장', x: ['닛폰바시역 (사카이스지선·센니치마에선)', '10번 출구 → 바로', 'Nippombashi Station'], q: 'Kuromon Market', t: '숙소에서 도보', k: 1 },
          { n: '간사이공항', q: 'Kansai International Airport', t: '난카이 라피트 약 40분 — 출발 3시간 전 도착' }],
          f: [['구로몬 시장 해산물 꼬치', 'Kuromon Market food', 'k']] }
      ] },

    { id: 'jp-tokyo', c: 'jp', name: '도쿄 + 디즈니', nights: 4, air: 'NRT', airName: '나리타·하네다공항',
      base: '도쿄역·마이하마', lat: 35.681, lon: 139.767, climate: C('ccmmwrhhhwmc'),
      tip: '디즈니 이틀이면 마이하마 숙소, 하루면 도쿄역 근처가 이동이 편해요.',
      days: [
        { t: '도착 · 아사쿠사', s: [
          { n: '공항 → 도쿄역', q: 'Tokyo Station', t: '리무진버스 약 60~80분 (유모차·짐 많을 때 편함)' },
          { n: '센소지 · 나카미세 거리', x: ['아사쿠사역 (긴자선)', '1번 출구 → 가미나리몬 바로 앞', 'Asakusa Station Ginza Line'], q: 'Senso-ji', t: '지하철 약 20분', k: 1 },
          { n: '도쿄 스카이트리', x: ['도쿄스카이트리역 (도부선) · 오시아게역', '정면 출구 → 건물과 바로 연결', 'Tokyo Skytree Station'], q: 'Tokyo Skytree', t: '도보 20분 또는 지하철 1정거장', k: 1 }],
          f: [['텐동', 'Asakusa tendon', 'k'], ['몬자야키 (쓰키시마)', 'Tsukishima monjayaki', 'k']] },
        { t: '도쿄 디즈니랜드', p: 3, s: [
          { n: '도쿄 디즈니랜드', x: ['JR 마이하마역 (게이요선)', '남쪽 출구 → 도보 5분', 'Maihama Station'], q: 'Tokyo Disneyland', t: 'JR 게이요선 마이하마역', k: 1,
            r: [30, '디즈니 날짜 지정 티켓 + 프리미어 액세스'] }],
          f: [['파크 안 레스토랑 (앱으로 모바일 오더)', 'Tokyo Disneyland restaurant', 'k']] },
        { t: '도쿄 디즈니씨', p: 2, s: [
          { n: '도쿄 디즈니씨', x: ['도쿄디즈니씨역 (디즈니 리조트 라인)', '마이하마역 옆 리조트게이트웨이역에서 2정거장 → 바로 입구', 'Tokyo DisneySea Station'], q: 'Tokyo DisneySea', t: '디즈니 리조트 라인', k: 1, r: [30, '디즈니씨 날짜 지정 티켓'] }],
          f: [] },
        { t: '오다이바', p: 2, s: [
          { n: '팀랩 플래닛', x: ['신토요스역 (유리카모메)', '개찰구 나와 도보 1분', 'Shin-toyosu Station'], q: 'teamLab Planets Tokyo', t: '유리카모메 신토요스역', k: 1, r: [14, '팀랩 플래닛 시간 지정 티켓'] },
          { n: '실물 크기 건담 (다이버시티)', x: ['다이바역 (유리카모메)', '남쪽 출구 → 도보 5분', 'Daiba Station Tokyo'], q: 'DiverCity Tokyo Plaza Gundam', t: '유리카모메 약 10분', k: 1 },
          { n: '오다이바 해변공원', q: 'Odaiba Marine Park', t: '도보 10분', k: 1 }],
          f: [['회전초밥', 'Odaiba conveyor belt sushi', 'k']] },
        { t: '시부야 · 하라주쿠', p: 1, s: [
          { n: '메이지 신궁', x: ['JR 하라주쿠역', '오모테산도 출구 → 신궁 입구 도보 1분', 'Harajuku Station'], q: 'Meiji Jingu', t: 'JR 하라주쿠역' },
          { n: '다케시타 거리', x: ['JR 하라주쿠역', '다케시타 출구 → 바로 앞', 'Harajuku Station Takeshita exit'], q: 'Takeshita Street', t: '도보 5분', k: 1 },
          { n: '포켓몬센터 시부야', x: ['시부야역', '하치코 출구 → 시부야 파르코 6층까지 도보 7분', 'Shibuya Station'], q: 'Pokemon Center Shibuya', t: 'JR 1정거장', k: 1 },
          { n: '시부야 스크램블 교차로', x: ['시부야역', '하치코 출구 → 바로 앞', 'Shibuya Station Hachiko exit'], q: 'Shibuya Scramble Crossing', t: '도보 5분' }],
          f: [['함바그', 'Shibuya hamburg steak', 'k']] },
        { t: '귀국', s: [{ n: '공항', q: 'Narita International Airport', t: '리무진버스 — 출발 3시간 전 도착' }], f: [] }
      ] },

    { id: 'jp-fukuoka', c: 'jp', name: '후쿠오카·유후인 온천', nights: 2, air: 'FUK', airName: '후쿠오카공항',
      base: '하카타역', lat: 33.590, lon: 130.420, climate: C('ccmmwrhhhwmc'),
      tip: '공항에서 하카타역까지 지하철 5분. 아이와 가기 가장 가까운 해외예요.',
      days: [
        { t: '도착 · 하카타', s: [
          { n: '후쿠오카공항 → 하카타역', x: ['하카타역 (지하철 공항선)', '하카타 출구 방향 → JR역과 연결', 'Hakata Station'], q: 'Hakata Station', t: '지하철 5분' },
          { n: '캐널시티 하카타 (분수쇼)', x: ['구시다진자마에역 (나나쿠마선)', '4번 출구 → 도보 3분', 'Kushida Jinja-mae Station'], q: 'Canal City Hakata', t: '도보 10분', k: 1 },
          { n: '나카스 포장마차 거리', x: ['나카스카와바타역 (공항선)', '1번 출구 → 강변까지 도보 5분', 'Nakasu-Kawabata Station'], q: 'Nakasu Yatai', t: '도보 10분' }],
          f: [['이치란 라멘 본점', 'Ichiran Honten Fukuoka', ''], ['모츠나베', 'Hakata motsunabe', ''], ['멘타이코 오니기리', 'Hakata mentaiko', 'k']] },
        { t: '유후인', p: 3, s: [
          { n: '유후인노모리 관광열차', x: ['JR 유후인역', '정면 출구 → 유노츠보 거리 도보 5분', 'Yufuin Station'], q: 'Yufuin Station', t: '하카타역에서 약 2시간 10분', k: 1, r: [30, '유후인노모리 지정석 (1개월 전 오전 10시 발매)'] },
          { n: '유노츠보 거리', q: 'Yunotsubo Street Yufuin', t: '도보', k: 1 },
          { n: '긴린코 호수', q: 'Lake Kinrin', t: '도보 15분' },
          { n: '가족탕 (대절 온천)', q: 'Yufuin family bath', t: '숙소 또는 도보', k: 1, r: [14, '가족탕(대절 온천) 시간 예약'] }],
          f: [['유후인 롤케이크', 'Yufuin roll cake B-speak', 'kv'], ['금상 고로케', 'Yufuin croquette', 'k']] },
        { t: '수족관 · 후쿠오카 타워', p: 1, s: [
          { n: '마린월드 우미노나카미치', x: ['JR 우미노나카미치역', '역 나와 도보 5분', 'Uminonakamichi Station'], q: 'Marine World Uminonakamichi', t: 'JR 약 30분', k: 1 },
          { n: '후쿠오카 타워', q: 'Fukuoka Tower', t: '버스 약 40분', k: 1 }],
          f: [['스시 (나가하마 시장 근처)', 'Fukuoka sushi', 'k']] },
        { t: '다자이후 · 귀국', s: [
          { n: '다자이후 텐만구', x: ['니시테츠 다자이후역 (전철로 갈 때)', '역 나와 참배길 따라 도보 5분', 'Dazaifu Station'], q: 'Dazaifu Tenmangu', t: '하카타 버스터미널 직행버스 약 40분', k: 1 },
          { n: '후쿠오카공항', q: 'Fukuoka Airport', t: '버스·지하철 약 30분 — 출발 2시간 전 도착' }],
          f: [['우메가에모치', 'Dazaifu umegaemochi', 'kv']] }
      ] },

    { id: 'jp-okinawa', c: 'jp', name: '오키나와 렌터카 여행', nights: 3, air: 'OKA', airName: '나하공항',
      base: '나하·중부 리조트', lat: 26.212, lon: 127.679, climate: C('mmwwhrhhhwwm'),
      tip: '대중교통이 불편해 렌터카가 기본이에요. 6세 미만은 카시트가 법적 의무예요.',
      extra: [
        { off: -30, t: '렌터카 예약 + 유아·아동 카시트 추가', red: true, why: '6세 미만 카시트는 일본 법적 의무예요. 성수기엔 카시트가 먼저 동나요.' },
        { off: -14, t: '국제운전면허증 발급 (경찰서·운전면허시험장)', red: true, link: 'https://www.safedriving.or.kr/', why: '없으면 렌터카를 못 빌려요. 여권·사진·면허증을 챙겨가세요.' }],
      days: [
        { t: '도착 · 국제거리', s: [
          { n: '나하공항 → 렌터카 영업소', q: 'Naha Airport', t: '렌터카 셔틀 약 15분' },
          { n: '국제거리 (고쿠사이도리)', q: 'Kokusai Dori', t: '차로 15분', k: 1 }],
          f: [['오키나와 소바', 'Naha Okinawa soba', 'k'], ['블루씰 아이스크림', 'Blue Seal Kokusai', 'kv']] },
        { t: '츄라우미 수족관', p: 3, s: [
          { n: '츄라우미 수족관', q: 'Okinawa Churaumi Aquarium', t: '차로 약 2시간', k: 1 },
          { n: '비세 후쿠기 가로수길', q: 'Bise Fukugi Tree Road', t: '차로 5분', k: 1 },
          { n: '코우리 대교 · 코우리섬', q: 'Kouri Bridge', t: '차로 30분', k: 1 }],
          f: [['아구 돼지 샤브샤브', 'Agu pork shabu Motobu', 'k']] },
        { t: '중부 · 바다 놀이', p: 2, s: [
          { n: '만좌모', q: 'Cape Manzamo', t: '차로 약 1시간' },
          { n: '트로피컬 비치 (물놀이)', q: 'Tropical Beach Ginowan', t: '차로 40분', k: 1 },
          { n: '아메리칸 빌리지', q: 'American Village Chatan', t: '차로 15분', k: 1 }],
          f: [['타코라이스', 'Chatan taco rice', 'k']] },
        { t: '귀국', s: [{ n: '렌터카 반납 → 나하공항', q: 'Naha Airport', t: '반납 후 셔틀 — 출발 2시간 30분 전 반납' }], f: [] }
      ] },

    { id: 'jp-hokkaido', c: 'jp', name: '삿포로·오타루 (눈 여행)', nights: 3, air: 'CTS', airName: '신치토세공항',
      base: '삿포로역·스스키노', lat: 43.062, lon: 141.354, climate: C('cccmmwwwmmcc'),
      tip: '2월 초엔 삿포로 눈축제가 열려요. 겨울엔 아이 방한화·장갑 여벌이 필수예요.',
      days: [
        { t: '도착 · 오도리 공원', s: [
          { n: '신치토세공항 → 삿포로역', q: 'Sapporo Station', t: 'JR 쾌속 에어포트 약 40분' },
          { n: '오도리 공원 · TV타워', x: ['오도리역 (난보쿠선·도자이선)', 'TV타워 방향 27번 출구 → 바로 앞', 'Odori Station Sapporo'], q: 'Odori Park', t: '지하철 1정거장', k: 1 }],
          f: [['수프카레', 'Sapporo soup curry', 'h'], ['징기스칸 (양고기 구이)', 'Sapporo jingisukan', '']] },
        { t: '오타루', p: 3, s: [
          { n: '오타루 운하', x: ['JR 오타루역', '중앙 출구 → 직진 도보 10분', 'Otaru Station'], q: 'Otaru Canal', t: 'JR 약 35분' },
          { n: '오르골당 본관', q: 'Otaru Music Box Museum', t: '도보 15분', k: 1 },
          { n: '르타오 본점', q: 'LeTAO Otaru', t: '도보 1분', k: 1 }],
          f: [['오타루 초밥 거리', 'Otaru sushi street', ''], ['르타오 치즈케이크', 'LeTAO Otaru', 'kv']] },
        { t: '삿포로 아이들 하루', p: 2, s: [
          { n: '시로이 코이비토 파크', x: ['미야노사와역 (도자이선)', '5번 출구 → 도보 7분', 'Miyanosawa Station'], q: 'Shiroi Koibito Park', t: '지하철 도자이선 약 20분', k: 1 },
          { n: '모이와산 로프웨이 야경', x: ['로프웨이이리구치 정류장 (노면전차)', '내려서 무료 셔틀버스 → 로프웨이 승강장', 'Ropeway Iriguchi Sapporo'], q: 'Mt. Moiwa Ropeway', t: '노면전차 + 셔틀', k: 1 }],
          f: [['미소라멘', 'Sapporo miso ramen', 'k']] },
        { t: '귀국', s: [{ n: '신치토세공항 (공항 안 도라에몽 와쿠와쿠 파크)', q: 'Doraemon Wakuwaku Sky Park', t: 'JR 약 40분 — 출발 3시간 전 도착', k: 1 }], f: [] }
      ] },

    /* ───────── 중국·홍콩·대만 ───────── */
    { id: 'cn-shanghai', c: 'cn', name: '상하이 + 디즈니', nights: 3, air: 'PVG', airName: '푸둥공항',
      base: '인민광장·와이탄', lat: 31.230, lon: 121.474, climate: C('ccmmwhhhwmmc'),
      tip: '비행 2시간이면 도착. 디즈니는 상하이 지하철 11호선으로 바로 가요.',
      days: [
        { t: '도착 · 와이탄 야경', s: [
          { n: '푸둥공항 → 시내', q: 'Longyang Road Station', t: '자기부상열차 8분 + 지하철 (택시는 약 1시간)' },
          { n: '와이탄 야경', x: ['난징동루역 (2·10호선)', '7번 출구 → 와이탄까지 도보 10분', 'East Nanjing Road Station'], q: 'The Bund Shanghai', t: '지하철 2호선 난징동루역', k: 1 },
          { n: '난징동루 보행가', q: 'Nanjing Road Pedestrian Street', t: '도보', k: 1 }],
          f: [['샤오룽바오', 'Shanghai xiaolongbao', 'k'], ['셩지엔바오 (군만두)', 'Yang\'s Dumpling Shanghai', 'k']] },
        { t: '상하이 디즈니랜드', p: 3, s: [
          { n: '상하이 디즈니랜드', x: ['디즈니역 (11호선)', '1번 출구 → 도보 10분', 'Disney Resort Station Shanghai'], q: 'Shanghai Disneyland', t: '지하철 11호선 디즈니역', k: 1, r: [14, '상하이 디즈니 날짜 지정 티켓 (공식 앱)'] }],
          f: [] },
        { t: '예원 · 동방명주', p: 2, s: [
          { n: '예원 · 성황묘', x: ['예원역 (10호선)', '1번 출구 → 도보 5분', 'Yuyuan Garden Station'], q: 'Yu Garden', t: '지하철 10호선 예원역', k: 1 },
          { n: '동방명주 타워', x: ['루자쭈이역 (2호선)', '1번 출구 → 도보 5분', 'Lujiazui Station'], q: 'Oriental Pearl Tower', t: '지하철 약 20분', k: 1 },
          { n: '상하이 해양수족관', q: 'Shanghai Ocean Aquarium', t: '도보 5분', k: 1 }],
          f: [['난샹 만두 (예원)', 'Nanxiang Mantou Dian Yu Garden', 'k']] },
        { t: '주자자오 수향마을', p: 1, s: [
          { n: '주자자오 수향마을 (나룻배)', q: 'Zhujiajiao Water Town', t: '지하철 17호선 약 1시간', k: 1 }],
          f: [['수향마을 쫑즈', 'Zhujiajiao zongzi', 'k']] },
        { t: '신톈디 · 귀국', s: [
          { n: '신톈디', x: ['신톈디역 (10·13호선)', '6번 출구 → 바로', 'Xintiandi Station'], q: 'Xintiandi Shanghai', t: '지하철' },
          { n: '푸둥공항', q: 'Shanghai Pudong International Airport', t: '자기부상열차 — 출발 3시간 전 도착' }],
          f: [] }
      ] },

    { id: 'cn-beijing', c: 'cn', name: '베이징 만리장성·자금성', nights: 3, air: 'PEK', airName: '서우두공항',
      base: '왕푸징', lat: 39.914, lon: 116.411, climate: C('ccmmwhhhwmcc'),
      tip: '자금성·천안문은 실명(여권번호) 사전 예약제예요. 아이 여권번호도 필요해요.',
      days: [
        { t: '도착 · 왕푸징', s: [
          { n: '서우두공항 → 시내', q: 'Wangfujing', t: '공항철도 + 지하철 약 1시간' },
          { n: '왕푸징 거리', x: ['왕푸징역 (1호선)', 'C1 출구 → 보행가 바로', 'Wangfujing Station'], q: 'Wangfujing Street', t: '도보', k: 1 }],
          f: [['베이징 카오야 (오리구이)', 'Quanjude Wangfujing', 'k'], ['짜장면 (자장몐)', 'Beijing zhajiangmian', 'k']] },
        { t: '자금성 · 징산공원', p: 3, s: [
          { n: '천안문 광장', x: ['톈안먼둥역 (1호선)', 'B 출구 → 광장 (여권 보안검사)', 'Tiananmen East Station'], q: 'Tiananmen Square', t: '지하철 1호선', r: [7, '천안문 광장 실명 예약'] },
          { n: '자금성 (고궁박물원)', q: 'Forbidden City', t: '도보', s: 1, alt: '매우 넓어요 — 중축선만 보고 나오는 2시간 코스 + 유모차', r: [7, '자금성 입장권 실명 예약 (7일 전 오픈, 가족 여권번호)'] },
          { n: '징산공원 전망', q: 'Jingshan Park', t: '도보 5분', s: 1, alt: '계단 약 10분 — 힘들면 공원 아래만' }],
          f: [['자금성 근처 만두집', 'Beijing jiaozi', 'k']] },
        { t: '만리장성 무톈위', p: 3, s: [
          { n: '무톈위 장성 (케이블카 + 터보건 썰매)', q: 'Mutianyu Great Wall', t: '전용차·투어 약 1시간 30분', k: 1, r: [7, '무톈위 장성 입장권·케이블카'] }],
          f: [['무톈위 마을 송어구이', 'Mutianyu trout', 'k']] },
        { t: '베이징 유니버설', p: 2, s: [
          { n: '유니버설 베이징 리조트', x: ['환구도약원역 (7호선·바퉁선)', 'C 출구 → 도보 5분', 'Universal Resort Station Beijing'], q: 'Universal Beijing Resort', t: '지하철 7호선 종점', k: 1, r: [14, '유니버설 베이징 티켓'] }],
          f: [] },
        { t: '천단공원 · 귀국', s: [
          { n: '천단공원', x: ['톈탄둥먼역 (5호선)', 'A2 출구 → 동문 바로', 'Tiantandongmen Station'], q: 'Temple of Heaven', t: '지하철 5호선', k: 1 },
          { n: '서우두공항', q: 'Beijing Capital International Airport', t: '공항철도 — 출발 3시간 전 도착' }],
          f: [] }
      ] },

    { id: 'hk-hkmo', c: 'hk', name: '홍콩·마카오 + 디즈니', nights: 3, air: 'HKG', airName: '홍콩공항',
      base: '침사추이', lat: 22.297, lon: 114.172, climate: C('mmwwhrrrhwwm'),
      tip: '홍콩 디즈니는 작아서 아이 키 기준 놀이기구가 많아요. 마카오는 페리로 1시간이에요.',
      days: [
        { t: '도착 · 심포니 오브 라이트', s: [
          { n: '홍콩공항 → 침사추이', q: 'Tsim Sha Tsui', t: 'A21 버스 약 50분 또는 AEL + 택시' },
          { n: '스타의 거리 · 심포니 오브 라이트 (20시)', x: ['이스트침사추이역', 'J 출구 → 도보 5분', 'East Tsim Sha Tsui Station'], q: 'Avenue of Stars Hong Kong', t: '도보', k: 1 },
          { n: '스타페리', x: ['침사추이역', 'E 출구 → 페리 선착장 도보 7분', 'Tsim Sha Tsui Star Ferry Pier'], q: 'Star Ferry Tsim Sha Tsui', t: '도보 5분', k: 1 }],
          f: [['팀호완 딤섬', 'Tim Ho Wan', 'k'], ['완탕면', 'Mak\'s Noodle', 'k']] },
        { t: '홍콩 디즈니랜드', p: 3, s: [
          { n: '홍콩 디즈니랜드', x: ['디즈니랜드 리조트역', '써니베이역에서 갈아타고 종점 → 입구 도보 5분', 'Disneyland Resort Station'], q: 'Hong Kong Disneyland', t: 'MTR 디즈니랜드 리조트선', k: 1, r: [14, '홍콩 디즈니 날짜 지정 티켓'] }],
          f: [] },
        { t: '마카오 당일치기', p: 2, s: [
          { n: '홍콩 → 마카오 페리', x: ['성완역 (아일랜드선)', 'D 출구 → 마카오 페리터미널 (슌탁센터)', 'Hong Kong Macau Ferry Terminal'], q: 'Hong Kong Macau Ferry Terminal', t: '터보젯 약 1시간 (여권 필요)' },
          { n: '세나도 광장', q: 'Senado Square', t: '택시·버스 15분', k: 1 },
          { n: '성 바울 성당 유적', q: 'Ruins of St. Paul\'s', t: '도보 10분', s: 1, alt: '계단 앞 광장에서 사진만' }],
          f: [['로드 스토우즈 에그타르트', 'Lord Stow\'s Bakery', 'kv'], ['포르투갈식 치킨', 'Macau Portuguese restaurant', 'k']] },
        { t: '오션파크', p: 1, s: [
          { n: '오션파크 (판다·수족관)', x: ['오션파크역 (사우스아일랜드선)', 'B 출구 → 정문 바로', 'Ocean Park Station'], q: 'Ocean Park Hong Kong', t: 'MTR 오션파크역', k: 1, r: [7, '오션파크 티켓'] }],
          f: [] },
        { t: '빅토리아 피크 · 귀국', s: [
          { n: '피크트램 · 빅토리아 피크', x: ['센트럴역', 'J2 출구 → 가든로드 피크트램역 도보 10분', 'Peak Tram Garden Road'], q: 'Peak Tram', t: 'MTR 센트럴역 + 도보', k: 1 },
          { n: '홍콩공항', q: 'Hong Kong International Airport', t: 'AEL 약 25분 — 출발 3시간 전 도착' }],
          f: [] }
      ] },

    { id: 'tw-taipei', c: 'tw', name: '타이베이 + 예스진지', nights: 3, air: 'TPE', airName: '타오위안공항',
      base: '타이베이역·시먼딩', lat: 25.047, lon: 121.517, climate: C('mmmwhhhhhwmm'),
      tip: '야시장은 저녁 6시 이후. 아이가 어리면 유모차보다 아기띠가 편해요.',
      days: [
        { t: '도착 · 야시장', s: [
          { n: '타오위안공항 → 타이베이역', q: 'Taipei Main Station', t: '공항 MRT 약 35분' },
          { n: '시먼딩', x: ['시먼역 (반난선·쑹산신뎬선)', '6번 출구 → 보행가 바로', 'Ximen Station'], q: 'Ximending', t: 'MRT 1정거장', k: 1 },
          { n: '라오허제 야시장', x: ['쑹산역 (쑹산신뎬선)', '5번 출구 → 야시장 입구 바로', 'Songshan Station Taipei'], q: 'Raohe Street Night Market', t: 'MRT 약 25분', k: 1 }],
          f: [['후자오빙 (라오허제 후추빵)', 'Fuzhou Shizu Pepper Buns Raohe', 'k'], ['지파이 (닭튀김)', 'Ximending fried chicken cutlet', 'k']] },
        { t: '예스진지', p: 3, s: [
          { n: '예류 지질공원', q: 'Yehliu Geopark', t: '투어버스 약 1시간', k: 1, r: [14, '예스진지 버스투어 (가족석)'] },
          { n: '스펀 천등 날리기', q: 'Shifen Old Street', t: '투어버스', k: 1 },
          { n: '지우펀 옛거리', q: 'Jiufen Old Street', t: '투어버스', s: 1, alt: '계단 골목이 좁고 붐벼요 — 아기띠로' }],
          f: [['지우펀 땅콩 아이스크림 롤', 'Jiufen peanut ice cream roll', 'kv'], ['토란 경단 (위위안)', 'Jiufen taro ball', 'kv']] },
        { t: '타이베이 시내', p: 2, s: [
          { n: '중정기념당 근위병 교대식 (매시 정각)', x: ['중정기념당역 (단수이신이선)', '5번 출구 → 도보 3분', 'Chiang Kai-Shek Memorial Hall Station'], q: 'Chiang Kai-shek Memorial Hall', t: 'MRT', k: 1 },
          { n: '융캉제', x: ['둥먼역 (단수이신이선·중허신루선)', '5번 출구 → 바로', 'Dongmen Station Taipei'], q: 'Yongkang Street', t: '도보 10분', k: 1 },
          { n: '타이베이 101 전망대', x: ['타이베이101/세계무역센터역 (단수이신이선)', '4번 출구 → 101몰과 바로 연결', 'Taipei 101 World Trade Center Station'], q: 'Taipei 101', t: 'MRT 약 15분', k: 1 }],
          f: [['딘타이펑 본점', 'Din Tai Fung Xinyi', 'k'], ['망고빙수', 'Smoothie House Yongkang', 'kv'], ['우육면', 'Yongkang beef noodle', '']] },
        { t: '동물원 · 마오쿵 곤돌라', p: 1, s: [
          { n: '타이베이 시립동물원 (판다관)', x: ['동물원역 (원후선 종점)', '1번 출구 → 정문 도보 3분', 'Taipei Zoo Station'], q: 'Taipei Zoo', t: 'MRT 원후선 종점', k: 1 },
          { n: '마오쿵 곤돌라', x: ['동물원역', '2번 출구 → 곤돌라 동물원역 도보 5분', 'Maokong Gondola Taipei Zoo Station'], q: 'Maokong Gondola', t: '동물원역 바로 옆', k: 1 }],
          f: [['마오쿵 찻집', 'Maokong tea house', 'kv']] },
        { t: '귀국', s: [{ n: '타오위안공항', q: 'Taoyuan International Airport', t: '공항 MRT (타이베이역 얼리 체크인 가능) — 출발 2시간 30분 전' }], f: [] }
      ] },

    /* ───────── 동남아 ───────── */
    { id: 'vn-danang', c: 'vn', name: '다낭·호이안 + 바나힐', nights: 4, air: 'DAD', airName: '다낭공항',
      base: '미케비치', lat: 16.054, lon: 108.247, climate: C('mmwhhhhhrrrr'),
      tip: '공항에서 시내까지 차로 15분. 9~12월은 우기라 실내 대안을 챙겨요.',
      days: [
        { t: '도착 · 미케비치', s: [
          { n: '다낭공항 → 미케비치', q: 'My Khe Beach', t: '그랩 약 15분 (카시트 없음 — 아이 안고 탑승 주의)' },
          { n: '미케비치', q: 'My Khe Beach', t: '숙소 앞', k: 1 },
          { n: '한시장', q: 'Han Market', t: '그랩 10분' }],
          f: [['반쎄오', 'Banh xeo Ba Duong', 'k'], ['해산물 (미케비치)', 'My Khe seafood restaurant', 'k']] },
        { t: '바나힐', p: 3, s: [
          { n: '바나힐 골든브릿지', q: 'Golden Bridge Ba Na Hills', t: '그랩 약 40분 + 케이블카', k: 1, r: [7, '바나힐 케이블카 입장권 (뷔페 포함권 비교)'] },
          { n: '판타지파크 (실내 놀이공원)', q: 'Fantasy Park Ba Na Hills', t: '바나힐 안', k: 1 }],
          f: [['바나힐 뷔페', 'Ba Na Hills buffet', 'kv']] },
        { t: '호이안 올드타운', p: 3, s: [
          { n: '코코넛 마을 바구니배', q: 'Bay Mau Coconut Forest', t: '그랩 약 40분', k: 1 },
          { n: '호이안 올드타운', q: 'Hoi An Ancient Town', t: '그랩 15분', k: 1 },
          { n: '투본강 소원등 보트 (해질녘)', q: 'Thu Bon River Hoi An', t: '도보', k: 1 }],
          f: [['반미 프엉', 'Banh Mi Phuong', 'k'], ['까오러우', 'Hoi An cao lau', 'k']] },
        { t: '빈원더스 남호이안', p: 2, s: [
          { n: '빈원더스 남호이안 (사파리·워터파크)', q: 'VinWonders Nam Hoi An', t: '그랩 약 50분', k: 1, r: [7, '빈원더스 남호이안 티켓'] }],
          f: [] },
        { t: '오행산 · 귀국', s: [
          { n: '오행산 (마블마운틴)', q: 'Marble Mountains', t: '그랩 15분', s: 1, alt: '엘리베이터로 올라가는 투이선만' },
          { n: '다낭공항', q: 'Da Nang International Airport', t: '그랩 15분 — 출발 2시간 30분 전' }],
          f: [['미꽝', 'Mi Quang Ba Mua', 'k']] }
      ] },

    { id: 'vn-nhatrang', c: 'vn', name: '나트랑 휴양 + 빈원더스', nights: 4, air: 'CXR', airName: '깜란공항',
      base: '나트랑 해변', lat: 12.238, lon: 109.196, climate: C('wwhhhhhhhrrr'),
      tip: '빈원더스는 섬에 있어 케이블카·보트로 들어가요. 하루를 통째로 비워두세요.',
      days: [
        { t: '도착 · 나트랑 해변', s: [
          { n: '깜란공항 → 시내', q: 'Nha Trang Beach', t: '택시 약 40분' },
          { n: '나트랑 해변 산책', q: 'Nha Trang Beach', t: '도보', k: 1 }],
          f: [['넴느엉 (구운 쌈)', 'Nem Nuong Dang Van Quyen', 'k'], ['해산물', 'Nha Trang seafood', 'k']] },
        { t: '빈원더스 나트랑', p: 3, s: [
          { n: '빈원더스 나트랑 (놀이공원·아쿠아리움·워터파크)', q: 'VinWonders Nha Trang', t: '케이블카·보트', k: 1, r: [7, '빈원더스 나트랑 티켓'] }],
          f: [] },
        { t: '섬 호핑투어', p: 2, s: [
          { n: '호핑투어 (스노클링)', q: 'Nha Trang island hopping', t: '투어 픽업', k: 1, r: [3, '호핑투어 예약 (아이 구명조끼 사이즈 확인)'] }],
          f: [['섬 해산물 점심', 'Hon Mun seafood', 'k']] },
        { t: '머드 온천', p: 2, s: [
          { n: '포나가르 참탑', q: 'Po Nagar Cham Towers', t: '그랩 10분', c: 1 },
          { n: '머드 온천 (아이 탕 있는 곳)', q: 'I-Resort Nha Trang', t: '그랩 10분', k: 1 }],
          f: [['반깐', 'Nha Trang banh can', 'k']] },
        { t: '귀국', s: [{ n: '깜란공항', q: 'Cam Ranh International Airport', t: '택시 40분 — 출발 2시간 30분 전' }], f: [] }
      ] },

    { id: 'th-bangkok', c: 'th', name: '방콕 시내 + 수상시장', nights: 4, air: 'BKK', airName: '수완나품공항',
      base: '시암·짜오프라야강', lat: 13.746, lon: 100.534, climate: C('hhhhhrrrrrhh'),
      tip: '왕궁·사원은 긴 바지와 어깨 가리는 옷이 필수예요 (아이도 포함).',
      days: [
        { t: '도착 · 아이콘시암', s: [
          { n: '수완나품공항 → 시내', q: 'Phaya Thai Station', t: '공항철도 약 30분' },
          { n: '아이콘시암 (실내 수상시장)', x: ['BTS 사판탁신역', '2번 출구 → 사톤 선착장 무료 셔틀보트', 'Saphan Taksin BTS Station'], q: 'ICONSIAM', t: 'BTS + 셔틀보트', k: 1 }],
          f: [['팁사마이 팟타이', 'Thipsamai Pad Thai', 'k'], ['망고 찹쌀밥', 'mango sticky rice Bangkok', 'kv']] },
        { t: '왕궁 · 왓포 · 왓아룬', p: 3, s: [
          { n: '왕궁 · 에메랄드 사원', x: ['MRT 사남차이역', '1번 출구 → 도보 10분 (수상버스면 타창 선착장)', 'Sanam Chai MRT Station'], q: 'Grand Palace Bangkok', t: '수상버스 타창 선착장', c: 1, s: 1, alt: '한낮 땡볕 — 오전 8시 30분 개장 직후로' },
          { n: '왓포 (와불)', x: ['MRT 사남차이역', '1번 출구 → 도보 5분', 'Sanam Chai MRT Station'], q: 'Wat Pho', t: '도보 10분', c: 1, k: 1 },
          { n: '왓아룬 (새벽사원)', q: 'Wat Arun', t: '나룻배 5분', c: 1 }],
          f: [['쏨땀 (매운 정도 "마이 펫" 요청)', 'Bangkok som tam', 'hv'], ['카오만가이', 'Bangkok khao man gai', 'k']] },
        { t: '아이들 하루', p: 2, s: [
          { n: '씨라이프 방콕 (시암파라곤)', x: ['BTS 시암역', '3·5번 출구 → 시암파라곤 지하 1층', 'Siam BTS Station'], q: 'SEA LIFE Bangkok Ocean World', t: 'BTS 시암역', k: 1 },
          { n: '키자니아 방콕', q: 'KidZania Bangkok', t: '같은 건물', k: 1 }],
          f: [['푸드코트 (시암파라곤)', 'Siam Paragon food hall', 'kv']] },
        { t: '수상시장 · 기찻길 시장', p: 2, s: [
          { n: '담넌사두억 수상시장', q: 'Damnoen Saduak Floating Market', t: '투어 차량 약 1시간 30분', k: 1, r: [3, '수상시장 + 매끌롱 투어 (가족 단독 차량)'] },
          { n: '매끌롱 기찻길 시장', q: 'Maeklong Railway Market', t: '차로 20분', k: 1 }],
          f: [['보트 국수', 'boat noodles', 'k']] },
        { t: '귀국', s: [{ n: '수완나품공항', q: 'Suvarnabhumi Airport', t: '공항철도 — 출발 3시간 전' }], f: [] }
      ] },

    { id: 'th-phuket', c: 'th', name: '푸껫 + 피피섬', nights: 4, air: 'HKT', airName: '푸껫공항',
      base: '빠통·카론', lat: 7.890, lon: 98.298, climate: C('hhhhrrrrrrhh'),
      tip: '5~10월은 파도가 높아 섬 투어가 취소될 수 있어요. 예비일을 하루 두세요.',
      days: [
        { t: '도착 · 빠통 비치', s: [
          { n: '푸껫공항 → 빠통', q: 'Patong Beach', t: '차로 약 1시간' },
          { n: '빠통 비치', q: 'Patong Beach', t: '도보', k: 1 }],
          f: [['똠얌꿍 (안 맵게 요청 가능)', 'Patong tom yum', 'h'], ['파인애플 볶음밥', 'Patong pineapple fried rice', 'k']] },
        { t: '피피섬', p: 3, s: [
          { n: '피피섬 스피드보트 투어', q: 'Phi Phi Islands', t: '선착장 픽업', k: 1, r: [3, '피피섬 투어 (멀미약 챙기기)'] }],
          f: [] },
        { t: '빅부다 · 올드타운', p: 2, s: [
          { n: '빅부다', q: 'Big Buddha Phuket', t: '차로 30분', c: 1 },
          { n: '푸껫 올드타운', q: 'Phuket Old Town', t: '차로 30분', k: 1 }],
          f: [['미끼 (푸껫식 국수)', 'Phuket Old Town mee hokkien', 'k']] },
        { t: '워터파크', p: 2, s: [
          { n: '안다만다 워터파크', q: 'Andamanda Phuket', t: '차로 30분', k: 1, r: [3, '워터파크 티켓'] }],
          f: [] },
        { t: '귀국', s: [{ n: '푸껫공항', q: 'Phuket International Airport', t: '차로 1시간 — 출발 3시간 전 출발' }], f: [] }
      ] },

    { id: 'ph-cebu', c: 'ph', name: '세부 리조트 + 호핑', nights: 4, air: 'CEB', airName: '막탄공항',
      base: '막탄섬 리조트', lat: 10.311, lon: 123.977, climate: C('wwhhhrrrrrrw'),
      tip: '대부분 새벽 비행이라 도착 첫날은 리조트에서 쉬는 걸로 잡았어요.',
      days: [
        { t: '도착 · 리조트', s: [
          { n: '막탄공항 → 리조트', q: 'Mactan Island resort', t: '차로 20~30분' },
          { n: '리조트 수영장 · 키즈클럽', q: 'Mactan resort', t: '리조트', k: 1 }],
          f: [['망고 셰이크', 'Cebu mango shake', 'kv']] },
        { t: '아일랜드 호핑', p: 3, s: [
          { n: '아일랜드 호핑 (날루수안·힐루뚱안)', q: 'Nalusuan Island', t: '방카 보트', k: 1, r: [3, '호핑투어 (아이 구명조끼·래시가드)'] }],
          f: [['섬 해산물 바비큐', 'Cebu island hopping lunch', 'k']] },
        { t: '세부 시티', p: 2, s: [
          { n: '마젤란 십자가', q: 'Magellan\'s Cross', t: '차로 약 40분', c: 1 },
          { n: '산토니뇨 성당', q: 'Basilica del Santo Nino', t: '도보 2분', c: 1 },
          { n: 'SM 시사이드 몰', q: 'SM Seaside City Cebu', t: '차로 20분', k: 1 }],
          f: [['주부촌 레촌 (통돼지 구이)', 'Zubuchon', 'k']] },
        { t: '리조트 데이', p: 1, s: [{ n: '리조트 물놀이 · 마사지', q: 'Mactan resort', t: '리조트', k: 1 }], f: [] },
        { t: '귀국', s: [{ n: '막탄공항', q: 'Mactan-Cebu International Airport', t: '차로 30분 — 출발 3시간 전 (새벽 비행 주의)' }], f: [] }
      ] },

    { id: 'my-kk', c: 'my', name: '코타키나발루 선셋 + 반딧불', nights: 4, air: 'BKI', airName: '코타키나발루공항',
      base: '시내·탄중아루', lat: 5.980, lon: 116.073, climate: C('hhhhhhhhhrrr'),
      tip: '세계 3대 선셋으로 꼽히는 곳이에요. 반딧불 투어는 모기 기피제가 필수예요.',
      days: [
        { t: '도착 · 워터프론트', s: [
          { n: '공항 → 시내', q: 'Kota Kinabalu Waterfront', t: '그랩 약 20분' },
          { n: '워터프론트 선셋', q: 'Kota Kinabalu Waterfront', t: '도보', k: 1 },
          { n: '필리피노 마켓 (야시장)', q: 'Filipino Market Kota Kinabalu', t: '도보 5분' }],
          f: [['야시장 해산물·꼬치', 'Filipino Market seafood', 'k'], ['락사', 'Kota Kinabalu laksa', 'h']] },
        { t: '섬 투어', p: 3, s: [
          { n: '툰구 압둘 라만 해양공원 (마누칸·사피섬)', q: 'Manukan Island', t: '제셀톤 포인트 보트 15분', k: 1 }],
          f: [] },
        { t: '반딧불 투어', p: 2, s: [
          { n: '클리아스 강 반딧불·원숭이 투어', q: 'Klias Wetlands', t: '투어 차량 약 2시간', k: 1, r: [3, '반딧불 투어 (석식 포함)'] }],
          f: [] },
        { t: '탄중아루 비치', p: 1, s: [{ n: '탄중아루 비치', q: 'Tanjung Aru Beach', t: '그랩 15분', k: 1 }], f: [['사테 (꼬치)', 'Tanjung Aru satay', 'k']] },
        { t: '귀국', s: [{ n: '코타키나발루공항', q: 'Kota Kinabalu International Airport', t: '그랩 20분 — 출발 3시간 전' }], f: [] }
      ] },

    { id: 'sg-singapore', c: 'sg', name: '싱가포르 + 유니버설·동물원', nights: 4, air: 'SIN', airName: '창이공항',
      base: '마리나베이·시티홀', lat: 1.290, lon: 103.852, climate: C('rrhhhhhhhhrr'),
      tip: '지하철·버스가 깨끗하고 유모차로 다니기 가장 편한 도시예요. 껌 반입 금지.',
      days: [
        { t: '도착 · 쥬얼 · 마리나베이', s: [
          { n: '창이공항 쥬얼 실내 폭포', q: 'Jewel Changi Airport', t: '공항 안', k: 1 },
          { n: '공항 → 시내', q: 'City Hall MRT', t: 'MRT 약 40분 또는 택시 20분' },
          { n: '스펙트라 분수쇼 (마리나베이샌즈)', x: ['베이프런트역 (서클·다운타운선)', 'C·D·E 출구 → 마리나베이샌즈 쇼핑몰과 연결', 'Bayfront MRT Station'], q: 'Spectra Light and Water Show', t: 'MRT 베이프런트역', k: 1 }],
          f: [['야쿤 카야토스트', 'Ya Kun Kaya Toast', 'kv'], ['티안티안 치킨라이스', 'Tian Tian Hainanese Chicken Rice', 'k']] },
        { t: '센토사 유니버설', p: 3, s: [
          { n: '유니버설 스튜디오 싱가포르', x: ['하버프런트역 (노스이스트·서클선)', 'E 출구 → 비보시티 3층 센토사 익스프레스 → 리조트월드역', 'HarbourFront MRT Station'], q: 'Universal Studios Singapore', t: '센토사 익스프레스', k: 1, r: [14, '유니버설 싱가포르 티켓'] },
          { n: 'S.E.A. 아쿠아리움', q: 'S.E.A. Aquarium', t: '도보 5분', k: 1 }],
          f: [] },
        { t: '가든스 바이 더 베이', p: 3, s: [
          { n: '플라워돔 · 클라우드 포레스트', x: ['베이프런트역', 'B 출구 → 가든스 바이 더 베이 도보 10분', 'Bayfront MRT Station Exit B'], q: 'Gardens by the Bay', t: 'MRT 베이프런트역', k: 1, r: [7, '플라워돔·클라우드 포레스트 티켓'] },
          { n: '칠드런스 가든 (물놀이 — 수영복)', q: 'Far East Organization Children\'s Garden', t: '도보', k: 1 },
          { n: '가든 랩소디 (19:45)', q: 'Supertree Grove', t: '도보', k: 1 }],
          f: [['사테 거리 (라우파삿)', 'Lau Pa Sat Satay Street', 'k'], ['칠리크랩', 'Jumbo Seafood Riverside', 'h']] },
        { t: '동물원 · 나이트 사파리', p: 2, s: [
          { n: '싱가포르 동물원', q: 'Singapore Zoo', t: '택시 약 30분', k: 1, r: [7, '동물원 + 나이트 사파리 티켓'] },
          { n: '나이트 사파리', q: 'Night Safari Singapore', t: '도보', k: 1 }],
          f: [] },
        { t: '차이나타운 · 귀국', s: [
          { n: '차이나타운', x: ['차이나타운역 (노스이스트·다운타운선)', 'A 출구 → 파고다 스트리트 바로', 'Chinatown MRT Station'], q: 'Chinatown Singapore', t: 'MRT' },
          { n: '창이공항', q: 'Singapore Changi Airport', t: 'MRT·택시 — 출발 3시간 전' }],
          f: [['맥스웰 호커센터', 'Maxwell Food Centre', 'kv']] }
      ] },
    /* ───────── 국내 ─────────
     * go: 'air' 국내선 · 'ktx' 기차(KTX). air/airName에 도착 공항·역을 적어요. */
    { id: 'kr-jeju', c: 'kr', go: 'air', name: '제주 한 바퀴 (렌터카)', nights: 3, air: 'CJU', airName: '제주국제공항',
      extra: [{ off: -30, t: '렌터카 + 카시트 예약', red: true, link: 'https://www.google.com/search?q=%EC%A0%9C%EC%A3%BC+%EB%A0%8C%ED%84%B0%EC%B9%B4+%EC%B9%B4%EC%8B%9C%ED%8A%B8', why: '제주는 렌터카가 있어야 편해요. 만 6세 미만은 카시트가 법으로 의무라, 렌터카를 고를 때 카시트(유료 대여)를 함께 신청하세요. 성수기엔 한 달 전에 마감돼요.' }],
      base: '제주시·애월', lat: 33.4996, lon: 126.5312, climate: C('ccmmwwrhhwmc'),
      tip: '렌터카가 거의 필수예요. 카시트를 함께 예약하고, 동쪽·서쪽을 하루씩 나눠 돌면 이동이 줄어요.',
      days: [
        { t: '도착 · 제주시', s: [
          { n: '제주공항 → 렌터카 하우스', q: '제주공항 렌터카하우스', t: '공항 5번 게이트 앞 렌터카 셔틀 약 10분' },
          { n: '용두암 해안', q: '용두암', t: '차로 10분', k: 1 },
          { n: '동문재래시장 (야시장)', q: '제주 동문재래시장', t: '차로 10분', k: 1 }],
          f: [['제주 흑돼지 구이', '제주시 흑돼지거리', 'k'], ['고기국수', '제주 고기국수 자매국수', 'k'], ['동문시장 야시장 먹거리', '동문시장 야시장', 'k']] },
        { t: '동쪽 — 성산일출봉 · 아쿠아플라넷', p: 3, s: [
          { n: '성산일출봉', q: '성산일출봉', t: '제주시에서 차로 1시간', s: 1, alt: '정상까지 계단 25분 — 아이와는 입구 옆 무료 해안 산책로까지만' },
          { n: '아쿠아플라넷 제주', q: '아쿠아플라넷 제주', t: '차로 5분', k: 1, r: [7, '아쿠아플라넷 제주 입장권 (온라인 할인)'] },
          { n: '섭지코지', q: '섭지코지', t: '차로 5분', k: 1 }],
          f: [['해녀의집 전복죽', '성산 해녀의집 전복죽', 'k'], ['갈치조림', '성산 갈치조림', 'h']] },
        { t: '서쪽 — 협재 · 오설록', p: 2, s: [
          { n: '한림공원', q: '한림공원', t: '숙소에서 차로 40분', k: 1 },
          { n: '협재해수욕장', q: '협재해수욕장', t: '차로 3분', k: 1 },
          { n: '오설록 티뮤지엄', q: '오설록 티뮤지엄', t: '차로 25분', k: 1 }],
          f: [['보말칼국수', '협재 보말칼국수', 'k'], ['녹차 아이스크림·롤케이크', '오설록 티뮤지엄 카페', 'kv']] },
        { t: '이호테우 · 귀국', s: [
          { n: '이호테우 해변 (말 등대)', q: '이호테우해변', t: '차로 15분', k: 1 },
          { n: '제주국제공항', q: '제주국제공항', t: '렌터카 반납 후 셔틀 — 출발 1시간 30분 전' }],
          f: [['몸국·해장국', '제주 은희네해장국', 'k']] }
      ] },
    { id: 'kr-busan', c: 'kr', go: 'ktx', name: '부산 바다 + 원도심', nights: 2, air: '부산역', airName: '부산역 (KTX)',
      base: '해운대', lat: 35.1587, lon: 129.1604, climate: C('ccmmwwrhhwmc'),
      tip: '해운대에 숙소를 잡으면 바다·스카이캡슐·아쿠아리움이 걸어서 다 돼요. 원도심은 하루 몰아서 가요.',
      days: [
        { t: '도착 · 해운대', s: [
          { railOnly: true, n: '부산역 → 해운대', q: '해운대역', t: '지하철 약 1시간 · 택시 약 40분' },
          { n: '해운대 해수욕장', q: '해운대해수욕장', t: '해운대역 5번 출구 → 도보 10분', k: 1 },
          { n: '씨라이프 부산 아쿠아리움', q: '씨라이프 부산아쿠아리움', t: '해변 바로 앞', k: 1, r: [3, '씨라이프 부산 아쿠아리움 입장권 (온라인 할인)'] }],
          f: [['돼지국밥', '해운대 돼지국밥', 'k'], ['해운대시장 떡볶이·어묵', '해운대시장', 'k']] },
        { t: '원도심 — 감천 · 자갈치 · 국제시장', p: 3, s: [
          { n: '감천문화마을', q: '감천문화마을', t: '택시 약 40분', s: 1, alt: '오르막·계단이 많아요 — 택시로 마을 위쪽 입구(감내어울터)까지 가서 내려오며 보기' },
          { n: '자갈치시장', q: '자갈치시장', x: ['자갈치역 (1호선)', '10번 출구 → 도보 5분', '자갈치역'], t: '택시 15분', k: 1 },
          { n: 'BIFF 광장 · 국제시장', q: '부산 국제시장', t: '도보 5분', k: 1 }],
          f: [['씨앗호떡', 'BIFF광장 씨앗호떡', 'kv'], ['밀면', '부산 밀면', 'k'], ['자갈치 회·생선구이', '자갈치시장 생선구이', 'k']] },
        { t: '스카이캡슐 · 귀가', s: [
          { n: '해운대 블루라인파크 스카이캡슐', q: '해운대 블루라인파크 미포정거장', t: '해운대 해변 동쪽 끝 도보 10분', k: 1, r: [14, '해운대 블루라인파크 스카이캡슐 예약 (주말 매진 잦음)'] },
          { railOnly: true, n: '부산역', q: '부산역', t: '지하철 약 1시간 — KTX 출발 20분 전 도착' }],
          f: [['부산역 앞 초량 만두', '초량 차이나타운 만두', 'k']] }
      ] },
    { id: 'kr-gangneung', c: 'kr', go: 'ktx', name: '강릉 · 정동진 바다', nights: 2, air: '강릉역', airName: '강릉역 (KTX)',
      base: '경포', lat: 37.7956, lon: 128.9089, climate: C('ccmmwwrhhwmc'),
      tip: '서울역·청량리역에서 KTX로 2시간이 안 걸려요. 경포에 숙소를 잡고 택시·버스로 다니면 편해요.',
      days: [
        { t: '도착 · 경포', s: [
          { railOnly: true, n: '강릉역 → 경포', q: '경포해변', t: '택시 약 15분' },
          { n: '경포해변', q: '경포해변', t: '숙소 앞', k: 1 },
          { n: '경포호 산책길 (자전거)', q: '경포호', t: '도보 5분', k: 1 }],
          f: [['초당순두부', '강릉 초당순두부마을', 'kv'], ['짬뽕순두부', '강릉 짬뽕순두부 동화가든', 'h']] },
        { t: '정동진 · 안목 커피거리', p: 3, s: [
          { n: '정동진 레일바이크', q: '정동진 레일바이크', t: '택시 약 35분', k: 1, r: [7, '정동진 레일바이크 예약'] },
          { n: '정동진 해변', q: '정동진해변', t: '도보 5분', k: 1 },
          { n: '안목해변 커피거리', q: '안목해변 커피거리', t: '택시 약 30분' }],
          f: [['장칼국수', '강릉 장칼국수', 'h'], ['감자옹심이', '강릉 감자옹심이', 'kv']] },
        { t: '아르떼뮤지엄 · 중앙시장 · 귀가', s: [
          { n: '아르떼뮤지엄 강릉', q: '아르떼뮤지엄 강릉', t: '택시 15분', k: 1, r: [3, '아르떼뮤지엄 강릉 입장권 (온라인 할인)'] },
          { n: '강릉 중앙시장', q: '강릉 중앙시장', t: '택시 15분', k: 1 },
          { railOnly: true, n: '강릉역', q: '강릉역', t: '도보 15분 · 택시 5분 — KTX 출발 20분 전' }],
          f: [['중앙시장 닭강정', '강릉 중앙시장 닭강정', 'k'], ['고로케·호떡', '강릉 중앙시장 고로케', 'kv']] }
      ] },
    { id: 'kr-gyeongju', c: 'kr', go: 'ktx', name: '경주 역사 + 놀이공원', nights: 2, air: '경주역', airName: '경주역 (KTX)',
      base: '보문관광단지', lat: 35.8436, lon: 129.2867, climate: C('ccmmwwrhhwmc'),
      tip: '보문단지에 숙소를 잡으면 경주월드·호수 산책이 가까워요. 대릉원·황리단길은 저녁 야경까지 묶어서 가요.',
      days: [
        { t: '도착 · 대릉원 · 동궁과 월지 야경', s: [
          { railOnly: true, n: '경주역 → 시내', q: '대릉원', t: '택시 약 20분 · 버스 약 40분' },
          { n: '대릉원 · 첨성대', q: '경주 대릉원', t: '도보 10분', k: 1 },
          { n: '황리단길', q: '경주 황리단길', t: '도보 5분' },
          { n: '동궁과 월지 야경', q: '경주 동궁과 월지', t: '택시 5분', k: 1 }],
          f: [['경주 쌈밥', '경주 대릉원 쌈밥', 'kv'], ['십원빵', '황리단길 십원빵', 'k']] },
        { t: '불국사 · 경주월드', p: 3, s: [
          { n: '불국사', q: '경주 불국사', t: '택시 약 20분', s: 1, alt: '계단이 있어요 — 유모차는 오른쪽 경사로로 돌아가기' },
          { n: '경주월드', q: '경주월드', t: '택시 약 20분', k: 1, r: [3, '경주월드 자유이용권 (온라인 할인)'] }],
          f: [['보문단지 한식 정식', '경주 보문단지 한정식', 'k']] },
        { t: '박물관 · 교촌마을 · 귀가', s: [
          { n: '국립경주박물관', q: '국립경주박물관', t: '택시 15분', k: 1 },
          { n: '교촌마을 (최부잣집)', q: '경주 교촌마을', t: '택시 5분' },
          { railOnly: true, n: '경주역', q: '경주역', t: '택시 약 20분 — KTX 출발 20분 전' }],
          f: [['교리김밥', '경주 교리김밥', 'k'], ['황남빵', '경주 황남빵', 'kv']] }
      ] },
    { id: 'kr-yeosu', c: 'kr', go: 'ktx', name: '여수 밤바다 · 순천만', nights: 2, air: '여수엑스포역', airName: '여수엑스포역 (KTX)',
      base: '여수 엑스포·돌산', lat: 34.7462, lon: 127.747, climate: C('ccmmwwrhhwmc'),
      tip: '엑스포역 근처에 숙소를 잡으면 아쿠아플라넷·케이블카·밤바다가 가까워요. 순천은 기차·차로 30분이에요.',
      days: [
        { t: '도착 · 아쿠아플라넷 · 밤바다', s: [
          { n: '아쿠아플라넷 여수', q: '아쿠아플라넷 여수', t: '여수엑스포역에서 도보 10분', drive: '주차 위치 먼저 확인하기', k: 1, r: [7, '아쿠아플라넷 여수 입장권 (온라인 할인)'] },
          { n: '여수 해상케이블카', q: '여수해상케이블카 돌산탑승장', t: '택시 10분', k: 1 },
          { n: '이순신광장 · 낭만포차 거리', q: '여수 이순신광장', t: '택시 10분', k: 1 }],
          f: [['게장 백반', '여수 게장백반', 'k'], ['낭만포차 해물삼합', '여수 낭만포차거리', 'h']] },
        { t: '순천만국가정원 · 순천만습지', p: 3, s: [
          { n: '순천만국가정원', q: '순천만국가정원', t: '여수엑스포역 → 순천역 기차 약 20분 + 택시 10분', k: 1 },
          { n: '스카이큐브 → 순천만습지', q: '순천만습지', t: '정원에서 무인 궤도차 약 10분', k: 1, s: 1, alt: '용산전망대는 왕복 1시간 30분 — 아이와는 갈대 데크길만 걸어요' }],
          f: [['꼬막 정식', '순천 꼬막정식', 'k']] },
        { t: '오동도 · 귀가', s: [
          { n: '오동도', q: '여수 오동도', t: '택시 10분 · 동백열차', k: 1 },
          { railOnly: true, n: '여수엑스포역', q: '여수엑스포역', t: '택시 5분 — KTX 출발 20분 전' }],
          f: [['서대회무침', '여수 서대회', ''], ['돌산 갓김치', '돌산 갓김치', 'v']] }
      ] }
  ];


  /* 아이 동반 · 겨울방학(인천 출발) 기준 추천 순위 — 직접 매긴 큐레이션 */
  const RANK = {
    'jp-tokyo': [1, '테마파크·박물관 많고 대중교통·치안 최상'],
    'jp-kansai': [2, '유니버설 + 나라 사슴공원 + 먹거리, 예약 부담 적음'],
    'jp-fukuoka': [3, '비행 1시간대, 공항이 도심과 가까워 첫 해외여행에 좋음'],
    'tw-taipei': [4, '겨울에도 따뜻하고 야시장·동물원이 재밌음'],
    'sg-singapore': [5, '치안·위생 최고, 비 와도 실내 갈 곳이 많음'],
    'hk-hkmo': [6, '겨울 건기라 날씨 좋고 디즈니까지 한 번에'],
    'vn-danang': [7, '가성비 리조트 + 바나힐, 1월 이후가 더 좋음'],
    'jp-hokkaido': [8, '겨울에만 가능한 눈놀이 — 방한 준비 필수'],
    'cn-shanghai': [9, '가깝고 디즈니가 있음, 무비자 유지 여부 확인'],
    'ph-cebu': [10, '12~5월 건기, 리조트에서 쉬는 여행'],
    /* 국내 순위 (국내끼리 따로 매겨요) */
    'kr-jeju': [1, '렌터카로 바다·아쿠아리움·놀거리 한 번에, 비행 1시간'],
    'kr-busan': [2, 'KTX 2시간 반, 바다·시장·아쿠아리움이 도시 안에'],
    'kr-gyeongju': [3, '역사 공부 + 경주월드, 보문단지 숙소가 편해요'],
    'kr-gangneung': [4, 'KTX 2시간, 바다·순두부·레일바이크'],
    'kr-yeosu': [5, '밤바다·케이블카 + 순천만정원, 아이 걷기 좋아요']
  };

  /* 왕복 항공권 1인 대략 범위 (만원, 인천 출발 이코노미·비수기 기준 직접 정한 참고값)
   * 실제 가격은 시기·항공사마다 크게 달라서 화면에 실시간 검색 링크를 함께 보여준다. */
  const FARE = {
    'jp-kansai': [20, 40], 'jp-tokyo': [25, 45], 'jp-fukuoka': [15, 35], 'jp-okinawa': [25, 45], 'jp-hokkaido': [35, 60],
    'cn-shanghai': [25, 45], 'cn-beijing': [25, 45], 'hk-hkmo': [30, 50], 'tw-taipei': [25, 45],
    'vn-danang': [30, 55], 'vn-nhatrang': [35, 60], 'th-bangkok': [40, 65], 'th-phuket': [50, 80],
    'ph-cebu': [35, 60], 'my-kk': [40, 65], 'sg-singapore': [50, 80],
    /* 국내: 제주는 국내선 왕복(김포 출발), 나머지는 KTX 왕복(서울 출발 어른 요금) */
    'kr-jeju': [10, 25], 'kr-busan': [12, 13], 'kr-gangneung': [5, 6], 'kr-gyeongju': [10, 11], 'kr-yeosu': [9, 10]
  };

  /* 인기 숙소 — trivago 검색 결과 (평점 8.5+ · 리뷰 많은 순 · 4~5성)
   * 가격은 아래 조건으로 조회한 1박 최저가(원). 날짜·인원이 바뀌면 달라진다. */
  const HOTEL_QUERY = { date: '2027-01-20', checked: '2026-12-13', who: '어른 2 · 아이 1 · 객실 1' };
  /* trivago 조회 (어른 2·아이 1 · 1박) — img 대표 사진, am 주요 시설, dist 위치, fc 무료 취소 요금, bf 조식 포함 요금, lat·lng 위치 */
  const HOTELS = {
    'kr-jeju': [
      {"n": "쉐라톤 제주 호텔", "star": 5, "score": 8.5, "reviews": 7860, "krw": 220000, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/0b/fa/37651d3c4c9663010dd4f27a4eb795a285663f780350fbd7d682d8dcfa0e", "am": "WiFi, 주차장, 에어컨, 피트니스", "dist": "제주시, 도심에서 2.5km", "fc": true, "bf": false, "lat": 33.518589, "lng": 126.517502},
      {"n": "아스타호텔", "star": 4, "score": 8.6, "reviews": 3880, "krw": 86383, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/7b/31/9bc6d13c0480676c9e5ff89ae9ea6c011cdea61c1209a14681f56997ae4c", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "제주시, 도심에서 1.0km", "fc": true, "bf": false, "lat": 33.500801, "lng": 126.52005},
      {"n": "Yeha Guesthouse", "star": 0, "score": 8.6, "reviews": 2850, "krw": 64145, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/37/9b/9c84956b36a86d1deb7d8ddd3e5ad682eef9bf4aaf970da0a1b58339e746", "am": "WiFi, 주방/간이 주방, 에어컨, 주차장", "dist": "제주시, 도심에서 1.3km", "fc": false, "bf": true, "lat": 33.499371, "lng": 126.517479},
      {"n": "슬로우 스테이 (독채)", "star": 0, "score": 9.6, "reviews": 728, "krw": 187258, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/25/16/1aa45567cb401df97811377a41782d1cda30917eed2fb3fe86aca01c8bf5", "am": "WiFi, 주방/간이 주방, 에어컨, 주차장", "dist": "제주시, 도심에서 1.0km · 공항 10분", "fc": false, "bf": false, "lat": 33.49092, "lng": 126.52992},
      {"n": "게스트하우스 레인보우 인 제주", "star": 0, "score": 8.7, "reviews": 431, "krw": 104878, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/f2/cf/efd9f5ab3c980e78805753d4fa415eefaa093ec8615977b3a4ba878dd3f0", "am": "WiFi, 주방/간이 주방, 에어컨, 주차장", "dist": "제주시, 도심에서 0.6km", "fc": true, "bf": true, "lat": 33.504211, "lng": 126.52758},
      {"n": "Mangrove Jeju City", "star": 2, "score": 8.7, "reviews": 148, "krw": 87993, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/e3/5b/463de8a51293185475d53b6e4c4347d12e3f614929af20392f64d86f0086", "am": "WiFi", "dist": "제주시, 도심에서 2.0km", "fc": false, "bf": false, "lat": 33.516769, "lng": 126.524178}
    ],
    'kr-busan': [
      {"n": "Shilla Stay Haeundae", "star": 4, "score": 8.7, "reviews": 13951, "krw": 122974, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/8c/8b/c0137af8e4458de2c2da9734c76b234c15cdfd3f6b18c18d8e218741c57c", "am": "WiFi, 주차장, 에어컨, 피트니스", "dist": "부산, 도심에서 7.9km · 해운대", "fc": true, "bf": false, "lat": 35.15987, "lng": 129.158661},
      {"n": "파라다이스 호텔 부산", "star": 5, "score": 9.0, "reviews": 12507, "krw": 285228, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/a4/14/d306ac06aa1e948d9c3a7d8366a56d02d4dc9371da83a36d357b98c87c7c", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "부산, 도심에서 8.4km · 해운대", "fc": true, "bf": false, "lat": 35.16013, "lng": 129.164688},
      {"n": "파크 하얏트 부산", "star": 5, "score": 9.2, "reviews": 9706, "krw": 360800, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/ba/9f/aaa3260e38fc3dee5bbb3e1bf0018e9e12b1f910a9a44750e68f589a537d", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "부산, 도심에서 6.5km · 마린시티", "fc": false, "bf": false, "lat": 35.15654, "lng": 129.141907},
      {"n": "The Westin Josun Busan", "star": 5, "score": 9.0, "reviews": 9240, "krw": 326700, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/b8/c1/ac171195aebf81e0cdb2e9219718734364f69bf16a2e2133c76aedf79090", "am": "WiFi, 주차장, 에어컨, 피트니스", "dist": "부산, 도심에서 7.6km · 해운대", "fc": true, "bf": false, "lat": 35.155949, "lng": 129.154068},
      {"n": "Grand Josun Busan", "star": 5, "score": 9.2, "reviews": 6423, "krw": 229680, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/f4/f3/8a0791461f88a15650f5d112331b49a6c62f48a4d0190014037a8adbef97", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "부산, 도심에서 8.2km · 해운대", "fc": true, "bf": false, "lat": 35.160019, "lng": 129.163055},
      {"n": "L7 HAEUNDAE by LOTTE HOTELS", "star": 4, "score": 9.0, "reviews": 4779, "krw": 128700, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/72/e4/cb9e77907a0813ac9b569f88bcc6c4db36093fdb34389db5cc608ea0e07c", "am": "WiFi, 주차장, 에어컨, 피트니스", "dist": "부산, 도심에서 8.0km · 해운대", "fc": true, "bf": false, "lat": 35.160099, "lng": 129.160095}
    ],
    'kr-gangneung': [
      {"n": "Seamarq Hotel", "star": 5, "score": 9.2, "reviews": 3754, "krw": 390500, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/cd/28/387ec8229d420a3f61feee7b79ab250db8af3194b811ce436e05a6d5b77b", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "강릉, 경포해변 앞", "fc": true, "bf": false, "lat": 37.797958, "lng": 128.915359},
      {"n": "Hi Ocean Gyeongpo", "star": 3, "score": 8.6, "reviews": 1093, "krw": 54048, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/a0/21/7a9896bbcaf757c3028d5102510f15ea39298b108c4cd2aef7f3e7463431", "am": "WiFi, 주차장, 에어컨", "dist": "강릉, 경포호 옆", "fc": true, "bf": false, "lat": 37.803959, "lng": 128.903427},
      {"n": "굿스테이 수 모텔", "star": 3, "score": 8.7, "reviews": 1001, "krw": 110869, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/8c/db/7419fc0fd04793ac8c5cab2b2334b4696bc91ff68e14ebd44220493ef3ac", "am": "WiFi, 에어컨", "dist": "강릉, 경포 도심에서 6.3km", "fc": true, "bf": false, "lat": 37.800251, "lng": 128.912567},
      {"n": "Gangneung S9 (펜션)", "star": 0, "score": 9.2, "reviews": 176, "krw": 92695, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/4a/5b/b5ff84e7c0fc25241edab5873f616db5809f936d17a52111cce583ac00c0", "am": "WiFi, 에어컨, 주차장", "dist": "강릉, 경포해변 근처", "fc": true, "bf": false, "lat": 37.79793, "lng": 128.91533},
      {"n": "경포엔 펜션", "star": 0, "score": 9.1, "reviews": 156, "krw": 182514, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/e9/cc/27409aaa8b8cb1bcf2d560f35f732bbcb7930579eaa05352494e6078ab03", "am": "WiFi, 주방/간이 주방, 에어컨, 주차장", "dist": "강릉, 경포호 서쪽", "fc": true, "bf": false, "lat": 37.79546, "lng": 128.885712}
    ],
    'kr-gyeongju': [
      {"n": "Lahan Select Gyeongju", "star": 5, "score": 8.6, "reviews": 7306, "krw": 171000, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/dc/2a/497c45bf8b820b48ae6e5acac77a9ce1357ce1c708513c6962581eca2558", "am": "WiFi, 주차장, 에어컨, 피트니스", "dist": "경주 보문관광단지", "fc": true, "bf": false, "lat": 35.85038, "lng": 129.277145},
      {"n": "Hilton Gyeongju", "star": 5, "score": 8.6, "reviews": 8283, "krw": 267894, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/ae/64/b106d1a37d4ae633cabe95fd7fc6edc1a803f098d1c734a8ce69b81682be", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "경주 보문관광단지", "fc": false, "bf": false, "lat": 35.84, "lng": 129.285965},
      {"n": "스위트 호텔 경주", "star": 4, "score": 9.0, "reviews": 652, "krw": 187278, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/9d/11/cc2c0f8988f07fd2e31b6e05f9a3ed8d4d3c6f8878fe90377649a266baae", "am": "WiFi, 주차장, 에어컨", "dist": "경주 보문관광단지", "fc": true, "bf": false, "lat": 35.851921, "lng": 129.27507},
      {"n": "Albescent Poolvilla", "star": 0, "score": 8.7, "reviews": 244, "krw": 225000, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/e7/71/03d8c78dd4bc7001331820cbabba3d6f0cf96aca27929fcbff0b25e27e3b", "am": "WiFi, 주방/간이 주방, 에어컨, 주차장", "dist": "경주 보문관광단지 남쪽", "fc": true, "bf": false, "lat": 35.832352, "lng": 129.277023}
    ],
    'kr-yeosu': [
      {"n": "Sono Calm Yeosu", "star": 5, "score": 8.9, "reviews": 7120, "krw": 254055, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/94/b5/d02d2e1d222e0643bff725c4ed3eb39551f57c4c0eeada3dc5c5ff186b5e", "am": "WiFi, 스파, 에어컨, 피트니스", "dist": "여수 엑스포·오동도 근처", "fc": true, "bf": false, "lat": 34.74229, "lng": 127.75428},
      {"n": "여수 베네치아 호텔 & 리조트", "star": 4, "score": 8.8, "reviews": 6599, "krw": 91259, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/80/9a/cc33c46e99b4a8b0925d4bebd18c82552e01c490fb3228555db3da891e55", "am": "WiFi, 주차장, 에어컨, 피트니스", "dist": "여수 돌산 · 케이블카 옆", "fc": true, "bf": false, "lat": 34.745762, "lng": 127.751709},
      {"n": "Shilla Stay Yeosu", "star": 4, "score": 9.0, "reviews": 3376, "krw": 87514, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/e3/20/ab2be96bc4d80d50006b02d072066653f084943b32ae082c0ab4defdbee0", "am": "WiFi, 주차장, 에어컨, 피트니스", "dist": "여수 돌산", "fc": true, "bf": false, "lat": 34.744228, "lng": 127.748581},
      {"n": "백패커스 인 여수 - 호스텔", "star": 2, "score": 8.9, "reviews": 1096, "krw": 40068, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/10/42/655422e81c983b28abb7c39fff41daf2ea2c27dafd3ec7c2746679e18e99", "am": "WiFi, 주차장, 에어컨", "dist": "여수 이순신광장 근처", "fc": true, "bf": true, "lat": 34.745209, "lng": 127.74292},
      {"n": "Grim Garden Guesthouse", "star": 2, "score": 9.0, "reviews": 433, "krw": 86500, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/0b/1e/f1efcbede4f9b0218e6885d19ce97b829c78d5b32b5e2b2de8e68e521860", "am": "WiFi, 주차장, 에어컨", "dist": "여수 원도심", "fc": true, "bf": true, "lat": 34.743301, "lng": 127.740494}
    ],
    'jp-kansai': [
      {"n": "호텔 닛코 오사카", "star": 4, "score": 8.7, "reviews": 23818, "krw": 264971, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/40/49/2745b75e4f22b99072d3b2fafd7139e1ab396ddfae54972e95a31d63e298", "am": "WiFi, 주차장, 에어컨", "dist": "Osaka City Air Terminal에서 1.0km", "fc": false, "bf": false, "lat": 34.6739, "lng": 135.49971},
      {"n": "APA HOTEL＆RESORT〈OSAKA NAMBA EKIMAE TOWER〉", "star": 3, "score": 8.5, "reviews": 18143, "krw": 166702, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/25/88/cbb79f11ed2ceb98fc007646542ba83ceb1b49520381ee7047f9c2960dd5", "am": "WiFi, 스파, 에어컨, 피트니스", "dist": "오사카, 도심에서 3.1km", "fc": true, "bf": false, "lat": 34.66621, "lng": 135.49606},
      {"n": "크로스 호텔 오사카", "star": 4, "score": 9.0, "reviews": 15698, "krw": 271014, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/54/b0/4e6773970d8b971ee2adff78ef5858a91a245e768ced2bc5ffb59622ea55", "am": "WiFi, 에어컨, 피트니스", "dist": "Osaka City Air Terminal에서 0.6km", "fc": false, "bf": false, "lat": 34.66971, "lng": 135.50076},
      {"n": "APA Hotel & Resort Midosuji Hommachi Ekimae Tower", "star": 3, "score": 8.2, "reviews": 15023, "krw": 71281, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/bd/80/b25bcf3aab43ab118b1628069f8ebb2d5813a792fe1a37dd598d580161ed", "am": "WiFi, 주차장, 에어컨", "dist": "오사카, 도심에서 1.3km", "fc": true, "bf": false, "lat": 34.68234, "lng": 135.49988},
      {"n": "The Royal Park Hotel Iconic Osaka Midosuji", "star": 4, "score": 9.0, "reviews": 10517, "krw": 197726, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/5f/79/b92c94fb89adc067e7004a9530646a4c075bf2be2e6233fe6e1a93ebd352", "am": "WiFi, 에어컨, 피트니스", "dist": "오사카, 도심에서 0.8km", "fc": true, "bf": false, "lat": 34.68718, "lng": 135.49994},
      {"n": "Osaka Marriott Miyako Hotel", "star": 5, "score": 9.1, "reviews": 10026, "krw": 316581, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/02/c0/5dadd554c0d84617da51faa9ba30bb70373a1387e0bbf712b13fbcef2ef8", "am": "WiFi, 주차장, 에어컨, 피트니스", "dist": "Osaka City Air Terminal에서 2.9km", "fc": true, "bf": false}],
    'jp-tokyo': [
      {"n": "호텔 빌라 퐁텐 도쿄-시오도메", "star": 4, "score": 8.5, "reviews": 14941, "krw": 257800, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/07/fb/0ddf0db5415bf454bf4248f86ee5d9eaedb75aaa8d9272f6a7db0dc0eb16", "am": "WiFi, 주차장, 에어컨, 피트니스", "dist": "Akihabara Station에서 3.9km", "fc": true, "bf": false, "lat": 35.66197, "lng": 139.75989},
      {"n": "호텔 몬토레 한조몬", "star": 4, "score": 8.5, "reviews": 13553, "krw": 218455, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/ed/6f/7fb95b5edd748768c44f967c665e286628b045e223e16235796a6ea5fc7c", "am": "WiFi, 주차장, 에어컨", "dist": "Akihabara Station에서 3.1km", "fc": true, "bf": false, "lat": 35.6866, "lng": 139.74213},
      {"n": "Hotel Metropolitan Tokyo Marunouchi", "star": 4, "score": 8.9, "reviews": 11729, "krw": 498302, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/a5/70/3a0d6fe94acbcf28ab9210e352cc36719161bef6d50ab1ec31920693497c", "am": "WiFi, 주차장, 에어컨, 피트니스", "dist": "Akihabara Station에서 1.7km", "fc": true, "bf": false, "lat": 35.6839, "lng": 139.76857},
      {"n": "호텔 몬토레 긴자", "star": 4, "score": 8.3, "reviews": 11301, "krw": 318493, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/cd/70/e0befb082a3c6ecffee0f83a703eadd016ca5e611b31c5c177bf416eb270", "am": "WiFi, 주차장, 에어컨", "dist": "Akihabara Station에서 2.8km", "fc": true, "bf": false, "lat": 35.67281, "lng": 139.76892},
      {"n": "karaksa hotel TOKYO STATION", "star": 3, "score": 8.8, "reviews": 9966, "krw": 274792, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/79/27/dbebc9f13b931315c29e4c60cfd5fdf756c6df4a938159c14ba8886c7a0b", "am": "WiFi, 에어컨", "dist": "도쿄, 도심에서 2.0km", "fc": true, "bf": false, "lat": 35.68205, "lng": 139.77098},
      {"n": "Hotel Grand Arc Hanzomon", "star": 3, "score": 8.8, "reviews": 7320, "krw": 202272, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/f0/43/83087e3525d8994d37108519d8c57165590b7dd200ce5df1e6922703382e", "am": "WiFi, 주차장, 에어컨", "dist": "Akihabara Station에서 3.2km", "fc": true, "bf": false}],
    'jp-fukuoka': [
      {"n": "니시테츠 그랜드 호텔", "star": 4, "score": 8.6, "reviews": 12280, "krw": 209402, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/19/ee/fe130402057333d8592860a6cc42416a320c05b241592376e09ebe6442be", "am": "WiFi, 주차장, 에어컨", "dist": "후쿠오카, 도심에서 0.6km", "fc": true, "bf": false, "lat": 33.58965, "lng": 130.39565},
      {"n": "Hotel Monte Hermana Fukuoka", "star": 4, "score": 8.5, "reviews": 11795, "krw": 118372, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/f8/e7/30ea96d074ec665150c52c3398140d5628aefe002e47b081ae39eaee3cf0", "am": "WiFi, 주차장, 에어컨", "dist": "후쿠오카, 도심에서 0.7km", "fc": false, "bf": false, "lat": 33.58521, "lng": 130.40511},
      {"n": "도미 인 하카타 기온 내추럴 핫 스프링", "star": 3, "score": 8.6, "reviews": 11769, "krw": 187935, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/bf/c6/d159f9e96f40004979b8af16b65b96257d4b3bf8ad349c8e0ad8b4e246a9", "am": "WiFi, 주차장, 에어컨", "dist": "후쿠오카, 도심에서 1.1km", "fc": true, "bf": false, "lat": 33.59371, "lng": 130.4129},
      {"n": "하카타도 도큐 REI 호텔", "star": 3, "score": 8.5, "reviews": 10775, "krw": 169991, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/7d/0d/fc9e35b4d08a8b58eebe154b448091e886ac73697420efb45b690e75fc82", "am": "WiFi, 주차장, 에어컨", "dist": "후쿠오카, 도심에서 1.5km", "fc": true, "bf": false, "lat": 33.59192, "lng": 130.41818},
      {"n": "Miyako Hotel Hakata", "star": 4, "score": 9.1, "reviews": 9843, "krw": 471794, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/56/53/9594b7fc825a95e7d5e0c22aaf36621d251ddad257ef7875b16104ad574e", "am": "WiFi, 스파, 주차장, 에어컨", "dist": "후쿠오카, 도심에서 2.0km", "fc": true, "bf": false, "lat": 33.58975, "lng": 130.42284},
      {"n": "호텔 오쿠라 후쿠오카", "star": 5, "score": 8.9, "reviews": 8013, "krw": 157538, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/be/c9/4d9edfa4979539c87b7e0de4e5b13659f5c3cdb4516a662d0f452e0a487d", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "후쿠오카, 도심에서 0.7km", "fc": true, "bf": false}],
    'jp-okinawa': [
      {"n": "Hotel Aqua Citta Naha", "star": 4, "score": 8.4, "reviews": 13315, "krw": 117842, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/c5/07/84b5d73aa89306fddea978d101b4ebf23105879a3c2041fb7bde2b474ea2", "am": "WiFi, 주차장, 에어컨", "dist": "나하, 도심에서 1.2km", "fc": true, "bf": false, "lat": 26.22224, "lng": 127.68323},
      {"n": "JR 규슈 호텔 블러섬 나하", "star": 4, "score": 9.0, "reviews": 11683, "krw": 173178, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/74/a9/269918209d11197dfc9db9c1c0ac2302877dbab363c04acd3003eba319e9", "am": "WiFi, 주차장, 에어컨", "dist": "나하, 도심에서 1.0km", "fc": true, "bf": false, "lat": 26.21735, "lng": 127.68781},
      {"n": "Hotel Gracery Naha", "star": 4, "score": 8.7, "reviews": 9877, "krw": 134855, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/b8/63/7cd3cfe0020528ca7b2c46c5640a5b3f454c7feffd11f684664594c5d80e", "am": "WiFi, 주차장, 에어컨", "dist": "나하, 도심에서 0.4km", "fc": true, "bf": false, "lat": 26.21406, "lng": 127.68268},
      {"n": "Daiwa Roynet Hotel Naha Kokusaidori", "star": 4, "score": 8.6, "reviews": 8603, "krw": 156104, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/f3/d1/3050bc44c91d6dc31d0abb8203c8c055fdf12c721b7604c8f0c4f61e4150", "am": "WiFi, 주차장, 에어컨", "dist": "나하, 도심에서 1.6km", "fc": true, "bf": false, "lat": 26.21763, "lng": 127.69362},
      {"n": "오키나와 나하나 호텔 앤드 스파", "star": 4, "score": 8.3, "reviews": 8364, "krw": 101547, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/39/63/a6d348bc38e68748e8f65358a6c652ae6f326e08ce5d42004f6f08d4e003", "am": "WiFi, 스파, 주차장, 에어컨", "dist": "나하, 도심에서 0.4km", "fc": false, "bf": false, "lat": 26.21447, "lng": 127.6762},
      {"n": "Hotel Collective", "star": 5, "score": 9.2, "reviews": 4741, "krw": 495589, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/4f/2f/ed37b9ed3c6ba9cda3117b7324e76c5cba6469e4dcea61c1c0d3a9fca8cf", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "나하, 도심에서 0.7km", "fc": true, "bf": true}],
    'jp-hokkaido': [
      {"n": "라겐트 스테이 삿포로 오도리 홋카이도", "star": 4, "score": 8.8, "reviews": 13662, "krw": 228913, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/fd/d6/2f225c114cb13eca49b6d3cf8b391918b578f0dcc7a66776eb48fabd175c", "am": "WiFi, 스파, 주차장, 에어컨", "dist": "삿포로, 도심에서 0.9km", "fc": true, "bf": false, "lat": 43.05773, "lng": 141.35081},
      {"n": "HOTEL MYSTAYS Sapporo Aspen", "star": 4, "score": 8.4, "reviews": 10719, "krw": 145105, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/85/85/aad56a276257f205e47354046b60fad90bd12949bede918fed6b47925f44", "am": "WiFi, 주차장, 에어컨", "dist": "삿포로, 도심에서 1.0km", "fc": true, "bf": false, "lat": 43.07025, "lng": 141.34886},
      {"n": "JR Inn Sapporo-eki Minami-guchi", "star": 3, "score": 8.6, "reviews": 9951, "krw": 134557, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/6f/e1/36bdeb5cdddfcf84e4684e7c7ff15d3061da34f991afed58c638070a70ea", "am": "WiFi, 주차장, 에어컨", "dist": "삿포로, 도심에서 0.3km", "fc": true, "bf": true, "lat": 43.06521, "lng": 141.35516},
      {"n": "JR 타워 호텔 닛코 삿포로", "star": 5, "score": 9.0, "reviews": 9651, "krw": 358975, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/69/42/36711e025f1786317e2baa09bf4786153a07745fbe2e801447d399aaa09f", "am": "WiFi, 스파, 주차장, 에어컨", "dist": "삿포로, 도심에서 0.7km", "fc": true, "bf": false, "lat": 43.06813, "lng": 141.35245},
      {"n": "karaksa hotel Sapporo", "star": 4, "score": 8.9, "reviews": 9513, "krw": 164711, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/5d/ab/631ba27681dbb5cd05316c51292c0374fb6666b4cc0e703214292c9bdbe7", "am": "WiFi, 스파, 주차장, 에어컨", "dist": "삿포로, 도심에서 1.0km", "fc": false, "bf": false, "lat": 43.05648, "lng": 141.35028},
      {"n": "메르쿠르 호텔 삿포로", "star": 4, "score": 8.6, "reviews": 9127, "krw": 164451, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/24/19/3ec1939208b879b06153190e2613d16a68c3a4f9b6ee0bb4e44e54925216", "am": "WiFi, 주차장, 에어컨, 피트니스", "dist": "삿포로, 도심에서 0.9km", "fc": false, "bf": false}],
    'cn-shanghai': [
      {"n": "그랜드 켐핀스키 호텔 상하이", "star": 5, "score": 9.7, "reviews": 33713, "krw": 250211, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/0f/c8/ac1b67732c8e09e581e8c5a7f45b2a7e45db5cc69ed003ade71958affd04", "am": "WiFi, 스파, 주차장, 피트니스", "dist": "상하이, 도심에서 3.6km", "fc": false, "bf": false, "lat": 31.24251, "lng": 121.50414},
      {"n": "Pudong Shangri-La, Shanghai", "star": 5, "score": 9.5, "reviews": 32076, "krw": 235913, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/f6/f0/52b5b7e1f5e057ea54f9984ac351d1699b7aa1afcee4f68b58d18ab41ba0", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "상하이, 도심에서 2.9km", "fc": false, "bf": false, "lat": 31.23543, "lng": 121.49908},
      {"n": "페어몬트 피스 호텔", "star": 5, "score": 9.7, "reviews": 23876, "krw": 471449, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/d1/e3/293152c22b61d1d62dc81d1fd9a3cd6a4ef294a5a4969890d04e8d7c7664", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "상하이, 도심에서 2.1km", "fc": true, "bf": false, "lat": 31.23904, "lng": 121.48954},
      {"n": "SSAW Boutique Hotel Shanghai Bund", "star": 4, "score": 8.6, "reviews": 21096, "krw": 113968, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/01/02/5ab4360376ffd61e917db5a13818aec6bafb216dad4efa2da171256a2e96", "am": "WiFi, 스파, 에어컨, 피트니스", "dist": "상하이, 도심에서 1.4km", "fc": true, "bf": false, "lat": 31.22777, "lng": 121.48462},
      {"n": "리츠 칼튼 상하이, 푸둥", "star": 5, "score": 9.6, "reviews": 16833, "krw": 478854, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/20/a5/d9062d4673b2eae3d36779e52ccd98087f02ed1e9764424c3e168e052c2d", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "상하이, 도심에서 3.1km", "fc": true, "bf": false, "lat": 31.23654, "lng": 121.50125},
      {"n": "그랜드 하얏트 상하이", "star": 5, "score": 8.9, "reviews": 14461, "krw": 231055, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/77/14/1198a20a1bba869123403ceb39d3aad43de5c9f955a45bc22f65e30aaf2b", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "상하이, 도심에서 3.3km", "fc": true, "bf": false}],
    'cn-beijing': [
      {"n": "그랜드 호텔 베이징", "star": 5, "score": 8.3, "reviews": 23306, "krw": 195162, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/be/77/e2cd006304d6738bf1f3881915c909ecf2764672c97f2837ad8e53e94d13", "am": "WiFi, 스파, 에어컨, 피트니스", "dist": "베이징, 도심에서 0.5km", "fc": true, "bf": false, "lat": 39.90851, "lng": 116.40764},
      {"n": "Beijing Xin Qiao", "star": 4, "score": 8.0, "reviews": 22966, "krw": 88990, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/58/d1/f639b666feaca2091ca28db966bcb4e064a6337c25a8ffc4c6cdce5c901e", "am": "WiFi, 주차장, 에어컨, 피트니스", "dist": "베이징, 도심에서 0.8km", "fc": true, "bf": false, "lat": 39.90185, "lng": 116.41694},
      {"n": "하워드 존슨 파라곤 호텔 베이징", "star": 4, "score": 8.5, "reviews": 16076, "krw": 117817, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/fa/2f/09ecda9d2707a5d2a777747a34b6ac71dc296a29f3cd19383715dc1db5d0", "am": "WiFi, 주차장, 에어컨, 피트니스", "dist": "베이징, 도심에서 1.8km", "fc": true, "bf": false, "lat": 39.90585, "lng": 116.42845},
      {"n": "Sunworld Dynasty Hotel Beijing Wangfujing", "star": 5, "score": 8.8, "reviews": 14823, "krw": 171330, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/67/09/a292576e0ee1314074e55947c3fc9c51cc98fe1865bdd7b3eea1becff02f", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "베이징, 도심에서 1.6km", "fc": true, "bf": true, "lat": 39.91825, "lng": 116.41183},
      {"n": "캐피털 호텔", "star": 5, "score": 8.4, "reviews": 13222, "krw": 125095, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/7c/e6/ff8be0ad2c22db60e2700edf8ba8771ff7edfaf8ea5109e5822ebfcc23de", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "베이징, 도심에서 0.3km", "fc": true, "bf": false, "lat": 39.90149, "lng": 116.40969},
      {"n": "Grand Hyatt Beijing", "star": 5, "score": 8.9, "reviews": 11423, "krw": 333054, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/ce/77/3beb25e1e75139e3998c720a575dd50be5c9e3d02dadd3fcbacfec993ac4", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "베이징, 도심에서 0.9km", "fc": true, "bf": false}],
    'hk-hkmo': [
      {"n": "로열 퍼시픽 호텔 앤드 타워", "star": 4, "score": 8.3, "reviews": 37845, "krw": 186754, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/29/09/e8b047e04f16f9b1da9ce6065040d8bb6b00a45a11a77a6a95c9caae9746", "am": "WiFi, 에어컨, 피트니스", "dist": "Grand Tower에서 2.0km", "fc": true, "bf": false, "lat": 22.30017, "lng": 114.16803},
      {"n": "Eaton Hk", "star": 4, "score": 8.6, "reviews": 31777, "krw": 176047, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/66/52/151300ee8ae73ec150f2ac0330abd311104b1579debbdc698358a0962993", "am": "WiFi, 주차장, 에어컨, 피트니스", "dist": "Grand Tower에서 1.1km", "fc": true, "bf": false, "lat": 22.30804, "lng": 114.17171},
      {"n": "코디스 홍콩 앳 랭함 플레이스", "star": 5, "score": 9.1, "reviews": 31719, "krw": 279378, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/f4/0a/7f6e0a3627835443c14b2bd652fa25294da5600aaf128d803e1354392c0f", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "Grand Tower에서 0.2km", "fc": false, "bf": false, "lat": 22.31818, "lng": 114.16811},
      {"n": "The Royal Garden", "star": 5, "score": 8.8, "reviews": 30799, "krw": 231792, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/48/e4/3ca939a6c9c428bc88bf0edd0e7b0d917aad2037351d151bea33272f3ca7", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "Grand Tower에서 2.3km", "fc": false, "bf": false, "lat": 22.29848, "lng": 114.1776},
      {"n": "Harbour Grand Hong Kong", "star": 5, "score": 8.6, "reviews": 30233, "krw": 229477, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/4e/6c/9c75026cd080a152bbf9a3d3bfde0237c9b6052f1f7a025c50a5862e4726", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "Grand Tower에서 3.9km", "fc": false, "bf": false, "lat": 22.28901, "lng": 114.19185},
      {"n": "호텔 아이콘", "star": 5, "score": 9.3, "reviews": 25601, "krw": 349308, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/bd/5a/982aa989c62ef72a81e357639eec28a45a49f160cb49c922fa1aa445189b", "am": "WiFi, 스파, 에어컨, 피트니스", "dist": "Grand Tower에서 2.1km", "fc": false, "bf": false}],
    'tw-taipei': [
      {"n": "Regent Taipei By Ihg", "star": 5, "score": 9.1, "reviews": 37565, "krw": 265110, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/ed/9b/21dbf775d27406eebb41c66f7b70e26dc536520d7ebf60c9dd67c2cc1f83", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "쑹산 공항에서 1.6km", "fc": true, "bf": true, "lat": 25.05416, "lng": 121.52429},
      {"n": "시저 파크 타이베이", "star": 4, "score": 8.1, "reviews": 32827, "krw": 166588, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/8b/ed/956d274cfacfbb28978b7af4e804d2b8c2c97082e1734d226e64e594510f", "am": "WiFi, 스파, 에어컨, 피트니스", "dist": "Zhongzheng District, 도심에서 0.2km", "fc": true, "bf": false, "lat": 25.04618, "lng": 121.51643},
      {"n": "시저 메트로 타이베이", "star": 5, "score": 8.2, "reviews": 32115, "krw": 107979, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/1e/5d/89d7306667b6a9937535475ab337e315bf971cfe8e13f5af47593a24b270", "am": "WiFi, 주차장, 에어컨, 피트니스", "dist": "타이페이, 도심에서 2.4km", "fc": true, "bf": false, "lat": 25.03325, "lng": 121.49989},
      {"n": "코스모스 호텔 타이베이", "star": 5, "score": 8.5, "reviews": 27679, "krw": 169677, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/c8/3f/8c8abbfbe60b459817c060c78a06c70ca1d3261af3dd75078c3b8b7dc08c", "am": "WiFi, 주차장, 에어컨, 피트니스", "dist": "Zhongzheng District, 도심에서 0.4km", "fc": true, "bf": true, "lat": 25.04638, "lng": 121.51825},
      {"n": "앰비언스 호텔 타이베이", "star": 3, "score": 9.2, "reviews": 10965, "krw": 151528, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/53/15/f1b35621dacdee28c2ffa9a132b6728277b89a71a7bc7fc614b3472e6d50", "am": "WiFi, 주차장, 에어컨", "dist": "장기석 기념관에서 1.6km", "fc": true, "bf": true, "lat": 25.04789, "lng": 121.52938},
      {"n": "Hua Shan Din by Cosmos Creation", "star": 4, "score": 9.0, "reviews": 5666, "krw": 115295, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/80/59/a43dff91c641e4911ceb33bc4aaec68511c2832db20b3f9552dc58acbe74", "am": "WiFi, 에어컨", "dist": "타이페이, 도심에서 1.4km", "fc": true, "bf": false}],
    'vn-danang': [
      {"n": "Melia Vinpearl Danang Riverfront", "star": 5, "score": 9.6, "reviews": 22006, "krw": 103268, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/a5/e5/e3941a81c97427d494e87eb1de36afe82396b770099e9641d62860ff2d9c", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "다낭, 도심에서 2.6km", "fc": false, "bf": false, "lat": 16.07083, "lng": 108.22928},
      {"n": "Furama Resort Danang", "star": 5, "score": 9.2, "reviews": 17444, "krw": 301578, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/32/0c/dc3f5c12b3dfdb2dcef647def5212ec093f57c16b02e7760970f0d42fbe3", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "다낭, 도심에서 4.1km", "fc": false, "bf": false, "lat": 16.03995, "lng": 108.25107},
      {"n": "Parosand Danang Hotel", "star": 4, "score": 9.5, "reviews": 13130, "krw": 109337, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/70/30/edc16c3ca64c9e6d280e40ca64ac8e351aabea6b6d1be623237e22815a98", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "다낭, 도심에서 3.7km", "fc": true, "bf": true, "lat": 16.06759, "lng": 108.24481},
      {"n": "풀먼 다낭 비치 리조트", "star": 5, "score": 9.3, "reviews": 10628, "krw": 252713, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/b3/9a/1f6907ae4279d657f368de165481e6633ba822f528d3ae00e89afa4a0320", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "다낭, 도심에서 4.0km", "fc": false, "bf": false, "lat": 16.04056, "lng": 108.25009},
      {"n": "Paris Deli Danang Beach Hotel", "star": 4, "score": 9.1, "reviews": 9917, "krw": 99224, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/f2/a5/dfe3e5aa219067ed877ee1db8602dcc2d9114031a082daa55d108421959b", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "다낭, 도심에서 3.6km", "fc": true, "bf": true, "lat": 16.06629, "lng": 108.2449},
      {"n": "Cicilia Hotels & Spa Danang", "star": 4, "score": 9.3, "reviews": 8752, "krw": 90058, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/fa/0b/e436ff40c613eb04aa05febec97ab5fbe8ab7fc5dd6d899805195db2a14b", "am": "WiFi, 스파, 에어컨, 피트니스", "dist": "다낭, 도심에서 3.4km", "fc": true, "bf": true}],
    'vn-nhatrang': [
      {"n": "Vinpearl Beachfront Nha Trang", "star": 5, "score": 9.6, "reviews": 32552, "krw": 97703, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/a6/ae/59a2fb5f6f180e33a3bb2bf02e2f59e7530effd20c27a2731f8d517186f9", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "냐짱, 도심에서 1.4km", "fc": true, "bf": true, "lat": 12.23293, "lng": 109.19704},
      {"n": "하바나 냐짱 호텔", "star": 5, "score": 9.1, "reviews": 11467, "krw": 90568, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/39/78/b6719ffaad53807cd9e591664dd6eaab3339d823a5560224cd5690821c2e", "am": "WiFi, 스파, 에어컨, 피트니스", "dist": "냐짱, 도심에서 0.6km", "fc": false, "bf": true, "lat": 12.2434, "lng": 109.19584},
      {"n": "쉐라톤 냐짱 호텔 & 스파", "star": 5, "score": 9.2, "reviews": 11466, "krw": 217905, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/fb/b0/5b0bd8516d0ebae8c7e6d6c52f19b867bb8d08fe0ae3b3ce9191c359d492", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "냐짱, 도심에서 0.8km", "fc": true, "bf": true, "lat": 12.24634, "lng": 109.19612},
      {"n": "Intercontinental Hotels Nha Trang By Ihg", "star": 5, "score": 9.3, "reviews": 10603, "krw": 231737, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/3f/63/0761601142e2c347c254d35bba9ddc58a2998cd616d8f9d213360656bd6c", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "냐짱, 도심에서 0.7km", "fc": false, "bf": false, "lat": 12.24501, "lng": 109.19603},
      {"n": "Novotel Nha Trang", "star": 4, "score": 9.1, "reviews": 8965, "krw": 99571, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/47/97/31c6205056e9347963b8719d08264e7995c467a618f6c9f4ff57067e8ca3", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "냐짱, 도심에서 0.9km", "fc": false, "bf": false, "lat": 12.23787, "lng": 109.19635},
      {"n": "Emerald Bay Hotel & Spa Nha Trang", "star": 5, "score": 9.1, "reviews": 5750, "krw": 63659, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/22/96/f1db3cf4f82f83d7e0e4a8a1bbf8bd443f0225bd237e535b875e486b5e1b", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "냐짱, 도심에서 2.2km", "fc": true, "bf": true}],
    'th-bangkok': [
      {"n": "파툼완 프린세스 호텔", "star": 5, "score": 9.1, "reviews": 39889, "krw": 245308, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/ab/e1/fe9adda681c0f44f804a6723d5b509245e326bc705704e0114dce6da4e8c", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "프라보롬마하랏차왕에서 4.1km", "fc": true, "bf": false, "lat": 13.7432, "lng": 100.53014},
      {"n": "Novotel Bangkok on Siam Square", "star": 4, "score": 8.6, "reviews": 35265, "krw": 209551, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/0d/a2/893def87399ff30f60e171602b3ac3f5eea7e939e75a2f131ff77abcaeb5", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "프라보롬마하랏차왕에서 4.6km", "fc": false, "bf": false, "lat": 13.74435, "lng": 100.53464},
      {"n": "그랜드 센터 포인트 호텔 라차담리", "star": 5, "score": 9.0, "reviews": 30958, "krw": 142885, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/26/c1/ed90e0812d4962034c2b02a152bdf3744a2619294394746111282b01c3e0", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "프라보롬마하랏차왕에서 5.2km", "fc": true, "bf": false, "lat": 13.74165, "lng": 100.54097},
      {"n": "SO/ Bangkok", "star": 5, "score": 9.2, "reviews": 20417, "krw": 292123, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/b9/39/88dc71759056460832f9dab97561bd76c9fcc33c1726965e6c1815c7fc0a", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "프라보롬마하랏차왕에서 6.0km", "fc": false, "bf": false, "lat": 13.72624, "lng": 100.54318},
      {"n": "InterContinental Bangkok by IHG", "star": 5, "score": 9.3, "reviews": 19542, "krw": 420801, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/be/f5/b5a4b64ff4481cbe278d1412b8625bb6bafc8aa1b48900552f5fab9f5ada", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "프라보롬마하랏차왕에서 5.3km", "fc": false, "bf": false, "lat": 13.7451, "lng": 100.54135},
      {"n": "랜드마크 방콕", "star": 5, "score": 9.0, "reviews": 16647, "krw": 197624, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/92/8e/9076f23c5576052ee1cba2f028b99ced924697b1f39f7e223174b490b090", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "프라보롬마하랏차왕에서 6.7km", "fc": true, "bf": false}],
    'th-phuket': [
      {"n": "반라이마이 비치리조트", "star": 4, "score": 8.7, "reviews": 31721, "krw": 213220, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/2f/6b/71a5182157c90e3845222464c44f34b2914cfb8215d2cbdeec659d74269a", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "파통 비치, 도심에서 0.6km", "fc": false, "bf": false, "lat": 7.88982, "lng": 98.29316},
      {"n": "아마리 푸켓", "star": 5, "score": 9.0, "reviews": 23942, "krw": 357682, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/e4/d6/2ded8a794ece977c41d6428df9427ec1fb56db10028010cd2aaffafcab5a", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "파통 비치, 도심에서 1.5km", "fc": true, "bf": true, "lat": 7.88667, "lng": 98.2857},
      {"n": "Holiday Inn Resort Phuket By Ihg", "star": 4, "score": 9.0, "reviews": 21851, "krw": 281802, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/55/b1/d1da4ef7acabf54c4074c74e3335b33945cb4f245774171a3075ee1caa90", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "파통 비치, 도심에서 0.7km", "fc": false, "bf": false, "lat": 7.8881, "lng": 98.29415},
      {"n": "푸켓 그레이스랜드 리조트 & 스파", "star": 5, "score": 8.4, "reviews": 15668, "krw": 349351, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/be/40/7e4d9d417cb804c2fd3252e8cc91d2a78b99ee4acf53b033824528fcf76f", "am": "WiFi, 스파, 에어컨, 피트니스", "dist": "파통 비치, 도심에서 1.0km", "fc": false, "bf": true, "lat": 7.90274, "lng": 98.29733},
      {"n": "Hotel Clover Patong Phuket", "star": 4, "score": 9.3, "reviews": 15421, "krw": 304392, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/74/a3/96ddc95db64be6c182a32cacb68e234c7b6cdf8cbf7ea8a31de18be0e79b", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "푸켓타운, 도심에서 9.7km", "fc": true, "bf": false, "lat": 7.89577, "lng": 98.29673},
      {"n": "DoubleTree by Hilton Phuket Banthai Resort", "star": 4, "score": 8.7, "reviews": 14377, "krw": 348871, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/41/f2/aa79d81c4dab04531a5e6f4071f99b0311b81df7f67d1c15d97f3c4defb9", "am": "WiFi, 주차장, 에어컨, 피트니스", "dist": "파통 비치, 도심에서 0.4km", "fc": false, "bf": false}],
    'ph-cebu': [
      {"n": "Shangri-La Mactan, Cebu", "star": 5, "score": 9.1, "reviews": 24321, "krw": 597734, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/b0/24/ad5bae1a393a3cebba5b864de7adb1177babb55996355c4e5498fbd80731", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "라푸라푸, 도심에서 7.8km", "fc": false, "bf": true, "lat": 10.30813, "lng": 124.02003},
      {"n": "크림슨 리조트 & 스파 막탄", "star": 5, "score": 9.0, "reviews": 19737, "krw": 244515, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/ae/2d/210c47a93d3a11b9c8ef1ba6dcd19fba3b05abe3ed3cca0aff9594f8926f", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "라푸라푸, 도심에서 7.4km", "fc": true, "bf": true, "lat": 10.29664, "lng": 124.01406},
      {"n": "뫼벤픽 호텔 막탄 아일랜드 세부", "star": 5, "score": 8.6, "reviews": 12340, "krw": 174892, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/7d/00/2ef45af83096129a699947c56f350c52f436135251080add6f27e85f8a57", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "라푸라푸, 도심에서 8.2km", "fc": false, "bf": false, "lat": 10.31052, "lng": 124.0234},
      {"n": "The Reef Island Resort Mactan, Cebu", "star": 4, "score": 9.2, "reviews": 3913, "krw": 187044, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/0b/fc/9b06face6f1214d3b562c2cf9973bb9abf98b3aceccb66607749a4aaf5d7", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "라푸라푸, 도심에서 7.5km", "fc": false, "bf": true, "lat": 10.29876, "lng": 124.01573},
      {"n": "Belmont Hotel Mactan", "star": 4, "score": 8.5, "reviews": 3308, "krw": 87143, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/29/97/6690b6c3e975514a11f5b146e46561e62286e4280e5cc78df018bb27c579", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "라푸라푸, 도심에서 7.4km", "fc": false, "bf": false, "lat": 10.30631, "lng": 124.01607},
      {"n": "Sheraton Cebu Mactan Resort", "star": 4, "score": 9.1, "reviews": 2868, "krw": 458221, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/0d/ae/f986a800bcf758b9f0b209f15fd01ee8a5897a3d23d77225dd562d01d445", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "Punta Engano, 도심에서 0.0km", "fc": true, "bf": true}],
    'my-kk': [
      {"n": "더 퍼시픽 수트라 호텔", "star": 5, "score": 8.5, "reviews": 19934, "krw": 162190, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/7a/bd/57df91c7b8eea73dcc8f25074d3e07d19cbdb9e505a17a1ca4777bb31a99", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "코타키나발루, 도심에서 1.4km", "fc": false, "bf": false, "lat": 5.96552, "lng": 116.05678},
      {"n": "더 마젤란 수테라 리조트", "star": 5, "score": 8.8, "reviews": 15458, "krw": 203214, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/ca/aa/1fcdd477acc7cf07727cb3442ec7ca26105ff185e461134d2f2da558b7c8", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "코타키나발루, 도심에서 1.2km", "fc": false, "bf": true, "lat": 5.96948, "lng": 116.05779},
      {"n": "Horizon Hotel", "star": 4, "score": 8.3, "reviews": 13074, "krw": 133073, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/19/49/4d4df9fef17aef46dda0ef0d0de7a5a1da7ca02ac55331d1df7776d02318", "am": "WiFi, 주차장, 에어컨, 피트니스", "dist": "코타키나발루, 도심에서 1.4km", "fc": true, "bf": false, "lat": 5.98236, "lng": 116.07525},
      {"n": "Le Méridien Kota Kinabalu", "star": 5, "score": 8.9, "reviews": 12615, "krw": 140619, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/db/55/b69dd0bcd62db5c29e8e094e19e8a0e3cc39268e45c55fec9c0e239ac8b6", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "코타키나발루, 도심에서 1.0km", "fc": true, "bf": false, "lat": 5.98006, "lng": 116.0716},
      {"n": "하얏트 리젠시 키나발루", "star": 5, "score": 8.6, "reviews": 12380, "krw": 133301, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/6d/f2/64a76756254c9ae885b011b70af2802dcf5ef94421f2be5349dc7359aefc", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "코타키나발루, 도심에서 1.7km", "fc": true, "bf": false, "lat": 5.98523, "lng": 116.07501},
      {"n": "Hilton Kota Kinabalu", "star": 5, "score": 9.1, "reviews": 10771, "krw": 113925, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/d0/c1/18549b21818ba93a0d8e2db1e5d4121e7e4e4886d8bdcf5514052a175d2f", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "코타키나발루, 도심에서 0.7km", "fc": false, "bf": false}],
    'sg-singapore': [
      {"n": "Marina Bay Sands", "star": 5, "score": 9.4, "reviews": 112999, "krw": 1227286, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/0e/25/3ed273397d2fb0e5f95b94062a1835716b2709d1603a4435cfd1ca9e3a87", "am": "WiFi, 주차장, 에어컨, 피트니스", "dist": "Singapore Flyer에서 0.7km", "fc": true, "bf": false, "lat": 1.28376, "lng": 103.85911},
      {"n": "칼튼 호텔 싱가포르", "star": 4, "score": 8.7, "reviews": 49578, "krw": 292797, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/16/cf/c6bc3acae06a15fe98232c9c6a786dc1c1f2cdc5bf0ecf0f5c846358938b", "am": "WiFi, 스파, 에어컨, 피트니스", "dist": "Merlion에서 1.1km", "fc": false, "bf": true, "lat": 1.29556, "lng": 103.85309},
      {"n": "풀러턴 호텔 싱가포르", "star": 5, "score": 9.3, "reviews": 30242, "krw": 521625, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/ea/a8/f607277b855427b127ee57ba0ab8a555647d55140cb1f08789b1d66687ba", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "Merlion에서 0.2km", "fc": false, "bf": false, "lat": 1.28635, "lng": 103.85307},
      {"n": "ibis Singapore on Bencoolen", "star": 4, "score": 8.3, "reviews": 27230, "krw": 224593, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/1f/18/8d5d39dd5cdc73463d4b9951e97e649ffac562b0e694dd41743219a5c76c", "am": "WiFi, 주차장, 에어컨, 피트니스", "dist": "Merlion에서 1.6km", "fc": false, "bf": false, "lat": 1.30121, "lng": 103.85252},
      {"n": "Furama RiverFront", "star": 4, "score": 8.1, "reviews": 27089, "krw": 186568, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/partner-images/4e/fb/1e1b4e5ca923ae26b1dd92e72a943cc23ab9e77b8ad3cf0fa074fd552a81", "am": "WiFi, 주차장, 에어컨, 피트니스", "dist": "Merlion에서 2.1km", "fc": false, "bf": false, "lat": 1.28779, "lng": 103.83588},
      {"n": "PARKROYAL COLLECTION Pickering, Singapore", "star": 5, "score": 9.1, "reviews": 24538, "krw": 608767, "img": "https://imgcy.trivago.com/c_fill,d_dummy.jpeg,e_sharpen:60,f_auto,h_267,q_40,w_400/hotelier-images/de/3d/c366c0c10165630b86cba6a2a87f7b78a74c5ea58235797a2ea6e7bc22a5", "am": "WiFi, 스파, 주차장, 에어컨, 피트니스", "dist": "Merlion에서 0.9km", "fc": true, "bf": false}]
  };




  /* 배로 갈 수 있는 코스 (한국 출발 국제 여객선). 운항사·시간표가 자주 바뀌어 화면에 "운항 여부 확인"을 함께 띄운다.
   * fare: 왕복 1인 대략 범위(만원, 직접 정한 참고값 — 객실 등급에 따라 크게 달라짐) */
  const FERRY = {
    'jp-fukuoka': { from: '부산항 국제여객터미널', fromQ: 'Busan Port International Passenger Terminal', to: '하카타항', toQ: 'Hakata Port International Terminal',
      time: '쾌속선 약 3~4시간 · 야간 페리는 밤에 타서 아침 도착', fare: [15, 35], search: '부산 후쿠오카 배편 예약', ops: [['뉴카멜리아 부산 후쿠오카 예약', '뉴카멜리아', '🛳️'], ['부산 후쿠오카 쾌속선 예약', '쾌속선', '🚤']],
      tip: '야간 페리는 숙박비가 하루 빠지는 대신 일정이 반나절 늦게 시작해요. 쾌속선은 파도가 높으면 결항이 잦아요.' },
    'jp-kansai': { from: '부산항 국제여객터미널', fromQ: 'Busan Port International Passenger Terminal', to: '오사카항 (코스모스퀘어)', toQ: 'Osaka Port International Ferry Terminal',
      time: '야간 페리 약 18~19시간 (오후 출발 → 다음 날 오전 도착)', fare: [30, 60], search: '부산 오사카 배편 예약', ops: [['팬스타드림 부산 오사카 예약', '팬스타', '🛳️']],
      tip: '배에서 하룻밤 자요. 가족실(개별 객실)을 잡으면 아이가 편하게 잘 수 있어요. 일정이 하루 늘어나요.' },
    'cn-beijing': { from: '인천항 국제여객터미널', fromQ: 'Incheon Port International Passenger Terminal', to: '톈진항 → 베이징 (고속철 약 30분)', toQ: 'Tianjin International Cruise Home Port',
      time: '야간 페리 약 24시간 + 톈진에서 베이징까지 기차', fare: [30, 55], search: '인천 톈진 배편 예약', ops: [['인천항 국제여객터미널 톈진 운항 시간표', '운항 시간표', '🗓️']],
      tip: '이동만 하루가 넘게 걸려요. 시간 여유가 있고 배 여행 자체를 즐기고 싶을 때 추천해요.' }
  };

  const AIRPORTS = [
    ['ICN', '인천'], ['GMP', '김포'], ['PUS', '김해(부산)'], ['CJU', '제주'], ['TAE', '대구'], ['CJJ', '청주'], ['MWX', '무안']
  ];

  /* 🎯 여행 테마 키워드 — 1단계·첫 화면에서 고르면 코스 순위가 바뀌어요. 누구나 쉽게: 누구랑(g:'who') + 어떤 여행(g:'what').
   * FIT: 코스별 점수 0~3, 순서는 STYLES와 같아요.
   * kw: 직접 적은 말에서 이 테마를 찾는 단어들 · tip: 이 테마로 갈 때 챙길 것 (일정 탭에 보여줘요) */
  const STYLES = [
    { id: 'active', g: 'what', e: '🏃', n: '아이들과 신나게 놀기', why: '아이들이 뛰어놀 곳이 많아요', kw: '신나|액티브|활동|뛰어|놀이', tip: '오전에 제일 신나는 곳, 오후엔 숙소 수영장처럼 쉬는 곳을 넣으면 아이가 덜 지쳐요.' },
    { id: 'rest', g: 'what', e: '🛋️', n: '편하게 쉬기', why: '이동이 적고 숙소에서 쉬기 좋아요', kw: '편하게 쉬|휴양|늘어지|리조트', tip: '하루 2곳만 넣고, 숙소는 수영장·라운지가 좋은 곳으로 고르세요.' },
    { id: 'quiet', g: 'what', e: '🤫', n: '조용한 쉼', why: '붐비지 않고 조용히 쉬기 좋아요', kw: '조용|힐링|쉼|휴식|여유|한적|느긋|고요|멍', tip: '유명한 곳은 문 열 때(오전 9시 전후) 가면 조용해요. 주말·연휴를 피하고, 시내 중심보다 한 정거장 떨어진 숙소가 조용해요.' },
    { id: 'hidden', g: 'what', e: '💎', n: '숨겨진 찐 여행지', why: '덜 알려진 진짜 현지 명소를 끼워 넣기 좋아요', kw: '숨겨진|찐|현지인|로컬|덜 알려|안 알려|소도시|비밀|나만', tip: '일정 탭의 "💎 숨겨진 찐 여행지"에서 하루 한 곳씩 바꿔 넣어 보세요. 현지 지도 앱 평점·최신 후기로 운영 여부를 꼭 확인하세요.' },
    { id: 'theme', g: 'what', e: '🎢', n: '테마파크', why: '디즈니·유니버설 같은 테마파크가 있어요', kw: '디즈니|유니버설|테마파크|놀이공원|놀이동산', tip: '테마파크 날은 다른 일정을 넣지 말고, 앱으로 대기 시간을 보며 움직이세요.' },
    { id: 'sea', g: 'what', e: '🏖️', n: '바다·물놀이', why: '바다·물놀이를 즐기기 좋아요', kw: '바다|물놀이|해변|수영|스노클|해수욕|섬', tip: '래시가드·아쿠아슈즈·방수팩을 챙기고, 한낮(12~15시)은 그늘에서 쉬어요.' },
    { id: 'onsen', g: 'what', e: '♨️', n: '온천', why: '온천·스파로 피로를 풀기 좋아요', kw: '온천|료칸|스파|노천|족욕|탕', tip: '가족탕(대절 온천)은 수영복 없이 가족끼리 써요. 문신이 있으면 대중탕이 안 되는 곳이 많아요.' },
    { id: 'culture', g: 'what', e: '🏛️', n: '구경·체험', why: '볼거리·체험거리가 많아요', kw: '역사|체험|박물관|구경|문화|전통|사원|절', tip: '사원·궁은 어깨·무릎을 가리는 옷이 필요한 곳이 있어요. 오디오 가이드가 있으면 아이도 덜 지루해요.' },
    { id: 'photo', g: 'what', e: '📸', n: '사진 맛집', why: '사진 찍기 좋은 풍경·야경이 많아요', kw: '사진|인생샷|감성|예쁜|야경|풍경|뷰', tip: '해 뜨고 1시간·해 지기 전 1시간이 가장 예쁘게 나와요. 유명 포토존은 아침 일찍 가야 줄이 없어요.' },
    { id: 'food', g: 'what', e: '🍜', n: '맛있는 것 먹기', why: '먹거리가 유명해요', kw: '맛집|먹방|미식|음식|먹으러|먹거리|시장', tip: '일정 탭 "이 날 맛집 순위"에서 웨이팅 팁을 보고, 인기 집은 문 열 때나 오후 3~5시에 가세요.' },
    { id: 'shop', g: 'what', e: '🛍️', n: '쇼핑', why: '쇼핑·면세가 즐거워요', kw: '쇼핑|면세|기념품|아울렛|드럭|돈키호테', tip: '여권을 들고 다니면 면세가 바로 돼요. 쇼핑은 짐 늘어나니 마지막 날 쪽으로 몰아요.' },
    { id: 'budget', g: 'what', e: '💰', n: '가성비', why: '항공·숙소·물가가 싸서 부담이 적어요', kw: '가성비|저렴|싸게|알뜰|저예산|돈 적게|가격', tip: '화·수요일 출발이 싸요. 항공권은 가격 알림을 걸고, 숙소는 무료 취소로 먼저 잡아 두세요.' },
    { id: 'easy', g: 'what', e: '✈️', n: '가깝고 편하게', why: '비행이 짧고 다니기 쉬워요', kw: '가까|짧게|비행 짧|첫 해외|처음', tip: '오전 출발·오후 귀국 비행기를 고르면 첫날·마지막 날도 알차요.' },
    { id: 'mom', g: 'who', e: '👩‍👧', n: '엄마랑 여행', why: '엄마와 함께 걷고 먹고 사진 찍기 좋아요', kw: '엄마|모녀|어머니|모자|딸이랑|아들이랑', tip: '하루 2~3곳만, 카페·사진 찍을 곳을 꼭 넣어요. 쇼핑 시간을 따로 잡고, 숙소는 욕조 있는 방이 좋아요.' },
    { id: 'parents', g: 'who', e: '👴', n: '부모님 효도 여행', why: '걷기 편하고 쉬엄쉬엄 다니기 좋아요', kw: '부모님|효도|어르신|아빠|아버지|할머니|할아버지|시부모|장인|장모', tip: '계단·오르막이 적은 곳, 앉아서 보는 곳 위주로. 택시를 아끼지 말고, 한식이 그리울 때를 위해 컵라면·김을 챙기세요.' },
    { id: 'friends', g: 'who', e: '👯', n: '친구랑 여행', why: '함께 놀고 먹고 밤까지 즐기기 좋아요', kw: '친구|우정|동창|동기|커플|연인|둘이', tip: '경비는 예산 탭 "누가 냈나"로 바로 나눠요. 밤 일정은 숙소 가까운 곳으로 잡으면 편해요.' }
  ];
  const FIT_BASE = { // [놀기, 쉬기, 테마파크, 바다, 구경, 먹거리, 짧은 비행]
    'jp-kansai': [3, 1, 3, 0, 3, 3, 2], 'jp-tokyo': [3, 1, 3, 0, 2, 2, 2], 'jp-fukuoka': [1, 3, 0, 0, 1, 3, 3],
    'jp-okinawa': [2, 2, 0, 3, 0, 1, 2], 'jp-hokkaido': [3, 1, 0, 0, 1, 3, 2], 'cn-shanghai': [2, 0, 3, 0, 2, 2, 2],
    'cn-beijing': [2, 0, 2, 0, 3, 1, 1], 'hk-hkmo': [3, 0, 3, 0, 2, 3, 1], 'tw-taipei': [2, 1, 0, 0, 2, 3, 2],
    'vn-danang': [3, 3, 2, 3, 2, 2, 1], 'vn-nhatrang': [2, 3, 2, 3, 0, 1, 1], 'th-bangkok': [1, 1, 0, 0, 3, 3, 0],
    'th-phuket': [3, 2, 1, 3, 0, 1, 0], 'ph-cebu': [2, 3, 0, 3, 0, 0, 1], 'my-kk': [2, 2, 0, 3, 1, 1, 1],
    'sg-singapore': [3, 1, 3, 1, 2, 2, 0],
    'kr-jeju': [3, 2, 0, 3, 1, 2, 3], 'kr-busan': [2, 1, 0, 3, 2, 3, 3], 'kr-gangneung': [2, 2, 0, 3, 1, 2, 3],
    'kr-gyeongju': [3, 1, 2, 0, 3, 1, 3], 'kr-yeosu': [2, 2, 0, 2, 2, 3, 3]
  };
  const FIT_MORE = { // [조용한 쉼, 숨겨진, 온천, 사진, 쇼핑, 가성비, 엄마랑, 부모님, 친구랑]
    'jp-kansai': [1, 2, 1, 3, 3, 1, 3, 2, 3], 'jp-tokyo': [0, 1, 0, 3, 3, 0, 3, 1, 3], 'jp-fukuoka': [3, 2, 3, 2, 2, 2, 3, 3, 2],
    'jp-okinawa': [3, 2, 0, 3, 1, 1, 2, 2, 2], 'jp-hokkaido': [2, 2, 3, 3, 1, 0, 3, 3, 2], 'cn-shanghai': [0, 1, 0, 2, 2, 2, 1, 1, 2],
    'cn-beijing': [0, 1, 0, 2, 1, 2, 1, 2, 1], 'hk-hkmo': [0, 1, 0, 3, 3, 0, 2, 1, 3], 'tw-taipei': [1, 2, 2, 3, 2, 3, 3, 3, 3],
    'vn-danang': [2, 1, 0, 3, 1, 3, 3, 3, 3], 'vn-nhatrang': [3, 1, 1, 2, 1, 3, 2, 2, 2], 'th-bangkok': [0, 1, 0, 2, 3, 3, 3, 2, 3],
    'th-phuket': [2, 1, 0, 3, 1, 2, 2, 2, 3], 'ph-cebu': [3, 2, 0, 2, 0, 2, 1, 2, 2], 'my-kk': [3, 3, 0, 3, 0, 3, 1, 2, 2],
    'sg-singapore': [1, 0, 0, 3, 3, 0, 2, 2, 2],
    'kr-jeju': [2, 2, 0, 3, 1, 2, 3, 3, 3], 'kr-busan': [0, 2, 1, 3, 2, 3, 3, 2, 3], 'kr-gangneung': [3, 2, 0, 3, 0, 3, 3, 3, 3],
    'kr-gyeongju': [2, 2, 1, 3, 0, 3, 2, 3, 2], 'kr-yeosu': [2, 3, 0, 3, 0, 3, 3, 3, 3]
  };
  const BASE_IDS = ['active', 'rest', 'theme', 'sea', 'culture', 'food', 'easy'], MORE_IDS = ['quiet', 'hidden', 'onsen', 'photo', 'shop', 'budget', 'mom', 'parents', 'friends'];
  const FIT = {};
  Object.keys(FIT_BASE).forEach((cid) => { FIT[cid] = STYLES.map((st) => { const i = BASE_IDS.indexOf(st.id); return i >= 0 ? FIT_BASE[cid][i] : FIT_MORE[cid][MORE_IDS.indexOf(st.id)]; }); });

  /* 💎 숨겨진 찐 여행지 — 코스 근처의 덜 알려진 곳 (일정 탭에서 보여줘요). 운영·교통은 바뀔 수 있어요. */
  const HIDDEN = {
    'kr-jeju': [{ n: '사려니숲길', q: '사려니숲길', why: '삼나무 숲 평지 산책길. 붐비는 오름 대신 조용히 걸어요.' }, { n: '종달리 해안도로', q: '종달리 해안도로', why: '성산 옆 조용한 해안 드라이브. 수국 철(6~7월)이 특히 예뻐요.' }, { n: '저지오름', q: '저지오름', why: '서쪽의 낮은 숲 오름. 아이와 30분이면 둘레를 돌아요.' }],
    'kr-busan': [{ n: '흰여울문화마을', q: '흰여울문화마을', why: '영도 바닷가 절벽 마을. 바다를 끼고 평지 산책로가 이어져요.' }, { n: '아홉산숲', q: '아홉산숲', why: '기장의 대나무 숲. 해운대에서 차로 30분, 조용하고 시원해요.' }],
    'kr-gangneung': [{ n: '사천진 해변', q: '사천진해변', why: '경포 북쪽의 한적한 바다. 바닷가 카페가 몇 곳 있어요.' }, { n: '선교장', q: '강릉 선교장', why: '오래된 양반 가옥. 넓은 마당과 연못을 천천히 둘러봐요.' }],
    'kr-gyeongju': [{ n: '양동마을', q: '경주 양동마을', why: '유네스코 세계유산 전통 마을. 시내보다 훨씬 조용해요.' }, { n: '주상절리 파도소리길', q: '경주 양남 주상절리', why: '바닷가 돌기둥을 따라 걷는 데크길. 시내에서 차로 40분.' }],
    'kr-yeosu': [{ n: '향일암', q: '여수 향일암', why: '돌산 끝 바위 절벽의 암자. 일출 명소예요. 계단이 있어요.' }, { n: '낙안읍성', q: '순천 낙안읍성', why: '사람이 실제로 사는 초가 마을 성곽. 순천에서 차로 40분.' }],
    'jp-kansai': [{ n: '우지 (뵤도인·말차 거리)', q: 'Uji Byodoin', why: '교토에서 전철 30분. 10엔 동전 속 뵤도인과 말차 디저트 골목이 조용해요.' }, { n: '미노오 폭포 산책길', q: 'Minoo Waterfall', why: '오사카 시내에서 40분. 계곡 따라 걷고 단풍잎 튀김을 맛봐요.' }, { n: '나카노시마 장미정원', q: 'Nakanoshima Rose Garden', why: '도심 속 강변 공원. 5·10월 장미철이 예뻐요.' }],
    'jp-tokyo': [{ n: '야나카 긴자 (옛 골목)', q: 'Yanaka Ginza', why: '옛 도쿄 분위기의 상점가. 고양이 마을로도 알려져 있어요.' }, { n: '기치조지 이노카시라 공원', q: 'Inokashira Park', why: '호수 오리배와 작은 동물원이 있어 아이와 쉬어 가기 좋아요.' }, { n: '가마쿠라·에노시마', q: 'Enoshima', why: '도쿄에서 1시간. 바닷가 전철(에노덴)과 대불이 있어요.' }],
    'jp-fukuoka': [{ n: '이토시마 바닷가', q: 'Itoshima Futamigaura', why: '하카타에서 차로 40분. 바다 위 부부바위와 바닷가 카페가 유명해요.' }, { n: '노코노시마 꽃섬', q: 'Nokonoshima Island Park', why: '배로 10분. 계절 꽃밭이 섬 언덕을 덮어요.' }, { n: '야나가와 뱃놀이', q: 'Yanagawa river cruise', why: '수로를 뱃사공이 노 저어 가요. 장어 찜밥이 명물이에요.' }],
    'jp-okinawa': [{ n: '비세 후쿠기 가로수길', q: 'Bise Fukugi Tree Road', why: '츄라우미 바로 옆, 오래된 나무 터널 마을길. 자전거로 돌아요.' }, { n: '니라이카나이 다리', q: 'Nirai Kanai Bridge', why: '남부 해안도로의 바다 전망 커브 다리. 드라이브 사진 명소예요.' }, { n: '미바루 비치 글라스보트', q: 'Mibaru Beach', why: '바닥이 유리인 배로 물고기를 봐요. 관광객이 적은 남부 해변이에요.' }],
    'jp-hokkaido': [{ n: '조잔케이 온천', q: 'Jozankei Onsen', why: '삿포로에서 버스 1시간. 계곡 속 온천 마을, 당일 온천도 돼요.' }, { n: '모에레누마 공원', q: 'Moerenuma Park', why: '조각가가 설계한 거대한 공원. 겨울엔 눈썰매를 타요.' }],
    'cn-shanghai': [{ n: '치바오 고진 (七宝古镇)', q: 'Qibao Ancient Town', why: '지하철로 가는 물의 마을. 주자자오보다 가깝고 덜 붐벼요.' }, { n: '우캉루 산책', q: 'Wukang Road Shanghai', why: '플라타너스 길과 옛 서양식 건물. 천천히 걷기 좋아요.' }, { n: '1933 라오창팡', q: '1933 Shanghai', why: '옛 도축장을 바꾼 독특한 건물. 사진 찍기 좋아요.' }],
    'cn-beijing': [{ n: '징산 공원 (자금성 전망)', q: 'Jingshan Park', why: '자금성 북문 바로 앞 언덕. 자금성 지붕이 한눈에 보여요.' }, { n: '스차하이 후통', q: 'Shichahai Hutong', why: '호숫가 옛 골목을 인력거나 자전거로 돌아요.' }, { n: '798 예술구', q: '798 Art District', why: '옛 공장 지대의 갤러리·카페 거리예요.' }],
    'hk-hkmo': [{ n: '타이오 어촌 마을', q: 'Tai O Fishing Village', why: '수상 가옥 마을. 운 좋으면 분홍 돌고래를 보는 배를 타요.' }, { n: '람마섬', q: 'Lamma Island', why: '배로 30분. 차 없는 섬길을 걷고 해산물을 먹어요.' }, { n: '콜로안 빌리지 (마카오)', q: 'Coloane Village Macau', why: '마카오 남쪽 작은 포르투갈풍 마을. 에그타르트 원조 가게가 있어요.' }],
    'tw-taipei': [{ n: '베이터우 온천', q: 'Beitou Hot Spring', why: 'MRT로 가는 온천 마을. 무료 온천 박물관·족욕을 즐겨요.' }, { n: '다다오청 옛 거리', q: 'Dadaocheng', why: '옛 상점가와 강변 노을. 차·말린 과일 가게가 많아요.' }, { n: '마오콩 곤돌라', q: 'Maokong Gondola', why: '바닥 유리 곤돌라로 차밭 언덕에 올라 차를 마셔요.' }],
    'vn-danang': [{ n: '손짜 반도 (린응사)', q: 'Linh Ung Pagoda Son Tra', why: '바다를 내려다보는 큰 해수관음상. 원숭이를 만나기도 해요.' }, { n: '깜탄 코코넛 마을', q: 'Cam Thanh Coconut Village', why: '동그란 바구니배를 타고 야자수 숲 물길을 돌아요.' }, { n: '탄하 도자기 마을', q: 'Thanh Ha Pottery Village', why: '호이안 옆 도자기 마을. 아이와 물레 체험을 해요.' }],
    'vn-nhatrang': [{ n: '바호 폭포', q: 'Ba Ho Waterfall', why: '시내에서 25km. 바위를 따라 오르는 계곡 물놀이예요.' }, { n: '혼총 바위', q: 'Hon Chong Promontory', why: '바다로 뻗은 큰 바위들. 일출이 예뻐요.' }],
    'th-bangkok': [{ n: '방끄라짜오 (초록 자전거길)', q: 'Bang Krachao', why: '도심 옆 강 건너 녹지. 자전거로 정글 같은 길을 달려요.' }, { n: '꼬끄렛 섬', q: 'Koh Kret', why: '강 위 작은 섬의 도자기 마을. 주말 시장이 열려요.' }, { n: '딸랏 너이 골목', q: 'Talat Noi', why: '벽화와 오래된 중국풍 집이 있는 강변 골목이에요.' }],
    'th-phuket': [{ n: '나이한 해변', q: 'Nai Harn Beach', why: '빠통보다 조용하고 물이 맑은 남쪽 해변이에요.' }, { n: '프롬텝 곶 일몰', q: 'Promthep Cape', why: '푸껫 최남단 언덕. 노을 명소예요. 해 지기 30분 전에 가세요.' }],
    'ph-cebu': [{ n: '템플 오브 레아', q: 'Temple of Leah Cebu', why: '언덕 위 로마풍 건물. 세부 시내가 내려다보여요.' }, { n: '시라오 꽃농장', q: 'Sirao Flower Farm', why: '알록달록 꽃밭과 포토존이 있는 언덕 농장이에요.' }, { n: '모알보알 정어리떼', q: 'Moalboal Sardine Run', why: '해변에서 바로 스노클로 수백만 마리 정어리떼를 봐요. 차로 3시간.' }],
    'my-kk': [{ n: '마리마리 문화마을', q: 'Mari Mari Cultural Village', why: '보르네오 원주민 집과 생활을 체험해요. 대나무 불 피우기도 해 봐요.' }, { n: '시티 모스크 (물 위의 사원)', q: 'Kota Kinabalu City Mosque', why: '호수에 비친 사원이 아름다워요. 들어갈 땐 긴 옷을 빌려줘요.' }, { n: '마누칸 섬', q: 'Manukan Island', why: '배로 15분. 바로 앞 바다에서 스노클을 해요.' }],
    'sg-singapore': [{ n: '풀라우 우빈 섬', q: 'Pulau Ubin', why: '배로 10분, 옛 싱가포르 시골 섬. 자전거로 돌아요.' }, { n: '헨더슨 웨이브 다리', q: 'Henderson Waves', why: '숲 위 물결 모양 다리. 서던 리지스 산책길의 일부예요.' }, { n: '캄퐁글람·하지레인', q: 'Haji Lane', why: '벽화 골목과 모스크, 작은 가게들이 모여 있어요.' }]
  };

  /* 🎟️ 특가 쿠폰 — 그날 갈 곳 이름(m 정규식)에 맞으면 일정 탭 그날에 보여줘요. m이 ''이면 첫날(도착일).
   * e 아이콘 · n 이름 · how 받는 법/쓰는 법 · q 쿠폰 찾을 검색어. 혜택·조건은 자주 바뀌니 받을 때 꼭 확인. */
  const COUPONS = {
    kr: [
      { e: '🎫', n: '지역 관광지 할인 (지자체 관광 앱)', how: '여행 지역 관광 앱·관광공사 홈페이지에 입장권·체험 할인 쿠폰이 자주 올라와요.', q: '여행 지역 관광 할인 쿠폰', m: '' },
      { e: '🚄', n: '코레일 할인 (다자녀·가족 할인)', how: '코레일톡에서 다자녀 행복·가족 할인 상품이 있는지 예매 전에 확인하세요.', q: '코레일 가족 할인', m: '' }
    ],
    all: [
      { e: '💳', n: '트래블카드 해외 결제 캐시백·이벤트', how: '출발 전 카드 앱 이벤트 페이지에서 "응모"를 눌러야 받는 혜택이 많아요.', q: '트래블카드 해외결제 이벤트', m: '' }
    ],
    jp: [
      { e: '🛍️', n: '돈키호테 면세 + 할인 쿠폰', how: '여권을 들고 가면 면세(같은 날 5,000엔 이상), 매장 쿠폰 페이지 화면을 계산대에 보여주면 추가 할인돼요.', q: '돈키호테 쿠폰 관광객', m: '도톤보리|신사이바시|난바|시부야|하라주쿠|아사쿠사|국제거리|텐진|하카타|오도리|오타루|구로몬' },
      { e: '💊', n: '드럭스토어(마츠모토키요시 등) 쿠폰', how: '체인마다 관광객용 쿠폰 화면이 있어요. 면세 금액을 넘기면 함께 적용되는 곳이 많아요.', q: '마츠모토키요시 쿠폰 관광객', m: '도톤보리|신사이바시|시부야|하라주쿠|아사쿠사|국제거리|텐진|하카타|오도리|구로몬' },
      { e: '📷', n: '빅카메라·요도바시 관광객 쿠폰', how: '여권 + 쿠폰 화면으로 면세에 몇 % 더 할인돼요.', q: '빅카메라 쿠폰 관광객', m: '난바|시부야|오다이바|하카타|도쿄|오도리' },
      { e: '🚃', n: '교통 패스·할인 승차권', how: '여러 번 타는 날엔 1일권·패스가 싸요. 미리 사면 할인되는 상품이 많아요.', q: '일본 교통패스 할인', m: '' }
    ],
    cn: [
      { e: '🎫', n: '관광지 입장권 사전 구매 할인', how: '현장보다 앱(트립닷컴·클룩)에서 미리 사면 싸고 줄도 덜 서요. 여권 번호로 예약해요.', q: '중국 입장권 할인', m: '자금성|만리장성|동방명주|예원|천단|디즈니|유니버설' },
      { e: '📲', n: '알리페이·위챗페이 첫 결제 할인', how: '해외 카드 연결 후 첫 결제·소액 결제에 할인 이벤트가 있을 때가 많아요.', q: '알리페이 외국인 할인 이벤트', m: '' }
    ],
    hk: [
      { e: '🎫', n: '피크트램·오션파크·디즈니 사전 구매 할인', how: '앱에서 날짜 지정 티켓을 미리 사면 현장보다 싸요.', q: '홍콩 입장권 할인', m: '피크|오션파크|디즈니' },
      { e: '🛍️', n: '쇼핑몰 관광객 쿠폰북', how: '큰 쇼핑몰 안내데스크에서 여권을 보여주면 관광객 쿠폰을 주는 곳이 있어요.', q: '홍콩 쇼핑몰 관광객 쿠폰', m: '심포니|침사추이|빅토리아' }
    ],
    tw: [
      { e: '🎫', n: '예스진지 투어·곤돌라 할인', how: '투어·입장권은 앱에서 미리 사면 할인되는 경우가 많아요.', q: '예스진지 투어 할인', m: '예스진지|마오쿵|동물원' },
      { e: '🍢', n: '야시장·편의점 결제 할인', how: '이지카드(교통카드)로 편의점 결제하면 행사가 있을 때가 있어요.', q: '대만 이지카드 할인', m: '야시장' }
    ],
    vn: [
      { e: '🎫', n: '바나힐·빈원더스 사전 구매 할인', how: '현장보다 앱에서 날짜 지정 티켓이 싸요. 키 140cm 아래 아이 요금을 꼭 확인하세요.', q: '바나힐 빈원더스 할인', m: '바나힐|빈원더스' },
      { e: '💆', n: '마사지·스파 할인 쿠폰', how: '앱에서 예약하면 할인 + 픽업 포함인 곳이 많아요. 팁은 따로예요.', q: '다낭 나트랑 마사지 할인 쿠폰', m: '미케|해변|호이안|머드' }
    ],
    th: [
      { e: '🛍️', n: '백화점·쇼핑몰 관광객 할인카드', how: '안내데스크에서 여권을 보여주면 관광객 할인카드(보통 5% 안팎)를 주는 곳이 있어요.', q: '방콕 쇼핑몰 관광객 할인카드', m: '아이콘시암|센트럴|빠통|올드타운' },
      { e: '💆', n: '마사지·스파 할인 쿠폰', how: '앱에서 미리 예약하면 할인되는 곳이 많아요. 팁은 따로예요.', q: '태국 마사지 할인 쿠폰', m: '왓포|빠통|수상시장' },
      { e: '🎫', n: '투어·워터파크 사전 구매 할인', how: '섬 투어·워터파크는 앱에서 미리 사면 싸요.', q: '푸켓 투어 할인', m: '피피|워터파크|수상시장' }
    ],
    ph: [
      { e: '🏝️', n: '호핑투어 사전 예약 할인', how: '앱에서 미리 예약하면 픽업 포함 할인 상품이 많아요. 구명조끼·아이 사이즈 확인하세요.', q: '세부 호핑투어 할인', m: '호핑' },
      { e: '💆', n: '마사지 할인 쿠폰', how: '앱 예약 할인 + 픽업 포함인 곳이 많아요.', q: '세부 마사지 할인 쿠폰', m: '세부 시티|리조트' }
    ],
    my: [
      { e: '🏝️', n: '섬 투어·반딧불 투어 할인', how: '앱에서 미리 예약하면 픽업 포함 할인 상품이 많아요.', q: '코타키나발루 투어 할인', m: '섬 투어|반딧불' }
    ],
    sg: [
      { e: '🎫', n: '유니버설·동물원·가든스 묶음 할인', how: '여러 곳을 묶은 패키지나 앱 사전 구매가 현장보다 싸요.', q: '싱가포르 입장권 할인', m: '유니버설|동물원|사파리|가든스' },
      { e: '🛍️', n: '쥬얼·면세점 관광객 혜택', how: '공항·쇼핑몰 안내데스크에서 관광객 혜택(쿠폰·적립)을 물어보세요. 여권이 필요해요.', q: '싱가포르 관광객 쿠폰', m: '쥬얼|마리나|차이나타운' }
    ]
  };

  /* 🔥 핫한 정보·꿀팁 — 코스별, 그날 갈 곳 이름(m 정규식)에 맞으면 일정 탭 그날에 보여줘요.
   * 2026년 말 기준으로 정리. 개장·운영 방식은 바뀔 수 있으니 앱의 "요즘 정보 찾기" 링크로 최신 소식을 확인. */
  const HOT = {
    'kr-jeju': [
      { e: '🚗', n: '렌터카 카시트', t: '만 6세 미만은 카시트가 의무예요. 렌터카 예약할 때 꼭 함께 신청하고, 성수기엔 빨리 동나요.', m: '렌터카' },
      { e: '🌬️', n: '제주 바람', t: '겨울 바닷가는 바람이 아주 세요. 바람막이와 모자를 챙기세요. 비행기도 강풍에 결항될 수 있어요.', m: '성산|섭지|이호|용두암' }
    ],
    'kr-busan': [
      { e: '🚃', n: '해변열차·스카이캡슐', t: '스카이캡슐은 주말·노을 시간이 일찍 매진돼요. 해변열차는 현장 표도 돼요.', m: '블루라인' }
    ],
    'kr-gangneung': [
      { e: '🚲', n: '정동진 레일바이크', t: '4인승이 있어 가족이 함께 타요. 바닷가 바람이 차니 겉옷을 챙기세요.', m: '레일바이크' }
    ],
    'kr-gyeongju': [
      { e: '🌙', n: '동궁과 월지 야경', t: '해 진 직후가 가장 예뻐요. 저녁 7~8시는 줄이 길어요.', m: '동궁' }
    ],
    'kr-yeosu': [
      { e: '🚡', n: '해상케이블카 크리스탈 캐빈', t: '바닥이 투명한 칸이에요. 아이가 무서워하면 일반 캐빈을 타요. 밤바다 시간대가 붐벼요.', m: '케이블카' }
    ],
    'jp-kansai': [
      { e: '🍄', n: '슈퍼 닌텐도 월드', t: '붐비는 날엔 닌텐도 구역 입장에 정리권(앱)이나 익스프레스 패스가 필요해요. 개장하자마자 앱부터 확인하세요.', m: '유니버설' },
      { e: '🦌', n: '나라 사슴 주의', t: '사슴 센베이를 들고 있으면 사슴이 몰려와 아이 옷·지도를 물어요. 센베이는 어른이 들고, 다 주면 빈손을 보여주세요.', m: '나라' }
    ],
    'jp-tokyo': [
      { e: '🧚', n: '디즈니씨 판타지 스프링스 (2024년 개장)', t: '겨울왕국·라푼젤·피터팬 구역이에요. 붐비는 날엔 앱의 스탠바이 패스나 유료 프리미어 액세스가 있어야 들어갈 수 있어요.', m: '디즈니씨' },
      { e: '🌆', n: '시부야 스카이 해 질 녘 표', t: '노을 시간대 표가 가장 먼저 매진돼요. 날짜가 정해지면 바로 예약하세요.', m: '시부야' },
      { e: '🎨', n: '팀랩은 두 곳', t: '팀랩 보더리스는 아자부다이 힐스로 옮겼고, 물에 들어가는 팀랩 플래닛은 도요스에 있어요. 플래닛은 반바지가 편해요.', m: '오다이바' }
    ],
    'jp-fukuoka': [
      { e: '♨️', n: '유후인은 당일치기보다 1박', t: '버스 좌석이 빨리 차요. 유후인행 버스는 미리 예약하고, 아이와 함께면 가족탕(대절 온천)이 편해요.', m: '유후인' },
      { e: '☕', n: '다자이후 나무 스타벅스', t: '나무를 엮은 건물로 유명해 사진 찍는 줄이 길어요. 아침 일찍 가면 한가해요.', m: '다자이후' }
    ],
    'jp-okinawa': [
      { e: '🦖', n: '정글리아 (2025년 개장)', t: '북부 얀바루 숲의 테마파크예요. 츄라우미 수족관과 같은 날 묶기엔 빠듯하니 하루를 따로 잡는 게 좋아요.', m: '츄라우미' }
    ],
    'jp-hokkaido': [
      { e: '⛄', n: '삿포로 눈축제 (매년 2월 초)', t: '축제 기간엔 숙소가 몇 달 전부터 차고 값이 올라요. 2월에 간다면 숙소부터 잡으세요.', m: '오도리' },
      { e: '🕯️', n: '오타루 눈빛거리 축제 (2월)', t: '운하를 따라 촛불을 켜는 축제예요. 해 진 뒤가 예뻐요. 길이 미끄러우니 아이 신발에 미끄럼 방지를.', m: '오타루' }
    ],
    'cn-shanghai': [
      { e: '🦊', n: '상하이 디즈니 주토피아 구역 (2023년 개장)', t: '가장 인기 있는 구역이라 대기가 길어요. 개장 직후 바로 가거나 유료 프리미어 액세스를 고려하세요.', m: '디즈니' }
    ],
    'cn-beijing': [
      { e: '🏯', n: '자금성 실명 예약 · 월요일 휴관', t: '여권 번호로 미리 예약해야 들어갈 수 있고 하루 인원이 정해져 있어요. 월요일엔 쉬어요(공휴일 제외).', m: '자금성' },
      { e: '🐼', n: '베이징 유니버설 쿵푸팬더 구역', t: '아이들이 좋아하는 구역이에요. 앱으로 대기 시간을 보며 움직이세요.', m: '유니버설' }
    ],
    'hk-hkmo': [
      { e: '❄️', n: '홍콩 디즈니 겨울왕국 구역 (2023년 개장)', t: '전 세계 디즈니 중 처음 생긴 겨울왕국 구역이에요. 개장 직후에 먼저 가세요.', m: '디즈니' },
      { e: '🌃', n: '심포니 오브 라이트 매일 저녁 8시', t: '침사추이 해변 산책로에서 보면 잘 보여요. 10분 전에 자리를 잡으세요.', m: '심포니' }
    ],
    'tw-taipei': [
      { e: '🏮', n: '지우펀은 평일 오전', t: '주말·오후엔 골목이 꽉 차서 유모차가 못 다녀요. 스펀 천등은 소원을 적고 날리는 데 10분이면 돼요.', m: '예스진지' }
    ],
    'vn-danang': [
      { e: '🌉', n: '바나힐 골든브릿지는 아침 일찍', t: '케이블카 첫차 시간에 맞춰 가면 손 모양 다리 위가 한가해요. 산 위는 시내보다 10도쯤 추워요.', m: '바나힐' },
      { e: '🏮', n: '호이안 등불은 해 진 뒤', t: '소원 배 띄우기는 저녁에 해요. 보름 무렵엔 등불 축제로 더 붐벼요.', m: '호이안' }
    ],
    'vn-nhatrang': [
      { e: '🎡', n: '빈원더스 섬 들어가는 법 확인', t: '섬이라 배나 케이블카로 들어가요. 운영 방식이 바뀌기도 하니 표 살 때 교통편 포함인지 확인하세요.', m: '빈원더스' }
    ],
    'th-bangkok': [
      { e: '⛴️', n: '아이콘시암 무료 셔틀보트', t: '사판탁신 선착장에서 아이콘시암까지 무료 배가 다녀요. 실내에 수상시장 푸드코트가 있어 더운 날 좋아요.', m: '아이콘시암' },
      { e: '👗', n: '왕궁 복장 규정', t: '어른은 민소매·반바지가 안 돼요. 아이도 긴 옷이 무난해요. 입구에서 옷을 빌릴 수 있지만 줄이 길어요.', m: '왕궁' }
    ],
    'th-phuket': [
      { e: '🏝️', n: '피피섬 마야베이 규칙', t: '마야베이는 수영이 금지돼 있고, 해마다 일정 기간(보통 8~9월) 문을 닫아요. 투어 예약 전에 확인하세요.', m: '피피' }
    ],
    'ph-cebu': [
      { e: '🐠', n: '호핑은 오전 출발', t: '오후엔 바람이 세져 배가 흔들려요. 아이 멀미약과 아쿠아슈즈를 챙기세요.', m: '호핑' }
    ],
    'my-kk': [
      { e: '✨', n: '반딧불은 맑은 날', t: '비가 오면 잘 안 보여요. 날씨 보고 날짜를 바꿀 수 있는 투어가 좋아요. 모기 기피제는 필수예요.', m: '반딧불' },
      { e: '🌅', n: '탄중아루 선셋', t: '해 지기 30분 전에 도착해야 자리가 있어요.', m: '탄중아루' }
    ],
    'sg-singapore': [
      { e: '💛', n: '유니버설 미니언 랜드 (2025년 개장)', t: '새로 생긴 미니언 구역이라 아침에 먼저 가는 게 좋아요.', m: '유니버설' },
      { e: '🦜', n: '버드 파라다이스 (2023년 이전 개장)', t: '동물원·나이트 사파리 옆 만다이로 옮겼어요. 같은 날 묶을 수 있지만 아이 체력을 생각해 하나를 줄여도 좋아요.', m: '동물원' }
    ]
  };

  /* 🛍️ 쇼핑 순위 — 나라별로 많이 사는 순서(대략). where 어디서 · p 대략 가격 · tip 팁 · k 아이 선물로 좋음
   * m: 그날 갈 곳 이름이 맞으면 일정 그날에 "이 날 살 수 있는 것"으로 보여줘요. ''이면 마지막 날(귀국 전 공항·마트). */
  const SHOP = {
    jp: [
      { e: '💊', n: '동전파스·휴족시간·상비약', where: '드럭스토어 (마츠모토키요시·코코카라파인·다이코쿠)', p: '500~1,500엔', tip: '같은 날 한 가게에서 5,000엔 넘으면 여권으로 면세돼요. 약은 성분표를 사진 찍어 두세요.', m: '도톤보리|신사이바시|시부야|하라주쿠|아사쿠사|텐진|하카타|국제거리|오도리|구로몬' },
      { e: '🧸', n: '포켓몬·산리오·지브리 굿즈', where: '포켓몬센터, 산리오 매장, 디즈니·유니버설 안 기념품점', p: '1,000~5,000엔', tip: '테마파크 한정 굿즈는 그 안에서만 팔아요. 나갈 때 사면 들고 다니기 편해요.', m: '유니버설|디즈니|시부야|난바|하카타|오도리', k: 1 },
      { e: '🍫', n: '킷캣 일본 한정 맛·로이스 초콜릿', where: '돈키호테, 공항 면세점', p: '600~1,500엔', tip: '로이스 생초콜릿은 냉장 보관이라 귀국 날 공항에서 사는 게 좋아요.', m: '' },
      { e: '🍜', n: '컵라면·과자 (자가리코·포키 지역 한정)', where: '편의점, 돈키호테, 슈퍼', p: '150~500엔', tip: '부피가 커서 마지막 날 사세요. 슈퍼가 편의점보다 싸요.', m: '', k: 1 },
      { e: '🧴', n: '선크림·화장품 (비오레·아넷사·캔메이크)', where: '드럭스토어, 돈키호테', p: '800~3,000엔', tip: '액체는 위탁 수하물에 넣으세요.', m: '도톤보리|신사이바시|시부야|하라주쿠|텐진|하카타|국제거리|오도리' },
      { e: '🍵', n: '말차 과자·녹차', where: '교토 기념품점, 공항', p: '500~2,000엔', tip: '교토에선 말차 아이스크림도 꼭 드셔 보세요.', m: '교토|우지|유후인|다자이후' },
      { e: '✏️', n: '아이 문구·잡화', where: '다이소, 3COINS, 로프트', p: '110~1,000엔', tip: '한국에 없는 귀여운 문구가 많아요. 아이 용돈으로 고르게 해 보세요.', m: '난바|시부야|하카타|텐진|오도리|국제거리', k: 1 }
    ],
    cn: [
      { e: '🐼', n: '판다 인형·굿즈', where: '관광지 기념품점, 판다 관련 매장', p: '50~200위안', tip: '관광지 안이 비싸요. 큰 쇼핑몰이 더 싸고 품질도 나아요.', m: '자금성|예원|와이탄|왕푸징|천단', k: 1 },
      { e: '🏰', n: '디즈니·유니버설 한정 굿즈', where: '테마파크 안 기념품점', p: '100~400위안', tip: '중국 파크 한정 디자인이 있어요.', m: '디즈니|유니버설', k: 1 },
      { e: '🍬', n: '대백토 밀크 사탕', where: '마트, 편의점', p: '10~30위안', tip: '상하이에서 유명한 사탕이에요. 나눠 주기 좋아요.', m: '' },
      { e: '🍵', n: '차 (롱징·보이차)', where: '차 전문점, 백화점', p: '50~300위안', tip: '시장보다 브랜드 매장이 안전해요. 가품에 주의하세요.', m: '예원|왕푸징|신톈디' }
    ],
    hk: [
      { e: '🍪', n: '제니 베이커리 버터쿠키', where: '침사추이 매장', p: '100~200홍콩달러', tip: '줄이 길어요. 오전에 가면 덜 기다려요. 현금만 받는 매장이 있어요.', m: '심포니|침사추이' },
      { e: '🥮', n: '기화병가 에그롤·파인애플 케이크', where: '기화병가 매장, 공항', p: '60~150홍콩달러', tip: '공항에도 있어서 마지막 날 사도 돼요.', m: '' },
      { e: '🐯', n: '타이거밤·백화유', where: '약국 (매닝스·왓슨스)', p: '20~60홍콩달러', tip: '부모님 선물로 많이 사요.', m: '빅토리아|심포니|마카오' },
      { e: '🏰', n: '홍콩 디즈니 한정 굿즈', where: '디즈니랜드 안 기념품점', p: '100~400홍콩달러', tip: '겨울왕국 구역 한정 상품이 인기예요.', m: '디즈니', k: 1 },
      { e: '🥮', n: '마카오 아몬드 쿠키·육포', where: '세나도 광장 거리', p: '50~150파타카', tip: '시식이 많아요. 홍콩달러도 받아요.', m: '마카오' }
    ],
    tw: [
      { e: '🍍', n: '펑리수 (파인애플 케이크)', where: '써니힐·치아더 매장, 공항', p: '300~600대만달러', tip: '치아더는 줄이 길어요. 써니힐은 시식을 줘요.', m: '타이베이|동물원' },
      { e: '🍬', n: '누가 크래커·망고 젤리', where: '마트 (까르푸·PX마트), 기념품점', p: '100~300대만달러', tip: '마트가 기념품점보다 싸요.', m: '', k: 1 },
      { e: '🍵', n: '우롱차·밀크티 티백', where: '차 전문점, 마트', p: '150~800대만달러', tip: '3시15분 밀크티는 마트에서 싸게 팔아요.', m: '' },
      { e: '🏮', n: '천등·지우펀 소품', where: '스펀·지우펀 거리', p: '100~300대만달러', tip: '천등 미니어처는 아이들이 좋아해요.', m: '예스진지', k: 1 }
    ],
    vn: [
      { e: '🥭', n: '건망고·코코넛 과자', where: '롯데마트, 한시장', p: '5만~15만동', tip: '롯데마트는 정찰제라 편해요. 마지막 날 몰아서 사세요.', m: '' },
      { e: '☕', n: '콘삭·G7 커피', where: '마트, 카페 매장', p: '5만~25만동', tip: '다람쥐 커피(콘삭)가 선물로 인기예요.', m: '' },
      { e: '👜', n: '라탄 가방·등불', where: '호이안 야시장', p: '10만~40만동', tip: '흥정이 기본이에요. 처음 부른 값의 절반부터 시작해 보세요.', m: '호이안' },
      { e: '🍜', n: '쌀국수 라면·칠리소스', where: '마트', p: '1만~5만동', tip: '부피가 작아 선물하기 좋아요.', m: '' },
      { e: '🎁', n: '빈원더스·바나힐 기념품', where: '테마파크 안', p: '10만~50만동', tip: '시내보다 비싸요. 꼭 갖고 싶은 것만.', m: '바나힐|빈원더스', k: 1 }
    ],
    th: [
      { e: '🧴', n: '야돔(코 흡입기)·타이거밤', where: '편의점, 약국, 빅씨 마트', p: '20~100바트', tip: '편의점에도 있어요. 여러 개 사면 싸요.', m: '' },
      { e: '🥭', n: '건망고·코코넛칩·두리안 과자', where: '빅씨·탑스 마트', p: '50~200바트', tip: '마트가 관광지보다 훨씬 싸요.', m: '', k: 1 },
      { e: '👜', n: '나라야 천 가방', where: '나라야 매장 (큰 쇼핑몰 안)', p: '100~600바트', tip: '가볍고 싸서 여러 개 사기 좋아요.', m: '아이콘시암|빠통|센트럴' },
      { e: '🍜', n: '똠얌 라면·소스', where: '마트', p: '10~100바트', tip: '아이용으로는 안 매운 맛을 고르세요.', m: '' },
      { e: '🐘', n: '코끼리 바지·기념품', where: '야시장, 수상시장', p: '100~300바트', tip: '흥정하면 깎아 줘요.', m: '수상시장|올드타운|빠통', k: 1 }
    ],
    ph: [
      { e: '🥭', n: '7D 건망고', where: '마트 (SM·로빈슨), 공항', p: '100~250페소', tip: '필리핀 대표 선물이에요. 마트가 싸요.', m: '' },
      { e: '🍪', n: '폴보론·바나나칩', where: '골디락스, 마트', p: '100~300페소', tip: '가볍게 나눠 주기 좋아요.', m: '세부 시티' },
      { e: '🐚', n: '조개·진주 액세서리', where: '리조트 기념품점, 시장', p: '100~1,000페소', tip: '흥정이 기본이에요.', m: '호핑|리조트', k: 1 }
    ],
    my: [
      { e: '☕', n: '화이트커피 (올드타운 등)', where: '마트, 공항', p: '15~40링깃', tip: '말레이시아 대표 선물이에요.', m: '' },
      { e: '🍫', n: '초콜릿 (베릴스 등)', where: '마트, 공항', p: '15~50링깃', tip: '더운 날엔 녹으니 마지막 날 사세요.', m: '', k: 1 },
      { e: '🍵', n: '사바 차·카야잼', where: '마트, 워터프론트 시장', p: '10~30링깃', tip: '사바 차는 코타키나발루 특산이에요.', m: '워터프론트' }
    ],
    sg: [
      { e: '🍵', n: 'TWG 차', where: '마리나베이 샌즈, 공항', p: '20~60싱가포르달러', tip: '공항 매장이 편해요.', m: '마리나|쥬얼' },
      { e: '🍪', n: '뱅가완솔로 쿠키·카야잼', where: '쇼핑몰, 공항', p: '10~30싱가포르달러', tip: '야쿤 카야잼은 마트에서도 팔아요.', m: '' },
      { e: '🥚', n: '솔티드 에그 감자칩 (어빈스 등)', where: '매장, 공항', p: '10~20싱가포르달러', tip: '맛이 진해요. 작은 봉지로 먼저 맛보세요.', m: '' },
      { e: '🦁', n: '머라이언 기념품', where: '차이나타운', p: '5~20싱가포르달러', tip: '차이나타운이 시내보다 싸요.', m: '차이나타운', k: 1 },
      { e: '🎢', n: '유니버설·동물원 굿즈', where: '테마파크 안', p: '20~60싱가포르달러', tip: '미니언 구역 굿즈가 인기예요.', m: '유니버설|동물원|사파리', k: 1 }
    ]
  };

  /* 🍽️ 맛집 순위 데이터 — 코스별. 그날 갈 곳·일정 이름(m 정규식)에 맞으면 그날 맛집 순위에 들어가요.
   * pop 인기(3 꼭 가는 명물 · 2 인기 · 1 무난) · what 대표 메뉴 · p 1인 대략 가격 · w 웨이팅·이용 팁
   * tags: k 아이 동반 무난 · v 채식 메뉴 있음 · h 매움. 순위 = 인기 + 우리 가족 구성·필터 맞춤. */
  const EATS = {
    'jp-kansai': [
      { n: '이치란 라멘 도톤보리', q: 'Ichiran Dotonbori', e: '🍜', what: '돈코츠 라멘 (칸막이 1인석)', p: '1,000~1,500엔', w: '밤늦게까지 줄이 있어요. 아이 의자는 부족하니 오후 3~5시가 한가해요.', tags: 'k', pop: 3, m: '도톤보리' },
      { n: '쿠쿠루 타코야키', q: 'Kukuru Dotonbori takoyaki', e: '🐙', what: '문어 큼직한 타코야키', p: '600~900엔', w: '서서 먹는 곳이 많아요. 속이 아주 뜨거우니 아이는 식혀서.', tags: 'k', pop: 3, m: '도톤보리' },
      { n: '551 호라이 (부타만)', q: '551 Horai Namba', e: '🥟', what: '돼지고기 찐빵·만두', p: '200~800엔', w: '난바역 본점은 테이크아웃 줄이 빨리 줄어요. 간식·아침용으로 좋아요.', tags: 'k', pop: 3, m: '도톤보리|난바|구로몬' },
      { n: '미즈노 오코노미야키', q: 'Mizuno okonomiyaki Dotonbori', e: '🥞', what: '야마이모 오코노미야키', p: '1,200~2,000엔', w: '30분~1시간 줄. 철판 자리라 아이는 화상 조심.', tags: 'kv', pop: 2, m: '도톤보리' },
      { n: '키노피오 카페 (USJ)', q: "Kinopio's Cafe Universal Studios Japan", e: '🍄', what: '마리오 테마 피자·버거', p: '1,800~2,500엔', w: '닌텐도 월드 정리권이 있어야 들어가요. 점심 피크를 피해 11시 전에.', tags: 'k', pop: 3, m: '유니버설' },
      { n: '니시키 시장', q: 'Nishiki Market Kyoto', e: '🍡', what: '꼬치·두유 도넛·절임 간식', p: '300~1,500엔', w: '걸으며 먹기는 금지인 곳이 많아요. 가게 앞에서 먹고 이동해요.', tags: 'kv', pop: 2, m: '교토|기온' },
      { n: '교토 우동·소바', q: 'Kyoto udon soba Kiyomizu', e: '🍲', what: '유부우동·니신소바', p: '900~1,500엔', w: '기요미즈데라 언덕길 가게는 점심 줄이 있어요.', tags: 'kv', pop: 1, m: '교토|기요미즈' },
      { n: '나카타니도 (떡 치기)', q: 'Nakatanidou Nara mochi', e: '🍡', what: '쑥떡 요모기모찌 (빠른 떡 치기 공연)', p: '200엔', w: '떡 치기 공연은 불규칙해요. 아이들이 아주 좋아해요.', tags: 'kv', pop: 3, m: '나라' },
      { n: '쿠시카츠 다루마 (신세카이)', q: 'Kushikatsu Daruma Shinsekai', e: '🍢', what: '꼬치 튀김', p: '1,500~2,500엔', w: '소스 두 번 찍기 금지예요. 저녁엔 줄이 길어요.', tags: 'k', pop: 2, m: '오사카성|수족관|신세카이' },
      { n: '구로몬 시장 해산물', q: 'Kuromon Market', e: '🦀', what: '참치·성게·가리비 구이', p: '1,000~4,000엔', w: '오전에 가야 신선하고 덜 붐벼요. 관광객 가격이라 비싼 편이에요.', tags: 'k', pop: 2, m: '구로몬' }
    ],
    'jp-tokyo': [
      { n: '다이코쿠야 텐동 (아사쿠사)', q: 'Daikokuya Tempura Asakusa', e: '🍤', what: '진한 소스 텐동', p: '1,600~2,500엔', w: '점심에 30분 이상 줄. 11시 개점 직후가 좋아요.', tags: 'k', pop: 3, m: '아사쿠사' },
      { n: '쓰키시마 몬자야키 거리', q: 'Tsukishima Monja Street', e: '🥘', what: '몬자야키 (철판 반죽 부침)', p: '1,500~2,500엔', w: '직원이 구워 주는 가게를 고르면 아이와 편해요.', tags: 'k', pop: 2, m: '아사쿠사|스카이트리' },
      { n: '디즈니 파크 레스토랑', q: 'Tokyo Disneyland restaurant', e: '🏰', what: '테마 레스토랑·간식', p: '1,500~3,000엔', w: '앱 모바일 오더로 미리 주문하면 줄을 안 서요.', tags: 'kv', pop: 3, m: '디즈니' },
      { n: '스시로·쿠라스시 (회전초밥)', q: 'Odaiba conveyor belt sushi', e: '🍣', what: '회전초밥 (터치 주문)', p: '1,500~2,500엔', w: '앱으로 번호표를 미리 받으면 기다리지 않아요. 아이 메뉴·디저트가 많아요.', tags: 'k', pop: 2, m: '오다이바|다이버시티' },
      { n: '규카츠 모토무라 시부야', q: 'Gyukatsu Motomura Shibuya', e: '🥩', what: '돌판에 구워 먹는 규카츠', p: '1,600~2,500엔', w: '줄이 늘 있어요. 오후 3~5시가 한가해요.', tags: 'k', pop: 3, m: '시부야' },
      { n: '이치란 라멘 시부야', q: 'Ichiran Shibuya', e: '🍜', what: '돈코츠 라멘', p: '1,000~1,500엔', w: '24시간 하는 지점이 있어 늦은 저녁에 좋아요.', tags: 'k', pop: 2, m: '시부야' },
      { n: '함바그 (시부야)', q: 'Shibuya hamburg steak', e: '🍖', what: '철판 함바그', p: '1,300~2,000엔', w: '아이 입맛에 잘 맞아요.', tags: 'k', pop: 1, m: '시부야' },
      { n: '하라주쿠 크레이프', q: 'Harajuku crepe Takeshita', e: '🍓', what: '생크림 과일 크레이프', p: '500~900엔', w: '다케시타 거리 간식. 사진 찍는 사람이 많아요.', tags: 'kv', pop: 2, m: '하라주쿠|다케시타' }
    ],
    'jp-fukuoka': [
      { n: '이치란 라멘 본점 (나카스)', q: 'Ichiran Main Store Nakasu', e: '🍜', what: '돈코츠 라멘 (본점 한정 메뉴)', p: '1,000~1,500엔', w: '24시간이에요. 밤늦게도 줄이 있어요.', tags: 'k', pop: 3, m: '하카타|나카스|캐널' },
      { n: '모츠나베', q: 'Hakata motsunabe', e: '🍲', what: '곱창 전골', p: '1,500~2,500엔', w: '저녁은 예약하는 게 좋아요. 아이는 곱창보다 면을 좋아해요.', tags: '', pop: 2, m: '하카타|나카스' },
      { n: '나카스 포장마차 (야타이)', q: 'Nakasu yatai', e: '🏮', what: '라멘·어묵·꼬치', p: '1,000~2,500엔', w: '자리가 좁아요. 유모차는 어려워요. 비 오면 쉬는 집이 많아요.', tags: '', pop: 2, m: '포장마차|나카스' },
      { n: '비스픽 롤케이크 (유후인)', q: 'B-speak Yufuin roll cake', e: '🍰', what: 'P롤 (롤케이크)', p: '400~1,500엔', w: '오후엔 매진될 때가 많아요. 오전에 가세요.', tags: 'kv', pop: 3, m: '유후인' },
      { n: '금상 고로케 (유후인)', q: 'Kinsho Croquette Yufuin', e: '🥔', what: '금상 고로케', p: '200엔', w: '줄이 금방 줄어요. 뜨거우니 조심.', tags: 'kv', pop: 2, m: '유후인' },
      { n: '나가하마 시장 근처 스시', q: 'Nagahama fish market sushi Fukuoka', e: '🍣', what: '신선한 스시·해산물 덮밥', p: '1,500~3,000엔', w: '점심이 저녁보다 싸요.', tags: 'k', pop: 1, m: '수족관|후쿠오카 타워' },
      { n: '우메가에모찌 (다자이후)', q: 'Umegae mochi Dazaifu', e: '🍡', what: '팥 구운 찹쌀떡', p: '150엔', w: '참배길에 가게가 많아요. 갓 구운 걸 사세요.', tags: 'kv', pop: 3, m: '다자이후' }
    ],
    'jp-okinawa': [
      { n: '오키나와 소바', q: 'Okinawa soba Naha', e: '🍜', what: '돼지갈비 소바', p: '800~1,200엔', w: '아이 입맛에 맞는 순한 국물이에요.', tags: 'k', pop: 2, m: '국제거리' },
      { n: '포크타마고 오니기리', q: 'Pork Tamago Onigiri Naha', e: '🍙', what: '스팸·계란 주먹밥', p: '400~700엔', w: '아침 줄이 길어요. 공항점도 있어요.', tags: 'k', pop: 3, m: '국제거리|나하공항' },
      { n: '블루씰 아이스크림', q: 'Blue Seal ice cream Kokusai', e: '🍦', what: '자색고구마·소금 우유 아이스크림', p: '400~600엔', w: '국제거리 곳곳에 있어요.', tags: 'kv', pop: 3, m: '국제거리|아메리칸' },
      { n: '아구 돼지 샤브샤브', q: 'Agu pork shabu Motobu', e: '🍲', what: '오키나와 흑돼지 샤브샤브', p: '2,500~4,000엔', w: '츄라우미 근처는 점심 예약이 편해요.', tags: 'k', pop: 2, m: '츄라우미|코우리' },
      { n: '타코라이스', q: 'Taco rice Okinawa', e: '🌮', what: '밥 위 타코 고기·치즈', p: '700~1,000엔', w: '아이용은 살사 빼 달라고 하세요.', tags: 'k', pop: 2, m: '중부|아메리칸|만좌모' }
    ],
    'jp-hokkaido': [
      { n: '수프카레', q: 'Soup curry Sapporo', e: '🍛', what: '채소 듬뿍 수프카레', p: '1,300~2,000엔', w: '매운 단계를 0으로 고르면 아이도 먹어요.', tags: 'kv', pop: 3, m: '오도리|삿포로' },
      { n: '징기스칸 (양고기 구이)', q: 'Jingisukan Daruma Susukino', e: '🐑', what: '철판 양고기 구이', p: '1,500~3,000엔', w: '옷에 냄새가 배어요. 비닐 커버를 주는 집이 많아요.', tags: '', pop: 3, m: '오도리|삿포로' },
      { n: '오타루 초밥 거리', q: 'Otaru sushi street', e: '🍣', what: '해산물 초밥', p: '2,500~5,000엔', w: '점심 세트가 싸요.', tags: 'k', pop: 2, m: '오타루' },
      { n: '르타오 본점', q: 'LeTAO Otaru main store', e: '🍰', what: '더블 프로마주 치즈케이크', p: '500~2,000엔', w: '2층 카페에서 먹을 수 있어요.', tags: 'kv', pop: 3, m: '오타루|르타오' },
      { n: '삿포로 미소라멘', q: 'Sapporo miso ramen', e: '🍜', what: '진한 미소라멘', p: '900~1,300엔', w: '라멘 요코초(골목)는 좁아요. 유모차는 큰 가게로.', tags: 'k', pop: 2, m: '삿포로 아이들|모이와|시로이' }
    ],
    'cn-shanghai': [
      { n: '딘타이펑', q: 'Din Tai Fung Shanghai', e: '🥟', what: '샤오룽바오', p: '80~150위안', w: '쇼핑몰 지점이 많아 아이와 편해요.', tags: 'kv', pop: 3, m: '와이탄|난징|신톈디' },
      { n: '양씨생전 (셩지엔바오)', q: "Yang's Fried Dumplings Shanghai", e: '🥟', what: '바닥 바삭한 군만두', p: '20~40위안', w: '육즙이 뜨거워요. 한 입 물고 식혀서.', tags: 'k', pop: 3, m: '와이탄|난징' },
      { n: '난샹 만두 (예원)', q: 'Nanxiang Steamed Bun Yuyuan', e: '🥟', what: '게살 샤오룽바오', p: '50~150위안', w: '1층 테이크아웃은 줄이 길고, 2~3층 식당이 편해요.', tags: 'k', pop: 2, m: '예원' },
      { n: '수향마을 쫑즈', q: 'Zhujiajiao zongzi', e: '🍙', what: '대나무잎 찹쌀밥', p: '10~20위안', w: '길거리 간식이에요.', tags: 'k', pop: 1, m: '주자자오' }
    ],
    'cn-beijing': [
      { n: '베이징 카오야 (오리구이)', q: 'Siji Minfu roast duck Wangfujing', e: '🦆', what: '베이징덕', p: '150~300위안', w: '유명한 집은 1시간 넘게 기다려요. 앱으로 번호표를 받거나 이른 저녁에.', tags: 'k', pop: 3, m: '왕푸징' },
      { n: '자장몐', q: 'Beijing zhajiangmian', e: '🍜', what: '베이징식 짜장면', p: '30~50위안', w: '한국 짜장면보다 짜요. 아이는 소스를 조금만.', tags: 'k', pop: 2, m: '왕푸징|천단' },
      { n: '무톈위 마을 송어구이', q: 'Mutianyu trout restaurant', e: '🐟', what: '송어구이', p: '80~150위안', w: '장성 내려와서 먹기 좋아요.', tags: 'k', pop: 2, m: '무톈위' },
      { n: '만두집 (자금성 근처)', q: 'Jiaozi near Forbidden City', e: '🥟', what: '물만두 자오쯔', p: '30~60위안', w: '무게(량) 단위로 주문해요.', tags: 'kv', pop: 1, m: '자금성' }
    ],
    'hk-hkmo': [
      { n: '팀호완 (딤섬)', q: 'Tim Ho Wan', e: '🥟', what: '차슈바오(소보로 빵) 딤섬', p: '100~150홍콩달러', w: '번호표 받고 기다려요. 오전이 한가해요.', tags: 'k', pop: 3, m: '침사추이|심포니' },
      { n: '침차이키 완탕면', q: 'Tsim Chai Kee Noodle', e: '🍜', what: '새우 완탕면', p: '40~60홍콩달러', w: '합석이 기본이에요. 회전이 빨라요.', tags: 'k', pop: 2, m: '피크|빅토리아' },
      { n: '로드 스토우즈 에그타르트', q: "Lord Stow's Bakery", e: '🥧', what: '포르투갈식 에그타르트', p: '12~15파타카 (1개)', w: '세나도 광장 근처에도 지점이 있어요.', tags: 'kv', pop: 3, m: '마카오|세나도' },
      { n: '포르투갈식 치킨 (마카오)', q: 'Macau African chicken', e: '🍗', what: '아프리칸 치킨·바칼라우', p: '100~200파타카', w: '양이 많아 나눠 먹어요.', tags: 'k', pop: 2, m: '마카오' },
      { n: '디즈니·오션파크 안 식당', q: 'Hong Kong Disneyland restaurant', e: '🏰', what: '테마 레스토랑', p: '120~200홍콩달러', w: '점심 피크 전 11시에 먹으면 덜 기다려요.', tags: 'kv', pop: 1, m: '디즈니|오션파크' }
    ],
    'tw-taipei': [
      { n: '딘타이펑 본점 (신이)', q: 'Din Tai Fung Xinyi', e: '🥟', what: '샤오룽바오', p: '400~700대만달러', w: '번호표 후 1시간 넘게 기다릴 때가 많아요. 101 지점은 기다리며 구경하기 좋아요.', tags: 'kv', pop: 3, m: '101|융캉|타이베이 시내' },
      { n: '라오허제 후자오빙', q: 'Raohe pepper bun', e: '🥯', what: '화덕 후추 고기빵', p: '60대만달러', w: '야시장 입구 줄이 길지만 빨리 줄어요.', tags: 'k', pop: 3, m: '라오허제|야시장' },
      { n: '지파이 (닭튀김)', q: 'Taiwan ji pai fried chicken', e: '🍗', what: '얼굴만 한 닭튀김', p: '80~100대만달러', w: '안 맵게(부야오라) 말하면 돼요.', tags: 'k', pop: 2, m: '야시장|시먼딩' },
      { n: '망고빙수', q: 'Smoothie House mango shaved ice', e: '🥭', what: '생망고 빙수', p: '200~300대만달러', w: '여름(5~9월)이 생망고 철이에요.', tags: 'kv', pop: 3, m: '융캉|101' },
      { n: '우육면', q: 'Yongkang beef noodle', e: '🍜', what: '소고기 국수', p: '200~300대만달러', w: '맑은 국물(칭뚠)을 고르면 아이도 잘 먹어요.', tags: 'k', pop: 2, m: '융캉|중정' },
      { n: '아메이차루 · 위위안 (지우펀)', q: 'Jiufen taro ball', e: '🍡', what: '토란 경단·땅콩 아이스크림 롤', p: '50~100대만달러', w: '좁은 골목이라 사람이 많아요.', tags: 'kv', pop: 2, m: '지우펀|예스진지' }
    ],
    'vn-danang': [
      { n: '반쎄오 바즈엉', q: 'Banh xeo Ba Duong Da Nang', e: '🥞', what: '반쎄오 (베트남 부침개)', p: '5만~10만동', w: '골목 안에 있어요. 쌈 싸 먹는 법을 알려 줘요.', tags: 'k', pop: 3, m: '미케|한시장' },
      { n: '미케비치 해산물', q: 'My Khe beach seafood restaurant', e: '🦐', what: '수조에서 고르는 해산물', p: '30만~60만동', w: '무게(kg)당 가격이니 주문 전에 꼭 확인하세요.', tags: 'k', pop: 2, m: '미케' },
      { n: '반미 프엉 (호이안)', q: 'Banh Mi Phuong Hoi An', e: '🥖', what: '반미 (바게트 샌드위치)', p: '3만~5만동', w: '고수 빼 달라면 "콩 라우 텀"이에요.', tags: 'kv', pop: 3, m: '호이안' },
      { n: '까오러우 (호이안)', q: 'Cao lau Hoi An', e: '🍜', what: '호이안 국수', p: '4만~7만동', w: '호이안에서만 먹을 수 있는 국수예요.', tags: 'k', pop: 2, m: '호이안' },
      { n: '미꽝 1A', q: 'Mi Quang 1A Da Nang', e: '🍜', what: '미꽝 (비빔 쌀국수)', p: '4만~6만동', w: '현지인이 많이 가는 집이에요.', tags: 'k', pop: 2, m: '오행산|다낭' },
      { n: '콩카페', q: 'Cong Caphe Da Nang', e: '🥥', what: '코코넛 커피 스무디', p: '4만~6만동', w: '아이에겐 코코넛 스무디(커피 없이).', tags: 'kv', pop: 2, m: '한시장|미케|오행산' }
    ],
    'vn-nhatrang': [
      { n: '넴느엉 당반꾸옌', q: 'Nem nuong Dang Van Quyen Nha Trang', e: '🌯', what: '구운 돼지고기 쌈', p: '5만~10만동', w: '직접 싸 먹는 재미가 있어 아이들이 좋아해요.', tags: 'k', pop: 3, m: '나트랑 해변|도착' },
      { n: '락깐 (숯불구이)', q: 'Lac Canh Nha Trang', e: '🔥', what: '테이블 숯불 고기·해산물', p: '15만~30만동', w: '연기가 많아요. 저녁 일찍 가세요.', tags: 'k', pop: 2, m: '나트랑 해변|포나가르' },
      { n: '반깐', q: 'Banh can Nha Trang', e: '🥞', what: '작은 쌀 부침', p: '3만~5만동', w: '아침·간식으로 좋아요.', tags: 'k', pop: 2, m: '포나가르|머드' },
      { n: '섬 해산물 점심', q: 'Nha Trang island seafood', e: '🦞', what: '투어 포함 해산물', p: '투어 포함', w: '투어에 점심이 들어 있는지 확인하세요.', tags: 'k', pop: 1, m: '호핑' }
    ],
    'th-bangkok': [
      { n: '팁싸마이 팟타이', q: 'Thipsamai Pad Thai', e: '🍜', what: '계란 덮은 팟타이', p: '100~300바트', w: '저녁 줄이 길어요. 아이 것은 땅콩·고춧가루 빼고.', tags: 'k', pop: 3, m: '아이콘시암|왕궁|도착' },
      { n: '쏨분 씨푸드', q: 'Somboon Seafood', e: '🦀', what: '푸팟퐁커리 (게 카레 볶음)', p: '400~800바트', w: '맵지 않아 아이도 잘 먹어요. 저녁은 예약하세요.', tags: 'k', pop: 3, m: '시암|아이들|아이콘시암' },
      { n: '망고 찹쌀밥', q: 'Mango sticky rice Bangkok', e: '🥭', what: '망고 + 코코넛 찹쌀밥', p: '100~150바트', w: '3~6월이 망고 철이에요.', tags: 'kv', pop: 3, m: '아이콘시암|수상시장|시암' },
      { n: '카오만가이', q: 'Khao man gai Pratunam', e: '🍗', what: '닭고기 덮밥', p: '50~100바트', w: '맵지 않아 아이 메뉴로 좋아요.', tags: 'k', pop: 2, m: '왕궁|왓포' },
      { n: '쏨땀 (파파야 샐러드)', q: 'Som tam Bangkok', e: '🥗', what: '쏨땀', p: '60~120바트', w: '"마이 펫(안 맵게)"을 꼭 말하세요.', tags: 'vh', pop: 2, m: '왕궁|왓포' },
      { n: '보트 국수', q: 'Boat noodles Bangkok', e: '🍜', what: '작은 그릇 국수', p: '15~30바트 (그릇당)', w: '여러 그릇 쌓아 먹어요.', tags: 'kh', pop: 2, m: '수상시장|기찻길' }
    ],
    'th-phuket': [
      { n: '원천 (남부 태국 요리)', q: 'One Chun Phuket', e: '🍛', what: '게살 카레·남부 요리', p: '200~500바트', w: '올드타운의 인기 식당. 저녁은 예약하세요.', tags: 'k', pop: 3, m: '올드타운' },
      { n: '미끼 (푸켓식 국수)', q: 'Mee hokkien Phuket', e: '🍜', what: '푸켓식 볶음 국수', p: '60~120바트', w: '맵지 않아요.', tags: 'k', pop: 2, m: '올드타운|빅부다' },
      { n: '빠통 해산물·똠얌꿍', q: 'Patong seafood restaurant', e: '🦐', what: '똠얌꿍·해산물', p: '300~800바트', w: '해변 식당은 비싸요. 한 블록 안쪽이 싸요.', tags: 'kh', pop: 2, m: '빠통' },
      { n: '파인애플 볶음밥', q: 'Pineapple fried rice Phuket', e: '🍍', what: '파인애플 볶음밥', p: '120~200바트', w: '아이들이 좋아해요.', tags: 'kv', pop: 2, m: '빠통|워터파크' }
    ],
    'ph-cebu': [
      { n: '주부촌 레촌', q: 'Zubuchon Cebu', e: '🐖', what: '레촌 (통돼지 구이)', p: '300~600페소', w: '껍질이 바삭해요. 몰 안 지점이 편해요.', tags: 'k', pop: 3, m: '세부 시티|SM' },
      { n: '수투길 해산물', q: 'Cebu seafood sutukil', e: '🐟', what: '고른 해산물 굽고·끓이고·회로', p: '500~1,000페소', w: '무게당 가격이니 미리 확인하세요.', tags: 'k', pop: 2, m: '리조트|막탄' },
      { n: '졸리비', q: 'Jollibee Cebu', e: '🍗', what: '필리핀 치킨·스파게티', p: '150~300페소', w: '아이들이 가장 좋아하는 필리핀 체인이에요.', tags: 'k', pop: 2, m: '세부 시티|SM|도착' },
      { n: '섬 해산물 바비큐', q: 'Cebu island hopping lunch', e: '🍢', what: '호핑 투어 점심', p: '투어 포함', w: '포함 여부를 확인하세요.', tags: 'k', pop: 1, m: '호핑' },
      { n: '망고 셰이크', q: 'Cebu mango shake', e: '🥭', what: '생망고 셰이크', p: '100~200페소', w: '어디서나 맛있어요.', tags: 'kv', pop: 2, m: '리조트' }
    ],
    'my-kk': [
      { n: '웰컴 시푸드', q: 'Welcome Seafood Restaurant Kota Kinabalu', e: '🦐', what: '수조 해산물 요리', p: '50~120링깃', w: '저녁엔 아주 붐벼요. 일찍 가세요.', tags: 'k', pop: 3, m: '워터프론트|필리피노' },
      { n: '필리피노 야시장 꼬치', q: 'Filipino Market Kota Kinabalu', e: '🍢', what: '해산물·닭꼬치 구이', p: '10~40링깃', w: '바닥이 미끄러워요. 아이 손을 꼭 잡으세요.', tags: 'k', pop: 2, m: '필리피노|야시장' },
      { n: '락사', q: 'Laksa Kota Kinabalu', e: '🍜', what: '코코넛 카레 국수', p: '10~20링깃', w: '조금 매워요.', tags: 'h', pop: 2, m: '워터프론트|도착' },
      { n: '사테 (꼬치)', q: 'Satay Tanjung Aru', e: '🍢', what: '땅콩소스 꼬치', p: '10~25링깃', w: '해 질 녘 먹으며 노을을 봐요.', tags: 'k', pop: 2, m: '탄중아루' }
    ],
    'sg-singapore': [
      { n: '티안티안 치킨라이스', q: 'Tian Tian Hainanese Chicken Rice', e: '🍗', what: '하이난식 치킨라이스', p: '5~8싱가포르달러', w: '맥스웰 호커센터 안. 점심 줄이 길어요.', tags: 'k', pop: 3, m: '차이나타운|맥스웰|도착' },
      { n: '점보 칠리크랩', q: 'Jumbo Seafood Riverside', e: '🦀', what: '칠리크랩 + 번', p: '60~120싱가포르달러', w: '예약 필수. 블랙페퍼 크랩이 덜 매워요.', tags: 'kh', pop: 3, m: '가든스|마리나' },
      { n: '라우파삿 (사테 거리)', q: 'Lau Pa Sat satay street', e: '🍢', what: '사테 꼬치', p: '10~25싱가포르달러', w: '사테 거리는 저녁 7시부터 열려요.', tags: 'k', pop: 2, m: '가든스|마리나' },
      { n: '야쿤 카야토스트', q: 'Ya Kun Kaya Toast', e: '🍞', what: '카야잼 토스트 + 반숙 계란', p: '5~8싱가포르달러', w: '아침 메뉴로 좋아요. 공항에도 있어요.', tags: 'kv', pop: 2, m: '쥬얼|창이|도착' },
      { n: '송파 바쿠테', q: 'Song Fa Bak Kut Teh', e: '🍲', what: '돼지갈비 후추 국물', p: '10~20싱가포르달러', w: '국물 리필이 돼요. 아이도 잘 먹어요.', tags: 'k', pop: 3, m: '차이나타운|마리나' },
      { n: '유니버설·동물원 안 식당', q: 'Universal Studios Singapore restaurant', e: '🎢', what: '테마 레스토랑', p: '15~30싱가포르달러', w: '11시 전에 먹으면 덜 기다려요.', tags: 'kv', pop: 1, m: '유니버설|동물원' }
    ]
  };

  /* ⚡ 벼락치기 여행 — 2주 안에 떠나도 준비가 되는 짧은 코스 (순서 = 추천 순)
   * n 추천 박 수 · fly 해외 비행시간 · name 국내 단기 일정 이름 · lead 마음 편한 최소 준비 일수 · why 좋은 점 · risk 벼락치기라 조심할 것 */
  const QUICK = [
    { id: 'kr-gangneung', name: '강릉 경포와 중앙시장', n: 1, lead: 1,
      why: '첫날은 경포해변과 경포호를 걷고, 다음 날은 미술관에 들러 중앙시장에서 간식을 골라요.',
      risk: '바닷가 숙소가 꽉 찼다면 시내 쪽도 찾아보세요. 비가 오면 미술관을 먼저 가도 좋아요.' },
    { id: 'kr-gyeongju', name: '경주 대릉원과 야경', n: 1, lead: 0,
      why: '대릉원에서 황리단길을 거쳐 동궁과 월지 야경까지 즐겨요. 다음 날은 박물관과 교촌마을을 둘러봐요.',
      risk: '도착이 늦으면 대릉원은 다음 날로 미루세요. 야경을 보려면 마지막 입장 시각을 먼저 확인해요.' },
    { id: 'kr-busan', name: '부산 해운대와 스카이캡슐', n: 1, lead: 3,
      why: '해운대에서 바다와 아쿠아리움을 함께 즐기고, 다음 날 미포에서 스카이캡슐을 타요.',
      risk: '스카이캡슐이 매진이면 미포 해안 산책으로 바꿔요. 돌아갈 시간은 넉넉히 남겨 두세요.' },
    { id: 'kr-yeosu', name: '여수 밤바다와 오동도', n: 1, lead: 2,
      why: '아쿠아플라넷과 케이블카를 즐긴 뒤 밤바다를 보고, 아침엔 오동도를 산책해요.',
      risk: '바람이 강하면 케이블카가 쉬기도 해요. 운행 여부를 확인하고, 쉬는 날엔 이순신광장으로 바로 가세요.' },
    { id: 'jp-fukuoka', n: 2, fly: '1시간 20분', lead: 2, why: '비행이 가장 짧아 오후 비행기로 가도 첫날 저녁을 즐겨요. 시내가 작아 지하철·버스로 다 다녀요.', risk: '유후인노모리 열차는 미리 매진되는 일이 잦아요. 표가 없으면 하카타 버스터미널에서 고속버스로 가요. 가족탕은 당일 전화 예약도 돼요.' },
    { id: 'tw-taipei', n: 2, fly: '2시간 30분', lead: 2, why: '미리 예약할 곳이 거의 없어요. 예스진지 투어는 전날까지 예약돼요.', risk: '야시장·지우펀은 주말 저녁에 아주 붐벼요. 아이와는 평일 이른 시간이 편해요.' },
    { id: 'jp-kansai', n: 2, fly: '1시간 40분', lead: 3, why: '항공편이 가장 많아 갑자기 가도 표를 구하기 쉬워요.', risk: '유니버설 입장권은 날짜 지정제예요. 공식 사이트에서 남은 날짜를 먼저 보고 항공권을 사세요. 익스프레스 패스는 금방 매진돼요.' },
    { id: 'cn-shanghai', n: 2, fly: '1시간 50분', lead: 3, why: '비행이 짧고, 디즈니 표는 전날까지 온라인으로 사요.', risk: '무비자는 한시 정책이라 출발 전 연장 여부를 꼭 확인하세요. 현금·카드가 잘 안 돼서 알리페이·위챗페이에 카드를 미리 연결해야 해요.' },
    { id: 'hk-hkmo', n: 2, fly: '3시간 40분', lead: 3, why: '디즈니가 작아 하루면 충분하고, 당일 표도 온라인으로 사요. 교통이 편해요.', risk: '연말·연휴엔 숙소값이 크게 올라요. 숙소부터 잡고 항공권을 사세요.' },
    { id: 'vn-danang', n: 3, fly: '4시간 30분', lead: 3, why: '밤 비행기가 많아 휴가를 적게 써요. 리조트가 넓고 싸서 쉬기 좋아요.', risk: '바나힐은 전날 예약으로 충분해요. 연말·설 연휴엔 리조트 가격이 크게 올라요.' },
    { id: 'jp-tokyo', n: 2, fly: '2시간 20분', lead: 5, why: '볼거리가 많아 짧게 다녀와도 알차요.', risk: '디즈니 표는 날짜별로 매진돼요. 공식 앱에서 남은 날짜부터 확인하고 항공권을 사세요.' },
    { id: 'jp-okinawa', n: 2, fly: '2시간 10분', lead: 5, why: '렌터카로 다녀서 짐·유모차 걱정이 없어요.', risk: '국제운전면허증이 꼭 필요해요 (경찰서·운전면허시험장·인천공항에서 당일 발급, 여권·사진 지참). 성수기엔 렌터카가 먼저 동나요.' }
  ];

  const CLIMATE = {
    c: { name: '추움', items: ['패딩·두꺼운 외투', '핫팩', '장갑·목도리·모자', '보습 크림·립밤'] },
    m: { name: '선선함', items: ['가벼운 겉옷 (아침저녁 쌀쌀)', '긴팔·긴바지'] },
    w: { name: '따뜻함', items: ['얇은 겉옷', '선크림', '모자'] },
    h: { name: '더움', items: ['반팔·반바지 넉넉히', '선크림 (아이용)', '모자·선글라스', '휴대용 선풍기', '물병'] },
    r: { name: '덥고 비 잦음', items: ['우비·접이식 우산', '아쿠아슈즈·샌들', '여벌 신발', '선크림 (아이용)', '방수 가방'] }
  };

  /* 🎟️ 디즈니 입장권 종류 — 인기순(많이 사는 순). 1인 원화 어림값 [최저, 최고], 날짜·시즌마다 달라요.
   * a 어른 · j 12~17세(없으면 어른값) · c 아이 · s 65세 이상(없으면 어른값) · 아기(0~2세)는 무료.
   * 환율 어림: 1엔≈9.2원, 1위안≈190원, 1홍콩달러≈177원. 실제 가격은 공식 사이트에서 날짜를 골라 확인하세요. */
  const TOKYO_T = [ // 도쿄 디즈니랜드·디즈니씨 공통 가격
    { n: '1일 패스포트', e: '🎫', fit: '아침 개장부터 하루 종일. 처음 가면 대부분 이걸 사요.', a: [73000, 100000], j: [61000, 83000], c: [43000, 52000] },
    { n: '1일 패스포트 + 프리미어 액세스', e: '⚡', fit: '인기 놀이기구를 줄 안 서고 시간 지정. 아이와 가면 대기 시간이 확 줄어요. 놀이기구 1개당 1,500~2,500엔, 보통 1~2개 사요.', a: [101000, 146000], j: [89000, 129000], c: [71000, 98000] },
    { n: '얼리 이브닝 패스포트', e: '🌇', fit: '토·일·공휴일 오후 3시부터. 도착 첫날이나 반나절만 놀 때.', a: [60000, 80000], j: [52000, 69000], c: [35000, 41000] },
    { n: '위크나이트 패스포트', e: '🌙', fit: '평일 오후 5시부터. 퍼레이드·불꽃만 볼 때 가장 싸요.', a: [41000, 57000], c: [41000, 57000] }
  ];
  const TICKETS = {
    '도쿄 디즈니랜드': { site: 'https://www.tokyodisneyresort.jp/', free: '만 3세 이하 무료', items: TOKYO_T },
    '도쿄 디즈니씨': { site: 'https://www.tokyodisneyresort.jp/', free: '만 3세 이하 무료', items: TOKYO_T },
    '상하이 디즈니랜드': { site: 'https://www.shanghaidisneyresort.com/', free: '키 1m 이하 무료', items: [
      { n: '1일권', e: '🎫', fit: '가장 많이 사요. 공식 앱·사이트에서 날짜 지정, 여권으로 입장.', a: [90000, 152000], c: [68000, 114000], s: [68000, 114000] },
      { n: '1일권 + 프리미어 액세스', e: '⚡', fit: '트론·캐리비안 등 인기 기구 줄 안 서기. 1회 60~150위안.', a: [118000, 209000], c: [96000, 171000], s: [96000, 171000] },
      { n: '2일권', e: '📆', fit: '이틀 연속 갈 때. 하루씩 두 번 사는 것보다 조금 싸요.', a: [171000, 288000], c: [128000, 216000], s: [128000, 216000] }
    ] },
    '홍콩 디즈니랜드': { site: 'https://www.hongkongdisneyland.com/', free: '만 2세 이하 무료', items: [
      { n: '1일권', e: '🎫', fit: '가장 많이 사요. 날짜 지정, 공원이 작아서 하루면 충분해요.', a: [113000, 170000], c: [84000, 127000], s: [18000, 18000] },
      { n: '1일권 + 프리미어 액세스', e: '⚡', fit: '겨울왕국 구역 등 인기 기구 줄 안 서기. 주말·방학에 특히 유용해요.', a: [148000, 260000], c: [119000, 217000], s: [53000, 108000] }
    ] }
  };

  /* 🚫 가방 규정 — [id, 항목, 이유]. 항공 보안 규정은 바뀔 수 있어 항공사 공지를 함께 보라고 안내한다. */
  const BAG_RULES = {
    hand: { h: '부치는 가방에 넣으면 안 돼요 → 손에 들고 타요', items: [
      ['pb', '보조배터리 (모든 용량)', '부치면 검색대에서 꺼내요. 160Wh 넘는 건 아예 안 되고, 기내에서도 충전·사용이 막혀 있어요. 단자에 테이프를 붙이거나 비닐에 하나씩 넣으세요.'],
      ['ecig', '전자담배·라이터', '라이터는 1인 1개, 몸에 지니고 타요.'],
      ['bat', '여분 배터리 (카메라·드론·게임기)', '리튬 배터리라 보조배터리와 같은 규정이에요.'],
      ['val', '여권·현금·노트북·카메라·귀금속', '부친 짐이 없어지거나 깨져도 보상이 잘 안 돼요.'],
      ['med', '매일 먹는 약·아이 해열제', '짐이 늦게 오면 곤란해요. 처방전·영문 약 이름을 같이 챙기세요.']
    ] },
    check: { h: '기내 가방에 넣으면 안 돼요 → 부쳐요', items: [
      ['liq', '100ml 넘는 액체·젤·스프레이 (샴푸·선크림·치약·고추장)', '기내엔 100ml 이하 용기만, 1L 투명 지퍼백 1인 1개까지예요.'],
      ['blade', '칼·날 6cm 넘는 가위·커터칼', '짧은 손톱깎이·눈썹 가위는 괜찮아요.'],
      ['tool', '공구·스포츠 방망이·긴 삼각대', '둔기로 볼 수 있어서 부쳐야 해요.']
    ] },
    none: { h: '어느 가방에도 안 돼요', items: [
      ['gas', '부탄가스·캠핑 가스·폭죽·성냥', '불이 붙는 물건은 부쳐도 안 돼요.'],
      ['spray', '인화성 스프레이 (살충제·대용량 헤어스프레이)', '소량 화장품용 스프레이만 기내 액체 규정 안에서 돼요.']
    ] },
    baby: ['babyliq', '분유·이유식·아기 물·우유는 100ml 넘어도 기내 OK', '여행 중 필요한 만큼만, 보안 검색 때 꺼내서 보여 주세요.'],
    ship: ['ship', '배는 액체 규정이 느슨하지만, 가스·인화물은 똑같이 안 돼요', '입국할 때 나라별 반입 금지 물건은 비행기와 같아요.']
  };
  const PACK_TIPS = [
    ['🏋️', '무거운 건 바퀴 쪽 아래로', '신발·세면도구를 바닥에, 가벼운 옷은 위에 두면 끌 때 안 넘어져요.'],
    ['🌀', '옷은 돌돌 말아서', '구김이 적고 공간이 20% 정도 남아요.'],
    ['🧒', '아이 옷은 하루치씩 지퍼백에', '상의·하의·속옷·양말을 한 봉지에. 아침마다 하나만 꺼내면 끝.'],
    ['🔝', '액체 지퍼백·보조배터리는 기내 가방 맨 위', '보안 검색 때 바로 꺼낼 수 있어요.'],
    ['🎒', '기내 가방에 여벌옷 1벌씩·물티슈·간식', '부친 짐이 늦게 와도 하루는 버틸 수 있어요.'],
    ['🛍️', '돌아올 자리 20% 비우기', '기념품용 접이식 가방을 하나 넣어 가세요.'],
    ['⚖️', '집에서 무게 재기', '보통 23kg, 저가항공은 15kg 안팎이에요. 항공권에 적힌 무게를 확인하세요.'],
    ['🏷️', '이름표 + 짐 사진 찍어 두기', '짐이 없어졌을 때 신고가 쉬워져요.'],
    ['🧴', '화장품 뚜껑은 랩으로 한 번 감기', '깨지기 쉬운 건 옷 사이에 넣어요.']
  ];

  return { BAG_RULES, PACK_TIPS, COUNTRIES, COURSES, AIRPORTS, CLIMATE, RANK, FARE, FERRY, HOTELS, HOTEL_QUERY, TICKETS, STYLES, FIT, COUPONS, HOT, SHOP, EATS, QUICK, HIDDEN };
})();
