// 사장님 AI 성적표 — 저장된 주간 데이터(data/)만 읽는 정적 화면. API 키는 쓰지 않습니다.

const TYPE = {
  portal: { label: "포털·블로그", color: "#16a34a", tip: "네이버 블로그 같은 포털 콘텐츠를 AI가 가장 많이 인용해요. 가게 블로그·소개 글에 메뉴, 가격, 위치, 영업시간을 문장으로 최신화해 두세요." },
  community: { label: "커뮤니티", color: "#2563eb", tip: "카페·커뮤니티 후기를 AI가 자주 참고해요. 손님 후기가 쌓이는 동네 커뮤니티에 정확한 가게 정보가 보이도록 관리하세요." },
  directory: { label: "지도·업체정보", color: "#f59e0b", tip: "지도·업체 정보 페이지를 AI가 참고해요. 지도 앱의 가게 정보(영업시간·사진·메뉴·전화번호)를 오늘 날짜 기준으로 점검하세요." },
  media: { label: "언론", color: "#dc2626", tip: "언론·매거진 기사가 자주 인용돼요. 지역 신문·매거진에 소개된 적이 있다면 가게 소개 글에 그 기사를 함께 연결해 두세요." },
  social: { label: "SNS", color: "#db2777", tip: "SNS 게시물이 인용돼요. 인스타그램 사진에만 의존하지 말고, 게시글 본문에 메뉴 이름과 위치를 글자로 적어 두세요." },
  shopping: { label: "쇼핑", color: "#7c3aed", tip: "쇼핑·판매 페이지가 인용돼요. 온라인 판매 상세 페이지의 제품 설명을 구체적으로 써 두세요." },
  reference: { label: "백과·참고", color: "#0891b2", tip: "백과·참고 사이트가 인용돼요. 업종 상식형 질문에서는 정확한 용어와 설명을 쓴 글이 유리할 수 있어요." },
  public: { label: "공공기관", color: "#475569", tip: "공공기관 정보가 인용돼요. 지자체·공공 플랫폼의 업체 등록 정보가 있다면 최신인지 확인하세요." },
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
  $("#f-method").textContent = index.meta?.methodology_version ? `방법론 ${index.meta.methodology_version}` : "";

  const list = $("#cat-list");
  for (const c of index.categories) list.insertAdjacentHTML("beforeend", `<option value="${esc(c.name)}">`);
  const chips = $("#chips");
  for (const c of index.categories.slice(0, 8)) chips.insertAdjacentHTML("beforeend", `<button class="chip" data-key="${esc(c.key)}">${esc(c.name)}</button>`);
  chips.addEventListener("click", (e) => { const k = e.target.closest(".chip")?.dataset.key; if (k) openCategory(k); });
  $("#cat-input").addEventListener("change", (e) => {
    const v = e.target.value.trim();
    const hit = index.categories.find((c) => c.name === v) || index.categories.find((c) => c.name.includes(v));
    if (hit) openCategory(hit.key);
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

async function openCategory(key) {
  $("#loading").hidden = false;
  $("#loading").textContent = "불러오는 중…";
  try {
    current = await getJSON(`data/c/${encodeURIComponent(key)}.json`);
  } catch {
    $("#loading").textContent = "이 업종 데이터를 불러오지 못했습니다.";
    return;
  }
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
  if (noHistory) return `<span class="chg same">–</span>`;
  if (r.prev === null || r.prev === undefined) return `<span class="chg new">NEW</span>`;
  const d = r.prev - r.rank;
  if (d > 0) return `<span class="chg up">▲${d}</span>`;
  if (d < 0) return `<span class="chg down">▼${-d}</span>`;
  return `<span class="chg same">–</span>`;
}

function renderRank() {
  const max = Math.max(...current.rankings.map((r) => r.score || 0), 1);
  $("#rank-list").innerHTML = current.rankings.map((r) => `
    <li>
      <span class="rk">${r.rank}</span>
      <div><div class="nm">${esc(r.name)}</div>${r.score !== null ? `<div class="bar"><i style="width:${Math.max(4, (r.score / max) * 100)}%"></i></div>` : ""}</div>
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
    box.innerHTML = `<div class="no"><b>「${esc(q)}」</b>은(는) 이번 주 이 업종 AI 답변 표본에서 보이지 않았어요.<br>아래 <b>④ 출처</b>와 <b>⑤ 할 일</b>을 참고해, AI가 자주 인용하는 곳에 가게 정보를 정확히 올려 두세요.</div>`;
    return;
  }
  const rank = current.rankings.find((r) => r.name === hit);
  const models = current.mentioned[hit] || [];
  box.innerHTML = `<div class="ok"><b>「${esc(hit)}」</b> ${rank ? `이번 주 <b>${rank.rank}위</b>` : "순위권 밖"}${models.length ? ` · 답변 표본에서 <b>${models.length}곳 AI</b>가 언급 (${models.map(esc).join(", ")})` : ""}</div>`;
}

function renderQuestions() {
  const qs = current.questions || [];
  const sel = $("#q-select");
  if (!qs.length) {
    sel.hidden = true;
    $("#court").innerHTML = `<p class="muted">이번 주 이 업종의 AI별 답변 표본이 없습니다.</p>`;
    setAgreement(null);
    return;
  }
  sel.hidden = false;
  sel.innerHTML = qs.map((q, i) => `<option value="${i}">질문: ${esc(q.text)}</option>`).join("");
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
  setAgreement(q.agreement);
  const count = {};
  for (const m of q.models) for (const b of m.brands.slice(0, 3)) count[b] = (count[b] || 0) + 1;
  $("#court").innerHTML = q.models.map((m) => `
    <div class="minister">
      <div class="who">${esc(m.model)} 신하</div>
      <ol>${m.brands.slice(0, 3).map((b) => `<li class="${count[b] >= 2 ? "common" : ""}">${esc(b)}</li>`).join("")}</ol>
    </div>`).join("") + `<p class="muted small" style="grid-column:1/-1;margin:4px 0 0">굵은 주황 글씨 = 두 곳 이상의 AI가 함께 추천한 가게</p>`;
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
    `<li><b>${esc(d.domain)}</b> <small>${esc(TYPE[d.type]?.label || "")}${d.share !== null ? ` · 답변 ${pct(d.share)}에서 인용` : ` · ${d.responses}개 답변`}</small></li>`).join("");
}

function renderTodo() {
  const todo = [];
  const types = current.citations?.types || [];
  for (const t of types.filter((t) => TYPE[t.type]?.tip).slice(0, 2)) todo.push(`${TYPE[t.type].tip} <small>(인용 비중 ${pct(t.share)})</small>`);
  const top = current.citations?.domains?.[0];
  if (top) todo.push(`이 업종에서 AI가 가장 많이 인용한 곳은 <b>${esc(top.domain)}</b>이에요. 그곳에서 우리 가게 정보가 정확한지 먼저 확인하세요.`);
  const ag = current.agreement?.score;
  if (ag !== undefined && ag !== null) {
    if (ag < 30) todo.push("AI마다 추천이 크게 달라요. 한 곳의 결과만 보고 판단하지 말고, 여러 AI에 직접 우리 업종을 물어보세요.");
    else if (ag >= 60) todo.push("AI들의 추천이 비슷해요. 상위권이 굳어지는 중이니, 우리 가게만의 대표 메뉴·특징을 글로 분명하게 적어 두세요.");
  }
  const hasHistory = current.rankings.some((r) => r.prev !== null && r.prev !== undefined);
  const newcomer = hasHistory && current.rankings.find((r) => r.prev === null || r.prev === undefined);
  if (newcomer) todo.push(`이번 주 새로 순위에 들어온 <b>${esc(newcomer.name)}</b>처럼 변화가 있는 업종이에요. 다음 주 순위도 확인해 보세요.`);
  $("#todo-list").innerHTML = todo.slice(0, 3).map((t) => `<li>${t}</li>`).join("") || "<li>이번 주 제안할 내용이 없습니다.</li>";
}

init();
