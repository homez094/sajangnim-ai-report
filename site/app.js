// 우리 브랜드 AI 성적표 — 저장된 주간 데이터(data/)만 읽는 정적 화면. API 키는 쓰지 않습니다.

import { canonBrand, BRAND_DOMAIN_KEYS } from "./canon.js";

// what = 이 유형의 출처, act = 그때 할 일(순위 문구는 화면에서 데이터 순서대로 붙임)
const TYPE = {
  portal: { label: "포털·블로그", color: "#16a34a", what: "블로그·포털 글", act: "공식 블로그나 소개 글에 제품·서비스 이름, 가격, 핵심 특징을 문장으로 최신화해 두세요." },
  community: { label: "커뮤니티", color: "#2563eb", what: "커뮤니티 후기", act: "사용자 후기가 쌓이는 커뮤니티에서 우리 제품·서비스 정보가 정확히 보이는지 확인하세요." },
  directory: { label: "업체·서비스 정보", color: "#f59e0b", what: "업체·서비스 정보 페이지(지도·앱스토어·비교 사이트)", act: "등록된 소개·가격·연락처가 최신인지 점검하세요." },
  media: { label: "언론", color: "#dc2626", what: "언론·매거진 기사", act: "소개된 기사가 있다면 공식 소개 페이지에 함께 연결해 두세요." },
  social: { label: "SNS", color: "#db2777", what: "SNS·영상 게시물", act: "이미지·영상에만 의존하지 말고 게시글 본문이나 설명란에 제품·서비스 이름과 특징을 글자로 적어 두세요." },
  shopping: { label: "쇼핑", color: "#7c3aed", what: "쇼핑·판매 페이지", act: "상세 페이지의 제품 설명을 구체적으로 써 두세요." },
  reference: { label: "백과·참고", color: "#0891b2", what: "백과·참고 사이트", act: "분야 상식형 질문에서는 정확한 용어와 설명을 쓴 글이 유리할 수 있어요." },
  public: { label: "공공기관", color: "#475569", what: "공공기관 정보", act: "공공 플랫폼에 등록된 정보가 있다면 최신인지 확인하세요." },
  other: { label: "기타(미분류)", color: "#a8a29e", what: "", act: "" },
};
const ORDINAL = ["가장 많아요", "두 번째로 많아요", "세 번째로 많아요"];

// 상위 사이트 이름표 보정: '기타'로 묶인 사이트 중 브랜드 공식·대리점, 비교·정보 사이트를 구분
function domainLabel(d) {
  const host = String(d.domain || "").toLowerCase();
  if (host.includes("genrank")) return "GenRank";
  if (BRAND_DOMAIN_KEYS.some((k) => host.replace(/[^a-z]/g, "").includes(k))) return "브랜드 공식·대리점";
  if (d.type === "other" && /(compare|rent|price|danawa|nosearch|review|ajd|guide|info)/.test(host)) return "비교·정보 사이트";
  return TYPE[d.type]?.label || "";
}

// 질문별 합의도(브랜드 표기를 맞춰 다시 계산) — 저장 데이터가 예전 규칙이어도 화면은 같은 기준
function agreementOf(models) {
  const sets = (models || []).map((m) => new Set(m.brands.slice(0, 3).map(canonBrand)));
  if (sets.length < 2) return null;
  let sum = 0, n = 0;
  for (let i = 0; i < sets.length; i++) for (let j = i + 1; j < sets.length; j++) {
    const inter = [...sets[i]].filter((x) => sets[j].has(x)).length;
    sum += inter / (new Set([...sets[i], ...sets[j]]).size || 1); n++;
  }
  return Math.round((sum / n) * 100);
}

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pct = (x) => (x === null || x === undefined || Number.isNaN(x) ? "-" : `${Math.round(x * 100)}%`);
const weekLabel = (w) => (w ? `${w} 주간 데이터` : "기준 주차 정보 없음");

let index = null;
let current = null;

