// 화면 ① 호우마다 다른 피해 지역 · ② 지금의 대응과 빈틈. 상태(해시)와 무관한 고정 화면이라 처음 한 번만 그린다(main.js createShell).
// - ① 수치는 story.json facts에서, 구별 지도 값은 records.json gu에서 읽는다. 은평 동 수는 dong_table의 은평 동 수다(판정 R7).
//   facts 수치 요소에는 data-fact="<키>", 구 지도 값 표기에는 data-gu-value="<계약 값>"을 단다. 은평 동 수는 data-count를 단다
//   (data-fact를 달면 smoke 기준 7개가 8개가 된다)
// - ① 지도는 배경 타일 없이 gu.geojson을 SVG로 그린다(Leaflet·타일 요청 없음). 등장방형 근사(D13과 같은 방식)로 투영한다
// - 관측 기록 수는 계약 값(0 | 5 이상 정수 | "1–4" | "가림")만 표기한다. "가림"과 계약 밖 값은 format.fmtRecord처럼 화면에
//   "비공개"로 보인다(그래서 화면에 정수 1–4가 나오지 않는다). data-gu-value에는 계약 값("가림")을 그대로 단다. 확률·예상 건수는 내지 않는다
// - ② 문장·1차 자료 수치·출처 링크는 index.html에 있고, 이 모듈은 패널 계산 수치(history_list_capture_2025) 하나만 채운다
// 오류: 자료가 계약과 다르면(facts 값이 숫자가 아님, 은평 동 없음, records.json에 구나 사건 열이 없음, 표기 자리 없음)
// 그대로 던진다(main.js boot → renderFailed). 값이 있는데 계약 밖이면 던지지 않고 "비공개"로 보인다.
// story.json·records.json을 받지 못한 경우(Ctx 값 null, 최종 검토 A3)는 던지지 않고 그 자료를 쓰는 자리에 STORY_MISSING 안내를 둔다.
import { fmtRecord, isContractRecord, MASK_RANGE, MASKED, MASKED_LABEL } from './format.js';
import { RECORD_COLORS, NO_DATA_COLOR, GU_LINE_COLOR, recordColor } from './colors.js';

const MISSING = '–';
const EUNPYEONG = '11380';
export const STORY_WAVES = Object.freeze(['2022', '2025']);
const MAP_W = 600; // SVG viewBox 너비(사용자 단위)
const MAP_PAD = 6;

const RECORD_FACTS = new Set(['rec2025_total', 'top5_2022_rec2025']);
const SHARE_FACTS = new Set(['forecast9_share_2025', 'eunpyeong_share_2025', 'history_list_capture_2025']);
const COUNT_FACTS = new Set(['forecast9_n_dong', 'forecast9_n_p4']);

// ① 사실 줄(2026-11-30 쉬운 말 명세 → 12-06 발표형 개편: 명사형 개조식 '항목: 값', '… 차지', 마침표 없음).
// {fact}는 story.facts 값, {count}는 자료에서 센 값이다. 기록 수 표기("813건")는 "건"을 포함한다(가림 값이면 "비공개").
// josa: true인 값 뒤에는 표기 글자에 맞춘 목적격 조사(을/를)를 붙인다(factSentences). 명사형 줄에는 쓰지 않는다
export const FACT_TEMPLATES = Object.freeze([
  ['2025년 8월 13일 호우 반지하 주택 침수 기록: ', { fact: 'rec2025_total' }],
  ['2022년 피해가 가장 컸던 5개 구의 2025년 기록: ', { fact: 'top5_2022_rec2025' }],
  ['2025년 침수예보 9개 구(동 ', { fact: 'forecast9_n_dong' }, '개, 반지하 주택 ', { fact: 'forecast9_n_p4' }, '곳): 기록의 ',
    { fact: 'forecast9_share_2025' }, ' 차지'],
  ['은평구 ', { count: 'eunpyeong_n_dong' }, '개 동: 기록의 ', { fact: 'eunpyeong_share_2025' }, ' 차지'],
]);

