// 저장된 주간 데이터(site/data/)로 모든 페이지를 '미리 그린 HTML'로 만듭니다.
// - 검색엔진·링크 미리보기·스크립트를 실행하지 않는 도구도 실제 순위와 AI 답변을 바로 읽을 수 있게 합니다.
// - 분야(/c/{key}/), 브랜드(/b/{slug}/), 질문(/q/{slug}/)마다 별도 주소, 제목·설명·공유 그림, 원본 GenRank.com 링크를 답니다.
// - sitemap.xml, robots.txt, 분야별 RSS(주간 변화 구독)를 만듭니다.
// 사용: node scripts/prerender.mjs   (GitHub Actions에서 데이터 단계 다음에 실행)
import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { canonBrand } from "../site/canon.js";
import { findings, brandIndex, brandSlug, grCategory, grQuestion, grBrand, GR, gameRound } from "./insights.mjs";

const SITE = new URL("../site/", import.meta.url);
const [OWNER, REPO] = String(process.env.GITHUB_REPOSITORY || "homez094/sajangnim-ai-report").split("/");
const BASE = (process.env.SITE_URL || `https://${OWNER}.github.io/${REPO}/`).replace(/\/?$/, "/");
const REPO_URL = `https://github.com/${OWNER}/${REPO}`;

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pct = (x) => (x === null || x === undefined || Number.isNaN(x) ? "-" : `${Math.round(x * 100)}%`);
const read = async (p) => JSON.parse(await readFile(new URL(p, SITE), "utf8"));

const TYPE = {
  portal: ["포털·블로그", "#16a34a", "공식 블로그나 소개 글에 제품·서비스 이름, 가격, 핵심 특징을 문장으로 최신화해 두세요."],
  community: ["커뮤니티", "#2563eb", "사용자 후기가 쌓이는 커뮤니티에서 우리 제품·서비스 정보가 정확히 보이는지 확인하세요."],
  directory: ["업체·서비스 정보", "#f59e0b", "지도·앱스토어·비교 사이트에 등록된 소개·가격·연락처가 최신인지 점검하세요."],
  media: ["언론", "#dc2626", "소개된 기사가 있다면 공식 소개 페이지에 함께 연결해 두세요."],
  social: ["SNS", "#db2777", "게시글 본문이나 설명란에 제품·서비스 이름과 특징을 글자로 적어 두세요."],
  shopping: ["쇼핑", "#7c3aed", "상세 페이지의 제품 설명을 구체적으로 써 두세요."],
  reference: ["백과·참고", "#0891b2", "정확한 용어와 설명을 쓴 글이 유리할 수 있어요."],
  public: ["공공기관", "#475569", "공공 플랫폼에 등록된 정보가 최신인지 확인하세요."],
  other: ["기타(미분류)", "#a8a29e", ""],
};

function page({ path, title, desc, body, depth, week, jsonld }) {
  const up = "../".repeat(depth);
  const url = BASE + path;
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="우리 브랜드 AI 성적표">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(BASE + "og.png")}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css">
<link rel="stylesheet" href="${up}style.css">
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, "\\u003c")}</script>` : ""}
</head>
<body>
<nav class="crumb wrap"><a href="${up}">우리 브랜드 AI 성적표</a> · <a href="${up}c/">전체 분야</a> · <a href="${up}b/">브랜드 찾기</a></nav>
${body}
<footer class="foot"><div class="wrap">
<p class="source">출처: <a href="${GR}" rel="noopener">GenRank.com</a> · ${esc(week ? `${week} 주간 데이터` : "")}</p>
<p class="muted small">순위는 AI 답변에 나온 빈도를 집계한 GenRank.com 지수이며, GenRank.com이나 이 사이트가 특정 브랜드를 보증·추천하는 것이 아닙니다. 데이터는 매주 월요일 GenRank.com API에서 새로 받습니다.</p>
<p class="muted small">GenRank.com 개발·영상 공모전 2027 출품작 · <a href="${REPO_URL}" rel="noopener">GitHub</a></p>
</div></footer>
<script src="${up}todo.js" type="module"></script>
<script src="${up}game.js" type="module"></script>
</body>
</html>`;
}

const changeBadge = (r, hasPrev) => {
  if (!hasPrev) return "";
  if (r.prev === null || r.prev === undefined) return `<span class="chg new">NEW</span>`;
  const d = r.prev - r.rank;
  return d > 0 ? `<span class="chg up">▲${d}</span>` : d < 0 ? `<span class="chg down">▼${-d}</span>` : `<span class="chg same">유지</span>`;
};

