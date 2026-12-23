# 우리 브랜드 AI 성적표

> 저장소 이름 `sajangnim-ai-report`는 첫 버전 이름(사장님 AI 성적표)에서 왔습니다. 배포 주소를 유지하려고 그대로 둡니다.

> 손님은 이제 검색 대신 AI한테 물어보고 고릅니다. 이번 주 AI는 우리 분야에서 **어떤 브랜드를** 추천했을까요?

작은 브랜드·앱·서비스 담당자(1인 창업자 포함)가 **분야 하나만 고르면**, ChatGPT·Gemini·Claude·구글 AI(개요·모드)가 이번 주 그 분야에서 어떤 브랜드를 추천했는지, AI끼리 답이 얼마나 다른지, AI가 어디서 정보를 가져오는지, 그래서 **이번 주에 무엇을 하면 좋은지**를 한 화면으로 보여 주는 웹 서비스입니다. 데이터는 [GenRank.com](https://www.genrank.com/ko-kr) API를 씁니다.

## 첫 화면: 주간 게임 「이번 주 AI는 누구를 1위로 꼽았을까?」
- GenRank.com이 AI 5곳(ChatGPT·Gemini·Claude·구글 AI 개요·모드)에 실제로 던진 질문 하나를 보여 주고, **답을 보기 전에** 1위 브랜드를 예측하게 합니다. 보기는 그 질문에서 AI가 상위 3위 안에 꼽은 브랜드들입니다.
- 고르면 정답(AI 1위를 가장 많이 받은 브랜드, 같은 수면 함께 정답)과 근거(AI별 1위)를 공개합니다. 근거와 GenRank 원본 답변 링크는 스크립트 없이도 HTML에 들어 있습니다.
- 맞힌 기록·연속 적중·최고 연속·이번 주 적중은 이 브라우저(localStorage)에만 저장합니다.
- 결과 공유(휴대폰 공유 시트 또는 문구·주소 복사)와 결과 카드 그림(1080×1350) 저장. 공유 주소는 질문별 페이지 `/q/{질문}/`이며, 그 페이지에서도 같은 게임을 하고 '다음 질문'으로 이어 갑니다(이번 주 전체 질문 수만큼 판).
- 계산: `scripts/insights.mjs`의 `gameRound()`, 화면 동작: `site/game.js`.

## 왜 만들었나 (문제와 사용자)
- **누가**: 마케팅 팀을 따로 둘 수 없는 작은 브랜드·앱·서비스의 담당자, 1인 창업자
- **언제**: 매주 월요일 이번 주 홍보할 곳을 정하기 전 1분, 그리고 신제품 출시·캠페인 전에 경쟁 브랜드를 살필 때
- **왜**: 손님은 검색창 대신 AI에게 "정수기 렌탈 업체 어디가 좋아?", "믿을 만한 자동차 정비소 알려 줘"라고 묻습니다. 그런데 담당자는 **AI가 우리 분야를 어떻게 답하는지, 그 답이 어디서 오는지** 알 방법이 없습니다. 광고 대행사 리포트는 비싸고 어렵습니다.
- 이 서비스는 GenRank.com의 주간 데이터를 '성적표' 한 장으로 바꿔, 무엇을 고쳐야 하는지까지 알려 줍니다.

## 화면 구성
| # | 기능 | 쓰는 GenRank 데이터 |
|---|---|---|
| 1 | 이번 주 AI 추천 Top 10 + 지난주 대비 ▲▼·NEW·유지(GenRank 지난주 순위) + 순위 흐름 선(수집이 쌓이면 최대 8주) + 같은 브랜드 다른 표기 안내 | `/categories/{key}/rankings` (`rank`, `previous_rank`, `score`) |
| 2 | 우리 브랜드 이름 찾기 — 한글·영문 표기 상관없이, 이번 주 답변 표본에 등장했는지, 몇 곳 AI가 언급했는지 (자동완성, 못 찾으면 이 분야에 나온 브랜드 목록과 다음 할 일) | 순위 + `/questions/{slug}/results` 의 답변별 언급 브랜드 |
| 3 | **AI 어전회의** — 같은 질문에 AI별로 추천한 브랜드를 나란히, **AI 합의도**(상위 3개 브랜드 자카드 유사도 평균, 0~100, 표기만 다른 같은 브랜드는 같은 것으로 셈) — 분야 합의도(질문 평균)와 질문별 합의도를 나눠 표시, 만장일치 표시. 첫 화면에는 **AI 의견이 가장 갈린 분야**(AI마다 답이 달라 순위가 유동적일 수 있는 분야)를 보여 줌 | `/categories/{key}/questions`, `/questions/{slug}/results` |
| 4 | AI는 어디서 정보를 가져올까 — 출처 유형 비중(GenRank 분류, 미분류는 '기타'), 상위 사이트는 브랜드 공식·대리점, 비교·정보 사이트로 이름표 보정, 가장 많이 인용된 사이트(전체 답변 수가 응답에 있으면 답변 대비 인용 비율 = `responses / answers`, 없으면 인용된 답변 수) | `/categories/{key}/citations` |
| 5 | 이번 주 브랜드 담당자 할 일 3가지 — 위 수치에서 규칙으로 계산한 제안(AI 생성 문장 아님) | 1·3·4의 집계 |

| 6 | **이번 주 발견** — 순위표만 봐서는 모르는 것: ① GenRank Top 10 밖인데 AI 두 곳 이상이 상위 3에 꼽은 **숨은 후보**, ② Top 5인데 이번 질문 답변 상위 3에는 없는 **순위와 답변의 엇갈림**, ③ 한 AI만 아는 브랜드, ④ 가장 크게 움직인 브랜드 | 순위 × 질문별 AI 답변을 맞대어 계산 |
| 8 | **내 브랜드로 이어서 하기** — 브랜드 이름을 넣으면 순위·질문별 AI 언급을 보여 주고, GenRank가 AI에 던진 질문을 ChatGPT·Claude·Perplexity에 바로 물어 결과(나옴/안 나옴)를 기록, 질문에 답하는 소개 글 뼈대 복사, 매주 월요일 캘린더 알림(`c/{분야}/weekly.ics`). 첫 화면에 '내 성적표'(지난번 확인 대비) | 순위 + 질문별 답변 + 인용 출처 |
| 7 | **할 일 체크리스트** — 할 일을 체크하면 브라우저에 저장, 다음 주 새 데이터가 오면 다시 확인. **분야별 RSS**(`c/{분야}/feed.xml`)로 매주 변화를 받아 볼 수 있음 | 1·3·4·6의 집계 |

### 주소 구조 (검색·AI가 바로 읽는 정적 페이지)
배포 때 `scripts/prerender.mjs`가 실제 데이터로 모든 페이지를 HTML로 미리 그립니다. 자바스크립트 없이도 내용이 그대로 보이고, 페이지마다 제목·설명·공유 그림(og:image)·canonical이 따로 있습니다.
| 주소 | 내용 | GenRank 원본 연결 |
|---|---|---|
| `/c/{분야키}/` | 분야 성적표 한 장(Top 10·발견·어전회의·출처·체크리스트) | `genrank.com/ko-kr/c/{분야키}` |
| `/q/{질문}/` | 질문 하나에 AI별 답변 비교 | `genrank.com/ko-kr/q/{질문}` |
| `/b/{브랜드}/` | 브랜드 하나가 여러 분야에서 몇 위인지, 어느 AI가 꼽았는지 | `genrank.com/ko-kr/e/{브랜드}` |
| `/c/` · `/b/` | 전체 분야·브랜드 목록 | — |
| `/sitemap.xml` · `/robots.txt` · `/c/{분야키}/feed.xml` | 검색 등록·RSS | — |

모든 화면에 **"출처: GenRank.com"**과 **데이터 기준 주차**를 표시하고, API가 주면 방법론 버전과 빌드 커밋도 표시합니다.

### 데이터 범위와 한계 (2026-12-20 첫 수집, 12-21 자동 수집)
- GenRank 한국어 카테고리 622개 중 **사업체(서비스) 분야 12개**(키 앞부분 `services-`·`products-` 우선, 개념·장소 분야 제외), 분야당 질문 3개 × AI 5곳(ChatGPT·Gemini·Claude·구글 AI 개요·구글 AI 모드)의 답변을 씁니다. 합의도와 어전회의는 이 표본 기준입니다.
- 같은 브랜드가 한글·영문·제품군 이름으로 다르게 나오는 경우(쿠쿠/Cuckoo Electronics, 삼성/Samsung Electronics, LG전자/LG 퓨리케어)는 `site/canon.js`의 별칭 규칙으로 맞춰 합의도·찾기에 반영합니다. GenRank 원본 순위는 바꾸지 않고 "같은 브랜드로 보임"만 표시합니다. 규칙에 없는 표기는 다르게 셀 수 있습니다.
- 출처의 '기타(미분류)'는 GenRank가 유형을 분류하지 않은 사이트입니다(분야에 따라 비중이 큼).
- 지난주 대비 변화는 GenRank의 지난주 순위(`previous_rank`)로 바로 보이고, 더 긴 순위 흐름은 매주 수집이 쌓이며 늘어납니다.
- 화면의 "YYYY-MM-DD 주간"은 GenRank의 주 시작일입니다(수집일과 다를 수 있음).
- 배포 화면은 매주 GenRank API에서 받은 실제 데이터입니다. 저장소에는 데이터 파일을 넣지 않고(이용약관), 개발용 `npm run sample` 데이터는 배포되지 않도록 빌드에서 막습니다.

### GenRank.com 사이트와 무엇이 다른가
- GenRank.com은 순위·답변·출처를 각각 보여 주고, 이 서비스는 이를 **한 분야 한 장**으로 묶어 "AI끼리 얼마나 다른가(합의도) → 어디가 기회인가(의견이 갈린 분야) → 이번 주 무엇을 하나"로 이어 줍니다.

## 구조
```
scripts/fetch-data.mjs   GenRank API → 화면용 요약 JSON (주 1회, GitHub Actions에서 실행)
scripts/normalize.mjs    응답 정규화·합의도·출처 집계
scripts/insights.mjs     주간 게임 한 판(gameRound), '이번 주 발견'(숨은 후보·엇갈림·한 AI만 아는 브랜드)과 브랜드별 묶음, GenRank 원본 주소
scripts/prerender.mjs    분야·질문·브랜드별 정적 HTML, sitemap, robots, RSS 생성(배포 때 실행)
scripts/make-sample.mjs  개발용 데이터(지어낸 이름, 배포 금지)
tests/                   자동 점검 20개(node --test, API 호출 없음)
scripts/reuse-data.mjs   코드만 바뀌었을 때 배포된 데이터를 재사용(API 호출 0회, 합의도는 지금 규칙으로 재계산)
site/game.js             주간 게임(예측·공개·기록·공유 카드)
site/canon.js            같은 브랜드 다른 표기 맞추기(화면·스크립트 공용)
site/                    정적 웹(HTML·CSS·JS), data/ 의 JSON만 읽음
.github/workflows/deploy.yml  매주 월 10:00(KST) 새로 수집 → 배포 / 코드 push 때는 배포된 데이터 재사용 → 배포 (커밋 = 배포 화면)
.github/workflows/test.yml    코드가 올라올 때마다 자동 점검
```
- **API 키는 브라우저에 절대 들어가지 않습니다.** GenRank API는 CORS가 없고 키를 서버에서만 쓰도록 안내하므로, 키는 GitHub Secrets(`GENRANK_API_KEY`)에만 두고 Actions가 주 1회 데이터를 받아 저장합니다.
- 순위는 일주일에 한 번 바뀌므로 응답을 저장해 쓰고(주최 안내), 호출 한도(분당·일·월)를 넘지 않도록 요청 간격을 둡니다.
- 원자료를 통째로 다시 배포하지 않도록 **업종별 상위 10위·출처 상위 8곳·질문 몇 개의 요약만** 저장합니다(이용약관 준수).
- 예시 데이터가 실수로 배포되면 빌드가 실패하도록 막아 두었습니다.
- 하루 호출 한도에 걸리면 기다리지 않고 멈추며, 이 경우 지난주 화면이 그대로 유지됩니다. 코드만 고쳤을 때는 API를 다시 부르지 않고 배포된 데이터를 재사용합니다.
- 주차별 순위 기록(최근 8주)은 지난 배포본의 기록 + GenRank `previous_rank`로 이어 붙입니다.
- 카테고리는 GenRank 키 앞부분(`services-`, `products-` …)으로 사업체 분야를 우선 고르고, 개념·장소 분야(`concepts-`, `places-` …)는 뺍니다.

## 직접 실행
```bash
# 1) 개발용 데이터로 화면만 보기 (키 불필요, 화면에 개발용 배너 표시)
npm run sample && node scripts/prerender.mjs && npm run serve    # http://localhost:8080
# (prerender는 site/index.html에 정적 내용을 넣으므로 확인 후 git checkout site/index.html)

# 점검 (API 호출 없음)
npm test

# 2) 실제 데이터
GENRANK_API_KEY=grk_... npm run fetch && npm run serve
```
선택 환경변수: `CATEGORY_KEYS`(직접 고른 카테고리 키, 쉼표 구분), `MAX_CATEGORIES`(기본 12), `QUESTIONS_PER_CATEGORY`(기본 3). 기본값은 일반 키 한도(하루 100회)에 맞춘 값이고, 개발 트랙 등록 후 한도가 오르면 저장소 Settings → Variables에서 `MAX_CATEGORIES`를 30~40으로 올리세요.

## 배포 (GitHub Pages)
1. 저장소 **Settings → Secrets and variables → Actions → New repository secret**: 이름 `GENRANK_API_KEY`, 값에 발급받은 키
2. **Settings → Pages → Build and deployment → Source: GitHub Actions**
3. **Actions → 주간 데이터 갱신 및 배포 → Run workflow** 로 첫 수집 (이후 매주 월요일 자동 수집, 코드 push는 데이터 재사용으로 자동 재배포)

## 데이터 이용 원칙
- 출처 표기: Source: GenRank.com (화면 하단·각 업종 머리말)
- 순위는 AI 답변에 나온 빈도를 집계한 지수이며, GenRank.com이나 이 서비스가 특정 브랜드를 보증·추천하는 것이 아닙니다.
- 지난 주 데이터를 이번 주 결과처럼 보이지 않도록 기준 주차를 항상 함께 표시합니다.

## 사용한 AI 도구
- 기획·코드 작성: Claude (Anthropic)

GenRank.com 개발·영상 공모전 2027 출품작 · MIT License