// 숫자를 읽을 때 끝소리에 받침이 있는가(영·일·삼·육·칠·팔은 있음, 이·사·오·구는 없음)
const DIGIT_BATCHIM = { 0: true, 1: true, 2: false, 3: true, 4: false, 5: false, 6: true, 7: true, 8: true, 9: false };

// ---- 순수 도우미(node 테스트 대상) ----

/**
 * 비율(0–1) → 백분율. 10% 이상은 정수("66%", "100%"), 10% 미만은 소수 1자리("5.9%"),
 * 0보다 크고 0.1% 미만은 "0.1% 미만". 0과 1 사이 값은 "0%"·"100%"로 반올림하지 않는다(99.5% 이상 100% 미만은 "99% 초과").
 * 숫자가 아니거나 0–1 밖이면 "–".
 */
export function fmtShare(x) {
  if (!Number.isFinite(x) || x < 0 || x > 1) return MISSING;
  if (x === 0) return '0%';
  if (x === 1) return '100%';
  const p = x * 100;
  if (p < 0.1) return '0.1% 미만';
  const p1 = Math.round(p * 10) / 10;
  if (p1 < 10) return `${p1.toFixed(1)}%`;
  const p0 = Math.round(p);
  return p0 >= 100 ? '99% 초과' : `${p0}%`;
}

/**
 * 표기 글자 뒤에 붙일 목적격 조사. 끝 글자가 한글이면 받침으로, "%"이면 "퍼센트"로 읽어 "를", 숫자면 읽는 소리로 고른다.
 * 그 밖의 끝 글자(빈 글자 포함)는 던진다(조사를 짐작해 붙이지 않는다).
 */
export function objParticle(text) {
  const last = String(text).trim().slice(-1);
  const code = last.charCodeAt(0);
  let batchim;
  if (code >= 0xac00 && code <= 0xd7a3) batchim = (code - 0xac00) % 28 !== 0;
  else if (last === '%') batchim = false;
  else if (Object.hasOwn(DIGIT_BATCHIM, last)) batchim = DIGIT_BATCHIM[last];
  else throw new RangeError(`조사를 고를 수 없는 표기: ${JSON.stringify(text)}`);
  return batchim ? '을' : '를';
}

/** 관측 기록 값 → 계약 값. 계약 값(format.isContractRecord)은 그대로 두고, 그 밖의 값은 "가림"(fmtRecord와 같은 판정). */
export function toContractRecord(v) {
  return isContractRecord(v) ? v : MASKED;
}

/**
 * story.facts 값 하나의 화면 표기. 기록 수 → fmtRecord("813건", 가림 쪽으로 실패), 비율 → fmtShare, 개수 → 천 단위 쉼표.
 * 비율·개수가 숫자가 아니거나 범위 밖이면 던진다(계약 V12 위반을 화면에 "–"로 숨기지 않는다).
 */
export function factText(facts, key) {
  const v = facts?.[key];
  if (RECORD_FACTS.has(key)) return fmtRecord(v);
  if (SHARE_FACTS.has(key)) {
    if (!Number.isFinite(v) || v < 0 || v > 1) throw new TypeError(`story.facts.${key}가 0–1 비율이 아니다(${JSON.stringify(v)})`);
    return fmtShare(v);
  }
  if (COUNT_FACTS.has(key)) {
    if (!Number.isInteger(v) || v < 0) throw new TypeError(`story.facts.${key}가 0 이상 정수가 아니다(${JSON.stringify(v)})`);
    return v.toLocaleString('ko-KR');
  }
  throw new RangeError(`unknown story fact: ${key}`);
}

/**
 * ① 사실 문장 4개. 각 문장은 조각 배열 [{text, fact?, count?}]이고 text를 이으면 화면 문장이 된다.
 * @param {object} facts story.facts
 * @param {{eunpyeong_n_dong: number}} counts 자료에서 센 값(정수 1 이상)
 */
