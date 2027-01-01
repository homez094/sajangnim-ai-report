// 'AI가 읽는 곳에 편지 한 통' — 받는 곳 고르기와 글 짓기(화면·미리 그리기 공용, 규칙으로만 만듦)

// 사이트마다 할 수 있는 일이 다릅니다: 메일을 보낼 곳 / 직접 글을 올릴 곳 / 먼저 어떤 곳인지 확인할 곳
const POST = ["blog.naver.com", "brunch.co.kr", "tistory.com", "youtube.com", "instagram.com", "facebook.com"];
const TALK = ["kin.naver.com", "cafe.naver.com", "a-ha.io", "reddit.com", "clien.net", "dcinside.com", "linkareer.com"];
const PLACE = ["map.naver.com", "place.naver.com", "play.google.com", "apps.apple.com"];
const on = (host, list) => list.some((d) => host === d || host.endsWith(`.${d}`));

// 유형 칸이 비어 있던 출처 사이트를 2026-12-24에 직접 열어 보고 분류했습니다. [할 일 유형, 어떤 곳인지]
// 업체가 직접 운영하는 곳(own)은 그 업체에 편지를 보내는 대신, 같은 질문에 대한 우리 답을 우리 홈페이지에 싣도록 안내합니다.
export const SEEN = {
  "ajd.co.kr": ["listing", "인터넷·렌탈 가입 비교 사이트"],
  "rentre.kr": ["listing", "가전 렌탈·인터넷 견적 비교 플랫폼"],
  "nosearch.com": ["listing", "가전·생활용품 비교·추천 서비스"],
  "petnight.co.kr": ["listing", "반려동물 장례식장 비용·후기 비교"],
  "mamedene.com": ["listing", "헤어·네일 등 뷰티샵 찾기·예약"],
  "web.getcha.kr": ["listing", "신차 리스·렌트 견적 비교"],
  "getcha.kr": ["listing", "신차 리스·렌트 견적 비교"],
  "tourtoctoc.com": ["press", "여행 전문 인터넷 매체"],
  "richard100warp.co.kr": ["press", "생활·차량 정보를 쓰는 개인 정보 사이트"],
  "coway-m.com": ["own", "렌탈 업체 공식 판매 사이트"],
  "coway.com": ["own", "렌탈 업체 공식 사이트"],
  "magazine.fourpaws.co.kr": ["own", "반려동물 장례 업체가 운영하는 안내 매거진"],
  "wayopet.com": ["own", "펫시터 업체 공식 사이트"],
  "betterliving.kr": ["own", "임대 주택 업체 공식 사이트"],
  "houseman.co.kr": ["own", "건물관리 업체 공식 사이트"],
  "amourconte.co.kr": ["own", "프러포즈·행사 연출 업체 공식 사이트"],
  "f-mans.com": ["own", "꽃배달 업체 공식 쇼핑몰"],
  "6meal.co.kr": ["own", "식단 도시락 업체 공식 쇼핑몰"],
  "mcygclean.com": ["own", "이사·청소 업체 공식 사이트"],
  "spacetime.kr": ["own", "셀프 스토리지 업체 공식 사이트"],
  "extraspaceasia.com": ["own", "셀프 스토리지 업체 공식 사이트"],
  "kcar.com": ["own", "중고차 업체 공식 사이트"],
  "kfzautohaus.com": ["own", "수입차 정비소 공식 사이트"],
  "carsuri.co.kr": ["own", "출장 정비 업체 공식 사이트"],
  // 2026-12-27에 상위 출처 8곳 안에서 새로 열어 보고 더함 (blogekstra.com은 접속 거부로 그대로 둠)
  "ahntaxasset.com": ["own", "건물관리 업체가 운영하는 관리 안내 사이트"],
  "weolbu.com": ["own", "부동산·재테크 강의 업체 공식 사이트"],
  "bebecook.com": ["own", "이유식 업체 공식 쇼핑몰"],
  "doorkitchen.info": ["own", "반찬 새벽배송 업체 공식 사이트"],
  // 2026-12-28 새 주(12-27) 자료에서 상위 출처 8곳 안에 새로 나온 곳을 열어 보고 더함 (namu.wiki는 누구나 고치는 위키라 그대로 둠)
  "bilrigorental.com": ["listing", "23개 렌탈사 조건을 견주는 가전 렌탈 비교 사이트"],
  "kimstudy.com": ["listing", "과외 선생님을 찾고 제안받는 과외 플랫폼"],
  "ban-life.com": ["listing", "반려동물 동반 숙소·장소 찾기와 예약 앱"],
  "gobang.kr": ["listing", "원룸텔·쉐어하우스 등 1인 주거 비교 플랫폼"],
  "moca.photo": ["listing", "스튜디오·드레스·메이크업 업체가 입점한 웨딩 편집샵"],
  "lge.co.kr": ["own", "가전 제조사 공식 사이트"],
  "ybmedu.com": ["own", "어학원 공식 사이트"],
  "24worldpet.com": ["own", "24시 동물병원 공식 사이트"],
  "21gram.co.kr": ["own", "반려동물 장례식장 공식 사이트"],
  "eatlikeit.com": ["own", "샐러드 정기배송 업체 공식 쇼핑몰"],
  "laclachansang.co.kr": ["own", "반찬 정기배송 업체 공식 쇼핑몰"],
  "lohasmeal.com": ["own", "이유식 새벽배송 업체 공식 쇼핑몰"],
  "dalock.kr": ["own", "셀프 스토리지 업체 공식 사이트"],
  "010car.kr": ["own", "주정차 단속 알림·내차 팔기 서비스 업체 사이트"],
  "hyundai.com": ["own", "자동차 제조사 공식 사이트"],
  // 누구나 고치는 위키: 업체가 직접 홍보 문구를 넣는 곳이 아니라, 우리 답은 우리 채널에 올리고 틀린 사실만 출처와 함께 알립니다.
  "namu.wiki": ["wiki", "누구나 고치는 온라인 위키"],
  "wikipedia.org": ["wiki", "누구나 고치는 온라인 백과사전"],
};
const seen = (host) => SEEN[Object.keys(SEEN).find((d) => host === d || host.endsWith(`.${d}`))];
export const aboutOf = (domain) => seen(String(domain || "").toLowerCase())?.[1] || "";

