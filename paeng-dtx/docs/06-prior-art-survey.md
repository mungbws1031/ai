# 선행기술(특허) 조사 리포트 v0.2 — PA-001

**조사 대상**: 직장 대인 장면을 게임으로 단계적으로 연습시키는 사회불안장애 디지털치료기기(CBT: 인지 재구성 + 노출 위계 + 사회기술훈련)
**조사일**: 2026-12-01, 원문 확인 2026-12-23 | **조사자**: Claude (사전 조사) | **조사 모드**: Standard

> ⚠️ 본 조사는 엔지니어 사전 조사이며 변리사의 특허성·FTO(실시 자유) 의견을 대체하지 않습니다.
> 미공개 출원(출원 후 18개월 미경과)은 검색 범위에 포함되지 않습니다.
> **v0.2에서 달라진 점:** USPTO 원문 PDF로 미국 특허 3건의 **독립 청구항과 용어 정의를 직접 읽었다**(스캔본을 글자 인식으로 읽었으므로 인용 전 원문 대조). Google Patents·Justia는 자동 접속을 거부해 **현재 권리 상태(연차료·양도)와 한국 패밀리는 미확인**. KIPRIS는 검색하지 못했다.

> 함께 볼 것: A 게임 쪽 선행기술 조사(다른 세션) `../../docs/superpowers/specs/2026-12-01-paeng-prior-art.md` — 아바타 직장 대인 훈련 US 12,260,781 B2, 가상 회의 리더십 훈련 US 7,401,295 등(그쪽도 `[검색결과]`). 결론 '게임 규칙은 특허 대상이 어렵고, B의 기술적 처리 방식(노출 진행 알고리즘)에서 노릴 것'은 본 리포트와 같은 방향.

## 1. 결론 요약

| 특징 | 판정 | 근거 |
|---|---|---|
| F1 (핵심) 직장 장면 노출 위계를 게임으로 | ❌~⚠️ 장면·위계 자체는 새롭지 않음 | US 12,009,088 B2 명세서가 LSAS 항목을 본뜬 과제로 **'회의에서 발언하기', '권위 있는 사람과 대화', '관찰받으며 일하기', '반대 의견 표현', '준비한 발표'** 를 이미 적어 둠 |
| F2 (핵심) 조건을 채워야 다음 단계로 가는 진행 | 🔶 회피설계 검토 필요 | US 12,009,088 B2 청구항 1: 단계(노드)마다 '다음으로 가기 전에 채울 조건(gate criterion)'. 단 **차트 + 빈(bin) 화면에 노드를 놓는 동작**도 함께 요구. US 12,211,607 B2는 착용형 디스플레이·센서·음성 특징까지 요구해 더 좁음 |
| F3 인지 재구성 연습을 상호작용 장면으로 | 🔶 **가장 주의** | US 12,350,048 B2 **청구항 44가 매우 넓음**: 환자의 진술을 받고, 인지 패턴을 재구성하도록 돕는 상호작용 DR 활동을 화면으로 제공 |
| F4 자살 위험 선별 → 의료진 연계 | ❓ 판정 보류 | 특허는 못 찾음. 논문·상용 서비스에는 흔함(공지 기술일 가능성 높음) |
| F5 공 가로채기 등 '직장 정치 사건'을 알아차리고 대처하는 사회기술훈련 사건 카드 | ✅ 신규 가능성(사전 판단) | 직장 정치 사건 기반 SAD 치료 특허·논문을 찾지 못함(검색식 3종). 단 개별 요소(롤플레이 사회기술 게임)는 논문에 많음 |

**한 줄 결론: 조건부 진행.** 장면·위계·단계 진행이라는 큰 틀은 이미 공개돼 있어 그 자체로는 특허를 받기 어렵다. 미국 진출 시에는 US 12,350,048 청구항 44와 US 12,009,088 청구항 1을 **변리사가 먼저 봐야** 한다. 미국 특허는 미국에서만 효력이 있으므로, 국내 출시 위험은 **한국 패밀리 유무**에 달려 있다(미확인).