export function factSentences(facts, counts) {
  return FACT_TEMPLATES.map((parts) => parts.flatMap((p) => {
    if (typeof p === 'string') return [{ text: p }];
    if (p.fact) {
      const text = factText(facts, p.fact);
      return p.josa ? [{ text, fact: p.fact }, { text: objParticle(text) }] : [{ text, fact: p.fact }];
    }
    const n = counts?.[p.count];
    if (!Number.isInteger(n) || n < 1) throw new TypeError(`${p.count}가 1 이상 정수가 아니다(${JSON.stringify(n)})`);
    return [{ text: n.toLocaleString('ko-KR'), count: p.count }];
  }));
}

/** 공개 동 표(Map 또는 배열)에서 한 구의 동 수. */
export function countGuDongs(dongs, gu_cd) {
  let n = 0;
  for (const d of dongs.values()) if (d.gu_cd === gu_cd) n += 1;
  return n;
}

/** 범례 행 [{color, label}]: 기록 구간 5개와 "비공개"(계약 값 "가림"의 화면 표기). */
export function recordLegendRows() {
  const labels = ['0건', `${MASK_RANGE}건`, '5–49건', '50–499건', '500건 이상'];
  return [...RECORD_COLORS.map((color, k) => ({ color, label: labels[k] })), { color: NO_DATA_COLOR, label: MASKED_LABEL }];
}

// 고리(투영 좌표)의 부호 있는 면적과 무게중심(신발끈 공식)
function ringCentroid(ring) {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const [x0, y0] = ring[i];
    const [x1, y1] = ring[(i + 1) % ring.length];
    const c = x0 * y1 - x1 * y0;
    a += c;
    cx += (x0 + x1) * c;
    cy += (y0 + y1) * c;
  }
  a /= 2;
  return { area: a, point: a === 0 ? ring[0] : [cx / (6 * a), cy / (6 * a)] };
}

/** 점이 고리 안에 있는가(반직선 교차). */
export function inRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * 구 이름·값 표기 자리. 고리의 무게중심이 고리 안이면 그 점, 밖이면(오목한 모양) 무게중심 높이의 가로선이
 * 고리 안을 지나는 가장 긴 구간의 가운데.
 */
export function labelPoint(ring) {
  const { point } = ringCentroid(ring);
  if (inRing(point, ring)) return point;
  const y = point[1];
  const xs = [];
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y)) xs.push(xi + ((y - yi) * (xj - xi)) / (yj - yi));
  }
  xs.sort((a, b) => a - b);
  let best = null;
  for (let k = 0; k + 1 < xs.length; k += 2) if (!best || xs[k + 1] - xs[k] > best[1] - best[0]) best = [xs[k], xs[k + 1]];
  return best ? [(best[0] + best[1]) / 2, y] : point;
}

function polygonsOf(geometry) {
  if (geometry?.type === 'Polygon') return [geometry.coordinates];
  if (geometry?.type === 'MultiPolygon') return geometry.coordinates;
  throw new TypeError(`gu.geojson: 지원하지 않는 도형(${geometry?.type})`);
}

const r1 = (v) => Math.round(v * 10) / 10;

/**
 * gu.geojson → SVG 도형. 등장방형 근사(x = 경도·cos(가운데 위도), y = −위도)로 너비 width에 맞춘다.
 * @returns {{width: number, height: number, shapes: {gu_cd: string, gu: string, d: string, label: number[]}[]}}
 *   d는 SVG 경로(소수 1자리, 고리마다 M…Z), label은 가장 큰 바깥 고리의 표기 자리
 */
