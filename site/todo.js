// 미리 그린 페이지의 작은 기능(데이터는 HTML에 이미 들어 있음)
// 1) 할 일 체크 — 이 브라우저에 주차별 저장
// 2) 내 브랜드로 이어서 하기 — 내 브랜드 저장, 질문마다 AI에게 바로 묻기와 결과 기록, AI 질문에 답하는 소개 글 뼈대 복사
// 3) 주소 복사
import { canonBrand } from "./canon.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || "null") ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

async function copy(text, btn, done) {
  try { await navigator.clipboard.writeText(text); if (btn) btn.textContent = done; }
  catch { prompt("아래 내용을 복사하세요", text); }
}

for (const list of document.querySelectorAll(".checks")) {
  const key = `todo:${list.dataset.cat}:${list.dataset.week}`;
  const saved = load(key, {});
  const boxes = [...list.querySelectorAll("input[type=checkbox]")];
  const note = document.createElement("p");
  note.className = "hint done-note";
  list.after(note);
  const update = () => { const n = boxes.filter((b) => b.checked).length; note.textContent = `이번 주 ${boxes.length}개 중 ${n}개 완료${n === boxes.length && n ? " — 다음 주 월요일 새 성적표에서 변화를 확인하세요." : ""}`; };
  for (const b of boxes) {
    b.checked = !!saved[b.dataset.id];
    b.addEventListener("change", () => { saved[b.dataset.id] = b.checked; save(key, saved); update(); });
  }
  update();
}

for (const btn of document.querySelectorAll("[data-copy]")) btn.addEventListener("click", () => copy(btn.dataset.copy, btn, "주소를 복사했어요"));

// ── 내 브랜드로 이어서 하기 ──
const dataEl = document.getElementById("cat-data");
const box = document.getElementById("mybrand");
if (dataEl && box) {
  const D = JSON.parse(dataEl.textContent);
  const input = box.querySelector("input");
  const out = box.querySelector(".my-out");
  const ask = {
    ChatGPT: (q) => `https://chatgpt.com/?q=${encodeURIComponent(q)}`,
    Claude: (q) => `https://claude.ai/new?q=${encodeURIComponent(q)}`,
    Perplexity: (q) => `https://www.perplexity.ai/search?q=${encodeURIComponent(q)}`,
  };

  const render = (brand) => {
    if (!brand) { out.innerHTML = ""; return; }
    const k = canonBrand(brand);
    const ranked = D.rankings.find((r) => canonBrand(r.name) === k);
    const perQ = D.questions.map((q) => ({ ...q, by: q.models.filter((m) => m.brands.some((b) => canonBrand(b) === k)).map((m) => m.model) }));
    const mentioned = perQ.filter((q) => q.by.length);
    const log = load(`asklog:${D.key}`, {});
    const status = ranked
      ? `<b>${esc(brand)}</b>은(는) 이번 주 ${esc(D.name)} <b>${ranked.rank}위</b>${ranked.prev ? ` (지난주 ${ranked.prev}위)` : ""}.`
      : `<b>${esc(brand)}</b>은(는) 이번 주 ${esc(D.name)} Top 10 밖이에요.`;
    const status2 = mentioned.length
      ? ` 대표 질문 ${D.questions.length}개 중 ${mentioned.length}개에서 AI가 상위 3위 안에 꼽았어요.`
      : ` 대표 질문 ${D.questions.length}개 답변 상위 3위에는 아직 없어요. 아래 질문부터 직접 확인해 보세요.`;
    const rows = perQ.map((q, i) => {
      const rec = log[`${D.week}:${i}`];
      return `<li><p class="q-text">“${esc(q.text)}” <small>${q.by.length ? `이번 주 ${q.by.map(esc).join("·")}가 꼽음` : "이번 주 상위 3위에 없음"} · 1위 답: ${esc(q.models.map((m) => m.brands[0]).filter(Boolean)[0] || "-")}</small></p>
<p class="ask">직접 물어보기: ${Object.entries(ask).map(([n, f]) => `<a class="btn ghost sm" href="${f(q.text)}" target="_blank" rel="noopener">${n} ↗</a>`).join(" ")}</p>
<p class="ask">물어본 결과 기록: <button type="button" class="btn ghost sm${rec === "yes" ? " on" : ""}" data-q="${i}" data-v="yes">우리 브랜드 나옴</button> <button type="button" class="btn ghost sm${rec === "no" ? " on" : ""}" data-q="${i}" data-v="no">안 나옴</button></p></li>`;
    }).join("");
    const draft = [
      `[${brand} 소개 글 — AI가 이 분야에서 받는 질문에 답하는 순서로]`,
      `(${D.week} 주간 GenRank.com이 AI에 던진 ${D.name} 질문 기준. 괄호 안을 우리 사실로 채워 공식 블로그·홈페이지 소개 글에 올리세요.)`,
      "",
      ...D.questions.flatMap((q) => [`Q. ${q.text}`, `A. ${brand}는 (이 질문에 답이 되는 이유: 지역·대상·가격·차별점을 한 문장으로) — (근거: 수치·인증·후기 출처)`, ""]),
      `이번 주 AI가 가장 많이 인용한 곳: ${D.domains.slice(0, 3).join(", ") || "-"} — 이 사이트에도 같은 내용이 있는지 확인하기`,
    ].join("\n");
    const history = load(`mine:history`, []).filter((h) => h.key === D.key && canonBrand(h.brand) === k && h.week !== D.week).pop();
    out.innerHTML = `<p class="my-status">${status}${status2}${history ? ` <small>지난번 확인(${esc(history.week)} 주): ${history.rank ? `${history.rank}위` : "Top 10 밖"}</small>` : ""}</p>
<ol class="ask-list">${rows}</ol>
<p class="actions"><button type="button" class="btn" id="draft-copy">AI 질문에 답하는 소개 글 뼈대 복사</button> <a class="btn ghost" href="weekly.ics" download>매주 월요일 확인 알림 (캘린더에 추가)</a></p>
<details><summary>뼈대 미리 보기</summary><pre class="draft">${esc(draft)}</pre></details>`;
    out.querySelector("#draft-copy").addEventListener("click", (e) => copy(draft, e.target, "복사했어요 — 블로그·홈페이지 소개 글에 붙여 넣어 채우세요"));
    for (const b of out.querySelectorAll("[data-q]")) b.addEventListener("click", () => {
      log[`${D.week}:${b.dataset.q}`] = b.dataset.v; save(`asklog:${D.key}`, log);
      for (const s of out.querySelectorAll(`[data-q="${b.dataset.q}"]`)) s.classList.toggle("on", s === b);
    });
    // 첫 화면 '내 성적표'와 다음 방문 비교용 기록
    save("mine", { key: D.key, name: D.name, brand, week: D.week, rank: ranked?.rank || null });
    const hist = load("mine:history", []).filter((h) => !(h.key === D.key && h.week === D.week && canonBrand(h.brand) === k));
    hist.push({ key: D.key, brand, week: D.week, rank: ranked?.rank || null });
    save("mine:history", hist.slice(-30));
  };

  const mine = load("mine", null);
  if (mine?.key === D.key) input.value = mine.brand;
  box.querySelector("form").addEventListener("submit", (e) => { e.preventDefault(); render(input.value.trim()); });
  if (input.value) render(input.value.trim());
}