// 느린 응답은 4초 뒤 안내, 15초가 지나면 멈추고 다시 시도 버튼을 보여 줍니다.
async function getJSON(path, { onSlow } = {}) {
  const ctrl = new AbortController();
  const slow = setTimeout(() => onSlow?.(), 4000);
  const stop = setTimeout(() => ctrl.abort(), 15000);
  try {
    const r = await fetch(path, { cache: "no-cache", signal: ctrl.signal });
    if (!r.ok) throw new Error(r.status === 404 ? "없음" : `서버 응답 ${r.status}`);
    return await r.json();
  } catch (e) {
    throw new Error(e.name === "AbortError" ? "응답이 15초 넘게 없어요" : e.message === "없음" ? "이번 주 데이터 파일이 아직 없어요" : "네트워크 연결을 확인해 주세요");
  } finally { clearTimeout(slow); clearTimeout(stop); }
}
const retryBtn = (fn) => { const b = document.createElement("button"); b.type = "button"; b.className = "btn ghost sm"; b.textContent = "다시 시도"; b.addEventListener("click", fn); return b; };

// 첫 화면 '내 성적표' — 분야 페이지에서 저장한 내 브랜드를 이번 주 데이터와 비교
async function renderMine() {
  let mine = null;
  try { mine = JSON.parse(localStorage.getItem("mine") || "null"); } catch {}
  const box = $("#mine");
  if (!box) return;
  if (!mine?.key) {
    box.hidden = false;
    box.innerHTML = `<b>처음 오셨나요?</b> 아래에서 우리 분야를 열고 맨 아래 <b>‘내 브랜드로 이어서 하기’</b>에 브랜드 이름을 넣어 두면, 다음부터 이 자리에 지난번 대비 순위 변화가 바로 보여요.`;
    return;
  }
  try {
    const data = await getJSON(`data/c/${encodeURIComponent(mine.key)}.json`);
    const k = canonBrand(mine.brand);
    const r = (data.rankings || []).find((x) => canonBrand(x.name) === k);
    const week = data.week_start || index?.meta?.week_start;
    const was = mine.rank ? `${mine.rank}위` : "Top 10 밖";
    const now = r ? `${r.rank}위` : "Top 10 밖";
    const changed = week !== mine.week;
    box.hidden = false;
    box.innerHTML = `<b>내 성적표</b> · ${esc(mine.brand)} (${esc(data.name)}) — 이번 주 <b>${now}</b>${changed ? ` <small>· 지난번 확인(${esc(mine.week)} 주) ${was}</small>` : ` <small>· 다음 주 월요일 새 데이터에서 변화를 비교해 드려요</small>`} <a class="btn sm" href="c/${encodeURIComponent(mine.key)}/#mybrand">이번 주 할 일 이어서 하기</a>`;
  } catch { box.hidden = true; }
}

