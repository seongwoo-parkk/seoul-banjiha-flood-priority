// 구역 카드 "색 근거"(why.js, 설명 Task 3) 시험.
// 조건 6개 몫(cell_info why = ln 몫 × 100 정수, 순서 WHY_ORDER)의 이름·원값 이름표(whyTags), 막대 행 모델(whyModel: |몫| 큰 순, ×배 소수 1자리,
// 0.95–1.05 "비슷", 요약 줄, 곱 줄), 강우 몫(rainLn: 순위에 쓴 값 ÷ 60mm 표 값을 구 전체 비로 나눈 ln, 미적용이면 정확히 0), 축(whyScale),
// 방사형(radarModel: 로그 반지름, ×4·×0.25에서 자름), 값 칸 HTML(whyBodyHtml: 막대 6행·방사형·강우 행·곱 줄·단서 줄), 문안 한 줄(whyReportText),
// 모든 출력 글자의 문구 규칙, 실자료에서 막대 합 순서 = 화면 순위(Review Focus 1)를 본다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import {
  WHY_LABELS, WHY_TEXT, WHY_VIEWS, RADAR_RINGS_TEXT, whyTags, rainLn, rainLns, rainApplied, whyScale, whyModel, radarModel, whyBodyHtml, whyLines,
  whyReportText, isWhy,
} from '../../web/js/why.js';
import { isFormalLine, S7_VARS } from '../../web/js/view_evidence.js';
import { INTERNAL_RE } from '../../web/js/labels.js';
import { cellIdx } from '../../web/js/scenario.js';

const LN2 = Math.log(2);
const LN4 = Math.log(4);
const NONE = { kind: 'none' };
const P2025 = { kind: 'preset', id: 'p2025' };
const NO_RAIN = { ln: 0, applied: false };
// 은평구 1위 구역(실자료 949700_1955900)과 같은 꼴의 값. 정렬: 경사 .83 → 흔적 .62 → 고도 .38 → 승인 .15 → 지상 −.01 → 세대 .01(동률은 WHY_ORDER 앞)
const WHY = [38, 83, 15, -1, 1, 62];
const INFO = { road: '은평로21길', bjd: '녹번동', units: 27, elev_m: -10, slope_deg: 0.6, apr_year: 1989, grnd: 3, units_mean: 5, d1011_m: 10, why: WHY };
const model = (why = WHY, rain = NO_RAIN, scale = LN4) => whyModel({ why, rain, scale, tags: whyTags({ ...INFO, why }) });

// 담당자 탭 금지어(copy.test OFFICIAL_FORBIDDEN과 같은 목록). 예외 = 고정 문구 "침수 확률 아님", 건축물 값 꼬리표 "구역 평균",
// 계획이 정한 색 근거 구절 넷(×1 정의, 곱 줄 끝 둘(강우 미적용·적용, Ruling 18), 양의 몫이 없을 때 요약)
const OFFICIAL_FORBIDDEN = ['점수', '구 평균', '서울 평균', '배수', '위험도', '상대 위험', '확률', '모형값', '조건 유사도', '영향도'];
const OFFICIAL_EXCEPTIONS = ['침수 확률 아님', '구역 평균', '×1 = 조건 몫이 모두 구 평균인 경우', '조건 몫이 모두 구 평균인 경우 대비 이 구역 값',
  '조건·강우 몫이 모두 구 평균인 경우 대비 이 구역 값', '모든 조건이 구 평균 조건 이하'];
const officialHits = (t) => {
  const s = OFFICIAL_EXCEPTIONS.reduce((x, e) => x.replaceAll(e, ''), t);
  return [...OFFICIAL_FORBIDDEN.filter((w) => s.includes(w)), ...(t.match(/평균의 [\d.]+배/g) ?? [])];
};
// 몫 옆 방향 낱말 금지(몫 부호는 원값 방향과 같다는 보장이 없다. 원값은 이름표 숫자로만)
const DIRECTION = /가까움|가깝|멂|멀다|낮음|높음|오래됨|오래된|새것|새 건물/;
const htmlText = (h) => h.replace(/<[^>]+>/g, '\n').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'").split('\n').map((t) => t.trim()).filter(Boolean);
const attrs = (h, name) => [...h.matchAll(new RegExp(`\\b${name}="([^"]*)"`, 'g'))].map((m) => m[1].replace(/&amp;/g, '&'));
const count = (s, needle) => s.split(needle).length - 1;

