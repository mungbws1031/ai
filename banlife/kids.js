/*
 * kids.js — '우리 반 생존기' 사람들 (UMD: window.BanKids / require)
 * 반 친구 12명 + 담임 선생님. 모두 가상 인물이다.
 * {id, name, good(잘하는 것), mood(성격), power 1..5(모둠에 보태는 힘), quote, look{skin,hair,hairStyle,shirt}}
 * 한결(hangyeol)은 라이벌: 다 잘하지만 악당이 아니다. 반장 선거 상대이고 모둠에는 들어오지 않는다.
 */
(function (root) {
  const KIDS = [
    { id: 'hangyeol', name: '한결', good: '공부·말하기', mood: '뭐든 잘하고 자신만만', power: 5, rival: true,
      quote: '이번 시험도 내가 1등 할걸?', look: { skin: '#f3d3b8', hair: '#2b2622', hairStyle: 0, shirt: '#3a6ea5' } },
    { id: 'doyun', name: '도윤', good: '운동', mood: '장난꾸러기, 금방 풀림', power: 3,
      quote: '야, 쉬는 시간에 피구 할 사람!', look: { skin: '#e8bd98', hair: '#3b2a1e', hairStyle: 0, shirt: '#d9534f' } },
    { id: 'seoa', name: '서아', good: '그림', mood: '수줍음, 말보다 그림', power: 4,
      quote: '…이거, 내가 그려 봤어.', look: { skin: '#f6dcc6', hair: '#4a3020', hairStyle: 2, shirt: '#e8a3b5' } },
    { id: 'jiho', name: '지호', good: '공부', mood: '꼼꼼하고 깐깐함', power: 4,
      quote: '그거 틀렸어. 교과서 34쪽 봐.', look: { skin: '#f1cfb4', hair: '#1f1a17', hairStyle: 0, shirt: '#5b8c5a' } },
    { id: 'minseo', name: '민서', good: '말하기', mood: '앞장서는 리더, 단톡방 방장', power: 4,
      quote: '이건 우리끼리 정하자. 어때?', look: { skin: '#f3d3b8', hair: '#2b2622', hairStyle: 1, shirt: '#8e5cc4' } },
    { id: 'yujun', name: '유준', good: '만들기', mood: '조용하고 손재주 좋음', power: 3,
      quote: '그거 고장 났어? 내가 봐 줄게.', look: { skin: '#e8bd98', hair: '#2b2622', hairStyle: 0, shirt: '#7a8b99' } },
    { id: 'haeun', name: '하은', good: '친구 사귀기', mood: '다정하고 친구가 많음', power: 2,
      quote: '같이 가자! 혼자 가면 심심하잖아.', look: { skin: '#f6dcc6', hair: '#6b4226', hairStyle: 2, shirt: '#f0b44c' } },
    { id: 'siwoo', name: '시우', good: '운동', mood: '욱하지만 뒤끝 없음', power: 3,
      quote: '아 진짜! …아냐, 됐어. 미안.', look: { skin: '#d9a77f', hair: '#1f1a17', hairStyle: 0, shirt: '#2f7f86' } },
    { id: 'yerin', name: '예린', good: '음악', mood: '새침하지만 속은 따뜻함', power: 3,
      quote: '흥, 리코더는 내가 좀 하지.', look: { skin: '#f3d3b8', hair: '#3b2a1e', hairStyle: 1, shirt: '#c96fa3' } },
    { id: 'junwoo', name: '준우', good: '게임·퀴즈', mood: '엉뚱하고 웃김', power: 2,
      quote: '문제! 세상에서 제일 긴 단어는?', look: { skin: '#f1cfb4', hair: '#4a3020', hairStyle: 0, shirt: '#4c9a6b' } },
    { id: 'chaewon', name: '채원', good: '글쓰기', mood: '전학 온 지 얼마 안 됨, 낯가림', power: 4,
      quote: '아, 안녕… 나 여기 앉아도 돼?', look: { skin: '#f6dcc6', hair: '#2b2622', hairStyle: 2, shirt: '#6f8fd8' } },
    { id: 'eunho', name: '은호', good: '공부', mood: '걱정이 많음', power: 3,
      quote: '우리 발표 망하면 어떡해…?', look: { skin: '#e8bd98', hair: '#3b2a1e', hairStyle: 1, shirt: '#b0895a' } },
  ];
  const TEACHER = { id: 'teacher', name: '오 선생님', good: '우리 반 담임', mood: '공정하고 잘 들어 줌',
    quote: '말해 줘서 고마워. 같이 방법을 찾아보자.', look: { skin: '#f1cfb4', hair: '#5a4a3e', hairStyle: 1, shirt: '#2d4a3e' } };
  // 학기별 모둠 친구(나 + 3명)
  const GROUPS = { 1: ['seoa', 'doyun', 'eunho'], 2: ['siwoo', 'yerin', 'chaewon'] };
  const RIVAL = 'hangyeol';

  const api = { KIDS, TEACHER, GROUPS, RIVAL };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BanKids = api;
})(typeof window !== 'undefined' ? window : globalThis);
