import { test } from "node:test";
import assert from "node:assert/strict";
import { addresses, buildLetter, firstPick, kindOf, quietReaders } from "../site/letter-core.js";

const rep = { key: "services-education", name: "교육 서비스", week_start: "2026-12-20",
  citations: { domains: [
    { domain: "blog.naver.com", type: "portal", responses: 205, questions: 91, models: 3 },
    { domain: "genrank.com", type: "other", responses: 65, questions: 55, models: 2 },
    { domain: "class.test", type: "directory", responses: 22, questions: 15, models: 5 },
    { domain: "unknown.test", type: "other", responses: 9, questions: 4, models: 6 },
  ] },
  questions: [{ slug: "q1", text: "학원 추천해 줘", models: [{ model: "Gemini", brands: [], sources: ["class.test"] }] }] };

test("받는 곳: AI 수가 많은 순서, GenRank 자신은 제외", () => {
  assert.deepEqual(addresses(rep).map((a) => a.domain), ["unknown.test", "class.test", "blog.naver.com"]);
});
test("처음 받는 곳은 바로 문의할 수 있는 곳, 근거 질문이 붙음", () => {
  const a = firstPick(addresses(rep));
  assert.equal(a.domain, "class.test");
  assert.deepEqual(a.cited, [{ slug: "q1", text: "학원 추천해 줘", by: ["Gemini"] }]);
});
test("유형을 모르는 사이트는 확인부터, 비슷한 이름의 다른 주소는 구분", () => {
  assert.equal(kindOf({ domain: "unknown.test", type: "other" }), "check");
  assert.equal(kindOf({ domain: "m.blog.naver.com", type: "other" }), "post");
  assert.equal(kindOf({ domain: "notyoutube.com", type: "other" }), "check");
});
test("편지에 넣은 사실과 측정 근거가 그대로 들어감", () => {
  const a = firstPick(addresses(rep));
  const l = buildLetter({ kind: "listing", a, category: rep.name, week: "2026-12-20", question: "q", brand: "우리학원", fact: "월 12만 원", proof: "https://a.test" });
  for (const s of ["우리학원", "월 12만 원", "https://a.test", "22건", "AI 5곳", "2026-12-20"]) assert.ok(l.body.includes(s), s);
});
test("건수 1위보다 더 여러 AI가 읽은 사이트를 찾음", () => {
  assert.deepEqual(quietReaders([rep]).rows.map((r) => r.d.domain), ["unknown.test", "class.test"]);
});
