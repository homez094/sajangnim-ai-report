// GenRank.com API에서 이번 주 데이터를 받아 site/data/ 에 저장합니다.
// - API 키는 환경변수 GENRANK_API_KEY 로만 읽습니다(저장소·화면에 넣지 않음).
// - 브라우저에서는 API를 부를 수 없으므로(CORS 없음) 주 1회 GitHub Actions에서 이 스크립트를 돌립니다.
// - 원자료를 통째로 다시 배포하지 않도록, 화면에 필요한 요약(상위 10위·출처 집계·질문 몇 개)만 저장합니다.
//
// 사용: GENRANK_API_KEY=grk_... node scripts/fetch-data.mjs
// 선택 환경변수:
//   CATEGORY_KEYS=key1,key2   직접 고른 카테고리만 받기
//   MAX_CATEGORIES=12         자동 선택할 카테고리 최대 수(기본 12, 기본 키 하루 100회 한도에 맞춤)
//   QUESTIONS_PER_CATEGORY=3  카테고리당 AI 답변을 볼 질문 수(기본 3)

import { mkdir, writeFile, rm } from "node:fs/promises";
import { normalizeCategory, normalizeRankings, normalizeCitations, normalizeQuestionResults, pickList, buildCategoryReport, isSmallBusinessCategory, businessPriority, mergeHistory } from "./normalize.mjs";

const BASE = process.env.GENRANK_API_BASE || "https://www.genrank.com/api/v2";
const KEY = process.env.GENRANK_API_KEY;
const OUT = new URL("../site/data/", import.meta.url);
const MAX_CATEGORIES = Number(process.env.MAX_CATEGORIES || 12);
const QPC = Number(process.env.QUESTIONS_PER_CATEGORY || 3);

if (!KEY) {
  console.error("GENRANK_API_KEY 가 없습니다. 저장소 Settings → Secrets and variables → Actions 에 GENRANK_API_KEY 를 넣어 주세요.");
  process.exit(1);
}

let calls = 0;
// 지난 배포 화면 주소(주차별 순위 기록을 이어 붙이기 위해 읽음). GitHub Actions에서는 저장소 이름으로 자동 계산합니다.
const [OWNER, REPO] = String(process.env.GITHUB_REPOSITORY || "").split("/");
const SITE_URL = process.env.SITE_URL || (OWNER && REPO ? `https://${OWNER}.github.io/${REPO}/` : null);
async function previousReport(key) {
  if (!SITE_URL) return null;
  try {
    const r = await fetch(`${SITE_URL}data/c/${encodeURIComponent(key)}.json`, { cache: "no-store" });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}
// 응답 형식 확인용: 처음 한 번만 필드 이름(값 아님)을 로그에 남깁니다.
const loggedShapes = new Set();
function logShape(label, raw) {
  if (loggedShapes.has(label) || !raw || typeof raw !== "object") return;
  loggedShapes.add(label);
  const list = pickList(raw, ["responses", "citations", "rankings", "questions"]);
  console.log(`[형식] ${label} 최상위: ${Object.keys(raw).join(", ")}${list[0] && typeof list[0] === "object" ? ` / 항목: ${Object.keys(list[0]).join(", ")}` : ""}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(path, params = {}) {
  const url = new URL(BASE + path);
  url.searchParams.set("language", "ko");
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  for (let attempt = 0; attempt < 5; attempt++) {
    calls++;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${KEY}`, Accept: "application/json" } });
    if (res.status === 429) {
      const wait = Number(res.headers.get("retry-after") || 10) * 1000;
      // 하루·한 달 한도에 걸리면 몇 시간씩 기다리지 않고 멈춥니다(지난 배포 화면은 그대로 유지됨).
      if (wait > 120000) { const err = new Error(`호출 한도 초과(${Math.round(wait / 60000)}분 뒤 재개 가능): ${path}`); err.status = 429; throw err; }
      console.warn(`한도 도달, ${wait / 1000}초 대기: ${path}`);
      await sleep(wait);
      continue;
    }
    const text = await res.text();
    let body;
    try { body = JSON.parse(text); } catch { body = { error: text.slice(0, 200) }; }
    if (!res.ok) {
      const err = new Error(`${res.status} ${path}: ${body?.error || ""} ${body?.code || ""}`.trim());
      err.status = res.status;
      throw err;
    }
    await sleep(Number(process.env.REQUEST_GAP_MS ?? 6500)); // 분당 10회 기본 한도 안쪽으로 천천히
    return body;
  }
  throw new Error(`재시도 초과: ${path}`);
}