async function init() {
  const repo = document.querySelector('meta[name="repo"]')?.content || guessRepo();
  if (repo) $("#repo-link").href = repo; else $("#repo-link").remove();
  try {
    index = await getJSON("data/index.json", { onSlow: () => ($("#loading").textContent = "데이터 응답이 늦어요. 조금만 기다려 주세요…") });
  } catch (e) {
    $("#loading").textContent = `데이터를 불러오지 못했어요 (${e.message}). 아래 목록과 분야별 페이지는 그대로 볼 수 있어요. `;
    $("#loading").append(retryBtn(() => location.reload()));
    return;
  }
  if (!index.categories?.length) { $("#loading").textContent = "이번 주에 수집된 분야가 없어요. 다음 주 월요일 갱신 뒤 다시 열어 주세요."; return; }
  renderMine();
  if (index.meta?.sample) { $("#sample-banner").textContent = "로컬 확인용 예시 화면(npm run sample)"; $("#sample-banner").hidden = false; }
  $("#f-week").textContent = weekLabel(index.meta?.week_start);
  $("#f-method").textContent = [index.meta?.methodology_version ? `방법론 ${index.meta.methodology_version}` : "", index.meta?.commit ? `빌드 ${index.meta.commit}` : ""].filter(Boolean).join(" · ");
  renderSplit();
  const names = index.categories.map((c) => c.name);
  if (names.length) $("#cat-input").placeholder = `우리 분야를 고르세요 (예: ${names.slice(0, 3).join(", ")})`;

  const list = $("#cat-list");
  for (const c of index.categories) list.insertAdjacentHTML("beforeend", `<option value="${esc(c.name)}">`);
  const chips = $("#chips");
  // 미리 그린 링크(c/{key}/)가 있으면 그대로 두고, 클릭하면 이 화면 안에서 바로 엽니다(새 탭·공유는 전용 주소).
  if (!chips.querySelector(".chip")) for (const c of index.categories) chips.insertAdjacentHTML("beforeend", `<a class="chip" href="c/${encodeURIComponent(c.key)}/" data-key="${esc(c.key)}">${esc(c.name)}</a>`);
  chips.addEventListener("click", (e) => { const a = e.target.closest(".chip"); if (!a || e.metaKey || e.ctrlKey) return; e.preventDefault(); openCategory(a.dataset.key); });
  $("#cat-input").addEventListener("change", (e) => {
    const v = e.target.value.trim();
    const hit = index.categories.find((c) => c.name === v) || index.categories.find((c) => c.name.includes(v));
    if (hit) openCategory(hit.key);
    else if (v) {
      const near = index.categories.filter((c) => [...v.replace(/\s/g, "")].some((ch) => c.name.includes(ch))).slice(0, 3).map((c) => c.name);
      $("#report").hidden = true; $("#loading").hidden = false;
      $("#loading").textContent = `「${v}」 분야는 이번 주 목록에 없어요.${near.length ? ` 비슷한 분야: ${near.join(", ")}` : ""} 위 버튼 중에서 골라 보세요.`;
    }
  });
  $("#find-btn").addEventListener("click", findBrand);
  $("#find-input").addEventListener("keydown", (e) => { if (e.key === "Enter") findBrand(); });
  $("#find-example").addEventListener("click", (e) => { const b = e.target.closest("button")?.dataset.brand; if (b) { $("#find-input").value = b; findBrand(); } });
  $("#q-select").addEventListener("change", (e) => renderCourt(Number(e.target.value)));

  const fromHash = decodeURIComponent(location.hash.slice(1));
  const first = index.categories.find((c) => c.key === fromHash) || index.categories[0];
  if (first) openCategory(first.key);
}

function guessRepo() {
  const m = location.hostname.match(/^([^.]+)\.github\.io$/);
  if (!m) return null;
  const repo = location.pathname.split("/").filter(Boolean)[0];
  return repo ? `https://github.com/${m[1]}/${repo}` : null;
}

// AI들의 의견이 가장 갈린 분야(합의도 낮은 순) — 경쟁 구도가 아직 정해지지 않은 '기회 분야'
function renderSplit() {
  const rows = (index.categories || []).filter((c) => typeof c.agreement === "number").sort((a, b) => a.agreement - b.agreement).slice(0, 3);
  const box = $("#split");
  if (!rows.length) { box.hidden = true; return; }
  box.innerHTML = `<b>이번 주 AI 의견이 가장 갈린 분야</b> <small>(질문 3개 평균 합의도. 낮을수록 AI마다 답이 달라 순위가 유동적일 수 있는 분야)</small><br>` +
    rows.map((c) => `<a class="link" href="c/${encodeURIComponent(c.key)}/" data-key="${esc(c.key)}">${esc(c.name)} ${c.agreement}점</a>`).join(" · ");
  box.addEventListener("click", (e) => { const a = e.target.closest(".link"); if (!a?.dataset.key || e.metaKey || e.ctrlKey) return; e.preventDefault(); openCategory(a.dataset.key); });
}

