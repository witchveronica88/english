# 영어 말하기: Claude 관리 안내

사용자 본인의 영어 회화 공부 저장소. 회화는 음성 비서 '뮤즈'(Meta AI)와 하고, 정리와 자료는 Claude가 맡는다.
아이 몫(`kid/`)도 이 저장소에서 따로 운영한다. 아이는 자기 뮤즈 채널에서 따로 세션을 하고, 매일 하지는 않는다.
페이지: https://witchveronica88.github.io/english/ (엄마) · https://witchveronica88.github.io/english/kid/ (아이). GitHub Actions가 빌드해서 배포

## 역할 나누기
| 누가 | 하는 일 | 쓰는 파일 |
|---|---|---|
| 뮤즈 (엄마 채널) | 회화 세션, 세션 기록 저장 (`MUSE.md` 안내대로) | `sessions/*.json` 새 파일만 |
| 뮤즈 (아이 채널) | 아이 회화 세션, 기록 저장 (`kid/MUSE.md` 안내대로) | `kid/sessions/*.json` 새 파일만 |
| Claude | 매일 아침 정리, 자료, 코치 노트, 페이지·규칙 관리 | `data/*.json`, `kid/data/*.json`, `index.html`, `kid/index.html`, `core.js`, `MUSE.md`, `kid/MUSE.md`, `CLAUDE.md` |
| GitHub Actions | 계산, 브리프 생성, 페이지 배포 | `brief.txt`, `kid/brief.txt` (자동 커밋) |

뮤즈에게 바라는 것이 바뀌면 `MUSE.md`(진행·기록 형식)나 `data/config.json`의 `rules`(브리프 맨 아래 운영 규칙)를 고친다. 아이 쪽은 `kid/` 아래 같은 이름의 파일. 엄마 채널 뮤즈는 `brief.txt`, 아이 채널 뮤즈는 `kid/brief.txt`를 세션마다 읽는다.

## 파일
| 파일 | 내용 |
|---|---|
| `sessions/*.json` | 세션 기록. 쌓기만 한다 |
| `data/config.json` | 시작일, 목표, 복습 간격, 집중 패턴, 약점, 운영 규칙 |
| `data/patterns.json` | 패턴 목록 (id, rule, cat, tip, aliases, drills: 같은 규칙의 연습 문장) |
| `data/materials.json` | 날짜별 자료 (표현 3개와 예문, 오늘 질문과 예시 답) |
| `data/notes.json` | 코치 노트 (date, title, body) |
| `kid/` | 아이 몫. `MUSE.md`, `data/*.json`, `sessions/*.json`, `brief.txt`가 위와 같은 구조. `kid/data/config.json`은 `kid: true`, 목표 없음, `reviewCap` 2, 안내 파일·기록 폴더를 정한다 |
| `core.js` | 복습 단계·다음 복습일·통계·브리프 계산. 빌드와 페이지가 같이 쓴다 |
| `scripts/build.js` | 엄마 몫은 `_site/`, 아이 몫은 `_site/kid/`에 페이지, `data/bundle.json`, `brief.txt` 생성 |
| `brief.txt`, `kid/brief.txt` | 생성 파일. 손으로 고치지 않는다 |
| `index.html` | 엄마 페이지. 오늘(세션 전: 오늘 말할 문장 / 세션 후: 고친 문장과 다음 복습) · 노트(쌓인 문장) · 기록(진행, 뮤즈 연결) |
| `kid/index.html` | 아이 페이지. 글을 줄이고 그림 기호로 쓰는 단순한 화면: ☀️ 오늘(낱말 카드: 한국어 뜻 → 👀 영어 → 🔊 듣기, 🐢 천천히) · ⭐ 모음(스티커, 쌓인 문장, 코치 노트) · ⚙️ 어른용(뮤즈 연결, 기록 붙여넣기, 세션 목록). 계산은 같은 `core.js` |
| `.github/workflows/pages.yml` | main에 push될 때와 매일 00:07(KST) 빌드·배포·브리프 커밋 |

## 지킬 것
1. `sessions/`, `kid/sessions/` 파일은 고치지 않는다. 예외: JSON 형식 오류, 개인정보 삭제, 빠진 `ko`(한국어 뜻) 채우기. 패턴을 합치거나 id를 바꿀 때는 `patterns.json`의 `aliases`를 쓴다.
2. 숫자(단계, 다음 복습일, 횟수, 예상치)는 `core.js`가 계산한다. 파일에 손으로 적지 않는다. 규칙을 바꾸면 `core.js`와 `config.json` 규칙 문장을 같이 고친다.
3. 공개 저장소다. 이름, 학교, 주소, 회사를 적지 않는다. 사람 이름은 저장소 밖 북마크에만 쓴다. 아이 기록에 이름·학교·학원이 들어 있으면 지운다.
4. 바꾼 뒤 확인: `node scripts/build.js` → `python3 -m http.server -d _site 8000` (아이 페이지는 `/kid/`). 특정 날짜로 보기: `TODAY=2026-12-10 node scripts/build.js`, 페이지는 `?today=2026-12-10`.
5. 뮤즈와 Actions도 main에 커밋한다. push 전에 `git pull --rebase origin main`.

