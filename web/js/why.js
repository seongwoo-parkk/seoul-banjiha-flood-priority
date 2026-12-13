// 구역 카드 "색 근거"(설명 Task 3, 설계 docs/superpowers/specs/2026-12-12-explain-rank-design.md 5.2. 문구·식은 계획 우선).
// 순수 모듈(DOM 없음, node에서 import한다: tests/web/why.test.js). view_panel.js가 행을 그리고 report.js가 문안 한 줄을 쓴다.
// - 값: cell_info 구역의 why = 조건 6개 몫(ln) × 100 정수(합 보존 반올림, 순서 = 모형 고정 조건 순서 = WHY_LABELS).
//   몫 합 = ln(구역 값) − 구 상수라 구 안에서 막대 합 순서 = 60mm 같은 비 순위(반올림 차 0.012 안). ×배 = exp(몫), 0선 ×1 = 조건 몫이 모두 구 평균인 경우
// - 강우 몫(rainLn) = ln(순위 값 ÷ 60mm 표 값) − ln(Σn·순위 값 ÷ Σn·60mm 표 값)(n = 반지하 주택 수). 순위 값은 지도가 순위에 쓴 바로 그 값
//   (view_scenario: cellIdx(cell, applied.rankRain, levels). 예보 최대 10mm 미만이면 순위는 강우 미적용 → 모든 구역에서 정확히 0)이라
//   몫 합 + 강우 몫 = ln(순위 값) − 구 상수(시나리오에서도 막대 합 순서 = 화면 순위)
// - 곱 줄 = exp(Σwhy/100 + 강우 몫): 표시용 정수 why에서 계산한다(막대 값끼리와 모순 없음)
// - 막대 = 로그 척도(길이 ∝ |몫|), 축 반 폭 = 구 안 모든 구역 |몫|·|강우 몫| 최대를 ln 2 단위로 올린 값(축 끝 = ×2의 거듭제곱)
// - 방사형 = 같은 6개 몫, 로그 반지름 50% × (1 + clamp(몫 ÷ ln 2.5, −1, 1)): ×1 = 반, ×2.5 이상 = 끝, ×0.4 이하 = 가운데(넘으면 속 빈 점).
//   꼭짓점 바깥에 짧은 이름(WHY_SHORT) + 실제 ×값(막대 보기와 같은 표기), 점·글자 색 = 올림 파랑·내림 회색·비슷 진한 회색(12-13 확대)
// 문구 규칙(계획 Global Constraints): 명사형 개조식(isFormalLine), 내부 용어·"SHAP"·"때문" 없음, "침수 확률"은 "침수 확률 아님" 꼴만,
// 몫 옆에 방향 낱말(가까움·낮음·오래됨 등)을 붙이지 않는다(몫 부호는 원값 방향과 같다는 보장이 없다. 원값은 이름표 숫자로만)
import { esc } from './tablehtml.js';

/** 조건 6개의 화면 이름(③-6 변수 이름, 모형 고정 조건 순서). cell_info why의 순서와 같다. */
export const WHY_LABELS = Object.freeze(['상대 고도', '경사', '사용승인 연도', '지상 층수', '세대 수', '2010·2011년 침수흔적 거리']);

/** 고정 문구. */
export const WHY_TEXT = Object.freeze({
  title: '색 근거',
  base: '×1 = 조건 몫이 모두 구 평균인 경우',
  topPrefix: '가장 크게 올린 조건: ',
  noUp: '모든 조건이 구 평균 조건 이하',
  // 강우 행 이름(Ruling 18, Ruling 11 대체): 값은 구역의 강우 변화를 구 전체 강우 변화로 나눈 것이라 "60mm 대비"로 읽히면 방향이 틀린다
  // (검토 Important 2: 2025 재현에서 31% 구역이 반대 방향)
  rainLabel: '강우 몫(구 전체 강우 변화 대비)',
  rainNone: '구 전체 같은 비 → ×1',
  productPrefix: '모두 곱하면 ',
  productTail: ' = 조건 몫이 모두 구 평균인 경우 대비 이 구역 값',
  // 강우 시나리오가 순위에 반영된 경우의 곱 줄 끝(곱에 강우 몫이 들어 있어 기준도 조건·강우 몫이 모두 구 평균인 경우)
  productTailRain: ' = 조건·강우 몫이 모두 구 평균인 경우 대비 이 구역 값',
  caveat: '기록과의 연관, 원인 아님 · 침수 확률 아님 · 조건끼리 영향이 섞인 몫 포함',
  similar: '비슷',
  clipped: '(범위 밖)',
  switchLabel: '색 근거 보기 방식',
  barsLabel: '조건 6개 몫 막대',
  radarLabel: '조건 6개 몫 방사형',
});