let openSeq = 0;
async function openCategory(key) {
  const seq = ++openSeq;
  $("#loading").hidden = false;
  $("#loading").textContent = "불러오는 중…";
  let data;
  try {
    data = await getJSON(`data/c/${encodeURIComponent(key)}.json`, { onSlow: () => { if (seq === openSeq) $("#loading").textContent = "응답이 늦어요. 조금만 기다려 주세요…"; } });
  } catch (e) {
    if (seq === openSeq) { $("#loading").textContent = `이 분야 데이터를 불러오지 못했어요 (${e.message}). `; $("#loading").append(retryBtn(() => openCategory(key))); }
    return;
  }
  if (!data?.rankings?.length && !data?.questions?.length) {
    if (seq === openSeq) $("#loading").textContent = "이번 주 이 분야는 GenRank 결과가 비어 있어요. 다른 분야를 골라 보세요.";
    return;
  }
  if (seq !== openSeq) return; // 더 늦게 누른 분야가 있으면 무시
  current = data;
  // 화면 기준을 하나로: 질문별·분야 합의도를 브랜드 표기를 맞춰 다시 계산
  for (const q of current.questions || []) q.agreement = agreementOf(q.models);
  const qs = (current.questions || []).map((q) => q.agreement).filter((x) => x !== null);
  current.agreement = qs.length ? { score: Math.round(qs.reduce((a, b) => a + b, 0) / qs.length), questions: qs.length } : null;
  history.replaceState(null, "", `#${encodeURIComponent(key)}`);
  document.querySelectorAll(".chip").forEach((c) => c.classList.toggle("on", c.dataset.key === key));
  $("#cat-input").value = current.name;
  $("#loading").hidden = true;
  $("#report").hidden = false;
  $("#r-title").textContent = `${current.name} — 이번 주 AI 성적표`;
  $("#r-week").innerHTML = `${esc(weekLabel(current.week_start || index.meta?.week_start))} · 출처: <a href="https://www.genrank.com/ko-kr/c/${encodeURIComponent(key)}" rel="noopener">GenRank.com 원본 ↗</a> · <a href="c/${encodeURIComponent(key)}/">이 분야 전용 페이지(발견·체크리스트·RSS)</a>`;
  renderRank();
  $("#find-result").innerHTML = "";
  $("#find-input").value = "";
  const mentionedNames = Object.keys(current.mentioned || {});
  $("#brand-list").innerHTML = mentionedNames.map((n) => `<option value="${esc(n)}">`).join("");
  const ex = current.rankings[0]?.name;
  $("#find-example").innerHTML = ex ? `해 보기: <button type="button" class="link" data-brand="${esc(ex)}">${esc(ex)}</button>` : "";
  renderQuestions();
  renderSources();
  renderTodo();
}

function changeBadge(r) {
  // 지난주 순위 정보가 아예 없는 주(첫 주 등)에는 모두 NEW로 보이지 않게 함
  const noHistory = current.rankings.every((x) => x.prev === null || x.prev === undefined);
  if (noHistory) return `<span></span>`;
  if (r.prev === null || r.prev === undefined) return `<span class="chg new">NEW</span>`;
  const d = r.prev - r.rank;
  if (d > 0) return `<span class="chg up">▲${d}</span>`;
  if (d < 0) return `<span class="chg down">▼${-d}</span>`;
  return `<span class="chg same">유지</span>`;
}