// 주간 게임 한 판: 스크립트 없이도 질문·보기·정답 근거(AI별 1위)가 HTML에 그대로 들어 있고, game.js가 예측→공개→기록·공유를 붙입니다.
function gameHtml(g, rep, up, week, { next = null, rounds = 0, home = false } = {}) {
  const names = g.choices.filter((c) => g.answer.includes(c.key)).map((c) => c.name);
  return `<section class="game" id="game" data-id="${esc(`${week}|${g.slug}`)}" data-week="${esc(week)}" data-answer="${esc(g.answer.join("|"))}" data-rounds="${rounds}" data-q="${esc(g.text)}" data-cat="${esc(rep.name)}" data-share="${esc(BASE + `q/${encodeURIComponent(g.slug)}/`)}" data-answer-name="${esc(names.join(", "))}" data-firsts="${g.firsts}" data-total="${g.total}"${next ? ` data-next="${esc(next)}"` : ""}>
<p class="g-meta"><span>${esc(rep.name)}</span><span>${esc(week)} 주간</span><span>GenRank.com이 AI ${g.total}곳에 던진 실제 질문</span></p>
<${home ? "h2" : "h2"} class="g-q">“${esc(g.text)}”</${home ? "h2" : "h2"}>
<p class="g-ask">AI ${g.total}곳 중 가장 많은 곳이 <b>1위</b>로 꼽은 브랜드는? 답을 보기 전에 골라 보세요.</p>
<ol class="g-choices">${g.choices.map((c, i) => `<li><button type="button" class="g-pick" data-key="${esc(c.key)}" data-name="${esc(c.name)}"><span class="g-n">${"ABCDEF"[i] || i + 1}</span>${esc(c.name)}</button></li>`).join("")}</ol>
<div class="g-result" aria-live="polite"></div>
<details class="g-reveal"><summary>정답과 근거 보기</summary>
<p class="g-ans">정답 <b>${names.map(esc).join(", ")}</b> — AI ${g.total}곳 중 ${g.firsts}곳이 답변 1위로 꼽았어요.</p>
<ul class="g-ai">${g.picks.map((p) => `<li class="${g.answer.includes(p.key) ? "hit" : ""}"><span>${esc(p.model)}</span><b>${esc(p.first)}</b></li>`).join("")}</ul>
<p class="small g-links"><a href="${grQuestion(g.slug)}" rel="noopener">GenRank.com 원본 답변 ↗</a> · <a href="${up}q/${encodeURIComponent(g.slug)}/">AI별 상위 3 비교</a> · <a href="${up}c/${encodeURIComponent(rep.key)}/">${esc(rep.name)} 성적표</a> · <a href="${grCategory(rep.key)}" rel="noopener">GenRank ${esc(rep.name)} 순위 ↗</a></p>
</details>
<div class="g-after" hidden></div>
</section>`;
}

function findingsHtml(f, up, catName) {
  const items = [];
  if (f.hidden.length) items.push(`<li><b>숨은 후보</b> — GenRank 이번 주 Top 10에는 없지만, AI 두 곳 이상이 답변 상위 3위 안에 꼽은 브랜드: ${f.hidden.map((h) => `<a href="${up}b/${encodeURIComponent(h.slug)}/">${esc(h.name)}</a> <small>(${h.models.map(esc).join("·")})</small>`).join(", ")}. 다음 주 순위에 들어올 수 있는 브랜드예요.</li>`);
  if (f.quiet.length) items.push(`<li><b>순위와 답변의 엇갈림</b> — ${f.quiet.map((q) => `<a href="${up}b/${encodeURIComponent(q.slug)}/">${esc(q.name)}</a>(${q.rank}위)`).join(", ")}은(는) 순위 상위권이지만 이번 주 대표 질문 답변에서는 어느 AI도 상위 3위 안에 꼽지 않았어요. 다른 질문에서 점수를 얻은 브랜드입니다.</li>`);
  if (f.loners.length) items.push(`<li><b>한 AI만 아는 브랜드</b> — ${f.loners.map((l) => `<a href="${up}b/${encodeURIComponent(l.slug)}/">${esc(l.name)}</a> <small>(${esc(l.model)}만)</small>`).join(", ")}. AI 한 곳의 답만 보고 판단하면 놓치거나 과대평가하는 곳입니다.</li>`);
  if (f.moved) items.push(`<li><b>가장 크게 움직인 브랜드</b> — <a href="${up}b/${encodeURIComponent(f.moved.slug)}/">${esc(f.moved.name)}</a> 지난주 ${f.moved.prev}위 → 이번 주 ${f.moved.rank}위 (${f.moved.delta > 0 ? "▲" : "▼"}${Math.abs(f.moved.delta)}).</li>`);
  if (!items.length) return `<p class="muted">이번 주 ${esc(catName)}에서는 순위와 AI 답변이 크게 엇갈리지 않았어요.</p>`;
  return `<ul class="find-list">${items.join("")}</ul>`;
}