/** 보기 전환 단추 글자(키 = 보기 이름, 첫 키가 기본 보기). */
export const WHY_VIEWS = Object.freeze({ bar: '막대', radar: '방사형' });

/** 방사형 꼭짓점 짧은 이름(WHY_LABELS 순). 긴 이름(흔적 거리 = 2010·2011년 침수흔적 거리)은 aria-label과 막대 보기에 그대로. */
export const WHY_SHORT = Object.freeze(['상대 고도', '경사', '사용승인 연도', '지상 층수', '세대 수', '흔적 거리']);

/**
 * 방사형 아래 읽는 법 한 줄. "구 평균"은 담당자 탭 금지어 예외 구절("×1 = 조건 몫이 모두 구 평균인 경우") 안에서만 쓴다
 * (브리프 꼴 "점선 원 = ×1(조건 몫이 …)"은 예외 구절 밖이라 copy.test에 걸린다)
 */
export const RADAR_GUIDE_TEXT = '점선 원 ×1 = 조건 몫이 모두 구 평균인 경우 · 바깥으로 뻗은 꼭짓점 = 이 구역 값을 올린 조건 · 안쪽 = 내린 조건 · 끝 = ×2.5 이상';

const LN2 = Math.log(2);
const LN_EDGE = Math.log(2.5); // 방사형 끝 = ×2.5(가운데 = ×0.4)
const SIMILAR = [0.95, 1.05]; // 이 범위의 ×배는 "비슷"(양 끝 포함)
const UP_COLOR = '#2171b5'; // 높임(위험 파랑). 낮춤 색은 main.css(.zp-why-down = --vw-gray-60)
// 막대 칸 인라인 SVG: 폭 = 칸 폭 100%(main.css .zp-why-r 둘째 칸이 카드 폭에 맞춰 정함), 자리·길이는 % 단위(가운데 50% = ×1)
const BAR = Object.freeze({ h: 12, bar: 8 });
// 방사형 SVG 360×300: 바깥 반지름 105(= ×2.5). 꼭짓점 글자 두 줄(짧은 이름, ×값) 12px·줄 사이 14px, 원 끝에서 9px 바깥.
// asc·desc = 12px 글자의 기준선 위·아래 높이(글자 자리 계산용), tick = 원 눈금 글자 11px. 옆 축 글자 폭(사용승인 연도 76px)이 들도록 가로를 넓혔다
const RADAR = Object.freeze({ w: 360, h: 300, r: 105, gap: 9, font: 12, line: 14, asc: 10, desc: 3, tick: 11 });

/** cell_info why 꼴인가: 정수 6개. */
export function isWhy(why) {
  return Array.isArray(why) && why.length === WHY_LABELS.length && why.every((x) => Number.isInteger(x));
}

// ×배 숫자 글자(× 없이): 0.1 이상은 소수 1자리, 그 아래는 처음 0 아닌 자리까지(0.0으로 보이지 않게)
function timesNum(x) {
  if (x >= 0.1) return x.toFixed(1);
  const digits = Math.min(20, Math.max(1, -Math.floor(Math.log10(x))));
  return x.toFixed(digits);
}
const isSimilar = (x) => x >= SIMILAR[0] && x <= SIMILAR[1];
// 방사형 꼭짓점 색 구분(막대 보기 값 표기와 같은 규칙): "비슷"이면 same, 그 밖은 몫 부호
const toneOf = (ln) => (isSimilar(Math.exp(ln)) ? 'same' : ln > 0 ? 'up' : 'down');

/** 몫(ln)의 ×배 표기: exp(몫) 소수 1자리, 0.95–1.05는 "비슷". */
export function timesText(ln) {
  const x = Math.exp(ln);
  return isSimilar(x) ? WHY_TEXT.similar : `×${timesNum(x)}`;
}

const finite = (v) => typeof v === 'number' && Number.isFinite(v);

/**
 * 막대 행 원값 이름표(WHY_LABELS 순서). 숫자·단위만이고 방향 낱말이 없다(상대 고도는 부호 숫자). 값이 없으면 빈 글자.
 * report.elevText·구역 조건 행의 표기(낮음·높음)와 따로 둔다
 * @param {object | null} info cell_info 구역 항목
 * @returns {string[]}
 */
