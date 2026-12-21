// 우리 브랜드 AI 성적표 — 저장된 주간 데이터(data/)만 읽는 정적 화면. API 키는 쓰지 않습니다.

const TYPE = {
  portal: { label: "포털·블로그", color: "#16a34a", tip: "블로그·포털 글을 AI가 가장 많이 인용해요. 공식 블로그나 소개 글에 제품·서비스 이름, 가격, 핵심 특징을 문장으로 최신화해 두세요." },
  community: { label: "커뮤니티", color: "#2563eb", tip: "커뮤니티 후기를 AI가 자주 참고해요. 사용자 후기가 쌓이는 커뮤니티에서 우리 제품·서비스 정보가 정확히 보이는지 확인하세요." },
  directory: { label: "업체·서비스 정보", color: "#f59e0b", tip: "업체·서비스 정보 페이지(지도·앱스토어·비교 사이트)를 AI가 참고해요. 등록된 소개·가격·연락처가 최신인지 점검하세요." },
  media: { label: "언론", color: "#dc2626", tip: "언론·매거진 기사가 자주 인용돼요. 소개된 기사가 있다면 공식 소개 페이지에 함께 연결해 두세요." },
  social: { label: "SNS", color: "#db2777", tip: "SNS 게시물이 인용돼요. 이미지에만 의존하지 말고 게시글 본문에 제품·서비스 이름과 특징을 글자로 적어 두세요." },
  shopping: { label: "쇼핑", color: "#7c3aed", tip: "쇼핑·판매 페이지가 인용돼요. 상세 페이지의 제품 설명을 구체적으로 써 두세요." },
  reference: { label: "백과·참고", color: "#0891b2", tip: "백과·참고 사이트가 인용돼요. 분야 상식형 질문에서는 정확한 용어와 설명을 쓴 글이 유리할 수 있어요." },
  public: { label: "공공기관", color: "#475569", tip: "공공기관 정보가 인용돼요. 공공 플랫폼에 등록된 정보가 있다면 최신인지 확인하세요." },
  other: { label: "기타", color: "#a8a29e", tip: "" },
};

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pct = (x) => (x === null || x === undefined || Number.isNaN(x) ? "-" : `${Math.round(x * 100)}%`);
const weekLabel = (w) => (w ? `${w} 주간 데이터` : "기준 주차 정보 없음");

let index = null;
let current = null;

async function getJSON(path) {
  const r = await fetch(path, { cache: "no-cache" });
  if (!r.ok) throw new Error(`${path} ${r.status}`);
  return r.json();
}

async function init() {
  const repo = document.querySelector('meta[name="repo"]')?.content || guessRepo();
  if (repo) $("#repo-link").href = repo; else $("#repo-link").remove();
  try {
    index = await getJSON("data/index.json");
  } catch {
    $("#loading").textContent = "아직 이번 주 데이터가 없습니다. 잠시 후 다시 열어 주세요.";
    return;
  }
  if (index.meta?.sample) $("#sample-banner").hidden = false;
  $("#f-week").textContent = weekLabel(index.meta?.week_start);
  $("#f-method").textContent = [index.meta?.methodology_version ? `방법론 ${index.meta.methodology_version}` : "", index.meta?.commit ? `빌드 ${index.meta.commit}` : ""].filter(Boolean).join(" · ");
  renderSplit();

  const list = $("#cat-list");
  for (const c of index.categories) list.insertAdjacentHTML("beforeend", `<option value="${esc(c.name)}">`);
  const chips = $("#chips");
  for (const c of index.categories) chips.insertAdjacentHTML("beforeend", `<button type="button" class="chip" data-key="${esc(c.key)}">${esc(c.name)}</button>`);
  chips.addEventListener("click", (e) => { const k = e.target.closest(".chip")?.dataset.key; if (k) openCategory(k); });
  $("#cat-input").addEventListener("change", (e) => {
    const v = e.target.value.trim();
    const hit = index.categories.find((c) => c.name === v) || index.categories.find((c) => c.name.includes(v));
    if (hit) openCategory(hit.key);
    else if (v) { $("#loading").hidden = false; $("#loading").textContent = `「${v}」 분야는 이번 주 목록에 없어요. 위 버튼 중에서 골라 보세요.`; }
  });
  $("#find-btn").addEventListener("click", findStore);
  $("#find-input").addEventListener("keydown", (e) => { if (e.key === "Enter") findStore(); });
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
  box.innerHTML = `<b>이번 주 AI 의견이 가장 갈린 분야</b> <small>(합의도가 낮을수록 아직 1위가 굳지 않은 분야)</small><br>` +
    rows.map((c) => `<button type="button" class="link" data-key="${esc(c.key)}">${esc(c.name)} ${c.agreement}점</button>`).join(" · ");
  box.addEventListener("click", (e) => { const k = e.target.closest(".link")?.dataset.key; if (k) openCategory(k); });
}

