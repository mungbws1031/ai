# 선행기술(특허) 조사 리포트 v0.1 — PA-001

**조사 대상**: 직장 대인 장면을 게임으로 단계적으로 연습시키는 사회불안장애 디지털치료기기(CBT: 인지 재구성 + 노출 위계 + 사회기술훈련)
**조사일**: 2026-12-01 | **조사자**: Claude (사전 조사) | **조사 모드**: Standard (단, 특허 DB 원문 접근 불가로 실질은 Quick~Standard 사이)

> ⚠️ 본 조사는 엔지니어 사전 조사이며 변리사의 특허성·FTO(실시 자유) 의견을 대체하지 않습니다.
> 미공개 출원(출원 후 18개월 미경과)은 검색 범위에 포함되지 않습니다.
> **이번 조사의 큰 한계:** 이 작업 환경에서 patents.google.com, image-ppubs.uspto.gov, patents.justia.com, pubmed/pmc가 네트워크 정책으로 막혀(DNS 실패) **특허 원문·청구항을 한 건도 열어보지 못했다.** 아래 모든 특허는 `[검색결과]`(검색 요약만 확인) 등급이며 **청구항 미확인**이다. KIPRIS는 직접 검색하지 못했다.

> 함께 볼 것: A 게임 쪽 선행기술 조사(다른 세션) `../../docs/superpowers/specs/2026-12-01-paeng-prior-art.md` — 아바타 직장 대인 훈련 US 12,260,781 B2, 가상 회의 리더십 훈련 US 7,401,295 등(그쪽도 `[검색결과]`). 결론 '게임 규칙은 특허 대상이 어렵고, B의 기술적 처리 방식(노출 진행 알고리즘)에서 노릴 것'은 본 리포트와 같은 방향.

## 1. 결론 요약

| 특징 | 판정 | 근거 |
|---|---|---|
| F1 (핵심) 직장 장면 노출 위계를 게임으로 | ⚠️ 부분 중복 | BehaVR·Sumitomo Pharma(현 FrontAct) 특허군이 '사회불안장애 대상, 디지털 현실 장면에서 노출 과제 위계를 만들고 진행'을 개시. 예시 장면에 **면접(job interviews)** 포함. 우리 차이는 '직장 정치·대인 사건 카드 + 2D 모바일 게임 루프' 쪽 |
| F2 (핵심) 자가보고 불안(SUDS) 기반 다음 과제 진행·난이도 조절 | ⚠️~🔶 부분 중복, 청구항 확인 전까지 회피설계 가능성 대비 | US 12,211,607 B2 제목이 '개인화된 노출 진행(personalized exposure progression)', 과제 전후 SUDS 자가평정 언급 |
| F3 인지 재구성 연습을 상호작용 장면으로 | ⚠️ 부분 중복 | US 12,350,048 B2 '인지행동 기법(재구성) 연습용 디지털 현실 활동' |
| F4 자살 위험 선별 → 의료진 연계 | ❓ 판정 보류 | 특허는 못 찾음. 논문·상용 서비스에는 흔함(공지 기술일 가능성 높음) |
| F5 공 가로채기 등 '직장 정치 사건'을 알아차리고 대처하는 사회기술훈련 사건 카드 | ✅ 신규 가능성(사전 판단) | 직장 정치 사건 기반 SAD 치료 특허·논문을 찾지 못함(검색식 3종). 단 개별 요소(롤플레이 사회기술 게임)는 논문에 많음 |

**한 줄 결론: 조건부 진행.** '게임으로 사회불안 노출 위계 + SUDS로 진행'은 이미 큰 특허군이 있다 → **설계 확정 전 BehaVR 특허군 독립항 대조(변리사)** 가 필수. 우리 출원 여지는 '직장 정치 사건 구조·지연 효과·안전행동 알아차리기' 같은 **구체 메커니즘의 조합**에 있을 가능성이 크다.

## 2. 특징 분해 (사용자 확인 필요 — 바꾸면 재조사)

