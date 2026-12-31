// 저장된 주간 데이터(site/data/)로 모든 페이지를 '미리 그린 HTML'로 만듭니다.
// - 검색엔진·링크 미리보기·스크립트를 실행하지 않는 도구도 실제 순위와 AI 답변을 바로 읽을 수 있게 합니다.
// - 분야(/c/{key}/), 브랜드(/b/{slug}/), 질문(/q/{slug}/)마다 별도 주소, 제목·설명·공유 그림, 원본 GenRank.com 링크를 답니다.
// - sitemap.xml, robots.txt, 분야별 RSS(주간 변화 구독)를 만듭니다.
// 사용: node scripts/prerender.mjs   (GitHub Actions에서 데이터 단계 다음에 실행)
import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { canonBrand } from "../site/canon.js";
import { addresses, blankParts, buildLetter, doneLabel, evidence, firstPick, freshNote, homeName, KIND, newsLine, ownSites, quietReaders, reach, weekChange, whereText } from "../site/letter-core.js";
import { findings, brandIndex, brandSlug, grCategory, grQuestion, grBrand, GR, gameRound } from "./insights.mjs";

const SITE = new URL("../site/", import.meta.url);
const [OWNER, REPO] = String(process.env.GITHUB_REPOSITORY || "homez094/sajangnim-ai-report").split("/");
const BASE = (process.env.SITE_URL || `https://${OWNER}.github.io/${REPO}/`).replace(/\/?$/, "/");
const REPO_URL = `https://github.com/${OWNER}/${REPO}`;

const BLANK_LABEL = { brand: "브랜드 이름 칸으로 가서 채우기", fact: "사실 한 가지 칸으로 가서 채우기" };
// 편지의 빈칸은 눌러서 입력칸으로 가는 버튼으로(letter.js withBlanks와 같은 모양)
const blanksHtml = (t) => blankParts(t).map((p) => (p.blank ? `<button type="button" class="blank" data-for="${p.blank}" aria-label="${BLANK_LABEL[p.blank]}">${esc(p.text)}</button>` : esc(p.text))).join("");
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
<p class="actions"><a class="btn" href="${grCategory(rep.key)}" rel="noopener">GenRank.com 원본 순위 ↗</a> <a class="btn ghost" href="weekly.ics" download>매주 월요일 알림(캘린더)</a> <a class="btn ghost" href="${up}#${esc(rep.key)}">이 분야 편지 쓰기</a> <a class="btn ghost" href="feed.xml">RSS</a> <button class="btn ghost" type="button" data-copy="${esc(BASE + `c/${rep.key}/`)}">이 성적표 주소 복사</button></p>
</div></header>
<main class="wrap">
<article class="card"><h2 class="h3"><span class="num">1</span> 이번 주 AI 추천 Top 10</h2><p class="hint">GenRank.com이 여러 AI에 이 분야 질문을 던졌을 때 답변에 자주, 앞쪽에 나온 순서. 이름을 누르면 그 브랜드가 다른 분야에선 몇 위인지 볼 수 있어요.</p><ol class="rank-list">${ranks}</ol><p class="muted small">${hasPrev ? "오른쪽 표시 = GenRank 지난주 순위 대비 변화" : "지난주 대비 변화는 다음 주 수집부터 보여요"} · 측정 주 ${esc(week)} · 출처: GenRank.com</p></article>
<article class="card find"><h2 class="h3"><span class="num">2</span> 이번 주 발견 — 순위표만 봐서는 모르는 것</h2><p class="hint">GenRank 순위(지수)와 AI별 실제 답변을 맞대어 계산했어요.</p>${findingsHtml(f, up, rep.name)}</article>
<article class="card"><h2 class="h3"><span class="num">3</span> AI 어전회의 — 같은 질문, AI마다 다른 답</h2><p class="hint">굵은 주황 = 두 곳 이상의 AI가 함께 추천 · 만장일치 = 모든 AI가 상위 3위 안에 꼽음 (표기만 다른 같은 브랜드는 같은 것으로 셈). 분야 합의도 ${rep.agreement?.score ?? "-"}점.</p>${courts}</article>
<article class="card"><h2 class="h3"><span class="num">4</span> AI는 어디서 정보를 가져올까</h2><p class="hint">이 분야 AI 답변이 인용한 사이트 유형 비중(GenRank 분류).</p>${sources}</article>
<article class="card todo"><h2 class="h3"><span class="num">5</span> 이번 주 할 일 체크리스트</h2><p class="hint">체크하면 이 브라우저에 저장돼요. 다음 주 월요일 새 데이터가 나오면 다시 확인하세요.</p><ul class="checks" data-week="${esc(week)}" data-cat="${esc(rep.key)}">${todos.map((t) => `<li><label><input type="checkbox" data-id="${esc(t.id)}"> <span>${t.html}</span></label></li>`).join("")}</ul><p class="hint">위 데이터에서 규칙으로 계산한 제안이며, 순위 상승을 보장하지 않습니다.</p></article>
<article class="card" id="mybrand"><h2 class="h3"><span class="num">6</span> 내 브랜드로 이어서 하기</h2><p class="hint">우리 브랜드 이름을 넣으면 이 분야 순위와 AI 답변에서의 위치를 보여 주고, GenRank.com이 AI에 던진 질문을 ChatGPT·Claude·Perplexity에 바로 물어 결과를 기록할 수 있어요. 질문에 답하는 소개 글 뼈대도 만들어 드려요. 브랜드 이름은 이 브라우저에만 저장되고, 다음에 이 페이지를 열면 지난번과 비교해 보여 줘요.</p>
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