export function kindOf(d) {
  const host = String(d?.domain || "").toLowerCase();
  if (on(host, PLACE)) return "place";
  if (on(host, TALK)) return "talk";
  if (on(host, POST)) return "post";
  if (seen(host)) return seen(host)[0];
  return { directory: "listing", media: "press", community: "talk", portal: "post", social: "post", shopping: "listing" }[d?.type] || "check";
}

export const KIND = {
  listing: { label: "업체·서비스 정보 사이트", job: "등록·정보 수정 문의", mail: true },
  press: { label: "언론·매거진", job: "자료 제보", mail: true },
  post: { label: "글·영상을 직접 올리는 곳", job: "우리 채널에 올릴 글", mail: false },
  talk: { label: "커뮤니티·질문답변", job: "밝히고 다는 답글", mail: false },
  place: { label: "지도·앱 장터", job: "우리 등록 정보 고치기", mail: false },
  own: { label: "다른 업체 홈페이지", job: "우리 홈페이지에 실을 답", mail: false },
  wiki: { label: "누구나 고치는 위키", job: "우리 채널에 올릴 답", mail: false },
  check: { label: "아직 모르는 곳", job: "열어 보고 어떤 곳인지 고르기", mail: false },
};

// 자료가 제때 바뀌지 않았을 때 첫 화면 맨 위에 띄우는 안내. 제때 받은 자료면 빈 문자열입니다.
// stale: 이번 주 수집이 실패해 배포돼 있던 지난 자료를 다시 쓴 경우. week: 측정 주 시작일, today: 오늘(YYYY-MM-DD).
export function freshNote({ week, stale, today }) {
  if (!week) return "";
  if (stale) return `GenRank.com에서 이번 주 자료를 받지 못해 ${week} 주간 자료를 그대로 보여 드립니다. 그 사이 받는 곳이 바뀌었을 수 있으니, 보내기 전에 받는 곳 아래 근거 링크로 지금도 출처인지 확인해 주세요.`;
  const age = Math.floor((Date.parse(today) - Date.parse(week)) / 864e5);
  if (age >= 15) return `${week} 주간 자료로, 측정한 지 ${age}일이 지났습니다. 이번 주 갱신이 늦어지고 있으니, 보내기 전에 받는 곳 아래 근거 링크로 지금도 출처인지 확인해 주세요.`;
  return "";
}