| ID | 특징 | 새롭다고 보는 이유 | 우선순위 |
|---|---|---|---|
| F1 | 직장 대인 장면(회의 발언, 상사 보고, 공 가로채기 대응 등)을 노출 위계로 배열한 게임 진행 | 직장 장면 특화 | 핵심 |
| F2 | 과제 전후 불안 자가보고·수행 결과로 다음 장면 난이도를 자동 결정 | 적응형 위계 | 핵심 |
| F3 | 장면 안에서 자동적 사고 기록 → 대안 사고(인지 재구성) | CBT 통합 | 부수 |
| F4 | 위기 문항 선별 시 게임 중단·의료진 알림 | 안전 | 부수 |
| F5 | 사건 카드의 즉시·지연 효과로 '안전행동/회피'의 장기 결과를 보여주는 구조 | A 게임 메커니즘 이식 | 부수(차별화 후보) |

검색 용어: social anxiety disorder / social phobia, exposure hierarchy / graded exposure / exposure progression, SUDS / subjective units of distress, serious game / digital reality / virtual reality, cognitive restructuring / reframing, workplace / job interview / public speaking, suicide risk screening / clinician alert. CPC 후보: A61B 5/16, G16H 20/70 (확인 필요).

## 3. 특징 × 선행기술 매트릭스

| 특징 | 개시하는 선행기술 | 겹치는 정도 | 남은 차별점 |
|---|---|---|---|
| F1 | US 12,211,607 B2, US 12,009,088 B2, EP4374386A1 [검색결과] | 부분 중복(사회불안·노출 과제 위계·면접 장면) | 직장 정치 사건 카드, 2D 게임 루프, 직급·시즌 진행 |
| F2 | US 12,211,607 B2 [검색결과] — 청구항 미확인 | 실질 동일 가능성 | 독립항 확인 전 미정 |
| F3 | US 12,350,048 B2 [검색결과] | 부분 중복(재구성 기법 연습 활동) | 사건 결과와 연결된 사고 기록 |
| F4 | 특허 없음(검색식 1종). 논문: 생성형 AI 챗봇 자살 위험 선별·HITL 연계 2026 | 다른 형태로 공지 | 차별 근거로 쓰기 어려움 |
| F5 | 특허 없음(검색식 3종). 논문: 대학생 SAD 게임(Báldy 2021), 면접 훈련 게임(Gebhard 2018), 업무 갈등 롤플레이 프레임워크 | 다른 분야 유사 | 직장 정치 사건의 지연 효과 + 안전행동 알아차리기 |

## 4. 주요 선행기술 상세

