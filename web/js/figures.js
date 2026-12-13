// 풀이 창 개념도 7개(용어 풀이 창 개편 Task 2). 인라인 SVG 문자열(코드 안 고정 상수: 모듈을 불러올 때 아래 도구로 한 번 만들고 얼린다)과 설명 줄.
// - 모두 개념도(실제 값 없음). 숫자는 고정 이름표만: 5·10·20%, 100m·500m, 강우량계 47곳, 연도, 묶음 1–5, 2025년 8월 13일, 서울 평균 대비 =1 기준
// - SVG 규칙(tests/web/svg_check.js): <svg xmlns viewBox="0 0 520 H" role="img" aria-labelledby> + 첫 자식 <title>(id = 그림 id + "-t"),
//   요소 = svg·g·title·rect·line·polyline·polygon·path·circle·text·tspan(화살촉 = polygon, url( 없음), 표시 속성만(style 속성 없음),
//   글자 크기 13(viewBox 단위, 맨 바깥 g에서 상속), 글꼴은 페이지 글꼴 상속(지정 없음), 색 = 사이트 값(단계 #084594·#2171b5·#6baed6·#d9d9d9,
//   강조 #3049C9, 회색 #2E3643·#9AA3AF·#E1E4EA, 시험 연도 #E8590C. 글자는 진회색 #2E3643 또는 강조 #3049C9: 흰 바탕 대비 4.5 이상)
// - 글자 넘침 방지(감사 I6): SVG <text>는 줄바꿈이 없어 긴 이름은 <tspan x dy> 2–3줄. 글자를 담는 상자는 <g data-box="x,y,w,h">(첫 자식 = 같은 rect)로
//   묶어 시험이 어림 폭(Σ 한글 1.0 · 그 밖 0.55 × 크기)을 상자 폭과 대조한다. 상자 밖 글자는 0–520 안
// - 크기: 풀이 창 내용 폭 520px(창 560px − 좌우 여백 20px) = viewBox 폭이라 넓은 화면에서 1:1(주제 풀이 창 760px에서는 720px로 확대).
//   512px 이하 화면은 main.css가 그림만 가로 스크롤(최소 폭 480px, 글자 12px 이상 유지. Task 3 컨트롤러 추가로 기준 480 → 512px)
// - 창 자리(glossary.js): 도입 근거 칸 뒤, 자세히 보기 앞. 교차검증 → fig-cv, 포착률 → fig-capture, 공간 자기상관 → fig-lisa.
//   나머지 넷(fig-data·fig-index·fig-spatial·fig-ai)은 주제 풀이(topics.js)가 근거 칸 뒤에 쓴다
// 모듈 최상위에서 DOM을 건드리지 않는다(node에서 import한다: tests/web/figures.test.js, glossary.js).
import { esc } from './tablehtml.js';

const W = 520;
const FS = 13; // 글자 크기(viewBox 단위)
const LH = 16; // 줄 간격
const INK = '#2E3643';
const GRAY = '#9AA3AF';
const LIGHT = '#E1E4EA';
const ACCENT = '#3049C9';
const TEST = '#E8590C';
const TIER = ['#084594', '#2171b5', '#6baed6', '#d9d9d9']; // 최우선 · 우선 · 차순위 · 그 외(담당자 탭 점검 단계 색)
const BOLD = { 'font-weight': 700 };
const START = { 'text-anchor': 'start' };
const END = { 'text-anchor': 'end' };

// ---- 도구(문자열만 만든다) ----

const num = (v) => String(Math.round(v * 10) / 10);
// 속성 글자(undefined·null 값은 뺀다: 기본 속성 지우기)
const attrs = (o) => Object.entries(o).filter(([, v]) => v !== undefined && v !== null)
  .map(([k, v]) => ` ${k}="${typeof v === 'number' ? num(v) : esc(v)}"`).join('');
const el = (tag, o, body) => (body === undefined ? `<${tag}${attrs(o)}/>` : `<${tag}${attrs(o)}>${body}</${tag}>`);

/**
 * 글자 요소. lines = 글자 하나(한 줄) 또는 줄 목록(둘째 줄부터 tspan x + dy). 줄 항목은 글자 또는 [글자, 줄 속성].
 * 맨 바깥 g가 글자 크기 13·진회색·가운데 맞춤을 준다.
 */
function text(x, y, lines, { lh = LH, ...o } = {}) {
  const ls = (Array.isArray(lines) ? lines : [lines]).map((l) => (typeof l === 'string' ? [l, {}] : l));
  const body = ls.length === 1 && !Object.keys(ls[0][1]).length ? esc(ls[0][0])
    : ls.map(([s, a], i) => el('tspan', { x, dy: i ? lh : undefined, ...a }, esc(s))).join('');
  return el('text', { x, y, ...o }, body);
}