// 다른 업체 사이트와 위키는 그곳에 보내지 않고 우리 채널에 올리므로 받는 곳 이름과 버튼 이름도 바꿉니다.
export const ownChannel = (kind) => kind === "own" || kind === "wiki";
export const homeName = (kind, domain) => (kind === "own" ? "우리 홈페이지" : kind === "wiki" ? "우리 블로그·홈페이지" : domain);
export const doneLabel = (kind) => (ownChannel(kind) ? "올렸어요" : "보냈어요");

// 받는 곳: 여러 AI가 함께 읽은 순서 → 여러 질문에 나온 순서. GenRank 자신은 뺍니다.
export function addresses(rep, max = 5) {
  return (rep?.citations?.domains || [])
    .filter((d) => d.domain && !/(^|\.)genrank\.com$/.test(d.domain))
    .map((d) => ({ ...d, kind: kindOf(d), about: aboutOf(d.domain), cited: citedIn(rep, d.domain) }))
    .sort((a, b) => (b.models || 0) - (a.models || 0) || (b.questions || 0) - (a.questions || 0) || b.responses - a.responses)
    .slice(0, max);
}

// 저장된 대표 질문 답변 가운데 이 사이트를 실제로 인용한 질문과 AI
export function citedIn(rep, domain) {
  const out = [];
  for (const q of rep?.questions || []) {
    const by = (q.models || []).filter((m) => (m.sources || []).some((s) => s === domain || s === `m.${domain}`)).map((m) => m.model);
    if (by.length) out.push({ slug: q.slug, text: q.text, by });
  }
  return out;
}

// 처음 보여 줄 받는 곳: 바로 쓸 수 있는 곳(확인이 필요 없는 곳) 가운데 여러 AI가 읽은 곳
export const firstPick = (list) => list.find((a) => KIND[a.kind].mail) || list.find((a) => a.kind !== "check") || list[0] || null;

// 보내기 버튼 아래 안내: 유형마다 보내기 전에 확인할 것
export function whereText(kind) {
  if (KIND[kind]?.mail) return "받는 주소는 사이트 아래쪽의 문의·제보 메일을 확인해 넣어 주세요.";
  if (kind === "own") return "다른 업체가 운영하는 곳이라 편지를 보내지 않습니다. AI가 이곳에서 읽은 질문에 우리 답을 써서 우리 홈페이지나 블로그에 올려 두세요.";
  if (kind === "wiki") return "누구나 고치는 위키라, 업체가 직접 우리 소개나 홍보 문구를 넣으면 안 됩니다. 이 답은 우리 블로그나 홈페이지에 올리고, 위키 문서에 틀린 사실이 있으면 직접 고치지 말고 토론 페이지에 확인할 수 있는 출처와 함께 알려 주세요.";
  return "올리기 전에 그곳의 홍보 규칙을 확인하고, 브랜드에서 쓴 글이라는 점을 밝혀 주세요.";
}

// 받는 곳마다 붙는 근거: 이 사이트를 출처로 쓴 GenRank.com 질문(없으면 분야) 원본
const GRK = "https://www.genrank.com/ko-kr";
export function evidence(rep, a) {
  const q = a?.cited?.[0];
  if (q?.slug) return { text: `“${q.text}” 답변 근거`, href: `${GRK}/q/${encodeURIComponent(q.slug)}`, label: `${a.domain}을 출처로 쓴 GenRank.com 답변: ${q.text}` };
  return { text: `${rep?.name || "분야"} 출처 근거`, href: `${GRK}/c/${encodeURIComponent(rep?.key || "")}`, label: `${a?.domain}이 나온 GenRank.com ${rep?.name || ""} 분야` };
}

// 지난주와 견준 변화: 주간 수집 때 저장한 지난주 출처 목록(prev_citations)이 있을 때만 셉니다.
const prevOf = (rep, domain) => rep?.prev_citations?.domains?.find((d) => d.domain === domain);
export function weekChange(rep, a) {
  if (!rep?.prev_citations?.domains || !a) return null;
  const p = prevOf(rep, a.domain);
  if (!p) return { fresh: true, text: "이번 주 새로" };
  const now = a.models || 0, was = p.models || 0;
  return now === was ? null : { up: now > was, text: `지난주 AI ${was}곳` };
}

