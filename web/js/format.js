// 화면 표기(순수 모듈, DOM·Leaflet 없음).
// 상대 위험·관측 기록 수·강우·일부 점검 비율을 화면 문자열로 바꾸고, 바닥글에 덧붙일 출처 문구를 고른다. 확률·예상 건수는 표기하지 않는다.
// 기록 값은 데이터 계약대로 0 | 5 이상 정수 | "1–4"(en dash U+2013) | "가림"(2차 가림)이다.
// 계약 값 "가림"은 그대로 읽고, 화면에는 "비공개"(MASKED_LABEL)로 표기한다.

const MISSING = '–'; // 숫자가 아닌 값(NaN·Infinity·빈 값)의 표기. 화면에 NaN을 내지 않는다
export const MASK_RANGE = '1–4'; // en dash U+2013
export const MASKED = '가림'; // 계약 값(자료 파일 안의 값). 화면에는 쓰지 않는다
export const MASKED_LABEL = '비공개'; // "가림"과 계약 밖 값의 화면 표기
const RR_FLOOR = 0.1;

/** 관측 기록 값이 계약 값(0 | 5 이상 정수 | "1–4" | "가림")인가. 기록 표기·색·지도 값은 모두 이 판정 하나를 쓴다. */
export function isContractRecord(v) {
  return v === 0 || (Number.isInteger(v) && v >= 5) || v === MASK_RANGE || v === MASKED;
}

// 천 단위 쉼표(로캘에 기대지 않는다).
const group = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

// 표기 자릿수(소수 1자리)로 반올림한 값. 상대 위험·강우의 표기와 색 구간(colors.js)이 같은 값을 써서
// 화면의 숫자와 색이 어긋나지 않게 한다(예: 0.799는 "0.8배"이고 0.8–1.25 구간 색).
export const round1 = (x) => Math.round(x * 10) / 10;

// 상대 위험: 소수 1자리 + "배". 0.1 미만은 "0.1배 미만".
export function fmtRR(rr) {
  if (!Number.isFinite(rr)) return MISSING;
  return rr < RR_FLOOR ? `${RR_FLOOR}배 미만` : `${round1(rr).toFixed(1)}배`;
}

// 관측 기록 수. 계약 값 "가림"과 계약에 없는 값(1–4 정수, 음수, 소수, 다른 대시, 숫자 문자열, 빈 값 등)은
// 화면에 "비공개"로 표기한다(가림 쪽으로 실패).
export function fmtRecord(v) {
  if (!isContractRecord(v) || v === MASKED) return MASKED_LABEL;
  return v === MASK_RANGE ? `${MASK_RANGE}건` : `${group(v)}건`;
}

// 강우(계약의 기록 창 안 최대 60분 강우, 화면 이름 "시간당 최대 강우"): 소수 1자리 + "mm"(계약의 강우 자릿수와 같다).
export function fmtMm(mm) {
  return Number.isFinite(mm) ? `${round1(mm).toFixed(1)}mm` : MISSING;
}

// 바닥글 출처 문구의 출처 이름: 첫 '(' 또는 ':' 앞(예: "FABDEM(CC BY-NC-SA 4.0, …)" → "FABDEM", "배경지도: © …" → "배경지도").
// 이름이 비면 문구 전체다.
export function sourceName(text) {
  return text.split(/[(:]/)[0].trim() || text.trim();
}

/**
 * 바닥글에 덧붙일 출처 문구(meta.attribution 중). 문자열이 아니거나, 출처 이름이 이미 바닥글 글자(haveText)에 있거나,
 * 앞에서 같은 이름을 골랐으면 뺀다. 그래서 정적 바닥글(index.html)에 있는 출처는 JS가 다시 붙이지 않는다.
 * @param {string} haveText 지금 바닥글의 글자(textContent)
 * @param {unknown[]} items
 * @returns {string[]}
 */
export function newAttributions(haveText, items) {
  const out = [];
  const names = new Set();
  for (const t of Array.isArray(items) ? items : []) {
    if (typeof t !== 'string' || t.trim() === '') continue;
    const name = sourceName(t);
    if (haveText.includes(name) || names.has(name)) continue;
    names.add(name);
    out.push(t.trim());
  }
  return out;
}

// 동 일부만 점검 대상일 때의 비율. 반올림한 %를 1–99로 묶어 "일부 0%"·"일부 100%"가 나오지 않게 한다.
export function fmtPartial(frac) {
  if (!Number.isFinite(frac)) return MISSING;
  return `일부 ${Math.min(99, Math.max(1, Math.round(frac * 100)))}%`;
}