export function whyTags(info) {
  const z = info ?? {};
  const elev = (e) => `주변 500m 대비 ${e < 0 ? `−${-e}` : e > 0 ? `+${e}` : '0'}m`;
  return [
    finite(z.elev_m) ? elev(z.elev_m) : '',
    finite(z.slope_deg) ? `${z.slope_deg.toFixed(1)}°` : '',
    finite(z.apr_year) ? `${z.apr_year}년` : '',
    finite(z.grnd) ? `${z.grnd}층` : '',
    finite(z.units_mean) ? `${z.units_mean}세대(구역 평균)` : '',
    finite(z.d1011_m) ? `${z.d1011_m}m` : '',
  ];
}

/** 순위 값이 60mm 표 값과 다른 구역이 하나라도 있는가(강우 시나리오가 순위에 반영됐는가). */
export function rainApplied(cells, rankValue, baseValue) {
  return cells.some((c) => rankValue(c) !== baseValue(c));
}

// 구 전체 비 Σn·순위 값 ÷ Σn·60mm 표 값(n = 반지하 주택 수)
function guRatio(cells, rankValue, baseValue) {
  let num = 0;
  let den = 0;
  for (const c of cells) {
    num += c.n_p4 * rankValue(c);
    den += c.n_p4 * baseValue(c);
  }
  return num / den;
}

/**
 * 구역 하나의 강우 몫(ln). 순위 값이 모든 구역에서 60mm 표 값과 같으면(강우 미적용) 정확히 0.
 * @param {object} cell
 * @param {object[]} cells 같은 구 공개 구역 전부
 * @param {(cell: object) => number} rankValue 지도가 순위에 쓴 값
 * @param {(cell: object) => number} baseValue 60mm 표 값
 */
export function rainLn(cell, cells, rankValue, baseValue) {
  if (!rainApplied(cells, rankValue, baseValue)) return 0;
  return Math.log(rankValue(cell) / baseValue(cell)) - Math.log(guRatio(cells, rankValue, baseValue));
}

/** 구 모든 구역의 강우 몫(id → ln, rainLn과 같은 값). 미적용이면 모두 0. */
export function rainLns(cells, rankValue, baseValue) {
  if (!rainApplied(cells, rankValue, baseValue)) return new Map(cells.map((c) => [c.id, 0]));
  const g = Math.log(guRatio(cells, rankValue, baseValue));
  return new Map(cells.map((c) => [c.id, Math.log(rankValue(c) / baseValue(c)) - g]));
}

/** 구 안 모든 구역의 |조건 몫| 최대(ln). why가 없는 구역은 건너뛴다. */
export function whyMaxAbs(cells, info) {
  let m = 0;
  for (const c of cells) {
    const w = info?.[c.id]?.why;
    if (isWhy(w)) for (const x of w) m = Math.max(m, Math.abs(x) / 100);
  }
  return m;
}

/**
 * 막대 축 반 폭(ln): 구 안 모든 구역의 |조건 몫|·|강우 몫| 최대를 ln 2 단위로 올린 값(최소 ln 2 = ×2). 구·시나리오마다 같은 축.
 * @param {object[]} cells
 * @param {object | null} info cell_info 맵(id → 항목)
 * @param {Map<string, number> | number[] | null} rainLns 강우 몫(미적용이면 null)
 * @param {number} [whyMax] 미리 센 구 안 |조건 몫| 최대(view_panel 구별 캐시). 없으면 센다
 */
export function whyScale(cells, info, rainLns, whyMax = whyMaxAbs(cells, info)) {
  let m = whyMax;
  for (const x of rainLns instanceof Map ? rainLns.values() : (rainLns ?? [])) if (Number.isFinite(x)) m = Math.max(m, Math.abs(x));
  return LN2 * Math.max(1, Math.ceil(m / LN2));
}

/**
 * 색 근거 행 모델.
 * @param {{why: number[], rain: {ln: number, applied: boolean}, scale: number, tags?: string[]}} p why = cell_info why(정수 6개),
 *   rain = 강우 몫(미적용이면 {ln: 0, applied: false}), scale = 축 반 폭(whyScale), tags = 원값 이름표(whyTags)
 * @returns {{rows: Array<{label: string, tag: string, ln: number, times: string, side: 'up'|'down', similar: boolean, len: number}>,
 *   rain: {ln: number, applied: boolean, times: string, side: 'up'|'down', len: number}, summary: string, productTimes: string, similar: string[],
 *   scale: number, lns: number[]}} rows = |몫| 큰 순(같으면 WHY_LABELS 순), len = |몫| ÷ 축(0–1), lns = WHY_LABELS 순 몫(방사형)
 */