### 🔴/🟡 직접~부분 관련 (원문 미확인이라 🔴 판정 보류, 모두 🟡로 둠)
| # | 문헌 | 출원인/연도 | 핵심 내용(검색 요약) | 상태 | 신뢰도 | URL |
|---|---|---|---|---|---|---|
| 1 | US 12,211,607 B2 "Management of psychiatric or mental conditions using digital or augmented reality with personalized exposure progression" | Frontact Co Ltd, Behavr LLC; PCT/US2022/051549(WO2023102125A1) 우선권 | 사회불안장애 노출 과제, 과제 전후 SUDS 자가평정, 예시 장면: 학교 식당·교실·**면접**·데이트·공항·파티 | 등록 | [검색결과] 청구항 미확인 | [Google Patents](https://patents.google.com/patent/US12211607), [USPTO PDF](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/12211607) |
| 2 | US 12,009,088 B2 "Systems and methods for management of psychiatric or mental conditions using digital or augmented reality" | Sumitomo Pharma, BehaVR | 디지털 현실 장면의 상호작용 차트·빈(노드)으로 노출 연습 위계 준비 | 등록 | [검색결과] 청구항 미확인 | [Google Patents](https://patents.google.com/patent/US12009088), [Justia(공개공보 20230056779)](https://patents.justia.com/patent/20230056779) |
| 3 | US 12,350,048 B2 "Management of psychiatric or mental conditions using digital reality with cognitive behavioral technique" | (BehaVR 계열로 보도, 확인 필요) 2023-10-13 출원, 가출원 63/415,860(2022-10-13), A61B 5/16, 44개 청구항 | 재구성(reframing) 기법별 상호작용 DR 활동 | 등록(2025-07-08 공보) | [검색결과] | [Justia](https://patents.justia.com/patent/12350048), [USPTO 공보](https://patentsgazette.uspto.gov/week27/OG/html/1536-2/US12350048-20250708.html) |
| 4 | EP4374386A1 | (위 특허군의 유럽 대응) | 상호작용 차트·빈·노드 | 공개 | [검색결과] | [EPO](https://data.epo.org/gpi/EP4374386A1) |
| 5 | US 2024/0148296 A1 | (같은 검색에서 나옴, 내용 미확인) | 미확인 | 공개 | [검색결과] | [Google Patents](https://patents.google.com/patent/US20240148296A1/en) |

> 특허군 공통 가출원 63/223,871 (2021-07-20). 배경기술에서 '기존 게임형 정신건강 접근은 치료자 동석이 필요했다'고 주장 — 즉 **치료자 없이 앱이 노출을 진행시키는 것 자체를 권리화**하려는 방향으로 보인다(청구항 확인 필요).
> 주의: '디지털 현실(digital reality)'이 VR/AR 헤드셋만인지, 일반 스마트폰 2D 화면까지 포함하는지가 우리에게 **가장 중요한 쟁점**이다. 검색 요약에는 "가상 또는 증강현실 장면"으로 나옴 → 2D 모바일 게임이면 회피 여지가 있을 수 있으나 **청구항·정의 확인 전 단정 금지**.

### 🟢 참고 (논문·비특허)
| 문헌 | 내용 | URL |
|---|---|---|
| VChatter (arXiv 2506.03520) | LLM 에이전트가 저·중·고 노출 시나리오 롤플레이, 치료자 에이전트가 계획 | [arXiv](https://arxiv.org/abs/2506.03520) |
| ImaginalExpoBot (arXiv 2603.25933) | LLM 상상 노출 챗봇 | [arXiv](https://arxiv.org/pdf/2603.25933) |
| Báldy 외 2021 사회불안 진지한 게임 | 대학생 불안 장면 4개, 인지 재구성 장면 포함 | [Springer](https://link.springer.com/article/10.1007/s11036-021-01743-3) |
| Gebhard 외 2018 면접 사회기술 게임 | 불편감을 높이는 상황으로 코칭 | [DFKI PDF](https://affective.dfki.de/wp-content/uploads/2018/10/Serious-Games-for-Training-Social-Skills-in-Job-Interviews.pdf) |
| Othlinghaus-Wulhorst & Hoppe 2020 | 업무 갈등·고객 불만 롤플레이 게임 프레임워크 | [Frontiers](https://www.frontiersin.org/articles/10.3389/fcomp.2020.00028) |
| 적응형 VR 노출 CBT 프로토콜(사회불안) | 현재 불안 수준에 따라 노출 강도 조절 | [Frontiers Psychiatry](https://www.frontiersin.org/articles/10.3389/fpsyt.2022.991755/full) |
| 휴대용 VR 진지한 게임(청소년 사회불안) | 게임 내 간이 SUDS 기록 | [JITE PDF](http://www.jite.org/documents/Vol25/JITE-IIPv25Art08Pattiasina12579.pdf) |
| 국내 가상 연설 시뮬레이터(2000) | 가상 청중 8명 세미나실 | [koreascience](https://koreascience.kr/article/JAKO200011920741566.page) |
| 국내 사회불안 대화 훈련 플랫폼(학회) | 시뮬레이션 대화·분석·임상 피드백·환자 관리 | [koreascience PDF](https://koreascience.or.kr/article/CFKO202433161668948.pdf) |
| 생성형 AI 챗봇 자살 위험 선별·인간 연계 2026 | PHQ-9 9번 문항 선별 → 임상가 연락 | [JMIR Formative](https://formative.jmir.org/2026/1/e106118) |

## 5. 회피설계·차별화 방향 (변리사 검토 전 가설)

BehaVR 특허군 독립항을 확인한 뒤, 구성요소 완비 원칙(독립항의 모든 요소를 다 갖춰야 침해)에 따라 아래 중 하나라도 빠지면 벗어나는지 검토한다.
1. **화면 형태:** '디지털/증강현실 장면'이 VR·AR로 한정되면 → 2D 모바일 카드·대화형 게임으로 구현.
2. **진행 결정 방식:** 'SUDS 값으로 다음 과제를 정함'이 요소라면 → 진행을 **치료 목표 달성 여부(예: 안전행동 미사용·예측 vs 실제 결과 비교)** 로 결정하고 SUDS는 기록·안전 감시에만 사용. (임상적으로도 억제학습 관점에 부합 — 임상 자문 확인)
3. **위계 구성 방식:** '차트·빈·노드 UI로 사용자가 위계를 배치'가 요소라면 → 위계는 임상가가 처방 시 설정하거나 사건 카드 덱으로 자동 구성.

**우리 쪽 출원 후보(신규성 가설):** 사건 카드의 즉시·지연 효과로 회피/안전행동의 장기 결과를 체험시키는 노출 구조, 직장 정치 상황(공 가로채기 등)을 '알아차리고 대처'로 바꾼 사회기술 과제 세트, 실제 직장 과제(in-vivo 숙제)와 게임 장면을 잇는 위계 매핑.

## 6. 조사 기록서

| 일시 | DB | 검색식 | 결과 | 채택 |
|---|---|---|---|---|
| 2026-12-01 | 웹(확장) | patent social anxiety disorder digital therapeutic exposure hierarchy game difficulty adjusted subjective units of distress | 9 | 1 (US12211607) |
| 2026-12-01 | 웹 | site:patents.google.com social anxiety virtual reality exposure therapy adaptive scenario anxiety level | 10 (특허 0, 논문 위주) | 1 (US12009088) + 참고 2 |
| 2026-12-01 | 웹 | 사회불안 디지털 치료 특허 노출 시나리오 단계 불안 수준 KIPRIS | 10 (특허 0) | 참고 1 |
| 2026-12-01 | 웹 | patent digital therapeutic mental health application suicide risk screening alert clinician escalation CBT | 10 (특허 0) | 참고 1 |
| 2026-12-01 | 웹 | patent serious game workplace social skills training simulated conversation characters anxiety cognitive restructuring | 10 (특허 0) | 참고 3 |
| 2026-12-01 | 웹 | US 12211607 "personalized exposure progression" assignee | 10 (무관) | 0 |
| 2026-12-01 | 웹 | 가상현실 사회공포증 치료 시스템 특허 등록 발표 불안 단계 가상 청중 | 9 (특허 0) | 참고 1 |
| 2026-12-01 | 웹 | patent application social anxiety conversational agent role-play practice difficulty level large language model exposure | 10 (특허 0) | 참고 2 |
| 2026-12-01 | 웹 | "management of psychiatric or mental conditions using digital or augmented reality" patent | 10 | 특허군 5건 |
| 2026-12-01 | Google Patents / USPTO / Justia 직접 열람 | — | **접속 불가(DNS)** | — |

**미검색 범위:** KIPRIS·J-PlatPat·Espacenet·PATENTSCOPE 직접 검색, 모든 특허 청구항 원문, 식약처 허가 제품 공개 자료, 미공개 출원, BehaVR·Sumitomo 외 출원인 포트폴리오(예: 국내 DTx 기업 — 하이, 웰트, 에임메드, 뉴냅스 등), 중국 특허.

## 7. 다음 단계
- [ ] **변리사 검토 의뢰:** US 12,211,607 B2 / US 12,009,088 B2 / US 12,350,048 B2 / EP4374386A1 독립항 대조 + 한국 패밀리 존재 여부(국내 진출 시 FTO 핵심)
- [ ] KIPRIS 직접 검색: (사회불안 OR 사회공포 OR 대인불안) AND (노출 OR 단계) AND (게임 OR 가상현실 OR 애플리케이션), IPC A61B5/16, G16H20/70
- [ ] 국내 DTx 기업 출원인 검색
- [ ] 특허 DB 접속 가능한 환경에서 본 리포트 `[검색결과]` → `[확인]` 갱신
