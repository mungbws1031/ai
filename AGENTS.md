# AGENTS.md

This repository began as an early-stage concept evaluation tool for LFA urine
stick ideas, but has since grown into a multi-project workspace. It now also
hosts standalone apps such as `frontend/` (Next.js IVDR workflow UI),
`backend/` (Python), `ticketing/`, `site/`, `eddie/` (Next.js ADHD routine
companion app), `scent-mixer/` (single-file PWA), `handfont/` (손글씨 → TTF 폰트 생성 단일 파일 웹앱), `tina/` (정리 임팩트
최적화 PWA — 사진 기반 티 점수 분석), and `miri/` (Vite + React PWA — ADHD
워킹맘용 선제적 리마인더 & 역산 스케줄러, PRD-MIRI-MVP-v0.1), and
`digestion-sim/` (단일 파일 소화 시뮬레이터 — 식사별 72시간 소화·흡수·배변 모델), and
`land-price/` (영동군 심천면 초강리 농지 실거래 인포그래픽 — 국토부 실거래 CSV + 단일 HTML), and
`gulza/` (무료 모션 자막 제작기 — ruruoni1/gulza v0.16.1 사본, MIT, 정적 웹앱 + AE 패널), and
`atomciv/` (원자에서 문명까지 — 초등학생용 원자→분자→발명→시대 과학 게임, 단일 HTML PWA), and
`parking-game/` (가로 화면 주차 게임 '주차 한 판' — 지갑 들고 하루 돌며 직접 주차, 도로교통법 기준 판정, 정적 HTML + 바닐라 JS), and
`cook/` (전자혀 — 요리 초보용 맛 튜닝 계산기 단일 파일 PWA + Capacitor 안드로이드 셸 `cook/app/`, 기획서 `cook/docs/PRD.md`, 출시 체크리스트 `cook/docs/RELEASE.md`), and
`pm-map/` (PM 역량 맵 PWA — 16개 역량 맵·업무별 하이라이트·회고 퀴즈·PM 캐릭터·팀 퀘스트 배정, 단일 HTML), and
`paeng/` (팽 당하지 마 — 직장 정치력 시뮬레이션: 주간 시간 배분·사건 카드·인물 등용, 정적 HTML + 바닐라 JS), and
`paeng-dtx/` (사회불안장애 디지털치료기기 기획 — A 게임을 재료로 한 별도 SaMD 프로젝트, ISO 13485·IEC 62304·ISO 14971 전제, 아직 문서만).

## Scope of rules

The original rules below apply to the **LFA concept-evaluation core** (root
`main.py`, `agents/`, `data/`, `outputs/`). Self-contained apps in their own
top-level directory may use their own stack and document it in their local
README — they are not bound by the "plain Python / no frameworks" rule.

### LFA core rules
- Keep the code simple and beginner-friendly
- Prefer plain Python and JSON
- Avoid unnecessary abstractions
- Do not present heuristic scoring as physical proof
- Prioritize readability and local execution
- Do not add frameworks, databases, or web apps **to the LFA core**