/** 이름 상자: <g data-box> + 둥근 rect + 가운데 글자(줄 수만큼 세로 가운데). rect·txt = 덮어쓸 속성, extra = 상자 안 덧그림. */
function box(x, y, w, h, lines, { rect = {}, txt = {}, lh = LH, extra = '' } = {}) {
  const n = Array.isArray(lines) ? lines.length : 1;
  const base = y + h / 2 - ((n - 1) * lh) / 2 + 4.5; // 한글 글자 가운데 ≈ 기준선 − 0.35 × 크기
  return `<g data-box="${[x, y, w, h].map(num).join(',')}">`
    + el('rect', { x, y, width: w, height: h, rx: 6, fill: 'none', stroke: GRAY, ...rect })
    + text(x + w / 2, base, lines, { lh, ...txt }) + extra + '</g>';
}

/** 화살표: 선 + 화살촉(polygon, url( 참조 없음). */
function arrow(x1, y1, x2, y2, { color = GRAY, width = 1.5, head = 7, half = 3.5 } = {}) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const [ux, uy] = [(x2 - x1) / len, (y2 - y1) / len];
  const [bx, by] = [x2 - ux * head, y2 - uy * head];
  const tip = [[x2, y2], [bx - uy * half, by + ux * half], [bx + uy * half, by - ux * half]].map((p) => p.map(num).join(',')).join(' ');
  return el('line', { x1, y1, x2: bx, y2: by, stroke: color, 'stroke-width': width }) + el('polygon', { points: tip, fill: color });
}

/** 그림 SVG: 이름표 title이 첫 자식, 나머지는 글자 기본값(크기·색·맞춤)을 주는 g 하나 안. */
const svg = (id, h, title, parts) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${h}" role="img" aria-labelledby="${id}-t">`
  + `<title id="${id}-t">${esc(title)}</title><g font-size="${FS}" fill="${INK}" text-anchor="middle">${parts.join('')}</g></svg>`;

// ---- 그림 ----

// 자료 흐름: 왼쪽 자료 상자 5개 → 필지 × 연도 자료 → AI 모형 → 100m 구역 값·구 안 순위. 아래 곁가지 둘(점선 상자)
const FIG_DATA = (() => {
  const src = ['침수흔적도', ['건축물대장·', '건물 위치'], 'FABDEM 표고', '강우량계 47곳', '2010·2011년 흔적'];
  const ys = src.map((_, i) => 10 + i * 44);
  const main = { rect: { stroke: ACCENT, 'stroke-width': 1.5 } };
  const side = { rect: { 'stroke-dasharray': '4 3' } };
  return svg('fig-data', 236, '자료 흐름 개념도', [
    ...src.map((s, i) => box(8, ys[i], 128, 36, s)),
    el('path', { d: `${ys.map((y) => `M136 ${y + 18}H148`).join('')}M148 28V204`, fill: 'none', stroke: GRAY, 'stroke-width': 1.5 }),
    arrow(148, 116, 164, 116),
    box(164, 94, 96, 44, ['필지 × 연도', '자료'], main),
    arrow(260, 116, 282, 116),
    box(282, 94, 74, 44, 'AI 모형', main),
    arrow(356, 116, 378, 116),
    box(378, 94, 134, 44, ['100m 구역 값·', '구 안 순위'], { ...main, txt: BOLD }),
    box(164, 154, 110, 32, '기상청 예보', side),
    arrow(274, 170, 378, 170),
    box(378, 154, 134, 32, '순위 갱신', side),
    box(164, 196, 110, 32, '인구·수급자', side),
    arrow(274, 212, 378, 212),
    box(378, 196, 134, 32, '동 지표 카드', side),
  ]);
})();

