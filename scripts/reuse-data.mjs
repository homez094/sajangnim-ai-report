// 코드만 바뀌었을 때(push) GenRank API를 다시 부르지 않고, 지금 배포된 데이터를 그대로 받아 새 코드와 함께 다시 배포합니다.
// 이렇게 하면 제출하는 커밋과 배포 화면이 항상 같은 버전이 되고, 일일 호출 한도도 쓰지 않습니다.
import { mkdir, writeFile } from "node:fs/promises";
import { recomputeAgreement } from "./normalize.mjs";

const [OWNER, REPO] = String(process.env.GITHUB_REPOSITORY || "").split("/");
const SITE_URL = process.env.SITE_URL || (OWNER && REPO ? `https://${OWNER}.github.io/${REPO}/` : null);
const OUT = new URL("../site/data/", import.meta.url);

if (!SITE_URL) { console.error("SITE_URL 을 알 수 없습니다."); process.exit(1); }
const get = async (path) => {
  const r = await fetch(SITE_URL + path, { cache: "no-store" });
  if (!r.ok) throw new Error(`${r.status} ${path}`);
  return r.json();
};
try {
  const index = await get("data/index.json");
  if (index?.meta?.sample) throw new Error("배포본이 예시 데이터입니다.");
  await mkdir(new URL("c/", OUT), { recursive: true });
  for (const c of index.categories || []) {
    const rep = recomputeAgreement(await get(`data/c/${encodeURIComponent(c.key)}.json`));
    c.agreement = rep.agreement?.score ?? null; // 계산 규칙이 바뀌면 분야 합의도도 다시 맞춤
    await writeFile(new URL(`c/${encodeURIComponent(c.key)}.json`, OUT), JSON.stringify(rep));
  }
  // 주간 수집이 실패해 이 스크립트로 넘어온 경우(STALE_REASON), 첫 화면에 '지난 자료'라고 알리도록 표시합니다.
  // 코드만 바뀐 push 재사용은 지금 표시를 그대로 이어받고, 다음 수집이 성공하면 새 meta로 지워집니다.
  const stale = process.env.STALE_REASON ? { reason: process.env.STALE_REASON, at: new Date().toISOString() } : index.meta?.stale;
  index.meta = { ...index.meta, ...(stale ? { stale } : {}), commit: (process.env.GITHUB_SHA || "").slice(0, 7) || index.meta.commit || null, reused_at: new Date().toISOString() };
  await writeFile(new URL("index.json", OUT), JSON.stringify(index));
  if (process.env.STALE_REASON) console.log(`::warning::이번 주 GenRank 수집 실패(${process.env.STALE_REASON}) → ${index.meta.week_start} 주간 자료를 다시 배포하고 첫 화면에 알립니다.`);
  console.log(`배포본 데이터 재사용: 분야 ${index.categories.length}개 (API 호출 0회)`);
} catch (e) {
  console.error("배포본 데이터를 받지 못했습니다:", e.message, "→ Actions에서 Run workflow로 새로 수집하세요.");
  process.exit(1);
}
