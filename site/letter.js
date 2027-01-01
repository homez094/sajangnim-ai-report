// 첫 화면: 분야 → 받는 곳 → 글 채우기 → 보내기 → 답장 챙기기. 입력과 기록은 이 브라우저에만 저장합니다.
import { addresses, backLine, blankParts, buildLetter, doneLabel, evidence, firstPick, freshNote, homeName, KIND, ownChannel, newsLine, reach, weekChange, whereText } from "./letter-core.js";

const $ = (s) => document.querySelector(s);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || "null") ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const GR = "https://www.genrank.com/ko-kr";
const form = { brand: $("#f-brand"), fact: $("#f-fact"), proof: $("#f-proof") };
const status = $("#status");
const cache = new Map();
let rep, list, a, chosen = {}, letter;

// 느린 응답은 4초 뒤 알리고, 15초가 지나면 멈춥니다.
async function getCategory(key, onSlow) {
  if (cache.has(key)) return cache.get(key);
  const ctrl = new AbortController();
  const slow = setTimeout(() => onSlow?.(), 4000), stop = setTimeout(() => ctrl.abort(), 15000);
  try {
    const r = await fetch(`data/c/${encodeURIComponent(key)}.json`, { signal: ctrl.signal, cache: "no-cache" });
    if (!r.ok) throw new Error(r.status === 404 ? "이번 주 자료가 아직 없습니다." : `서버가 ${r.status} 오류를 보냈습니다.`);
    const data = await r.json();
    cache.set(key, data);
    return data;
  } catch (e) {
    throw new Error(e.name === "AbortError" ? "15초가 넘도록 답이 없습니다." : e instanceof TypeError ? "인터넷 연결을 확인해 주세요." : e.message);
  } finally { clearTimeout(slow); clearTimeout(stop); }
}

// 받는 곳 목록: 여러 AI가 읽은 5곳. 아래 '알게 된 것'에서 고른 사이트가 5곳 밖이면 끝에 붙입니다.
function pickList(data, want) {
  const l = addresses(data);
  if (!want || l.some((x) => x.domain === want)) return l;
  const x = addresses(data, 99).find((y) => y.domain === want);
  return x ? [...l, x] : l;
}

async function openCategory(key, want = "") {
  status.textContent = "받는 곳을 찾는 중입니다.";
  try {
    const data = await getCategory(key, () => (status.textContent = "응답이 늦어지고 있습니다. 조금만 기다려 주세요."));
    if ($("#cat").value !== key) return;
    rep = data; list = pickList(rep, want); a = list.find((x) => x.domain === want) || firstPick(list);
    status.textContent = "";
    if (!a) { $("#to").replaceChildren(); $("#work").hidden = true; status.textContent = "이번 주 이 분야에는 AI가 출처로 쓴 사이트 자료가 없습니다. 다른 분야를 골라 주세요."; return; }
    $("#work").hidden = false;
    renderAddresses(); renderLetter(true);
    save("letter:cat", key);
  } catch (e) {
    if ($("#cat").value !== key) return;
    $("#work").hidden = true; $("#to").replaceChildren();
    status.textContent = `받는 곳을 불러오지 못했습니다. ${e.message} `;
    const b = el("button", "다시 시도"); b.type = "button"; b.onclick = () => openCategory(key, want); status.append(b);
  }
}

function renderAddresses() {
  const news = $("#news"); if (news) news.textContent = newsLine(rep, list);
  $("#to").replaceChildren(...list.map((x) => {
    const li = el("li"), lab = el("label"), r = el("input"), box = el("span");
    r.type = "radio"; r.name = "to"; r.value = x.domain; r.checked = x === a;
    r.onchange = () => { a = x; renderLetter(true); };
    box.append(el("b", x.domain), el("small", `${x.about || KIND[x.kind].label} · ${reach(x)}`));
    const n = el("em", x.models ? `AI ${x.models}곳` : `${x.responses}건`), c = weekChange(rep, x);
    if (c) n.append(el("i", c.text));
    lab.append(r, box, n);
    const e = evidence(rep, x), src = link(`${e.text} ↗`, e.href); src.className = "src"; src.setAttribute("aria-label", e.label);
    li.append(lab, src); return li;
  }));
}

const kindNow = () => (a.kind === "check" ? chosen[a.domain] || "check" : a.kind);
const link = (text, href) => { const l = el("a", text); l.href = href; l.rel = "noopener"; return l; };

const today = () => { const d = new Date(), p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };

