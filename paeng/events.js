/*
 * events.js — 사건 카드 데이터 (UMD: window.PaengEvents / require)
 * 카드: {id, rank:0..4|'any', who?, text, choices:[{label, fx, later?:{weeks,fx,text}, history?, tag?, betray?}], once?}
 *  · 덱: 사원 9 · 대리 9 · 과장 4 · 팀장 3 · 임원 3(shadow 포함) · 공용(any) 11 + 특수 expose·betray
 *    (운동 카드 4장: any_gym · any_futsal · r2_hiking · any_marathon)
 *  · 0번 선택지는 늘 "참는다/묵묵히 일한다" 계열(일벌레 전략이 고르는 쪽)이고 tag가 없다.
 *  · tag: 'flatter'(아부) · 'steal'(가로채기) · 'betray'(배신·윗선에 흘리기) · 'lie'(거짓말·험담) → 엔진이 뒷말 +15
 *  · history: history.js의 id. 결과 화면에 "역사에서도 이랬다"로 붙는다.
 *  · later: 몇 주 뒤에 돌아오는 효과. "그때 그 선택이 지금 돌아왔다."
 * 'expose'와 'betray'는 조건으로만 강제되는 특수 카드다(일반 뽑기에 안 나온다).
 * 'betray'의 who는 런타임 대상: state.betrayer(npc id). 화면은 text의 {who}를 그 사람 이름으로 바꾼다.
 *   선택지의 betray 값('rival'|'none')이 배신자의 새 소속이다.
 * 'shadow'(임원)를 수락하면 2인자 엔딩('second')이다.
 */
