/*
 * npcs.js — '팽 당하지 마' 등장인물 (캐릭터 시트 HTML과 같은 문구)
 * 브라우저(window.PaengNPCS)와 Node(require) 공용.
 * 파벌은 sim.js newGame과 같다: kim·lee·park = A, yoon·choi = B.
 * Task 5b(스펙 5.9): 명단 20명. 모두 rank(0 사원 ~ 4 임원)와 stats{work 실무, talk 화술, net 인맥, ambition 야망}(1~100)을 가진다.
 * 핵심 5명은 문구·메모를 그대로 두고, 일반 15명은 {id, name, dept, rank, stats, quote}만 가진다.
 * 일반 직원의 파벌은 부서로 정한다(DEPT_FACTION). 이름은 흔한 성+직함 꼴의 가상 인물이다.
 */
(function (root) {
  const NPCS = [
    { id: 'kim', name: '김팀장', dept: '영업기획팀', age: 45, faction: 'A',
      rank: 3, stats: { work: 45, talk: 60, net: 70, ambition: 80 },
      quote: '그거, 내가 예전에 얘기했던 거잖아.',
      memo: { 성격: '위에는 순한 양, 아래로는 공 가로채기 장인',
        원하는것: '윤상무 눈에 드는 것. 올해 임원 승진',
        약점: '실무를 잘 모름. 윤상무 앞에서는 말이 꼬임',
        공략법: '메일로 기록 남기기. 체면은 세워 주되, 상무 앞 보고에 내 이름이 들어가게' } },
    { id: 'park', name: '박대리', dept: '영업기획팀', age: 31, faction: 'A',
      rank: 1, stats: { work: 70, talk: 95, net: 65, ambition: 90 },
      quote: '아 그거요? 제가 정리해서 공유드릴게요~',
      memo: { 성격: '실무는 70점인데 보고는 120점. 어필의 천재',
        원하는것: '나와 같은 승진 자리. 딱 하나뿐',
        약점: '디테일에 약하고 마감 직전에 무너짐',
        공략법: '정면 승부, 아니면 손잡기. 동기 연대가 의외로 셀 수도' } },
    { id: 'lee', name: '이과장', dept: '경영지원팀', age: 38, faction: 'A',
      rank: 2, stats: { work: 55, talk: 70, net: 90, ambition: 65 },
      quote: '야, 이번 개편 때 누가 올라갈지 알아?',
      memo: { 성격: '바람 방향을 제일 먼저 읽는 사람',
        원하는것: '언제나 이기는 편에 서 있기',
        약점: '의리가 없음. 불리해지면 나부터 버림',
        공략법: '정보는 주고받되, 내 진짜 패는 보여주지 않기' } },
    { id: 'choi', name: '최주임', dept: '인사팀', age: 30, faction: 'B',
      rank: 0, stats: { work: 50, talk: 75, net: 85, ambition: 30 },
      quote: '이건 진짜 우리끼리 얘긴데…',
      memo: { 성격: '회사 소문의 정거장. 정은 많음',
        원하는것: '꾸준한 커피와 의리',
        약점: '입이 가벼움. 내 얘기도 똑같이 퍼짐',
        공략법: '밥과 커피는 꾸준히, 비밀은 절대 주지 않기' } },
    { id: 'yoon', name: '윤상무', dept: '사업본부', age: 54, faction: 'B',
      rank: 4, stats: { work: 80, talk: 60, net: 85, ambition: 85 },
      quote: '결론부터.',
      memo: { 성격: '숫자로 말하고, 첫인상으로 사람을 판단함',
        원하는것: "실적, 그리고 '자기 사람'",
        약점: '한번 찍은 사람은 끝까지 안 봄',
        공략법: '보고는 한 장, 결론 먼저. 줄을 서면 크게 얻지만 같이 몰락할 수도' } },
    // ---- 일반 직원 15명 (사원 4 · 대리 3 · 과장 3 · 팀장급 3 · 임원 2) ----
    { id: 'jung', name: '정사원', dept: '개발팀', rank: 0, stats: { work: 72, talk: 30, net: 25, ambition: 40 },
      quote: '말보다 코드가 편해요.' },
    { id: 'seo', name: '서사원', dept: '인사팀', rank: 0, stats: { work: 45, talk: 60, net: 55, ambition: 70 },
      quote: '저도 언젠가는 저 자리에 앉을 거예요.' },
    { id: 'noh', name: '노사원', dept: '재무팀', rank: 0, stats: { work: 65, talk: 35, net: 30, ambition: 25 },
      quote: '숫자는 거짓말을 안 하잖아요.' },
    { id: 'song', name: '송사원', dept: '영업기획팀', rank: 0, stats: { work: 50, talk: 70, net: 45, ambition: 55 },
      quote: '선배, 오늘 점심 뭐 드세요?' },
    { id: 'han', name: '한대리', dept: '영업기획팀', rank: 1, stats: { work: 68, talk: 55, net: 50, ambition: 62 },
      quote: '그 건은 제가 먼저 잡았던 건데요.' },
    { id: 'oh', name: '오대리', dept: '재무팀', rank: 1, stats: { work: 75, talk: 40, net: 45, ambition: 35 },
      quote: '영수증 없으면 처리 못 해 드려요.' },
    { id: 'jang', name: '장대리', dept: '사업본부', rank: 1, stats: { work: 55, talk: 65, net: 70, ambition: 75 },
      quote: '상무님 오늘 기분 괜찮으시대요.' },
    { id: 'kang', name: '강과장', dept: '개발팀', rank: 2, stats: { work: 85, talk: 35, net: 40, ambition: 45 },
      quote: '일정은 두 배로 잡으세요.' },
    { id: 'jo', name: '조과장', dept: '인사팀', rank: 2, stats: { work: 55, talk: 60, net: 80, ambition: 50 },
      quote: '평가 시즌엔 다들 친절해지더라.' },
    { id: 'lim', name: '임과장', dept: '사업본부', rank: 2, stats: { work: 70, talk: 70, net: 55, ambition: 68 },
      quote: '숫자 맞춰 오면 얘기는 내가 할게.' },
    { id: 'shin', name: '신차장', dept: '경영지원팀', rank: 3, stats: { work: 60, talk: 55, net: 75, ambition: 40 },
      quote: '회사는 버티는 사람이 이겨.' },
    { id: 'ryu', name: '류팀장', dept: '재무팀', rank: 3, stats: { work: 75, talk: 50, net: 60, ambition: 55 },
      quote: '예산 얘기면 내 방으로 와.' },
    { id: 'hong', name: '홍팀장', dept: '개발팀', rank: 3, stats: { work: 80, talk: 45, net: 50, ambition: 72 },
      quote: '기획이 바뀌면 일정도 바뀌는 거야.' },
    { id: 'baek', name: '백이사', dept: '경영지원팀', rank: 4, stats: { work: 65, talk: 75, net: 85, ambition: 60 },
      quote: '자네 이름은 들어 봤네.' },
    { id: 'nam', name: '남전무', dept: '사업본부', rank: 4, stats: { work: 70, talk: 80, net: 90, ambition: 78 },
      quote: '줄은 한 번만 서는 거야.' },
  ];
  // 일반 직원의 파벌(부서 기준). 핵심 5명은 각자 faction 필드를 쓴다.
  const DEPT_FACTION = { 영업기획팀: 'A', 경영지원팀: 'A', 개발팀: 'A', 인사팀: 'B', 사업본부: 'B', 재무팀: 'B' };
  if (typeof module !== 'undefined' && module.exports) module.exports = { NPCS, DEPT_FACTION };
  else root.PaengNPCS = { NPCS, DEPT_FACTION };
})(typeof window !== 'undefined' ? window : this);