test('WHY_LABELS: the six screen names in model order (③-6 names, models.py STATIC order)', () => {
  assert.deepEqual(WHY_LABELS, ['상대 고도', '경사', '사용승인 연도', '지상 층수', '세대 수', '2010·2011년 침수흔적 거리']);
  assert.ok(Object.isFrozen(WHY_LABELS));
  assert.deepEqual(WHY_LABELS, S7_VARS.slice(1).map(([v]) => v)); // ③-6 변수 이름(강우 제외)과 같은 이름·순서
  // Python 쪽 순서(why.WHY_ORDER = models.STATIC = FEATURES[1:])와 같은 순서인지 코드 → 화면 이름 표로 고정한다
  const py = readFileSync(new URL('../../src/floodrisk/course/models.py', import.meta.url), 'utf8');
  const features = py.match(/^FEATURES: tuple\[str, \.\.\.\] = \(([^)]*)\)/m)?.[1].split(',').map((s) => s.trim().replace(/^'|'$/g, ''));
  assert.match(py, /^STATIC: tuple\[str, \.\.\.\] = FEATURES\[1:\]$/m);
  const NAME = { rel_elev: '상대 고도', slope_c: '경사', apr_year: '사용승인 연도', grnd: '지상 층수', lunits: '세대 수', ld1011: '2010·2011년 침수흔적 거리' };
  assert.deepEqual(features.slice(1).map((c) => NAME[c]), WHY_LABELS);
});

test('isWhy: six integers only', () => {
  assert.ok(isWhy(WHY) && isWhy([0, 0, 0, 0, 0, 0]));
  for (const bad of [undefined, null, [], [1, 2, 3, 4, 5], [1, 2, 3, 4, 5, 6, 7], [1, 2, 3, 4, 5, 0.5], [1, 2, 3, 4, 5, '6'], [1, 2, 3, 4, 5, NaN], 'abcdef']) {
    assert.equal(isWhy(bad), false, JSON.stringify(bad));
  }
});

test('whyTags: raw values as numbers and units only (signed relative elevation, no direction words)', () => {
  const tags = whyTags({ elev_m: -2, slope_deg: 3.14, apr_year: 1992, grnd: 4, units_mean: 8, d1011_m: 120 });
  assert.deepEqual(tags, ['주변 500m 대비 −2m', '3.1°', '1992년', '4층', '8세대(구역 평균)', '120m']);
  assert.equal(whyTags({ ...INFO, elev_m: 3 })[0], '주변 500m 대비 +3m');
  assert.equal(whyTags({ ...INFO, elev_m: 0 })[0], '주변 500m 대비 0m');
  assert.equal(whyTags({ ...INFO, d1011_m: 0 })[5], '0m');
  assert.equal(whyTags({ ...INFO, slope_deg: 0 })[1], '0.0°');
  // 값이 없거나 숫자가 아니면 빈 이름표(던지지 않는다)
  assert.deepEqual(whyTags({}), ['', '', '', '', '', '']);
  assert.deepEqual(whyTags(null), ['', '', '', '', '', '']);
  for (const t of [...tags, ...whyTags({ ...INFO, elev_m: 7 })]) {
    assert.doesNotMatch(t, DIRECTION, t);
    assert.match(t, /\d/, t); // 숫자 + 단위
  }
});