function todoItems(rep, f) {
  const items = [];
  const types = rep.citations?.types || [];
  const doms = rep.citations?.domains || [];
  const topType = types.find((t) => TYPE[t.type]?.[2]);
  if (doms[0]) items.push({ id: "top-source", html: `AI가 이 분야에서 가장 많이 인용한 <a href="https://${esc(doms[0].domain)}" rel="noopener nofollow">${esc(doms[0].domain)}</a>을(를) 열어 우리 브랜드 소개가 있는지, 정확한지 확인하기 <small>(답변 ${pct(doms[0].share)}에서 인용)</small>` });
  if (topType) items.push({ id: `type-${topType.type}`, html: `인용 출처 중 '${TYPE[topType.type][0]}' 비중이 ${pct(topType.share)}예요. ${TYPE[topType.type][2]}` });
  if (f.hidden[0]) items.push({ id: "hidden", html: `숨은 후보 <b>${esc(f.hidden[0].name)}</b>가 어떤 출처에서 소개되는지 <a href="${grBrand(f.hidden[0])}" rel="noopener">GenRank.com에서 확인</a>하고, 우리 소개 글과 비교하기` });
  const q = (rep.questions || []).slice().sort((a, b) => (a.agreement ?? 101) - (b.agreement ?? 101))[0];
  if (q) items.push({ id: "ask", html: `AI 의견이 가장 갈린 질문 “${esc(q.text)}”을 ChatGPT·Gemini 등에 직접 물어보고 우리 브랜드가 나오는지 적어 두기 <small>(<a href="${grQuestion(q.slug)}" rel="noopener">GenRank 원본 답변</a>)</small>` });
  return items.slice(0, 4);
}

