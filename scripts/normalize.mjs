// API 응답을 화면용 형태로 바꿉니다. 응답 필드 이름이 조금 달라도 동작하도록 넓게 받습니다.
import { canonBrand } from "../site/canon.js";
export { canonBrand };

export function pickList(x, extraKeys = []) {
  if (Array.isArray(x)) return x;
  if (!x || typeof x !== "object") return [];
  const keys = [...extraKeys, "data", "items", "results", "rankings", "entities", "rows", "list"];
  for (const k of keys) {
    if (Array.isArray(x[k])) return x[k];
    if (x[k] && typeof x[k] === "object") {
      const inner = pickList(x[k], extraKeys);
      if (inner.length) return inner;
    }
  }
  return [];
}

const nameOf = (v) => {
  if (!v) return null;
  if (typeof v === "string") return v.trim();
  return (v.name_ko || v.name || v.label || v.title || v.brand || v.entity_name || v.display_name || "").toString().trim() || null;
};

export function normalizeCategory(c) {
  return {
    key: c.key || c.slug || c.id || c.category_key,
    name: nameOf(c) || c.key || c.slug,
    group: nameOf(c.parent) || nameOf(c.domain) || nameOf(c.group) || c.parent_name || null,
  };
}

// 소상공인이 많이 찾을 업종(맛집·카페·미용·학원·병원 등)을 자동으로 고릅니다.
const SMB = ["카페", "베이커리", "빵", "음식", "식당", "맛집", "한식", "중식", "일식", "양식", "분식", "치킨", "피자", "국밥", "고기", "술집", "바", "디저트",
  "미용", "헤어", "네일", "피부", "에스테틱", "뷰티", "필라테스", "요가", "헬스", "피트니스", "학원", "교육", "과외", "병원", "치과", "한의원", "약국", "동물병원",
  "반려", "애견", "꽃", "세탁", "인테리어", "이사", "청소", "부동산", "숙박", "호텔", "펜션", "캠핑", "여행", "스튜디오", "사진", "웨딩", "자동차", "정비", "렌탈", "택배"];
// GenRank 카테고리 키 앞부분(services-, products- …)으로 '사업체' 업종을 우선합니다.
// concepts-·places-·activities-·animals- 같은 개념·장소 카테고리는 가게가 아니므로 뺍니다.
const NON_BUSINESS = /^(concepts|places|activities|animals|people|events|topics)-/;
const PREFIX_ORDER = ["services", "products", "software", "orgs"];
export const businessPriority = (c) => {
  const key = String(c.key || "");
  if (NON_BUSINESS.test(key)) return -1;
  const i = PREFIX_ORDER.indexOf(key.split("-")[0]);
  return i === -1 ? 0 : PREFIX_ORDER.length - i;
};
export const isSmallBusinessCategory = (c) => SMB.some((w) => (c.name || "").includes(w) || (c.group || "").includes(w));

export function normalizeRankings(raw) {
  return pickList(raw, ["rankings"]).map((r, i) => {
    const rank = Number(r.rank ?? r.position ?? i + 1);
    const prev = r.previous_rank ?? r.prev_rank ?? r.last_rank ?? null;
    return {
      rank,
      prev: prev === null || prev === undefined ? null : Number(prev),
      score: r.score !== undefined ? Number(r.score) : null,
      name: nameOf(r.entity) || nameOf(r),
      id: r.entity?.id || r.entity_id || r.id || null,
      slug: r.entity?.slug || r.entity_slug || r.slug || null, // GenRank.com 브랜드 페이지(/ko-kr/e/{slug}) 연결용
      week_start: r.week_start || null,
      methodology_version: r.methodology_version || null,
    };
  }).filter((r) => r.name).sort((a, b) => a.rank - b.rank);
}

export const SOURCE_TYPES = ["portal", "social", "community", "directory", "shopping", "media", "reference", "public", "other"];