test('whyModel rows: |share| descending (ties in model order), ×times with one decimal, 0.95–1.05 = 비슷, side up or down', () => {
  const m = model();
  assert.deepEqual(m.rows.map((r) => r.label), ['경사', '2010·2011년 침수흔적 거리', '상대 고도', '사용승인 연도', '지상 층수', '세대 수']);
  assert.deepEqual(m.rows.map((r) => r.times), ['×2.3', '×1.9', '×1.5', '×1.2', '비슷', '비슷']);
  assert.deepEqual(m.rows.map((r) => r.side), ['up', 'up', 'up', 'up', 'down', 'up']);
  assert.deepEqual(m.rows.map((r) => r.ln), [0.83, 0.62, 0.38, 0.15, -0.01, 0.01]);
  assert.deepEqual(m.rows.map((r) => r.tag), ['0.6°', '10m', '주변 500m 대비 −10m', '1989년', '3층', '5세대(구역 평균)']);
  assert.deepEqual(m.similar, ['지상 층수', '세대 수']);
  // 경계: 정수 why로 ×1.05·×0.95 둘레(exp(0.05) = 1.051 → ×1.1, exp(0.04) → 비슷, exp(−0.05) = 0.951 → 비슷, exp(−0.06) = 0.942 → ×0.9)
  const edge = model([5, 4, -5, -6, 0, -100]);
  const t = Object.fromEntries(edge.rows.map((r) => [r.label, r.times]));
  assert.deepEqual(t, { '상대 고도': '×1.1', 경사: '비슷', '사용승인 연도': '비슷', '지상 층수': '×0.9', '세대 수': '비슷', '2010·2011년 침수흔적 거리': '×0.4' });
  assert.deepEqual(edge.rows.map((r) => r.side), ['down', 'down', 'up', 'down', 'up', 'up']);
  // 막대 길이: 축 반 폭에 대한 비(|ln| ÷ 축), 축을 넘지 않는다
  for (const r of m.rows) assert.ok(r.len >= 0 && r.len <= 1 && Math.abs(r.len - Math.abs(r.ln) / LN4) < 1e-12, r.label);
});

test('whyModel summary and product: largest positive share, all-below wording, product = exp(Σwhy/100 + rain share)', () => {
  const m = model();
  assert.equal(m.summary, '가장 크게 올린 조건: 경사 ×2.3');
  assert.equal(m.productTimes, '×7.2'); // exp(1.98) = 7.24
  assert.equal(m.rain.times, '×1');
  assert.equal(m.rain.applied, false);
  // 양의 몫이 없으면 고정 문구(0은 양의 몫이 아니다)
  assert.equal(model([-10, -20, 0, -5, -3, -40]).summary, '모든 조건이 구 평균 조건 이하');
  assert.equal(WHY_TEXT.noUp, '모든 조건이 구 평균 조건 이하');
  // 가장 큰 양의 몫이 비슷(×1.05 이하)이어도 "올린" 값은 실제 크기로 쓴다(소수 2자리, 막대 행은 비슷)
  const small = model([-30, 3, -10, -5, 2, -40]);
  assert.equal(small.summary, '가장 크게 올린 조건: 경사 ×1.03');
  assert.equal(small.rows.find((r) => r.label === '경사').times, '비슷');
  // 강우 시나리오: 강우 몫도 곱한다(exp(1.98 + 0.3) = 9.78)
  const r = model(WHY, { ln: 0.3, applied: true });
  assert.deepEqual([r.rain.times, r.rain.side, r.productTimes], ['×1.3', 'up', '×9.8']);
  assert.ok(Math.abs(r.rain.len - 0.3 / LN4) < 1e-12);
  const d = model(WHY, { ln: -1.2, applied: true });
  assert.deepEqual([d.rain.times, d.rain.side, d.productTimes], ['×0.3', 'down', '×2.2']);
  // 1보다 작은 곱도 소수 1자리(×0.2), 0.1 아래는 처음 0 아닌 자리까지
  assert.equal(model([-60, -40, -30, -10, -5, -10]).productTimes, '×0.2');
  assert.equal(model([-60, -40, -30, -10, -5, -10], { ln: -2, applied: true }).productTimes, '×0.03');
  // 표시용 정수 why에서 계산(합 보존 반올림이라 곱은 막대 값끼리와 모순 없음)
  assert.equal(model([1, 1, 1, 1, 1, 1]).productTimes, `×${Math.exp(0.06).toFixed(1)}`);
});