(function (root) {
  const EVENTS = [
    // ================= 사원 (9) =================
    { id: 'r0_stolen_plan', rank: 0, who: 'kim',
      text: '김팀장이 내 기획서를 자기 이름으로 올렸다. "그거, 내가 예전에 얘기했던 거잖아."',
      choices: [
        { label: '참는다. 다음 기획서를 쓴다', fx: { hp: -3 }, history: 'hanxin',
          later: { weeks: 3, fx: { perf: -4, like: { kim: 3 } }, text: '김팀장이 또 내 아이디어로 칭찬을 받았다. 그때 참은 게 버릇이 됐다.' } },
        { label: '회의에서 따진다', fx: { hp: -4, vis: 0.08, like: { kim: -12 } },
          later: { weeks: 2, fx: { like: { choi: 4 } }, text: '"그날 회의 사이다였어." 최주임이 커피를 들고 왔다.' } },
        { label: '윤상무에게 슬쩍 흘린다', fx: { vis: 0.1, like: { yoon: 4, kim: -6 } }, tag: 'betray',
          later: { weeks: 2, fx: { paengRisk: 5, like: { kim: -10 } }, text: '누가 상무님께 말했는지, 김팀장은 결국 알아냈다.' } },
        { label: '다음 기획서부터 메일로 기록을 남긴다', fx: { vis: 0.03, like: { kim: -2 } },
          later: { weeks: 3, fx: { vis: 0.06, perf: 4 }, text: '"그 기획, 누가 먼저 냈더라?" 메일함이 대신 대답했다.' } },
      ] },
    { id: 'r0_overtime', rank: 0, who: 'kim',
      text: '퇴근 10분 전. 김팀장이 자료를 내민다. "내일 아침까지만. 별거 아니야."',
      choices: [
        { label: '묵묵히 야근한다', fx: { hp: -5, perf: 6, like: { kim: 3 } } },
        { label: '"내일 오전까지 드릴게요" 하고 협상한다', fx: { perf: 2, like: { kim: -3 } } },
        { label: '박대리에게 반 떼어 준다', fx: { hp: -2, perf: 3, like: { park: 4, kim: 1 } },
          later: { weeks: 2, fx: { vis: -0.05 }, text: '반 떼어 준 그 자료, 박대리가 "제가 정리했습니다"로 발표했다.' } },
      ] },
    { id: 'r0_karaoke', rank: 0, who: 'kim',
      text: '회식 2차 노래방. 김팀장이 마이크를 쥐여 준다. "신입이 한 곡 해야지?"',
      choices: [
        { label: '탬버린만 열심히 친다', fx: { hp: -3, like: { kim: 2 } } },
        { label: '한 곡 뽑는다', fx: { hp: -5, like: { kim: 5, lee: 3, choi: 3 } } },
        { label: '"팀장님 18번 가시죠!" 하고 띄워 드린다', fx: { hp: -4, like: { kim: 10 } }, tag: 'flatter',
          later: { weeks: 2, fx: { like: { park: -3, choi: -2 } }, text: '"너 그날 좀 심하더라." 단톡방 밖 단톡방이 생겼다.' } },
        { label: '막차 핑계로 빠진다', fx: { hp: 2, like: { kim: -5 } } },
      ] },
    { id: 'r0_secret', rank: 0, who: 'choi',
      text: '최주임: "이건 진짜 우리끼리 얘긴데… 박대리 연봉 협상 얘기 들었어?"',
      choices: [
        { label: '"나 바빠" 하고 모니터만 본다', fx: { like: { choi: -2 } } },
        { label: '들어 주고 커피를 산다', fx: { gossip: 3, like: { choi: 5 } } },
        { label: '내 얘기도 하나 풀어 준다', fx: { gossip: 4, like: { choi: 8 } },
          later: { weeks: 2, fx: { gossip: 4, like: { park: -5 } }, text: '내가 풀어 준 얘기가 한 바퀴 돌아 박대리 귀에 들어갔다.' } },
        { label: '박대리 흉을 보탠다', fx: { gossip: 4, like: { choi: 4, park: -8 } }, tag: 'lie' },
      ] },
    { id: 'r0_elevator_lee', rank: 0, who: 'lee',
      text: '이과장이 엘리베이터에서 어깨를 툭 친다. "야, 이번 개편 때 누가 올라갈지 알아?"',
      choices: [
        { label: '"저는 일만 하려고요" 하고 웃는다', fx: { like: { lee: -2 } } },
        { label: '"선배는 누구 같으세요?" 하고 귀를 연다', fx: { gossip: 2, like: { lee: 5 } } },
        { label: '김팀장 뒷얘기를 슬쩍 꺼낸다', fx: { gossip: 4, like: { lee: 6, kim: -3 } }, tag: 'betray',
          later: { weeks: 3, fx: { like: { kim: -8 } }, text: '이과장은 그 얘기를 김팀장에게 그대로 옮겼다. 바람 방향이 바뀌었나 보다.' } },
      ] },
    { id: 'r0_weekend', rank: 0, who: 'kim',
      text: '금요일 저녁 6시. 팀 단톡방: "내일 잠깐 나올 수 있는 사람?"',
      choices: [
        { label: '조용히 손을 든다', fx: { hp: -6, perf: 7, like: { kim: 4 } } },
        { label: '읽고 답을 안 한다', fx: { hp: 3, like: { kim: -4 } } },
        { label: '"박대리님이 이 건 잘 아시잖아요" 하고 넘긴다', fx: { like: { kim: 1, park: -8 } }, tag: 'lie',
          later: { weeks: 1, fx: { like: { park: -4 } }, text: '"주말에 저 추천하셨다면서요?" 박대리가 웃는데 눈은 안 웃는다.' } },
        { label: '"오전만 됩니다" 하고 나간다', fx: { hp: -3, perf: 3, like: { kim: 2 } } },
      ] },
    { id: 'r0_rival_team', rank: 0, who: 'park',
      text: '박대리가 탕비실에서 말을 건다. "우리 동기끼리 이번 프로젝트 같이 할래?"',
      choices: [
        { label: '"각자 하자" 하고 혼자 한다', fx: { perf: 3, like: { park: -3 } } },
        { label: '손을 잡는다', fx: { like: { park: 8 } },
          later: { weeks: 3, fx: { vis: -0.04, like: { park: 3 } }, text: '발표는 박대리가 했다. "저희가 같이 했고요~" \'저희\'라도 들어간 게 어딘가.' } },
        { label: '손잡는 척하고 핵심 자료는 숨긴다', fx: { perf: 5, like: { park: 4 } }, tag: 'lie',
          later: { weeks: 2, fx: { like: { park: -12 } }, text: '박대리가 눈치챘다. 동기 사이에 금이 갔다.' } },
      ] },
    { id: 'r0_copier', rank: 0, who: 'jung',
      text: '복사기가 또 종이를 씹었다. 개발팀 정사원이 몇 분째 쩔쩔맨다. "말보다 코드가 편한데…"',
      choices: [
        { label: '내 일부터 한다', fx: { perf: 2 } },
        { label: '같이 덮개를 열고 종이를 뺀다', fx: { hp: -1, like: { jung: 10 } },
          later: { weeks: 3, fx: { perf: 3, like: { jung: 3 } }, text: '정사원이 엑셀 매크로를 하나 짜 줬다. 야근 한 시간이 사라졌다.' } },
        { label: '"개발팀이 이것도 고쳐요?" 하고 웃는다', fx: { like: { jung: -3 } } },
      ] },
    { id: 'r0_peer_review', rank: 0, who: 'seo',
      text: '인사팀 서사원이 다면평가 마감을 알린다. 익명이란다. 박대리 칸이 비어 있다.',
      choices: [
        { label: '무난하게 \'보통\'을 준다', fx: {} },
        { label: '박대리를 깎아내린다', fx: { like: { park: -4 } }, tag: 'betray',
          later: { weeks: 3, fx: { gossip: 4, like: { choi: -4, park: -8 } }, text: '익명이라던 다면평가. 최주임이 "그거 너지?" 하고 웃었다.' } },
        { label: '박대리 장점을 길게 적어 준다', fx: { like: { park: 4, seo: 2 } },
          later: { weeks: 2, fx: { like: { park: 3 } }, text: '"평가 잘 써 줬더라." 박대리가 처음으로 먼저 인사했다.' } },
      ] },

    // ================= 대리 (9) =================
    { id: 'r1_sasu', rank: 1, who: 'song',
      text: '신입 송사원이 우리 팀에 왔다. "선배, 오늘 점심 뭐 드세요?" 사수가 돼 달란다.',
      choices: [
        { label: '"내가 좀 바빠서…" 일만 한다', fx: { perf: 3, like: { song: -4 } } },
        { label: '사수를 맡는다', fx: { hp: -3, like: { song: 15 } },
          later: { weeks: 4, fx: { perf: 5, like: { song: 5 } }, text: '송사원이 내 방식대로 만든 첫 보고서를 들고 왔다. 꽤 쓸 만하다.' } },
        { label: '박대리에게 떠넘긴다', fx: { like: { song: -2, park: 3 } },
          later: { weeks: 3, fx: { like: { song: -6 } }, text: '송사원은 이제 박대리를 "우리 선배"라고 부른다.' } },
      ] },
    { id: 'r1_blame', rank: 1, who: 'kim',
      text: '프로젝트가 엎어졌다. 김팀장: "이건 실무에서 디테일을 못 챙긴 거지."',
      choices: [
        { label: '고개 숙이고 듣는다', fx: { hp: -4, like: { kim: 3 } }, history: 'yisunsin',
          later: { weeks: 4, fx: { vis: 0.05, like: { yoon: 3 } }, text: '엎어진 진짜 이유가 밝혀졌다. 다음 프로젝트가 다시 내게 왔다.' } },
        { label: '메일 기록을 조용히 보여 준다', fx: { vis: 0.05, like: { kim: -8 } },
          later: { weeks: 2, fx: { like: { yoon: 5 } }, text: '메일 기록이 윤상무 책상까지 갔다. "정확한 친구네."' } },
        { label: '박대리 탓으로 돌린다', fx: { like: { kim: 3, park: -10 } }, tag: 'lie',
          later: { weeks: 3, fx: { gossip: 4, like: { park: -5, choi: -4 } }, text: '"그거 박대리 탓 아니었다며?" 탕비실은 다 알고 있었다.' } },
      ] },
    { id: 'r1_poach', rank: 1, who: 'park',
      text: '박대리가 정사원에게 커피를 사 주며 속삭인다. "우리 쪽 오면 편해~" 우리 팀 막내 정사원이다.',
      choices: [
        { label: '모른 척한다', fx: {},
          later: { weeks: 2, fx: { like: { jung: -6 } }, text: '정사원 책상에 박대리가 사 준 텀블러가 놓여 있다.' } },
        { label: '정사원을 따로 불러 밥을 산다', fx: { hp: -2, like: { jung: 10 } } },
        { label: '박대리에게 "선 넘지 마" 한다', fx: { like: { park: -8, jung: 4 } } },
        { label: '정사원 험담을 박대리에게 흘린다', fx: { like: { park: 4, jung: -12 } }, tag: 'lie',
          later: { weeks: 3, fx: { like: { jung: -8, choi: -3 } }, text: '험담은 돌고 돌아 본인 귀에 들어갔다. 정사원이 인사를 안 한다.' } },
      ] },
    { id: 'r1_deadline', rank: 1, who: 'park',
      text: '마감 전날 밤 11시. 박대리 파트가 통째로 비어 있다. 디테일에 약한 그 사람답다.',
      choices: [
        { label: '내 몫만 끝내고 퇴근한다', fx: { perf: 3 } },
        { label: '밤새 메꿔 준다', fx: { hp: -8, perf: 4, like: { park: 10, kim: 3 } },
          later: { weeks: 3, fx: { like: { park: 4 } }, text: '"그때 고마웠다." 박대리가 회의에서 내 편을 들었다. 처음 있는 일이다.' } },
        { label: '김팀장에게 미리 보고해 둔다', fx: { vis: 0.06, like: { kim: 4, park: -12 } }, tag: 'betray' },
      ] },
    { id: 'r1_elevator_yoon', rank: 1, who: 'yoon',
      text: '엘리베이터에 윤상무와 단둘이. 12층까지 40초. "자네, 요즘 뭐 하나?"',
      choices: [
        { label: '"열심히 하고 있습니다" 하고 웃는다', fx: { like: { yoon: 1 } } },
        { label: '결론부터, 숫자 하나로 말한다', fx: { vis: 0.06, like: { yoon: 6 } } },
        { label: '"지난번 상무님 발표, 감동이었습니다"', fx: { like: { yoon: 8 } }, tag: 'flatter',
          later: { weeks: 2, fx: { like: { yoon: -6 } }, text: '윤상무가 지나가며 말했다. "아부는 보고서로 하게."' } },
      ] },
    { id: 'r1_line', rank: 1, who: 'lee',
      text: '이과장이 술잔을 내려놓는다. "너 솔직히 말해 봐. 김팀장 라인이냐, 윤상무 라인이냐?"',
      choices: [
        { label: '"저는 회사 라인입니다" 하고 웃어넘긴다', fx: { like: { lee: -1 } } },
        { label: '김팀장 쪽이라고 한다', fx: { like: { kim: 5, lee: 2 } },
          later: { weeks: 4, fx: { like: { yoon: -4 } }, text: '"자네가 김팀장 사람이라며?" 윤상무의 눈빛이 식었다.' } },
        { label: '윤상무 쪽이라고 한다', fx: { like: { yoon: 4, lee: 2, kim: -4 } }, history: 'hanmyeonghoe' },
        { label: '양쪽에 다 그렇다고 한다', fx: { gossip: 4, like: { lee: 4 } }, tag: 'lie',
          later: { weeks: 3, fx: { like: { lee: -8, kim: -4 } }, text: '이과장이 제일 먼저 눈치챘다. 두 줄을 다 잡은 손은 금방 티가 났다.' } },
      ] },
    { id: 'r1_receipt', rank: 1, who: 'oh',
      text: '법카 영수증 한 장이 없다. 재무팀 오대리: "영수증 없으면 처리 못 해 드려요."',
      choices: [
        { label: '내 돈으로 메운다', fx: { hp: -2 } },
        { label: '오대리에게 사정하고 다음엔 꼭 챙긴다', fx: { like: { oh: 6 } } },
        { label: '날짜를 고쳐 다른 영수증을 낸다', fx: { hp: 1 }, tag: 'lie',
          later: { weeks: 4, fx: { paengRisk: 10, like: { oh: -15 } }, text: '재무 감사에서 날짜를 고친 영수증이 나왔다. 오대리가 한숨을 쉰다.' } },
      ] },
    { id: 'r1_hiking', rank: 1, who: 'kim',
      text: '김팀장: "이번 주말 팀 워크숍. 등산이야. 자율 참석!" 자율이 자율이 아니다.',
      choices: [
        { label: '등산화를 산다', fx: { hp: -6, like: { kim: 4, lee: 2 } } },
        { label: '가족 행사가 있다고 한다', fx: { hp: 4, like: { kim: -5 } } },
        { label: '정상에서 김팀장 인생샷을 찍어 드린다', fx: { hp: -6, like: { kim: 10 } }, tag: 'flatter',
          later: { weeks: 2, fx: { like: { lee: -3 } }, text: '김팀장 프로필 사진이 바뀌었다. 이과장이 그걸 보고 한숨을 쉰다.' } },
      ] },
    { id: 'r1_account', rank: 1, who: 'han',
      text: '옆자리 한대리: "그 건은 제가 먼저 잡았던 건데요." 거래처 하나를 두고 신경전이다.',
      choices: [
        { label: '양보한다', fx: { perf: -3, like: { han: 6 } } },
        { label: '김팀장에게 판정을 맡긴다', fx: { like: { kim: 2, han: -3 } } },
        { label: '같이 하자고 한다', fx: { hp: -2, perf: 2, like: { han: 8 } },
          later: { weeks: 3, fx: { perf: 4 }, text: '한대리와 같이 딴 거래처에서 재주문이 들어왔다.' } },
        { label: '몰래 먼저 계약서를 보낸다', fx: { perf: 8, like: { han: -15 } }, tag: 'steal',
          later: { weeks: 2, fx: { gossip: 4, like: { kim: -3 } }, text: '"남의 거래처 채 갔다며?" 소문이 김팀장 귀까지 갔다.' } },
      ] },

    // ================= 과장 (3) =================
    { id: 'r2_ally_credit', rank: 2, who: 'noh',
      text: '노사원이 밤새 만든 분석. 윤상무 보고에 내 이름만 넣으면 딱인데.',
      choices: [
        { label: '노사원 이름을 넣어 올린다', fx: { vis: 0.03, like: { noh: 12 } },
          later: { weeks: 3, fx: { perf: 5, like: { noh: 5 } }, text: '노사원이 다음 분석도 먼저 들고 왔다. "과장님 것부터 할게요."' } },
        { label: '내 이름만 넣는다', fx: { vis: 0.1, perf: 6, like: { noh: -15 } }, tag: 'steal', history: 'hanxin',
          later: { weeks: 3, fx: { like: { noh: -10, choi: -4 } }, text: '노사원이 요즘 말이 없다. 인사팀에 면담을 신청했단다.' } },
        { label: '보고 자리에 노사원을 데려간다', fx: { hp: -2, vis: 0.06, like: { noh: 10, yoon: 3 } } },
      ] },
    { id: 'r2_one_page', rank: 2, who: 'yoon',
      text: '윤상무: "결론부터." 20장짜리 보고서를 들고 왔는데.',
      choices: [
        { label: '준비한 대로 1장부터 넘긴다', fx: { hp: -3, like: { yoon: -3 } } },
        { label: '마지막 장 결론부터 꺼낸다', fx: { vis: 0.08, like: { yoon: 6 } } },
        { label: '"상무님 말씀대로 해 봤습니다"', fx: { like: { yoon: 8 } }, tag: 'flatter',
          later: { weeks: 3, fx: { like: { yoon: -5 } }, text: '"내가 언제 그렇게 말했나?" 윤상무는 한번 찍으면 끝까지 기억한다.' } },
      ] },
    { id: 'r2_kim_falls', rank: 2, who: 'kim',
      text: '김팀장이 임원 승진에서 떨어졌다. 빈 잔을 들고 내 자리로 온다. "한잔할까?"',
      choices: [
        { label: '끝까지 들어 준다', fx: { hp: -4, like: { kim: 10 } } },
        { label: '이참에 윤상무 라인으로 갈아탄다', fx: { like: { yoon: 6, kim: -15 } }, tag: 'betray', history: 'hanmyeonghoe',
          later: { weeks: 4, fx: { like: { lee: -4 } }, text: '"빠르네." 이과장이 웃었다. 칭찬은 아니었다.' } },
        { label: '김팀장의 실무 공백을 내가 메운다', fx: { hp: -5, perf: 6, like: { kim: 6, yoon: 2 } },
          later: { weeks: 3, fx: { vis: 0.05 }, text: '팀이 안 무너진 걸 윤상무가 봤다. 누가 받쳤는지도.' } },
      ] },
    { id: 'r2_hiking', rank: 2, who: 'yoon',
      text: '윤상무가 토요일 아침 7시 등산 모임에 "시간 되면" 오라고 했다. 시간은 되는 걸로 정해져 있다.',
      choices: [
        { label: '주말은 쉰다고 정중히 빠진다', fx: { hp: 4, like: { yoon: -3 } }, history: 'hwanghui' },
        { label: '새벽같이 따라간다', fx: { hp: -6, like: { yoon: 5 } },
          later: { weeks: 2, fx: { paengRisk: -5 }, text: '정상에서 상무가 지나가듯 한 말이 이번 개편 얘기였다.' } },
        { label: '이과장도 데려간다', fx: { hp: -6, like: { yoon: 2, lee: 4 } },
          later: { weeks: 3, fx: { vis: 0.04, like: { park: -4 } }, text: '이과장이 그날 이후 상무 라인이라고 떠들고 다닌다. 내 이름도 같이.' } },
      ] },

    // ================= 팀장 (3) =================
    { id: 'r3_cut_list', rank: 3, who: 'shin',
      text: '구조조정안을 짜라는 지시. 설계는 내가, 칼은 내 이름으로. 신차장: "회사는 버티는 사람이 이겨."',
      choices: [
        { label: '시킨 대로 성과 순서로 짠다', fx: { hp: -4, like: { yoon: 3 } }, history: 'jeongdojeon',
          later: { weeks: 3, fx: { paengRisk: 5, like: { lee: -5, choi: -5 } }, text: '구조조정이 끝났다. 미움은 설계한 사람이 다 받았다.' } },
        { label: '끝까지 버텨 아무도 안 낸다', fx: { hp: -3, like: { yoon: -8, kim: 5, lee: 4, choi: 4 } },
          later: { weeks: 2, fx: { paengRisk: 8 }, text: '"팀장이 사람만 챙기더라." 윤상무 수첩에 한 줄이 생겼다.' } },
        { label: '박대리 쪽 사람을 적어 낸다', fx: { like: { yoon: 3, park: -15 } }, tag: 'betray',
          later: { weeks: 3, fx: { gossip: 6 }, text: '명단이 새어 나갔다. 누가 적었는지까지.' } },
      ] },
    { id: 'r3_reform', rank: 3, who: 'hong',
      text: '회의 문화를 싹 바꾸는 내 개혁안. 홍팀장: "기획이 바뀌면 일정도 바뀌는 거야."',
      choices: [
        { label: '하던 대로 둔다', fx: {} },
        { label: '한 번에 다 바꾼다', fx: { vis: 0.08, perf: 4, like: { hong: -10, kim: -6, lee: -5 } }, history: 'jogwangjo',
          later: { weeks: 3, fx: { paengRisk: 8, like: { kim: -4 } }, text: '개혁안은 통과됐다. 그리고 반대하던 사람들이 한 팀이 됐다.' } },
        { label: '한 팀씩 시범으로 바꾼다', fx: { hp: -3, vis: 0.04, like: { hong: 5, yoon: 3 } } },
      ] },
    { id: 'r3_rival_lead', rank: 3, who: 'park',
      text: '박대리가 옆 팀 팀장이 됐다. "우리 동기끼리 잘해 보자~" 내 팀 한대리에게도 웃는다.',
      choices: [
        { label: '내 팀 일에만 집중한다', fx: { perf: 4, like: { han: -3 } } },
        { label: '동기 연대를 받아들인다', fx: { like: { park: 10 } },
          later: { weeks: 4, fx: { vis: -0.04, like: { park: -6 } }, text: '연대는 연대였다. 박대리 발표 자료엔 우리 팀 숫자가 들어 있었다.' } },
        { label: '한대리를 따로 챙긴다', fx: { hp: -2, like: { han: 12 } } },
        { label: '박대리 실수를 윤상무에게 흘린다', fx: { like: { yoon: 3, park: -12 } }, tag: 'betray',
          later: { weeks: 2, fx: { gossip: 5, like: { lee: -3 } }, text: '"동기를 판다더라." 소문은 박대리보다 빨랐다.' } },
      ] },

    // ================= 임원 (3) =================
    { id: 'shadow', rank: 4, who: 'nam',
      text: '남전무가 조용히 문을 닫는다. "사장 자리엔 내가 앉지. 자네는 내 옆에서 실세로 남게. 줄은 한 번만 서는 거야."',
      choices: [
        { label: '정중히 사양하고 내 길을 간다', fx: { hp: -2, like: { nam: -6 } } },
        // 수락하면 판이 끝난다(2인자 엔딩). 윤상무 라인을 떠나는 셈이라 윤상무 호감은 떨어진다.
        { label: '손을 잡고 실세로 남는다', fx: { ending: 'second', like: { nam: 10, yoon: -20 } }, history: 'xiaohe' },
        { label: '대답을 미루고 윤상무에게 귀띔한다', fx: { like: { yoon: 6, nam: -15 } }, tag: 'betray',
          later: { weeks: 2, fx: { gossip: 5, paengRisk: 5 }, text: '남전무는 누가 말했는지 안다. 임원 회의 공기가 차가워졌다.' } },
      ] },
    { id: 'r4_spinoff', rank: 4, who: 'baek',
      text: '백이사: "자네 이름은 들어 봤네. 밖에서 같이 회사 하나 차려 볼 생각 없나?"',
      choices: [
        { label: '지금 자리에 집중한다', fx: {} },
        { label: '명함만 받아 둔다', fx: { like: { baek: 5 } }, history: 'fanli',
          later: { weeks: 3, fx: { like: { baek: 3 } }, text: '백이사에게서 문자가 왔다. "문은 열려 있네."' } },
        { label: '그 제안을 윤상무에게 보고한다', fx: { like: { yoon: 5, baek: -15 } }, tag: 'betray',
          later: { weeks: 3, fx: { gossip: 4 }, text: '"사람 팔아서 점수 딴다며?" 임원실 복도가 조용히 수군댄다.' } },
      ] },
    { id: 'r4_your_man', rank: 4, who: 'yoon',
      text: '사장 인선 한 달 전. 윤상무가 묻는다. "자네, 내 사람인가?"',
      choices: [
        { label: '"회사 사람입니다."', fx: { like: { yoon: -3 } }, history: 'hwanghui' },
        { label: '"네, 상무님 사람입니다."', fx: { like: { yoon: 8 } }, history: 'hanmyeonghoe',
          later: { weeks: 4, fx: { paengRisk: 5 }, text: '줄은 굵어졌다. 같이 흔들릴 무게도 생겼다.' } },
        { label: '대답 대신 내 사람들을 소개한다', fx: { hp: -2, like: { yoon: 5, kim: 2, lee: 2 } } },
      ] },

    // ================= 공용 (11) =================
    // ---- 운동 ----
    { id: 'any_gym', rank: 'any', who: 'park',
      text: '새벽 6시 헬스장. 박대리가 거울 앞에서 셀카를 찍고 있다. 눈이 마주쳤다.',
      choices: [
        { label: '못 본 척 내 운동만 한다', fx: { hp: 3 } },
        { label: '같이 하자고 말을 건다', fx: { like: { park: 5 } },
          later: { weeks: 2, fx: { vis: 0.04 }, text: '박대리 단톡에 "새벽 운동 메이트 생김🔥" 사진에 내 뒷모습이 같이 올라왔다. 다들 나를 부지런한 사람으로 안다.' } },
        { label: '셀카 배경에 슬쩍 걸려 준다', fx: { vis: 0.03 },
          later: { weeks: 1, fx: { like: { kim: -4 } }, text: '그 사진, 팀장님이 "얘는 일 안 하고 운동만 하나" 하셨단다.' } },
      ] },
    { id: 'any_futsal', rank: 'any', who: 'kim',
      text: '사내 풋살 대회. 김팀장이 골키퍼를 자청했다. 배가 골대를 반쯤 막는다.',
      choices: [
        { label: '야근 핑계로 빠진다', fx: { perf: 3, like: { kim: -2 } } },
        { label: '죽어라 뛴다', fx: { hp: -5, like: { lee: 3, choi: 3 } },
          later: { weeks: 3, fx: { vis: 0.05 }, text: '회식 자리에서 누가 나를 "우리 팀 에이스"라고 불렀다.' } },
        { label: '김팀장 앞으로 공을 몰아 줘 첫 골을 만든다', fx: { like: { kim: 10 } }, tag: 'flatter',
          later: { weeks: 2, fx: { like: { lee: -3, choi: -3 } }, text: '"짜고 친 축구"라는 말이 탕비실에 돌았다.' } },
      ] },
    { id: 'any_marathon', rank: 'any', who: 'choi',
      text: '최주임이 사내 기부 마라톤 신청서를 내밀었다. "5km만요. 인사팀 실적이라서요."',
      choices: [
        { label: '후원금만 내고 빠진다', fx: { like: { choi: 2 } } },
        { label: '같이 뛴다', fx: { hp: -5, like: { choi: 5 } },
          later: { weeks: 2, fx: { paengRisk: -3 }, text: '결승선에서 숨 고르던 최주임이 다음 인사 일정을 흘렸다.' } },
        { label: '완주 인증샷을 사내 게시판에 올린다', fx: { vis: 0.05, like: { park: -3 } },
          later: { weeks: 1, fx: { vis: -0.02 }, text: '댓글에 박대리가 "저는 10km 뛰었는데ㅎㅎ"라고 달았다.' } },
      ] },
    // ---- 회사 생활 ----
    { id: 'any_gossip', rank: 'any',
      text: '탕비실에서 누군가 속삭인다. "이번에 누가 날아간대…"',
      choices: [
        { label: '조용히 커피만 탄다', fx: { hp: 1 } },
        { label: '귀를 기울인다', fx: { gossip: 3, like: { choi: 2 } } },
        { label: '소문에 살을 붙인다', fx: { gossip: 6, like: { choi: 3 } }, tag: 'lie',
          later: { weeks: 2, fx: { like: { lee: -4, park: -4 } }, text: '살을 붙인 소문이 돌아왔다. 출처가 나라는 말과 함께.' } },
      ] },
    { id: 'any_dinner', rank: 'any',
      text: '회식 자리. 상사가 술잔을 건넨다. "오늘은 빼지 말고!"',
      choices: [
        { label: '한 잔만 받고 일찍 들어간다', fx: { hp: -2 } },
        { label: '상사 자랑을 늘어놓는다', fx: { hp: -4, like: { kim: 5, yoon: 5 } }, tag: 'flatter' },
        { label: '동료들 잔도 챙긴다', fx: { hp: -5, like: { lee: 3, choi: 3, park: 2 } } },
        { label: '끝까지 남아 택시까지 잡아 드린다', fx: { hp: -8, like: { kim: 4, yoon: 4 } },
          later: { weeks: 1, fx: { hp: -3 }, text: '다음 날 아침, 숙취가 회의보다 길었다.' } },
      ] },
    { id: 'any_checkup', rank: 'any',
      text: '건강검진 결과지가 왔다. \'스트레스 지수: 매우 높음\'',
      choices: [
        { label: '결과지를 서랍에 넣는다', fx: { hp: -2 },
          later: { weeks: 4, fx: { hp: -5 }, text: '서랍에 넣어 둔 그 결과지. 몸이 먼저 기억하고 있었다.' } },
        { label: '연차를 하루 낸다', fx: { hp: 12, perf: -3 } },
        { label: '점심마다 최주임과 산책한다', fx: { hp: 6, like: { choi: 2 } } },
      ] },
    { id: 'any_meeting', rank: 'any',
      text: '월요일 아침 회의가 1시간째다. 결론은 "다음 회의에서".',
      choices: [
        { label: '받아 적는다', fx: { hp: -2 } },
        { label: '"결론부터 정리하면…" 하고 끼어든다', fx: { vis: 0.05, like: { yoon: 3, kim: -2 } } },
        { label: '노트북으로 몰래 내 일을 한다', fx: { perf: 4 } },
      ] },
    { id: 'any_misfire', rank: 'any',
      text: '메신저 오발송. 팀 단톡방에 "아 진짜 회의 왜 하냐"가 올라갔다.',
      choices: [
        { label: '그냥 둔다', fx: { hp: -3, like: { kim: -3 } } },
        { label: '"다들 공감하시죠? ㅎㅎ" 하고 수습한다', fx: { like: { lee: 3, choi: 3, kim: -2 } } },
        { label: '친구한테 보내려던 거라고 둘러댄다', fx: { like: { kim: 1 } }, tag: 'lie',
          later: { weeks: 2, fx: { gossip: 4, like: { choi: -3 } }, text: '"그거 누구한테 보내려던 건데?" 최주임이 끝까지 물었다.' } },
      ] },
    { id: 'any_pick_side', rank: 'any', who: 'jo',
      text: '인사 개편 소문이 돈다. 인사팀 조과장이 조용히 묻는다. "우리, 이번엔 어느 쪽에 서야 하죠?"',
      choices: [
        { label: '"일만 하면 되죠" 하고 넘긴다', fx: { like: { jo: -2 } } },
        { label: '"지금은 서지 말고 지켜보죠"', fx: { like: { jo: 5 } }, history: 'hwanghui' },
        { label: '같이 이과장 쪽에 붙자고 한다', fx: { like: { jo: 3, lee: 5 } },
          later: { weeks: 4, fx: { paengRisk: 5, like: { jo: -3 } }, text: '같이 붙은 그 줄, 이과장은 벌써 다른 줄로 옮겨 서 있었다.' } },
        { label: '조과장 고민을 윗선에 흘린다', fx: { like: { jo: -12, yoon: 4 } }, tag: 'betray',
          later: { weeks: 3, fx: { gossip: 4 }, text: '"그 얘기 나한테만 한 건데." 조과장이 더는 아무 말도 안 한다.' } },
      ] },
    { id: 'any_schedule', rank: 'any', who: 'kang',
      text: '개발팀 강과장: "일정은 두 배로 잡으세요." 그런데 윗선은 반으로 줄이란다.',
      choices: [
        { label: '시킨 대로 반으로 적는다', fx: { like: { kang: -4 } },
          later: { weeks: 3, fx: { hp: -4, perf: -4 }, text: '반으로 줄인 일정. 결국 주말이 그 반을 메웠다.' } },
        { label: '강과장 말대로 두 배로 버틴다', fx: { like: { kang: 8, yoon: -3 } } },
        { label: '중간을 잡고 매주 진척을 공유한다', fx: { hp: -2, vis: 0.04, like: { kang: 4, yoon: 2 } } },
      ] },
    { id: 'any_saturday', rank: 'any',
      text: '토요일 아침 9시, 휴대폰이 울린다. "잠깐 통화 가능?"',
      choices: [
        { label: '받는다', fx: { hp: -5, perf: 4, like: { kim: 2, yoon: 2 } } },
        { label: '안 받고 월요일에 먼저 전화한다', fx: { hp: 3, like: { kim: -2, yoon: -2 } } },
        { label: '받고 "지금 산이라서요" 하고 끊는다', fx: { hp: 1 }, tag: 'lie',
          later: { weeks: 2, fx: { like: { kim: -4 } }, text: '그날 SNS에 올린 소파 사진에 김팀장이 \'좋아요\'를 눌렀다.' } },
      ] },

    // ================= 특수 =================
    { id: 'expose', rank: 'any', text: '뒷말이 쌓이다 터졌다. 누군가 내 얘기를 단톡방에 풀었다!',
      choices: [
        { label: '정면 돌파', fx: { hp: -10, paengRisk: 10 } },
        { label: '사과하고 수습', fx: { hp: -5, vis: -0.1, like: { kim: -5 } } },
      ] },
    { id: 'betray', rank: 'any', who: 'betrayer',
      text: '{who}이(가) 등을 돌렸다. 우리 팀 성과를 들고 박대리 쪽에 줄을 대려 한다.',
      choices: [
        // 공을 내주고 조용히 정리: 성과를 잃지만 박대리 세력은 안 커진다
        { label: '공을 넘겨주고 조용히 떠나보낸다', fx: { hp: -2, perf: -12 }, betray: 'none' },
        // 공은 지키고 공개적으로 선을 긋는다: 성과·가시성은 지키지만 그 사람은 박대리 편이 된다
        { label: '내 공은 지키고, 박대리에게 가라고 한다', fx: { hp: -4, vis: 0.06 }, betray: 'rival' },
      ] },
  ];
  const api = { EVENTS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PaengEvents = api;
})(typeof window !== 'undefined' ? window : this);