// 응답마다 '전체 답변 수' 필드 이름이 다를 수 있어 숫자인 첫 값을 씁니다(배열 등은 건너뜀).
const firstNumber = (...vals) => {
  for (const v of vals) { const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v; if (typeof n === "number" && Number.isFinite(n)) return n; }
  return null;
};
const asRate = (v) => (typeof v === "number" && v >= 0 && v <= 1 ? v : typeof v === "number" && v > 1 && v <= 100 ? v / 100 : null);

export function normalizeCitations(raw) {
  const totalAnswers = firstNumber(raw?.answers, raw?.total_answers, raw?.answer_count, raw?.answers_count, raw?.total,
    raw?.meta?.answers, raw?.meta?.total_answers, raw?.data?.answers, raw?.data?.total_answers, raw?.summary?.answers, raw?.summary?.total_answers);
  const domains = pickList(raw, ["citations", "sources", "domains"]).map((d) => {
    const responses = Number(d.responses ?? d.response_count ?? d.count ?? 0);
    const answers = firstNumber(d.answers, d.answer_count, d.total_answers, d.answers_count, totalAnswers) ?? 0;
    const rate = asRate(firstNumber(d.share, d.rate, d.citation_rate, d.response_rate, d.answer_share));
    return {
      domain: d.domain || d.host || d.source || nameOf(d),
      type: SOURCE_TYPES.includes(d.type) ? d.type : SOURCE_TYPES.includes(d.source_type) ? d.source_type : "other",
      responses,
      answers,
      questions: Number(d.questions ?? d.question_count ?? 0),
      models: Number(d.models ?? d.model_count ?? 0),
      rate,
    };
  }).filter((d) => d.domain);
  domains.sort((a, b) => b.responses - a.responses);
  const total = domains.reduce((s, d) => s + d.responses, 0) || 1;
  const byType = {};
  for (const d of domains) byType[d.type] = (byType[d.type] || 0) + d.responses;
  const types = Object.entries(byType).map(([type, responses]) => ({ type, responses, share: responses / total })).sort((a, b) => b.responses - a.responses);
  return {
    types,
    // 답변 대비 인용 비율은 API 안내대로 responses / answers 로 직접 계산
    domains: domains.slice(0, 8).map(({ rate, ...d }) => ({ ...d, share: d.answers ? d.responses / d.answers : rate })),
  };
}

const MODEL_LABELS = {
  chatgpt: "ChatGPT", openai: "ChatGPT", gpt: "ChatGPT",
  gemini: "Gemini", claude: "Claude", anthropic: "Claude",
  google_ai_overviews: "구글 AI 개요", ai_overviews: "구글 AI 개요", ai_overview: "구글 AI 개요", google_aio: "구글 AI 개요",
  google_ai_mode: "구글 AI 모드", ai_mode: "구글 AI 모드",
  naver: "네이버 AI", naver_ai_briefing: "네이버 AI 브리핑", naver_ai_tab: "네이버 AI탭",
  copilot: "Copilot",
};
export function modelLabel(m) {
  if (!m) return "AI";
  const s = String(typeof m === "object" ? m.label || m.name || m.id || m.key : m);
  const k = s.toLowerCase().replace(/[\s-]+/g, "_");
  for (const [p, label] of Object.entries(MODEL_LABELS)) if (k.includes(p)) return label;
  return s;
}

export function normalizeQuestionResults(raw, q = {}) {
  const responses = pickList(raw, ["responses", "answers"]);
  const byModel = new Map();
  for (const r of responses) {
    const label = modelLabel(r.model ?? r.model_id ?? r.model_key ?? r.engine ?? r.service);
    const brandsRaw = r.brands || r.mentions || r.entities || r.mentioned_entities || r.mentioned_brands || [];
    const brands = (Array.isArray(brandsRaw) ? brandsRaw : []).map(nameOf).filter(Boolean);
    const sourcesRaw = r.sources || r.citations || r.cited_sources || [];
    const sources = (Array.isArray(sourcesRaw) ? sourcesRaw : []).map((s) => (typeof s === "string" ? s : s.domain || s.host || s.url)).filter(Boolean);
    const cur = byModel.get(label) || { model: label, brands: [], sources: [] };
    for (const b of brands) if (!cur.brands.includes(b)) cur.brands.push(b);
    for (const s of sources) if (!cur.sources.includes(s)) cur.sources.push(s);
    byModel.set(label, cur);
  }
  const models = [...byModel.values()].filter((m) => m.brands.length).map((m) => ({ ...m, brands: m.brands.slice(0, 5), sources: m.sources.slice(0, 3) }));
  return {
    slug: q.slug,
    text: q.text || raw?.question?.text || raw?.text || raw?.question || q.slug,
    week_start: raw?.week_start || null,
    models,
    agreement: agreementScore(models),
  };
}