let openSeq = 0;
async function openCategory(key) {
  const seq = ++openSeq;
  $("#loading").hidden = false;
  $("#loading").textContent = "불러오는 중…";
  let data;
  try {
    data = await getJSON(`data/c/${encodeURIComponent(key)}.json`);
  } catch {
    if (seq === openSeq) $("#loading").textContent = "이 분야 데이터를 불러오지 못했습니다.";
    return;
  }
  if (seq !== openSeq) return; // 더 늦게 누른 분야가 있으면 무시
  current = data;
  history.replaceState(null, "", `#${encodeURIComponent(key)}`);
  document.querySelectorAll(".chip").forEach((c) => c.classList.toggle("on", c.dataset.key === key));
  $("#cat-input").value = current.name;
  $("#loading").hidden = true;
  $("#report").hidden = false;
  $("#r-title").textContent = `${current.name} — 이번 주 AI 성적표`;
  $("#r-week").textContent = `${weekLabel(current.week_start || index.meta?.week_start)} · 출처: GenRank.com`;
  renderRank();
  $("#find-result").innerHTML = "";
  $("#find-input").value = "";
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
  const h = (current.history || []).map((w) => ({ week: w.week, rank: w.ranks?.[name] ?? null }));
  return h.some((x) => x.rank !== null) ? h : [];
}
function sparkline(trail) {
  const pts = trail.map((t, i) => ({ i, r: t.rank })).filter((p) => p.r !== null);
  if (pts.length < 2) return "";
  const W = 64, H = 22, n = Math.max(trail.length - 1, 1);
  const rs = pts.map((p) => p.r), lo = Math.min(...rs), hi = Math.max(Math.max(...rs), lo + 3);
  const y = (r) => 3 + ((r - lo) / (hi - lo)) * (H - 6);
  const d = pts.map((p, k) => `${k ? "L" : "M"}${((p.i / n) * (W - 4) + 2).toFixed(1)},${y(p.r).toFixed(1)}`).join(" ");
  const last = pts[pts.length - 1];
  const label = trail.map((t) => `${t.week.slice(5).replace("-", "/")} ${t.rank ? t.rank + "위" : "순위 밖"}`).join(", ");
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="주차별 순위: ${esc(label)}"><title>${esc(label)}</title><path d="${d}"/><circle cx="${((last.i / n) * (W - 4) + 2).toFixed(1)}" cy="${y(last.r).toFixed(1)}" r="2.6"/></svg>`;
}

function renderRank() {
  const max = Math.max(...current.rankings.map((r) => r.score || 0), 1);
  const weeks = (current.history || []).length;
  const hasPrev = current.rankings.some((x) => x.prev !== null && x.prev !== undefined);
  $("#trend-note").textContent = weeks >= 2 ? `이름 옆 작은 선 = 최근 ${weeks}주 순위 흐름 (선이 올라가면 순위가 오른 것, 점 = 이번 주). 오른쪽 표시 = 지난주 대비 변화`
    : hasPrev ? "오른쪽 표시 = 지난주 대비 변화" : "지난주 대비 변화와 순위 흐름은 다음 주 수집부터 쌓여요.";
  $("#score-note").textContent = current.rankings.some((r) => r.score !== null) ? "막대 = GenRank 점수(AI 답변에 얼마나 자주, 앞쪽에 나왔는지)를 1위 대비로 표시" : "";
  $("#rank-list").innerHTML = current.rankings.map((r) => `
    <li>
      <span class="rk">${r.rank}</span>
      <div><div class="nm">${esc(r.name)} ${sparkline(rankTrail(r.name))}</div>${r.score !== null ? `<div class="bar"><i style="width:${Math.max(4, (r.score / max) * 100)}%"></i></div>` : ""}</div>
      ${changeBadge(r)}
    </li>`).join("");
}

function findStore() {
  const q = $("#find-input").value.trim();
  const box = $("#find-result");
  if (!q) { box.innerHTML = ""; return; }
  const norm = (s) => s.replace(/\s+/g, "").toLowerCase();
  const names = Object.keys(current.mentioned || {});
  const hit = names.find((n) => norm(n) === norm(q)) || names.find((n) => norm(n).includes(norm(q)));
  if (!hit) {
    box.innerHTML = `<div class="no"><b>「${esc(q)}」</b>은(는) 이번 주 이 분야 AI 답변 표본에서 보이지 않았어요.<br>아래 <b>④ 출처</b>와 <b>⑤ 할 일</b>을 참고해, AI가 자주 인용하는 곳에 우리 정보를 정확히 올려 두세요.</div>`;
    return;
  }
  const rank = current.rankings.find((r) => r.name === hit);
  const models = current.mentioned[hit] || [];
  const trail = rankTrail(hit).filter((t) => t.rank !== null);
  const trailText = trail.length >= 2 ? `<br><small>최근 순위: ${trail.map((t) => `${t.week.slice(5).replace("-", "/")} ${t.rank}위`).join(" → ")}</small>` : "";
  box.innerHTML = `<div class="ok"><b>「${esc(hit)}」</b> ${rank ? `이번 주 <b>${rank.rank}위</b>` : "순위권 밖"}${models.length ? ` · 답변 표본에서 <b>${models.length}곳 AI</b>가 언급 (${models.map(esc).join(", ")})` : ""}${trailText}</div>`;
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
  renderCourt(0);
}

function setAgreement(score) {
  const bar = $("#agree-bar");
  if (score === null || score === undefined) { bar.style.width = "0"; $("#agree-text").textContent = "AI 합의도: 자료 부족"; return; }
  bar.style.width = `${Math.max(3, score)}%`;
  const word = score >= 60 ? "AI들의 추천이 꽤 비슷해요" : score >= 30 ? "AI마다 추천이 조금씩 달라요" : "AI마다 추천이 크게 달라요";
  $("#agree-text").textContent = `AI 합의도 ${score}점 — ${word}`;
}

function renderCourt(i) {
  const q = current.questions[i];
  $("#q-text").textContent = `“${q.text}”`;
  setAgreement(q.agreement);
  const count = {};
  for (const m of q.models) for (const b of m.brands.slice(0, 3)) count[b] = (count[b] || 0) + 1;
  $("#court").innerHTML = q.models.map((m) => `
    <div class="minister">
      <div class="who">${esc(m.model)} 신하</div>
      <ol>${m.brands.slice(0, 3).map((b) => `<li class="${count[b] >= 2 ? "common" : ""}">${esc(b)}${count[b] === q.models.length && q.models.length >= 3 ? ` <span class="tag all">만장일치</span>` : ""}</li>`).join("")}</ol>
    </div>`).join("") + `<p class="muted small" style="grid-column:1/-1;margin:4px 0 0">굵은 주황 글씨 = 두 곳 이상의 AI가 함께 추천한 브랜드 · 만장일치 = 모든 AI가 상위 3위 안에 꼽은 브랜드</p>`;
}

function renderSources() {
  const types = current.citations?.types || [];
  if (!types.length) {
    $("#type-bar").innerHTML = ""; $("#type-legend").innerHTML = `<li class="muted">출처 자료가 없습니다.</li>`; $("#domain-list").innerHTML = "";
    return;
  }
  $("#type-bar").innerHTML = types.map((t) => `<span title="${esc(TYPE[t.type]?.label || t.type)} ${pct(t.share)}" style="width:${t.share * 100}%;background:${TYPE[t.type]?.color || "#999"}"></span>`).join("");
  $("#type-legend").innerHTML = types.map((t) => `<li><i style="background:${TYPE[t.type]?.color || "#999"}"></i>${esc(TYPE[t.type]?.label || t.type)} ${pct(t.share)}</li>`).join("");
  $("#domain-list").innerHTML = (current.citations.domains || []).slice(0, 5).map((d) =>
    `<li><b>${esc(d.domain)}</b> <small>${esc(TYPE[d.type]?.label || "")}${d.share !== null && d.share !== undefined ? ` · 답변 ${pct(d.share)}에서 인용` : ` · 표본 답변 ${d.responses}개에서 인용`}</small></li>`).join("");
}

function renderTodo() {
  const todo = [];
  const types = current.citations?.types || [];
  for (const t of types.filter((t) => TYPE[t.type]?.tip).slice(0, 2)) todo.push(`${TYPE[t.type].tip} <small>(인용 비중 ${pct(t.share)})</small>`);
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
}

init();
