/*
 * npcs.js — '팽 당하지 마' 등장인물 (캐릭터 시트 HTML과 같은 문구)
 * 브라우저(window.PaengNPCS)와 Node(require) 공용.
 * 파벌은 sim.js newGame과 같다: kim·lee·park = A, yoon·choi = B.
 */
(function (root) {
  const NPCS = [
    { id: 'kim', name: '김팀장', dept: '영업기획팀', age: 45, faction: 'A',
      quote: '그거, 내가 예전에 얘기했던 거잖아.',
      memo: { 성격: '위에는 순한 양, 아래로는 공 가로채기 장인',
        원하는것: '윤상무 눈에 드는 것. 올해 임원 승진',
        약점: '실무를 잘 모름. 윤상무 앞에서는 말이 꼬임',
        공략법: '메일로 기록 남기기. 체면은 세워 주되, 상무 앞 보고에 내 이름이 들어가게' } },
    { id: 'park', name: '박대리', dept: '영업기획팀', age: 31, faction: 'A',
      quote: '아 그거요? 제가 정리해서 공유드릴게요~',
      memo: { 성격: '실무는 70점인데 보고는 120점. 어필의 천재',
        원하는것: '나와 같은 승진 자리. 딱 하나뿐',
        약점: '디테일에 약하고 마감 직전에 무너짐',
        공략법: '정면 승부, 아니면 손잡기. 동기 연대가 의외로 셀 수도' } },
    { id: 'lee', name: '이과장', dept: '경영지원팀', age: 38, faction: 'A',
      quote: '야, 이번 개편 때 누가 올라갈지 알아?',
      memo: { 성격: '바람 방향을 제일 먼저 읽는 사람',
        원하는것: '언제나 이기는 편에 서 있기',
        약점: '의리가 없음. 불리해지면 나부터 버림',
        공략법: '정보는 주고받되, 내 진짜 패는 보여주지 않기' } },
    { id: 'choi', name: '최주임', dept: '인사팀', age: 30, faction: 'B',
      quote: '이건 진짜 우리끼리 얘긴데…',
      memo: { 성격: '회사 소문의 정거장. 정은 많음',
        원하는것: '꾸준한 커피와 의리',
        약점: '입이 가벼움. 내 얘기도 똑같이 퍼짐',
        공략법: '밥과 커피는 꾸준히, 비밀은 절대 주지 않기' } },
    { id: 'yoon', name: '윤상무', dept: '사업본부', age: 54, faction: 'B',
      quote: '결론부터.',
      memo: { 성격: '숫자로 말하고, 첫인상으로 사람을 판단함',
        원하는것: "실적, 그리고 '자기 사람'",
        약점: '한번 찍은 사람은 끝까지 안 봄',
        공략법: '보고는 한 장, 결론 먼저. 줄을 서면 크게 얻지만 같이 몰락할 수도' } },
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = { NPCS };
  else root.PaengNPCS = { NPCS };
})(typeof window !== 'undefined' ? window : this);
