/*
 * events.js — '우리 반 생존기' 사건 카드 (UMD: window.BanEvents / require)
 * 카드: {id, term: 1|2|'any', who?, text, choices:[{label, fx, later?:{weeks, fx, text}, hero?, tag?}]}
 *  · 덱: 1학기 12 · 2학기 8 · 공용 16 + 특수 3(clear_up·hurt·lost_vote, 조건으로만 나온다)
 *  · 나쁜 행동(아이디어 가져가기·단톡방 빼기·뒷말)은 내가 '쓰는' 선택지가 아니라 '당하는' 장면이다.
 *    선택지는 대처법: 참기 / 내 마음 말하기 / 선생님께 도움 / 다른 친구와 이야기 / 기록 남기기.
 *  · 0번 선택지는 늘 "그냥 넘어간다" 계열이다(공부만 하는 전략이 고르는 쪽).
 *  · tag 'gossip'(들은 말 옮기기·흉보기) → 엔진이 오해 +15. 오해 60↑이면 '오해 풀기' 카드가 나온다.
 *  · fx 키: energy 기운 · skill 실력 · vis 존재감(0..1) · mis 오해 · lonely 외톨이 위험
 *           like{id:n} 마음(id 'teacher' = 선생님, '$who' = 카드 대상) · all 반 친구 모두 · group 모둠 친구
 *           bond{id:n} 단짝 우정 · unbuddy 'id' 단짝 풀기
 *  · hero: heroes.js의 id. 결과 화면에 "이런 사람도 있었어"로 붙는다.
 *  · 'hurt'의 who는 런타임 대상(state.hurtBy). 화면은 text의 {who}를 그 친구 이름으로 바꾼다.
 */
