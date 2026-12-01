/*
 * events.js — 사건 카드 데이터 (UMD: window.PaengEvents / require)
 * 카드: {id, rank:0..5|'any', who?, text, choices:[{label, fx, later?:{weeks,fx,text}, history?, tag?, betray?}], once?, unlock?}
 * 'expose'와 'betray'는 조건으로만 강제되는 특수 카드다(일반 뽑기에 안 나온다).
 * 'betray'의 who는 런타임 대상: state.betrayer(npc id). 화면은 text의 {who}를 그 사람 이름으로 바꾼다.
 *   선택지의 betray 값('rival'|'none')이 배신자의 새 소속이다.
 * 지금은 엔진 테스트용 최소 세트. 본문 카드는 Task 6에서 채운다.
 */
(function (root) {
  const EVENTS = [
    { id: 'r0_lunch', rank: 0, who: 'kim', text: '팀장이 점심을 같이 가자고 한다.',
      choices: [
        { label: '따라간다', fx: { hp: -2, like: { kim: 6 } } },
        { label: '일이 있다고 한다', fx: { perf: 5, like: { kim: -4 } } },
      ] },
    { id: 'r0_credit', rank: 0, who: 'park', text: '박대리가 내 보고서를 자기 이름으로 올렸다.',
      choices: [
        { label: '참는다', fx: { hp: -5 }, later: { weeks: 2, fx: { like: { park: 5 } }, text: '박대리가 슬쩍 커피를 샀다.' } },
        { label: '윗선에 흘린다', fx: { vis: 0.1, like: { park: -10 } }, tag: 'betray' },
      ] },
    { id: 'any_gossip', rank: 'any', text: '탕비실에서 누군가 소문을 속삭인다.',
      choices: [
        { label: '귀를 기울인다', fx: { gossip: 3 } },
        { label: '자리를 뜬다', fx: { hp: 2 } },
      ] },
    { id: 'any_dinner', rank: 'any', text: '회식 자리. 상사가 술잔을 건넨다.',
      choices: [
        { label: '한 잔만 받고 일찍 들어간다', fx: { hp: -2 } },
        { label: '상사 자랑을 늘어놓는다', fx: { hp: -4, like: { kim: 5, yoon: 5 } }, tag: 'flatter' },
        { label: '동료들 잔도 챙긴다', fx: { hp: -4, like: { lee: 1, choi: 1 } } },
      ] },
    { id: 'expose', rank: 'any', text: '뒷말이 퍼졌다. 누군가 당신의 이야기를 폭로했다!',
      choices: [
        { label: '정면 돌파', fx: { hp: -10, paengRisk: 10 } },
        { label: '사과하고 수습', fx: { hp: -5, vis: -0.1, like: { kim: -5 } } },
      ] },
    { id: 'betray', rank: 'any', who: 'betrayer',
      text: '{who}이(가) 등을 돌렸다. 내 보고서를 들고 박대리 자리로 가는 모습이 보인다.',
      choices: [
        { label: '조용히 보내 준다', fx: { hp: -3, perf: -5 }, betray: 'none' },
        { label: '모두 앞에서 따진다', fx: { hp: -8, vis: 0.05, paengRisk: 5 }, betray: 'rival' },
      ] },
  ];
  const api = { EVENTS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PaengEvents = api;
})(typeof window !== 'undefined' ? window : this);
