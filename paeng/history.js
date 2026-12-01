/*
 * history.js — 역사 카드 "역사에서도 이랬다" (UMD: window.PaengHistory / require)
 * {id, who, line}. 사건 결과 화면에 1~2줄로 붙는다(선택지의 history: id).
 * 이미 세상을 떠난 역사 인물만, 널리 알려진 사실만 쓴다. 교훈을 말하지 않고 사실만 놓는다. line ≤ 80자.
 */
(function (root) {
  const HISTORY = [
    { id: 'hanxin', who: '한신',
      line: '천하를 얻자 유방은 일등 공신 한신을 붙잡았다. 한신은 "토끼가 죽으면 사냥개를 삶는다"며 탄식했다.' },
    { id: 'fanli', who: '범려',
      line: '월왕 구천을 도와 오나라를 무너뜨린 범려는 공을 세우자 바로 떠났다. 훗날 장사로 큰 부를 쌓았다.' },
    { id: 'xiaohe', who: '소하·장량',
      line: '장량은 공을 세우고 한발 물러났고, 소하는 스스로 몸을 낮춰 유방의 의심을 피했다. 둘 다 2인자로 살아남았다.' },
    { id: 'jeongdojeon', who: '정도전',
      line: '조선이라는 나라의 틀을 짠 정도전은 제1차 왕자의 난 때 이방원에게 죽임을 당했다.' },
    { id: 'hwanghui', who: '황희',
      line: '황희는 세종 곁에서 18년 동안 영의정 자리를 지켰다. 오래 살아남은 재상의 대명사가 됐다.' },
    { id: 'hanmyeonghoe', who: '한명회',
      line: '한명회는 계유정난 때 수양대군 편에 섰다. 권력의 한가운데로 갔고, 두 딸은 왕비가 됐다.' },
    { id: 'yisunsin', who: '이순신',
      line: '이순신은 모함으로 파직돼 백의종군했다. 다시 삼도수군통제사로 돌아와 명량에서 이겼다.' },
    { id: 'jogwangjo', who: '조광조',
      line: '조광조는 빠른 개혁으로 중종의 신임을 얻었지만, 기묘사화로 귀양 가 사약을 받았다.' },
  ];
  const api = { HISTORY };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PaengHistory = api;
})(typeof window !== 'undefined' ? window : this);
