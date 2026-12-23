// 주간 게임 '이번 주 AI는 누구를 1위로 꼽았을까?'
// 질문·보기·정답 근거는 미리 그린 HTML에 있고, 여기서는 예측 → 공개 → 기록(이 브라우저) → 결과 카드·주소 공유를 붙입니다.
// 기록은 localStorage에만 저장하며 서버로 보내지 않습니다.

const KEY = "ai1-game-v1";
const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || "null") || { plays: {}, streak: 0, best: 0 }; } catch { return { plays: {}, streak: 0, best: 0 }; } };
const save = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const game = document.querySelector("#game[data-id]");
if (game) { document.body.classList.add("game-on"); setup(game); }

function stats(st, week) {
  const all = Object.values(st.plays);
  const wk = all.filter((p) => p.week === week);
  return { hits: all.filter((p) => p.hit).length, played: all.length, wkHits: wk.filter((p) => p.hit).length, wkPlayed: wk.length };
}

function setup(el) {
  const d = el.dataset;
  const answer = new Set((d.answer || "").split("|").filter(Boolean));
  const buttons = [...el.querySelectorAll(".g-pick")];
  const st = load();
  const prev = st.plays[d.id];
  if (prev) show(prev.pick, false);
  else el.querySelector(".g-reveal")?.removeAttribute("open");
  buttons.forEach((b) => b.addEventListener("click", () => {
    if (load().plays[d.id]) return;
    show(b.dataset.key, true);
  }));
  // 이미 해 본 판은 '다른 질문' 목록에 표시
  document.querySelectorAll("#g-more li[data-slug]").forEach((li) => {
    const id = `${d.week}|${li.dataset.slug}`;
    const p = st.plays[id];
    if (p) li.classList.add(p.hit ? "done-hit" : "done-miss");
  });

  function show(pick, fresh) {
    const hit = answer.has(pick);
    const s = load();
    if (fresh) {
      s.plays[d.id] = { pick, hit, week: d.week, at: Date.now() };
      s.streak = hit ? (s.streak || 0) + 1 : 0;
      s.best = Math.max(s.best || 0, s.streak);
      save(s);
    }
    const pickName = buttons.find((b) => b.dataset.key === pick)?.dataset.name || pick;
    buttons.forEach((b) => {
      b.disabled = true;
      if (answer.has(b.dataset.key)) b.classList.add("right");
      if (b.dataset.key === pick) b.classList.add("mine", hit ? "ok" : "no");
    });
    el.classList.add("played");
    document.body.classList.add("game-done");
    el.querySelector(".g-reveal")?.setAttribute("open", "");
    const t = stats(s, d.week);
    const rounds = Number(d.rounds) || 0;
    el.querySelector(".g-result").innerHTML = `<p class="g-verdict ${hit ? "ok" : "no"}"><b>${hit ? "맞혔어요" : "아쉽게 빗나갔어요"}</b><span>내 예측 ${esc(pickName)} · AI ${esc(d.total)}곳 중 ${esc(d.firsts)}곳의 1위는 ${esc(d.answerName)}</span></p>
<p class="g-stats"><span><b>${s.streak || 0}</b>연속 적중</span><span><b>${s.best || 0}</b>최고 연속</span><span><b>${t.wkHits}/${t.wkPlayed}</b>이번 주 적중${rounds ? ` <small>(${rounds}판 중 ${t.wkPlayed}판)</small>` : ""}</span><span><b>${t.hits}/${t.played}</b>누적</span></p>`;
    const after = el.querySelector(".g-after");
    after.hidden = false;
    after.innerHTML = `<button type="button" class="btn" data-act="share">결과 공유</button> <button type="button" class="btn ghost" data-act="card">결과 카드 저장</button> ${d.next ? `<a class="btn ghost" href="${esc(d.next)}#game">다음 질문</a>` : ""}<p class="muted small g-note"></p>`;
    after.querySelector('[data-act="share"]').onclick = () => share(d, hit, pickName, s, after);
    after.querySelector('[data-act="card"]').onclick = () => saveCard(d, hit, pickName, s, after);
  }
}

function shareText(d, hit, pickName, s) {
  return `이번 주 AI는 누구를 1위로 꼽았을까?\n“${d.q}” (${d.cat})\n내 예측 ${pickName} → ${hit ? "적중" : "빗나감"} · ${s.streak || 0}연속 적중\nAI ${d.total}곳의 실제 답으로 맞혀 보세요`;
}