test('rainLn: exactly 0 when the rank values are the 60mm table values; otherwise ln(rank ÷ 60mm) minus the gu-wide ln ratio', () => {
  const cells = [
    { id: 'a', n_p4: 10, idx: [1, 2], preset_idx: { p2025: 4 } },
    { id: 'b', n_p4: 5, idx: [3, 6], preset_idx: { p2025: 3 } },
    { id: 'c', n_p4: 1, idx: [0.5, 1], preset_idx: { p2025: 8 } },
  ];
  const base = (c) => c.idx[1];
  // 미적용: 순위 값 = 60mm 표 값 → 모든 구역 정확히 0(−0 아님), 적용 아님
  for (const c of cells) assert.ok(Object.is(rainLn(c, cells, base, base), 0), c.id);
  assert.ok(Object.is(rainLn(cells[0], cells, (c) => c.idx[1], (c) => c.idx[1]), 0)); // 다른 함수여도 값이 같으면 0
  assert.equal(rainApplied(cells, base, base), false);
  assert.deepEqual([...rainLns(cells, base, base).values()], [0, 0, 0]);
  // 적용: ln(rank/base) − ln(Σn·rank ÷ Σn·base) (n = 반지하 주택 수)
  const rank = (c) => c.preset_idx.p2025;
  const ratio = (10 * 4 + 5 * 3 + 1 * 8) / (10 * 2 + 5 * 6 + 1 * 1);
  const want = (c) => Math.log(rank(c) / base(c)) - Math.log(ratio);
  for (const c of cells) assert.ok(Math.abs(rainLn(c, cells, rank, base) - want(c)) < 1e-12, c.id);
  assert.equal(rainApplied(cells, rank, base), true);
  const lns = rainLns(cells, rank, base);
  assert.ok(lns instanceof Map && lns.size === 3);
  for (const c of cells) assert.equal(lns.get(c.id), rainLn(c, cells, rank, base));
  // 구 전체 비로 나눴으므로 n 가중 강우 몫의 기하 평균이 아니라 "구 전체 같은 비 대비" 값: 모든 구역 값이 같은 배수로 늘면 0
  const double = (c) => 2 * base(c);
  for (const c of cells) assert.ok(Math.abs(rainLn(c, cells, double, base)) < 1e-12, c.id);
});

test('whyScale: axis half width in ln units, rounded up to a power of two in × (at least ×2), covering every share and rain share in the gu', () => {
  const cells = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
  const info = { a: { why: [10, -20, 0, 0, 0, 0] }, b: { why: [0, 0, 0, 0, 0, 50] }, c: { why: null }, d: undefined };
  assert.equal(whyScale(cells, info, null), LN2); // 0.5 < ln 2
  assert.equal(whyScale(cells, { ...info, b: { why: [0, 0, 0, 0, 0, -150] } }, null), 3 * LN2); // 1.5 → ln 8
  assert.equal(whyScale(cells, info, new Map([['a', 0.9]])), 2 * LN2); // 강우 몫 0.9 → ln 4
  assert.equal(whyScale(cells, info, [-2.5]), 4 * LN2); // 배열도 받는다
  assert.equal(whyScale([], {}, null), LN2);
  assert.equal(whyScale(cells, null, null), LN2);
  // 정확히 ln 2의 배수면 그대로
  assert.equal(whyScale([{ id: 'x' }], { x: { why: [0, 0, 0, 0, 0, 0] } }, [LN4]), LN4);
  // 넷째 인자: 미리 센 구 안 조건 몫 최대(구별 캐시)
  assert.equal(whyScale(cells, info, [0.1], 1.2), 2 * LN2);
});

