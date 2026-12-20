# 사장님 AI 성적표

> 손님은 이제 검색 대신 AI한테 물어보고 고릅니다. 이번 주 AI는 우리 분야에서 **어떤 브랜드를** 추천했을까요?

소상공인과 작은 브랜드 담당자가 **분야 하나만 고르면**, ChatGPT·Gemini·Claude·구글·네이버 AI가 이번 주 그 분야에서 어떤 브랜드를 추천했는지, AI끼리 답이 얼마나 다른지, AI가 어디서 정보를 가져오는지, 그래서 **이번 주에 무엇을 하면 좋은지**를 한 화면으로 보여 주는 웹 서비스입니다. 데이터는 [GenRank.com](https://www.genrank.com/ko-kr) API를 씁니다.

## 왜 만들었나 (문제와 사용자)
- **누가**: 마케팅 담당자를 따로 둘 수 없는 소상공인·1인 브랜드·작은 회사의 대표
- **언제**: 매주 월요일, 이번 주 홍보할 곳을 정하기 전 1분
- **왜**: 손님은 검색창 대신 AI에게 "다이어트 앱 추천해 줘", "좋은 사료 알려 줘"라고 묻습니다. 그런데 대표는 **AI가 우리 분야를 어떻게 답하는지, 그 답이 어디서 오는지** 알 방법이 없습니다. 광고 대행사 리포트는 비싸고 어렵습니다.
- 이 서비스는 GenRank.com의 주간 데이터를 '성적표' 한 장으로 바꿔, 무엇을 고쳐야 하는지까지 알려 줍니다.

## 화면 구성
| # | 기능 | 쓰는 GenRank 데이터 |
|---|---|---|
| 1 | 이번 주 AI 추천 Top 10 + 지난주 대비 ▲▼·NEW | `/categories/{key}/rankings` (`rank`, `previous_rank`, `score`) |
| 2 | 우리 브랜드 이름 찾기 — 이번 주 답변 표본에 등장했는지, 몇 곳 AI가 언급했는지 | 순위 + `/questions/{slug}/results` 의 답변별 언급 브랜드 |
| 3 | **AI 어전회의** — 같은 질문에 AI별로 추천한 브랜드를 나란히, **AI 합의도**(상위 3개 브랜드 자카드 유사도 평균, 0~100) | `/categories/{key}/questions`, `/questions/{slug}/results` |
| 4 | AI는 어디서 정보를 가져올까 — 출처 유형 9가지 비중, 가장 많이 인용된 도메인(답변 대비 인용 비율 = `responses / answers`) | `/categories/{key}/citations` |
| 5 | 이번 주 사장님 할 일 3가지 — 위 수치에서 규칙으로 계산한 제안(AI 생성 문장 아님) | 1·3·4의 집계 |

모든 화면에 **"출처: GenRank.com"**과 **데이터 기준 주차**, 방법론 버전을 표시합니다.

## 구조
```
scripts/fetch-data.mjs   GenRank API → 화면용 요약 JSON (주 1회, GitHub Actions에서 실행)
scripts/normalize.mjs    응답 정규화·합의도·출처 집계
scripts/make-sample.mjs  화면 확인용 예시 데이터(지어낸 이름, 배포 금지)
tests/                   데이터 정리 함수 자동 점검(node --test, API 호출 없음)
site/                    정적 웹(HTML·CSS·JS), data/ 의 JSON만 읽음
.github/workflows/deploy.yml  매주 월 10:00(KST) 데이터 갱신 → GitHub Pages 배포 (수동 실행 가능)
.github/workflows/test.yml    코드가 올라올 때마다 자동 점검
```
- **API 키는 브라우저에 절대 들어가지 않습니다.** GenRank API는 CORS가 없고 키를 서버에서만 쓰도록 안내하므로, 키는 GitHub Secrets(`GENRANK_API_KEY`)에만 두고 Actions가 주 1회 데이터를 받아 저장합니다.
- 순위는 일주일에 한 번 바뀌므로 응답을 저장해 쓰고(주최 안내), 호출 한도(분당·일·월)를 넘지 않도록 요청 간격을 둡니다.
- 원자료를 통째로 다시 배포하지 않도록 **업종별 상위 10위·출처 상위 8곳·질문 몇 개의 요약만** 저장합니다(이용약관 준수).
- 예시 데이터가 실수로 배포되면 빌드가 실패하도록 막아 두었습니다.
- 하루 호출 한도에 걸리면 기다리지 않고 멈추며, 이 경우 지난주 화면이 그대로 유지됩니다. 코드만 고쳤을 때는 API를 다시 부르지 않습니다.
- 카테고리는 GenRank 키 앞부분(`services-`, `products-` …)으로 사업체 분야를 우선 고르고, 개념·장소 분야(`concepts-`, `places-` …)는 뺍니다.

## 직접 실행
```bash
# 1) 예시 데이터로 화면만 보기 (키 불필요, 화면에 '예시 데이터' 배너 표시)
npm run sample && npm run serve    # http://localhost:8080

# 점검 (API 호출 없음)
npm test

# 2) 실제 데이터
GENRANK_API_KEY=grk_... npm run fetch && npm run serve
```
선택 환경변수: `CATEGORY_KEYS`(직접 고른 카테고리 키, 쉼표 구분), `MAX_CATEGORIES`(기본 12), `QUESTIONS_PER_CATEGORY`(기본 3). 기본값은 일반 키 한도(하루 100회)에 맞춘 값이고, 개발 트랙 등록 후 한도가 오르면 저장소 Settings → Variables에서 `MAX_CATEGORIES`를 30~40으로 올리세요.

## 배포 (GitHub Pages)
1. 저장소 **Settings → Secrets and variables → Actions → New repository secret**: 이름 `GENRANK_API_KEY`, 값에 발급받은 키
2. **Settings → Pages → Build and deployment → Source: GitHub Actions**
3. **Actions → 주간 데이터 갱신 및 배포 → Run workflow** (이후 매주 월요일 자동 갱신. 코드 수정 후 화면에 바로 반영하려면 이 버튼으로 실행)

## 데이터 이용 원칙
- 출처 표기: Source: GenRank.com (화면 하단·각 업종 머리말)
- 순위는 AI 답변에 나온 빈도를 집계한 지수이며, GenRank.com이나 이 서비스가 특정 브랜드나 가게를 보증·추천하는 것이 아닙니다.
- 지난 주 데이터를 이번 주 결과처럼 보이지 않도록 기준 주차를 항상 함께 표시합니다.

## 사용한 AI 도구
- 기획·코드 작성: Claude (Anthropic)

GenRank.com 개발·영상 공모전 2027 출품작 · MIT License
