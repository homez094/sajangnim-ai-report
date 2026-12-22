import { test } from "node:test";
import assert from "node:assert/strict";
import { findings, brandIndex, brandSlug, grBrand, grQuestion, grCategory } from "../scripts/insights.mjs";

const rep = {
  key: "services-rental", name: "가전 렌탈",
  rankings: [
    { rank: 1, prev: 1, name: "코웨이" }, { rank: 2, prev: 4, name: "SK매직" }, { rank: 3, prev: 2, name: "쿠쿠" },
    { rank: 4, prev: null, name: "청호나이스" }, { rank: 5, prev: 5, name: "바디프랜드" },
  ],
  questions: [
    { slug: "q1", text: "정수기 렌탈 어디가 좋아?", models: [
      { model: "ChatGPT", brands: ["코웨이", "Cuckoo Electronics", "작은렌탈"] },
      { model: "Gemini", brands: ["Coway", "작은렌탈", "SK매직"] },
      { model: "Claude", brands: ["코웨이", "LG전자", "청호나이스"] },
    ] },
  ],
  mentioned: { "코웨이": ["ChatGPT", "Claude"], "작은렌탈": ["ChatGPT", "Gemini"], "LG전자": ["Claude"] },
};

test("숨은 후보: Top 10 밖인데 AI 두 곳 이상이 꼽은 브랜드", () => {
  const f = findings(rep);
  assert.deepEqual(f.hidden.map((h) => h.name), ["작은렌탈"]);
});
test("순위와 답변의 엇갈림: Top 5인데 답변 상위 3에 없는 브랜드", () => {
  assert.deepEqual(findings(rep).quiet.map((q) => q.name), ["바디프랜드"]);
});
test("한 AI만 아는 브랜드와 가장 크게 움직인 브랜드", () => {
  const f = findings(rep);
  assert.ok(f.loners.some((l) => l.name === "LG전자" && l.model === "Claude"));
  assert.equal(f.moved.name, "SK매직");
});
test("브랜드 페이지는 같은 브랜드 다른 표기를 한 주소로 묶음", () => {
  assert.equal(brandSlug("Cuckoo Electronics"), brandSlug("쿠쿠"));
  const idx = brandIndex([rep]);
  assert.ok(idx.has(brandSlug("코웨이")));
});
test("GenRank.com 원본 주소", () => {
  assert.equal(grCategory("services-rental"), "https://www.genrank.com/ko-kr/c/services-rental");
  assert.equal(grQuestion("q1"), "https://www.genrank.com/ko-kr/q/q1");
  assert.equal(grBrand({ name: "레고" }), "https://www.genrank.com/ko-kr/e/%EB%A0%88%EA%B3%A0");
  assert.equal(grBrand({ slug: "chatgpt-2", name: "ChatGPT" }), "https://www.genrank.com/ko-kr/e/chatgpt-2");
});
