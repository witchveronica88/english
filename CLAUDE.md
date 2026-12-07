# 영어 말하기: Claude 관리 안내

사용자의 영어 말하기 공부 저장소. 말하기는 음성 파트너 '뮤즈'와 하고, 정리와 자료는 Claude가 맡는다.
페이지: https://witchveronica88.github.io/english/ (GitHub Actions가 빌드해서 배포)

## 구조
| 파일 | 누가 | 내용 |
|---|---|---|
| `sessions/*.json` | 뮤즈 (붙여넣기 또는 직접) | 세션 기록. 쌓기만 한다 |
| `data/config.json` | Claude | 시작일, 목표, 복습 간격, 집중 패턴, 약점, 운영 규칙 |
| `data/patterns.json` | Claude | 패턴 목록 (id, rule, cat, tip, aliases) |
| `data/materials.json` | Claude | 날짜별 자료 (표현 3개, 질문, 읽기 글) |
| `data/notes.json` | Claude | 코치 노트 |
| `core.js` | 코드 | 복습 단계·다음 복습일·통계·브리프 계산. 빌드와 페이지가 같이 쓴다 |
| `scripts/build.js` | 코드 | 위 파일을 묶어 `_site/`에 `data/bundle.json`, `brief.txt` 생성 |
| `index.html` | Claude | 페이지 (오늘·연습·기록·뮤즈 탭) |
| `MUSE.md` | Claude | 뮤즈 안내문 |
| `.github/workflows/pages.yml` | 코드 | main에 push될 때와 매일 00:07(KST) 빌드·배포 |

## 지킬 것
1. `sessions/` 파일은 고치지 않는다. 예외: JSON 형식 오류, 개인정보 삭제. 패턴을 합치거나 id를 바꿀 때는 `patterns.json`의 `aliases`를 쓴다.
2. 숫자(단계, 다음 복습일, 횟수, 예상치)는 `core.js`가 계산한다. 파일에 손으로 적지 않는다. 규칙을 바꾸면 `core.js`와 `config.json` 규칙 문장을 같이 고친다.
3. 공개 저장소다. 이름, 학교, 주소를 적지 않는다.
4. 바꾼 뒤 확인: `node scripts/build.js` → `python3 -m http.server -d _site 8000`. 특정 날짜로 보기: `TODAY=2026-12-10 node scripts/build.js`, 페이지는 `?today=2026-12-10`.

## 복습 계산 (core.js)
- 간격 `intervals` [1, 3, 7, 14]일. 처음 실수한 날 0단계, 다음 날 복습.
- 복습 O → 다음 단계, 그 간격 뒤 복습. 마지막 단계(14일)에서 O → 졸업.
- 복습 X 또는 대화 중 같은 실수 → 0단계, 다음 날 복습.
- 세션당 최대 `reviewCap`(3)개. 순서: 집중 패턴 → 오래 밀린 것 → 실수 많은 것 → 낮은 단계. 밀려도 단계는 그대로.

## 주간 점검 (주 1회)
1. `node scripts/build.js` → 경고와 읽지 못한 파일 확인.
2. 새 패턴(provisional) 정리: `rule` 다듬기, 겹치면 `aliases`로 합치기, `cat` 정하기, `tip` 추가.
3. 다음 주 자료를 `materials.json`에 3개 추가 (세션 예정일 기준). 표현 3개 중 2개 이상은 일상 대화 표현. 읽기 글은 집중 패턴과 약점 단어가 나오게 짓고, 강세 단어는 `**굵게**`. 뉴스에서 고르면 원문 링크는 `passage.source`에 한 번만.
4. `notes.json`에 코치 노트 하나: 이번 주 세션 수, 집중 패턴 실수 추세(기록 탭 막대), 다음 주 초점 한 가지.
5. 4주 점검일(`goal.until`)이 지나면: 목표 달성 여부를 노트로 쓰고, 다음 목표와 집중 패턴을 `config.json`에 새로 정한다.
