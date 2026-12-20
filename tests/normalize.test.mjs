// 데이터 정리 함수 점검: npm test  (API 호출 없음)
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  pickList, normalizeCategory, normalizeRankings, normalizeCitations,
  modelLabel, normalizeQuestionResults, agreementScore, businessPriority, buildCategoryReport,
} from "../scripts/normalize.mjs";

test("pickList: 응답이 감싸여 있어도 목록을 찾는다", () => {
  assert.deepEqual(pickList([1, 2]), [1, 2]);
  assert.deepEqual(pickList({ data: { rankings: [1] } }), [1]);
  assert.deepEqual(pickList(null), []);
});

test("normalizeCategory: key·이름·상위 그룹", () => {
  assert.deepEqual(normalizeCategory({ key: "services-food", name: "음식 배달", parent: { name: "음식" } }),
    { key: "services-food", name: "음식 배달", group: "음식" });
});

test("normalizeRankings: 순위 정렬, 지난주 순위 없으면 null", () => {
  const r = normalizeRankings({ data: [
    { rank: 2, previous_rank: 1, score: 8, entity: { name: "B" } },
    { rank: 1, score: 10, entity: { name: "A" } },
  ] });
  assert.equal(r[0].name, "A");
  assert.equal(r[0].prev, null);
  assert.equal(r[1].prev, 1);
});

test("normalizeCitations: 유형 비중 합 1, 인용 비율 = responses / answers", () => {
  const c = normalizeCitations({ data: [
    { domain: "a.com", type: "portal", responses: 30, answers: 100 },
    { domain: "b.com", type: "social", responses: 10, answers: 100 },
    { domain: "c.com", type: "이상한값", responses: 10, answers: 0 },
  ] });
  const sum = c.types.reduce((s, t) => s + t.share, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9);
  assert.equal(c.domains[0].share, 0.3);
  assert.equal(c.domains.find((d) => d.domain === "c.com").type, "other");
  assert.equal(c.domains.find((d) => d.domain === "c.com").share, null);
});

test("modelLabel: 실제 GenRank 모델 이름을 한국어 이름으로", () => {
  assert.equal(modelLabel("serpapi/google-ai-overview"), "구글 AI 개요");
  assert.equal(modelLabel("google-ai-mode"), "구글 AI 모드");
  assert.equal(modelLabel("chatgpt"), "ChatGPT");
  assert.equal(modelLabel({ name: "Claude" }), "Claude");
});

test("agreementScore: 같으면 100, 전혀 다르면 0, AI 1곳이면 계산 안 함", () => {
  assert.equal(agreementScore([{ brands: ["A", "B", "C"] }, { brands: ["A", "B", "C"] }]), 100);
  assert.equal(agreementScore([{ brands: ["A"] }, { brands: ["B"] }]), 0);
  assert.equal(agreementScore([{ brands: ["A"] }]), null);
});

test("normalizeQuestionResults: 같은 AI의 답변을 합치고 브랜드 중복 제거", () => {
  const q = normalizeQuestionResults({ responses: [
    { model: "chatgpt", brands: [{ name: "A" }, "B"] },
    { model: "chatgpt", brands: ["A", "C"] },
    { model: "gemini", brands: ["A"] },
    { model: "claude", brands: [] },
  ] }, { slug: "q1", text: "질문" });
  assert.equal(q.models.length, 2); // 브랜드 없는 AI는 제외
  assert.deepEqual(q.models[0].brands, ["A", "B", "C"]);
});

test("businessPriority: 사업체 분야 우선, 개념·장소 분야 제외", () => {
  assert.ok(businessPriority({ key: "services-food" }) > businessPriority({ key: "software-health" }));
  assert.equal(businessPriority({ key: "concepts-education" }), -1);
  assert.equal(businessPriority({ key: "places-travel" }), -1);
});

test("buildCategoryReport: 합의도 평균과 브랜드 찾기 목록", () => {
  const questions = [normalizeQuestionResults({ responses: [{ model: "chatgpt", brands: ["A"] }, { model: "gemini", brands: ["A"] }] }, { slug: "q" })];
  const rep = buildCategoryReport({ category: { key: "k", name: "분야" }, rankings: [{ rank: 1, name: "Z" }], citations: { types: [], domains: [] }, questions, week_start: "2026-12-20" });
  assert.equal(rep.agreement.score, 100);
  assert.deepEqual(rep.mentioned.A.sort(), ["ChatGPT", "Gemini"]);
  assert.deepEqual(rep.mentioned.Z, []);
});