// 주차별 순위 흐름(최근 8주). 위로 갈수록 높은 순위.
function rankTrail(name) {
  const hist = current.history || [];
  if (hist.length < 2) {
    // 기록이 쌓이기 전에는 GenRank의 지난주 순위(previous_rank)로 2주 흐름을 그림
    const r = current.rankings.find((x) => x.name === name);
    if (r && r.prev !== null && r.prev !== undefined) return [{ week: "지난주", rank: r.prev }, { week: "이번 주", rank: r.rank }];
    return [];
  }
  const h = hist.map((w) => ({ week: w.week, rank: w.ranks?.[name] ?? null }));
  return h.some((x) => x.rank !== null) ? h : [];
}
const weekShort = (w) => (/^\d{4}-/.test(w) ? w.slice(5).replace("-", "/") : w);
function sparkline(trail) {
  const pts = trail.map((t, i) => ({ i, r: t.rank })).filter((p) => p.r !== null);
  if (pts.length < 2) return "";
  const W = 64, H = 22, n = Math.max(trail.length - 1, 1);
  const rs = pts.map((p) => p.r), lo = Math.min(...rs), hi = Math.max(Math.max(...rs), lo + 3);
  const y = (r) => 3 + ((r - lo) / (hi - lo)) * (H - 6);
  const d = pts.map((p, k) => `${k ? "L" : "M"}${((p.i / n) * (W - 4) + 2).toFixed(1)},${y(p.r).toFixed(1)}`).join(" ");
  const last = pts[pts.length - 1];
  const label = trail.map((t) => `${weekShort(t.week)} ${t.rank ? t.rank + "위" : "순위 밖"}`).join(", ");
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="주차별 순위: ${esc(label)}"><title>${esc(label)}</title><path d="${d}"/><circle cx="${((last.i / n) * (W - 4) + 2).toFixed(1)}" cy="${y(last.r).toFixed(1)}" r="2.6"/></svg>`;
}

function renderRank() {
  const max = Math.max(...current.rankings.map((r) => r.score || 0), 1);
  const weeks = (current.history || []).length;
  const hasPrev = current.rankings.some((x) => x.prev !== null && x.prev !== undefined);
  $("#trend-note").textContent = weeks >= 2 ? `이름 옆 작은 선 = 최근 ${weeks}주 순위 흐름 (선이 올라가면 순위가 오른 것, 점 = 이번 주). 오른쪽 표시 = 지난주 대비 변화`
    : hasPrev ? "이름 옆 작은 선·오른쪽 표시 = 지난주 대비 변화(GenRank 지난주 순위 기준). 더 긴 흐름은 매주 수집이 쌓이며 늘어나요."
    : "지난주 대비 변화와 순위 흐름은 다음 주 수집부터 쌓여요.";
  // 표기만 다른 같은 브랜드(쿠쿠 / Cuckoo Electronics 등) 안내
  const firstByCanon = {};
  for (const r of current.rankings) { const k = canonBrand(r.name); if (!firstByCanon[k]) firstByCanon[k] = r; }
  $("#score-note").textContent = current.rankings.some((r) => r.score !== null) ? "막대 = GenRank 점수(AI 답변에 얼마나 자주, 앞쪽에 나왔는지)를 1위 대비로 표시" : "";
  $("#rank-list").innerHTML = current.rankings.map((r) => `
    <li>
      <span class="rk">${r.rank}</span>
      <div><div class="nm">${esc(r.name)} <a class="gr" href="https://www.genrank.com/ko-kr/e/${encodeURIComponent(r.slug || r.name)}" rel="noopener" title="GenRank.com 원본">GenRank ↗</a> ${sparkline(rankTrail(r.name))}${firstByCanon[canonBrand(r.name)] !== r ? `<span class="same">같은 브랜드로 보임: ${esc(firstByCanon[canonBrand(r.name)].name)} ${firstByCanon[canonBrand(r.name)].rank}위</span>` : ""}</div>${r.score !== null ? `<div class="bar"><i style="width:${Math.max(4, (r.score / max) * 100)}%"></i></div>` : ""}</div>
      ${changeBadge(r)}
    </li>`).join("");
}

function findBrand() {
  const q = $("#find-input").value.trim();
  const box = $("#find-result");
  if (!q) { box.innerHTML = ""; return; }
  const norm = (s) => s.replace(/\s+/g, "").toLowerCase();
  const names = Object.keys(current.mentioned || {});
  const cq = canonBrand(q);
  const same = names.filter((n) => canonBrand(n) === cq);
  const hit = same[0] || names.find((n) => norm(n) === norm(q)) || names.find((n) => norm(n).includes(norm(q)));
  if (!hit) {
    const list = names.slice(0, 12).map(esc).join(", ");
    const tops = (current.citations?.domains || []).slice(0, 3).map((d) => esc(d.domain)).join(", ");
    box.innerHTML = `<div class="no"><b>「${esc(q)}」</b>은(는) 이번 주 이 분야 AI 답변 표본에서 보이지 않았어요.<br><small>이 분야 AI 답변에 나온 브랜드(${names.length}개): ${list}${names.length > 12 ? " …" : ""}</small><br>다음 할 일: AI가 가장 많이 인용한 ${tops ? `<b>${tops}</b>` : "사이트"}에 우리 정보가 정확히 올라가 있는지 확인하세요(아래 ④·⑤).</div>`;
    return;
  }
  const group = names.filter((n) => canonBrand(n) === canonBrand(hit));
  const rank = current.rankings.filter((r) => canonBrand(r.name) === canonBrand(hit)).sort((a, b) => a.rank - b.rank)[0];
  const models = [...new Set(group.flatMap((n) => current.mentioned[n] || []))];
  const trail = rankTrail(rank?.name || hit).filter((t) => t.rank !== null);
  const trailText = trail.length >= 2 ? `<br><small>최근 순위: ${trail.map((t) => `${weekShort(t.week)} ${t.rank}위`).join(" → ")}</small>` : "";
  const alias = group.length > 1 ? `<br><small>같은 브랜드로 묶은 표기: ${group.map(esc).join(", ")}</small>` : "";
  box.innerHTML = `<div class="ok"><b>「${esc(rank?.name || hit)}」</b> ${rank ? `이번 주 <b>${rank.rank}위</b>` : "순위권 밖"}${models.length ? ` · 답변 표본에서 <b>${models.length}곳 AI</b>가 언급 (${models.map(esc).join(", ")})` : ""}${alias}${trailText}</div>`;
}

function renderQuestions() {
  const qs = current.questions || [];
  const sel = $("#q-select");
  if (!qs.length) {
    sel.hidden = true;
    $("#court").innerHTML = `<p class="muted">이번 주 이 분야의 AI별 답변 표본이 없습니다.</p>`;
    setAgreement(null);
    return;
  }
  sel.hidden = false;
  sel.innerHTML = qs.map((q, i) => `<option value="${i}">질문 ${i + 1}: ${esc(q.text)}</option>`).join("");
  const ca = current.agreement;
  $("#cat-agree").innerHTML = ca ? `분야 합의도 <b>${ca.score}점</b> <small>(질문 ${ca.questions}개 평균: ${qs.map((q) => q.agreement ?? "-").join(" · ")})</small>` : "";
  renderCourt(0);
}

function setAgreement(score) {
  const bar = $("#agree-bar");
  if (score === null || score === undefined) { bar.style.width = "0"; $("#agree-text").textContent = "AI 합의도: 자료 부족"; return; }
  bar.style.width = `${Math.max(3, score)}%`;
  const word = score >= 60 ? "AI들의 추천이 꽤 비슷해요" : score >= 30 ? "AI마다 추천이 조금씩 달라요" : "AI마다 추천이 크게 달라요";
  $("#agree-text").textContent = `이 질문의 AI 합의도 ${score}점 — ${word}`;
}

function renderCourt(i) {
  const q = current.questions[i];
  $("#q-text").innerHTML = `“${esc(q.text)}” <small>${q.slug ? `<a href="https://www.genrank.com/ko-kr/q/${encodeURIComponent(q.slug)}" rel="noopener">GenRank 원본 답변 ↗</a> · <a href="q/${encodeURIComponent(q.slug)}/">이 질문만 보기</a>` : ""}</small>`;
  setAgreement(q.agreement);
  const count = {};
  for (const m of q.models) for (const k of new Set(m.brands.slice(0, 3).map(canonBrand))) count[k] = (count[k] || 0) + 1;
  $("#court").innerHTML = q.models.map((m) => `
    <div class="minister">
      <div class="who">${esc(m.model)} 신하</div>
      <ol>${m.brands.slice(0, 3).map((b) => { const c = count[canonBrand(b)] || 0; return `<li class="${c >= 2 ? "common" : ""}">${esc(b)}${c === q.models.length && q.models.length >= 3 ? ` <span class="tag all">만장일치</span>` : ""}</li>`; }).join("")}</ol>
    </div>`).join("") + `<p class="muted small" style="grid-column:1/-1;margin:4px 0 0">굵은 주황 글씨 = 두 곳 이상의 AI가 함께 추천한 브랜드 · 만장일치 = 모든 AI가 상위 3위 안에 꼽은 브랜드 (표기만 다른 같은 브랜드는 같은 것으로 셈)</p>`;
}

function renderSources() {
  const types = current.citations?.types || [];
  if (!types.length) {
    $("#type-bar").innerHTML = ""; $("#type-legend").innerHTML = `<li class="muted">출처 자료가 없습니다.</li>`; $("#domain-list").innerHTML = "";
    return;
  }
  $("#type-bar").innerHTML = types.map((t) => `<span title="${esc(TYPE[t.type]?.label || t.type)} ${pct(t.share)}" style="width:${t.share * 100}%;background:${TYPE[t.type]?.color || "#999"}"></span>`).join("");
  $("#type-legend").innerHTML = types.map((t) => `<li><i style="background:${TYPE[t.type]?.color || "#999"}"></i>${esc(TYPE[t.type]?.label || t.type)} ${pct(t.share)}</li>`).join("")
    + (types.some((t) => t.type === "other") ? `<li class="muted small">기타(미분류) = GenRank가 유형을 분류하지 않은 사이트. 아래 목록에서는 브랜드 공식·대리점, 비교·정보 사이트로 나눠 보여 줘요.</li>` : "");
  $("#domain-list").innerHTML = (current.citations.domains || []).slice(0, 5).map((d) =>
    `<li><a href="https://${esc(d.domain)}" rel="noopener nofollow"><b>${esc(d.domain)}</b></a> <small>${esc(domainLabel(d))}${d.share !== null && d.share !== undefined ? ` · 답변 ${pct(d.share)}에서 인용` : ` · AI 답변 ${d.responses}건에서 인용`}</small></li>`).join("");
}