// AI끼리 추천이 얼마나 겹치는지(상위 3개 브랜드 기준, 두 AI씩 짝지은 자카드 유사도의 평균, 0~100)
// 같은 브랜드의 다른 표기(쿠쿠/Cuckoo Electronics 등)는 canonBrand 로 같은 것으로 셉니다.
export function agreementScore(models) {
  const sets = models.map((m) => new Set(m.brands.slice(0, 3).map(canonBrand)));
  if (sets.length < 2) return null;
  let sum = 0, n = 0;
  for (let i = 0; i < sets.length; i++) for (let j = i + 1; j < sets.length; j++) {
    const inter = [...sets[i]].filter((x) => sets[j].has(x)).length;
    const uni = new Set([...sets[i], ...sets[j]]).size || 1;
    sum += inter / uni; n++;
  }
  return Math.round((sum / n) * 100);
}

export function buildCategoryReport({ category, rankings, citations, questions, week_start }) {
  const scores = questions.map((q) => q.agreement).filter((x) => x !== null);
  const agreement = scores.length ? { score: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length), questions: scores.length } : null;
  // 이번 주 AI 답변에 한 번이라도 등장한 브랜드(가게 이름 찾기용)
  const mentioned = {};
  for (const q of questions) for (const m of q.models) for (const b of m.brands) {
    mentioned[b] = mentioned[b] || new Set();
    mentioned[b].add(m.model);
  }
  for (const r of rankings) if (!mentioned[r.name]) mentioned[r.name] = new Set();
  return {
    key: category.key,
    name: category.name,
    group: category.group,
    week_start,
    rankings,
    citations,
    questions,
    agreement,
    mentioned: Object.fromEntries(Object.entries(mentioned).map(([k, v]) => [k, [...v]])),
  };
}

// 주차별 순위 기록을 이어 붙입니다(최근 8주). 지난 배포의 기록 + GenRank의 지난주 순위(previous_rank)로 시작합니다.
const addDays = (iso, days) => { const t = Date.parse(iso); if (Number.isNaN(t)) return null; return new Date(t + days * 86400000).toISOString().slice(0, 10); };
export function mergeHistory(prevHistory, rankings, weekStart, keep = 8) {
  const map = new Map((Array.isArray(prevHistory) ? prevHistory : []).filter((h) => h && h.week && h.ranks).map((h) => [h.week, h.ranks]));
  const week = weekStart ? String(weekStart).slice(0, 10) : null;
  if (week) {
    const lastWeek = addDays(week, -7);
    if (lastWeek && !map.has(lastWeek)) {
      const prev = Object.fromEntries(rankings.filter((r) => r.prev !== null && r.prev !== undefined).map((r) => [r.name, r.prev]));
      if (Object.keys(prev).length) map.set(lastWeek, prev);
    }
    map.set(week, Object.fromEntries(rankings.map((r) => [r.name, r.rank])));
  }
  return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-keep).map(([w, ranks]) => ({ week: w, ranks }));
}

// 저장된 보고서의 합의도를 지금 규칙(브랜드 표기 맞춤)으로 다시 계산합니다(API 재호출 없음).
export function recomputeAgreement(report) {
  for (const q of report.questions || []) q.agreement = agreementScore(q.models || []);
  const scores = (report.questions || []).map((q) => q.agreement).filter((x) => x !== null);
  report.agreement = scores.length ? { score: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length), questions: scores.length } : null;
  return report;
}