function categoryPage(rep, meta) {
  const up = "../../";
  const week = rep.week_start || meta.week_start;
  const f = findings(rep);
  const hasPrev = (rep.rankings || []).some((r) => r.prev !== null && r.prev !== undefined);
  const max = Math.max(...rep.rankings.map((r) => r.score || 0), 1);
  const top = rep.rankings.slice(0, 3).map((r) => r.name).join(", ");
  const ranks = rep.rankings.map((r) => `<li><span class="rk">${r.rank}</span><div><div class="nm"><a href="${up}b/${encodeURIComponent(brandSlug(r.name))}/">${esc(r.name)}</a> <a class="gr" href="${grBrand(r)}" rel="noopener" title="GenRank.com 원본">GenRank ↗</a></div>${r.score !== null ? `<div class="bar"><i style="width:${Math.max(4, (r.score / max) * 100)}%"></i></div>` : ""}</div>${changeBadge(r, hasPrev)}</li>`).join("");
  const courts = (rep.questions || []).map((q) => {
    const count = {};
    for (const m of q.models) for (const k of new Set(m.brands.slice(0, 3).map(canonBrand))) count[k] = (count[k] || 0) + 1;
    return `<div class="qblock" id="q-${esc(q.slug)}"><p class="q-text">“${esc(q.text)}” <small>AI 합의도 ${q.agreement ?? "-"}점 · <a href="${up}q/${encodeURIComponent(q.slug)}/">이 질문만 보기</a> · <a href="${grQuestion(q.slug)}" rel="noopener">GenRank 원본 답변 ↗</a></small></p><div class="court">${q.models.map((m) => `<div class="minister"><div class="who">${esc(m.model)} 신하</div><ol>${m.brands.slice(0, 3).map((b) => { const c = count[canonBrand(b)] || 0; return `<li class="${c >= 2 ? "common" : ""}">${esc(b)}${c === q.models.length && q.models.length >= 3 ? ` <span class="tag all">만장일치</span>` : ""}</li>`; }).join("")}</ol></div>`).join("")}</div></div>`;
  }).join("") || `<p class="muted">이번 주 이 분야의 AI별 답변 표본이 없습니다.</p>`;
  const types = rep.citations?.types || [];
  const sources = types.length ? `<div class="type-bar">${types.map((t) => `<span style="width:${t.share * 100}%;background:${TYPE[t.type]?.[1] || "#999"}" title="${esc(TYPE[t.type]?.[0] || t.type)} ${pct(t.share)}"></span>`).join("")}</div><ul class="legend">${types.map((t) => `<li><i style="background:${TYPE[t.type]?.[1] || "#999"}"></i>${esc(TYPE[t.type]?.[0] || t.type)} ${pct(t.share)}</li>`).join("")}</ul><h4>가장 많이 인용된 곳</h4><ol class="domain-list">${(rep.citations.domains || []).slice(0, 6).map((d) => `<li><a href="https://${esc(d.domain)}" rel="noopener nofollow">${esc(d.domain)}</a> <small>${esc(TYPE[d.type]?.[0] || "")}${d.share !== null && d.share !== undefined ? ` · 답변 ${pct(d.share)}에서 인용` : ` · AI 답변 ${d.responses}건에서 인용`}</small></li>`).join("")}</ol><p class="muted small"><a href="${grCategory(rep.key)}" rel="noopener">GenRank.com에서 이 분야 출처 원본 보기 ↗</a></p>` : `<p class="muted">이번 주 출처 자료가 없습니다.</p>`;
  const todos = todoItems(rep, f);
  const body = `
<header class="hero sub"><div class="wrap">
<p class="eyebrow">${esc(week)} 주간 · AI 합의도 ${rep.agreement?.score ?? "-"}점</p>
<h1>${esc(rep.name)} <span>AI 성적표</span></h1>
<p class="lead">이번 주 AI 추천 1~3위: <b>${esc(top)}</b></p>
<p class="actions"><a class="btn" href="${grCategory(rep.key)}" rel="noopener">GenRank.com 원본 순위 ↗</a> <a class="btn ghost" href="weekly.ics" download>매주 월요일 알림(캘린더)</a> <a class="btn ghost" href="feed.xml">RSS</a> <button class="btn ghost" type="button" data-copy="${esc(BASE + `c/${rep.key}/`)}">이 성적표 주소 복사</button></p>
</div></header>
<main class="wrap">
<article class="card"><h2 class="h3"><span class="num">1</span> 이번 주 AI 추천 Top 10</h2><p class="hint">GenRank.com이 여러 AI에 이 분야 질문을 던졌을 때 답변에 자주, 앞쪽에 나온 순서. 이름을 누르면 그 브랜드가 다른 분야에선 몇 위인지 볼 수 있어요.</p><ol class="rank-list">${ranks}</ol><p class="muted small">${hasPrev ? "오른쪽 표시 = GenRank 지난주 순위 대비 변화" : "지난주 대비 변화는 다음 주 수집부터 보여요"} · 측정 주 ${esc(week)} · 출처: GenRank.com</p></article>
<article class="card find"><h2 class="h3"><span class="num">2</span> 이번 주 발견 — 순위표만 봐서는 모르는 것</h2><p class="hint">GenRank 순위(지수)와 AI별 실제 답변을 맞대어 계산했어요.</p>${findingsHtml(f, up, rep.name)}</article>
<article class="card"><h2 class="h3"><span class="num">3</span> AI 어전회의 — 같은 질문, AI마다 다른 답</h2><p class="hint">굵은 주황 = 두 곳 이상의 AI가 함께 추천 · 만장일치 = 모든 AI가 상위 3위 안에 꼽음 (표기만 다른 같은 브랜드는 같은 것으로 셈). 분야 합의도 ${rep.agreement?.score ?? "-"}점.</p>${courts}</article>
<article class="card"><h2 class="h3"><span class="num">4</span> AI는 어디서 정보를 가져올까</h2><p class="hint">이 분야 AI 답변이 인용한 사이트 유형 비중(GenRank 분류).</p>${sources}</article>
<article class="card todo"><h2 class="h3"><span class="num">5</span> 이번 주 할 일 체크리스트</h2><p class="hint">체크하면 이 브라우저에 저장돼요. 다음 주 월요일 새 데이터가 나오면 다시 확인하세요.</p><ul class="checks" data-week="${esc(week)}" data-cat="${esc(rep.key)}">${todos.map((t) => `<li><label><input type="checkbox" data-id="${esc(t.id)}"> <span>${t.html}</span></label></li>`).join("")}</ul><p class="hint">위 데이터에서 규칙으로 계산한 제안이며, 순위 상승을 보장하지 않습니다.</p></article>
<article class="card" id="mybrand"><h2 class="h3"><span class="num">6</span> 내 브랜드로 이어서 하기</h2><p class="hint">우리 브랜드 이름을 넣으면 이 분야 순위와 AI 답변에서의 위치를 보여 주고, GenRank.com이 AI에 던진 질문을 ChatGPT·Claude·Perplexity에 바로 물어 결과를 기록할 수 있어요. 질문에 답하는 소개 글 뼈대도 만들어 드려요. 브랜드 이름은 이 브라우저에만 저장되고, 다음에 첫 화면에서 지난번과 비교해 보여 줘요.</p>
<form class="find-box"><input name="brand" list="brands-${esc(rep.key)}" placeholder="우리 브랜드·서비스 이름 (예: ${esc(rep.rankings[3]?.name || rep.rankings[0]?.name || "")})" autocomplete="off"><datalist id="brands-${esc(rep.key)}">${rep.rankings.map((r) => `<option value="${esc(r.name)}">`).join("")}</datalist><button type="submit" class="btn">진단하기</button></form>
<div class="my-out" aria-live="polite"></div>
<noscript><p class="muted small">이 기능은 브라우저 스크립트가 필요해요. 위 1~5번 내용은 스크립트 없이도 모두 보입니다.</p></noscript></article>
</main>
<script type="application/json" id="cat-data">${JSON.stringify({ key: rep.key, name: rep.name, week, rankings: rep.rankings.map((r) => ({ name: r.name, rank: r.rank, prev: r.prev ?? null })), questions: (rep.questions || []).map((q) => ({ text: q.text, slug: q.slug, models: q.models.map((m) => ({ model: m.model, brands: m.brands.slice(0, 3) })) })), domains: (rep.citations?.domains || []).slice(0, 5).map((d) => d.domain) }).replace(/</g, "\\u003c")}</script>`;
  return page({
    path: `c/${rep.key}/`, depth: 2, week,
    title: `${rep.name} AI 추천 순위 ${week} — 1위 ${rep.rankings[0]?.name || ""} | 우리 브랜드 AI 성적표`,
    desc: `${week} 주간 ${rep.name} 분야에서 ChatGPT·Gemini·Claude·구글 AI가 추천한 브랜드 Top 10(1위 ${top}), AI별 답변 비교, 인용 출처와 이번 주 할 일. 출처: GenRank.com`,
    body,
    jsonld: { "@context": "https://schema.org", "@type": "ItemList", name: `${rep.name} AI 추천 순위 (${week})`, itemListElement: rep.rankings.map((r) => ({ "@type": "ListItem", position: r.rank, name: r.name, url: grBrand(r) })) },
  });
}

