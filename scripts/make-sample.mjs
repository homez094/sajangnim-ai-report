// 화면 확인용 '예시 데이터'를 만듭니다(실제 GenRank 데이터 아님).
// 브랜드 이름은 모두 지어낸 이름이며, 화면 상단에 '예시 데이터' 배너가 표시됩니다.
// site/data/ 는 .gitignore 에 있어 저장소·배포에 올라가지 않습니다(배포 때는 실제 데이터로 덮어씀).
import { mkdir, writeFile } from "node:fs/promises";
import { normalizeQuestionResults, buildCategoryReport, mergeHistory } from "./normalize.mjs";

const OUT = new URL("../site/data/", import.meta.url);
await mkdir(new URL("c/", OUT), { recursive: true });

const MODELS = ["ChatGPT", "Gemini", "Claude", "구글 AI 개요", "구글 AI 모드"];
const cats = [
  { key: "sample-software-health", name: "건강 및 피트니스 앱 (예시)", q: ["가장 좋은 운동 앱은?", "다이어트에 좋은 식단 앱은?", "초보자용 홈트 앱 추천해 줘"], brands: ["예시핏", "가나다헬스", "하루운동", "모아트레이닝", "숨쉬기코치", "걸음모아", "식단노트", "홈트한판", "스트레칭랩", "잠깨움"] },
  { key: "sample-products-pets", name: "반려동물 용품 (예시)", q: ["강아지 사료 브랜드 추천해 줘", "고양이 모래 뭐가 좋아?", "반려동물 영양제 추천"], brands: ["예시펫", "냥냥키친", "멍멍밥상", "털복숭이랩", "포근모래", "산책한끼", "꼬리살랑", "펫튼튼", "앞발공방", "밥그릇연구소"] },
  { key: "sample-products-beauty", name: "뷰티 및 퍼스널케어 (예시)", q: ["건성 피부 보습크림 추천", "민감성 선크림 뭐가 좋아?", "가성비 클렌저 추천해 줘"], brands: ["예시뷰티", "맑은결", "속촉랩", "하루선", "순한거품", "결고운", "보들연구소", "피부일기", "새벽세안", "촉촉공방"] },
];
const types = [["portal", 0.41], ["community", 0.19], ["directory", 0.14], ["media", 0.1], ["social", 0.08], ["shopping", 0.05], ["reference", 0.03]];
const doms = [["blog.example.kr", "portal"], ["apps.example.com", "directory"], ["community.example.kr", "community"], ["sns.example.com", "social"], ["review.example.kr", "portal"], ["news.example.kr", "media"]];

let seed = 7; const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
const index = [];
for (const c of cats) {
  const rankings = c.brands.map((name, i) => ({ rank: i + 1, prev: i === 0 ? 1 : Math.max(1, i + 1 + Math.round((rnd() - 0.5) * 4)), score: Math.round(100 - i * 7 - rnd() * 4), name }));
  rankings[3].prev = null; // 새로 진입
  const citations = {
    types: types.map(([type, share]) => ({ type, responses: Math.round(share * 500), share })),
    domains: doms.map(([domain, type], i) => ({ domain, type, responses: 120 - i * 15, answers: 300, share: (120 - i * 15) / 300, questions: 12 - i, models: 6 - (i % 3) })),
  };
  const qTexts = c.q;
  const questions = qTexts.map((text, qi) => {
    const responses = MODELS.map((m, mi) => ({ model: m, brands: [0, 1, 2, 3, 4].map((k) => c.brands[(k + mi * (qi + 1)) % 6]).filter((v, i, a) => a.indexOf(v) === i), sources: [doms[mi % doms.length][0]] }));
    return normalizeQuestionResults({ responses }, { slug: `${c.key}-q${qi}`, text });
  });
  const report = buildCategoryReport({ category: c, rankings, citations, questions, week_start: "2026-12-13" });
  // 예시 순위 기록 4주(지어낸 값)
  let hist = [];
  for (const [w, shift] of [["2026-11-22", 2], ["2026-11-29", 1], ["2026-12-06", 0]]) {
    hist = mergeHistory(hist, rankings.map((r, i) => ({ ...r, prev: null, rank: Math.max(1, ((i + shift) % 10) + 1) })), w);
  }
  report.history = mergeHistory(hist, rankings, "2026-12-13");
  // 예시 지난주 출처(지어낸 값): 첫 사이트는 AI 수가 달랐고, 마지막 사이트는 지난주 목록에 없던 것으로
  report.prev_citations = { week: "2026-12-06", domains: citations.domains.slice(0, -1).map((d, i) => ({ domain: d.domain, models: i === 0 ? d.models - 2 : d.models, responses: d.responses })) };
  await writeFile(new URL(`c/${c.key}.json`, OUT), JSON.stringify(report));
  index.push({ key: c.key, name: c.name, top1: rankings[0].name, agreement: report.agreement?.score ?? null, topSourceType: "portal" });
}
await writeFile(new URL("index.json", OUT), JSON.stringify({ meta: { week_start: "2026-12-13", methodology_version: "예시", generated_at: new Date().toISOString(), sample: true, source: "GenRank.com" }, categories: index }));
console.log("예시 데이터 생성 완료 (실제 데이터 아님)");
