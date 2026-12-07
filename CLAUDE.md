# 영어 말하기: Claude 관리 안내

사용자 본인의 영어 회화 공부 저장소. 회화는 음성 비서 '뮤즈'(Meta AI)와 하고, 정리와 자료는 Claude가 맡는다.
페이지: https://witchveronica88.github.io/english/ (GitHub Actions가 빌드해서 배포)

## 역할 나누기
| 누가 | 하는 일 | 쓰는 파일 |
|---|---|---|
| 뮤즈 | 회화 세션, 세션 기록 저장 (`MUSE.md` 안내대로) | `sessions/*.json` 새 파일만 |
| Claude | 매일 아침 정리, 자료, 코치 노트, 페이지·규칙 관리 | `data/*.json`, `index.html`, `core.js`, `MUSE.md`, `CLAUDE.md` |
| GitHub Actions | 계산, `brief.txt` 생성, 페이지 배포 | `brief.txt` (자동 커밋) |

뮤즈에게 바라는 것이 바뀌면 `MUSE.md`(진행·기록 형식)나 `data/config.json`의 `rules`(브리프 맨 아래 운영 규칙)를 고친다. 뮤즈는 세션마다 `brief.txt`를 읽는다.

## 파일
| 파일 | 내용 |
|---|---|
| `sessions/*.json` | 세션 기록. 쌓기만 한다 |
| `data/config.json` | 시작일, 목표, 복습 간격, 집중 패턴, 약점, 운영 규칙 |
| `data/patterns.json` | 패턴 목록 (id, rule, cat, tip, aliases) |
| `data/materials.json` | 날짜별 자료 (표현 3개와 예문, 오늘 질문) |
| `data/notes.json` | 코치 노트 (date, title, body) |
| `core.js` | 복습 단계·다음 복습일·통계·브리프 계산. 빌드와 페이지가 같이 쓴다 |
| `scripts/build.js` | 위 파일을 묶어 `_site/`에 `data/bundle.json`, `brief.txt` 생성 |
| `brief.txt` | 생성 파일. 손으로 고치지 않는다 |
| `index.html` | 페이지. 오늘(오늘 말할 문장) · 노트(쌓인 문장) · 기록(진행, 뮤즈 연결) |
| `.github/workflows/pages.yml` | main에 push될 때와 매일 00:07(KST) 빌드·배포·`brief.txt` 커밋 |

## 지킬 것
1. `sessions/` 파일은 고치지 않는다. 예외: JSON 형식 오류, 개인정보 삭제, 빠진 `ko`(한국어 뜻) 채우기. 패턴을 합치거나 id를 바꿀 때는 `patterns.json`의 `aliases`를 쓴다.
2. 숫자(단계, 다음 복습일, 횟수, 예상치)는 `core.js`가 계산한다. 파일에 손으로 적지 않는다. 규칙을 바꾸면 `core.js`와 `config.json` 규칙 문장을 같이 고친다.
3. 공개 저장소다. 이름, 학교, 주소, 회사를 적지 않는다.
4. 바꾼 뒤 확인: `node scripts/build.js` → `python3 -m http.server -d _site 8000`. 특정 날짜로 보기: `TODAY=2026-12-10 node scripts/build.js`, 페이지는 `?today=2026-12-10`.
5. 뮤즈와 Actions도 main에 커밋한다. push 전에 `git pull --rebase origin main`.

## 복습 계산 (core.js)
- 간격 `intervals` [1, 3, 7, 14]일. 처음 실수한 날 0단계, 다음 날 복습.
- 복습 O → 다음 단계, 그 간격 뒤 복습. 마지막 단계(14일)에서 O → 졸업.
- 복습 X 또는 대화 중 같은 실수 → 0단계, 다음 날 복습.
- 세션당 최대 `reviewCap`(3)개. 순서: 집중 패턴 → 오래 밀린 것 → 실수 많은 것 → 낮은 단계. 밀려도 단계는 그대로.

## 매일 아침 (예약 작업)
날짜는 한국 시간(`TZ=Asia/Seoul date +%F`).
1. `git pull` 후 `node scripts/build.js`. 읽지 못한 세션 파일이 있으면 JSON 형식만 고친다(내용은 그대로).
2. 어제 이후 새 세션 확인. 새 패턴(provisional)이 있으면 `patterns.json`에 추가: `rule` 다듬기, 기존 패턴과 겹치면 그쪽 `aliases`로 합치기, `cat`, `tip`.
3. 오늘 날짜 자료가 `materials.json`에 없으면 하나 추가. 형식은 기존 항목과 같게:
   - `expressions` 3개: `term`, `meaning`(짧게), `en`(그 표현을 쓴 예문 한 문장, 표현은 `**굵게**`), `ko`(예문 뜻). 2개 이상은 일상 대화 표현. 예문은 사용자 생활(운전, 넷플릭스, 아이 픽업, 영어 공부)에 맞게 짧게.
   - `question`: `en`, `ko`, `hint`(답할 때 쓸 집중 패턴). 오늘 복습 패턴을 쓰게 되는 질문.
   - 뉴스에서 골랐으면 `source`에 출처 한 줄. 지난 자료와 표현이 겹치지 않게.
   - 모든 문장은 처음부터 끝까지 완전한 문장으로 쓴다.
   - 새 세션의 `mistakes`에 `ko`가 빠졌으면 채운다.
4. 월요일이면 `notes.json`에 지난주(월~일) 코치 노트 하나: 세션 수, 집중 패턴 실수 추세(기록 탭 막대), 다음 주 초점 한 가지. 짧게.
5. `goal.until` 다음 날이면 4주 점검 노트를 쓰고 다음 목표와 집중 패턴을 노트에 제안한다. `config.json`의 목표는 사용자가 정하면 바꾼다.
6. `node scripts/build.js`로 다시 확인 → 바뀐 게 있으면 커밋(`아침 정리 YYYY-MM-DD`) → `git pull --rebase origin main` → `git push origin main`. 바뀐 게 없으면 커밋하지 않는다.