// 계산 사슬(2단): 위 = 사슬 상자 5개, 아래 = 점검 단계 색 견본 4개
const FIG_INDEX = (() => {
  const xs = [3, 109, 215, 321, 427];
  const main = { rect: { stroke: ACCENT, 'stroke-width': 1.5 } };
  // p̂: 기울인 p 위 모자(꺾은선). 결합 부호(U+0302)는 글꼴마다 자리가 어긋나 선으로 그린다
  const hat = el('polyline', { points: '45,43 49,39.5 53,43', fill: 'none', stroke: INK, 'stroke-width': 1.2 });
  const swatchX = [236, 309, 369, 442];
  return svg('fig-index', 140, '계산 사슬 개념도', [
    box(xs[0], 8, 90, 60, ['필지 예측값', ['p', { 'font-style': 'italic' }]], { ...main, lh: 20, extra: hat }),
    box(xs[1], 8, 90, 60, '구역 평균', main),
    box(xs[2], 8, 90, 60, ['서울 평균', '대비', '(=1 기준)'], main),
    box(xs[3], 8, 90, 60, '구 안 순위', main),
    box(xs[4], 8, 90, 60, ['누적', '5·10·20%'], { ...main, txt: BOLD }),
    ...xs.slice(1).map((x) => arrow(x - 16, 38, x, 38)),
    arrow(472, 68, 472, 92),
    `<g data-box="150,92,366,40">${el('rect', { x: 150, y: 92, width: 366, height: 40, rx: 6, fill: 'none', stroke: LIGHT, 'stroke-width': 1.5 })}`
      + text(162, 116.5, '점검 단계', { ...START, ...BOLD })
      + swatchX.map((x, i) => el('rect', { x, y: 105, width: 14, height: 14, fill: TIER[i], stroke: i === 3 ? GRAY : undefined })
        + text(x + 20, 116.5, ['최우선', '우선', '차순위', '그 외'][i], START)).join('')
      + '</g>',
  ]);
})();

// 공간 기법 세 칸: (가) 100m 격자 + 반경 500m 이웃 원, (나) 필지 → 가장 가까운 흔적 도형 점선, (다) 강우량계 4곳 → 필지(가까울수록 굵은 선)
const FIG_SPATIAL = (() => {
  const panel = (px, head, bottom, body) => `<g data-box="${px},4,168,188">`
    + el('rect', { x: px, y: 4, width: 168, height: 188, rx: 8, fill: 'none', stroke: LIGHT, 'stroke-width': 1.5 })
    + text(px + 84, 24, head, BOLD) + body + text(px + 84, 164, bottom) + '</g>';
  const grid = (px) => {
    const [x0, y0, c, k] = [px + 40, 46, 8, 11]; // 100m 구역 = 칸 하나(8), 11 × 11칸, 가운데 칸 = 여섯째
    const d = Array.from({ length: k + 1 }, (_, i) => `M${x0 + i * c} ${y0}v${k * c}M${x0} ${y0 + i * c}h${k * c}`).join('');
    return el('path', { d, fill: 'none', stroke: LIGHT })
      + el('circle', { cx: px + 84, cy: 90, r: 40, fill: TIER[2], 'fill-opacity': 0.4, stroke: TIER[1], 'stroke-width': 1.5 }) // 반경 500m = 5칸
      + el('rect', { x: px + 80, y: 86, width: 8, height: 8, fill: TIER[0] })
      + el('line', { x1: px + 84, y1: 90, x2: px + 124, y2: 90, stroke: INK, 'stroke-width': 1.2 })
      + text(px + 131, 94.5, '500m', START);
  };
  const trace = (px) => {
    const poly = (pts) => el('polygon', { points: pts.map(([a, b]) => `${px + a},${b}`).join(' '), fill: GRAY, 'fill-opacity': 0.35, stroke: GRAY });
    return poly([[14, 40], [50, 36], [54, 52], [18, 56]])
      + poly([[92, 100], [110, 64], [150, 58], [158, 102], [124, 122]]) // 가장 가까운 도형: 꼭짓점 (92, 100)이 필지에서 가장 가까운 점
      + text(px + 126, 94, '흔적')
      + el('line', { x1: px + 44, y1: 124, x2: px + 92, y2: 100, stroke: ACCENT, 'stroke-width': 1.5, 'stroke-dasharray': '4 3' })
      + el('circle', { cx: px + 44, cy: 124, r: 4, fill: INK })
      + text(px + 44, 143, '필지');
  };
  const gauges = (px) => {
    const G = [[64, 98, 4], [146, 58, 2.2], [40, 136, 1.6], [156, 140, 1.1]]; // [x, y, 선 굵기]: 필지(96, 96)에서 가까운 차례로 굵게
    return G.map(([x, y, w]) => el('line', { x1: px + x, y1: y, x2: px + 96, y2: 96, stroke: TIER[1], 'stroke-width': w })).join('')
      + G.map(([x, y]) => el('rect', { x: px + x - 4, y: y - 4, width: 8, height: 8, fill: TIER[1] })).join('')
      + el('circle', { cx: px + 96, cy: 96, r: 4, fill: INK })
      + text(px + 90, 86, '필지', END)
      + text(px + 124, 46, '강우량계');
  };
  return svg('fig-spatial', 196, '공간 기법 개념도', [
    panel(2, '(가) 상대 고도', ['상대 고도 =', '구역 − 이웃 평균'], grid(2)),
    panel(176, '(나) 흔적 거리', ['가장 가까운 흔적 도형', '최단 거리'], trace(176)),
    panel(350, '(다) 강우 역가중', ['가까울수록 큰 비중', '거리 제곱 역가중'], gauges(350)),
  ]);
})();