// 받는 곳 목록 위 한 줄: 이번 주 무엇이 바뀌었는지. 비교할 지난주 자료가 없으면 빈 문자열입니다.
export function newsLine(rep, list) {
  const pw = rep?.prev_citations?.week;
  if (!pw || !list?.length) return "";
  const ch = list.map((x) => weekChange(rep, x));
  const fresh = ch.filter((c) => c?.fresh).length, up = ch.filter((c) => c?.up).length;
  if (fresh) return `받는 곳 ${list.length}곳 가운데 ${fresh}곳은 지난주(${pw} 주간) 출처 목록에 없던 곳입니다.${up ? ` ${up}곳은 지난주보다 더 여러 AI가 읽었습니다.` : ""}`;
  if (up) return `지난주(${pw} 주간)보다 더 여러 AI가 읽은 받는 곳이 ${up}곳 있습니다.`;
  return `받는 곳이 지난주(${pw} 주간)와 같습니다. 이미 보냈다면 아래 보낸 편지함에서 답장을 챙겨 보세요.`;
}

// 다시 열었을 때 첫 화면 위 한 줄: 예전 주에 보낸 받는 곳이 이번 측정에서 어떻게 됐는지.
// letters는 보낸 편지함 기록, reps는 분야 key → 그 분야 이번 주 자료. 견줄 것이 없으면 빈 문자열입니다.
export function backLine(letters, reps) {
  const seenKey = new Set(), n = { up: 0, same: 0, down: 0, gone: 0 };
  let week = "", open = 0;
  for (const x of letters || []) {
    const r = reps?.[x.key], k = `${x.key}~${x.source}`;
    if (!r?.week_start || r.week_start === x.week || seenKey.has(k)) continue;
    seenKey.add(k); week = week || r.week_start;
    if (!x.state) open++;
    const now = r.citations?.domains?.find((d) => d.domain === x.source);
    if (!now) n.gone++;
    else { const a = now.models || 0, b = x.models || 0; n[a > b ? "up" : a < b ? "down" : "same"]++; }
  }
  const total = n.up + n.same + n.down + n.gone;
  if (!total) return "";
  const parts = [n.up && `${n.up}곳은 더 여러 AI가 읽었고`, n.same && `${n.same}곳은 그대로였고`, n.down && `${n.down}곳은 읽은 AI가 줄었고`, n.gone && `${n.gone}곳은 상위 출처에서 빠졌습니다`].filter(Boolean);
  const said = parts.join(", ").replace(/고$/, "습니다");
  return `지난번에 보낸 곳 ${total}곳을 ${week} 주간 측정과 견줘 보니 ${said}.${open ? ` 답장 여부를 아직 적지 않은 편지가 ${open}통 있습니다.` : ""}${n.gone ? " 빠진 곳 대신 아래 받는 곳에서 이번 주 한 통을 골라 보세요." : ""}`;
}

export function reach(a) {
  return `답변 ${a.responses}건`;
}

// 편지에서 아직 채우지 않은 빈칸. 미리보기에서 눌러 그 입력칸으로 갈 수 있게 표시합니다.
export const BLANK = { brand: "(브랜드 이름)", fact: "(손님이 확인할 수 있는 사실 한 가지)" };