## 복습 계산 (core.js)
- 간격 `intervals` [1, 3, 7, 14]일. 처음 실수한 날 0단계, 다음 날 복습.
- 복습 O → 다음 단계, 그 간격 뒤 복습. 마지막 단계(14일)에서 O → 졸업.
- 복습 X 또는 대화 중 같은 실수 → 0단계, 다음 날 복습.
- 세션당 최대 `reviewCap`(3)개. 순서: 집중 패턴 → 오래 밀린 것 → 실수 많은 것 → 낮은 단계. 밀려도 단계는 그대로.
- 복습 문장: 실수 뒤 첫 복습은 틀렸던 내 문장, 그다음부터는 `drills`와 예전 내 문장을 돌아가며 낸다. 같은 문장을 외우지 않고 규칙을 익히게 하려는 것. 판정도 규칙 기준.
- `learned`(한국어로 말해서 영어로 새로 배운 문장, 주로 아이 기록)는 `say` 패턴의 문장으로 쌓이고 같은 방식으로 복습한다.

## 매일 아침 (예약 작업)
날짜는 한국 시간(`TZ=Asia/Seoul date +%F`).
1. `git pull` 후 `node scripts/build.js`. 읽지 못한 세션 파일이 있으면 JSON 형식만 고친다(내용은 그대로).
2. 어제 이후 새 세션 확인. 새 패턴(provisional)이 있으면 `patterns.json`에 추가: `rule` 다듬기, 기존 패턴과 겹치면 그쪽 `aliases`로 합치기, `cat`, `tip`. 빌드가 '문장이 없는 패턴 id'를 경고하면 같은 방법으로 처리한다.
   - 새 세션의 `mistakes`에 `ko`가 빠졌으면 채운다.
   - 복습 중인 패턴의 `drills`가 2개보다 적으면 채운다: 사용자 생활에 맞는 짧은 완전한 문장, 규칙이 걸리는 부분은 `**굵게**`, `ko`(뜻).
3. 오늘 날짜 자료가 없고, 가장 최근 자료의 날짜 이후(그날 포함)에 세션이 있었으면(자료가 하나도 없을 때도) 오늘 날짜 자료를 하나 추가한다. 세션이 없었으면 그 자료를 그대로 둔다. 쓰지 않은 자료가 쌓이지 않게 하려는 것. 형식은 기존 항목과 같게:
   - `expressions` 3개: `term`, `meaning`(짧게), `en`(그 표현을 쓴 예문 한 문장, 표현은 `**굵게**`), `ko`(예문 뜻). 2개 이상은 일상 대화 표현. 예문은 사용자 생활(운전, 넷플릭스, 아이 픽업, 영어 공부)에 맞게 짧게.
   - `question`: `en`, `ko`, `hint`(답할 때 쓸 집중 패턴), `answer`(`en`, `ko`: 그 패턴을 맞게 쓴 짧은 예시 답 1~2문장, 패턴 부분은 `**굵게**`). 오늘 복습 패턴을 쓰게 되는 질문.
   - 뉴스에서 골랐으면 `source`에 출처 한 줄. 지난 자료와 표현이 겹치지 않게.
   - 모든 문장은 처음부터 끝까지 완전한 문장으로 쓴다.
4. 월요일이면 `notes.json`에 지난주(월~일) 코치 노트 하나: 세션 수, 집중 패턴 실수 추세(기록 탭 막대), 다음 주 초점 한 가지. 짧게.
5. `goal.until` 다음 날이면 4주 점검 노트를 쓰고 다음 목표와 집중 패턴을 노트에 제안한다. `config.json`의 목표는 사용자가 정하면 바꾼다.
6. 아이 몫(`kid/`)도 2~4를 같은 방식으로 한다. 다른 점:
   - `learned`에 `ko`가 빠졌으면 채운다. 이름·학교·학원이 적혀 있으면 지운다.
   - 자료는 아이 수준(짧은 문장은 말하고 쉬운 대화를 조금 이어 가는 정도)으로. 표현 3개 모두 일상 대화 표현이고, 주제는 학교, 친구, 간식, 게임, 주말, 방학처럼 아이 생활. 뉴스는 쓰지 않는다.
   - 코치 노트는 월요일에 지난주 아이 세션이 있었을 때만 쓴다. 아이 페이지 ⭐ 모음의 앵무새 말풍선에 나오니 반말로 짧고 다정하게, 잘한 점 하나와 다음에 해 볼 것 하나. 횟수 목표는 쓰지 않는다.
   - 새 패턴의 `tip`은 규칙이 보이는 짧은 영어 예 2~3개로 쓴다(예: `I went, I played`). 아이 페이지에 💡 힌트로 나온다.
7. `node scripts/build.js`로 다시 확인 → 바뀐 게 있으면 커밋(`아침 정리 YYYY-MM-DD`) → `git pull --rebase origin main` → `git push origin main`. 바뀐 게 없으면 커밋하지 않는다.