export function whyModel({ why, rain, scale, tags = [] }) {
  const lns = why.map((w) => w / 100);
  const len = (ln) => Math.min(1, Math.abs(ln) / scale);
  const rows = lns.map((ln, i) => ({
    label: WHY_LABELS[i], tag: tags[i] ?? '', ln, times: timesText(ln), side: ln < 0 ? 'down' : 'up', similar: isSimilar(Math.exp(ln)), len: len(ln),
  })).sort((a, b) => Math.abs(b.ln) - Math.abs(a.ln));
  const rainLnV = rain.applied ? rain.ln : 0;
  const top = rows.find((r) => r.ln > 0);
  // 가장 큰 양의 몫이 "비슷"(×1.05 이하)이어도 올린 크기는 소수 2자리로 쓴다(막대 행은 "비슷")
  const topTimes = top && (top.similar ? `×${Math.exp(top.ln).toFixed(2)}` : top.times);
  const sum = why.reduce((a, b) => a + b, 0) / 100;
  return {
    rows,
    rain: { ln: rainLnV, applied: Boolean(rain.applied), times: rain.applied ? timesText(rainLnV) : '×1', side: rainLnV < 0 ? 'down' : 'up', len: len(rainLnV) },
    summary: top ? `${WHY_TEXT.topPrefix}${top.label} ${topTimes}` : WHY_TEXT.noUp,
    productTimes: `×${timesNum(Math.exp(sum + rainLnV))}`,
    similar: rows.filter((r) => r.similar).map((r) => r.label),
    scale,
    lns,
  };
}

/**
 * 방사형 좌표. 축 i는 12시에서 시계 방향 60°씩. 반지름 = r × 0.5 × (1 + clamp(몫 ÷ ln 2.5, −1, 1)): ×1 = 반, ×2.5 = 끝, ×0.4 = 가운데,
 * |몫| > ln 2.5면 clipped. tone = 꼭짓점 색 구분(막대 보기 값 표기와 같은 규칙: 0.95–1.05 = same, 그 위 = up, 그 아래 = down).
 * labels = 꼭짓점 글자 두 줄(짧은 이름 기준선 y, ×값 기준선 y2)의 자리: 위·아래 축은 가운데 맞춤으로 원 위·아래, 옆 축은 축 끝에서 gap 바깥에
 * 오른쪽 start·왼쪽 end(글자가 원 쪽으로 자라지 않게), 두 줄 묶음의 세로 가운데 = 축 끝 높이
 * @param {number[]} lns WHY_LABELS 순 몫(ln)
 * @param {{r?: number, cx?: number, cy?: number}} [o] 바깥 반지름(×2.5)과 가운데. 기본 SVG 360×300 가운데, 반지름 105
 * @returns {{cx: number, cy: number, r: number, points: Array<{x: number, y: number, clipped: boolean, tone: 'up'|'down'|'same'}>,
 *   ends: Array<{x: number, y: number}>, labels: Array<{x: number, y: number, y2: number, anchor: 'start'|'middle'|'end'}>,
 *   rings: Array<{times: number, r: number, dashed: boolean}>}}
 */
export function radarModel(lns, { r = RADAR.r, cx = RADAR.w / 2, cy = RADAR.h / 2 } = {}) {
  const radius = (ln) => r * 0.5 * (1 + Math.max(-1, Math.min(1, ln / LN_EDGE)));
  const dirs = lns.map((_, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / lns.length;
    return [Math.cos(a), Math.sin(a)];
  });
  const points = lns.map((ln, i) => {
    const rho = radius(ln);
    return { x: cx + rho * dirs[i][0], y: cy + rho * dirs[i][1], clipped: Math.abs(ln) > LN_EDGE, tone: toneOf(ln) };
  });
  const ends = dirs.map(([c, s]) => ({ x: cx + r * c, y: cy + r * s }));
  const labels = dirs.map(([c, s], i) => {
    if (Math.abs(c) < 1e-9) { // 위(12시)·아래(6시) 축
      const y = s < 0 ? cy - r - RADAR.gap - RADAR.desc - RADAR.line : cy + r + RADAR.gap + RADAR.asc;
      return { x: cx, y, y2: y + RADAR.line, anchor: 'middle' };
    }
    const y = ends[i].y - (RADAR.line + RADAR.desc - RADAR.asc) / 2;
    return { x: ends[i].x + Math.sign(c) * RADAR.gap, y, y2: y + RADAR.line, anchor: c > 0 ? 'start' : 'end' };
  });
  const rings = [0.5, 1, 2].map((times) => ({ times, r: radius(Math.log(times)), dashed: times === 1 }));
  return { cx, cy, r, points, ends, labels, rings };
}

