// 화면 확인용 '예시 데이터'를 만듭니다(실제 GenRank 데이터 아님).
// 브랜드 이름은 모두 지어낸 이름이며, 화면 상단에 '예시 데이터' 배너가 표시됩니다.
// site/data/ 는 .gitignore 에 있어 저장소·배포에 올라가지 않습니다(배포 때는 실제 데이터로 덮어씀).
import { mkdir, writeFile } from "node:fs/promises";
import { normalizeQuestionResults, buildCategoryReport } from "./normalize.mjs";

const OUT = new URL("../site/data/", import.meta.url);
await mkdir(new URL("c/", OUT), { recursive: true });

const MODELS = ["ChatGPT", "Gemini", "Claude", "구글 AI 개요", "네이버 AI 브리핑", "네이버 AI탭"];
const cats = [
  { key: "sample-bakery", name: "카페 및 베이커리 (예시)", brands: ["예시빵공방", "가나다 베이커리", "햇살제과", "모퉁이카페", "구름도넛", "한입케이크", "새벽빵집", "온기커피", "달빛스콘", "초록라떼"] },
  { key: "sample-gukbap", name: "국밥 (예시)", brands: ["예시국밥", "할매가마솥", "장터돼지국밥", "뜨끈한집", "가마솥순대", "옛골국밥", "마루국밥", "든든한끼", "새벽국밥", "한뚝배기"] },
  { key: "sample-hair", name: "미용실 (예시)", brands: ["예시헤어", "가위손살롱", "봄날미용실", "단정헤어", "결헤어", "모던컷", "하루헤어", "빛나는머리", "숲헤어", "오늘헤어"] },
];
const types = [["portal", 0.41], ["community", 0.19], ["directory", 0.14], ["media", 0.1], ["social", 0.08], ["shopping", 0.05], ["reference", 0.03]];
const doms = [["blog.naver.com", "portal"], ["map.naver.com", "directory"], ["cafe.naver.com", "community"], ["instagram.com", "social"], ["tistory.com", "portal"], ["news.example.kr", "media"]];

let seed = 7; const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
const index = [];
for (const c of cats) {
  const rankings = c.brands.map((name, i) => ({ rank: i + 1, prev: i === 0 ? 1 : Math.max(1, i + 1 + Math.round((rnd() - 0.5) * 4)), score: Math.round(100 - i * 7 - rnd() * 4), name }));
  rankings[3].prev = null; // 새로 진입
  const citations = {
    types: types.map(([type, share]) => ({ type, responses: Math.round(share * 500), share })),
    domains: doms.map(([domain, type], i) => ({ domain, type, responses: 120 - i * 15, answers: 300, share: (120 - i * 15) / 300, questions: 12 - i, models: 6 - (i % 3) })),
  };
  const qTexts = [`${c.name.replace(" (예시)", "")} 맛있는 곳 추천해 줘`, `동네에서 평이 좋은 ${c.name.replace(" (예시)", "")} 어디야?`, `처음 가기 좋은 ${c.name.replace(" (예시)", "")} 알려 줘`];
  const questions = qTexts.map((text, qi) => {
    const responses = MODELS.map((m, mi) => ({ model: m, brands: [0, 1, 2, 3, 4].map((k) => c.brands[(k + mi * (qi + 1)) % 6]).filter((v, i, a) => a.indexOf(v) === i), sources: [doms[mi % doms.length][0]] }));
    return normalizeQuestionResults({ responses }, { slug: `${c.key}-q${qi}`, text });
  });
  const report = buildCategoryReport({ category: c, rankings, citations, questions, week_start: "2026-12-13" });
  await writeFile(new URL(`c/${c.key}.json`, OUT), JSON.stringify(report));
  index.push({ key: c.key, name: c.name, top1: rankings[0].name, agreement: report.agreement?.score, topSourceType: "portal" });
}
await writeFile(new URL("index.json", OUT), JSON.stringify({ meta: { week_start: "2026-12-13", methodology_version: "예시", generated_at: new Date().toISOString(), sample: true, source: "GenRank.com" }, categories: index }));
console.log("예시 데이터 생성 완료 (실제 데이터 아님)");