(function (root) {
  const EVENTS = [
    // ================= 1학기 (모둠: 서아·도윤·은호) =================
    { id: 't1_idea_taken', term: 1, who: 'minseo',
      text: '학급 회의에서 내가 낸 "교실 화분 키우기" 아이디어를, 민서가 자기 생각처럼 다시 말했다. 다들 민서에게 박수를 친다.',
      choices: [
        { label: '그냥 넘어간다', fx: { energy: -2 },
          later: { weeks: 3, fx: { vis: -0.05 }, text: '다음 회의에서도 내 생각이 민서 생각이 됐다. 그때 말 안 한 게 버릇이 됐다.' } },
        { label: '"그거 내가 아까 말한 거야" 하고 차분히 말한다', fx: { vis: 0.06, like: { minseo: -4 } },
          later: { weeks: 2, fx: { like: { minseo: 6 } }, text: '민서가 쉬는 시간에 와서 말했다. "그때 미안. 네 아이디어 맞아."' } },
        { label: '쉬는 시간에 민서에게 "내 생각이 빠져서 속상했어" 하고 말한다', fx: { vis: 0.03, like: { minseo: 3 } },
          later: { weeks: 2, fx: { vis: 0.06 }, text: '다음 회의에서 민서가 먼저 말했다. "이건 {me} 생각이야."' } },
        { label: '다른 친구들에게 민서 흉을 본다', fx: { like: { minseo: -8 } }, tag: 'gossip' },
      ] },
    { id: 't1_groupchat', term: 1, who: 'minseo',
      text: '반 단톡방 말고, 나만 빼고 만든 새 단톡방이 있다는 걸 알게 됐다. 방장은 민서다.',
      choices: [
        { label: '모른 척한다', fx: { lonely: 6, energy: -3 } },
        { label: '하은이에게 털어놓는다', fx: { lonely: -3, like: { haeun: 6 } } },
        { label: '민서에게 "나도 같이 얘기하고 싶어" 하고 직접 말한다', fx: { lonely: -4, like: { minseo: 4 } },
          later: { weeks: 2, fx: { lonely: -4, all: 1 }, text: '새 단톡방에 초대됐다. 민서가 "환영!" 스티커를 보냈다.' } },
        { label: '선생님께 말씀드린다', fx: { lonely: -2, like: { teacher: 5 } },
          later: { weeks: 2, fx: { all: 1, like: { minseo: -2 } }, text: '선생님이 "단톡방에서 지킬 약속" 수업을 했다. 누구 이름도 말하지 않으셨다.' } },
      ] },
    { id: 't1_new_seat', term: 1, who: 'chaewon',
      text: '전학 온 채원이가 급식실 구석에서 혼자 밥을 먹고 있다.',
      choices: [
        { label: '못 본 척 내 자리로 간다', fx: {} },
        { label: '"같이 먹을래?" 하고 옆에 앉는다', fx: { energy: -1, like: { chaewon: 12 } },
          later: { weeks: 3, fx: { skill: 4, like: { chaewon: 4 } }, text: '채원이가 글쓰기 숙제 요령을 알려 줬다. "그때 같이 먹어 줘서 고마웠어."' } },
        { label: '하은이와 같이 가서 셋이 먹는다', fx: { like: { chaewon: 8, haeun: 4 } }, hero: 'keller' },
      ] },
    { id: 't1_dodgeball', term: 1, who: 'doyun',
      text: '피구 시간, 도윤이가 나를 맞히고 "약하다~ 약해!" 하고 놀린다. 몇 명이 웃었다.',
      choices: [
        { label: '같이 웃고 넘긴다', fx: { energy: -1, like: { doyun: 2 } } },
        { label: '"그 말은 기분 나빠" 하고 말한다', fx: { like: { doyun: -2 } },
          later: { weeks: 2, fx: { like: { doyun: 8 } }, text: '도윤이가 머리를 긁적였다. "놀린 거 미안. 다음엔 같은 편 하자."' } },
        { label: '다음 판에 꼭 이긴다!', fx: { energy: -4, vis: 0.03, like: { doyun: 4 } } },
      ] },
    { id: 't1_seoa_draw', term: 1, who: 'seoa',
      text: '모둠 포스터를 서아가 혼자 붙잡고 그리고 있다. 다른 친구들은 놀러 나갔다.',
      choices: [
        { label: '내 공부부터 한다', fx: { skill: 3, like: { seoa: -4 } } },
        { label: '"같이 하자. 나는 글씨 쓸게" 하고 앉는다', fx: { energy: -3, like: { seoa: 8 } }, hero: 'wright',
          later: { weeks: 2, fx: { group: 2 }, text: '포스터가 복도에 붙었다. 선생님이 "둘이 같이 했구나" 하셨다.' } },
        { label: '"서아 그림 진짜 좋다!" 하고 칭찬만 한다', fx: { like: { seoa: 5 } } },
      ] },
    { id: 't1_eunho_worry', term: 1, who: 'eunho',
      text: '은호가 울먹인다. "우리 모둠 발표 망하면 어떡해…? 나 때문에 망할 것 같아."',
      choices: [
        { label: '바빠서 "괜찮겠지" 하고 간다', fx: { like: { eunho: -3 } } },
        { label: '"망해도 괜찮아. 같이 연습하자" 하고 남는다', fx: { energy: -3, skill: 2, like: { eunho: 10 } } },
        { label: '같이 선생님께 도움을 청하러 간다', fx: { like: { eunho: 5, teacher: 3 } } },
      ] },
    { id: 't1_test', term: 1, who: 'jiho',
      text: '쪽지시험 채점 시간. 지호가 내 답을 보고 "이거 틀렸네!" 하고 크게 말했다.',
      choices: [
        { label: '못 들은 척한다', fx: { energy: -2 } },
        { label: '"알려 줘서 고마워. 근데 작게 말해 줄래?"', fx: { skill: 2, like: { jiho: 5 } } },
        { label: '나도 지호가 틀린 걸 찾아서 크게 말한다', fx: { vis: 0.02, like: { jiho: -6 } } },
      ] },
    { id: 't1_rumor', term: 1, who: 'haeun',
      text: '하은이가 조심스럽게 묻는다. "너 한결이 싫어한다며? 누가 그러던데."',
      choices: [
        { label: '그냥 웃어넘긴다', fx: { mis: 8 } },
        { label: '"아니야, 나 그런 말 한 적 없어"', fx: { mis: -5, like: { haeun: 3 } } },
        { label: '누가 그랬는지 찾아다닌다', fx: { energy: -4, mis: 4, all: -1 } },
        { label: '한결이에게 직접 "그거 오해야" 하고 말한다', fx: { mis: -8, like: { hangyeol: 8 } }, hero: 'mandela' },
      ] },
    { id: 't1_heard_secret', term: 1, who: 'yerin',
      text: '예린이가 속삭인다. "시우 있잖아, 사실 수영 못 한대. 너만 알고 있어."',
      choices: [
        { label: '들어만 주고 아무에게도 말하지 않는다', fx: { like: { yerin: 4 } } },
        { label: '다른 친구에게 "너 그거 알아?" 하고 옮긴다', fx: { like: { yerin: -4 } }, tag: 'gossip',
          later: { weeks: 2, fx: { like: { siwoo: -10 } }, text: '시우가 알아 버렸다. "그거 너지?" 시우 얼굴이 빨개졌다.' } },
        { label: '"그건 시우가 직접 말할 때 듣고 싶어"', fx: { mis: -3, like: { yerin: -1, siwoo: 3 } } },
      ] },
    { id: 't1_eraser', term: 1, who: 'junwoo',
      text: '준우가 빌려 간 내 지우개를 일주일째 안 돌려준다.',
      choices: [
        { label: '그냥 하나 새로 산다', fx: { energy: -1 } },
        { label: '"내 지우개 돌려줄래?" 하고 말한다', fx: { like: { junwoo: 2 } } },
        { label: '준우 필통을 몰래 뒤진다', fx: { mis: 6, like: { junwoo: -8 } } },
      ] },
    { id: 't1_class_job', term: 1, who: 'teacher',
      text: '오 선생님이 1인 1역을 정한다. "하고 싶은 일 손들어 볼까?"',
      choices: [
        { label: '남는 거 아무거나 한다', fx: {} },
        { label: '칠판 지우기를 맡는다', fx: { energy: -1, like: { teacher: 3 } } },
        { label: '유준이랑 화분 물 주기를 맡는다', fx: { like: { yujun: 5 } } },
        { label: '"하기 싫어요" 하고 버틴다', fx: { like: { teacher: -5 } } },
      ] },
    { id: 't1_fight', term: 1, who: 'siwoo',
      text: '쉬는 시간, 시우와 도윤이가 공 때문에 소리를 지르며 싸운다.',
      choices: [
        { label: '모른 척한다', fx: {} },
        { label: '선생님을 모셔 온다', fx: { like: { teacher: 3, siwoo: -2, doyun: -2 } } },
        { label: '"둘 다 말 좀 들어 보자" 하고 사이에 선다', fx: { energy: -3, vis: 0.03, like: { siwoo: 5, doyun: 5 } }, hero: 'mandela' },
        { label: '도윤이 편을 든다', fx: { like: { doyun: 6, siwoo: -8 } } },
      ] },

    // ================= 2학기 (모둠: 시우·예린·채원) =================
    { id: 't2_role', term: 2, who: 'siwoo',
      text: '발표 역할을 나누는데 시우가 팔짱을 낀다. "난 그런 거 못 해. 너희가 해."',
      choices: [
        { label: '내가 다 해 버린다', fx: { energy: -5, skill: 4, like: { siwoo: -2 } },
          later: { weeks: 2, fx: { group: -3 }, text: '모둠 친구들이 "우린 할 게 없잖아" 하고 서운해했다.' } },
        { label: '"너 운동 잘하잖아. 동작 시범 맡아 줄래?"', fx: { like: { siwoo: 10 }, group: 2 } },
        { label: '선생님께 역할을 정해 달라고 한다', fx: { like: { teacher: 2 } } },
      ] },
    { id: 't2_song', term: 2, who: 'yerin',
      text: '예린이는 발표에 배경음악을 넣자고 하고, 채원이는 "시끄러워서 싫어" 한다. 둘 다 나를 본다.',
      choices: [
        { label: '다수결로 정하자고 한다', fx: { like: { yerin: 3, chaewon: -4 } } },
        { label: '둘 얘기를 다 듣고, 시작할 때만 음악을 넣자고 한다', fx: { energy: -3, like: { yerin: 5, chaewon: 5 } }, hero: 'everest' },
        { label: '내 마음대로 정한다', fx: { vis: 0.04, group: -4 } },
      ] },
    { id: 't2_script', term: 2, who: 'chaewon',
      text: '채원이가 밤새 발표 대본을 써 왔다. 그런데 아무도 안 읽는다.',
      choices: [
        { label: '나도 바빠서 나중에 본다', fx: { like: { chaewon: -5 } } },
        { label: '읽고 좋은 점 둘, 고칠 점 하나를 말해 준다', fx: { skill: 2, like: { chaewon: 10 } } },
        { label: '모둠 단톡방에 "채원이 대본 같이 보자!" 하고 올린다', fx: { group: 3, like: { chaewon: 6 } } },
      ] },
    { id: 't2_credit', term: 2, who: 'hangyeol',
      text: '사회 시간 발표. 한결이가 어제 나랑 같이 본 자료를 혼자 찾은 것처럼 발표했다.',
      choices: [
        { label: '참는다', fx: {},
          later: { weeks: 2, fx: { vis: -0.04 }, text: '선생님이 그 자료 이야기를 할 때마다 한결이 이름만 나왔다.' } },
        { label: '웃으며 "그 자료, 나랑 같이 본 거지?" 하고 말한다', fx: { vis: 0.05, like: { hangyeol: 3 } } },
        { label: '선생님께 "저도 같이 조사했어요" 하고 노트를 보여 드린다', fx: { vis: 0.04, like: { teacher: 3, hangyeol: -4 } } },
        { label: '반 친구들에게 한결이 흉을 본다', fx: { like: { hangyeol: -8 } }, tag: 'gossip' },
      ] },
    { id: 't2_picked_last', term: 2, who: 'doyun',
      text: '체육 시간 편 나누기. 이번에도 나는 거의 마지막에 뽑혔다.',
      choices: [
        { label: '괜찮은 척 웃는다', fx: { lonely: 3 } },
        { label: '끝나고 도윤이에게 "다음엔 나도 일찍 뽑아 줘" 하고 말한다', fx: { lonely: -2, like: { doyun: 4 } } },
        { label: '쉬는 시간에 몰래 연습한다', fx: { energy: -3 },
          later: { weeks: 3, fx: { vis: 0.05, like: { doyun: 4 } }, text: '실력이 늘었다. 도윤이가 이번엔 나부터 뽑았다!' } },
      ] },
    { id: 't2_trip', term: 2, who: 'chaewon',
      text: '현장체험학습 버스, 짝을 골라 앉으라고 한다. 채원이는 아직 혼자 앉아 있다.',
      choices: [
        { label: '제일 친한 친구 옆에 앉는다', fx: { like: { haeun: 5 } } },
        { label: '채원이 옆에 앉는다', fx: { like: { chaewon: 8, haeun: -2 } } },
        { label: '한결이 옆에 앉아 본다', fx: { like: { hangyeol: 6 } } },
      ] },
    { id: 't2_broken', term: 2, who: 'yujun',
      text: '발표 날 아침, 모둠 만들기 작품이 망가져 있다. 누가 그랬는지 모른다.',
      choices: [
        { label: '누가 그랬는지 따진다', fx: { energy: -2, group: -4 } },
        { label: '손재주 좋은 유준이에게 같이 고쳐 달라고 부탁한다', fx: { group: 2, like: { yujun: 8 } }, hero: 'jang' },
        { label: '내가 혼자 새로 만든다', fx: { energy: -8, skill: 3 } },
      ] },
    { id: 't2_misread', term: 2, who: 'siwoo',
      text: '시우가 갑자기 화를 낸다. "너 아까 나 보고 비웃었지?" 나는 그런 적이 없다.',
      choices: [
        { label: '나도 같이 화낸다', fx: { mis: 5, like: { siwoo: -8 } } },
        { label: '"그런 뜻 아니었어. 기분 나빴다면 미안"', fx: { mis: -5, like: { siwoo: 6 } } },
        { label: '그냥 피한다', fx: { mis: 3, lonely: 2 } },
      ] },

    // ================= 공용 =================
    { id: 'any_birthday', term: 'any', who: 'haeun',
      text: '하은이 생일 파티에 반 친구 몇 명만 초대받았다. 나는 못 받았다.',
      choices: [
        { label: '서운해서 하은이를 모른 척한다', fx: { lonely: 2, like: { haeun: -6 } } },
        { label: '그래도 축하 카드를 써 준다', fx: { energy: -1, like: { haeun: 8 } } },
        { label: '그날 준우랑 놀이터에 간다', fx: { lonely: -2, like: { junwoo: 4 } } },
      ] },
    { id: 'any_absent', term: 'any', who: 'junwoo',
      text: '준우가 결석했다. 내일까지 내야 하는 숙제를 준우는 모를 거다.',
      choices: [
        { label: '내 숙제부터 한다', fx: { skill: 2 } },
        { label: '알림장을 사진 찍어 보내 준다', fx: { like: { junwoo: 6 } } },
        { label: '선생님께 준우에게 전해 줘도 되는지 여쭤본다', fx: { like: { junwoo: 4, teacher: 3 } } },
      ] },
    { id: 'any_quiz', term: 'any', who: 'junwoo',
      text: '준우가 쉬는 시간에 퀴즈 대회를 열었다. "같이 할 사람!"',
      choices: [
        { label: '숙제가 먼저다', fx: { skill: 2 } },
        { label: '같이 한다', fx: { energy: -1, all: 1, like: { junwoo: 6 } } },
        { label: '내가 문제를 내 본다', fx: { vis: 0.03, like: { junwoo: 3 } } },
      ] },
    { id: 'any_cleaning', term: 'any', who: 'teacher',
      text: '청소 시간. 몇 명이 몰래 빠져서 남은 사람만 바쁘다.',
      choices: [
        { label: '말없이 혼자 다 한다', fx: { energy: -5, like: { teacher: 4 } } },
        { label: '빠진 친구들을 불러 "같이 하자" 한다', fx: { energy: -2, all: 1, like: { teacher: 2, doyun: -2 } } },
        { label: '나도 슬쩍 빠진다', fx: { mis: 4, like: { teacher: -6 } } },
      ] },
    { id: 'any_photo', term: 'any', who: 'minseo',
      text: '민서가 준우의 웃긴 표정 사진을 보여 준다. "이거 단톡방에 올리자. 완전 웃겨!"',
      choices: [
        { label: '대답 없이 자리를 뜬다', fx: {} },
        { label: '같이 웃고 올리자고 한다', fx: { like: { minseo: 4 } }, tag: 'gossip',
          later: { weeks: 2, fx: { like: { junwoo: -10 } }, text: '준우가 사진을 봤다. 하루 종일 아무 말도 안 했다.' } },
        { label: '"준우가 싫어할 것 같아. 올리지 말자"', fx: { like: { minseo: -2, junwoo: 4 } } },
      ] },
    { id: 'any_lego', term: 'any', who: 'yujun',
      text: '유준이가 쉬는 시간마다 혼자 블록으로 뭔가를 만들고 있다.',
      choices: [
        { label: '그냥 지나간다', fx: {} },
        { label: '"뭐 만들어?" 하고 물어본다', fx: { like: { yujun: 4 } } },
        { label: '옆에 앉아 같이 만든다', fx: { energy: -1, like: { yujun: 8 } },
          later: { weeks: 3, fx: { skill: 3 }, text: '유준이가 과학 만들기 숙제를 도와줬다. "너랑 만들면 재밌어."' } },
      ] },
    { id: 'any_praise', term: 'any', who: 'jiho',
      text: '늘 깐깐하던 지호가 처음으로 말했다. "너 이번 거 잘했다."',
      choices: [
        { label: '쑥스러워서 못 들은 척한다', fx: { like: { jiho: -2 } } },
        { label: '"고마워!" 하고 웃는다', fx: { like: { jiho: 4 } } },
        { label: '"너도 지난번에 진짜 잘했잖아" 하고 돌려준다', fx: { like: { jiho: 7 } } },
      ] },
    { id: 'any_copy', term: 'any', who: 'doyun',
      text: '도윤이가 숙제를 베끼게 해 달라고 조른다. "한 번만! 진짜 한 번만!"',
      choices: [
        { label: '"안 돼" 하고 거절한다', fx: { like: { doyun: -3 } } },
        { label: '그냥 보여 준다', fx: { like: { doyun: 4 } },
          later: { weeks: 2, fx: { like: { teacher: -6 } }, text: '선생님이 똑같은 답 두 개를 찾아내셨다.' } },
        { label: '"같이 풀자. 모르는 거 알려 줄게"', fx: { energy: -3, skill: 2, like: { doyun: 6 } }, hero: 'banting' },
      ] },
    { id: 'any_rain', term: 'any', who: 'seoa',
      text: '갑자기 비가 쏟아진다. 서아가 우산 없이 현관에 서 있다.',
      choices: [
        { label: '데리러 오실 때까지 기다리라고 말해 준다', fx: {} },
        { label: '같이 쓰고 간다', fx: { energy: -1, like: { seoa: 8 } } },
        { label: '우산을 빌려주고 나는 뛰어간다', fx: { energy: -4, like: { seoa: 10 } } },
      ] },
    { id: 'any_sleepy', term: 'any', who: 'teacher',
      text: '어젯밤 늦게까지 게임을 했더니 수업 시간에 꾸벅꾸벅 졸았다.',
      choices: [
        { label: '그냥 버틴다', fx: { energy: -3 } },
        { label: '오늘부터 일찍 자기로 한다', fx: { energy: 6 } },
        { label: '선생님께 솔직히 말씀드린다', fx: { energy: 2, like: { teacher: 3 } } },
      ] },
    { id: 'any_teacher_ask', term: 'any', who: 'teacher',
      text: '오 선생님이 조용히 묻는다. "요즘 우리 반 분위기 어때? 힘든 친구는 없니?"',
      choices: [
        { label: '"좋아요!" 하고 끝낸다', fx: {} },
        { label: '혼자 있는 친구가 걱정된다고 말씀드린다', fx: { like: { teacher: 5, chaewon: 4 } },
          later: { weeks: 2, fx: { lonely: -3 }, text: '선생님이 자리를 바꾸셨다. 반 분위기가 조금 부드러워졌다.' } },
        { label: '마음에 안 드는 친구 얘기를 한다', fx: { like: { teacher: -2 } }, tag: 'gossip' },
      ] },
    { id: 'any_rival_stuck', term: 'any', who: 'hangyeol',
      text: '늘 1등인 한결이가 수학 문제 하나를 붙잡고 끙끙대고 있다.',
      choices: [
        { label: '모른 척한다', fx: {} },
        { label: '"같이 풀어 볼래?" 하고 옆에 앉는다', fx: { skill: 2, like: { hangyeol: 10 } }, hero: 'curie' },
        { label: '"한결이도 모르는 게 있네?" 하고 놀린다', fx: { mis: 4, like: { hangyeol: -10 } } },
      ] },
    { id: 'any_minseo_lead', term: 'any', who: 'minseo',
      text: '학급 행사 계획을 민서가 혼자 다 정하고 있다. "이렇게 하면 되지?"',
      choices: [
        { label: '그냥 따른다', fx: {} },
        { label: '"나는 이렇게 생각해" 하고 내 의견도 말한다', fx: { vis: 0.04, like: { minseo: -1 } },
          later: { weeks: 2, fx: { like: { minseo: 4 } }, text: '민서가 내 의견을 계획에 넣었다. "네 말이 맞더라."' } },
        { label: '다른 친구들 의견을 모아서 민서에게 가져간다', fx: { energy: -3, all: 2, like: { minseo: 2 } }, hero: 'sejong' },
      ] },
    { id: 'any_recorder', term: 'any', who: 'yerin',
      text: '내가 실수로 예린이 리코더를 떨어뜨렸다. 금이 갔다. 아무도 못 봤다.',
      choices: [
        { label: '모른 척한다', fx: { mis: 10 },
          later: { weeks: 2, fx: { like: { yerin: -12 } }, text: '예린이가 알게 됐다. "왜 말 안 했어?" 그게 더 속상하대.' } },
        { label: '바로 "미안해, 내가 떨어뜨렸어" 하고 말한다', fx: { like: { yerin: -2 } },
          later: { weeks: 2, fx: { like: { yerin: 8 } }, text: '예린이가 말했다. "솔직하게 말해 줘서 오히려 고마웠어."' } },
        { label: '사과하고 같이 테이프로 고친다', fx: { energy: -2, like: { yerin: 6 } } },
      ] },
    { id: 'any_alone_day', term: 'any', who: 'haeun',
      text: '친한 친구들이 모두 결석한 날. 쉬는 시간이 길게 느껴진다.',
      choices: [
        { label: '혼자 책을 읽는다', fx: { energy: 3, lonely: 2 } },
        { label: '평소 안 놀던 유준이에게 말을 걸어 본다', fx: { lonely: -3, like: { yujun: 6 } } },
        { label: '하은이 무리에 "나도 껴도 돼?" 하고 다가간다', fx: { lonely: -3, like: { haeun: 5 } } },
      ] },
    { id: 'any_newspaper', term: 'any', who: 'teacher',
      text: '학급 신문 기자를 뽑는다. 선생님이 "해 볼 사람?" 하신다.',
      choices: [
        { label: '가만히 있는다', fx: {} },
        { label: '손을 들고 지원한다', fx: { energy: -2, skill: 2, vis: 0.06 } },
        { label: '글 잘 쓰는 채원이를 추천한다', fx: { like: { chaewon: 6, teacher: 2 } } },
      ] },

    // ================= 특수(조건으로만) =================
    { id: 'clear_up', term: 'special', who: 'teacher',
      text: '요즘 친구들이 나를 보며 수군거린다. 내가 하지 않은 말까지 돌고 있다. 오해가 너무 커졌다.',
      choices: [
        { label: '모른 척 버틴다', fx: { mis: -10, lonely: 12 } },
        { label: '친한 친구에게 사실대로 이야기하고 도와 달라고 한다', fx: { mis: -35, all: 1 } },
        { label: '선생님께 상담을 신청한다', fx: { mis: -30, like: { teacher: 4 } }, hero: 'mandela' },
      ] },
    { id: 'hurt', term: 'special', who: '$who',
      text: '단짝 {who}가 요즘 나를 피한다. "너 요즘 나랑 안 놀잖아."',
      choices: [
        { label: '"나 요즘 바빠" 하고 넘긴다', fx: { unbuddy: '$who', lonely: 8, like: { $who: -20 } } },
        { label: '"무슨 일 있었어? 내가 뭘 놓쳤어?" 하고 먼저 물어본다', fx: { bond: { $who: 35 }, like: { $who: 5 } } },
        { label: '"이번 주말에 같이 놀자!" 하고 약속한다', fx: { bond: { $who: 25 } },
          later: { weeks: 1, fx: { like: { $who: 5 } }, text: '약속한 날, 둘이 실컷 놀았다. 다시 단짝 같다.' } },
      ] },
    { id: 'lost_vote', term: 'special', who: 'hangyeol',
      text: '반장 선거 결과가 나왔다. 반장은 한결이다. 칠판에 적힌 내 이름 옆 표가 조금 모자랐다.',
      choices: [
        { label: '속상해서 아무 말도 안 한다', fx: { lonely: 5, like: { hangyeol: -4 } } },
        { label: '한결이에게 "축하해!" 하고 말한다', fx: { like: { hangyeol: 12 } }, hero: 'everest' },
        { label: '"반장 일, 내가 도와줄게" 하고 말한다', fx: { vis: 0.04, like: { hangyeol: 8, teacher: 4 } } },
      ] },
  ];
  const SPECIAL = ['clear_up', 'hurt', 'lost_vote'];
  const api = { EVENTS, SPECIAL };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BanEvents = api;
})(typeof window !== 'undefined' ? window : globalThis);
