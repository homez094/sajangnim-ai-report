# 우리 브랜드 AI 성적표: AI가 읽는 곳에, 이번 주 편지 한 통

이번 주 AI 답변이 실제로 출처로 쓴 사이트를 골라, 그곳에 보낼 정보 수정 요청·자료 제보·답글을 채워 보내고 답장까지 챙기는 웹 서비스입니다. 데이터는 [GenRank.com](https://www.genrank.com/ko-kr) API v2를 씁니다.

- 배포 주소: https://homez094.github.io/sajangnim-ai-report/
- 쓰는 사람: 월요일 오전, 홍보에 쓸 시간이 10분뿐인 작은 브랜드·앱·서비스 담당자. 이번 주 어디에 무엇을 써야 할지 정하지 못했을 때 엽니다.

<img src="docs/phone.png" width="300" alt="휴대폰 첫 화면: 분야를 고르고 받는 곳을 정하는 화면">

## 바로 실행하기
```bash
# 1) 키 없이 화면 보기: 개발용 데이터(지어낸 이름, 화면에 개발용 배너) → 정적 페이지 미리 그리기 → http://localhost:8080
npm run sample && node scripts/prerender.mjs && npm run serve
#    prerender는 site/index.html에 내용을 채워 넣습니다. 확인 뒤에는 미리 복사해 둔 원본으로 되돌리세요.

# 2) 자동 점검 31개 (API 호출 없음)
npm test

# 3) 실제 데이터 받기 (키는 환경변수로만)
GENRANK_API_KEY=grk_... npm run fetch && node scripts/prerender.mjs && npm run serve
```
Node 20 이상, 설치할 패키지는 없습니다. 선택 환경변수: `CATEGORY_KEYS`(쉼표로 고른 분야 키), `MAX_CATEGORIES`(기본 12), `QUESTIONS_PER_CATEGORY`(기본 3).

## 쓰는 GenRank.com API 경로
| 경로 | 화면에서 쓰는 곳 |
|---|---|
| `/categories` | 사업체 분야 고르기(키 앞부분 `services-`·`products-` 우선) |
| `/categories/{key}/citations` | 받는 곳 목록: 출처 사이트, 인용 건수, 읽은 AI 수 |
| `/categories/{key}/questions` | 분야의 대표 질문 |
| `/questions/{slug}/results` | 그 사이트를 출처로 쓴 질문과 AI(받는 곳마다 붙는 근거 링크) |
| `/categories/{key}/rankings` | 분야별 자료 페이지(`/c/`)와 브랜드 페이지(`/b/`) |

화면의 모든 받는 곳 옆에 그 사이트를 출처로 쓴 GenRank.com 질문 원본(`genrank.com/ko-kr/q/{질문}`, 없으면 분야 `/c/{분야}`) 링크와 측정 주를 붙입니다.

## 첫 화면에서 하는 일
1. **분야를 고르면** 이번 주 AI가 출처로 쓴 사이트가 '받는 곳'으로 나옵니다. 인용 건수보다 **몇 곳의 AI가 읽었는지**를 먼저 보고 줄을 세웁니다. 받는 곳마다 어떤 곳인지 한 줄 설명과, 어느 질문에 답할 때 쓰였는지 GenRank.com 근거 링크가 붙습니다. 지난주 출처 목록과 견줘 '이번 주 새로' 들어온 곳과 AI 수가 바뀐 곳("지난주 AI ○곳")을 표시하고, 목록 위에 한 줄로 요약합니다(주간 수집 때 지난주 출처를 `prev_citations`로 함께 저장).
2. **받는 곳에 따라 글이 달라집니다.** 비교·정보 사이트는 등록·수정 문의, 언론·매체는 자료 제보, 커뮤니티는 소속을 밝힌 답글, 지도·앱 장터는 등록 정보, 블로그는 질문에 답하는 글. 다른 업체가 운영하는 사이트는 편지 대신 같은 질문에 대한 우리 답을 우리 홈페이지에 올리도록 안내합니다. 나무위키처럼 누구나 고치는 위키는 업체가 직접 홍보 문구를 넣으면 안 되므로, 우리 답은 우리 블로그·홈페이지에 올리고 위키의 틀린 사실은 토론 페이지에 출처와 함께 알리도록 안내합니다. GenRank가 유형을 주지 않은 사이트는 2026-12-24에 직접 열어 보고 분류했고, 새 주 자료에 처음 보는 곳이 나오면 더합니다(2026-12-24·27·28, `site/letter-core.js`의 `SEEN`).
3. **브랜드 이름과 손님이 확인할 수 있는 사실 한 가지**를 넣으면 편지가 완성됩니다. 복사하거나 메일 앱에서 엽니다. 문장은 규칙으로 만들고 AI로 지어내지 않습니다.
4. **보낸 편지함**에서 답장 여부를 적고, 7일 뒤 달력 알림(.ics)을 받고, 다음 주 측정에서 그 사이트를 읽은 AI 수가 바뀌었는지 봅니다.

입력과 기록은 이 브라우저(localStorage)에만 남고 서버로 보내지 않습니다. 편지를 보낸다고 AI 답변에 실리는 것이 보장되지는 않습니다.

## 느린 응답·요청 실패·빈 결과를 화면에 알리는 방법
분야를 바꾸면 `site/letter.js`의 `getCategory()`가 그 분야 자료를 읽고, `openCategory()`가 결과를 화면의 안내 줄(`#status`, `role="status"`)에 씁니다.
| 상황 | 화면에 나오는 안내 |
|---|---|
| 4초가 지나도 응답이 없을 때 | "응답이 늦어지고 있습니다. 조금만 기다려 주세요." |
| 15초가 지날 때(요청 중단) | "받는 곳을 불러오지 못했습니다. 15초가 넘도록 답이 없습니다." + **다시 시도** 버튼 |
| 서버 오류(404·5xx) | "이번 주 자료가 아직 없습니다." 또는 "서버가 ○○○ 오류를 보냈습니다." + 다시 시도 |
| 인터넷 끊김 | "인터넷 연결을 확인해 주세요." + 다시 시도 |
| 출처 자료가 빈 분야 | "이번 주 이 분야에는 AI가 출처로 쓴 사이트 자료가 없습니다. 다른 분야를 골라 주세요." |
| 매주 월요일 GenRank API 수집이 실패한 경우 | Actions가 배포돼 있던 지난 자료를 다시 쓰고, 첫 화면 측정 주 아래에 "GenRank.com에서 이번 주 자료를 받지 못해 ○○ 주간 자료를 그대로 보여 드립니다…" (`#fresh`, 첫 HTML에 들어감) |
| 측정한 지 15일이 넘은 자료(갱신이 멈춘 경우) | 여는 기기의 날짜로 다시 계산해 "측정한 지 ○일이 지났습니다. 이번 주 갱신이 늦어지고 있으니…" (`letter-core.js`의 `freshNote()`) |
| 그 주 데이터 전체가 빈 경우(미리 그리기) | "이번 주 출처 자료가 없습니다. 다음 주 월요일 갱신 뒤 다시 열어 주세요." |
| 보낸 편지함의 변화를 못 읽을 때 | "이번 주 변화를 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요." |
| 브라우저가 저장·복사를 막을 때 | "기록하지 못했습니다" / 본문을 선택해 두고 직접 복사 안내 |

데이터 수집(`scripts/fetch-data.mjs`)은 GenRank API가 한도 초과나 오류를 돌려주면 멈춥니다. 그러면 `.github/workflows/deploy.yml`이 `scripts/reuse-data.mjs`로 배포돼 있던 지난 자료를 받아 `meta.stale`을 표시하고 다시 배포하므로, 빈 화면 대신 지난 자료와 그 사실을 함께 보여 줍니다. 다음 수집이 성공하면 표시는 사라집니다.

## 화면 디자인 (`site/letter.css`)
- 휴대폰 390px 폭을 먼저 잡았고 320px에서도 가로로 넘치지 않습니다. 누르는 곳은 높이 44px 이상입니다.
- 우편물의 순서(봉투 → 편지지 → 소인)를 그대로 읽는 순서로 썼습니다. 편지지 테두리와 소인만 색을 쓰고, 소인 안에 이번 주 읽은 AI 수를 적습니다. 바탕 `#dce6df`, 글자 `#14231c`, 우편 초록 `#17563a`, 소인 빨강 `#b3261e`. 글꼴 Pretendard.
- 스타일은 배포 때 첫 HTML 안에 그대로 들어갑니다.

## 페이지와 주소 (검색엔진이 바로 읽는 정적 페이지)
배포 때 `scripts/prerender.mjs`가 실제 데이터로 모든 페이지를 HTML로 미리 그립니다. 자바스크립트 없이도 받는 곳과 편지 틀이 보이고, 페이지마다 제목·설명·공유 그림(og:image)·canonical이 따로 있습니다.
| 주소 | 내용 | GenRank 원본 |
|---|---|---|
| `/` | 편지 한 통(받는 곳·편지 틀·근거 링크) | 질문 `/q/`, 분야 `/c/` |
| `/c/{분야키}/` | 분야별 자료, 할 일 체크리스트, 매주 알림(`weekly.ics`), RSS(`feed.xml`) | `genrank.com/ko-kr/c/{분야키}` |
| `/q/{질문}/` | 질문 하나에 AI별 답변과 출처 | `genrank.com/ko-kr/q/{질문}` |
| `/b/{브랜드}/` | 브랜드가 나온 분야와 질문 | `genrank.com/ko-kr/e/{브랜드}` |
| `/sitemap.xml` · `/robots.txt` | 검색 등록 | — |

## 데이터 갱신과 배포
- `.github/workflows/deploy.yml`: **매주 월요일 10:00(KST, `cron: "0 1 * * 1"`)** GenRank API에서 새 주 데이터를 받아 미리 그리고 GitHub Pages에 배포합니다. 코드만 바뀐 push 때는 API를 다시 부르지 않고 배포된 데이터를 재사용합니다(`scripts/reuse-data.mjs`).
- `.github/workflows/test.yml`: 코드가 올라올 때마다 자동 점검.
- **API 키는 브라우저와 저장소에 들어가지 않습니다.** GitHub Secrets(`GENRANK_API_KEY`)에만 두고 Actions에서만 씁니다.
- 순위는 일주일에 한 번 바뀌므로 응답을 저장해 쓰고, 호출 한도를 넘지 않게 요청 간격을 둡니다. 원자료를 통째로 다시 배포하지 않도록 분야별 상위 출처 8곳·상위 10위·대표 질문 요약만 저장합니다.
- 개발용 데이터가 실수로 배포되면 빌드가 실패하도록 막아 두었습니다.

처음 배포하는 방법: Settings → Secrets and variables → Actions에 `GENRANK_API_KEY` 등록 → Settings → Pages의 Source를 GitHub Actions로 → Actions → '주간 데이터 갱신 및 배포' → Run workflow.

## 파일 구조
```
site/index.html          첫 화면 틀(배포 때 받는 곳·편지 틀·스타일이 채워짐)
site/letter.js           첫 화면 동작: 분야 읽기, 느린 응답·오류 안내, 편지 채우기, 보낸 편지함, 달력 알림
site/letter-core.js      받는 곳 고르기·유형 분류·근거 링크·편지 문장(화면과 미리 그리기 공용)
site/letter.css          첫 화면 스타일
site/todo.js, game.js    분야·질문 페이지의 할 일 체크리스트, 1위 맞히기
site/canon.js            같은 브랜드 다른 표기 맞추기
scripts/fetch-data.mjs   GenRank API → 화면용 요약 JSON
scripts/normalize.mjs    응답 정규화·출처 집계
scripts/insights.mjs     분야·질문 페이지용 집계, GenRank 원본 주소
scripts/prerender.mjs    정적 HTML, sitemap, robots, RSS 생성
scripts/make-sample.mjs  개발용 데이터(배포 금지)
tests/                   자동 점검 31개
```

## 한계와 데이터 이용 원칙
- 분야당 질문 3개 × AI 4~5곳 답변, 분야별 상위 출처 8곳 안에서 견줍니다. 화면의 "YYYY-MM-DD 주간"은 GenRank의 주 시작일입니다.
- 출처 표기: GenRank.com(화면 하단과 측정 주 옆). 지난주 데이터를 이번 주 결과처럼 보이지 않도록 측정 주를 항상 함께 적습니다.
- 순위와 인용 수는 AI 답변을 집계한 값이며, GenRank.com이나 이 서비스가 특정 브랜드를 보증하는 것이 아닙니다.
- 저장소 이름 `sajangnim-ai-report`는 첫 버전 이름에서 왔고, 배포 주소를 지키려고 그대로 둡니다.

## 사용한 AI 도구
- 기획·코드 작성·검토: Claude (Anthropic)

GenRank.com 개발·영상 공모전 2027 출품작 · MIT License