const n2 = (v) => String(Math.round(v * 100) / 100);
const rowPlain = (r) => [r.label, r.tag, r.times].filter(Boolean).join(' ');
const rainPlain = (m) => `${WHY_TEXT.rainLabel} ${m.rain.applied ? m.rain.times : WHY_TEXT.rainNone}`;
const productLine = (m) => `${WHY_TEXT.productPrefix}${m.productTimes}${m.rain.applied ? WHY_TEXT.productTailRain : WHY_TEXT.productTail}`;

// 막대 칸 인라인 SVG(칸 폭을 채움, 자리·길이는 칸 폭의 %): 가운데 점선 50% = ×1, 높임은 오른쪽(파랑), 낮춤은 왼쪽(회색). 길이 = len × 50%
function barSvg(side, len) {
  const w = len * 50;
  const x = side === 'down' ? 50 - w : 50;
  return `<svg class="zp-why-svg" width="100%" height="${BAR.h}" aria-hidden="true" focusable="false">`
    + `<rect class="zp-why-bar zp-why-${side}" x="${n2(x)}%" y="${(BAR.h - BAR.bar) / 2}" width="${n2(w)}%" height="${BAR.bar}"/>`
    + `<line class="zp-why-zero" x1="50%" y1="0" x2="50%" y2="${BAR.h}"/></svg>`;
}

function barsHtml(m) {
  const label = `${WHY_TEXT.barsLabel}: ${m.rows.map(rowPlain).join(', ')}`;
  // 이름 칸 = 조건 이름 + 원값 이름표(좁은 카드에서는 이름표부터 말줄임, main.css). 행 전체 글자는 title로도 둔다
  const rows = m.rows.map((r, i) => `<div class="zp-why-r" data-why-row="${i + 1}" title="${esc(rowPlain(r))}">`
    + `<span class="zp-why-n"><span class="zp-why-l">${esc(r.label)}</span>${r.tag ? `<span class="zp-why-t">${esc(r.tag)}</span>` : ''}</span>`
    + `${barSvg(r.side, r.len)}<span class="zp-why-x">${esc(r.times)}</span></div>`).join('');
  return `<div class="zp-why-bars" role="img" aria-label="${esc(label)}">${rows}</div>`;
}

// 방사형(12-13 확대): 바깥 원(×2.5) → 보조 원 ×0.5·×2(옅은 실선)·×1 점선 → 축 6개 → 다각형(옅은 파랑 채움 + 파랑 선) → 원 눈금 글자(3시 방향)
// → 꼭짓점 점(색 구분, 잘리면 속 빈 점) → 꼭짓점 글자(짧은 이름 + 실제 ×값, 점과 같은 색 구분). 옆 번호 목록은 없다(이름·값이 꼭짓점에 있다).
// aria-label = 6개 긴 이름 + 실제 ×값(잘린 축은 범위 밖 표시)
function radarHtml(m) {
  const { cx, cy, r, points, ends, labels, rings } = radarModel(m.lns);
  const label = `${WHY_TEXT.radarLabel}: ${m.lns.map((ln, i) => `${WHY_LABELS[i]} ${timesText(ln)}${points[i].clipped ? WHY_TEXT.clipped : ''}`).join(', ')}`;
  const centre = `cx="${n2(cx)}" cy="${n2(cy)}"`;
  const tspan = (x, y, t, cls) => `<tspan${cls ? ` class="${cls}"` : ''} x="${n2(x)}" y="${n2(y)}">${esc(t)}</tspan>`;
  const svg = `<svg class="zp-why-spider" viewBox="0 0 ${RADAR.w} ${RADAR.h}" width="${RADAR.w}" height="${RADAR.h}" role="img" aria-label="${esc(label)}">`
    + `<circle class="zp-why-edge" ${centre} r="${n2(r)}"/>`
    + rings.map((g) => `<circle class="zp-why-ring${g.dashed ? ' zp-why-ring-1' : ''}" ${centre} r="${n2(g.r)}"${g.dashed ? ' stroke-dasharray="4 3"' : ''}/>`).join('')
    + ends.map((e) => `<line class="zp-why-axis" x1="${n2(cx)}" y1="${n2(cy)}" x2="${n2(e.x)}" y2="${n2(e.y)}"/>`).join('')
    + `<polygon class="zp-why-area" points="${points.map((p) => `${n2(p.x)},${n2(p.y)}`).join(' ')}" fill="${UP_COLOR}" fill-opacity="0.15" stroke="${UP_COLOR}"`
    + ' stroke-width="1.5" stroke-linejoin="round"/>'
    + rings.map((g) => `<text class="zp-why-tick" x="${n2(cx + g.r + 3)}" y="${n2(cy + 4)}" font-size="${RADAR.tick}">×${g.times}</text>`).join('')
    + points.map((p) => `<circle class="zp-why-pt zp-why-${p.tone}${p.clipped ? ' zp-why-clip' : ''}" cx="${n2(p.x)}" cy="${n2(p.y)}" r="${p.clipped ? 4.5 : 4}"/>`).join('')
    + labels.map((l, i) => `<text class="zp-why-vl zp-why-${points[i].tone}" data-why-axis="${i + 1}" x="${n2(l.x)}" y="${n2(l.y)}" text-anchor="${l.anchor}"`
      + ` font-size="${RADAR.font}">${tspan(l.x, l.y, WHY_SHORT[i])}${tspan(l.x, l.y2, timesText(m.lns[i]), 'zp-why-vx')}</text>`).join('')
    + '</svg>';
  return `<div class="zp-why-radar">${svg}</div><p class="zp-why-guide">${esc(RADAR_GUIDE_TEXT)}</p>`;
}