function questionPage(rep, q, meta, next = null, rounds = 0) {
  const up = "../../";
  const g = gameRound(q, rep.rankings);
  const week = q.week_start || rep.week_start || meta.week_start;
  const count = {};
  for (const m of q.models) for (const k of new Set(m.brands.slice(0, 3).map(canonBrand))) count[k] = (count[k] || 0) + 1;
  const tally = Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const nameOfCanon = (k) => { for (const m of q.models) for (const b of m.brands) if (canonBrand(b) === k) return b; return k; };
  const body = `<header class="hero sub"><div class="wrap"><p class="eyebrow">${esc(rep.name)} · ${esc(week)} 주간</p><h1 class="qh">“${esc(q.text)}”</h1><p class="lead">AI ${q.models.length}곳의 답 · 합의도 <b>${q.agreement ?? "-"}점</b></p><p class="actions"><a class="btn" href="${grQuestion(q.slug)}" rel="noopener">GenRank.com 원본 답변 ↗</a> <a class="btn ghost" href="${up}c/${encodeURIComponent(rep.key)}/">${esc(rep.name)} 성적표로</a></p></div></header>
<main class="wrap">${g ? `<div class="card game-card">${gameHtml(g, rep, up, week, { next, rounds })}</div>` : ""}<div class="after-game"><article class="card"><h2 class="h3">AI가 함께 꼽은 브랜드</h2><ol class="domain-list">${tally.map(([k, n]) => `<li><a href="${up}b/${encodeURIComponent(brandSlug(nameOfCanon(k)))}/">${esc(nameOfCanon(k))}</a> <small>AI ${n}곳이 상위 3위 안에</small></li>`).join("")}</ol></article>
<article class="card"><h2 class="h3">AI별 답 (상위 3)</h2><div class="court">${q.models.map((m) => `<div class="minister"><div class="who">${esc(m.model)}</div><ol>${m.brands.slice(0, 3).map((b) => `<li class="${(count[canonBrand(b)] || 0) >= 2 ? "common" : ""}">${esc(b)}</li>`).join("")}</ol>${m.sources?.length ? `<p class="muted small">인용: ${m.sources.map(esc).join(", ")}</p>` : ""}</div>`).join("")}</div><p class="muted small">측정 주 ${esc(week)} · 출처: GenRank.com</p></article></div></main>`;
  return page({ path: `q/${q.slug}/`, depth: 2, week, body,
    title: `“${q.text}” — AI ${q.models.length}곳은 누구를 1위로 꼽았을까? (${week}) | 우리 브랜드 AI 성적표`,
    desc: `${week} 주간 GenRank.com 데이터: “${q.text}”에 ${q.models.map((m) => m.model).join("·")}가 각각 추천한 브랜드와 합의도 ${q.agreement ?? "-"}점.` });
}

function brandPage(slug, b, meta) {
  const up = "../../";
  const ranked = b.entries.filter((e) => e.rank).sort((a, c) => a.rank - c.rank);
  const onlyAnswer = b.entries.filter((e) => !e.rank && e.models.length);
  const best = ranked[0];
  const rows = b.entries.map((e) => `<tr><td><a href="${up}c/${encodeURIComponent(e.key)}/">${esc(e.category)}</a></td><td>${e.rank ? `${e.rank}위${e.prev && e.prev !== e.rank ? ` <small>(지난주 ${e.prev}위)</small>` : ""}` : "Top 10 밖"}</td><td>${e.models.length ? e.models.map(esc).join(", ") : "-"}</td><td><a href="${grCategory(e.key)}" rel="noopener">원본 ↗</a></td></tr>`).join("");
  const aliases = [...b.aliases].filter((a) => a !== b.name);
  const lead = best ? `이번 주 ${esc(best.category)} ${best.rank}위${ranked.length > 1 ? ` 외 ${ranked.length - 1}개 분야 Top 10` : ""}` : `이번 주 Top 10 밖, AI 답변 ${onlyAnswer.length}개 분야에서 언급`;
  const body = `<header class="hero sub"><div class="wrap"><p class="eyebrow">브랜드 · ${esc(meta.week_start)} 주간</p><h1>${esc(b.name)}</h1><p class="lead">${lead}</p>${aliases.length ? `<p class="muted small">같은 브랜드로 묶은 표기: ${aliases.map(esc).join(", ")}</p>` : ""}<p class="actions"><a class="btn" href="${grBrand({ slug: best?.grSlug, name: b.name })}" rel="noopener">GenRank.com 브랜드 원본 ↗</a></p></div></header>
<main class="wrap"><article class="card"><h2 class="h3">분야별 이번 주 성적</h2><div class="tbl"><table><thead><tr><th>분야</th><th>GenRank 순위</th><th>답변에서 꼽은 AI</th><th>GenRank</th></tr></thead><tbody>${rows}</tbody></table></div><p class="muted small">측정 주 ${esc(meta.week_start)} · 순위 출처: GenRank.com · '답변에서 꼽은 AI'는 분야별 대표 질문 3개 표본 기준</p></article></main>`;
  return page({ path: `b/${slug}/`, depth: 2, week: meta.week_start, body,
    title: `${b.name} — AI 추천 순위 ${meta.week_start} | 우리 브랜드 AI 성적표`,
    desc: `${meta.week_start} 주간 GenRank.com 데이터로 본 ${b.name}: ${best ? `${best.category} ${best.rank}위` : "Top 10 밖"}, 분야 ${b.entries.length}곳에서 AI 답변에 등장.` });
}

