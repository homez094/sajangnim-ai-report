import { test } from "node:test";
import assert from "node:assert/strict";
import { addresses, buildLetter, evidence, firstPick, kindOf, ownSites, quietReaders, whereText } from "../site/letter-core.js";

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
test("직접 열어 보고 분류한 사이트는 확인 없이 알맞은 글로, 하위 주소도 같게", () => {
  assert.equal(kindOf({ domain: "rentre.kr", type: "other" }), "listing");
  assert.equal(kindOf({ domain: "www.tourtoctoc.com", type: "other" }), "press");
  assert.equal(kindOf({ domain: "magazine.fourpaws.co.kr", type: "other" }), "own");
  assert.equal(kindOf({ domain: "notrentre.kr", type: "other" }), "check");
  const r = { ...rep, citations: { domains: [{ domain: "rentre.kr", type: "other", responses: 5, questions: 3, models: 3 }] } };
  assert.equal(addresses(r)[0].about, "가전 렌탈·인터넷 견적 비교 플랫폼");
});
test("다른 업체 홈페이지는 편지를 보내라고 하지 않고 우리 쪽에 올리라고 안내", () => {
  assert.match(whereText("own"), /편지를 보내지 않습니다/);
  assert.match(whereText("listing"), /문의·제보 메일/);
});
test("누구나 고치는 위키는 '모르는 곳'이 아니라, 홍보 수정 대신 우리 채널에 답을 올리고 틀린 사실은 토론 페이지에 알리라고 안내", async () => {
  const { doneLabel, homeName } = await import("../site/letter-core.js");
  assert.equal(kindOf({ domain: "namu.wiki", type: "other" }), "wiki");
  assert.equal(kindOf({ domain: "ko.wikipedia.org", type: "other" }), "wiki");
  assert.match(whereText("wiki"), /직접 고치지 말고 토론 페이지/);
  assert.equal(doneLabel("wiki"), "올렸어요");
  assert.equal(homeName("wiki", "namu.wiki"), "우리 블로그·홈페이지");
  assert.equal(homeName("listing", "rentre.kr"), "rentre.kr");
});

test("받는 곳마다 그 사이트를 출처로 쓴 GenRank.com 질문 원본, 없으면 분야 원본", () => {
  const [unknown, cls] = addresses(rep);
  assert.equal(evidence(rep, cls).href, "https://www.genrank.com/ko-kr/q/q1");
  assert.ok(evidence(rep, cls).text.includes("학원 추천해 줘"));
  assert.equal(evidence(rep, unknown).href, "https://www.genrank.com/ko-kr/c/services-education");
});

test("수집 실패나 오래된 자료는 첫 화면에 알리고, 제때 받은 자료는 조용히", async () => {
  const { freshNote, doneLabel } = await import("../site/letter-core.js");
  assert.equal(freshNote({ week: "2026-12-20", today: "2026-12-26" }), "");
  assert.equal(freshNote({ week: "2026-12-20", today: "2027-01-03" }), "");
  assert.match(freshNote({ week: "2026-12-20", today: "2027-01-04" }), /15일이 지났습니다/);
  assert.match(freshNote({ week: "2026-12-20", stale: true, today: "2026-12-28" }), /이번 주 자료를 받지 못해 2026-12-20 주간/);
  assert.equal(freshNote({ week: "", today: "2026-12-26" }), "");
  assert.equal(doneLabel("own"), "올렸어요");
  assert.equal(doneLabel("listing"), "보냈어요");
});
test("업체가 직접 운영하는 출처 사이트를 세고, 인용 1위보다 더 여러 AI가 읽었는지 표시", () => {
  const r = { ...rep, citations: { domains: [...rep.citations.domains, { domain: "wayopet.com", type: "other", responses: 20, questions: 9, models: 5 }, { domain: "coway.com", type: "other", responses: 4, questions: 2, models: 1 }] } };
  const o = ownSites([r]);
  assert.equal(o.total, 5);
  assert.deepEqual(o.rows.map((x) => [x.a.domain, x.beat]), [["wayopet.com", true], ["coway.com", false]]);
  assert.equal(o.cats, 1); assert.equal(o.beat, 1);
  assert.equal(ownSites([rep]).rows.length, 0);
});

