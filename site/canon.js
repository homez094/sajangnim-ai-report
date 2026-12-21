// 같은 브랜드가 한글·영문·제품군 이름으로 다르게 나오는 것을 한 이름으로 맞춥니다.
// (화면 site/app.js 와 데이터 스크립트 scripts/normalize.mjs 가 함께 씁니다.)
// GenRank 원본 순위는 바꾸지 않고, 합의도·공통 추천·브랜드 찾기에만 씁니다.

// 영문·제품군 이름 → 대표 이름(비교용 키). 실제 수집 데이터에서 본 표기부터 넣었습니다.
const ALIAS = {
  cuckoo: "쿠쿠", cuckooelectronics: "쿠쿠",
  samsung: "삼성", samsungelectronics: "삼성", 삼성전자: "삼성",
  lg: "lg", lg전자: "lg", lgelectronics: "lg", lg퓨리케어: "lg", 퓨리케어: "lg",
  coway: "코웨이", skmagic: "sk매직", sk매직: "sk매직", chungho: "청호나이스", 청호: "청호나이스",
  bodyfriend: "바디프랜드", ybm: "ybm", hackers: "해커스", pagoda: "파고다",
};
// 회사·지점 꼬리말(비교할 때만 뗌)
const SUFFIX = /(주식회사|\(주\)|㈜|electronics|어학원|학원|안마의자|본점|종로|강남|캠퍼스)$/;

export function canonBrand(name) {
  if (!name) return "";
  let s = String(name).toLowerCase()
    .replace(/\([^)]*\)/g, "") // 괄호 설명 제거: "코지마 (안마의자 브랜드)" → "코지마"
    .replace(/주식회사|\(주\)|㈜/g, "")
    .replace(/[\s.\-·_]/g, "");
  if (ALIAS[s]) return ALIAS[s];
  for (let i = 0; i < 2 && SUFFIX.test(s); i++) s = s.replace(SUFFIX, "");
  if (ALIAS[s]) return ALIAS[s];
  // 지역·지점이 앞에 붙은 표기: "신촌ybm" → "ybm"
  for (const k of Object.keys(ALIAS)) if (k.length >= 3 && s.endsWith(k)) return ALIAS[k];
  return s;
}

// 도메인이 순위 브랜드의 공식·대리점 사이트로 보이는지(영문 표기 기준)
export const BRAND_DOMAIN_KEYS = Object.keys(ALIAS).filter((k) => /^[a-z]+$/.test(k) && k.length >= 4);