function listPage(path, title, desc, heading, items, meta) {
  const body = `<header class="hero sub"><div class="wrap"><p class="eyebrow">${esc(meta.week_start)} 주간</p><h1>${esc(heading)}</h1></div></header><main class="wrap"><article class="card"><ul class="grid-list">${items}</ul></article></main>`;
  return page({ path, depth: 1, week: meta.week_start, title, desc, body });
}

function rss(rep, meta) {
  const link = BASE + `c/${rep.key}/`;
  const week = rep.week_start || meta.week_start;
  const f = findings(rep);
  const moved = (rep.rankings || []).filter((r) => r.prev !== null && r.prev !== undefined && r.prev !== r.rank).map((r) => `${r.name} ${r.prev}→${r.rank}위`).join(", ");
  const text = `1위 ${rep.rankings[0]?.name || "-"}. ${moved ? `순위 변화: ${moved}. ` : ""}${f.hidden.length ? `숨은 후보: ${f.hidden.map((h) => h.name).join(", ")}. ` : ""}AI 합의도 ${rep.agreement?.score ?? "-"}점. 출처: GenRank.com`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>${esc(rep.name)} — 주간 AI 성적표</title><link>${esc(link)}</link><description>GenRank.com 데이터로 매주 월요일 갱신되는 ${esc(rep.name)} AI 추천 순위 변화</description>
<item><title>${esc(`${week} 주간 ${rep.name} AI 성적표`)}</title><link>${esc(link)}</link><guid isPermaLink="false">${esc(`${rep.key}-${week}`)}</guid><pubDate>${new Date(meta.generated_at || Date.now()).toUTCString()}</pubDate><description>${esc(text)}</description></item>
</channel></rss>`;
}

// 매주 월요일 10:30(한국 시간) 반복 일정: 새 주간 데이터가 나온 뒤 이 분야 성적표를 확인하도록 알림
function ics(rep, meta, todos) {
  const link = BASE + `c/${rep.key}/`;
  const week = (rep.week_start || meta.week_start || "").replace(/-/g, "");
  const now = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const start = nextMonday();
  const fold = (t) => t.replace(/[\\;,]/g, (c) => "\\" + c).replace(/\n/g, "\\n");
  const desc = `${rep.name} 주간 AI 성적표 확인\n${link}\n\n이번 주(${rep.week_start || meta.week_start}) 할 일:\n${todos.map((t, i) => `${i + 1}. ${t.html.replace(/<[^>]+>/g, "").replace(/&(amp|lt|gt|quot|#39);/g, (m, e) => ({ amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'" }[e]))}`).join("\n")}\n\n출처: GenRank.com`;
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//sajangnim-ai-report//KO", "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT", `UID:${rep.key}-weekly@sajangnim-ai-report`, `DTSTAMP:${now}`, `DTSTART;TZID=Asia/Seoul:${start}T103000`, `DTEND;TZID=Asia/Seoul:${start}T104000`,
    "RRULE:FREQ=WEEKLY;BYDAY=MO", `SUMMARY:${fold(`${rep.name} AI 성적표 확인`)}`, `URL:${link}`, `DESCRIPTION:${fold(desc)}`,
    "BEGIN:VALARM", "TRIGGER:-PT0M", "ACTION:DISPLAY", `DESCRIPTION:${fold(`${rep.name} AI 성적표 확인`)}`, "END:VALARM", "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
}
function nextMonday() {
  const d = new Date(Date.now() + 9 * 3600e3);
  d.setUTCDate(d.getUTCDate() + ((8 - d.getUTCDay()) % 7 || 7));
  return d.toISOString().slice(0, 10).replace(/-/g, "");
}

async function out(path, text) {
  const url = new URL(path, SITE);
  await mkdir(new URL(".", url), { recursive: true });
  await writeFile(url, text);
}

async function main() {
  const index = await read("data/index.json");
  const meta = index.meta || {};
  for (const d of ["c/", "b/", "q/"]) await rm(new URL(d, SITE), { recursive: true, force: true });
  const reports = [];
  for (const c of index.categories || []) {
    try { reports.push(await read(`data/c/${encodeURIComponent(c.key)}.json`)); } catch (e) { console.warn(`분야 파일 없음(${c.key}):`, e.message); }
  }
  if (!reports.length) throw new Error("미리 그릴 분야가 없습니다.");
  const urls = [""];

  const rounds = [];
  for (const rep of reports) for (const q of rep.questions || []) { const g = q.slug && gameRound(q, rep.rankings); if (g) rounds.push({ rep, q, g }); }
  const nextOf = (slug) => { const i = rounds.findIndex((r) => r.q.slug === slug); const n = rounds[(i + 1) % rounds.length]; return n && n.q.slug !== slug ? `q/${encodeURIComponent(n.q.slug)}/` : null; };
  for (const rep of reports) {
    await out(`c/${rep.key}/index.html`, categoryPage(rep, meta));
    await out(`c/${rep.key}/feed.xml`, rss(rep, meta));
    await out(`c/${rep.key}/weekly.ics`, ics(rep, meta, todoItems(rep, findings(rep))));
    urls.push(`c/${rep.key}/`);
    for (const q of rep.questions || []) {
      if (!q.slug) continue;
      const nx = nextOf(q.slug);
      await out(`q/${q.slug}/index.html`, questionPage(rep, q, meta, nx ? `../../${nx}` : null, rounds.length));
      urls.push(`q/${q.slug}/`);
    }
  }
  const brands = brandIndex(reports);
  for (const [slug, b] of brands) { await out(`b/${slug}/index.html`, brandPage(slug, b, meta)); urls.push(`b/${encodeURIComponent(slug)}/`); }

  const catItems = reports.slice().sort((a, b) => a.name.localeCompare(b.name, "ko")).map((r) => `<li><a href="${encodeURIComponent(r.key)}/"><b>${esc(r.name)}</b></a><br><small>1위 ${esc(r.rankings[0]?.name || "-")} · AI 합의도 ${r.agreement?.score ?? "-"}점</small></li>`).join("");
  await out("c/index.html", listPage("c/", `전체 분야 AI 추천 순위 ${meta.week_start} | 우리 브랜드 AI 성적표`, `${meta.week_start} 주간 GenRank.com 데이터로 본 분야 ${reports.length}개의 AI 추천 1위와 AI 합의도.`, `전체 분야 ${reports.length}개`, catItems, meta));
  const brandItems = [...brands.entries()].sort((a, b) => (a[1].bestRank || 99) - (b[1].bestRank || 99) || a[1].name.localeCompare(b[1].name, "ko")).map(([slug, b]) => `<li><a href="${encodeURIComponent(slug)}/">${esc(b.name)}</a> <small>${b.bestRank ? `최고 ${b.bestRank}위` : "답변에만 등장"} · 분야 ${b.entries.length}</small></li>`).join("");
  await out("b/index.html", listPage("b/", `브랜드별 AI 추천 성적 ${meta.week_start} | 우리 브랜드 AI 성적표`, `${meta.week_start} 주간 AI 답변에 등장한 브랜드 ${brands.size}곳의 분야별 GenRank 순위.`, `브랜드 ${brands.size}곳`, brandItems, meta));
  urls.push("c/", "b/");

  // 첫 화면: 스크립트 없이도 실제 데이터가 보이도록 분야 목록과 '의견이 갈린 분야'를 HTML에 넣음
  let home = await readFile(new URL("index.html", SITE), "utf8");
  const chips = reports.map((r) => `<a class="chip" href="c/${encodeURIComponent(r.key)}/" data-key="${esc(r.key)}">${esc(r.name)}</a>`).join("");
  const split = reports.filter((r) => typeof r.agreement?.score === "number").sort((a, b) => a.agreement.score - b.agreement.score).slice(0, 3);
  const splitHtml = split.length ? `<b>이번 주 AI 의견이 가장 갈린 분야</b> <small>(${esc(meta.week_start)} 주간, 질문 3개 평균 합의도 — 낮을수록 AI마다 답이 달라 순위가 유동적)</small><br>${split.map((r) => `<a class="link" href="c/${encodeURIComponent(r.key)}/" data-key="${esc(r.key)}">${esc(r.name)} ${r.agreement.score}점</a>`).join(" · ")}` : "";
  const summary = `<section class="wrap prerendered" id="static-summary"><h2 class="h3">${esc(meta.week_start)} 주간 분야별 AI 추천 1위 <small class="muted">출처: GenRank.com</small></h2><ul class="grid-list">${reports.map((r) => `<li><a href="c/${encodeURIComponent(r.key)}/"><b>${esc(r.name)}</b></a> <a class="gr" href="${grCategory(r.key)}" rel="noopener">GenRank ↗</a><br>${r.rankings.slice(0, 3).map((x) => `${x.rank}위 <a href="${grBrand(x)}" rel="noopener">${esc(x.name)}</a>`).join(" · ")} <small>· 합의도 ${r.agreement?.score ?? "-"}점</small></li>`).join("")}</ul></section>`;
  const finds = reports.map((r) => ({ r, f: findings(r) })).filter((x) => x.f.hidden.length || x.f.moved);
  const radar = `<section class="card prerendered find" id="static-finds"><h2 class="h3">${esc(meta.week_start)} 주간 발견 — 순위표만 봐서는 모르는 것</h2><p class="hint">GenRank 순위와 AI별 실제 답변을 맞대어 계산했어요. '숨은 후보'는 Top 10 밖인데 AI 두 곳 이상이 답변 상위 3위 안에 꼽은 브랜드입니다.</p><ul class="find-list">${finds.map(({ r, f }) => `<li><a href="c/${encodeURIComponent(r.key)}/"><b>${esc(r.name)}</b></a> <a class="gr" href="${grCategory(r.key)}" rel="noopener">GenRank ↗</a> — ${f.hidden.length ? `숨은 후보 ${f.hidden.slice(0, 3).map((h) => `<a href="b/${encodeURIComponent(h.slug)}/">${esc(h.name)}</a> <small>(${h.models.map(esc).join("·")} 상위 3 · <a href="${grBrand(h)}" rel="noopener">GenRank ↗</a>)</small>`).join(", ")}` : ""}${f.hidden.length && f.moved ? " · " : ""}${f.moved ? `최대 변동 ${esc(f.moved.name)} ${f.moved.prev}→${f.moved.rank}위` : ""}</li>`).join("")}</ul></section>`;
  // 이번 주 대표 판: AI 의견이 갈렸지만 1위를 2곳 이상이 함께 꼽은 질문(너무 쉽지도, 운도 아닌 판) → 없으면 합의도가 가장 낮은 질문
  const ranked = rounds.slice().sort((a, b) => (a.g.agreement ?? 101) - (b.g.agreement ?? 101));
  const feat = ranked.find((r) => r.g.firsts >= 2 && r.g.firsts < r.g.total) || ranked[0];
  const gameSec = feat ? gameHtml(feat.g, feat.rep, "", meta.week_start, { next: nextOf(feat.q.slug), rounds: rounds.length, home: true }) : `<section class="game" id="game"></section>`;
  const more = rounds.length > 1 ? `<div id="g-more" class="g-more"><details><summary>다른 질문으로 한 판 더 <small>(이번 주 ${rounds.length}판)</small></summary><ul>${rounds.map((r) => `<li data-slug="${esc(r.q.slug)}"><a href="q/${encodeURIComponent(r.q.slug)}/#game"><small>${esc(r.rep.name)}</small> “${esc(r.q.text)}”</a></li>`).join("")}</ul></details></div>` : `<div id="g-more" class="g-more"></div>`;
  home = home
    .replace(/<section class="game" id="game"[\s\S]*?<\/section>/, () => gameSec)
    .replace(/<div id="g-more" class="g-more">[\s\S]*?<\/div>\n/, () => more + "\n")
    .replace(/<section class="card prerendered find"[\s\S]*?<\/section>\n?/, "")
    .replace(/(<div id="mine" class="card mine" hidden><\/div>\n?)/, `$1    ${radar}\n`)
    .replace(/<div id="chips" class="chips">[\s\S]*?<\/div>/, `<div id="chips" class="chips">${chips}</div>`)
    .replace(/<p id="split" class="split">[\s\S]*?<\/p>/, `<p id="split" class="split">${splitHtml}</p>`)
    .replace(/<section class="wrap prerendered"[\s\S]*?<\/section>\n?/, "")
    .replace(/<footer class="foot">/, `${summary}\n  <footer class="foot">`)
    .replace(/<link rel="canonical"[^>]*>\n?|<meta property="og:[^>]*>\n?|<meta name="twitter:card"[^>]*>\n?/g, "")
    .replace(/<link rel="preconnect"/, `<link rel="canonical" href="${BASE}">\n  <meta property="og:type" content="website">\n  <meta property="og:title" content="우리 브랜드 AI 성적표 — 이번 주 AI는 우리 분야에서 누구를 추천했을까?">\n  <meta property="og:description" content="${esc(meta.week_start)} 주간 GenRank.com 데이터로 본 분야 ${reports.length}개의 AI 추천 순위·AI별 답 비교·이번 주 할 일">\n  <meta property="og:url" content="${BASE}">\n  <meta property="og:image" content="${BASE}og.png">\n  <meta name="twitter:card" content="summary_large_image">\n  <link rel="preconnect"`);
  await writeFile(new URL("index.html", SITE), home);

  const today = new Date().toISOString().slice(0, 10);
  await out("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${esc(BASE + u)}</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq></url>`).join("\n")}\n</urlset>\n`);
  await out("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${BASE}sitemap.xml\n`);
  console.log(`미리 그린 페이지: 분야 ${reports.length} · 질문 ${urls.filter((u) => u.startsWith("q/")).length} · 브랜드 ${brands.size} (+ 목록·sitemap·RSS)`);
}

main().catch((e) => { console.error("미리 그리기 실패:", e.message); process.exit(1); });