// 학습·시험 구분: 연도 축 2010–2025(해마다 같은 간격), 2010·2011 회색 점, 2020–2024 파란 띠, 2025 주황 칸
const FIG_AI = (() => {
  const X = (yr) => 34 + (yr - 2010) * 31;
  const years = Array.from({ length: 16 }, (_, i) => 2010 + i);
  return svg('fig-ai', 148, '학습·시험 연도 구분 개념도', [
    text(406, 18, [['2020–2024년 학습', BOLD], '자치구 5개 묶음 교차검증']),
    el('rect', { x: X(2020) - 12, y: 44, width: X(2024) - X(2020) + 24, height: 22, rx: 4, fill: TIER[1] }),
    el('rect', { x: X(2025) - 12, y: 44, width: 24, height: 22, rx: 4, fill: TEST }),
    ...[2010, 2011].map((yr) => el('circle', { cx: X(yr), cy: 55, r: 6, fill: GRAY })),
    el('line', { x1: 18, y1: 80, x2: 514, y2: 80, stroke: INK, 'stroke-width': 1.2 }),
    el('path', { d: years.map((yr) => `M${X(yr)} 80v5`).join(''), fill: 'none', stroke: INK }),
    text((X(2010) + X(2011)) / 2, 100, '2010·2011'), // 따로 쓰면 31 간격에 글자가 붙어 두 점 가운데 이름 하나
    ...[2020, 2025].map((yr) => text(X(yr), 100, String(yr))),
    text(18, 124, '과거 흔적(입력)', START),
    text(514, 124, [['시험 · 2025년', BOLD], '8월 13일 호우'], END),
  ]);
})();

// 자치구 단위 5개 묶음 교차검증: 5행 × 5칸, 행마다 대각선 칸 하나만 주황 "검증", 나머지 파랑 "학습"
const FIG_CV = (() => {
  const parts = [text(44, 20, '검증 묶음', BOLD), text(304, 20, '자치구 단위 5개 묶음', BOLD)];
  for (let r = 0; r < 5; r += 1) {
    const y = 32 + r * 34;
    parts.push(text(44, y + 19, `묶음 ${r + 1}`));
    for (let c = 0; c < 5; c += 1) {
      parts.push(box(96 + c * 84, y, 80, 29, c === r ? '검증' : '학습', c === r
        ? { rect: { rx: undefined, fill: TEST, 'fill-opacity': 0.2, stroke: TEST, 'stroke-width': 2 }, txt: BOLD }
        : { rect: { rx: undefined, fill: TIER[2], stroke: undefined } }));
    }
  }
  return svg('fig-cv', 204, '자치구 단위 교차검증 개념도', parts);
})();

// 포착 곡선: 가로 = 점검한 반지하 주택 누적 비율, 세로 = 포착 기록 비율. 대각선 점선(무작위 순서)과 위로 볼록한 곡선(모형 순위, 개념 곡선
// 1 − (1 − x)³: 실제 값 아님), 5·10·20% 세로 점선
const FIG_CAPTURE = (() => {
  const X = (f) => 40 + 460 * f;
  const Y = (v) => 200 - 160 * v;
  const curve = (f) => 1 - (1 - f) ** 3;
  const pts = Array.from({ length: 21 }, (_, i) => i / 20).map((f) => `${num(X(f))},${num(Y(curve(f)))}`).join(' ');
  const marks = [5, 10, 20];
  return svg('fig-capture', 246, '포착 곡선 개념도', [
    el('path', { d: 'M40 32V200H508', fill: 'none', stroke: INK, 'stroke-width': 1.2 }),
    ...marks.map((p) => el('line', { x1: X(p / 100), y1: 200, x2: X(p / 100), y2: 40, stroke: GRAY, 'stroke-dasharray': '3 3' })),
    el('line', { x1: 40, y1: 200, x2: 500, y2: 40, stroke: GRAY, 'stroke-width': 1.5, 'stroke-dasharray': '6 4' }),
    el('polyline', { points: pts, fill: 'none', stroke: ACCENT, 'stroke-width': 2.5, 'stroke-linejoin': 'round' }),
    ...marks.map((p) => el('circle', { cx: X(p / 100), cy: Y(curve(p / 100)), r: 3.5, fill: ACCENT })),
    ...marks.map((p) => text(X(p / 100), 216, `${p}%`, p === 5 ? END : {})), // 5%는 선 왼쪽에 붙여 10%와 띄운다(23 간격)
    text(270, 238, '점검한 반지하 주택 누적 비율'),
    text(40, 22, '포착 기록 비율', START),
    text(200, 106, '모형 순위', { ...START, ...BOLD, fill: ACCENT }),
    text(330, 122, '무작위 순서', START),
  ]);
})();