function renderTodo() {
  const todo = [];
  const types = current.citations?.types || [];
  if (types[0]?.type === "other") {
    const unk = (current.citations?.domains || []).filter((d) => d.type === "other" && domainLabel(d) !== "GenRank").slice(0, 2);
    if (unk.length) todo.push(`AI가 가장 많이 인용한 출처는 유형이 분류되지 않은 사이트예요(${unk.map((d) => `<b>${esc(d.domain)}</b> ${esc(domainLabel(d))}`).join(", ")}). 직접 열어 보고 우리 브랜드가 어떻게 소개돼 있는지 확인하세요. <small>(인용 비중 ${pct(types[0].share)})</small>`);
  }
  types.forEach((t, i) => { if (TYPE[t.type]?.act && todo.length < 2) todo.push(`인용 출처 중 '${TYPE[t.type].label}' 사이트가 ${ORDINAL[i] || `${i + 1}번째로 많아요`}. ${TYPE[t.type].act} <small>(인용 비중 ${pct(t.share)})</small>`); });
  const top = current.citations?.domains?.[0];
  if (top) todo.push(`이 분야에서 AI가 가장 많이 인용한 곳은 <b>${esc(top.domain)}</b>이에요. 그곳에서 우리 브랜드 정보가 정확한지 먼저 확인하세요.`);
  const ag = current.agreement?.score;
  if (ag !== undefined && ag !== null) {
    if (ag < 30) todo.push("AI마다 추천이 크게 달라요. 한 곳의 결과만 보고 판단하지 말고, 여러 AI에 직접 우리 분야를 물어보세요.");
    else if (ag >= 60) todo.push("AI들의 추천이 비슷해요. 상위권이 굳어지는 중이니, 우리만의 대표 상품·특징을 글로 분명하게 적어 두세요.");
  }
  const hasHistory = current.rankings.some((r) => r.prev !== null && r.prev !== undefined);
  const newcomer = hasHistory && current.rankings.find((r) => r.prev === null || r.prev === undefined);
  if (newcomer) todo.push(`이번 주 새로 순위에 들어온 <b>${esc(newcomer.name)}</b>처럼 변화가 있는 분야예요. 다음 주 순위도 확인해 보세요.`);
  $("#todo-list").innerHTML = todo.slice(0, 3).map((t) => `<li>${t}</li>`).join("") || "<li>이번 주 제안할 내용이 없습니다.</li>";
  const k = encodeURIComponent(current.key);
  $("#todo-list").insertAdjacentHTML("afterend", `<p class="actions todo-go" id="todo-go"><a class="btn sm" href="c/${k}/#mybrand">내 브랜드로 이어서 하기 (AI에 바로 묻기·결과 기록·소개 글 뼈대)</a> <a class="btn ghost sm" href="c/${k}/weekly.ics" download>매주 월요일 알림</a></p>`);
  document.querySelectorAll("#todo-go").forEach((el, i, all) => { if (i < all.length - 1) el.remove(); });
}

init();