export function projectGu(features, width = MAP_W, pad = MAP_PAD) {
  const polys = features.map((f) => polygonsOf(f.geometry));
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const ps of polys) for (const rings of ps) for (const ring of rings) for (const [lng, lat] of ring) {
    x0 = Math.min(x0, lng); x1 = Math.max(x1, lng); y0 = Math.min(y0, lat); y1 = Math.max(y1, lat);
  }
  const k = Math.cos((((y0 + y1) / 2) * Math.PI) / 180);
  const s = (width - 2 * pad) / ((x1 - x0) * k);
  const height = r1((y1 - y0) * s + 2 * pad);
  const px = ([lng, lat]) => [r1(pad + (lng - x0) * k * s), r1(pad + (y1 - lat) * s)];
  const shapes = features.map((f, i) => {
    const proj = polys[i].map((rings) => rings.map((ring) => ring.map(px)));
    const d = proj.flatMap((rings) => rings.map((ring) => `M${ring.map(([x, y]) => `${x},${y}`).join('L')}Z`)).join('');
    const outer = proj.map((rings) => rings[0]).reduce((a, b) => (Math.abs(ringCentroid(b).area) > Math.abs(ringCentroid(a).area) ? b : a));
    return { gu_cd: f.properties.gu_cd, gu: f.properties.gu, d, label: labelPoint(outer).map(r1) };
  });
  return { width, height, shapes };
}

/**
 * 지도 한 장에서 구 하나의 표기 {value(계약 값), text(화면 표기), color}. 값이 계약 밖이면 value "가림", text "비공개".
 * records.json에 그 구나 그 사건 열이 아예 없으면 던진다. 빠진 값을 "비공개"로 보이면 화면 주석
 * ("합계로 거꾸로 계산될 수 있는 값은 '비공개'로 표시")이 사실과 달라지기 때문이다.
 */
export function guMapValues(records, gu_cd, wave) {
  const row = records?.gu?.[gu_cd];
  if (row === null || typeof row !== 'object') throw new RangeError(`records.json gu에 ${gu_cd} 구가 없다`);
  if (!Object.hasOwn(row, wave)) throw new RangeError(`records.json gu.${gu_cd}에 ${wave}년 값이 없다`);
  const value = toContractRecord(row[wave]);
  return { value, text: fmtRecord(value), color: recordColor(value) };
}

/** 2025 예보 구 이름(meta.gu의 forecast_2025). */
export function forecastGuNames(guList) {
  return (guList ?? []).filter((g) => g.forecast_2025 === true).map((g) => g.gu);
}

// ---- 화면 ----

const SVG_NS = 'http://www.w3.org/2000/svg';

function el(tag, attrs = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else e.setAttribute(k, v);
  }
  e.append(...children);
  return e;
}

function svg(tag, attrs = {}, ...children) {
  const e = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'text') e.textContent = v;
    else e.setAttribute(k, v);
  }
  e.append(...children);
  return e;
}

// 필수 표기 자리(index.html). 없으면 던진다
function need(root, selector) {
  const e = root.querySelector(selector);
  if (!e) throw new Error(`화면 ①② 표기 자리가 없다(${selector})`);
  return e;
}

function renderFacts(list, sentences) {
  list.replaceChildren(...sentences.map((parts) => el('li', {}, ...parts.map((p) => {
    if (p.fact) return el('span', { class: 'fact', 'data-fact': p.fact, text: p.text });
    if (p.count) return el('span', { class: 'fact', 'data-count': p.count, text: p.text });
    return p.text;
  }))));
}

function guMap(proj, records, wave, titleId) {
  const shapes = svg('g', { class: 'gu-shapes' });
  const labels = svg('g', { class: 'gu-labels' });
  for (const s of proj.shapes) {
    const v = guMapValues(records, s.gu_cd, wave);
    shapes.append(svg('path', { d: s.d, fill: v.color, stroke: GU_LINE_COLOR, 'data-gu': s.gu_cd },
      svg('title', { text: `${s.gu} ${wave}년 침수 기록 ${v.text}` })));
    const [x, y] = s.label;
    labels.append(svg('text', { class: 'gu-label', x, y },
      svg('tspan', { class: 'gu-name', x, dy: '-0.15em', text: s.gu }),
      svg('tspan', { class: 'gu-value', x, dy: '1.15em', 'data-gu-value': String(v.value), text: v.text })));
  }
  return svg('svg', { class: 'gu-map-svg', viewBox: `0 0 ${proj.width} ${proj.height}`, 'aria-labelledby': titleId }, shapes, labels);
}

