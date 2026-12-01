/*
 * heroes.js — 위인 카드 "이런 사람도 있었어" (UMD: window.BanHeroes / require)
 * {id, who, line}. 사건 결과 화면에 붙는다(선택지의 hero: id).
 * 규칙: 이미 세상을 떠난 인물만, 널리 알려진 사실만, 협력·경청·화해 이야기만. 씁쓸한 결말은 쓰지 않는다. line ≤ 80자.
 */
(function (root) {
  const HEROES = [
    { id: 'sejong', who: '세종대왕',
      line: '세종대왕은 집현전 학자들과 함께 연구했고, 백성이 쉽게 쓸 글자 훈민정음을 만들었다.' },
    { id: 'jang', who: '장영실',
      line: '세종대왕은 장영실의 재주를 알아보고 함께 일했다. 장영실은 스스로 시각을 알리는 물시계 자격루를 만들었다.' },
    { id: 'wright', who: '라이트 형제',
      line: '형 윌버와 동생 오빌은 서로 의견을 나누며 함께 연구했고, 1903년 처음으로 동력 비행기를 하늘에 띄웠다.' },
    { id: 'keller', who: '헬렌 켈러와 앤 설리번',
      line: '앤 설리번 선생님은 보지도 듣지도 못하는 헬렌 켈러의 손바닥에 글자를 써 주며 말을 가르쳤다.' },
    { id: 'curie', who: '마리 퀴리와 피에르 퀴리',
      line: '퀴리 부부는 함께 연구해 새로운 원소 폴로늄과 라듐을 찾아냈다.' },
    { id: 'everest', who: '힐러리와 텐징',
      line: '1953년 힐러리와 텐징은 서로 밧줄로 묶고 에베레스트 정상에 함께 올랐다. 오랫동안 누가 먼저 올랐는지 말하지 않았다.' },
    { id: 'mandela', who: '넬슨 만델라',
      line: '넬슨 만델라는 감옥에서 나온 뒤, 자신을 가뒀던 쪽 사람들과도 대화하며 함께 나라를 이끌었다.' },
    { id: 'banting', who: '밴팅과 베스트',
      line: '의사 밴팅과 학생 베스트는 함께 실험해 당뇨병 치료에 쓰는 인슐린을 찾아냈다.' },
  ];
  const api = { HEROES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BanHeroes = api;
})(typeof window !== 'undefined' ? window : globalThis);