test('radarModel: log radius (×1 = half, ×4 = full, ×0.25 = centre), clipped beyond, six vertices clockwise from the top, rings ×0.5·×1·×2', () => {
  const r = 60;
  const { points, rings } = radarModel([0, LN4, -LN4, 2 * LN4, -3, Math.log(2)], { r, cx: 80, cy: 80 });
  assert.equal(points.length, 6);
  const dist = (p) => Math.hypot(p.x - 80, p.y - 80);
  assert.ok(Math.abs(dist(points[0]) - 30) < 1e-9);
  assert.ok(Math.abs(dist(points[1]) - 60) < 1e-9 && !points[1].clipped);
  assert.ok(Math.abs(dist(points[2])) < 1e-9 && !points[2].clipped);
  assert.ok(Math.abs(dist(points[3]) - 60) < 1e-9 && points[3].clipped);
  assert.ok(Math.abs(dist(points[4])) < 1e-9 && points[4].clipped);
  assert.ok(Math.abs(dist(points[5]) - 45) < 1e-9 && !points[5].clipped);
  // 첫 축은 위(12시), 다음 축은 시계 방향 60°
  assert.ok(Math.abs(points[0].x - 80) < 1e-9 && points[0].y < 80);
  assert.ok(points[1].x > 80 && points[1].y < 80);
  assert.deepEqual(rings.map((g) => [g.times, g.r, g.dashed]), [[0.5, 15, false], [1, 30, true], [2, 45, false]]);
  // 기본 자리: 가운데 (80, 80), 반지름 56(SVG 160×160 안에 축 번호 자리)
  const d = radarModel([0, 0, 0, 0, 0, 0]);
  assert.ok(d.points.every((p) => Math.abs(Math.hypot(p.x - 80, p.y - 80) - 28) < 1e-9));
});