// 글을 [보통 글, 빈칸] 조각으로 나눕니다. 빈칸 조각은 { blank: "brand" | "fact", text }.
export function blankParts(text) {
  const out = [];
  const re = new RegExp(Object.values(BLANK).map((t) => t.replace(/[()]/g, "\\$&")).join("|"), "g");
  let at = 0;
  for (const m of String(text).matchAll(re)) {
    if (m.index > at) out.push({ text: text.slice(at, m.index) });
    out.push({ blank: m[0] === BLANK.brand ? "brand" : "fact", text: m[0] });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

export function buildLetter({ kind, a, category, week, question, brand, fact, proof, date }) {
  const B = brand?.trim() || BLANK.brand;
  const F = fact?.trim() || BLANK.fact;
  const P = proof?.trim();
  const why = `GenRank.com ${week} 주간 집계를 보니, 손님이 AI에게 ${category} 관련 질문을 했을 때 나온 답변 ${a.responses}건${a.models ? `(AI ${a.models}곳)` : ""}에 ${a.domain} 페이지가 출처로 쓰였습니다.${a.cited?.[0] ? ` 그중 하나는 “${a.cited[0].text}”라는 질문이었고, ${a.cited[0].by.join(", ")}가 답하면서 이곳을 출처로 썼습니다.` : ""}`;
  const facts = `알려 드리는 사실: ${F}${P ? `\n확인할 수 있는 곳: ${P}` : ""}`;
  if (kind === "listing") return {
    title: `[정보 확인 요청] ${B} / ${category}`,
    body: `안녕하세요, ${a.domain} 담당자님.\n${B} 담당자입니다.\n\n${why} 그래서 저희 정보가 정확히 실려 있는지 확인하고 싶어 연락드립니다.\n\n${facts}\n\n두 가지를 여쭙니다.\n1. 저희 정보가 아직 없다면 등록하는 방법이 있을까요?\n2. 이미 있다면 위 내용과 다른 부분을 고칠 수 있을까요?\n\n유료 등록이라면 비용과 광고 표시 방식을 함께 알려 주시면 감사하겠습니다.\n\n${B} 드림`,
  };
  if (kind === "press") return {
    title: `[자료 제보] ${B} / ${category}`,
    body: `안녕하세요, ${a.domain} 편집 담당자님.\n${B} 담당자입니다.\n\n${why} 관련 글을 다시 다루실 때 참고하실 수 있도록 확인된 자료를 보냅니다.\n\n${facts}\n\n기사 게재를 조건으로 드리는 대가는 없습니다. 더 필요한 자료가 있으면 답장 주세요.\n\n${B} 드림`,
  };
  if (kind === "talk") return {
    title: `“${question}”에 다는 답글`,
    body: `안녕하세요, ${B} 담당자입니다. 저희 이야기라 먼저 밝히고 적습니다.\n\n${facts}\n\n다른 곳과 견줘 보실 때 이 부분을 같이 확인해 보시면 좋겠습니다. 궁금한 점은 답글로 남겨 주세요.`,
  };
  if (kind === "place") return {
    title: `${B} 등록 정보에 넣을 소개`,
    body: `${B}\n${category}\n\n“${question}”라고 묻는 분께\n${F}${P ? `\n\n자세한 내용: ${P}` : ""}\n\n올리기 전 확인: 이름 표기, 주소나 다운로드 링크, 가격, 운영 시간, 연락처`,
  };
  return {
    title: `“${question}” ${B}의 답`,
    body: `“${question}”\n${B}의 답은 이렇습니다.\n\n${F}${P ? `\n\n확인할 수 있는 곳: ${P}` : ""}\n\n이 글은 ${B}에서 직접 썼습니다.${date ? ` ${date} 기준 내용이며,` : ""} 내용이 바뀌면 이 글도 고치겠습니다.`,
  };
}

// 이번 주 알게 된 것: AI가 출처로 쓴 사이트 가운데 업체가 직접 운영하는 홈페이지(own)
// beat: 그 분야에서 인용 건수가 가장 많은 곳보다 더 여러 AI가 읽은 경우
export function ownSites(reports) {
  const rows = [];
  let total = 0;
  const cats = new Set();
  for (const rep of reports) {
    const ds = (rep.citations?.domains || []).filter((d) => d.domain && !/(^|\.)genrank\.com$/.test(d.domain));
    total += ds.length;
    const top = ds.slice().sort((a, b) => b.responses - a.responses)[0];
    for (const d of ds) {
      if (kindOf(d) !== "own") continue;
      cats.add(rep.key);
      const a = { ...d, kind: "own", about: aboutOf(d.domain), cited: citedIn(rep, d.domain) };
      rows.push({ key: rep.key, category: rep.name, rep, a, top, beat: d !== top && !!(d.models && top?.models && d.models > top.models) });
    }
  }
  rows.sort((x, y) => (y.a.models || 0) - (x.a.models || 0) || y.a.responses - x.a.responses);
  return { rows, total, cats: cats.size, beat: rows.filter((r) => r.beat).length, categories: reports.length };
}

// 이번 주 알게 된 것: 인용 건수 1위보다 더 여러 AI가 읽은 사이트
export function quietReaders(reports) {
  const rows = [];
  let blogTop = 0;
  for (const rep of reports) {
    const ds = (rep.citations?.domains || []).filter((d) => !/(^|\.)genrank\.com$/.test(d.domain));
    const top = ds.slice().sort((a, b) => b.responses - a.responses)[0];
    if (!top) continue;
    if (top.domain === "blog.naver.com") blogTop++;
    for (const d of ds) if (d !== top && d.models && top.models && d.models > top.models) rows.push({ key: rep.key, category: rep.name, d, top });
  }
  rows.sort((a, b) => b.d.models - a.d.models || b.top.responses / b.d.responses - a.top.responses / a.d.responses);
  return { rows, blogTop, total: reports.length };
}