## 2. 특징 분해 (사용자 확인 필요 — 바꾸면 재조사)

| ID | 특징 | 새롭다고 보는 이유 | 우선순위 |
|---|---|---|---|
| F1 | 직장 대인 장면(회의 발언, 상사 보고, 공 가로채기 대응 등)을 노출 위계로 배열한 게임 진행 | 직장 장면 특화 | 핵심 |
| F2 | 과제 전후 불안 자가보고·수행 결과로 다음 장면 난이도를 자동 결정 (상세는 비공개) | 적응형 위계 | 핵심 |
| F3 | 장면 안에서 자동적 사고 기록 → 대안 사고(인지 재구성) | CBT 통합 | 부수 |
| F4 | 위기 문항 선별 시 게임 중단·의료진 알림 | 안전 | 부수 |
| F5 | 직장 사건 카드 기반 사회기술 과제 (상세는 비공개) | A 게임 메커니즘 이식 | 부수(차별화 후보) |
| F6 | 아바타 거리 → 자기 노출 단계 (상세는 비공개) | 사용자 콘셉트 | 추가 조사 필요 — US 12,260,781 B2(아바타 훈련) 등 대조 |

검색 용어: social anxiety disorder / social phobia, exposure hierarchy / graded exposure / exposure progression, SUDS / subjective units of distress, serious game / digital reality / virtual reality, cognitive restructuring / reframing, workplace / job interview / public speaking, suicide risk screening / clinician alert. CPC 후보: A61B 5/16, G16H 20/70 (확인 필요).

## 3. 특징 × 선행기술 매트릭스

| 특징 | 개시하는 선행기술 | 겹치는 정도 | 남은 차별점 |
|---|---|---|---|
| F1 | US 12,009,088 B2 명세서 [확인], US 12,211,607 B2 [확인] | 장면·위계는 실질 동일 | 직장 사건의 구체 구조(상세 비공개) |
| F2 | US 12,009,088 B2 청구항 1·28·55, US 12,211,607 B2 청구항 1·29·30·31 [확인] | 부분 중복 | 두 특허의 추가 구성요소 포함 여부로 갈림 — 변리사 판단 |
| F3 | US 12,350,048 B2 청구항 44 [확인] (청구항 1·41·42·43은 녹음 객체·장부 화면 등 추가 요건) | 실질 동일 가능성 | 'DR 활동' 해석에 달림 — 변리사 판단 |
| F4 | 특허 없음(검색식 1종). 논문: 생성형 AI 챗봇 자살 위험 선별·HITL 연계 2026 | 다른 형태로 공지 | 차별 근거로 쓰기 어려움 |
| F5 | 특허 없음(검색식 3종). 논문: 대학생 SAD 게임(Báldy 2021), 면접 훈련 게임(Gebhard 2018), 업무 갈등 롤플레이 프레임워크 | 다른 분야 유사 | (상세 비공개) |
| F6 | 미조사 | — | 추가 조사 필요 (US 12,260,781 B2 아바타 훈련 등 대조) |

## 4. 주요 선행기술 상세