async function main() {
  console.log("카테고리 목록 받는 중…");
  const allCats = pickList(await api("/categories"), ["categories"]).map(normalizeCategory).filter((c) => c.key);
  if (!allCats.length) throw new Error("카테고리 목록이 비어 있습니다. API 응답 형식을 확인하세요.");

  let chosen;
  if (process.env.CATEGORY_KEYS) {
    const wanted = new Set(process.env.CATEGORY_KEYS.split(",").map((s) => s.trim()));
    chosen = allCats.filter((c) => wanted.has(c.key));
  } else {
    // 사업체 업종(services → products → software → orgs) 중 소상공인 키워드가 있는 것부터 고릅니다.
    const biz = allCats.filter((c) => businessPriority(c) >= 0);
    const score = (c) => businessPriority(c) * 10 + (isSmallBusinessCategory(c) ? 5 : 0);
    chosen = [...biz].sort((a, b) => score(b) - score(a)).slice(0, MAX_CATEGORIES);
    if (!chosen.length) {
      console.warn("경고: 사업체 분야(services-·products-·software-·orgs-)를 찾지 못해 전체 목록 앞쪽을 씁니다. CATEGORY_KEYS 로 직접 지정하세요.");
      chosen = allCats.slice(0, MAX_CATEGORIES);
    } else if (chosen.length < Math.min(5, MAX_CATEGORIES)) {
      console.warn(`경고: 사업체 분야가 ${chosen.length}개뿐입니다(개념·장소 분야는 넣지 않음).`);
    }
  }
  console.log(`전체 ${allCats.length}개 중 ${chosen.length}개 카테고리를 받습니다.`);

  let meta = {};
  try {
    const m = await api("/methodology");
    meta.methodology_version = m?.version || m?.methodology_version || m?.data?.version || null;
  } catch (e) { console.warn("방법론 정보 생략:", e.message); }

  await rm(new URL("c/", OUT), { recursive: true, force: true });
  await mkdir(new URL("c/", OUT), { recursive: true });

  const index = [];
  for (const cat of chosen) {
    try {
      const rk = await api(`/categories/${encodeURIComponent(cat.key)}/rankings`, { limit: 10 });
      logShape("rankings", rk);
      const rankings = normalizeRankings(rk).slice(0, 10);
      if (!rankings.length) { console.warn(`순위 없음, 건너뜀: ${cat.name}`); continue; }
      const weekStart = rk?.week_start || rk?.data?.week_start || rankings[0]?.week_start || null;
      // 화면 하단에는 받은 데이터 중 가장 최근 주차를 표시(업종마다 주차가 다를 수 있음)
      if (weekStart && (!meta.week_start || weekStart > meta.week_start)) meta.week_start = weekStart;
      if (!meta.methodology_version) meta.methodology_version = rk?.methodology_version || rankings[0]?.methodology_version || null;

      let citations = { types: [], domains: [] };
      try { const ct = await api(`/categories/${encodeURIComponent(cat.key)}/citations`); logShape("citations", ct); citations = normalizeCitations(ct); }
      catch (e) { console.warn(`출처 생략(${cat.name}):`, e.message); }

      let questions = [];
      try {
        const qs = pickList(await api(`/categories/${encodeURIComponent(cat.key)}/questions`), ["questions"])
          .map((q) => ({ slug: q.slug || q.id || q.key, text: q.text || q.question || q.title || q.name }))
          .filter((q) => q.slug)
          .slice(0, QPC);
        for (const q of qs) {
          try {
            const r = await api(`/questions/${encodeURIComponent(q.slug)}/results`);
            logShape("questions/results", r);
            const norm = normalizeQuestionResults(r, q);
            if (norm.models.length) questions.push(norm);
          } catch (e) { console.warn(`질문 결과 생략(${q.slug}):`, e.message); }
        }
      } catch (e) { console.warn(`질문 목록 생략(${cat.name}):`, e.message); }

      const report = buildCategoryReport({ category: cat, rankings, citations, questions, week_start: weekStart });
      const prev = await previousReport(cat.key);
      report.history = mergeHistory(prev?.history, rankings, weekStart || new Date().toISOString().slice(0, 10));
      // 지난주 받는 곳(출처 사이트)과 AI 수를 함께 남겨, 첫 화면에서 이번 주 새로 들어온 곳·AI 수 변화를 보여 줍니다.
      const pw = prev?.week_start || null;
      if (pw && pw !== report.week_start) report.prev_citations = { week: pw, domains: (prev.citations?.domains || []).map((d) => ({ domain: d.domain, models: d.models || 0, responses: d.responses || 0 })) };
      else if (prev?.prev_citations) report.prev_citations = prev.prev_citations;
      await writeFile(new URL(`c/${encodeURIComponent(cat.key)}.json`, OUT), JSON.stringify(report));
      index.push({ key: cat.key, name: cat.name, group: cat.group, top1: rankings[0]?.name || null, agreement: report.agreement?.score ?? null, topSourceType: report.citations.types[0]?.type || null });
      console.log(`✓ ${cat.name} (순위 ${rankings.length}, 질문 ${questions.length})`);
    } catch (e) {
      console.warn(`카테고리 실패(${cat.name}):`, e.message);
      if (e.status === 401 || e.status === 403 || e.status === 429) throw e;
    }
  }

  if (!index.length) throw new Error("저장된 카테고리가 없습니다. 배포를 중단합니다(빈 화면 배포 방지).");

  const out = {
    meta: { ...meta, generated_at: new Date().toISOString(), sample: false, source: "GenRank.com", api_calls: calls, commit: (process.env.GITHUB_SHA || "").slice(0, 7) || null },
    categories: index.sort((a, b) => a.name.localeCompare(b.name, "ko")),
  };
  await writeFile(new URL("index.json", OUT), JSON.stringify(out));
  console.log(`완료: 카테고리 ${index.length}개, API 호출 ${calls}회`);
}

main().catch((e) => { console.error("실패:", e.message); process.exit(1); });