async function share(d, hit, pickName, s, box) {
  const text = shareText(d, hit, pickName, s);
  const note = box.querySelector(".g-note");
  try {
    if (navigator.share) {
      const blob = await drawCard(d, hit, pickName, s).catch(() => null);
      const file = blob && new File([blob], "ai-1st-pick.png", { type: "image/png" });
      const data = { title: "이번 주 AI는 누구를 1위로 꼽았을까?", text, url: d.share };
      if (file && navigator.canShare?.({ files: [file] })) data.files = [file];
      await navigator.share(data);
      return;
    }
  } catch (e) { if (e?.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(`${text}\n${d.share}`); note.textContent = "공유 문구와 주소를 복사했어요. 메신저에 붙여 넣으세요."; }
  catch { note.textContent = `이 주소를 공유하세요: ${d.share}`; }
}

async function saveCard(d, hit, pickName, s, box) {
  const note = box.querySelector(".g-note");
  try {
    const blob = await drawCard(d, hit, pickName, s);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "ai-1st-pick.png";
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    note.textContent = "결과 카드(1080×1350 그림)를 저장했어요.";
  } catch { note.textContent = "이 브라우저에서는 카드를 만들 수 없어요. '결과 공유'로 주소를 보내 주세요."; }
}

// 한글은 글자 단위로 줄을 나눕니다.
function wrap(ctx, text, max) {
  const lines = []; let line = "";
  for (const ch of text) {
    if (ctx.measureText(line + ch).width > max && line) { lines.push(line); line = ch.trimStart(); } else line += ch;
  }
  if (line) lines.push(line);
  return lines;
}

async function drawCard(d, hit, pickName, s) {
  try { await document.fonts?.ready; } catch {}
  const W = 1080, H = 1350, c = document.createElement("canvas");
  c.width = W; c.height = H;
  const x = c.getContext("2d");
  const F = (w, z) => `${w} ${z}px Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
  x.fillStyle = "#faf7f2"; x.fillRect(0, 0, W, H);
  x.fillStyle = "#1d1b19"; x.fillRect(0, 0, W, 16);
  x.fillStyle = "#c2410c"; x.font = F(800, 34); x.fillText(`${d.week} 주간 · ${d.cat}`, 80, 120);
  x.fillStyle = "#1d1b19"; x.font = F(900, 64);
  ["이번 주 AI는", "누구를 1위로 꼽았을까?"].forEach((l, i) => x.fillText(l, 80, 210 + i * 80));
  x.font = F(700, 48); x.fillStyle = "#3f3a35";
  let y = 430;
  wrap(x, `“${d.q}”`, W - 160).slice(0, 4).forEach((l) => { x.fillText(l, 80, y); y += 66; });
  y += 30;
  x.fillStyle = "#fff"; x.strokeStyle = "#1d1b19"; x.lineWidth = 4;
  x.beginPath(); x.roundRect ? x.roundRect(80, y, W - 160, 300, 28) : x.rect(80, y, W - 160, 300); x.fill(); x.stroke();
  x.fillStyle = "#6f6a63"; x.font = F(700, 34); x.fillText("내 예측", 120, y + 70);
  x.fillStyle = "#1d1b19"; x.font = F(900, 56); x.fillText(wrap(x, pickName, W - 420)[0], 120, y + 140);
  x.fillStyle = hit ? "#15803d" : "#b91c1c"; x.font = F(900, 56); x.textAlign = "right"; x.fillText(hit ? "적중" : "빗나감", W - 120, y + 140); x.textAlign = "left";
  x.fillStyle = "#6f6a63"; x.font = F(700, 34); x.fillText(`AI ${d.total}곳 중 ${d.firsts}곳의 1위`, 120, y + 215);
  x.fillStyle = "#1d1b19"; x.font = F(800, 40); x.fillText(wrap(x, d.answerName, W - 300)[0], 120, y + 268);
  y += 380;
  x.fillStyle = "#1d1b19"; x.font = F(900, 96); x.fillText(String(s.streak || 0), 80, y + 60);
  const sw = x.measureText(String(s.streak || 0)).width;
  x.font = F(700, 36); x.fillText("연속 적중", 80 + sw + 20, y + 50);
  x.fillStyle = "#6f6a63"; x.font = F(600, 30); x.fillText(`최고 ${s.best || 0}연속`, 80, y + 120);
  x.fillStyle = "#6f6a63"; x.font = F(600, 28);
  x.fillText("데이터: GenRank.com 주간 AI 답변 · 우리 브랜드 AI 성적표", 80, H - 110);
  x.fillText(d.share.replace(/^https?:\/\//, "").replace(/q\/.*$/, ""), 80, H - 66);
  return await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("no blob"))), "image/png"));
}
