// '이번 주 발견' — GenRank 순위(지수)와 AI별 실제 답변을 맞대어, 순위표만 봐서는 알 수 없는 사실을 찾습니다.
// (모두 저장된 API 응답에서 규칙으로 계산합니다. AI가 지어낸 문장이 아닙니다.)
import { canonBrand } from "../site/canon.js";

// GenRank 원본 페이지 주소 (브랜드 슬러그가 응답에 있으면 그것을, 없으면 이름을 인코딩)
export const GR = "https://www.genrank.com/ko-kr";
export const grCategory = (key) => `${GR}/c/${encodeURIComponent(key)}`;
export const grQuestion = (slug) => `${GR}/q/${encodeURIComponent(slug)}`;
export const grBrand = (r) => `${GR}/e/${encodeURIComponent(r?.slug || r?.name || r)}`;

// 우리 사이트의 브랜드 주소용 슬러그(같은 브랜드의 다른 표기는 한 페이지로)
export function brandSlug(name) {
  return canonBrand(name).replace(/[\/\\?#%&<>"'|*:]/g, "-").slice(0, 60) || "brand";
}

// 한 분야 보고서에서 발견을 계산합니다.
export function findings(report) {
  const qs = report.questions || [];
  const rankings = report.rankings || [];
  const rankByCanon = new Map();
  for (const r of rankings) { const k = canonBrand(r.name); if (!rankByCanon.has(k)) rankByCanon.set(k, r); }

  // AI별로 상위 3개 안에 꼽은 브랜드 → 어떤 AI가 꼽았나
  const byBrand = new Map(); // canon -> { name, models:Set, questions:Set }
  const allModels = new Set();
  for (const q of qs) for (const m of q.models || []) {
    allModels.add(m.model);
    for (const b of (m.brands || []).slice(0, 3)) {
      const k = canonBrand(b);
      const cur = byBrand.get(k) || { name: b, models: new Set(), questions: new Set() };
      cur.models.add(m.model); cur.questions.add(q.text);
      byBrand.set(k, cur);
    }
  }

  // ① 숨은 후보: AI 두 곳 이상이 상위 3위 안에 꼽았는데 GenRank 이번 주 Top 10에는 없는 브랜드
  const hidden = [...byBrand.entries()]
    .filter(([k, v]) => !rankByCanon.has(k) && v.models.size >= 2)
    .sort((a, b) => b[1].models.size - a[1].models.size)
    .slice(0, 3)
    .map(([k, v]) => ({ name: v.name, slug: brandSlug(v.name), models: [...v.models] }));

  // ② 순위와 답변의 엇갈림: Top 5인데 이번 주 질문 답변 표본(상위 3)에서는 어느 AI도 꼽지 않은 브랜드
  const quiet = qs.length ? rankings.filter((r) => r.rank <= 5 && !byBrand.has(canonBrand(r.name))).slice(0, 3)
    .map((r) => ({ name: r.name, rank: r.rank, slug: brandSlug(r.name) })) : [];

  // ③ 한 AI만 아는 브랜드: 오직 한 곳의 AI만 상위 3위 안에 꼽은 브랜드 (AI 하나만 보고 판단하면 놓치는 곳)
  const loners = [...byBrand.values()].filter((v) => v.models.size === 1 && allModels.size >= 3)
    .slice(0, 4).map((v) => ({ name: v.name, model: [...v.models][0], slug: brandSlug(v.name) }));

  // ④ 가장 크게 움직인 브랜드(지난주 GenRank 순위 대비)
  const moved = rankings.filter((r) => r.prev !== null && r.prev !== undefined && r.prev !== r.rank)
    .map((r) => ({ name: r.name, rank: r.rank, prev: r.prev, delta: r.prev - r.rank, slug: brandSlug(r.name) }))
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))[0] || null;

  return { hidden, quiet, loners, moved };
}

// 여러 분야에 걸쳐 같은 브랜드를 모읍니다(브랜드 페이지용).
export function brandIndex(reports) {
  const map = new Map(); // slug -> { name, aliases:Set, entries:[] }
  for (const rep of reports) {
    const seen = new Map();
    for (const r of rep.rankings || []) seen.set(canonBrand(r.name), { name: r.name, rank: r.rank, prev: r.prev, slug: r.slug || null });
    for (const [b, models] of Object.entries(rep.mentioned || {})) {
      const k = canonBrand(b);
      const cur = seen.get(k) || { name: b, rank: null };
      cur.models = [...new Set([...(cur.models || []), ...models])];
      cur.aliases = [...new Set([...(cur.aliases || []), b])];
      seen.set(k, cur);
    }
    for (const [k, v] of seen) {
      const slug = brandSlug(v.name);
      const cur = map.get(slug) || { name: v.name, aliases: new Set(), entries: [] };
      (v.aliases || [v.name]).forEach((a) => cur.aliases.add(a));
      cur.entries.push({ key: rep.key, category: rep.name, rank: v.rank, prev: v.prev ?? null, models: v.models || [], grSlug: v.slug || null });
      if (v.rank && (!cur.bestRank || v.rank < cur.bestRank)) { cur.bestRank = v.rank; cur.name = v.name; }
      map.set(slug, cur);
    }
  }
  return map;
}

// 주간 게임 '이번 주 AI는 누구를 1위로 꼽았을까?' 한 판(질문 하나)을 만듭니다.
// 정답 = AI 여러 곳 중 가장 많은 곳이 답변 1위로 꼽은 브랜드(같은 수면 함께 정답, 표기만 다른 같은 브랜드는 하나로 셈).
// 보기 = 정답 + 그 질문에서 AI가 상위 3위 안에 꼽은 다른 브랜드(부족하면 분야 순위에서 채움), 가나다순으로 섞음.
export function gameRound(q, rankings = [], n = 4) {
  const models = (q?.models || []).filter((m) => m.brands?.length);
  if (models.length < 3) return null;
  const stat = new Map(); // canon -> { name, firsts, top3, by:[] }
  for (const m of models) m.brands.slice(0, 3).forEach((b, i) => {
    const k = canonBrand(b);
    const cur = stat.get(k) || { name: b, firsts: 0, top3: 0, by: [] };
    cur.top3++; if (i === 0) { cur.firsts++; cur.by.push(m.model); }
    stat.set(k, cur);
  });
  const sorted = [...stat.entries()].sort((a, b) => b[1].firsts - a[1].firsts || b[1].top3 - a[1].top3);
  const best = sorted[0][1].firsts;
  const answer = sorted.filter(([, v]) => v.firsts === best).map(([k]) => k);
  const pool = sorted.map(([k, v]) => ({ key: k, name: v.name }));
  for (const r of rankings) { const k = canonBrand(r.name); if (!pool.some((p) => p.key === k)) pool.push({ key: k, name: r.name }); }
  const choices = pool.slice(0, Math.max(n, answer.length)).sort((a, b) => a.name.localeCompare(b.name, "ko"));
  return {
    slug: q.slug, text: q.text, agreement: q.agreement ?? null,
    choices: choices.map((c) => ({ key: c.key, name: c.name, slug: brandSlug(c.name) })),
    answer, firsts: best, total: models.length,
    picks: models.map((m) => ({ model: m.model, first: m.brands[0], key: canonBrand(m.brands[0]) })),
  };
}