// 국지 공간 군집 4분면: 가로 = 동 잔차, 세로 = 이웃 동 잔차 평균, 네 귀퉁이 등급 이름, 점 구름과 기울기 선(가운데를 지남)
const FIG_LISA = (() => {
  const pts = [[120, 186], [140, 194], [150, 170], [165, 192], [190, 158], [205, 176], [225, 140], [240, 152], [250, 118], [275, 128],
    [290, 104], [305, 120], [320, 92], [340, 106], [355, 78], [372, 92], [390, 66], [330, 70], [300, 160], [200, 96]];
  const slope = (x) => 130 - 0.47 * (x - 260);
  return svg('fig-lisa', 262, '국지 공간 군집 4분면 개념도', [
    el('line', { x1: 40, y1: 130, x2: 480, y2: 130, stroke: INK, 'stroke-width': 1.2 }),
    el('line', { x1: 260, y1: 30, x2: 260, y2: 230, stroke: INK, 'stroke-width': 1.2 }),
    `<g fill="${TIER[1]}" fill-opacity="0.7">${pts.map(([cx, cy]) => el('circle', { cx, cy, r: 3.5 })).join('')}</g>`,
    el('line', { x1: 110, y1: slope(110), x2: 410, y2: slope(410), stroke: ACCENT, 'stroke-width': 2 }),
    text(476, 48, '높음-높음', { ...END, ...BOLD }),
    text(44, 48, '낮음-높음', { ...START, ...BOLD }),
    text(44, 222, '낮음-낮음', { ...START, ...BOLD }),
    text(476, 222, '높음-낮음', { ...END, ...BOLD }),
    text(480, 148, '동 잔차', END),
    text(268, 22, '이웃 동 잔차 평균', START),
    text(260, 254, '기울기 = 전역 공간 자기상관', { ...BOLD, fill: ACCENT }),
  ]);
})();

const fig = (svgText, caption) => Object.freeze({ svg: svgText, caption });

/** 그림 7개(id → {svg, caption}). caption = 그림 아래 설명 줄(figcaption). */
export const FIGURES = Object.freeze({
  'fig-data': fig(FIG_DATA, '자료 흐름: 공개 자료 → 필지 × 연도 자료 → AI 모형 → 100m 구역 순위'),
  'fig-index': fig(FIG_INDEX, '계산 사슬: 필지 예측값 → 구역 평균 → 서울 평균 대비 → 구 안 순위 → 누적 5·10·20% → 점검 단계'),
  'fig-spatial': fig(FIG_SPATIAL, '공간 기법: 상대 고도(반경 500m 이웃) · 흔적 최단 거리 · 강우량계 거리 역가중'),
  'fig-ai': fig(FIG_AI, '학습·시험 구분: 2020–2024년 학습 · 2025년 시험(학습·설정 선택에 미활용)'),
  'fig-cv': fig(FIG_CV, '자치구 단위 5개 묶음 교차검증: 묶음마다 나머지로 학습 → 검증 묶음 예측'),
  'fig-capture': fig(FIG_CAPTURE, '포착 곡선 개념도(실제 값은 ⑤-5)'),
  'fig-lisa': fig(FIG_LISA, '국지 공간 군집 4분면 개념도(실제 값 아님): 가로 = 동 잔차 · 세로 = 이웃 동 잔차 평균'),
});

/**
 * 그림 HTML: <figure class="term-fig" data-fig="id"> + SVG(고정 상수 그대로) + <figcaption>설명 줄(이스케이프)</figcaption>.
 * @param {string} id FIGURES id(모르는 id면 RangeError)
 * @returns {string}
 */
export function figureHtml(id) {
  if (!Object.hasOwn(FIGURES, id)) throw new RangeError(`figureHtml: unknown figure ${id}`);
  const { svg: s, caption } = FIGURES[id];
  return `<figure class="term-fig" data-fig="${esc(id)}">${s}<figcaption>${esc(caption)}</figcaption></figure>`;
}