function renderLetter(changed) {
  const kind = kindNow(), week = rep.week_start;
  const q = a.cited[0] || rep.questions?.[0];
  letter = buildLetter({ kind, a, category: rep.name, week, question: q?.text || rep.name, brand: form.brand.value, fact: form.fact.value, proof: form.proof.value, date: today() });
  const why = $("#why");
  why.replaceChildren(a.about ? `${a.domain}: ${a.about}. ` : "", a.cited[0] ? `이번 주 “${a.cited[0].text}”에 답할 때 ${a.cited[0].by.join(", ")}가 이곳을 출처로 썼습니다. ` : `이번 주 ${rep.name} 답변에서 출처로 쓰였습니다. `,
    link(a.cited[0] ? "GenRank.com에서 답변 보기" : "GenRank.com에서 분야 보기", a.cited[0]?.slug ? `${GR}/q/${encodeURIComponent(a.cited[0].slug)}` : `${GR}/c/${encodeURIComponent(rep.key)}`));
  $("#ask-kind").hidden = a.kind !== "check";
  $("#visit").href = `https://${a.domain}`;
  document.querySelectorAll("[data-kind]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.kind === kind)));
  const ready = kind !== "check";
  $("#sheet").hidden = !ready; $("#send").hidden = !ready;
  if (!ready) return;
  $("#job").textContent = KIND[kind].job;
  $("#domain").textContent = homeName(kind, a.domain);
  $("#mark").replaceChildren(el("b", a.models ? `AI ${a.models}곳` : `${a.responses}건`), "이번 주 읽음");
  $("#subject").replaceChildren(...withBlanks(letter.title)); $("#body").replaceChildren(...withBlanks(letter.body));
  $("#go").hidden = kind === "own";
  $("#go").href = KIND[kind].mail ? `mailto:?subject=${encodeURIComponent(letter.title)}&body=${encodeURIComponent(letter.body)}` : `https://${a.domain}`;
  $("#go").textContent = KIND[kind].mail ? "메일 앱에서 열기" : `${a.domain} 열기`;
  $("#where").textContent = whereText(kind);
  $("#done").textContent = doneLabel(kind);
  if (changed) { const s = $("#sheet"); s.classList.remove("changed"); void s.offsetWidth; s.classList.add("changed"); }
}

// 아직 안 채운 빈칸은 눌러서 그 입력칸으로 갈 수 있는 버튼으로 보여 줍니다.
const BLANK_LABEL = { brand: "브랜드 이름 칸으로 가서 채우기", fact: "사실 한 가지 칸으로 가서 채우기" };
function withBlanks(text) {
  return blankParts(text).map((p) => {
    if (!p.blank) return p.text;
    const b = el("button", p.text, "blank"); b.type = "button"; b.dataset.for = p.blank; b.setAttribute("aria-label", BLANK_LABEL[p.blank]);
    return b;
  });
}
$("#sheet")?.addEventListener("click", (e) => {
  const k = e.target.closest?.(".blank")?.dataset.for;
  if (!k || !form[k]) return;
  form[k].scrollIntoView({ behavior: "smooth", block: "center" });
  form[k].focus({ preventScroll: true });
});

function missing() {
  for (const [k, msg] of [["brand", "브랜드 이름을 넣어 주세요."], ["fact", "손님이 확인할 수 있는 사실을 한 가지 적어 주세요."]]) {
    if (!form[k].value.trim()) { $("#note").textContent = msg; form[k].focus(); return true; }
  }
  return false;
}
$("#copy").onclick = async () => {
  if (missing()) return;
  try { await navigator.clipboard.writeText(`${letter.title}\n\n${letter.body}`); $("#note").textContent = `복사했습니다. ${ownChannel(kindNow()) ? "올린" : "보낸"} 뒤에는 ‘${doneLabel(kindNow())}’를 눌러 두세요.`; }
  catch { getSelection().selectAllChildren($("#body")); $("#note").textContent = "자동 복사가 막혀 있어 본문을 선택해 두었습니다. 직접 복사해 주세요."; }
};
$("#go").onclick = (e) => { if (missing()) e.preventDefault(); };
$("#done").onclick = () => {
  if (missing()) return;
  const all = load("letters:v1", []);
  all.unshift({ id: Date.now(), key: rep.key, category: rep.name, domain: homeName(kindNow(), a.domain), source: a.domain, job: KIND[kindNow()].job, brand: form.brand.value.trim(), week: rep.week_start, models: a.models || 0, responses: a.responses, state: "" });
  $("#note").textContent = save("letters:v1", all.slice(0, 40)) ? "보낸 편지함에 넣었습니다." : "이 브라우저가 저장을 막고 있어 기록하지 못했습니다.";
  renderSent(); renderBack();
};
document.querySelectorAll("[data-kind]").forEach((b) => (b.onclick = () => { chosen[a.domain] = b.dataset.kind; save("letter:kinds", chosen); renderLetter(true); }));

// 일주일 뒤 오전 10시에 답장을 확인하도록 휴대폰 달력에 넣는 파일
function reminder(x) {
  const d = new Date(x.id + 7 * 864e5), p = (n) => String(n).padStart(2, "0");
  const day = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`;
  const clean = (s) => String(s).replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, " ");
  const text = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ai-letter//KO", "BEGIN:VEVENT", `UID:${x.id}@ai-letter`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, "")}`, `DTSTART:${day}T010000Z`, "DURATION:PT10M", `SUMMARY:${clean(`${x.domain} 답장 확인`)}`, `DESCRIPTION:${clean(`${x.brand} ${x.job} ${location.origin}${location.pathname}`)}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const l = el("a"); l.href = URL.createObjectURL(new Blob([text], { type: "text/calendar" })); l.download = "reply-check.ics";
  document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(l.href), 5000);
}

function renderSent() {
  const all = load("letters:v1", []);
  $("#sent-empty").hidden = all.length > 0;
  $("#sent-list").replaceChildren(...all.map((x) => {
    const li = el("li"), info = el("p", `${new Date(x.id).toLocaleDateString("ko-KR")} · ${x.category} · ${x.job}`), diff = el("p");
    li.append(el("b", x.domain), info, diff);
    for (const s of ["답장 받음", "반영됨", "답 없음"]) {
      const b = el("button", s); b.type = "button"; b.setAttribute("aria-pressed", String(x.state === s));
      b.onclick = () => { save("letters:v1", load("letters:v1", []).map((y) => (y.id === x.id ? { ...y, state: y.state === s ? "" : s } : y))); renderSent(); renderBack(); };
      li.append(b);
    }
    const cal = el("button", "7일 뒤 달력 알림"); cal.type = "button"; cal.onclick = () => reminder(x); li.append(cal);
    getCategory(x.key).then((r) => {
      if (r.week_start === x.week) { diff.textContent = `보낸 주(${x.week})에 AI ${x.models}곳, 답변 ${x.responses}건이 ${x.source}를 출처로 썼습니다. 다음 측정이 나오면 바뀐 수를 보여 드립니다.`; return; }
      const now = r.citations?.domains?.find((d) => d.domain === x.source);
      diff.textContent = now ? `보낸 주 AI ${x.models}곳, 답변 ${x.responses}건 → ${r.week_start} 주 AI ${now.models || 0}곳, 답변 ${now.responses}건` : `${r.week_start} 주에는 ${x.source}가 이 분야 상위 출처에서 빠졌습니다. 다른 받는 곳을 골라 보세요.`;
    }).catch(() => (diff.textContent = "이번 주 변화를 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요."));
    return li;
  }));
}

// 다시 열었을 때 맨 위 한 줄: 지난 주에 보낸 곳이 이번 측정에서 어떻게 됐는지. 불러오지 못한 분야는 빼고 셉니다.
async function renderBack() {
  const box = $("#back"), all = load("letters:v1", []);
  if (!box) return;
  if (!all.length) { box.replaceChildren(); return; }
  const reps = {};
  await Promise.all([...new Set(all.map((x) => x.key))].map((k) => getCategory(k).then((r) => (reps[k] = r)).catch(() => {})));
  const text = backLine(all, reps);
  box.replaceChildren(...(text ? [`${text} `, link("보낸 편지함 보기", "#sent")] : []));
}

// 측정 주가 오래됐는지 이 기기의 오늘 날짜로 다시 봅니다(배포 뒤 갱신이 멈춘 경우까지 알리기 위해).
function checkFresh() {
  const f = $("#fresh");
  if (!f) return;
  const d = new Date(), p = (n) => String(n).padStart(2, "0");
  f.textContent = freshNote({ week: f.dataset.week, stale: f.hasAttribute("data-stale"), today: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` });
}