// 첫 화면 '편지 한 통': 고를 수 있는 분야, 받는 곳, 채우기 전 편지, 근거 링크, 스타일이 모두 첫 HTML에 들어갑니다.
async function homePage(reports, meta, rounds) {
  const week = meta.week_start;
  const ready = reports.map((rep) => ({ rep, list: addresses(rep) })).filter((x) => x.list.length);
  const score = (x) => { const p = firstPick(x.list); return (KIND[p.kind].mail ? 1000 : 0) + (p.models || 0) * 100 + (p.questions || 0); };
  const best = ready.slice().sort((a, b) => score(b) - score(a))[0];
  let desk = `<p class="status">이번 주 출처 자료가 없습니다. 다음 주 월요일 갱신 뒤 다시 열어 주세요.</p>`;
  if (best) {
    const { rep, list } = best;
    const a = firstPick(list);
    const q = a.cited[0] || rep.questions?.[0];
    const kind = a.kind;
    const letter = buildLetter({ kind, a, category: rep.name, week: rep.week_start || week, question: q?.text || rep.name });
    const slim = { key: rep.key, name: rep.name, week_start: rep.week_start || week, citations: { domains: rep.citations.domains }, ...(rep.prev_citations ? { prev_citations: rep.prev_citations } : {}), questions: (rep.questions || []).map((x) => ({ slug: x.slug, text: x.text, models: x.models.map((m) => ({ model: m.model, sources: m.sources || [] })) })) };
    desk = `<section class="desk" aria-label="편지 쓰기">
<label for="cat">우리 분야</label>
<select id="cat">${ready.map((x) => `<option value="${esc(x.rep.key)}"${x.rep === rep ? " selected" : ""}>${esc(x.rep.name)}</option>`).join("")}</select>
<p class="week">${esc(week)} 주간 측정 · 출처: <a href="${GR}" rel="noopener">GenRank.com</a></p>
<p class="status notice" id="fresh" role="status" data-week="${esc(week)}"${meta.stale ? " data-stale" : ""}>${esc(freshNote({ week, stale: !!meta.stale, today: new Date().toISOString().slice(0, 10) }))}</p>
<p class="status" id="status" role="status"></p>
<div id="work">
<p class="week" id="news">${esc(newsLine(rep, list))}</p>
<fieldset><legend>받는 곳: AI가 이번 주 출처로 쓴 사이트</legend>
<ol class="to" id="to">${list.map((x) => `<li><label><input type="radio" name="to" value="${esc(x.domain)}"${x === a ? " checked" : ""}><span><b>${esc(x.domain)}</b><small>${esc(x.about || KIND[x.kind].label)} · ${esc(reach(x))}</small></span><em>${x.models ? `AI ${x.models}곳` : `${x.responses}건`}${((c) => (c ? `<i>${esc(c.text)}</i>` : ""))(weekChange(rep, x))}</em></label>${((e) => `<a class="src" href="${esc(e.href)}" rel="noopener" aria-label="${esc(e.label)}">${esc(e.text)} ↗</a>`)(evidence(rep, x))}</li>`).join("")}</ol></fieldset>
<p class="why" id="why">${a.about ? `${esc(a.domain)}: ${esc(a.about)}. ` : ""}${a.cited[0] ? `이번 주 “${esc(a.cited[0].text)}”에 답할 때 ${esc(a.cited[0].by.join(", "))}가 이곳을 출처로 썼습니다. <a href="${grQuestion(a.cited[0].slug)}" rel="noopener">GenRank.com에서 답변 보기</a>` : `이번 주 ${esc(rep.name)} 답변에서 출처로 쓰였습니다. <a href="${grCategory(rep.key)}" rel="noopener">GenRank.com에서 분야 보기</a>`}</p>
<div class="ask-kind" id="ask-kind"${kind === "check" ? "" : " hidden"}><p><a id="visit" href="https://${esc(a.domain)}" target="_blank" rel="noopener nofollow">사이트를 열어 보고</a> 어떤 곳인지 골라 주세요. 곳에 따라 쓸 글이 달라집니다.</p><button type="button" data-kind="listing">비교·정보 사이트</button><button type="button" data-kind="press">언론·매거진</button><button type="button" data-kind="own">다른 업체 홈페이지</button></div>
<div class="fill"><div><label for="f-brand">우리 브랜드 이름</label><input id="f-brand" maxlength="40" autocomplete="organization"></div><div><label for="f-fact">손님이 확인할 수 있는 사실 한 가지</label><input id="f-fact" maxlength="160"><small>가격, 지역, 운영 시간, 인증처럼 숫자나 이름이 있는 사실이 좋습니다.</small></div><div><label for="f-proof">확인할 수 있는 주소 (선택)</label><input id="f-proof" type="url" inputmode="url" maxlength="200" placeholder="https://"></div></div>
<article class="sheet" id="sheet" aria-label="완성되는 편지"${kind === "check" ? " hidden" : ""}><div class="addr"><p><span id="job">${esc(KIND[kind].job)}</span><strong id="domain">${esc(homeName(kind, a.domain))}</strong></p><div class="mark" id="mark"><b>${a.models ? `AI ${a.models}곳` : `${a.responses}건`}</b>이번 주 읽음</div></div><p class="subject" id="subject">${blanksHtml(letter.title)}</p><p class="body" id="body">${blanksHtml(letter.body)}</p></article>
<div id="send"${kind === "check" ? " hidden" : ""}><div class="send"><button type="button" class="main" id="copy">편지 복사</button><a class="button" id="go" href="https://${esc(a.domain)}" target="_blank" rel="noopener nofollow"${kind === "own" ? " hidden" : ""}>${KIND[kind].mail ? "메일 앱에서 열기" : `${esc(a.domain)} 열기`}</a><button type="button" id="done">${doneLabel(kind)}</button></div><p class="status" id="note" role="status"></p><p class="why" id="where">${esc(whereText(kind))}</p></div>
</div>
<noscript><p>글 채우기와 기록은 브라우저 스크립트가 필요합니다. 받는 곳과 편지 틀은 그대로 읽을 수 있습니다.</p></noscript>
</section>
<script type="application/json" id="first-data">${JSON.stringify(slim).replace(/</g, "\\u003c")}</script>`;
  }
  const quiet = quietReaders(reports);
  const seen = new Set();
  const rows = quiet.rows.filter((r) => !seen.has(r.key) && seen.add(r.key)).slice(0, 5);
  const facts = rows.length ? `<section class="facts"><h2>많이 인용된 곳보다 더 여러 AI가 읽은 사이트가 있습니다</h2>
<p>${quiet.blogTop ? `${esc(week)} 주간, 분야 ${quiet.total}개 가운데 ${quiet.blogTop}개에서 인용이 가장 많은 곳은 blog.naver.com이었습니다. ` : ""}하지만 아래 사이트들은 인용 건수는 적어도 읽은 AI 수가 더 많습니다. 그래서 받는 곳은 건수보다 AI 수를 먼저 보고 줄을 세웁니다.</p>
<ul>${rows.map((r) => `<li><b>${esc(r.d.domain)}</b> AI ${r.d.models}곳, 답변 ${r.d.responses}건<span>${esc(r.category)} 1위 출처 ${esc(r.top.domain)}: AI ${r.top.models}곳, 답변 ${r.top.responses}건 · <a href="${grCategory(r.key)}" rel="noopener">GenRank.com 원본</a></span></li>`).join("")}</ul>
<p class="why">분야별 상위 출처 8곳 안에서 견준 수치입니다. 편지를 보낸다고 AI 답변에 실리는 것이 보장되지는 않습니다.</p></section>` : "";
  const own = ownSites(reports);
  const ownTop = own.rows.slice(0, 5);
  const ownHtml = own.rows.length ? `<section class="facts" id="own"><h2>AI가 출처로 쓴 사이트 ${own.total}곳 가운데 ${own.rows.length}곳은 업체가 직접 운영하는 홈페이지였습니다</h2>
<p>${esc(week)} 주간, 분야 ${own.categories}개 가운데 ${own.cats}개에서 AI가 다른 업체의 공식 사이트·쇼핑몰·안내 글을 답변 출처로 썼습니다.${own.beat ? ` 그중 ${own.beat}곳은 그 분야에서 인용이 가장 많은 곳보다 더 여러 AI가 읽었습니다.` : ""} 손님 질문에 답하는 글을 자기 홈페이지에 써 둔 업체가 그 글로 AI 답변에 출처로 실린 셈입니다.</p>
<ul>${ownTop.map((r) => { const e = evidence(r.rep, r.a); return `<li><b>${esc(r.a.domain)}</b> AI ${r.a.models || 0}곳, 답변 ${r.a.responses}건<span>${esc(r.category)} · ${esc(r.a.about)}${r.beat ? ` · 인용 1위 ${esc(r.top.domain)}: AI ${r.top.models}곳` : ""} · <a href="${esc(e.href)}" rel="noopener">${esc(e.text)} ↗</a> · <a href="#${esc(r.key)}~${esc(r.a.domain)}">우리 답 쓰기</a></span></li>`; }).join("")}</ul>
<p class="why">이런 곳이 받는 곳에 나오면 편지를 보내지 않고, AI가 그곳에서 읽은 질문에 대한 우리 답을 우리 홈페이지에 올릴 글로 채워 드립니다. 업체 운영 여부는 사이트를 직접 열어 보고 분류했습니다(분야별 상위 출처 8곳 기준).</p></section>` : "";
  const more = `<section class="more"><h2>분야별 자료</h2><ul>${reports.map((r) => `<li><a href="c/${encodeURIComponent(r.key)}/">${esc(r.name)}</a><a href="${grCategory(r.key)}" rel="noopener">GenRank.com 원본</a></li>`).join("")}</ul>${rounds[0] ? `<p><a href="q/${encodeURIComponent(rounds[0].q.slug)}/#game">쉬어 가기: AI가 1위로 꼽은 브랜드 맞히기</a></p>` : ""}</section>`;
  const foot = `<footer class="foot"><p>출처: <a href="${GR}" rel="noopener">GenRank.com</a>, ${esc(week)} 주간. 매주 월요일 새로 받습니다.</p><p><a href="c/">전체 분야</a> · <a href="b/">브랜드 목록</a> · <a href="${REPO_URL}" rel="noopener">GitHub</a></p><p>GenRank.com 개발·영상 공모전 2027 출품작</p></footer>`;
  const css = (await readFile(new URL("letter.css", SITE), "utf8")).trim();
  const put = (html, name, text) => html.replace(new RegExp(`<!--${name}-->[\\s\\S]*?<!--/${name}-->`), () => `<!--${name}-->${text}<!--/${name}-->`);
  let home = await readFile(new URL("index.html", SITE), "utf8");
  home = put(put(home, "desk", desk), "facts", ownHtml + facts + more);
  return home
    .replace(/<link rel="stylesheet" href="letter.css">/, () => `<style>\n${css}\n</style>`)
    .replace(/<\/main>\n(?!<footer)/, () => `</main>\n${foot}\n`)
    .replace(/<link rel="preconnect"/, () => `<link rel="canonical" href="${BASE}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="AI가 읽는 곳에, 이번 주 편지 한 통">
  <meta property="og:description" content="${esc(week)} 주간 AI 답변이 출처로 쓴 사이트를 골라 정보 수정 요청·제보·답글을 써 보세요.">
  <meta property="og:url" content="${BASE}">
  <meta property="og:image" content="${BASE}og.png">
  <meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="preconnect"`);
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

  await out("index.html", await homePage(reports, meta, rounds));

  const today = new Date().toISOString().slice(0, 10);
  await out("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${esc(BASE + u)}</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq></url>`).join("\n")}\n</urlset>\n`);
  await out("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${BASE}sitemap.xml\n`);
  console.log(`미리 그린 페이지: 분야 ${reports.length} · 질문 ${urls.filter((u) => u.startsWith("q/")).length} · 브랜드 ${brands.size} (+ 목록·sitemap·RSS)`);
}

main().catch((e) => { console.error("미리 그리기 실패:", e.message); process.exit(1); });