test("지난주 출처 목록과 견줘 새로 들어온 받는 곳과 AI 수 변화를 알림", async () => {
  const { weekChange, newsLine } = await import("../site/letter-core.js");
  const r = { citations: { domains: [{ domain: "a.kr", models: 4, responses: 3 }, { domain: "b.kr", models: 2, responses: 9 }, { domain: "c.kr", models: 3, responses: 2 }] },
    prev_citations: { week: "2026-12-20", domains: [{ domain: "a.kr", models: 2, responses: 1 }, { domain: "c.kr", models: 3, responses: 5 }] } };
  const l = r.citations.domains;
  assert.deepEqual(weekChange(r, l[0]), { up: true, text: "지난주 AI 2곳" });
  assert.equal(weekChange(r, l[1]).fresh, true);
  assert.equal(weekChange(r, l[2]), null);
  assert.match(newsLine(r, l), /3곳 가운데 1곳은 지난주\(2026-12-20 주간\) 출처 목록에 없던 곳.*1곳은 지난주보다 더 여러 AI/);
  assert.equal(newsLine({ citations: r.citations }, l), "");
  assert.equal(weekChange({}, l[0]), null);
});

test("다시 열었을 때 지난 주에 보낸 곳이 이번 측정에서 어떻게 됐는지 한 줄로 알림", async () => {
  const { backLine } = await import("../site/letter-core.js");
  const reps = { a: { week_start: "2026-12-27", citations: { domains: [{ domain: "x.kr", models: 5 }, { domain: "y.kr", models: 3 }] } } };
  const old = [{ key: "a", source: "x.kr", week: "2026-12-20", models: 3 }, { key: "a", source: "y.kr", week: "2026-12-20", models: 3, state: "답장 받음" }, { key: "a", source: "z.kr", week: "2026-12-20", models: 2 }, { key: "a", source: "x.kr", week: "2026-12-20", models: 3 }];
  const t = backLine(old, reps);
  assert.match(t, /보낸 곳 3곳을 2026-12-27 주간 측정과 견줘 보니 1곳은 더 여러 AI가 읽었고, 1곳은 그대로였고, 1곳은 상위 출처에서 빠졌습니다\./);
  assert.match(t, /아직 적지 않은 편지가 2통/);
  assert.match(t, /빠진 곳 대신/);
  assert.equal(backLine([{ key: "a", source: "x.kr", week: "2026-12-27", models: 5 }], reps), "");
  assert.equal(backLine([{ key: "b", source: "x.kr", week: "2026-12-20", models: 5 }], reps), "");
  assert.equal(backLine([], reps), "");
});

test("편지 빈칸 조각: 안 채운 브랜드·사실만 빈칸으로 나누고 채우면 사라짐", async () => {
  const { blankParts, buildLetter, BLANK } = await import("../site/letter-core.js");
  const a = { domain: "x.kr", responses: 3, models: 2 };
  const empty = buildLetter({ kind: "listing", a, category: "분야", week: "2026-12-27", question: "질문" });
  const parts = blankParts(empty.body);
  assert.ok(parts.some((p) => p.blank === "brand") && parts.some((p) => p.blank === "fact"));
  assert.equal(parts.map((p) => p.text).join(""), empty.body);
  const full = buildLetter({ kind: "listing", a, category: "분야", week: "2026-12-27", question: "질문", brand: "우리가게", fact: "월 1만원" });
  assert.ok(blankParts(full.body).every((p) => !p.blank));
  assert.ok(!full.body.includes(BLANK.brand));
});
test("정보 수정 문의에 그 사이트를 출처로 쓴 실제 질문이, 우리 답 글에 기준 날짜가 들어감", async () => {
  const { buildLetter } = await import("../site/letter-core.js");
  const a = { domain: "a.test", responses: 3, models: 2, cited: [{ slug: "q1", text: "학원 추천해 줘", by: ["Gemini", "Claude"] }] };
  const l = buildLetter({ kind: "listing", a, category: "교육", week: "2026-12-27", question: "학원 추천해 줘", brand: "우리학원", fact: "월 12만 원" });
  assert.ok(l.body.includes("“학원 추천해 줘”라는 질문이었고, Gemini, Claude가 답하면서 이곳을 출처로 썼습니다."));
  const none = buildLetter({ kind: "press", a: { ...a, cited: [] }, category: "교육", week: "2026-12-27", question: "교육", brand: "우리학원", fact: "월 12만 원" });
  assert.ok(!none.body.includes("그중 하나는"));
  const own = buildLetter({ kind: "own", a, category: "교육", week: "2026-12-27", question: "학원 추천해 줘", brand: "우리학원", fact: "월 12만 원", date: "2027-01-01" });
  assert.ok(own.body.includes("이 글은 우리학원에서 직접 썼습니다. 2027-01-01 기준 내용이며, 내용이 바뀌면 이 글도 고치겠습니다."));
  assert.ok(!buildLetter({ kind: "own", a, category: "교육", week: "w", question: "q", brand: "b", fact: "f" }).body.includes("기준 내용"));
});