function legend() {
  const rows = recordLegendRows().map((r) => {
    const sw = el('span', { class: 'sw', 'aria-hidden': 'true' });
    sw.style.background = r.color;
    sw.style.borderColor = GU_LINE_COLOR;
    return el('li', {}, sw, r.label);
  });
  return [el('p', { class: 'legend-title', text: '구별 침수 기록(침수흔적 안 반지하 주택 수)' }), el('ul', {}, ...rows)];
}

// story.json·records.json을 받지 못했을 때(data.loadCore가 null로 둔다, 최종 검토 A3) 그 자료를 쓰는 자리의 안내(합니다체 한 문장).
// 화면 전체를 막지 않고 이 자리만 바뀐다. 자료가 있는데 계약과 다르면 전처럼 던진다
export const STORY_MISSING = Object.freeze({
  facts: '핵심 수치 자료를 불러오지 못했습니다.',
  maps: '구별 침수 기록 자료를 불러오지 못했습니다.',
});

/**
 * @param {HTMLElement} root #s1과 #s2를 담은 요소(main)
 * @param {object} ctx data.loadCore의 Ctx(records, story, gu, dongs, meta). records·story는 받지 못했으면 null
 */
export function initStory(root, ctx) {
  const s1 = need(root, '#s1');
  const s2 = need(root, '#s2');
  const hasStory = ctx.story !== null && ctx.story !== undefined;
  const hasRecords = ctx.records !== null && ctx.records !== undefined;

  // ① 사실 문장(한계 문장은 index.html에서 이 목록보다 앞에 있다). story.json이 없으면 안내 한 줄
  const facts = need(s1, '#s1-facts');
  if (hasStory) renderFacts(facts, factSentences(ctx.story.facts, { eunpyeong_n_dong: countGuDongs(ctx.dongs, EUNPYEONG) }));
  else facts.replaceChildren(el('li', { class: 'placeholder', text: STORY_MISSING.facts }));

  // 예보 9개 구 이름(index.html 출처 문장 "2025년 침수예보가 난 9개 구(언론 보도): …"의 콜론 뒤 목록 자리). 이름은 meta.gu의 forecast_2025에서 읽는다
  need(s1, '#s1-forecast-gu').textContent = forecastGuNames(ctx.meta?.gu).join('·');

  // ① 구별 기록 지도 2장(배경 타일 없음). records.json이 없으면 그림마다 안내 한 줄, 범례는 비운다
  const proj = projectGu(ctx.gu?.features ?? []);
  if (proj.shapes.length === 0) throw new Error('gu.geojson에 구가 없다');
  for (const wave of STORY_WAVES) {
    const fig = need(s1, `figure[data-wave="${wave}"]`);
    fig.querySelector('svg')?.remove();
    fig.querySelector('.placeholder')?.remove();
    if (!hasRecords) {
      fig.append(el('p', { class: 'placeholder', text: STORY_MISSING.maps }));
      continue;
    }
    const cap = need(fig, 'figcaption');
    cap.id = `s1-map-${wave}-title`;
    fig.append(guMap(proj, ctx.records, wave, cap.id));
  }
  need(s1, '#s1-legend').replaceChildren(...(hasRecords ? legend() : []));

  // ② 패널 계산 수치(story.json이 없으면 '–')
  need(s2, '[data-fact="history_list_capture_2025"]').textContent = hasStory ? factText(ctx.story.facts, 'history_list_capture_2025') : MISSING;
}