test('whyBodyHtml bar view: summary, six bar rows (name, raw tag, inline SVG bar, ×value), rain row, product line, caveat; text escaped', () => {
  const m = model();
  const h = whyBodyHtml(m, 'bar');
  assert.equal(count(h, 'data-why-row='), 6);
  assert.deepEqual(attrs(h, 'data-why-row'), ['1', '2', '3', '4', '5', '6']);
  assert.equal(count(h, 'data-why-rain'), 1);
  assert.equal(count(h, 'data-why-view'), 0); // 전환 단추는 카드 머리(view_panel)에 있다
  assert.equal(count(h, '<svg'), 6); // 막대 칸마다 인라인 SVG
  assert.ok(h.includes('class="zp-why-bar zp-why-up"') && h.includes('class="zp-why-bar zp-why-down"'));
  const text = htmlText(h);
  assert.equal(text[0], '가장 크게 올린 조건: 경사 ×2.3');
  for (const r of m.rows) {
    assert.ok(text.includes(r.label) && text.includes(r.tag) && text.includes(r.times), r.label);
  }
  assert.ok(text.includes('강우 몫(구 전체 강우 변화 대비)') && text.includes('구 전체 같은 비 → ×1'));
  assert.ok(text.includes('모두 곱하면 ×7.2 = 조건 몫이 모두 구 평균인 경우 대비 이 구역 값'));
  assert.equal(text.at(-1), '기록과의 연관, 원인 아님 · 침수 확률 아님 · 조건끼리 영향이 섞인 몫 포함');
  // 막대 묶음은 role="img" + 요약 aria-label(여섯 값 모두)
  const label = attrs(h, 'aria-label')[0];
  assert.match(h, /role="img" aria-label="/);
  for (const r of m.rows) assert.ok(label.includes(`${r.label} ${r.tag} ${r.times}`), r.label);
  // 강우 시나리오: 강우 행도 막대(같은 축)와 ×값
  const rain = whyBodyHtml(model(WHY, { ln: 0.3, applied: true }), 'bar');
  assert.equal(count(rain, '<svg'), 7);
  assert.ok(htmlText(rain).includes('×1.3') && !rain.includes('구 전체 같은 비'));
  // Ruling 18: 강우 행 이름 = 구 전체 강우 변화 대비, 강우가 순위에 반영되면 곱 줄 기준도 "조건·강우 몫이 모두 구 평균인 경우"
  assert.ok(htmlText(rain).includes('강우 몫(구 전체 강우 변화 대비)'));
  assert.ok(htmlText(rain).includes('모두 곱하면 ×9.8 = 조건·강우 몫이 모두 구 평균인 경우 대비 이 구역 값'));
  assert.ok(!rain.includes('= 조건 몫이 모두 구 평균인 경우 대비'));
  // 강우 미적용(예보 10mm 미만 포함, applied false)은 지금 곱 줄 그대로
  for (const r of [NO_RAIN, { ln: 0, applied: false }]) {
    const t = htmlText(whyBodyHtml(model(WHY, r), 'bar'));
    assert.ok(t.includes('모두 곱하면 ×7.2 = 조건 몫이 모두 구 평균인 경우 대비 이 구역 값') && !t.some((x) => x.includes('조건·강우')), JSON.stringify(r));
  }
  assert.ok(!/60mm 같은 비 대비/.test(rain + h)); // 옛 이름(Ruling 11) 없음
  // 이스케이프(이름표에 꺾쇠가 섞여도 마크업이 되지 않는다)
  const odd = whyBodyHtml(whyModel({ why: WHY, rain: NO_RAIN, scale: LN4, tags: ['<b>', '"q"', 'a&b', '', '', ''] }), 'bar');
  assert.ok(odd.includes('&lt;b&gt;') && odd.includes('&quot;q&quot;') && odd.includes('a&amp;b') && !odd.includes('<b>'));
});

test('whyBodyHtml radar view: 160×160 SVG with six axes, dashed ×1 ring, ×0.5·×2 rings, 0.15 fill, hollow clipped vertices, numbered axis list, same rain/product/caveat lines', () => {
  const big = [38, 83, 15, -1, 1, 184]; // 흔적 몫 1.84(×6.3) > ln 4 → 자름
  const m = whyModel({ why: big, rain: { ln: 0.3, applied: true }, scale: 2 * LN2 * 2, tags: whyTags(INFO) });
  const h = whyBodyHtml(m, 'radar');
  assert.equal(count(h, 'data-why-row='), 0);
  assert.match(h, /<svg class="zp-why-spider" viewBox="0 0 160 160" width="160" height="160" role="img" aria-label="[^"]+"/);
  assert.equal(count(h, 'class="zp-why-axis"'), 6);
  assert.equal(count(h, 'class="zp-why-ring zp-why-ring-1"'), 1);
  assert.match(h, /class="zp-why-ring zp-why-ring-1"[^>]*stroke-dasharray=/);
  assert.equal(count(h, 'class="zp-why-ring"'), 2); // ×0.5·×2 보조 원
  assert.match(h, /<polygon class="zp-why-area"[^>]*fill-opacity="0.15"/);
  assert.equal(count(h, 'class="zp-why-pt"'), 5);
  assert.equal(count(h, 'class="zp-why-pt zp-why-clip"'), 1); // 잘린 꼭짓점은 속 빈 표지
  // 축 번호 글자 12px 이상
  const sizes = [...h.matchAll(/<text[^>]*font-size="(\d+)"/g)].map((x) => Number(x[1]));
  assert.equal(sizes.length, 6);
  assert.ok(sizes.every((s) => s >= 12), String(sizes));
  // 축 이름 목록(WHY_ORDER 순, 번호 ①–⑥)과 aria-label에 실제 ×값(잘린 축 포함)
  assert.deepEqual(attrs(h, 'data-why-axis'), ['1', '2', '3', '4', '5', '6']);
  const text = htmlText(h);
  assert.ok(text.includes('2010·2011년 침수흔적 거리') && text.includes('×6.3(범위 밖)'), text.join('|'));
  const label = attrs(h, 'aria-label')[0];
  assert.ok(label.includes('⑥ 2010·2011년 침수흔적 거리 ×6.3(범위 밖)') && label.includes('② 경사 ×2.3'), label);
  // 방사형 아래에도 강우 줄·곱 줄·단서 줄(Fable I4)과 원 안내 줄
  assert.equal(count(h, 'data-why-rain'), 1);
  assert.ok(text.includes('강우 몫(구 전체 강우 변화 대비)') && text.includes('×1.3'));
  assert.ok(text.some((t) => t.startsWith('모두 곱하면 ×')));
  assert.equal(text.at(-1), WHY_TEXT.caveat);
  assert.ok(text.includes(RADAR_RINGS_TEXT));
  assert.ok(text.includes(m.summary));
  // 모르는 보기 이름은 막대
  assert.equal(whyBodyHtml(m, 'pie'), whyBodyHtml(m, 'bar'));
});

test('whyLines and whyReportText: plain text of the row and the copied zone report line', () => {
  const m = model();
  assert.deepEqual(whyLines(m), [
    '×1 = 조건 몫이 모두 구 평균인 경우',
    '가장 크게 올린 조건: 경사 ×2.3',
    '경사 0.6° ×2.3', '2010·2011년 침수흔적 거리 10m ×1.9', '상대 고도 주변 500m 대비 −10m ×1.5', '사용승인 연도 1989년 ×1.2', '지상 층수 3층 비슷',
    '세대 수 5세대(구역 평균) 비슷',
    '강우 몫(구 전체 강우 변화 대비) 구 전체 같은 비 → ×1',
    '모두 곱하면 ×7.2 = 조건 몫이 모두 구 평균인 경우 대비 이 구역 값',
    '기록과의 연관, 원인 아님 · 침수 확률 아님 · 조건끼리 영향이 섞인 몫 포함',
  ]);
  assert.equal(whyReportText(m), '경사 ×2.3 · 2010·2011년 침수흔적 거리 ×1.9 · 상대 고도 ×1.5 · 사용승인 연도 ×1.2 · 지상 층수 비슷 · 세대 수 비슷 → 모두 곱하면 ×7.2');
  assert.equal(whyReportText(model(WHY, { ln: 0.3, applied: true })),
    '경사 ×2.3 · 2010·2011년 침수흔적 거리 ×1.9 · 상대 고도 ×1.5 · 사용승인 연도 ×1.2 · 지상 층수 비슷 · 세대 수 비슷 · 강우 몫(구 전체 강우 변화 대비) ×1.3 → 모두 곱하면 ×9.8 = 조건·강우 몫이 모두 구 평균인 경우 대비 이 구역 값');
});

test('every output string: formal noun style, no internal codes, SHAP, 때문, direction words or official-tab banned words', () => {
  const models = [model(), model([-10, -20, 0, -5, -3, -40]), model([-30, 3, -10, -5, 2, -40]), model(WHY, { ln: 0.3, applied: true }),
    whyModel({ why: [38, 83, 15, -1, 1, 184], rain: { ln: -1.2, applied: true }, scale: 4 * LN2, tags: whyTags({ ...INFO, elev_m: 12, d1011_m: 0 }) })];
  const strings = [
    ...Object.values(WHY_TEXT), ...Object.values(WHY_VIEWS), ...WHY_LABELS, RADAR_RINGS_TEXT,
    ...models.flatMap((m) => [...whyLines(m), whyReportText(m), ...m.rows.map((r) => r.tag)]),
    ...models.flatMap((m) => ['bar', 'radar'].flatMap((v) => { const h = whyBodyHtml(m, v); return [...htmlText(h), ...attrs(h, 'aria-label')]; })),
  ];
  assert.ok(strings.length > 100, String(strings.length));
  for (const t of strings) {
    assert.ok(isFormalLine(t), t);
    assert.doesNotMatch(t, INTERNAL_RE, t);
    assert.doesNotMatch(t, /SHAP|때문/, t);
    assert.doesNotMatch(t, DIRECTION, t);
    assert.ok(!t.replaceAll('침수 확률 아님', '').includes('확률'), t);
    assert.deepEqual(officialHits(t), [], t);
  }
  // 고정 문구
  assert.deepEqual(WHY_TEXT, {
    title: '색 근거', base: '×1 = 조건 몫이 모두 구 평균인 경우', topPrefix: '가장 크게 올린 조건: ', noUp: '모든 조건이 구 평균 조건 이하',
    rainLabel: '강우 몫(구 전체 강우 변화 대비)', rainNone: '구 전체 같은 비 → ×1', productPrefix: '모두 곱하면 ',
    productTail: ' = 조건 몫이 모두 구 평균인 경우 대비 이 구역 값', productTailRain: ' = 조건·강우 몫이 모두 구 평균인 경우 대비 이 구역 값', caveat: '기록과의 연관, 원인 아님 · 침수 확률 아님 · 조건끼리 영향이 섞인 몫 포함',
    similar: '비슷', clipped: '(범위 밖)', switchLabel: '색 근거 보기 방식', barsLabel: '조건 6개 몫 막대', radarLabel: '조건 6개 몫 방사형',
  });
  assert.deepEqual(WHY_VIEWS, { bar: '막대', radar: '방사형' });
  // 검사 자체: 예외 밖의 "구 평균"·방향 낱말은 걸린다
  assert.deepEqual(officialHits('구 평균 대비 높음'), ['구 평균']);
  assert.deepEqual(officialHits('조건·강우 몫이 구 평균'), ['구 평균']);
  assert.match('흔적 가까움 ×1.6', DIRECTION);
});

// Review Focus 1(실자료): 같은 구의 모든 구역 쌍에서 순위 값_a > 순위 값_b × exp(0.012)이면 Σwhy_a/100 + 강우 몫_a ≥ Σwhy_b/100 + 강우 몫_b.
// 강우 몫은 순위에 쓴 바로 그 값(과거 호우 재현 2025.8.13 프리셋)과 60mm 표 값에서 계산한다. 강우 미적용(60mm 표 값 순위)도 같은 조건
const DATA = new URL('../../web/data/', import.meta.url);
test('real data: the bar sum order equals the on-screen rank order (preset p2025 and no rain), every pair in every gu', { skip: !existsSync(new URL('cell_info/', DATA)) }, () => {
  const meta = JSON.parse(readFileSync(new URL('meta.json', DATA), 'utf8'));
  const files = readdirSync(new URL('cell_info/', DATA)).filter((f) => f.endsWith('.json'));
  assert.equal(files.length, 25);
  let pairs = 0;
  const bad = [];
  for (const f of files) {
    const cells = JSON.parse(readFileSync(new URL(`cells/${f}`, DATA), 'utf8')).cells;
    const info = JSON.parse(readFileSync(new URL(`cell_info/${f}`, DATA), 'utf8')).cells;
    const base = (c) => cellIdx(c, NONE, meta.levels);
    for (const rain of [P2025, NONE]) {
      const rank = (c) => cellIdx(c, rain, meta.levels);
      const lns = rainLns(cells, rank, base);
      const v = cells.map((c) => ({ id: c.id, r: rank(c), s: info[c.id].why.reduce((a, b) => a + b, 0) / 100 + lns.get(c.id) }));
      for (const a of v) {
        for (const b of v) {
          if (a.r > b.r * Math.exp(0.012)) {
            pairs += 1;
            if (a.s < b.s) bad.push(`${f} ${rain.kind} ${a.id} > ${b.id}`);
          }
        }
      }
      // 강우 미적용이면 모든 구역 강우 몫 정확히 0
      if (rain === NONE) assert.ok([...lns.values()].every((x) => Object.is(x, 0)), f);
    }
  }
  assert.ok(pairs > 1_000_000, String(pairs));
  assert.deepEqual(bad.slice(0, 5), []);
});