### 🔴 직접 관련 — 미국 특허 3건 (USPTO 원문 [확인])
| 문헌 | 권리자 / 날짜 | 독립 청구항의 핵심 구성요소 |
|---|---|---|
| [US 12,009,088 B2](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/12009088) | BehaVR, Sumitomo Pharma / 가출원 2021-07-20, 출원 2022-07-20, 등록 2024-06-11 | 청구항 1·28·55: ① **일반 디스플레이**(머리 착용형은 종속항 67) ② 첫 장면에 상호작용 **차트**와 **빈(bin)** ③ 빈 안의 노드 = 과제 범주, 각 과제는 별도 장면 ④ 노드마다 다음으로 가기 전에 채울 조건 ⑤ 노드를 골라 차트에 놓음. 질환은 정신질환 전반. 종속항에 LSAS·SUDS 평가, 의료진 승인 |
| [US 12,211,607 B2](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/12211607) | BehaVR, FrontAct / 출원 2022-12-01, 등록 2025-01-28 | 청구항 1·29·30·31: **사회불안장애 한정**. ① **착용형 디스플레이** ② 복수 센서(음성 파형 등) ③ 가상현실 장면 ④ 노출·인지재구성·마음챙김 범주의 순서 ⑤ 임계값·조건 충족에 따라 순서 갱신. 청구항 1·29·30은 음성 특징 추출 포함 |
| [US 12,350,048 B2](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/12350048) | BehaVR, FrontAct / 가출원 2022-10-13, 출원 2023-10-13, 등록 2025-07-08 (공개 US 2024/0148296 A1) | 청구항 1·41·42·43: 두 화면 영역, 녹음 객체, 진술 '장부', 임계 조건, 재구성한 두 번째 진술. **청구항 44: 진술 식별 + 재구성을 돕는 상호작용 DR 활동 제공 — 추가 요건이 거의 없음** |

유럽 대응 EP4374386A1은 [검색결과] 단계(청구항·심사 상태 미확인).

> **스마트폰 2D 화면이면 벗어나는가? → 그렇게 볼 수 없다.** 세 특허 모두 '디지털 현실 장면'을 *"아바타 등 디지털 현실 콘텐츠가 **디스플레이를 통해** 사용자에게 제시되는 모든 공간"* 으로 정의하고, 기기 예시에 **스마트폰**을 든다. 반대로 US 12,350,048은 DR을 "가상현실, 증강현실, 혼합현실 등"이라고도 적어 해석 다툼의 여지는 있다. 착용형 디스플레이가 필수인 것은 US 12,211,607뿐이다. v0.1의 '2D면 회피 여지' 추정은 이 확인으로 **철회**한다.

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

구성요소 완비 원칙(독립항의 모든 요소를 다 갖춰야 침해)에 따라 §4의 독립 청구항과 우리 설계를 변리사가 대조한다.
구체적인 회피 방향과 우리 쪽 출원 후보는 **[특허 검토 대상 — 상세 비공개]** (공개 저장소이므로 출원 전에는 내부 문서로만 관리). 변리사 검토 자료로 따로 전달한다.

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
| 2026-12-01 | Google Patents / USPTO / Justia 직접 열람 | — | 접속 불가(DNS) | — |
| 2026-12-23 | USPTO 원문 PDF | 12009088, 12211607, 12350048 | 3건 열람(독립 청구항·정의) | 3 |
| 2026-12-23 | Google Patents / Justia | 위 번호 | 자동 접속 거부(503/403) | — |

**미검색 범위:** KIPRIS·J-PlatPat·Espacenet·PATENTSCOPE 직접 검색, 확인한 3건 외 특허의 청구항 원문, 권리 상태·패밀리, 식약처 허가 제품 공개 자료, 미공개 출원, BehaVR·Sumitomo 외 출원인 포트폴리오(예: 국내 DTx 기업 — 하이, 웰트, 에임메드, 뉴냅스 등), 중국 특허.

## 7. 다음 단계
- [ ] **변리사 검토 의뢰:** US 12,211,607 B2 / US 12,009,088 B2 / US 12,350,048 B2 / EP4374386A1 침해 여부 판단. **1순위 US 12,350,048 청구항 44, 2순위 US 12,009,088 청구항 1** + 한국 패밀리 존재 여부(국내 출시 시 핵심)
- [ ] KIPRIS 직접 검색: (사회불안 OR 사회공포 OR 대인불안) AND (노출 OR 단계) AND (게임 OR 가상현실 OR 애플리케이션), IPC A61B5/16, G16H20/70
- [ ] 국내 DTx 기업 출원인 검색
- [ ] US 12,260,781 B2(아바타 훈련) 원문 확인 — F6 판정