if ($("#first-data")) {
  checkFresh();
  rep = JSON.parse($("#first-data").textContent);
  chosen = load("letter:kinds", {});
  const mine = load("letter:me", {});
  for (const k in form) { form[k].value = mine[k] || ""; form[k].addEventListener("input", () => { save("letter:me", { brand: form.brand.value, fact: form.fact.value, proof: form.proof.value }); $("#note").textContent = ""; renderLetter(false); }); }
  $("#cat").onchange = (e) => openCategory(e.target.value);
  // 주소 끝 #분야 또는 #분야~사이트: 그 분야(와 받는 곳)를 열어 둡니다. 같은 화면 안의 링크로 바뀌어도 따라갑니다.
  const fromHash = () => { const [k, d = ""] = decodeURIComponent(location.hash.slice(1)).split("~"); return { k, d }; };
  const known = (k) => k && [...$("#cat").options].some((o) => o.value === k);
  const h = fromHash(), want = known(h.k) ? h.k : load("letter:cat", "");
  if (known(want) && (want !== rep.key || h.d)) { $("#cat").value = want; openCategory(want, h.d); }
  else { $("#cat").value = rep.key; list = addresses(rep); a = firstPick(list); renderAddresses(); renderLetter(false); }
  addEventListener("hashchange", () => {
    const { k, d } = fromHash();
    if (!known(k)) return;
    $("#cat").value = k; openCategory(k, d);
    $(".desk")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  renderSent(); renderBack();
}