/**
 * 색 근거 값 칸 HTML: 요약 줄 → 막대 6행 또는 방사형(+ 읽는 법 줄) → 강우 몫 행 → 곱 줄 → 고정 단서 줄. 글자는 이스케이프한다.
 * 막대 행 표지 data-why-row="1"–"6"(|몫| 큰 순), 강우 행 data-why-rain, 방사형 꼭짓점 글자 data-why-axis="1"–"6"(WHY_LABELS 순)
 * @param {ReturnType<typeof whyModel>} m
 * @param {'bar'|'radar'} view 모르는 값이면 막대
 */
export function whyBodyHtml(m, view) {
  const chart = view === 'radar' ? radarHtml(m) : barsHtml(m);
  const rainValue = m.rain.applied
    ? `${barSvg(m.rain.side, m.rain.len)}<span class="zp-why-x">${esc(m.rain.times)}</span>`
    : `<span class="zp-why-none">${esc(WHY_TEXT.rainNone)}</span>`;
  return `<p class="zp-why-sum">${esc(m.summary)}</p>${chart}`
    + `<div class="zp-why-r zp-why-rain" data-why-rain title="${esc(rainPlain(m))}"><span class="zp-why-n"><span class="zp-why-l">${esc(WHY_TEXT.rainLabel)}</span></span>`
    + `${rainValue}</div>`
    + `<p class="zp-why-prod">${esc(productLine(m))}</p><p class="zp-why-note">${esc(WHY_TEXT.caveat)}</p>`;
}

/** 색 근거 행의 글자 줄(패널 모델 행 값): ×1 정의, 요약, 막대 6행(이름 이름표 ×값), 강우 몫, 곱, 단서. */
export function whyLines(m) {
  return [WHY_TEXT.base, m.summary, ...m.rows.map(rowPlain), rainPlain(m), productLine(m), WHY_TEXT.caveat];
}

/**
 * 구역 문안의 색 근거 값(report.zoneReport why): 조건 6개 ×값(|몫| 큰 순), 곱. 강우 시나리오면 강우 몫(화면 행 이름 그대로)을 더하고 곱 줄을
 * 화면 그대로 쓴다(곱의 기준이 문안 머리의 ×1 정의와 달라 "조건·강우 몫이 모두 구 평균인 경우 대비"를 밝힌다, Ruling 18)
 */
export function whyReportText(m) {
  const parts = m.rows.map((r) => `${r.label} ${r.times}`);
  if (!m.rain.applied) return `${parts.join(' · ')} → ${WHY_TEXT.productPrefix}${m.productTimes}`;
  parts.push(`${WHY_TEXT.rainLabel} ${m.rain.times}`);
  return `${parts.join(' · ')} → ${productLine(m)}`;
}
