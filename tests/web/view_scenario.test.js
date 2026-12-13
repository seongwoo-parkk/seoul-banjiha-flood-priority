// 화면 ③ 점검 순위 순수 도우미(view_scenario.js) 시험(F12에서 제자리 개편).
// 고정 문구(머리·사용 시점·고정 안내·범례·강우 시나리오 메뉴·점검 범위), 시나리오 표지, 단계 색·굵은 테두리, 단계 계산과
// 값이 숫자가 아닐 때의 안내, 강우 시나리오 선택, 화면 알림(범위 밖·서울 밖·구 밖·80mm 초과), 구 가운데, 구 밖 강우 중심 옮기기를 본다.
// 구별 예보 입력·동 순위 표·위험도 보기·지도 읽는 법은 이 화면에서 빠졌다(F12). ④가 쓰는 위험도 범례·비 상황 이름은 view_dong.js로 옮겼다.
// DOM·Leaflet은 쓰지 않는다(모듈을 불러오기만 해도 L을 참조하지 않는다).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { relativeRisk, scenarioNotes, cellIdx, cellRainMm, rainScenarioName, STORM } from '../../web/js/scenario.js';
import { actionLevel, nearestGrid, ForecastError, rateFor, idwMm, syntheticForecast, kstOf } from '../../web/js/forecast.js';
import { rankCells, assignTiers, inScope, TIERS } from '../../web/js/tiers.js';
import { PRIORITY_NOTICE } from '../../web/js/report.js';
import {
  HEADER, SUBHEADER, USAGE_TITLE, USAGE_LINES, FIXED_NOTICES, LEGEND_CAPTION, legendRows, LEGEND_LINES, LEGEND_SHOWN,
  scenarioTag, tierStyle, SCENARIO_LABEL, SCENARIO_OPTIONS, BUDGET_LABEL, BUDGET_OPTIONS,
  VIEW_LABEL, VIEW_OPTIONS, RAIN_LEGEND_CAPTION, rainLegendRows, NO_RANK_NOTICE, CELLS_LOADING, cellsFailedText,
  tierModel, scenarioKey, rainForChoice, mapView, inspectionNotices, screenNotices, NOTICE_TEXT, guCenter, legendModel, noticeLines,
  stormForGu, GU_PLACEHOLDER, GU_PROMPT, guOptions, rainStyle, doubleLineSwatch, FIT_CELLS, LEGEND_ROOM, cellFitPlan,
  LEGEND_GU_LINE, SELECTED_GU_WEIGHT, LEGEND_MAX_ZOOM_LOSS, STRIP_MIN_ZOOM, LEGEND_STRIP,
  forecastNotices, actionBoxHtml, midtermHtml, applyForecast, resolveRain, forecastFailedText, FORECAST_LOADING, TINY_FORECAST_MM,
  forecastBoxNotes, shownMm, createRainResolver, rainResolver, FAIL_REUSE_MS, staleOnStart, forecastSource,
  UPCOMING_LABEL, atLabel, upcomingHead, upcomingSub, paddedZoom, UPCOMING_MORE, MIDTERM_LOADING,
} from '../../web/js/view_scenario.js';
import { SCOPE_LINE, SCOPE_LINE_DONG, CELL_OTHER_LINE, DOUBLE_LINE, SELECTED_LINE, selectedCellLayer } from '../../web/js/map.js';
import { parseHash, toHash, DEFAULT_STATE } from '../../web/js/state.js';
import { panelModel } from '../../web/js/view_panel.js';
import { inFeatures, cellBounds, outlineSegments } from '../../web/js/geo.js';
import { TIER_COLORS, TIER_OTHER_COLOR, TIER_OTHER_LINE_COLOR, RAIN_COLORS, PRIO_LINE_COLOR, DONG_LINE_COLOR, GU_LINE_COLOR,
  NO_DATA_COLOR, SELECTED_LINE_COLOR } from '../../web/js/colors.js';

// 구역 상세를 연 구역 표시(화면 v3 Task 4 수정 1회차 Important 1): 주황(--vw-point) 3px 선 + 흰 바깥선 1px씩, 칸 범위 그대로, 클릭을 받지 않는다.
// class에 칸(cell)·점검 범위(in-scope) 표지가 없다(smoke 개수와 path.cell 순서가 그대로다)
test('selected zone outline: orange 3px over a white halo on the cell bounds, no clicks, no cell or scope class', (t) => {
  const had = Object.hasOwn(globalThis, 'L');
  const orig = globalThis.L;
  globalThis.L = { rectangle: (b, o) => ({ b, o }), layerGroup: (layers) => ({ layers }) };
  t.after(() => { if (had) globalThis.L = orig; else delete globalThis.L; });
  assert.equal(SELECTED_LINE_COLOR, '#FF6600');
  const css = readFileSync(new URL('../../web/css/main.css', import.meta.url), 'utf8');
  assert.match(css, new RegExp(`--vw-point:\\s*${SELECTED_LINE_COLOR}`)); // main.css 강조색과 같은 값
  assert.deepEqual(SELECTED_LINE, { color: '#FF6600', weight: 3, halo: '#fff', haloPad: 1 });
  const ll = [37.6, 126.9];
  const { layers } = selectedCellLayer({ id: 'x', ll });
  assert.equal(layers.length, 2);
  const [halo, line] = layers; // 흰 바깥선을 먼저(아래에) 그린다
  assert.equal(halo.o.color, '#fff');
  assert.equal(halo.o.weight, 5);
  assert.equal(line.o.color, '#FF6600');
  assert.equal(line.o.weight, 3);
  for (const l of layers) {
    assert.deepEqual(l.b, cellBounds(ll));
    assert.equal(l.o.interactive, false);
    assert.equal(l.o.fill, false);
    assert.doesNotMatch(l.o.className, /\bcell\b|in-scope/);
  }
});

const LV = Array.from({ length: 23 }, (_, k) => 10 + 5 * k);
const ramp = (s) => LV.map((r) => s * (1 + r / 10)); // 강우가 오르면 커지는 idx. idx[10](60mm) = 7s
const D = [
  { adm_cd2: '1138000001', gu_cd: '11380', n_p4: 100, ll: [37.60, 126.90], idx: ramp(1), preset_idx: { p2022: 1, p2025: 4 }, rain: { p2022: 50, p2025: 90 } },
  { adm_cd2: '1138000002', gu_cd: '11380', n_p4: 300, ll: [37.62, 126.92], idx: ramp(3), preset_idx: { p2022: 3, p2025: 2 }, rain: { p2022: 55, p2025: 70 } },
  { adm_cd2: '1138000003', gu_cd: '11380', n_p4: 200, ll: [37.64, 126.94], idx: ramp(2), preset_idx: { p2022: 2, p2025: 1 }, rain: { p2022: 52, p2025: 60 } },
  { adm_cd2: '1141000001', gu_cd: '11410', n_p4: 200, ll: [37.57, 126.94], idx: ramp(2), preset_idx: { p2022: 2, p2025: 2 }, rain: { p2022: 52, p2025: 60 } }];

// 시험 칸 열 개(id는 계약 꼴). 60mm 순서: c9 > c8 > … > c0, p2025 순서는 거꾸로. n_p4 합 100
const C = Array.from({ length: 10 }, (_, k) => ({
  id: `${900000 + 100 * k}_1900000`, dong: k < 5 ? '1138000001' : '1138000002', ll: [37.60, 126.90 + 0.001 * k],
  idx: ramp(k + 1), preset_idx: { p2022: k + 1, p2025: 10 - k }, rain: { p2022: 50, p2025: 60 + 3 * k }, n_p4: [4, 6, 10, 10, 10, 10, 10, 10, 10, 20][k],
}));
const NONE = { kind: 'none' };
const P2025 = { kind: 'preset', id: 'p2025' };
const STORM_IN = { kind: 'storm', center: [37.6176, 126.9227], peakMm: 90, radiusKm: 3 };

// 담당자 탭 금지어(Global Constraints). 예외는 고정 문구 "침수 확률 아님"뿐이다
const BANNED = /점수|구 평균|서울 평균|배수|위험도|상대 위험|확률|모형값|조건 유사도|영향도|평균의 [\d.]+배/;
const banned = (t) => BANNED.test(t.replaceAll('침수 확률 아님', ''));

test('fixed strings of the inspection screen', () => {
  // 12-13 사용자 결정: 다가오는 비가 이 화면의 메인 → 제목 "비 오기 전 반지하 점검·연락 순서"(부제는 그대로)
  assert.equal(HEADER, '비 오기 전 반지하 점검·연락 순서');
  assert.equal(SUBHEADER, '참고자료 · 구 내 상대 순위 · 침수 확률 아님 · 자료 기준: 건축물대장 2026.10');
  assert.equal(USAGE_TITLE, '사용 시점');
  assert.deepEqual(USAGE_LINES, [
    '우기 전: 침수방지시설 설치·작동 점검 대상 선정',
    '호우특보 발표 후 강우 시작 전: 상위 구역 전화·문자 안내 우선, 방문은 가능한 범위',
    '침수예보·경보 발령 후: 신규 방문보다 연락·대피 안내, 동행파트너 체계 우선',
  ]);
  assert.deepEqual(FIXED_NOTICES, [
    PRIORITY_NOTICE,
    '점검 순위는 지형·건축물 조건과 2010·2011년 침수흔적 거리로 결정(강우 시나리오 적용 시 구역별 강우도 반영)',
    '순위 밖 구역도 침수 가능',
  ]);
  assert.equal(FIXED_NOTICES[0], '재해약자·동행파트너 매칭 가구, 침수방지시설 미설치 가구, 주거안전망시스템 현장조사 상위 등급 주택은 이 순위와 무관하게 우선 대응');
  assert.equal(LEGEND_CAPTION, '점검 순위 (구 내, 100m 구역)');
  assert.deepEqual(legendRows().map((r) => r.label), ['최우선 (반지하 주택 상위 5%)', '우선 (5–10%)', '차순위 (10–20%)', '그 외']);
  assert.deepEqual(LEGEND_LINES, ['검은 테두리(흰 바깥선) = 선택한 점검 범위', '순위 밖 구역도 침수 가능']);
  assert.equal(LEGEND_GU_LINE, '구 경계(고른 구는 굵은 선)');
  assert.equal(SCENARIO_LABEL, '강우 시나리오');
  // 12-13 사용자 결정(기본 = 기상청 단기예보 앞으로 3일): 앞으로 3일 → 앞으로 24시간 → 예보 가정(시연) 둘 → 과거 호우 재현 둘 → 가상 강우 집중 → 적용 안 함.
  // 앞으로 3일 이름의 "4–7일은 …"은 브리프의 "강수확률" 대신 4–7일 뒤 상자와 같은 "비 올 가능성"(담당자 탭 금지어 "확률")
  assert.deepEqual(SCENARIO_OPTIONS, [['fcall', '기상청 예보 앞으로 3일(4–7일은 비 올 가능성)'], ['fc24', '기상청 예보 앞으로 24시간'],
    ['fx40', '예보 가정(시연): 이틀 뒤 시간당 40mm'], ['fx60', '예보 가정(시연): 이틀 뒤 시간당 60mm'],
    ['p2022', '과거 호우 재현 2022.8.8'], ['p2025', '과거 호우 재현 2025.8.13'], ['storm', '가상 강우 집중'], ['none', '적용 안 함']]);
  assert.equal(SCENARIO_OPTIONS[0][0], scenarioKey(DEFAULT_STATE.rain)); // 메뉴 맨 앞 = 기본 강우 시나리오
  assert.equal(BUDGET_LABEL, '점검 범위');
  assert.deepEqual(BUDGET_OPTIONS, [[5, '최우선까지'], [10, '우선까지'], [20, '차순위까지']]);
  // 보조 문구(이 작업에서 정함): 강우 시나리오 적용 중에만 보이는 지도 보기 선택, 강우 범례, 안내 한 문장
  assert.equal(VIEW_LABEL, '지도 색');
  assert.deepEqual(VIEW_OPTIONS, [['risk_gu', '점검 순위'], ['rain', '강우 분포']]);
  assert.equal(RAIN_LEGEND_CAPTION, '강우 분포 (시간당 최대 강우, mm)');
  assert.equal(NO_RANK_NOTICE, '일부 구역의 값을 계산하지 못해 이번 화면에는 점검 순위를 표시하지 않습니다.');
  assert.equal(CELLS_LOADING, '100m 구역 자료를 불러오는 중입니다.');
  assert.equal(cellsFailedText('HTTP 404'), '100m 구역 자료를 불러오지 못했습니다(HTTP 404).');
  // 페이지 제목은 머리 문구와 같다(index.html의 #s3 h1은 JS 없이도 보인다)
  const html = readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8');
  assert.equal(html.match(/<h1 id="s3-title">([^<]+)<\/h1>/)?.[1], HEADER);
  // 강우 시나리오 메뉴 이름은 scenario.rainScenarioName과 같다(표지·문안과 메뉴가 같은 이름을 쓴다)
  assert.equal(scenarioTag(P2025).includes(SCENARIO_OPTIONS.find(([k]) => k === 'p2025')[1]), true);
  for (const [key, label] of SCENARIO_OPTIONS.filter(([k]) => k !== 'none')) assert.equal(rainScenarioName(rainForChoice(key, { center: [37.6, 126.9] })), label, key);
});

test('official-tab strings carry no banned words (침수 확률 아님 is the only exception)', () => {
  const strings = [HEADER, SUBHEADER, USAGE_TITLE, ...USAGE_LINES, ...FIXED_NOTICES, LEGEND_CAPTION, ...legendRows().map((r) => r.label),
    ...LEGEND_LINES, SCENARIO_LABEL, ...SCENARIO_OPTIONS.map((o) => o[1]), BUDGET_LABEL, ...BUDGET_OPTIONS.map((o) => o[1]),
    VIEW_LABEL, ...VIEW_OPTIONS.map((o) => o[1]), RAIN_LEGEND_CAPTION, ...rainLegendRows().map((r) => r.label), NO_RANK_NOTICE,
    CELLS_LOADING, cellsFailedText('x'), ...[P2025, { kind: 'preset', id: 'p2022' }, STORM_IN].map(scenarioTag), GU_PLACEHOLDER, GU_PROMPT];
  for (const t of strings) assert.ok(!banned(t), t);
  assert.ok(banned('구 평균의 1.9배') && banned('침수 확률') && !banned('참고자료 · 침수 확률 아님')); // 검사 자체
});

// 대상 구 선택(2026-12-06 사용자 요청): 첫 항목은 고르지 않은 상태 '선택'(값 ''), 그 뒤 구 목록 순서 그대로.
// 2025년 침수예보 구 표시는 이름표일 뿐 계산에 쓰지 않는다
test('gu menu starts with the unselected placeholder, then the gu list in order', () => {
  assert.equal(GU_PLACEHOLDER, '선택');
  assert.equal(GU_PROMPT, '대상 구를 선택하면 그 구의 점검 순위를 표시합니다.');
  assert.deepEqual(guOptions([{ gu_cd: '11380', gu: '은평구', forecast_2025: true }, { gu_cd: '11410', gu: '서대문구', forecast_2025: false }, { gu_cd: '11110', gu: '종로구' }]),
    [['', '선택'], ['11380', '은평구(2025년 침수예보)'], ['11410', '서대문구'], ['11110', '종로구']]);
  assert.deepEqual(guOptions([]), [['', '선택']]);
});

// 표지는 시나리오 이름만 적는다(화면 v3 §6.3: 예보 아님·순서 변동 꼬리 문구 삭제)
test('scenarioTag: null without a scenario, names for storm and presets', () => {
  assert.equal(scenarioTag(NONE), null);
  assert.equal(scenarioTag(STORM_IN), '강우 시나리오 적용 중(가상 강우 집중)');
  assert.equal(scenarioTag({ ...STORM_IN, adjusted: true }), '강우 시나리오 적용 중(가상 강우 집중)');
  assert.equal(scenarioTag({ kind: 'preset', id: 'p2022' }), '강우 시나리오 적용 중(과거 호우 재현 2022.8.8)');
  assert.equal(scenarioTag({ kind: 'preset', id: 'p2025' }), '강우 시나리오 적용 중(과거 호우 재현 2025.8.13)');
  assert.equal(scenarioTag(P2025), '강우 시나리오 적용 중(과거 호우 재현 2025.8.13)');
  assert.throws(() => scenarioTag({ kind: 'gu', mmByGu: {}, defaultMm: 60 }), RangeError); // 구별 예보는 담당자 탭 입력이 아니다
});

test('tierStyle: in-scope cells get the bold border, colours by tier', () => {
  assert.deepEqual(tierStyle('t1', true), { tier: 't1', fillColor: TIER_COLORS.t1, border: true });
  assert.deepEqual(tierStyle('t2', true), { tier: 't2', fillColor: TIER_COLORS.t2, border: true });
  assert.deepEqual(tierStyle('t3', false), { tier: 't3', fillColor: TIER_COLORS.t3, border: false });
  // 화면 v3 수정 1회차: 그 외 칸은 옅은 배경지도 위에서 사라지지 않게 1px 진회색 테두리(map.CELL_OTHER_LINE)를 단다
  assert.deepEqual(tierStyle('t0', false), { tier: 't0', fillColor: TIER_OTHER_COLOR, border: false, line: CELL_OTHER_LINE });
  // 점검 범위(5·10·20)와 함께: 색은 범위와 무관하게 고정, 굵은 테두리는 고른 단계까지
  for (const [pct, bordered] of [[5, ['t1']], [10, ['t1', 't2']], [20, ['t1', 't2', 't3']]]) {
    const styles = ['t1', 't2', 't3', 't0'].map((t) => tierStyle(t, inScope(t, pct)));
    assert.deepEqual(styles.filter((s) => s.border).map((s) => s.tier), bordered, String(pct));
    assert.deepEqual(styles.map((s) => s.fillColor), [TIER_COLORS.t1, TIER_COLORS.t2, TIER_COLORS.t3, TIER_OTHER_COLOR]);
  }
  for (const t of ['t4', '', undefined, 'constructor']) assert.throws(() => tierStyle(t, false), RangeError, String(t));
});

// 화면 v3 수정 1회차(시각 검토 Important 1): 그 외 칸 테두리는 진회색 1px이고, 강우 분포 보기에서는 빼서 단계가 드러나지 않게 한다
test('그 외 cells get a 1px dark grey outline; the rain view drops it and keeps only the rain colour', () => {
  assert.deepEqual(CELL_OTHER_LINE, { color: TIER_OTHER_LINE_COLOR, weight: 1 });
  assert.ok(Object.isFrozen(CELL_OTHER_LINE));
  for (const t of ['t1', 't2', 't3']) assert.equal(tierStyle(t, false).line, undefined, t);
  assert.deepEqual(rainStyle(tierStyle('t0', false), 75), { tier: 't0', fillColor: RAIN_COLORS[3], border: false });
  assert.deepEqual(rainStyle(tierStyle('t1', true), 120), { tier: 't1', fillColor: RAIN_COLORS[5], border: true });
  assert.deepEqual(rainStyle(tierStyle('t2', false), 29.9), { tier: 't2', fillColor: RAIN_COLORS[0], border: false });
});

// 화면 v3 수정 1회차(시각 검토 Important 2): ③ 점검 범위 테두리는 기본 화면(100m 구역 한 변 약 6.6px)의 진한 파랑 위에서도
// 테두리로 보이게 검은 선 1.25px + 흰 바깥선 0.75px씩(전체 2.75px)이고, 범위 안 구역 묶음의 바깥 둘레 하나로 그린다(merged).
// 칸마다 사각형을 그리면 작은 구역 안이 선으로 덮여 최우선·우선 색이 구별되지 않았다. ④는 그대로(칸마다 2px + 1px). 범례 표본도 이 굵기다
test('scope border widths: ③ 1.25px black with 0.75px white halo drawn as one outline, ④ unchanged per cell', () => {
  assert.deepEqual(SCOPE_LINE, { color: PRIO_LINE_COLOR, weight: 1.25, haloPad: 0.75, merged: true });
  assert.deepEqual(SCOPE_LINE_DONG, { color: PRIO_LINE_COLOR, weight: 2, haloPad: 1 });
  assert.ok(SCOPE_LINE.weight > CELL_OTHER_LINE.weight); // 점검 범위 테두리가 칸 선보다 굵다(구 경계보다는 가늘다. 범례는 "검은 테두리")
  assert.ok(Object.isFrozen(SCOPE_LINE) && Object.isFrozen(SCOPE_LINE_DONG));
});

// 범위 안 구역 묶음의 바깥 둘레: 칸 id(계약 `^\d+00_\d+00$`, EPSG:5179 동향_북향 m)로 이웃을 찾아, 이웃이 묶음 밖인 변만 선분으로 낸다.
// 선분 끝점은 그 칸의 cellBounds 모서리다(지도 칸 사각형과 같은 자리)
test('outlineSegments: only the sides whose neighbour is outside the group', () => {
  const cell = (x, y) => ({ id: `${x}_${y}`, ll: [37.6 + (y - 1954300) / 111195.08, 126.9 + (x - 945900) / 88000] });
  const sides = (c) => { const [[s, w], [n, e]] = cellBounds(c.ll); return { N: [[n, w], [n, e]], S: [[s, w], [s, e]], E: [[s, e], [n, e]], W: [[s, w], [n, w]] }; };
  const a = cell(945900, 1954300);
  const b = cell(946000, 1954300); // a의 동쪽
  const c = cell(945900, 1954400); // a의 북쪽
  const d = cell(946000, 1954400); // b의 북쪽
  assert.deepEqual(outlineSegments([]), []);
  // 한 칸: 네 변
  assert.deepEqual(outlineSegments([a]), [sides(a).N, sides(a).S, sides(a).E, sides(a).W]);
  // 동서로 붙은 두 칸: 맞닿은 변(a의 동쪽, b의 서쪽)은 빠진다 → 6개
  const ab = outlineSegments([a, b]);
  assert.equal(ab.length, 6);
  assert.deepEqual(ab, [sides(a).N, sides(a).S, sides(a).W, sides(b).N, sides(b).S, sides(b).E]);
  // 2×2 묶음: 안쪽 변 없이 바깥 8개
  const block = outlineSegments([a, b, c, d]);
  assert.equal(block.length, 8);
  for (const seg of [sides(a).E, sides(b).W, sides(a).N, sides(c).S, sides(b).N, sides(d).S, sides(c).E, sides(d).W]) {
    assert.ok(!block.some((s) => JSON.stringify(s) === JSON.stringify(seg)), JSON.stringify(seg));
  }
  // 대각선으로만 닿은 두 칸은 이웃이 아니다 → 8개
  assert.equal(outlineSegments([a, d]).length, 8);
});

test('legend rows: 최우선 first with the darkest colour, 그 외 last in light grey', () => {
  assert.deepEqual(legendRows(), [
    { key: 't1', color: TIER_COLORS.t1, border: DONG_LINE_COLOR, label: '최우선 (반지하 주택 상위 5%)' },
    { key: 't2', color: TIER_COLORS.t2, border: DONG_LINE_COLOR, label: '우선 (5–10%)' },
    { key: 't3', color: TIER_COLORS.t3, border: DONG_LINE_COLOR, label: '차순위 (10–20%)' },
    { key: 't0', color: TIER_OTHER_COLOR, border: TIER_OTHER_LINE_COLOR, label: '그 외' }]);
  assert.deepEqual(legendRows().slice(0, 3).map((r) => r.key), TIERS.map((t) => t.key));
  assert.deepEqual(rainLegendRows().map((r) => r.label), ['110 이상', '90–110', '70–90', '50–70', '30–50', '30 미만']);
  assert.deepEqual(rainLegendRows().map((r) => r.color), [...RAIN_COLORS].reverse());
});

// 견본 테두리 = 그 보기 지도의 칸 선(화면 v3 Task 3, 시각 검토 Minor): 점검 순위 보기의 그 외 칸은 map.CELL_OTHER_LINE(1px #737373),
// 단계 칸과 강우 분포 보기의 모든 칸은 칸 기본 선(map.js CELL_BASE, 동 경계와 같은 #666)이다(강우 분포 보기는 그 외 칸 선을 뺀다, rainStyle)
test('legend swatch borders match the cell lines of their own map', () => {
  assert.equal(legendRows().find((r) => r.key === 't0').border, CELL_OTHER_LINE.color);
  assert.equal(tierStyle('t0', false).line.color, legendRows().find((r) => r.key === 't0').border);
  for (const r of legendRows().filter((x) => x.key !== 't0')) assert.equal(tierStyle(r.key, false).line, undefined, r.key);
  assert.ok(rainLegendRows().every((r) => r.border === DONG_LINE_COLOR));
  assert.equal(rainStyle(tierStyle('t0', true), 40).line, undefined);
});

test('tierModel: ranks the gu cells by cellIdx and assigns tiers by cumulative 반지하 주택', () => {
  for (const rain of [NONE, P2025, { kind: 'preset', id: 'p2022' }, STORM_IN]) {
    const m = tierModel(C, rain, LV);
    assert.equal(m.notice, null);
    assert.deepEqual([...m.tiers], [...assignTiers(rankCells(C, (c) => cellIdx(c, rain, LV)))], rain.kind);
  }
  // rain none: 60mm 순서 c9(20) > c8(10) > c7 … 누적 0 → 최우선, 20 → 그 외(5%·10%·20%를 모두 넘음). 큰 칸 혼자 최우선
  const none = tierModel(C, NONE, LV).tiers;
  assert.deepEqual(none.get(C[9].id), { tier: 't1', rank: 1, total: 10, cumPct: 0 }); // cumPct: 앞선 구역 없음(설명 Task 2)
  assert.equal(none.get(C[8].id).tier, 't0');
  // p2025: c0(4) → t1, c1(6) 앞 누적 4 → t1(4 < 5), c2 앞 누적 10 → t3(10 < 20), c3 앞 20 → t0
  const p = tierModel(C, P2025, LV).tiers;
  assert.deepEqual([0, 1, 2, 3].map((k) => p.get(C[k].id).tier), ['t1', 't1', 't3', 't0']);
  assert.deepEqual(tierModel([], NONE, LV), { tiers: new Map(), notice: null });
});

test('tierModel guard: a non-finite cell value skips tiering for that render and gives the notice', () => {
  const bad = (k, patch) => C.map((c, i) => (i === k ? { ...c, ...patch } : c));
  const idxNaN = [...C[3].idx];
  idxNaN[10] = NaN; // 60mm 단계
  for (const [cells, rain] of [[bad(3, { idx: idxNaN }), NONE], [bad(4, { preset_idx: { p2022: 1 } }), P2025],
    [bad(5, { preset_idx: { p2022: Infinity, p2025: 1 } }), { kind: 'preset', id: 'p2022' }], [bad(6, { ll: [NaN, 126.9] }), STORM_IN]]) {
    assert.deepEqual(tierModel(cells, rain, LV), { tiers: null, notice: NO_RANK_NOTICE }, rain.kind);
  }
  assert.throws(() => tierModel(C, { kind: 'gu', mmByGu: {}, defaultMm: 60 }, LV), RangeError); // 모르는 강우 종류는 숨기지 않는다
});

test('scenario menu: select key of a rain choice and the rain of a menu key', () => {
  assert.deepEqual([NONE, STORM_IN, { kind: 'preset', id: 'p2022' }, P2025].map(scenarioKey), ['none', 'storm', 'p2022', 'p2025']);
  assert.deepEqual(SCENARIO_OPTIONS.map((o) => o[0]), ['fcall', 'fc24', 'fx40', 'fx60', 'p2022', 'p2025', 'storm', 'none']);
  // 예보 종류: 메뉴 값 ↔ 강우 시나리오 왕복(그리기 직전 값 mmById·baseLabel이 붙어도 같은 메뉴 값)
  for (const [key, rain] of [['fc24', { kind: 'forecast', mode: 'h24' }], ['fcall', { kind: 'forecast', mode: 'all' }], ['fx40', { kind: 'fxassume', mm: 40 }], ['fx60', { kind: 'fxassume', mm: 60 }]]) {
    assert.deepEqual(rainForChoice(key, {}), rain, key);
    assert.equal(scenarioKey(rain), key);
    assert.equal(scenarioKey({ ...rain, mmById: new Map(), baseLabel: '7일 5시 발표' }), key);
  }
  assert.deepEqual(rainForChoice('none', { lastStorm: STORM_IN, center: [37.6, 126.9] }), NONE);
  assert.deepEqual(rainForChoice('p2022', {}), { kind: 'preset', id: 'p2022' });
  assert.deepEqual(rainForChoice('p2025', {}), P2025);
  // 가상 강우 집중: 앞서 쓴 값이 있으면 그 값, 없으면 고른 구 가운데에 기본 강도·반경
  assert.equal(rainForChoice('storm', { lastStorm: STORM_IN, center: [37.6, 126.9] }), STORM_IN);
  assert.deepEqual(rainForChoice('storm', { lastStorm: null, center: [37.6, 126.9] }),
    { kind: 'storm', center: [37.6, 126.9], peakMm: STORM.peak.def, radiusKm: STORM.radius.def });
  assert.throws(() => rainForChoice('gu', {}), RangeError);
});

test('mapView: the rain view only while a scenario is applied, otherwise the tier view', () => {
  assert.equal(mapView('rain', P2025), 'rain');
  assert.equal(mapView('rain', STORM_IN), 'rain');
  assert.equal(mapView('rain', NONE), 'risk_gu');
  assert.equal(mapView('risk_gu', P2025), 'risk_gu');
  assert.equal(mapView('risk_gu', NONE), 'risk_gu');
});

// 판정 R56: 해시에서 자른 가상 호우 → 'clamped', 서울 밖 중심 → 'outside_seoul'(실자료 gu.geojson 25개 구 경계로 판정)
const META = { gu: [{ gu_cd: '11380' }], presets: [{ id: 'p2025' }], levels: LV };
const SEOUL = JSON.parse(readFileSync(new URL('../../web/data/gu.geojson', import.meta.url), 'utf8'));
const rainOf = (r) => parseHash(`#s3/rain=${r}`, META).rain;
const notesOf = (r) => { const rain = rainOf(r); return screenNotices(scenarioNotes(rain, relativeRisk(D, rain, LV, 'gu'), D, '11380'), rain, SEOUL); };

test('inspection notices: none -> nothing; 80 mm and over, clamped and outside-Seoul storms are noted', () => {
  assert.deepEqual(inspectionNotices(NONE, C, SEOUL), []);
  assert.deepEqual(inspectionNotices(P2025, C, SEOUL), ['above80']); // c7–c9 강우 81–87mm
  assert.deepEqual(inspectionNotices({ kind: 'preset', id: 'p2022' }, C, SEOUL), []);
  assert.deepEqual(inspectionNotices(rainOf('storm:37.6,126.905,90,3'), C, SEOUL), ['above80']); // 중심이 시험 칸 위
  assert.deepEqual(inspectionNotices(rainOf('storm:37.6,126.905,60,3'), C, SEOUL), []);
  assert.deepEqual(inspectionNotices(rainOf('storm:37.6,126.905,300,0'), C, SEOUL), ['above80', 'clamped']);
  assert.deepEqual(inspectionNotices(rainOf('storm:36,127,90,3'), C, SEOUL), ['outside_seoul']); // 멀리 있는 호우: 바탕 10mm
  for (const codes of [inspectionNotices(P2025, C, SEOUL), inspectionNotices(rainOf('storm:36,127,300,0'), C, SEOUL)])
    for (const c of codes) assert.ok(Object.hasOwn(NOTICE_TEXT, c), c);
});

test('screenNotices: out-of-range storm values in the hash show the clamped notice once, snap-only values none', () => {
  for (const r of ['storm:37.640,126.915,300,0', 'storm:37.64,126.915,90,11', 'storm:37.64,126.915,121,3']) {
    const n = notesOf(r);
    assert.equal(n.filter((c) => c === 'clamped').length, 1, r);
    assert.ok(n.includes('virtual'), r);
  }
  for (const r of ['storm:37.64,126.915,90,3', 'storm:37.64,126.915,87,3', 'storm:37.64,126.915,90,3.2']) assert.ok(!notesOf(r).includes('clamped'), r);
  assert.deepEqual(screenNotices(['clamped'], { kind: 'storm', center: [37.64, 126.915], peakMm: 120, radiusKm: 1, adjusted: true }, SEOUL), ['clamped']);
  assert.deepEqual(screenNotices([], { kind: 'gu', mmByGu: {}, defaultMm: 60 }, SEOUL), []);
  assert.deepEqual(screenNotices([], NONE, SEOUL), []);
});

test('screenNotices: storm centre outside the gu boundaries adds the outside notice, centre kept, ranks finite', () => {
  const rain = rainOf('storm:36.000,127.000,90,3');
  assert.deepEqual(rain.center, [36, 127]);
  const rr = relativeRisk(D, rain, LV, 'gu');
  assert.ok([...rr.values()].every((v) => Number.isFinite(v.rr) && Number.isFinite(v.rain)));
  const n = screenNotices(scenarioNotes(rain, rr, D, '11380'), rain, SEOUL);
  assert.ok(n.includes('outside_seoul'));
  assert.ok(n.includes('uniform_in_gu')); // 멀리 있는 호우: 구 안 강우가 모두 바탕 10mm
  for (const r of ['storm:37.64,126.915,90,3', 'storm:37.5665,126.978,90,3']) assert.ok(!notesOf(r).includes('outside_seoul'), r);
  // 옛 SEOUL_BOUNDS 사각형 안이지만 서울 밖인 중심(고양·부천·과천, 사각형 모서리)도 알린다
  for (const r of ['storm:37.700,126.850,90,3', 'storm:37.5035,126.766,90,3', 'storm:37.4292,126.9876,90,3', 'storm:37.75,127.25,90,3',
    'storm:37.76,126.9,90,3']) assert.ok(notesOf(r).includes('outside_seoul'), r);
  assert.ok(!notesOf('p2025').includes('outside_seoul'));
});

test('guCenter is the n_p4-weighted mean of dong ll', () => {
  assert.deepEqual(guCenter(D, '11380'), [37.62333, 126.92333]);
  assert.deepEqual(guCenter(D, '99999'), [37.5665, 126.978]);
});

// 오목한 구(실자료 양천구)에서는 동 ll 가중 평균이 구 경계 밖에 떨어진다. 구 경계를 넘기면 그때 구 안에 ll이 있는 동 가운데
// n_p4가 가장 큰 동의 ll을 쓴다(구 밖 중심이면 outside_gu 알림이 잘못 뜨고, '강우 중심을 고른 구 가운데로'가 구 밖으로 옮긴다)
test('guCenter falls back to the largest in-gu dong when the weighted mean lies outside a concave gu', () => {
  // ㄱ자 구: 아래 띠(위도 37.60–37.61) + 오른쪽 띠(경도 126.93–126.94). 홈(37.63, 126.91)은 구 밖
  const L = { type: 'Feature', properties: { gu_cd: '99001' }, geometry: { type: 'Polygon', coordinates: [[
    [126.90, 37.60], [126.94, 37.60], [126.94, 37.64], [126.93, 37.64], [126.93, 37.61], [126.90, 37.61], [126.90, 37.60]]] } };
  const ds = [
    { gu_cd: '99001', n_p4: 300, ll: [37.605, 126.905] }, // 아래 띠 안
    { gu_cd: '99001', n_p4: 200, ll: [37.635, 126.935] }, // 오른쪽 띠 안
    { gu_cd: '99001', n_p4: 400, ll: [37.63, 126.91] }]; // n_p4는 가장 크지만 ll이 구 밖이라 고르지 않는다
  assert.deepEqual(guCenter(ds, '99001'), [37.62278, 126.91389]); // 경계를 넘기지 않으면 앞선 동작(가중 평균) 그대로
  assert.deepEqual(guCenter(ds, '99001', L), [37.605, 126.905]);
  const inside = [{ gu_cd: '99001', n_p4: 1, ll: [37.605, 126.935] }, { gu_cd: '99001', n_p4: 1, ll: [37.605, 126.925] }];
  assert.deepEqual(guCenter(inside, '99001', L), [37.605, 126.93]); // 평균이 구 안이면 평균
  assert.deepEqual(guCenter(ds, '99999', L), [37.5665, 126.978]); // 동이 없으면 서울시청(앞선 동작)
  // 실자료 25개 구 모두 구 가운데가 그 구 경계 안이다(양천구 11470은 가중 평균이 강서구 쪽에 떨어졌다)
  const TABLE = JSON.parse(readFileSync(new URL('../../web/data/dong_table.json', import.meta.url), 'utf8'));
  assert.equal(SEOUL.features.length, 25);
  for (const f of SEOUL.features) {
    const cd = f.properties.gu_cd;
    assert.ok(inFeatures(guCenter(TABLE.dongs, cd, f), { features: [f] }), cd);
  }
});

// 구를 바꿀 때·메뉴로 가상 강우 집중을 다시 고를 때: 강우 중심이 그 구 경계(gu.geojson 피처) 밖이면 구 가운데로 옮기고 강도·반경은 둔다
const GU_FEATURE = (cd) => SEOUL.features.find((f) => f.properties.gu_cd === cd);
const GANGNAM_CENTER = [37.4979, 127.0276];

test('stormForGu: centre inside the gu unchanged, outside moved to the given centre (peak and radius kept), non-storm unchanged', () => {
  assert.ok(GU_FEATURE('11380') && GU_FEATURE('11680')); // 은평구·강남구 경계가 실자료에 있다
  assert.equal(stormForGu(STORM_IN, GU_FEATURE('11380'), GANGNAM_CENTER), STORM_IN); // 은평구 안 중심
  assert.deepEqual(stormForGu(STORM_IN, GU_FEATURE('11680'), GANGNAM_CENTER),
    { kind: 'storm', center: GANGNAM_CENTER, peakMm: 90, radiusKm: 3 });
  // 해시에서 자른 표시(adjusted)는 옮긴 값에 남기지 않는다(새 해시로 다시 읽는다)
  assert.deepEqual(stormForGu({ ...STORM_IN, adjusted: true }, GU_FEATURE('11680'), GANGNAM_CENTER),
    { kind: 'storm', center: GANGNAM_CENTER, peakMm: 90, radiusKm: 3 });
  assert.deepEqual(stormForGu({ kind: 'storm', center: [36, 127], peakMm: 60, radiusKm: 5 }, GU_FEATURE('11380'), [37.6, 126.92]),
    { kind: 'storm', center: [37.6, 126.92], peakMm: 60, radiusKm: 5 }); // 서울 밖 중심도 옮긴다
  for (const rain of [NONE, P2025, { kind: 'preset', id: 'p2022' }]) assert.equal(stormForGu(rain, GU_FEATURE('11680'), GANGNAM_CENTER), rain, scenarioKey(rain));
  for (const f of [undefined, null, { type: 'Feature', properties: {}, geometry: null }]) assert.equal(stormForGu(STORM_IN, f, GANGNAM_CENTER), STORM_IN); // 경계가 없으면 판정하지 않는다
});

test('rainForChoice: the earlier storm keeps peak and radius but moves to the gu centre when its centre is outside the gu', () => {
  assert.equal(rainForChoice('storm', { lastStorm: STORM_IN, center: GANGNAM_CENTER, guFeature: GU_FEATURE('11380') }), STORM_IN);
  assert.deepEqual(rainForChoice('storm', { lastStorm: STORM_IN, center: GANGNAM_CENTER, guFeature: GU_FEATURE('11680') }),
    { kind: 'storm', center: GANGNAM_CENTER, peakMm: 90, radiusKm: 3 });
  assert.deepEqual(rainForChoice('storm', { lastStorm: null, center: GANGNAM_CENTER, guFeature: GU_FEATURE('11680') }),
    { kind: 'storm', center: GANGNAM_CENTER, peakMm: STORM.peak.def, radiusKm: STORM.radius.def });
  assert.deepEqual(rainForChoice('p2025', { lastStorm: STORM_IN, center: GANGNAM_CENTER, guFeature: GU_FEATURE('11680') }), P2025);
});

test('inspection notices: a storm centre outside the gu adds outside_gu (deep link), not on top of outside_seoul', () => {
  assert.ok(inspectionNotices(STORM_IN, C, SEOUL, GU_FEATURE('11680')).includes('outside_gu'));
  assert.ok(!inspectionNotices(STORM_IN, C, SEOUL, GU_FEATURE('11380')).includes('outside_gu'));
  assert.ok(!inspectionNotices(STORM_IN, C, SEOUL).includes('outside_gu')); // 구 경계를 넘기지 않으면 앞선 동작 그대로
  assert.deepEqual(inspectionNotices(rainOf('storm:36,127,90,3'), C, SEOUL, GU_FEATURE('11380')), ['outside_seoul']); // 서울 밖이 구 밖을 겸한다
  for (const rain of [NONE, P2025]) assert.ok(!inspectionNotices(rain, C, SEOUL, GU_FEATURE('11680')).includes('outside_gu'), scenarioKey(rain));
  assert.deepEqual(screenNotices([], STORM_IN, SEOUL, GU_FEATURE('11680')), ['outside_gu']);
  assert.deepEqual(noticeLines(null, ['outside_gu']), [NOTICE_TEXT.outside_gu]);
});

// ③과 ④(view_dong.js, F15)가 같은 알림 문구를 쓴다(화면에 나오는 것은 above80·clamped·outside_seoul)
test('notice strings (shared by screens 3 and 4)', () => {
  assert.equal(NOTICE_TEXT.uniform_in_gu, '구 전체에 같은 비를 넣으면 구 안 순서는 땅 높낮이·경사·건물·과거 침수 위치로만 정해집니다.');
  assert.equal(NOTICE_TEXT.above80, '시간당 80mm가 넘는 비는 학습 자료에 2022년 한 번(9개 구)뿐이라 이 범위의 결과는 덜 확실합니다.');
  assert.equal(NOTICE_TEXT.clamped, '입력 범위를 벗어난 값은 가장 가까운 끝값으로 계산했습니다(강우 10–120mm, 중심 강우 20–120mm, 반경 1–10km).');
  assert.equal(NOTICE_TEXT.invalid_input, '숫자가 아닌 값은 60mm로 계산했습니다.');
  assert.equal(NOTICE_TEXT.outside_seoul, '호우 중심이 서울 밖이라 서울 안의 비는 중심에서 멀수록 약해집니다.'); // 알림 한 문장(F16)
  assert.equal(NOTICE_TEXT.outside_gu, '강우 중심이 고른 구 밖에 있습니다.'); // 고른 구 밖 중심(해시로 연 화면)
  for (const t of Object.values(NOTICE_TEXT)) assert.ok(!banned(t), t);
});

// 가드 상태(순위를 매기지 못한 그리기, F12 검토 이월 → F16): 범례의 단계·테두리 줄을 숨기고, 강우 시나리오 알림은 지우지 않는다
test('legendModel: tier or rain rows with the scope and gu lines when ranked, nothing in the guard state', () => {
  const guLine = { label: LEGEND_GU_LINE, color: GU_LINE_COLOR, weight: SELECTED_GU_WEIGHT };
  assert.deepEqual(legendModel('risk_gu', true), { caption: LEGEND_CAPTION, rows: legendRows(), lines: LEGEND_LINES, guLine, shown: LEGEND_SHOWN });
  assert.deepEqual(legendModel('rain', true), { caption: RAIN_LEGEND_CAPTION, rows: rainLegendRows(), lines: LEGEND_LINES, guLine, shown: LEGEND_SHOWN });
  assert.equal(legendModel('risk_gu', false), null);
  assert.equal(legendModel('rain', false), null);
});

// 최종 검토 B3(12-07): ③ 범례가 그리는 구역의 기준(반지하 주택 5곳 이상 100m 구역, 30곳 이상 동)을 밝힌다(빈 곳을 "반지하 없음"으로 읽지 않게).
// 수치는 meta.json thresholds(cell_min_p4 5, dong_min_p4 30, 공개 칸 = n ≥ 5이고 다수 동이 공개 동)와 같다. 명사형 줄, ④ 구역 지도 주석과 같은 기준
test('the ③ legend says which 100m zones are drawn (5+ semi-basement homes, in dongs with 30+) so empty areas do not read as none', () => {
  const meta = JSON.parse(readFileSync(new URL('../../web/data/meta.json', import.meta.url), 'utf8'));
  assert.deepEqual([meta.thresholds.cell_min_p4, meta.thresholds.dong_min_p4], [5, 30]);
  // 후속 수정 M6: '빈 곳 ='은 줄바꿈 없는 빈칸으로 묶는다(떠 있는 250px 카드에서 다음 줄이 "= …"로 시작하거나 "빈"만 남지 않게)
  assert.equal(LEGEND_SHOWN, '표시 = 반지하 주택 5곳 이상인 100m 구역(반지하 주택 30곳 이상인 동) · 빈\u00a0곳\u00a0= 표시 기준 미만 또는 반지하 주택 없음');
  assert.doesNotMatch(LEGEND_SHOWN, /[.다요]$/);
  assert.ok(!banned(LEGEND_SHOWN));
  // 후속 수정 M1: 범례 카드가 이 줄을 두 목록(legend-body) 밖 카드 전폭 한 줄로 그린다(주석을 뺀 소스). 지도 아래 카드(legend-below)에서
  // 둘째 목록을 넓혀 목록이 아래로 내려가지 않게
  const src = readFileSync(new URL('../../web/js/view_scenario.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
  const render = src.slice(src.indexOf('function renderLegend(model)'), src.indexOf('function renderNotices('));
  assert.doesNotMatch(render, /el\('li', \{ class: 'legend-plain' \}, model\.shown\)/);
  assert.match(render, /model\.lines\[1\]\)\)\),\s*el\('p', \{ class: 'legend-plain legend-shown' \}, model\.shown\)/); // li·ul·legend-body를 닫은 뒤
  const css = readFileSync(new URL('../../web/css/main.css', import.meta.url), 'utf8');
  assert.match(css, /\.legend \.legend-shown \{[^}]*margin: 6px 0 0;[^}]*\}/);
  // 떠 있는 카드 크기를 다시 쟀다(점검 순위 250×287, 강우 분포 250×329 → 비켜 둘 자리 [250 + 10 + 12, 329 + 10 + 12])
  assert.deepEqual([...LEGEND_ROOM], [272, 351]);
});

// 화면 v3 Task 3 수정 1회차(시각 검토 Important 1): 지도에서 가장 굵은 선은 고른 구 경계(#222 5px, 다른 구 2.5px)이고 점검 범위 테두리는
// 검은 1.25px + 흰 바깥선(전체 2.75px)이다. 범례가 점검 범위를 "굵은 테두리"라 부르고 구 경계 줄이 없어 굵은 구 경계를 점검 범위로 읽을 수 있었다.
// 그래서 점검 범위 줄은 그려진 모양(검은 테두리·흰 바깥선)을 말하고, ③ 범례에 구 경계 선 줄을 지도와 같은 색·굵기로 더한다
test('legend: the scope line is described as drawn and the thicker gu boundary has its own row', () => {
  assert.doesNotMatch(LEGEND_LINES[0], /굵은/);
  assert.match(LEGEND_LINES[0], /^검은 테두리\(흰 바깥선\) = /);
  const { guLine } = legendModel('risk_gu', true);
  assert.equal(guLine.color, GU_LINE_COLOR);
  assert.ok(guLine.weight > SCOPE_LINE.weight + 2 * SCOPE_LINE.haloPad); // 구 경계 견본이 점검 범위 선 전체 폭보다 굵다(지도와 같다)
  assert.match(guLine.label, /^구 경계/);
  assert.ok(!banned(guLine.label));
});

// 화면 v3 Task 3 수정 1회차(시각 검토 Important 2): 강우 분포 범례의 점검 범위 견본을 "110 이상" 보라로 칠했더니 은평구 p2025 지도에는 그 색 칸이
// 없어 "점검 범위 = 시간당 110mm 이상"으로 읽힐 수 있었다. 견본 바탕은 어느 보기에서나 흰색이다(선만 뜻을 지닌다. ④도 같다).
// 흰색은 어느 범례 색 행·자료 없음 회색과도 다르다
test('doubleLineSwatch: neutral white fill under the halo and black line, in every view', (t) => {
  const had = Object.hasOwn(globalThis, 'document');
  const orig = globalThis.document;
  const node = (tag) => ({ tag, attrs: {}, children: [], setAttribute(k, v) { this.attrs[k] = v; }, append(...c) { this.children.push(...c); } });
  globalThis.document = { createElementNS: (ns, tag) => node(tag) };
  t.after(() => { if (had) globalThis.document = orig; else delete globalThis.document; });
  const s = doubleLineSwatch('box', SCOPE_LINE.weight, false, SCOPE_LINE.haloPad);
  assert.equal(s.tag, 'svg');
  assert.deepEqual(s.children.map((c) => c.tag), ['rect', 'rect', 'rect']);
  const fill = s.children[0].attrs.fill;
  assert.equal(fill, '#fff');
  const legendColours = [...legendRows(), ...rainLegendRows()].map((r) => r.color.toLowerCase());
  assert.ok(!legendColours.includes(fill) && !legendColours.includes('#ffffff') && fill !== NO_DATA_COLOR);
  assert.equal(s.children[1].attrs.stroke, DOUBLE_LINE.halo);
  assert.equal(s.children[1].attrs['stroke-width'], String(SCOPE_LINE.weight + 2 * SCOPE_LINE.haloPad));
  assert.equal(s.children[2].attrs.stroke, DOUBLE_LINE.color);
  assert.equal(s.children[2].attrs['stroke-width'], String(SCOPE_LINE.weight));
  assert.equal(doubleLineSwatch('box', SCOPE_LINE_DONG.weight, false, SCOPE_LINE_DONG.haloPad).children[0].attrs.fill, fill); // ④도 같은 바탕
  assert.equal(Object.hasOwn(legendModel('rain', true), 'scopeFill'), false); // 보기별 견본 바탕 없음
});

// 공개 칸 범위 맞춤 여백(화면 v3 Task 3): 오른쪽 위 시나리오 표지(위 44), 오른쪽 아래 확대·축소 단추 40px + 여백(오른쪽 60)과
// 지도 출처란(아래 24)을 비킨다. 왼쪽 위 단추가 없어져 왼쪽은 16이다
test('FIT_CELLS clears the scenario tag, the bottom-right zoom buttons and the attribution', () => {
  assert.deepEqual(FIT_CELLS, { paddingTopLeft: [16, 44], paddingBottomRight: [60, 24], maxZoom: 15 });
  assert.ok(Object.isFrozen(FIT_CELLS));
  assert.ok(Array.isArray(LEGEND_ROOM) && LEGEND_ROOM.length === 2 && LEGEND_ROOM.every((v) => Number.isInteger(v) && v > 0));
  assert.ok(Object.isFrozen(LEGEND_ROOM));
});

// 범례 카드를 지도 위에 띄울지와 맞춤 여백(cellFitPlan). 띄울 수 있으면(넓은 화면, room) 왼쪽에 카드 폭을 더한 여백과 아래에 카드 높이를 더한
// 여백 중 줌이 높은 쪽을 고르고(같으면 왼쪽), 그 줌이 카드 없는 맞춤(FIT_CELLS)보다 LEGEND_MAX_ZOOM_LOSS(0.25)를 넘게 낮으면 띄우지 않는다
// (카드는 지도 아래, FIT_CELLS). 화면 v3 Task 3 수정 1회차(시각 검토 Important 3): 1200–약 1500px 창에서 동서로 넓은 구(강남구)의 100m 구역이
// 6px에서 4px로 작아져 점검 범위 선이 구역을 덮었다. 수정 2회차 판정: 카드를 띄워 잃는 줌은 0.25(한 단계)까지만 허용한다
test('cellFitPlan floats the legend only when that costs at most 0.25 zoom, otherwise keeps it under the map', () => {
  const flat = { float: false, options: FIT_CELLS };
  assert.deepEqual(cellFitPlan(null, () => { throw new Error('zoomFor must not be called without a legend room'); }), flat);
  const [rx, ry] = LEGEND_ROOM;
  const left = { ...FIT_CELLS, paddingTopLeft: [16 + rx, 44] };
  const below = { ...FIT_CELLS, paddingBottomRight: [60, 24 + ry] };
  // getBoundsZoom 흉내: 범위가 bw × bh px로 보이는 줌을 0으로 둔 상대 줌을 0.25 단위로 내린다(map.createMap zoomSnap)
  const zoomIn = (W, H, bw, bh) => (o) => Math.floor(4 * Math.log2(Math.min(
    (W - o.paddingTopLeft[0] - o.paddingBottomRight[0]) / bw, (H - o.paddingTopLeft[1] - o.paddingBottomRight[1]) / bh))) / 4;
  // 1536×864의 ③ 지도(883×540)와 은평구 공개 칸(줌 13에서 약 322×459px, 2026-12-07 측정): 높이가 줌을 정해 왼쪽 여백은 줌을 깎지 않는다 → 띄운다
  assert.deepEqual(cellFitPlan(LEGEND_ROOM, zoomIn(883, 540, 322, 459)), { float: true, options: left });
  // 좁은 지도에 동서로 넓은 범위: 왼쪽·아래 여백 모두 줌을 0.5 이상 깎는다 → 띄우지 않는다
  assert.deepEqual(cellFitPlan(LEGEND_ROOM, zoomIn(600, 560, 500, 300)), flat);
  // 높이가 아주 넉넉해 아래 여백이 줌을 깎지 않는 지도: 아래 여백으로 띄운다
  assert.deepEqual(cellFitPlan(LEGEND_ROOM, zoomIn(600, 2000, 500, 300)), { float: true, options: below });
  // 1200px 창 강남구(지도 약 681×540, 공개 칸이 줌 13에서 약 445×399px. 2026-12-07 측정): 어느 여백도 0.25보다 많이 깎는다 → 지도 아래
  assert.deepEqual(cellFitPlan(LEGEND_ROOM, zoomIn(681, 540, 445, 399)), flat);
  // 같은 줌(최대 줌에 묶임)이면 왼쪽 여백으로 띄운다. 고른 여백도 FIT_CELLS의 최대 줌을 지닌다
  assert.deepEqual(cellFitPlan(LEGEND_ROOM, () => 15), { float: true, options: left });
  assert.equal(cellFitPlan(LEGEND_ROOM, () => 15).options.maxZoom, 15);
});

// 수정 2회차(컨트롤러 판정): 카드를 띄운 줌이 카드 없는 줌보다 LEGEND_MAX_ZOOM_LOSS(0.25) 이하로만 낮으면 띄운다(1536×864에서 동서로 넓은 구도
// 시나리오 적용 화면에서 범례가 첫 화면에 들게). 0.5 이상 낮으면 지도 아래(강남구 1200px 6px → 4px 같은 경우)
test('cellFitPlan boundary: zoom loss 0 or 0.25 floats, 0.5 keeps the legend under the map', () => {
  assert.equal(LEGEND_MAX_ZOOM_LOSS, 0.25);
  const flat = { float: false, options: FIT_CELLS };
  const [rx, ry] = LEGEND_ROOM;
  const left = { ...FIT_CELLS, paddingTopLeft: [16 + rx, 44] };
  const below = { ...FIT_CELLS, paddingBottomRight: [60, 24 + ry] };
  // 가짜 zoomFor: 카드 없는 맞춤은 13, 왼쪽·아래 여백은 주어진 줌
  const fake = (zl, zb) => (o) => (o === FIT_CELLS ? 13 : o.paddingTopLeft[0] > 16 ? zl : zb);
  assert.deepEqual(cellFitPlan(LEGEND_ROOM, fake(13, 12)), { float: true, options: left }); // 손실 0
  assert.deepEqual(cellFitPlan(LEGEND_ROOM, fake(12.75, 12.5)), { float: true, options: left }); // 손실 0.25(경계 포함)
  assert.deepEqual(cellFitPlan(LEGEND_ROOM, fake(12.5, 12.75)), { float: true, options: below }); // 아래 여백이 덜 깎음, 손실 0.25
  assert.deepEqual(cellFitPlan(LEGEND_ROOM, fake(12.5, 12.5)), flat); // 손실 0.5
  assert.deepEqual(cellFitPlan(LEGEND_ROOM, fake(12.25, 11)), flat); // 손실 0.75
  // 최대 줌 15에 묶인 맞춤: 카드 없는 줌 15, 카드 여백 14.75 → 띄움
  assert.deepEqual(cellFitPlan(LEGEND_ROOM, (o) => (o === FIT_CELLS ? 15 : 14.75)), { float: true, options: left });
});

// 최종 수정 E(화면 검토 I1): 카드를 띄우면 0.25보다 많이 잃는 구(1536×864의 관악·중구·구로·동작)는 범례가 지도 아래로 내려가 첫 화면 밖이었다.
// 그때는 지도 아래 끝의 띠 범례(legend-strip)를 띄운다: 띠 높이만큼 아래 여백을 두고 맞춰 칸을 가리지 않는다. 띠가 잃는 줌이 0.25 이하이거나,
// 맞춘 줌이 STRIP_MIN_ZOOM(13, 100m 구역 약 6.6px = 1536×864 은평구 기본 화면과 같은 크기) 이상이면 띄운다. 그 밖(좁은 창의 넓은 구)은 지도 아래
test('cellFitPlan: a legend strip along the map bottom when the card costs too much zoom', () => {
  assert.equal(STRIP_MIN_ZOOM, 13);
  const flat = { float: false, options: FIT_CELLS };
  const [rx, ry] = LEGEND_ROOM;
  const isCard = (o) => o.paddingTopLeft[0] === 16 + rx || o.paddingBottomRight[1] === 24 + ry;
  // 가짜 zoomFor: 카드 없는 줌 base, 카드 여백 zCard, 띠 여백 zStrip
  const fake = (base, zCard, zStrip) => (o) => (o === FIT_CELLS ? base : isCard(o) ? zCard : zStrip);
  const band = (pad) => ({ ...FIT_CELLS, paddingBottomRight: [60, pad] });
  assert.deepEqual(cellFitPlan(LEGEND_ROOM, fake(13.75, 13.5, 13.5), 104), { float: true, options: { ...FIT_CELLS, paddingTopLeft: [16 + rx, 44] } }); // 카드가 먼저
  assert.deepEqual(cellFitPlan(LEGEND_ROOM, fake(13.5, 13, 13.5), 104), { float: true, strip: true, options: band(104) });   // 띠 손실 0(관악 1536)
  assert.deepEqual(cellFitPlan(LEGEND_ROOM, fake(13.75, 13, 13.25), 110), { float: true, strip: true, options: band(110) }); // 손실 0.5지만 줌 13.25(동작 1536)
  assert.deepEqual(cellFitPlan(LEGEND_ROOM, fake(13.5, 13, 13), 110), { float: true, strip: true, options: band(110) });     // 줌 13 경계 포함
  assert.deepEqual(cellFitPlan(LEGEND_ROOM, fake(13.25, 12.5, 12.75), 120), flat);                                          // 손실 0.5, 줌 12.75 → 지도 아래
  assert.deepEqual(cellFitPlan(LEGEND_ROOM, fake(12.75, 12, 12.5), 120), { float: true, strip: true, options: band(120) });  // 손실 0.25면 줌이 낮아도 띄움
  assert.deepEqual(cellFitPlan(LEGEND_ROOM, fake(13.5, 13, 13.5), 10), { float: true, strip: true, options: band(24) });     // 아래 여백은 출처란 24 이상
  assert.deepEqual(cellFitPlan(LEGEND_ROOM, fake(13.5, 13, 13.5)), flat);                                                   // 띠를 재지 않았으면(좁은 화면 등) 그대로
  // 띠 자리(main.css)와 맞춤 여백 상수가 같다: 지도 출처란 위 26px, 오른쪽은 확대·축소 단추 자리 80px
  assert.deepEqual(LEGEND_STRIP, { bottom: 26, gap: 8, right: 80 });
  const css = readFileSync(new URL('../../web/css/main.css', import.meta.url), 'utf8');
  const rule = css.match(/\.map-wrap\.legend-strip \.map-legend \{([^}]*)\}/)?.[1] ?? '';
  assert.match(rule, /position: absolute; left: 10px; bottom: 26px;/);
  assert.match(rule, /max-width: calc\(100% - 80px\);/);
  assert.match(css, /\.map-wrap:not\(\.legend-below\):not\(\.legend-strip\) \.map-legend \{/);   // 카드 규칙은 띠에 걸리지 않는다
  // 화면: 지도 맞춤은 띠 높이(두 보기 중 큰 값)를 재어 넘기고 legend-strip을 단다. 구역 파일 실패 때 둘 다 걷는다
  const src = readFileSync(new URL('../../web/js/view_scenario.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
  const fit = src.slice(src.indexOf('function fitMap('), src.indexOf('function openMap('));
  assert.match(fit, /cellFitPlan\(room, zoomFor, room \? stripPad\(\) : null\)/);
  assert.match(fit, /classList\.toggle\('legend-strip', plan\.strip === true\)/);
  const pad = src.slice(src.indexOf('function stripPad('), src.indexOf('function openMap('));
  assert.match(pad, /for \(const view of \['risk_gu', 'rain'\]\)/);
});

// 12-13(다가오는 비 띠로 1536×864 지도가 약 404px): 여백이 지도보다 크면 Leaflet getBoundsZoom은 음수 비율 → NaN → Infinity → 최대 줌을 돌려준다.
// 그래서 범례 카드 아래 여백(위 44 + 카드 351 + 출처란 24 = 419px) 맞춤이 "줌이 가장 높은 쪽"으로 뽑혀 지도가 구 한 귀퉁이를 줌 15로 보였다(Chrome 실측).
// fitMap의 zoomFor는 paddedZoom을 거쳐, 맞출 자리가 없는 여백은 -Infinity(고를 수 없음)로 본다
test('paddedZoom: a padding larger than the map cannot fit (Leaflet would answer its maximum zoom); the legend plan then skips it', () => {
  // getBoundsZoom 흉내(Leaflet 1.9.4): 범위가 bw × bh px로 보이는 줌 13 기준, 음수 비율은 NaN → Infinity, 0.25 단위로 내림, 지도 최소·최대 줌 10–18
  const leafletLike = (W, H, bw, bh) => (o) => {
    const s = Math.min((W - o.paddingTopLeft[0] - o.paddingBottomRight[0]) / bw, (H - o.paddingTopLeft[1] - o.paddingBottomRight[1]) / bh);
    let z = 13 + Math.log2(s);
    if (Number.isNaN(z)) z = Infinity;
    return Math.min(o.maxZoom, Math.max(10, Math.min(18, Math.floor(z * 4) / 4)));
  };
  const [W, H] = [872, 402]; // 1536×864 앞으로 3일 화면의 지도(실측 872×402), 은평구 공개 칸(줌 13에서 약 322×459px)
  const padOf = (o) => [o.paddingTopLeft[0] + o.paddingBottomRight[0], o.paddingTopLeft[1] + o.paddingBottomRight[1]];
  const raw = leafletLike(W, H, 322, 459);
  assert.deepEqual(cellFitPlan(LEGEND_ROOM, raw).options.paddingBottomRight, [60, 24 + LEGEND_ROOM[1]]); // 고치기 전(재현): 아래 여백이 뽑힘
  const safe = (o) => paddedZoom([W, H], padOf(o), () => raw(o), o.maxZoom);
  assert.deepEqual(cellFitPlan(LEGEND_ROOM, safe), { float: true, options: { ...FIT_CELLS, paddingTopLeft: [16 + LEGEND_ROOM[0], 44] } });
  assert.equal(safe(FIT_CELLS), 12.5);
  assert.equal(paddedZoom([W, H], [76, 68], () => 12.5, 15), 12.5);
  assert.equal(paddedZoom([W, H], [76, 68], () => 17, 15), 15);
  let called = 0;
  for (const p of [[76, 402], [76, 419], [872, 10], [900, 10]]) assert.equal(paddedZoom([W, H], p, () => { called += 1; return 15; }, 15), -Infinity, String(p));
  assert.equal(called, 0); // 맞출 자리가 없으면 Leaflet에 묻지 않는다
  // 넉넉한 지도(1536×864 강우 미적용 540px)에서는 지금과 같은 계획
  assert.deepEqual(cellFitPlan(LEGEND_ROOM, (o) => paddedZoom([883, 540], padOf(o), () => leafletLike(883, 540, 322, 459)(o), o.maxZoom)),
    cellFitPlan(LEGEND_ROOM, leafletLike(883, 540, 322, 459)));
  const src = readFileSync(new URL('../../web/js/view_scenario.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
  const fit = src.slice(src.indexOf('function fitMap('), src.indexOf('function openMap('));
  assert.match(fit, /const zoomFor = \(o\) => \{[\s\S]*paddedZoom\(\[size\.x, size\.y\], \[p\.x, p\.y\], \(\) => map\.m\.getBoundsZoom\(map\.cellFit, false, p\), o\.maxZoom\);/);
});

test('noticeLines: the guard notice comes first and the scenario notices stay', () => {
  assert.deepEqual(noticeLines(null, []), []);
  assert.deepEqual(noticeLines(null, ['above80', 'outside_seoul']), [NOTICE_TEXT.above80, NOTICE_TEXT.outside_seoul]);
  assert.deepEqual(noticeLines(NO_RANK_NOTICE, ['above80', 'clamped']), [NO_RANK_NOTICE, NOTICE_TEXT.above80, NOTICE_TEXT.clamped]);
  assert.deepEqual(noticeLines(NO_RANK_NOTICE, []), [NO_RANK_NOTICE]);
  assert.throws(() => noticeLines(null, ['no_such_code']), RangeError);
});

// smoke 기대 수를 내는 count.mjs(tiers.js·scenario.js로 따로 계산)가 화면 모형(tierModel)과 같은 값을 낸다(실자료 은평구)
test('count.mjs agrees with the screen model on real data', () => {
  const root = fileURLToPath(new URL('../../', import.meta.url));
  const count = (...args) => execFileSync(process.execPath, ['tests/web/count.mjs', ...args], { cwd: root, encoding: 'utf8' }).trim();
  const cells = JSON.parse(readFileSync(new URL('../../web/data/cells/11380.json', import.meta.url), 'utf8')).cells;
  const meta = JSON.parse(readFileSync(new URL('../../web/data/meta.json', import.meta.url), 'utf8'));
  assert.equal(count('cells', '11380'), String(cells.length));
  assert.equal(count('dongs', '11380'), String(new Set(cells.map((c) => c.dong)).size));
  for (const [token, pct] of [['none', 5], ['none', 20], ['p2025', 10], ['storm:37.6176,126.9227,90,3', 10]]) {
    const rain = parseHash(`#s3/rain=${token}`, meta).rain;
    const { tiers } = tierModel(cells, rain, meta.levels);
    const n = cells.filter((c) => inScope(tiers.get(c.id).tier, pct)).length;
    assert.ok(n > 0, token);
    assert.equal(count('inscope', '11380', token, String(pct)), String(n), `${token} ${pct}`);
  }
  const top = [...tierModel(cells, NONE, meta.levels).tiers].find(([, v]) => v.rank === 1)[0];
  assert.equal(count('topcell', '11380'), top);
});

// 최종 검토 A4(12-07): 구를 바꾼 뒤 구역 파일 받기가 실패하면 앞선 구의 범례 카드·지도 이름(aria-label)·범례 아래 배치(legend-below)를
// 남기지 않는다(주석을 뺀 소스: render의 catch 안에서 셋을 걷는다)
test('a failed cell load clears the legend card, the map label and the legend-below class of the previous gu', () => {
  const src = readFileSync(new URL('../../web/js/view_scenario.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
  const render = src.slice(src.indexOf('async function render(state)'));
  const katch = render.slice(render.indexOf('} catch (e) {'), render.indexOf('return;', render.indexOf('} catch (e) {')));
  assert.match(katch, /renderLegend\(null\)/);
  assert.match(katch, /setAttribute\('aria-label', MAP_LABEL\.risk_gu\)/);
  assert.match(katch, /classList\.remove\('legend-below', 'legend-strip'\)/);
});

// ---- 예보 Task 5: 담당자 탭 기상청 예보·예보 가정(시연)·권고 단계 ----
// 구역 강우 = 격자 중심 32개 보간(forecast.idwMm), 구 안 구역 최대 → 권고 단계(forecast.actionLevel). 서버는 가짜 src로 대신한다
const COORDS = JSON.parse(readFileSync(new URL('../../web/data/kma_grids.json', import.meta.url), 'utf8')).grids;
const REAL_META = JSON.parse(readFileSync(new URL('../../web/data/meta.json', import.meta.url), 'utf8'));
const realCells = (gu) => JSON.parse(readFileSync(new URL(`../../web/data/cells/${gu}.json`, import.meta.url), 'utf8')).cells;
const NOW = new Date(Date.UTC(2026, 11, 7, 1, 0)); // KST 12-07 10:00
// 좌표와 합친 예보(fetchForecast 결과 꼴). h24 = mm(격자), all = mm(격자) + 1
const fakeForecast = (mm, base = '2026-12-07T05:00+09:00') => ({
  base, unparsed: 0,
  grids: COORDS.map((c) => {
    const v = typeof mm === 'function' ? mm(c) : mm;
    return { ...c, h24: { mm: v, raw: `${v}.0mm`, at: '2026-12-07T15:00+09:00' }, all: { mm: v + 1, raw: `${v + 1}.0mm`, at: '2026-12-08T15:00+09:00', until: '2026-12-10T23:00+09:00' } };
  }),
});
const MID = { tmFc: '2026-12-06T18:00+09:00', days: [
  { date: '2026-12-11', am: { pop: 30, wf: '흐림' }, pm: { pop: 60, wf: '흐리고 비' } },
  { date: '2026-12-12', am: { pop: 20, wf: '구름많음' }, pm: { pop: null, wf: null } },
  { date: '2026-12-13', am: { pop: 10, wf: '맑음' }, pm: { pop: 10, wf: '맑음' } },
  { date: '2026-12-14', am: { pop: 40, wf: '<b>비</b>' }, pm: { pop: 40, wf: '<b>비</b>' } }] };
function fakeSrc(over = {}) {
  const calls = { coords: 0, forecast: 0, midterm: 0 };
  const src = {
    coords: async () => { calls.coords += 1; return COORDS; },
    forecast: async () => { calls.forecast += 1; return fakeForecast(33); },
    midterm: async () => { calls.midterm += 1; return MID; },
    now: () => NOW,
    ...over,
  };
  return { src, calls };
}
// 화면 글자 규칙(Ruling 2·4): 기상청 필드 이름·내부 토큰, 미정 꼴 표현, 담당자 탭 금지어가 없다
const FIELD_OR_TOKEN = /\b(PCP|TMP|nx|ny|base_?time|base_?date|fcst\w*|h24|fc24|fcall|fx40|fx60|tmFc|regId|rnSt\w*|wf\d\w*|mmById|baseLabel)\b/;
const UNDECIDED = /미정|임시|미확인|준비 중|미구현|확인 필요|예정|추후|TBD|Part 2/;
const screenClean = (t) => { assert.doesNotMatch(t, FIELD_OR_TOKEN, t); assert.doesNotMatch(t, UNDECIDED, t); assert.ok(!banned(t), t); };
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

// 수정 1회차(시각 검토 I2): 지도 위 알림은 한 줄(1536×864에서 지도·범례 아래 끝이 첫 화면 안). 설명 줄(5km·앞으로 3일·가정)은 권고 상자로 옮긴다
test('forecastNotices: one compact line above the map; explanatory notes go to the action box', () => {
  // 최종 수정 A(Ruling 22): 알림의 최대 = 단계 근거와 같은 값(구를 덮는 예보 격자의 원 예보값 최대)과 그 격자의 원문
  const real = forecastNotices({ maxMm: 33.4, nearestRaw: '30.0~50.0mm', baseLabel: '7일 5시 발표', mode: 'h24' });
  assert.deepEqual(real, ['구를 덮는 예보 격자 최대 시간당 33.4mm · 원문 30.0~50.0mm']);
  const tiny = forecastNotices({ maxMm: 7.2, nearestRaw: '1mm 미만', baseLabel: null, mode: 'h24' });
  assert.deepEqual(tiny, ['구를 덮는 예보 격자 최대 시간당 7.2mm · 원문 1mm 미만 · 예보 강우가 적어 기본 순위와 같음']);
  assert.equal(TINY_FORECAST_MM, 10);
  assert.equal(forecastNotices({ maxMm: 6, nearestRaw: '6.0mm', baseLabel: null, mode: 'all' }).length, 1);
  const assume = forecastNotices({ maxMm: 40, nearestRaw: '30.0~50.0mm', baseLabel: null, mode: 'assume' });
  assert.deepEqual(assume, ['가정 값: 서울 전체 시간당 40mm(기상청 예보 구간 30.0~50.0mm에 해당)']);
  assert.deepEqual(forecastBoxNotes('h24'), ['예보 격자 5km → 구 안 강우 차이는 작고 구 사이 차이가 큽니다.']);
  // 12-13: 메뉴 이름 "앞으로 3일"에 맞춘 기간 설명(옛 "일주일 내 = …")
  assert.deepEqual(forecastBoxNotes('all'), ['앞으로 3일 = 1시간 단위 단기예보가 있는 기간(약 3일) 안의 최대입니다.', '예보 격자 5km → 구 안 강우 차이는 작고 구 사이 차이가 큽니다.']);
  assert.deepEqual(forecastBoxNotes('assume'), ['서울 전체에 같은 비를 넣어 구 안 순서는 거의 그대로입니다.']);
  for (const t of [...real, ...tiny, ...assume, ...['h24', 'all', 'assume'].flatMap(forecastBoxNotes), FORECAST_LOADING]) {
    screenClean(t);
    if (t.endsWith('.')) assert.match(t.replace(/\([^)]*\)/g, ''), /니다\.$/, t); // 문장은 합니다체 한 문장
  }
});

// 수정 1회차(코드 검토 Important 1): 보이는 최대값은 단계 경계를 넘어 보이지 않는다(29.96 → 29.9, 49.96 → 49.9). 단계는 반올림하지 않은 값으로
test('shownMm never crosses a level edge the value is below', () => {
  assert.deepEqual([29.6, 29.96, 49.6, 49.96, 9.96, 30, 50, 33.44, 33.47, 0.5, 2.3, 40, 69.96].map(shownMm),
    [29.6, 29.9, 49.6, 49.9, 9.9, 30, 50, 33.4, 33.5, 0.5, 2.3, 40, 70]);
});

// Task 6(Ruling 18): 강도 안내 구간 경계(20·40·60·80)도 지킨다. 39.96은 30–40 구간이므로 "40mm"로 보이면 안 된다.
// 경계 목록은 생성 파일(web/data/rain_rate.json)의 구간 경계와 같아야 한다(파일이 바뀌면 이 시험이 잡는다)
const RAIN_RATE = JSON.parse(readFileSync(new URL('../../web/data/rain_rate.json', import.meta.url), 'utf8'));
test('shownMm never crosses an intensity bin edge either: the shown number and the bin agree', () => {
  assert.deepEqual([19.96, 39.96, 59.96, 79.96, 20, 40, 60, 80, 39.94].map(shownMm), [19.9, 39.9, 59.9, 79.9, 20, 40, 60, 80, 39.9]);
  const edges = [...new Set(RAIN_RATE.bins.flatMap((b) => [b.lo, b.hi]).filter((x) => x !== null))].sort((a, b) => a - b);
  assert.deepEqual(edges, [20, 30, 40, 50, 60, 80]);
  for (const e of [TINY_FORECAST_MM, ...edges]) {
    for (const x of [e - 0.04, e - 0.01, e - 0.001, e, e + 0.04]) {
      const shown = shownMm(x);
      assert.ok(x < e ? shown < e : shown >= e, `${x}: shown ${shown}`);
      assert.equal(rateFor(shown, RAIN_RATE).bin, rateFor(x, RAIN_RATE).bin, `${x}: shown ${shown}`);   // 보이는 값으로 읽어도 같은 구간
      assert.equal(actionLevel(shown).level, actionLevel(x).level, `${x}: shown ${shown}`);
    }
  }
});

test('zone maximum near the 30 and 50 mm edges: the shown number and the level agree', () => {
  const cells = realCells('11380');
  const want = { 29.6: ['29.6', 'normal'], 29.96: ['29.9', 'normal'], 49.6: ['49.6', 'contact'], 49.96: ['49.9', 'contact'], 30: ['30', 'contact'], 50: ['50', 'inspect'] };
  for (const [v, [shown, level]] of Object.entries(want)) {
    const a = applyForecast({ kind: 'forecast', mode: 'h24' }, cells, fakeForecast(Number(v)), null); // 균일 값(보간도 정확히 그 값)
    assert.equal(a.maxMm, Number(v), v);                                                               // 단계는 반올림하지 않은 값
    assert.equal(a.action.level, level, v);
    assert.ok(a.notices[0].startsWith(`구를 덮는 예보 격자 최대 시간당 ${shown}mm · `), a.notices[0]);
    assert.equal(actionLevel(Number(shown)).level, level, `${v}: shown ${shown}`);                      // 보이는 값으로 읽어도 같은 단계
  }
});

test('forecast loading and failure status lines', () => {
  assert.equal(FORECAST_LOADING, '기상청 예보를 불러오는 중입니다.');
  // 시각 검토 M1: 지도에 무엇을 보이는지 함께 말한다
  assert.equal(forecastFailedText('예보 서버에 연결되지 않음'), '기상청 예보를 불러오지 못했습니다(예보 서버에 연결되지 않음). 강우 미적용 순위를 표시합니다.');
  screenClean(forecastFailedText('예보 서버에 연결되지 않음'));
});

test('actionBoxHtml: three levels, a suggested range button only for contact and inspect, the intensity line', () => {
  const normal = actionBoxHtml(actionLevel(12), null);
  assert.match(normal, /권고 단계: 평상/);
  assert.doesNotMatch(normal, /data-apply-budget|<button/);
  const contact = actionBoxHtml(actionLevel(40), null);
  assert.match(contact, /권고 단계: 사전 연락 권고/);
  assert.match(contact, /<button type="button" data-apply-budget="10">/);
  assert.match(textOf(contact), /제안 점검 범위: 우선까지\(반지하 주택 상위 10%\)/);
  const inspect = actionBoxHtml(actionLevel(60), null);
  assert.equal(inspect.split('사전 점검·연락 권고').length - 1, 1); // smoke가 화면에서 한 번 센다
  assert.match(inspect, /data-apply-budget="20"/);
  assert.match(textOf(inspect), /제안 점검 범위: 차순위까지\(반지하 주택 상위 20%\)/);
  // 최종 수정 G1(코드 검토 M2): 지금 점검 범위가 제안 범위 이상이면 단추 대신 한 줄(단추가 범위를 줄이지 않게. 범위는 단추로만 바뀐다)
  for (const [level, budget] of [[60, 0.2], [40, 0.1], [40, 0.2]]) {
    const h = actionBoxHtml(actionLevel(level), null, budget);
    assert.doesNotMatch(h, /<button|data-apply-budget|disabled|단추를 눌러야/, `${level} ${budget}`);
    assert.ok(h.includes('<p class="action-line">지금 범위가 제안 범위 이상입니다.</p>'), h);
    screenClean(textOf(h));
  }
  assert.match(actionBoxHtml(actionLevel(60), null, 0.1), /<button type="button" data-apply-budget="20">제안 범위 적용<\/button>/);
  assert.doesNotMatch(actionBoxHtml(actionLevel(60), null, 0.05), /disabled|이상입니다/);
  // 강도 안내(rain_rate.json 구간, forecast.rateFor 결과). Task 6(Ruling 18): 연도는 rate.years로 쓴다(2021년 학습 자료 없음)
  const years = [2020, 2022, 2023, 2024];
  const rate = { bin: '40–50mm', n: 20000, k: 500, rate: 0.025, share2022: 0.9, masked: false, years, rate_max: null, top: { bin: '80mm 이상', rate: 0.18 } };
  assert.match(textOf(actionBoxHtml(actionLevel(40), rate)),
    /강도 안내\(시간당 40–50mm 구간\): 2020–2024년 같은 강우를 겪은 반지하 주택 중 2\.5% 침수 기록\(80mm 이상 구간 18%\) · 이 구간 기록의 90%가 2022년 · 피해 신청·조사 기록 기준, 침수 확률 아님/);
  assert.doesNotMatch(actionBoxHtml(actionLevel(40), rate), /2020–24/);
  assert.match(textOf(actionBoxHtml(actionLevel(40), { ...rate, years: [2020, 2022] })), /: 2020–2022년 같은 강우를/);
  // 사용자 지시(12-12): 연도는 기간 표기(최소–최대년), 한 해면 그 해, 없으면 "학습 자료에서"
  assert.match(textOf(actionBoxHtml(actionLevel(40), { ...rate, years: [2024, 2020, 2022] })), /: 2020–2024년 같은 강우를/);
  assert.match(textOf(actionBoxHtml(actionLevel(40), { ...rate, years: [2022] })), /: 2022년 같은 강우를/);
  assert.match(textOf(actionBoxHtml(actionLevel(40), { ...rate, years: [] })), /: 학습 자료에서 같은 강우를/);
  const masked = { bin: '30–40mm', n: 30000, k: '1–4', rate: null, share2022: null, masked: true, years, rate_max: null, top: rate.top };
  assert.match(textOf(actionBoxHtml(actionLevel(35), masked)), /강도 안내\(시간당 30–40mm 구간\): 기록 수 1–4\(비율 생략\)/);
  for (const h of [normal, contact, inspect, actionBoxHtml(actionLevel(40), rate), actionBoxHtml(actionLevel(35), masked)]) screenClean(textOf(h));
  // 수정 1회차: 설명 줄(forecastBoxNotes)은 상자 끝 안내로, 단계 기준 줄의 "사전 점검·연락"은 한 덩어리(가운뎃점이 줄 머리에 오지 않게, 시각 검토 M5)
  const withNotes = actionBoxHtml(actionLevel(12), null, null, forecastBoxNotes('all'));
  assert.equal((withNotes.match(/<p class="note">/g) ?? []).length, 3);
  assert.ok(withNotes.includes('<p class="note">앞으로 3일 = 1시간 단위 단기예보가 있는 기간(약 3일) 안의 최대입니다.</p>'));
  assert.match(inspect, /<span class="nowrap">사전 점검·연락<\/span>/);
  // 시각 검토 M3: 단추는 같은 탭 구역 상세 단추와 같은 모양(32px, --vw-primary 테두리, 모서리 4px), 상자 모서리는 카드와 같은 8px
  const css = readFileSync(new URL('../../web/css/main.css', import.meta.url), 'utf8');
  // 최종 수정 F(화면 I2): 목록 복사·인쇄·구 점검 계획 문안 복사(#s3-list .list-actions)·강우 중심을 고른 구 가운데로(#s3-storm-gu)도 같은 모양
  assert.match(css, /\.zp-actions button, \.action-box button, #s3-list \.list-actions button, #s3-storm-gu \{\s*height: 32px; padding: 0 12px; border: 1px solid var\(--vw-primary\); border-radius: 4px;[^}]*font-size: 13px; font-weight: 500;/);
  for (const state of ['hover', 'disabled', 'focus-visible']) {
    assert.match(css, new RegExp(`\\.zp-actions button:${state}, \\.action-box button:${state}, #s3-list \\.list-actions button:${state}, #s3-storm-gu:${state}`), state);
  }
  const html = readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8');
  for (const id of ['s3-copy-list', 's3-print', 's3-copy-plan']) assert.match(html, new RegExp(`<div class="list-actions[^"]*">[^<]*(<button[^>]*>[^<]*</button>\\s*)*<button type="button" id="${id}">`), id);
  assert.match(html, /<button type="button" id="s3-storm-gu">/);
  assert.match(css, /\.action-box, \.midterm-box \{[^}]*border-radius: 8px;/);
  assert.match(css, /\.nowrap \{ white-space: nowrap; \}/);
});

// Task 6: 강도 안내 줄의 나머지 꼴. 기록 비율은 1% 미만이면 유효숫자 2자리(0.074%), 1% 이상이면 소수 1자리(12.6%).
// 학습 자료에 그 구간 강우가 없으면(n 0) 없다고, 2차 가림 칸(계약 값 "가림")은 비공개로 적는다(담당자 탭에는 "가림" 낱말을 쓰지 않는다)
// 수정 1회차(Ruling 19·20·21): 비율 뒤에 비교점(공개 비율이 가장 높은 구간, 자료 top)과 단서("피해 신청·조사 기록 기준, 침수 확률 아님")를
// 붙인다. 2차 가림 칸은 "기록 수 비공개"와 공개 합계로 구한 상한("… 0.017% 이하")만, 가림 설명 용어는 쓰지 않는다. 기록 수가 계약 값이 아니면
// (정수 1–4·다른 글자) 비율을 내지 않는다(⑥-4 표처럼 가림 쪽으로 실패). n 0 문구는 ⑥-4와 같은 "학습 호우에 이 강우를 겪은 반지하 주택 없음"
const CAVEAT = ' · 피해 신청·조사 기록 기준, 침수 확률 아님';
test('actionBoxHtml intensity line: comparison point and caveat, small rates, an empty bin, the secondary mask bound, fail closed', () => {
  const years = [2020, 2022, 2023, 2024];
  const top = { bin: '80mm 이상', rate: 0.126481 };
  const line = (r) => textOf(actionBoxHtml(actionLevel(45), { masked: false, share2022: null, years, rate_max: null, top, ...r }));
  // 비교점과 단서 두 부분
  assert.match(line({ bin: '40–50mm', n: 189906, k: 140, rate: 0.000737, share2022: 0.107143 }),
    /: 2020–2024년 같은 강우를 겪은 반지하 주택 중 0\.074% 침수 기록\(80mm 이상 구간 12\.6%\) · 이 구간 기록의 10\.7%가 2022년 · 피해 신청·조사 기록 기준, 침수 확률 아님$/);
  assert.match(line({ bin: '40–50mm', n: 189906, k: 140, rate: 0.000737 }), /반지하 주택 중 0\.074% 침수 기록\(80mm 이상 구간 12\.6%\) · 피해 신청·조사 기록 기준, 침수 확률 아님$/);
  assert.match(line({ bin: '60–80mm', n: 85275, k: 402, rate: 0.004714, share2022: 0.932836 }), /반지하 주택 중 0\.47% 침수 기록\(80mm 이상 구간 12\.6%\) · 이 구간 기록의 93\.3%가 2022년/);
  assert.match(line({ bin: '80mm 이상', n: 66010, k: 8349, rate: 0.126481, share2022: 1 }), /반지하 주택 중 12\.6% 침수 기록\(구간 중 가장 높음\) · 이 구간 기록의 100%가 2022년 · /);
  assert.match(line({ bin: '30–40mm', n: 1000, k: 0, rate: 0 }), /반지하 주택 중 0% 침수 기록\(80mm 이상 구간 12\.6%\)/);
  assert.match(line({ bin: '40–50mm', n: 189906, k: 140, rate: 0.000737, top: null }), /반지하 주택 중 0\.074% 침수 기록 · 피해 신청·조사 기록 기준, 침수 확률 아님$/);
  // n 0: ⑥-4와 같은 문구
  const none = line({ bin: '20mm 미만', n: 0, k: 0, rate: null, masked: true });
  assert.match(none, /강도 안내\(시간당 20mm 미만 구간\): 2020–2024년 학습 호우에 이 강우를 겪은 반지하 주택 없음$/);
  // 2차 가림: 비공개 + 상한(올림) + 비교점 + 단서. 점 값·가림 설명 용어 없음
  const second = line({ bin: '30–40mm', n: 251150, k: '가림', rate: null, masked: true, rate_max: 0.000168 });
  assert.match(second, /강도 안내\(시간당 30–40mm 구간\): 기록 수 비공개 · 2020–2024년 같은 강우를 겪은 반지하 주택 중 0\.017% 이하 침수 기록\(80mm 이상 구간 12\.6%\) · 피해 신청·조사 기록 기준, 침수 확률 아님$/);
  assert.doesNotMatch(second, /가림|합계로 드러나지|비율 생략/);
  assert.match(line({ bin: '30–40mm', n: 251150, k: '가림', rate: null, masked: true }), /: 기록 수 비공개$/);    // 상한이 없으면 그것만
  // 가림 쪽으로 실패: 계약 밖 기록 수(정수 1–4, 다른 글자)는 비율을 넣어 와도 내지 않는다
  for (const k of [3, 1, 'x', -2, 2.5]) {
    const t = line({ bin: '40–50mm', n: 1000, k, rate: 0.003, share2022: 1, rate_max: 0.004 });
    assert.match(t, /: 기록 수 비공개$/, String(k));
  }
  assert.match(line({ bin: '20–30mm', n: 62057, k: '1–4', rate: null, masked: true }), /: 기록 수 1–4\(비율 생략\)$/);
  for (const t of [none, second]) screenClean(t);
  // 실제 생성 파일: 구간마다 그 구간의 값으로 한 줄(가운데 값으로 찾는다)
  for (const b of RAIN_RATE.bins) {
    const mid = b.lo === null ? b.hi - 5 : b.hi === null ? b.lo + 10 : (b.lo + b.hi) / 2;
    const t = textOf(actionBoxHtml(actionLevel(mid), rateFor(mid, RAIN_RATE)));
    screenClean(t);
    assert.doesNotMatch(t, /가림|칸|합계로 드러나지/, t);
    const want = b.n === 0 ? '학습 호우에 이 강우를 겪은 반지하 주택 없음' : b.k === '1–4' ? '기록 수 1–4(비율 생략)'
      : typeof b.k === 'string' ? '기록 수 비공개 · ' : '같은 강우를 겪은 반지하 주택 중 ';
    assert.ok(t.includes(want), `${mid}: ${t}`);
    if (typeof b.rate === 'number' || typeof b.rate_max === 'number') {
      assert.ok(t.endsWith(CAVEAT), t);
      assert.ok(t.includes(b.lo === 80 ? '(구간 중 가장 높음)' : '(80mm 이상 구간 12.6%)'), t);   // 비교점 = 생성 파일의 80mm 이상 비율
    }
  }
});

// Ruling 20 끝까지: 실제 생성 파일에서 30–40mm 예보(사전 연락 권고 단계 아래쪽)는 비공개 + 상한 0.017% 이하
test('a real 30–40 mm forecast maximum: 사전 연락 권고 with the upper bound of the masked bin', () => {
  const cells = realCells('11380');
  const a = applyForecast({ kind: 'forecast', mode: 'h24' }, cells, fakeForecast(33.4), null);
  assert.equal(a.action.level, 'contact');
  const t = textOf(actionBoxHtml(a.action, rateFor(a.maxMm, RAIN_RATE), 0.1, a.boxNotes));
  assert.ok(t.includes('강도 안내(시간당 30–40mm 구간): 기록 수 비공개 · 2020–2024년 같은 강우를 겪은 반지하 주택 중 0.017% 이하 침수 기록'
    + `(80mm 이상 구간 12.6%)${CAVEAT}`), t);
  assert.equal(RAIN_RATE.bins[2].rate_max, 0.000168);
  screenClean(t);
});

test('midtermHtml: days 4 to 7 with morning and afternoon chance of rain and weather; a missing midterm says so', () => {
  const h = midtermHtml(MID);
  const t = textOf(h);
  assert.match(t, /4–7일 뒤 비 올 가능성·날씨\(기상청 중기예보\)/);
  assert.match(t, /12월 11일\(금\) 오전 흐림 30% · 오후 흐리고 비 60%/);
  assert.match(t, /12월 12일\(토\) 오전 구름많음 20% · 오후 –/);
  assert.match(t, /정량 예보 없음/);
  assert.equal((h.match(/data-mid-day=/g) ?? []).length, 4);
  assert.ok(h.includes('&lt;b&gt;비&lt;/b&gt;') && !h.includes('<b>')); // 서버 글자는 이스케이프
  // 시각 검토 M4: 받지 못했으면 다른 실패 줄과 같은 합니다체 한 줄
  const none = textOf(midtermHtml(null));
  assert.match(none, /기상청 중기예보를 불러오지 못했습니다\./);
  assert.doesNotMatch(none, /연결 안 됨/);
  for (const x of [t, none]) screenClean(x);
});

test('applyForecast: interpolated zone rain, covering-grid maximum and its text, issue label and action level', () => {
  const cells = realCells('11380');
  const byGrid = (c) => 10 + (c.nx - 57) * 5 + (c.ny - 124); // 격자마다 다른 값
  const fc = fakeForecast(byGrid);
  const a = applyForecast({ kind: 'forecast', mode: 'h24' }, cells, fc, null);
  assert.equal(a.rain.kind, 'forecast');
  assert.equal(a.rain.baseLabel, '7일 5시 발표');
  assert.equal(a.rain.mmById.size, cells.length);
  for (const c of cells.slice(0, 20)) assert.equal(a.rain.mmById.get(c.id), idwMm(c.ll, fc.grids, 'h24')); // 구역 강우 = 보간값(순위에 쓴다)
  // 최종 수정 A(Ruling 22): 최대 = 구를 덮는 예보 격자(구역마다 가장 가까운 격자)의 원 예보값 최대, 원문 = 그 격자의 원문
  const cover = [...new Set(cells.map((c) => nearestGrid(c.ll, fc.grids)))];
  const top = cover.reduce((m, g) => (g.h24.mm > m.h24.mm ? g : m));
  assert.equal(a.maxMm, top.h24.mm);
  assert.equal(a.nearestRaw, top.h24.raw);
  assert.equal(a.rankRain, a.rain);
  assert.deepEqual(a.action, actionLevel(a.maxMm));
  assert.equal(a.notices[0], `구를 덮는 예보 격자 최대 시간당 ${shownMm(a.maxMm)}mm · 원문 ${a.nearestRaw}`);
  assert.deepEqual(a.boxNotes, forecastBoxNotes('h24'));
  assert.match(a.nearestRaw, /^\d+\.0mm$/);
  assert.equal(rainScenarioName(a.rain), '기상청 예보 앞으로 24시간 · 7일 5시 발표');
  assert.ok(tierModel(cells, a.rankRain, REAL_META.levels).tiers.size === cells.length);
  // 앞으로 3일은 all 값(h24 + 1)과 중기예보를 쓴다
  const w = applyForecast({ kind: 'forecast', mode: 'all' }, cells, fc, MID);
  assert.ok(Math.abs(w.rain.mmById.get(cells[0].id) - a.rain.mmById.get(cells[0].id) - 1) < 1e-9);
  assert.equal(w.maxMm, a.maxMm + 1);
  assert.equal(w.mid, MID);
  assert.equal(applyForecast({ kind: 'forecast', mode: 'all' }, cells, fc, null).mid, null);
  assert.equal(a.mid, undefined);
  // 같은 값 50mm의 보간이 부동소수로 49.999…가 되어도 단계 경계(50)를 지킨다
  const fifty = applyForecast({ kind: 'forecast', mode: 'h24' }, cells, fakeForecast(50), null);
  assert.equal(fifty.maxMm, 50);
  assert.equal(fifty.action.level, 'inspect');
});

// 최종 수정 A(Ruling 22, 코드 검토 I1): 권고 단계·강도 구간·알림 최대 = 구를 덮는 예보 격자(구 안 100m 구역마다 가장 가까운 격자)의
// 원 예보값 최대. 보간값은 구 안 순위(구역 강우)에만 쓴다(보간 최대로 정하면 자기 격자 60·이웃 40에서 62%가 한 단계 낮았다).
// 실제 칸·격자 파일로 25개 구의 덮는 격자마다: 자기 격자 "50.0mm 이상"(60)·이웃 8개 40·나머지 5 → 사전 점검·연락 권고,
// 자기 격자 "30.0~50.0mm"(40)·이웃 25·나머지 5 → 사전 연락 권고. 단계 기준 줄은 기상청 구간 경계와 같다는 문장이 참이 된다
const RAW_OF = (v) => (v === 60 ? '50.0mm 이상' : v === 40 ? '30.0~50.0mm' : `${v}.0mm`);
const fieldForecast = (valueOf) => ({
  base: '2026-12-07T05:00+09:00', unparsed: 0,
  grids: COORDS.map((c) => {
    const v = valueOf(c);
    const h = { mm: v, raw: RAW_OF(v), at: '2026-12-07T15:00+09:00' };
    return { ...c, h24: h, all: { ...h, until: '2026-12-10T23:00+09:00' } };
  }),
});
const FC24 = { kind: 'forecast', mode: 'h24' };
test('action level follows the raw forecast of the grids covering the gu, not the interpolated zone maximum', () => {
  const gus = REAL_META.gu.map((g) => g.gu_cd);
  assert.equal(gus.length, 25);
  let pairs = 0;
  let smoothedBelow = 0;
  for (const gu of gus) {
    const cells = realCells(gu);
    for (const p of new Set(cells.map((c) => nearestGrid(c.ll, COORDS)))) {
      const ring = (c) => Math.max(Math.abs(c.nx - p.nx), Math.abs(c.ny - p.ny));
      const where = `${gu} ${p.nx},${p.ny}`;
      const hi = applyForecast(FC24, cells, fieldForecast((c) => (ring(c) === 0 ? 60 : ring(c) === 1 ? 40 : 5)), null);
      assert.deepEqual([hi.maxMm, hi.nearestRaw, hi.action.level], [60, '50.0mm 이상', 'inspect'], where);
      assert.equal(hi.notices[0], '구를 덮는 예보 격자 최대 시간당 60mm · 원문 50.0mm 이상', where);
      assert.equal(rateFor(hi.maxMm, RAIN_RATE).bin, '60–80mm', where);
      if (Math.max(...hi.rain.mmById.values()) < 50) smoothedBelow += 1;                            // 보간 최대로는 한 단계 낮았을 경우
      const mid = applyForecast(FC24, cells, fieldForecast((c) => (ring(c) === 0 ? 40 : ring(c) === 1 ? 25 : 5)), null);
      assert.deepEqual([mid.maxMm, mid.nearestRaw, mid.action.level], [40, '30.0~50.0mm', 'contact'], where);
      pairs += 1;
    }
  }
  assert.ok(pairs >= 50, `covering grids: ${pairs}`);
  assert.ok(smoothedBelow > pairs / 2, `smoothed maximum below 50 in ${smoothedBelow} of ${pairs}`);
  const box = actionBoxHtml(actionLevel(60), null);
  assert.ok(box.includes('<p class="note">단계 기준: 구를 덮는 예보 격자 최대 시간당 30mm 이상 → 사전 연락, 50mm 이상 → '
    + '<span class="nowrap">사전 점검·연락</span>(기상청 예보 구간 경계와 같음)</p>'), box);
  screenClean(textOf(box));
});

// Ruling 22: 예보 가정(서울 전체 같은 값)은 덮는 격자 최대 = 그 값이라 단계·알림·구역 강우가 그대로다
test('the assumed forecast keeps its number, level and zone rain under the covering-grid rule', () => {
  for (const gu of ['11380', '11620', '11500', '11140']) {
    const cells = realCells(gu);
    for (const [mm, level, raw] of [[40, 'contact', '30.0~50.0mm'], [60, 'inspect', '50.0mm 이상']]) {
      const a = applyForecast({ kind: 'fxassume', mm }, cells, syntheticForecast(mm, COORDS, kstOf(NOW)), null);
      assert.deepEqual([a.maxMm, a.action.level, a.notices], [mm, level, [`가정 값: 서울 전체 시간당 ${mm}mm(기상청 예보 구간 ${raw}에 해당)`]], gu);
      assert.ok(cells.every((c) => a.rain.mmById.get(c.id) === mm), gu);
    }
  }
});

test('applyForecast with the assumed forecast: same value everywhere, no issue label, contact at 40 and inspect at 60', () => {
  const cells = realCells('11380');
  const synth = (mm) => ({ base: null, grids: COORDS.map((c) => ({ ...c, h24: { mm, raw: mm === 40 ? '30.0~50.0mm' : '50.0mm 이상', at: '2026-12-09T15:00+09:00' }, all: { mm, raw: '', at: '', until: '' } })) });
  const a40 = applyForecast({ kind: 'fxassume', mm: 40 }, cells, synth(40), null);
  assert.equal(a40.rain.baseLabel, null);
  assert.equal(a40.maxMm, 40);
  assert.equal(a40.action.level, 'contact');
  assert.deepEqual(a40.notices, ['가정 값: 서울 전체 시간당 40mm(기상청 예보 구간 30.0~50.0mm에 해당)']);
  assert.deepEqual(a40.boxNotes, ['서울 전체에 같은 비를 넣어 구 안 순서는 거의 그대로입니다.']);
  assert.equal(rainScenarioName(a40.rain), '예보 가정(시연): 이틀 뒤 시간당 40mm');
  const a60 = applyForecast({ kind: 'fxassume', mm: 60 }, cells, synth(60), null);
  assert.equal(a60.action.level, 'inspect');
  assert.ok(Math.abs(cellRainMm(cells[0], a60.rain) - 60) < 1e-9);
});

test('tiny forecast equals default order', () => {
  // 강남구(11740): 10mm 단계 값으로만 줄 세우면 단계가 다른 구역이 있다 → 구 안 구역 최대가 10mm 미만이면 기본 순위(강우 미적용)로 줄 세운다
  const cells = realCells('11740');
  const a = applyForecast({ kind: 'forecast', mode: 'h24' }, cells, fakeForecast(5), null);
  assert.ok(a.maxMm < TINY_FORECAST_MM);
  assert.deepEqual(a.rankRain, NONE);
  const none = tierModel(cells, NONE, REAL_META.levels).tiers;
  assert.deepEqual([...tierModel(cells, a.rankRain, REAL_META.levels).tiers], [...none]);
  const naive = tierModel(cells, a.rain, REAL_META.levels).tiers;
  assert.ok(cells.some((c) => naive.get(c.id).tier !== none.get(c.id).tier), 'the fallback matters in this gu');
  assert.ok(Math.abs(cellRainMm(cells[0], a.rain) - 5) < 1e-9); // 강우 분포·구역 상세는 예보 값 그대로
  assert.equal(a.notices.length, 1);
  assert.ok(a.notices[0].endsWith(' · 예보 강우가 적어 기본 순위와 같음'));
  assert.equal(a.action.level, 'normal');
  // 최종 수정 A: 10mm 판정도 알림에 보이는 값(구를 덮는 격자 최대)으로 한다. 덮는 격자 하나만 12mm면 보간 구역이 10mm보다 작아도 강우 순위이고
  // 알림에 "기본 순위와 같음"이 붙지 않는다(보이는 12mm와 어긋나지 않게)
  const p = nearestGrid(cells[0].ll, COORDS);
  const lone = applyForecast(FC24, cells, fieldForecast((c) => (c.nx === p.nx && c.ny === p.ny ? 12 : 0)), null);
  assert.ok(Math.max(...lone.rain.mmById.values()) < TINY_FORECAST_MM);
  assert.equal(lone.maxMm, 12);
  assert.equal(lone.rankRain, lone.rain);
  assert.equal(lone.notices[0], '구를 덮는 예보 격자 최대 시간당 12mm · 원문 12.0mm');
});

test('resolveRain: other scenarios pass through; forecast and assumption attach zone rain; failures draw without rain', async () => {
  const cells = realCells('11380');
  const pass = await resolveRain(P2025, cells, fakeSrc().src);
  assert.deepEqual([pass.rain, pass.rankRain, pass.failed, pass.action, pass.notices], [P2025, P2025, null, null, []]);
  // 앞으로 24시간: 예보 1회, 중기예보 없음
  const f = fakeSrc();
  const h = await resolveRain({ kind: 'forecast', mode: 'h24' }, cells, f.src);
  assert.deepEqual(f.calls, { coords: 1, forecast: 1, midterm: 0 });
  assert.equal(h.failed, null);
  assert.equal(h.maxMm, 33);
  assert.equal(h.action.level, 'contact');
  // 앞으로 3일: 중기예보도 받는다. 중기예보를 못 받아도 예보는 적용하고 4–7일 뒤 상자는 "연결 안 됨"
  const w = fakeSrc({ midterm: async () => { throw new ForecastError('기상청 응답 시간 초과'); } });
  const week = await resolveRain({ kind: 'forecast', mode: 'all' }, cells, w.src);
  assert.equal(week.failed, null);
  assert.equal(week.mid, null);
  assert.equal(week.rain.mmById.size, cells.length);
  // 예보 가정: 서버를 부르지 않고 격자 좌표 + 지금 시각으로 만든다
  const g = fakeSrc();
  const fx = await resolveRain({ kind: 'fxassume', mm: 60 }, cells, g.src);
  assert.deepEqual(g.calls, { coords: 1, forecast: 0, midterm: 0 });
  assert.equal(fx.action.level, 'inspect');
  assert.equal(fx.rain.mmById.size, cells.length);
  // 실패: 강우 미적용으로 그리고 이유를 돌려준다(다른 시나리오에는 영향 없음)
  const bad = await resolveRain({ kind: 'forecast', mode: 'h24' }, cells, fakeSrc({ forecast: async () => { throw new ForecastError('예보 서버에 연결되지 않음'); } }).src);
  assert.deepEqual([bad.rain, bad.rankRain, bad.failed, bad.action], [NONE, NONE, '예보 서버에 연결되지 않음', null]);
  const noGrids = await resolveRain({ kind: 'fxassume', mm: 40 }, cells, fakeSrc({ coords: async () => { throw new Error('kma_grids.json: HTTP 404'); } }).src);
  assert.deepEqual([noGrids.rain, noGrids.failed], [NONE, '예보 격자 위치 자료를 불러오지 못함']);
  screenClean(forecastFailedText(noGrids.failed));
});

test('the inspection screen wires the forecast: resolver before drawing, failure line after drawing, budget button through setState', () => {
  const src = readFileSync(new URL('../../web/js/view_scenario.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
  const render = src.slice(src.indexOf('async function render(state)'));
  assert.ok(render.indexOf('resolver.resolve(state.rain, state.gu, cells)') > 0
    && render.indexOf('resolver.resolve(') < render.indexOf('drawCells('));
  assert.match(render.slice(render.indexOf('drawCells(')), /setStatus\(forecastFailedText\(applied\.failed\), true\)/);
  assert.match(src, /const resolver = rainResolver\(ctx\)/);
  assert.match(src, /data-apply-budget/);
  assert.match(src, /setState\(\{ budget: /);
  const html = readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8');
  for (const id of ['s3-action', 's3-midterm']) assert.match(html, new RegExp(`<div id="${id}" class="[^"]+" hidden></div>`), id);
});

// Task 4 검토: 메뉴 값은 토큰마다 하나(fc24·fcall·fx40·fx60), 메뉴 → 상태 → 해시 → 상태 → 메뉴가 같은 값으로 돌아온다
test('scenario menu round trip for the four forecast keys: menu → state → hash → state → menu', () => {
  for (const key of ['fc24', 'fcall', 'fx40', 'fx60']) {
    assert.equal(SCENARIO_OPTIONS.filter(([k]) => k === key).length, 1, key);
    const rain = rainForChoice(key, { center: [37.6, 126.9] });
    const hash = toHash({ ...DEFAULT_STATE, gu: '11380', rain });
    assert.ok(hash.includes(`/rain=${key}/`), hash);
    assert.equal(scenarioKey(parseHash(hash, REAL_META).rain), key);
  }
});

// Task 4 검토: 예보를 받는 중이거나 받지 못했을 때 그리기 함수(tierModel·inspectionNotices·panelModel)에 구역 값 없는 예보 강우를 넘기지 않는다
// (넘기면 영문 RangeError가 오류 띠로 간다). 화면은 resolveRain이 낸 강우(구 모든 구역 값이 있거나, 실패면 강우 미적용)만 넘긴다
test('loading and failure states never hand the drawing a forecast rain without zone values (s3)', async () => {
  const cells = realCells('11380');
  const levels = REAL_META.levels;
  const bare = { kind: 'forecast', mode: 'h24' };
  const dongRow = { hdong: '가동', top65: false, topBasic: false };
  const panel = (rain) => panelModel({ cell: cells[0], tier: null, info: null, guValues: null, dongRow, gu: '은평구', rain });
  assert.throws(() => tierModel(cells, bare, levels), RangeError);
  assert.throws(() => inspectionNotices(bare, cells, SEOUL), RangeError);
  assert.throws(() => panel(bare), RangeError);
  const results = [
    await resolveRain(bare, cells, fakeSrc({ forecast: async () => { throw new ForecastError('기상청 응답 오류'); } }).src),
    await resolveRain(bare, cells, fakeSrc({ coords: async () => { throw new TypeError('kma_grids.json: HTTP 404'); } }).src),
    await resolveRain({ kind: 'forecast', mode: 'all' }, cells, fakeSrc().src),
    await resolveRain({ kind: 'fxassume', mm: 40 }, cells, fakeSrc().src),
  ];
  assert.deepEqual(results.map((r) => r.rain.kind), ['none', 'none', 'forecast', 'fxassume']);
  for (const r of results) {
    if (r.rain.kind !== 'none') assert.ok(cells.every((c) => Number.isFinite(r.rain.mmById.get(c.id))));
    assert.doesNotThrow(() => tierModel(cells, r.rankRain, levels));
    assert.doesNotThrow(() => inspectionNotices(r.rain, cells, SEOUL));
    assert.doesNotThrow(() => panel(r.rain));
  }
  // 화면 소스: 그리기(drawCells)는 상태의 강우를 쓰지 않고 붙인 강우(applied)만 쓴다. render는 resolveRain을 기다린 뒤 늦은 그리기를 버린다
  const src = readFileSync(new URL('../../web/js/view_scenario.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
  const draw = src.slice(src.indexOf('function drawCells('), src.indexOf('function renderLegend('));
  assert.ok(draw.length > 100);
  assert.doesNotMatch(draw, /state\.rain/);
  assert.match(draw, /tierModel\(cells, applied\.rankRain, levels\)/);
  const render = src.slice(src.indexOf('async function render(state)'));
  const afterResolve = render.slice(render.indexOf('resolver.resolve('));
  assert.match(afterResolve.slice(0, afterResolve.indexOf('drawCells(')), /if \(token !== drawToken\) return;/);
});

// 수정 1회차(코드 검토 Important 2): 같은 구·같은 강우 시나리오면 받은 결과를 다시 쓴다(점검 범위·구역·지도 색·동만 바뀐 그리기는 다시 받지 않는다).
// 구나 시나리오가 바뀔 때만 다시 받는다. 실패는 60초 동안 다시 쓴다. ③·④가 같은 해석기를 쓴다
test('rain resolver: reuse per gu and scenario, refetch on change, failures kept for 60 s, shared by s3 and s4', async () => {
  const cells = realCells('11380');
  const other = realCells('11410');
  const { src, calls } = fakeSrc();
  let t = 0;
  const r = createRainResolver(src, () => t);
  const fc24 = { kind: 'forecast', mode: 'h24' };
  assert.equal(r.ready(fc24, '11380'), false);
  const a = await r.resolve(fc24, '11380', cells);
  assert.equal(r.ready(fc24, '11380'), true);
  for (let i = 0; i < 3; i += 1) assert.equal(await r.resolve({ ...fc24 }, '11380', cells), a); // 점검 범위·구역·보기만 바뀐 그리기
  t = 60 * 60 * 1000;
  assert.equal(await r.resolve(fc24, '11380', cells), a);                                      // 시간이 지나도 같은 구·시나리오면 그대로(발표가 몰래 바뀌지 않음)
  assert.equal(calls.forecast, 1);
  await r.resolve(fc24, '11410', other);                                                       // 구가 바뀜
  await r.resolve({ kind: 'forecast', mode: 'all' }, '11410', other);                          // 시나리오가 바뀜
  assert.equal(calls.forecast, 3);
  assert.equal(r.ready(fc24, '11380'), false);
  assert.equal(r.ready(P2025, '11380'), true);                                                 // 예보가 아닌 시나리오는 받을 것이 없다
  assert.deepEqual((await r.resolve(P2025, '11380', cells)).rain, P2025);
  // 실패: 60초 동안은 같은 실패를 다시 쓰고(클릭마다 묶음 16개를 다시 받지 않음), 그 뒤 다시 받는다
  let n = 0;
  const failing = createRainResolver({ ...src, forecast: async () => { n += 1; throw new ForecastError('기상청 응답 시간 초과'); } }, () => t);
  t = 0;
  const f1 = await failing.resolve(fc24, '11380', cells);
  assert.equal(f1.failed, '기상청 응답 시간 초과');
  t = 59 * 1000;
  assert.equal(await failing.resolve(fc24, '11380', cells), f1);
  assert.equal(failing.ready(fc24, '11380'), true);
  t = 61 * 1000;
  assert.equal(failing.ready(fc24, '11380'), false);
  await failing.resolve(fc24, '11380', cells);
  assert.equal(n, 2);
  assert.equal(FAIL_REUSE_MS, 60 * 1000);
  // ③·④ 공용: 같은 ctx면 같은 해석기
  const ctx = { loadForecastGrids: async () => COORDS };
  assert.equal(rainResolver(ctx), rainResolver(ctx));
  assert.notEqual(rainResolver(ctx), rainResolver({ loadForecastGrids: async () => COORDS }));
});

// 최종 수정 D2(Ruling 24, 기능 검토 M2): 받은 예보와 실패는 서울 전체 하나(시나리오 기준)로 기억하고 구별 계산만 따로 한다. 실패 중 구를 바꾸거나
// ③↔④(다른 구)·앞으로 24시간↔앞으로 3일을 오가도 60초 동안은 묶음 16개를 다시 받지 않는다(시간 초과면 바꿀 때마다 약 9.7초 기다렸다)
test('a forecast failure is shared by every gu and both forecast modes for 60 s, then fetched again', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 5_000_000 });
  const calls = [];
  const fetchFn = async (u) => {
    calls.push(String(u));
    return new Response(JSON.stringify({ error: '기상청 응답 시간 초과', code: 'TIMEOUT' }), { status: 502, headers: { 'content-type': 'application/json' } });
  };
  const r = createRainResolver(forecastSource({ loadForecastGrids: async () => COORDS }, fetchFn));
  const parts = () => calls.filter((u) => u.startsWith('/api/forecast')).length;
  const a = await r.resolve(FC24, '11380', realCells('11380'));
  assert.deepEqual([a.failed, parts()], ['기상청 응답 시간 초과', 16]);
  for (const [rain, gu] of [[FC24, '11410'], [{ kind: 'forecast', mode: 'all' }, '11410'], [FC24, '11380'], [{ kind: 'forecast', mode: 'all' }, '11620']]) {
    const x = await r.resolve(rain, gu, realCells(gu));
    assert.equal(x.failed, '기상청 응답 시간 초과', gu);
  }
  assert.equal(parts(), 16);                                                                    // 구·모드를 바꿔도 다시 받지 않음
  assert.equal(calls.filter((u) => u.startsWith('/api/midterm')).length, 1);                     // 중기예보 실패도 60초 기억(앞으로 3일 두 번에 1회)
  t.mock.timers.tick(61_000);
  await r.resolve(FC24, '11500', realCells('11500'));
  assert.equal(parts(), 32);                                                                    // 60초 뒤 다시 받는다
});

// 12-13 rf-review I1: 기본 화면(앞으로 3일)이 예보를 기다리므로 느리거나 멈춘 응답에도 순위를 그린다. 단기예보는 10초 뒤 실패 경로(실패 안내 +
// 강우 미적용 순위), 4–7일 뒤 중기예보는 순위를 붙잡지 않는다: 단기예보가 오면 바로 그리고 4–7일 뒤 상자는 "불러오는 중" → 오면 채우고, 3초가
// 지나면 지금의 "못 받음" 줄. 실제 화면 경로(forecastSource → fetchForecast·fetchMidterm)를 가짜 fetch와 가짜 시계로 본다
const flushAll = () => new Promise((r) => { setImmediate(r); });
const jsonOf = (o) => new Response(JSON.stringify(o), { status: 200, headers: { 'content-type': 'application/json' } });
// 서버 응답 꼴: 묶음 0에 격자 32개 모두(브라우저는 묶음 소속을 보지 않는다), 나머지 묶음은 빈 배열
const partOf = (u) => {
  const part = Number(new URL(String(u), 'https://example.test').searchParams.get('part'));
  const grids = part !== 0 ? [] : COORDS.map((c) => ({ nx: c.nx, ny: c.ny, h24: { mm: 33, raw: '30.0~50.0mm', at: '2026-12-14T09:00+09:00' },
    all: { mm: 40, raw: '30.0~50.0mm', at: '2026-12-15T03:00+09:00', until: '2026-12-16T23:00+09:00' } }));
  return { base: '2026-12-13T17:00+09:00', grids, unparsed: 0 };
};
const fakeApi = ({ forecast = 'ok', midterm = 'ok' } = {}) => async (u) => {
  const s = String(u);
  const mode = s.startsWith('/api/forecast') ? forecast : midterm;
  if (mode === 'hang') return new Promise(() => {});
  return jsonOf(s.startsWith('/api/forecast') ? partOf(s) : MID);
};
const FCALL_RAIN = { kind: 'forecast', mode: 'all' };
const gridsCtx = () => ({ loadForecastGrids: async () => COORDS });

test('a hanging short-term forecast ends in the failure path (notice + no-rain ranking) after 10 s', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const cells = realCells('11380');
  let r = null;
  const p = resolveRain(FCALL_RAIN, cells, forecastSource(gridsCtx(), fakeApi({ forecast: 'hang' }))).then((x) => { r = x; });
  await flushAll();
  t.mock.timers.tick(9_999);
  await flushAll();
  assert.equal(r, null);                                                                       // 10초까지는 기다린다(받는 중 줄)
  t.mock.timers.tick(1);
  await p;
  assert.deepEqual([r.failed, r.rain, r.rankRain, r.action], ['예보 서버 응답 시간 초과', NONE, NONE, null]);
  assert.equal(forecastFailedText(r.failed), '기상청 예보를 불러오지 못했습니다(예보 서버 응답 시간 초과). 강우 미적용 순위를 표시합니다.');
  screenClean(forecastFailedText(r.failed));
  assert.deepEqual([...tierModel(cells, r.rankRain, REAL_META.levels).tiers], [...tierModel(cells, NONE, REAL_META.levels).tiers]);
  // 해석기(③·④ 공용)도 같은 실패를 60초 동안 다시 쓴다(멈춘 서버에 다시 10초씩 기다리지 않음)
  const resolver = createRainResolver(forecastSource(gridsCtx(), fakeApi({ forecast: 'hang' })));
  const q = resolver.resolve(FCALL_RAIN, '11380', cells);
  await flushAll();
  t.mock.timers.tick(10_000);
  assert.equal((await q).failed, '예보 서버 응답 시간 초과');
  assert.equal(resolver.ready(FCALL_RAIN, '11380'), true);
});

test('a hanging midterm does not hold back the ranking: the band shows loading, then the missing-midterm line after 3 s', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const cells = realCells('11380');
  const r = await resolveRain(FCALL_RAIN, cells, forecastSource(gridsCtx(), fakeApi({ midterm: 'hang' }))); // 시계를 돌리지 않아도 끝난다
  assert.deepEqual([r.failed, r.action.level, r.maxMm], [null, 'contact', 40]);
  assert.equal(r.rankRain, r.rain);                                                            // 예보 순위
  assert.equal(r.mid, null);
  assert.ok(r.midPending instanceof Promise);
  assert.equal(upcomingHead(r, '은평구'), '다가오는 비 · 은평구 · 기상청 단기예보 앞으로 3일: 최대 시간당 40mm(12월 15일(화) 3시) → 사전 연락 권고');
  const loading = textOf(midtermHtml(r.mid, true));
  assert.match(loading, /^4–7일 뒤 비 올 가능성·날씨\(기상청 중기예보\) 기상청 중기예보를 불러오는 중입니다\.$/);
  screenClean(loading);
  t.mock.timers.tick(3_000);
  assert.equal(await r.midPending, null);
  assert.deepEqual([r.mid, r.midPending], [null, null]);                                      // 못 받음 = 지금의 실패 줄
  assert.match(textOf(midtermHtml(r.mid)), /기상청 중기예보를 불러오지 못했습니다\./);
});

test('normal path unchanged: the midterm that is already in is drawn with the ranking; a slower one fills the box when it arrives', async () => {
  const cells = realCells('11380');
  const now = await resolveRain(FCALL_RAIN, cells, fakeSrc().src);
  assert.deepEqual([now.mid, now.midPending], [MID, null]);
  const r = await resolveRain(FCALL_RAIN, cells, forecastSource(gridsCtx(), fakeApi()));
  if (r.midPending) await r.midPending;                                                        // 실제 받기 경로: 늦어도 도착하면 채운다
  assert.deepEqual([r.mid, r.midPending, r.failed, r.action.level], [MID, null, null, 'contact']);
  let release;
  const slow = { ...fakeSrc().src, midterm: () => new Promise((res) => { release = () => res(MID); }) };
  const s = await resolveRain(FCALL_RAIN, cells, slow);
  assert.deepEqual([s.mid, s.midPending instanceof Promise], [null, true]);
  release();
  assert.equal(await s.midPending, MID);
  assert.deepEqual([s.mid, s.midPending], [MID, null]);
  // 앞으로 24시간·예보 가정은 중기예보를 받지 않는다(지금과 같음)
  for (const rain of [{ kind: 'forecast', mode: 'h24' }, { kind: 'fxassume', mm: 60 }]) {
    const x = await resolveRain(rain, cells, fakeSrc().src);
    assert.deepEqual([x.mid, x.midPending], [undefined, null], rain.kind);
  }
});

// 화면: 4–7일 뒤 상자는 받는 중이면 "불러오는 중", 늦게 온 중기예보는 그 그리기가 아직 마지막일 때만(drawToken) 그 상자만 다시 그린다
test('the screen fills the 4–7-day box when a late midterm arrives, only if no newer drawing started', () => {
  const src = readFileSync(new URL('../../web/js/view_scenario.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
  const render = src.slice(src.indexOf('async function render(state)'));
  assert.match(render.slice(render.indexOf('drawCells(map, state, cells, applied);')),
    /^drawCells\(map, state, cells, applied\);\s*drawn = \{ gu: state\.gu, rain: state\.rain \};\s*if \(applied\.failed\) setStatus\(forecastFailedText\(applied\.failed\), true\);\s*applied\.midPending\?\.then\(\(\) => \{ if \(token === drawToken\) renderMidterm\(applied\); \}\);/);
  const mid = src.slice(src.indexOf('function renderMidterm('), src.indexOf('function setTag('));
  assert.match(mid, /midtermHtml\(applied\.mid, Boolean\(applied\.midPending\)\)/);
  assert.match(src.slice(src.indexOf('function renderForecastBoxes('), src.indexOf('function renderMidterm(')), /renderMidterm\(shown \? applied : null\);/);
  assert.equal(MIDTERM_LOADING, '기상청 중기예보를 불러오는 중입니다.');
});

// 최종 수정 D1(Ruling 24, 기능 검토 M1): 그리기를 시작할 때 구나 강우 시나리오가 마지막 그림과 다르면(예보가 아니어도) 앞 그림의 알림·권고 상자·
// 4–7일 뒤 상자를 바로 비운다. 해시 직접 변경·뒤로 여러 칸으로 다른 구의 p2022로 갈 때 칸 파일을 받는 동안 남은 fx60 단추가 p2022에 범위 20%를 적용했다
test('staleOnStart: a different gu or scenario than the last drawing clears the previous boxes at once', () => {
  const fx60 = { kind: 'fxassume', mm: 60 };
  const p2022 = { kind: 'preset', id: 'p2022' };
  const drawn = { gu: '11380', rain: fx60 };
  assert.equal(staleOnStart(drawn, { gu: '11410', rain: p2022 }, true), true);               // 기능 검토 M1 재현 경로
  assert.equal(staleOnStart(drawn, { gu: '11380', rain: p2022 }, true), true);
  assert.equal(staleOnStart(drawn, { gu: '11410', rain: fx60 }, true), true);
  assert.equal(staleOnStart(drawn, { gu: '11380', rain: { ...fx60 } }, true), false);       // 점검 범위·구역·보기만 바뀐 그리기
  assert.equal(staleOnStart(drawn, { gu: '11380', rain: fx60 }, false), true);              // 예보를 새로 받아야 한다
  assert.equal(staleOnStart(null, { gu: '11380', rain: P2025 }, true), true);
  const storm = { kind: 'storm', center: [37.6, 126.9], peakMm: 90, radiusKm: 3 };           // 가상 강우 집중의 중심·강도만 바뀜 = 같은 시나리오
  assert.equal(staleOnStart({ gu: '11380', rain: storm }, { gu: '11380', rain: { ...storm, center: [37.61, 126.91], peakMm: 100 } }, true), false);
});

// 수정 1회차(시각 검토 I1): 새 예보를 받기 시작하면 앞선 시나리오의 알림·권고 상자·4–7일 뒤 상자·표지를 바로 지운다(남은 단추로 앞선 권고 범위를 적용하지 않게).
// 최종 수정 D1: 지우는 조건은 staleOnStart(구·시나리오가 마지막 그림과 다르거나 예보를 새로 받아야 함), 표지는 예보를 기다릴 때만 지운다
test('loading a new forecast clears the previous notices, action box, 4–7-day box and tag at once', () => {
  const src = readFileSync(new URL('../../web/js/view_scenario.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
  const render = src.slice(src.indexOf('async function render(state)'));
  const head = render.slice(0, render.indexOf('await ctx.loadCells('));             // 칸을 받기 전(동기 부분)
  assert.match(head, /const waiting = state\.gu !== null && !resolver\.ready\(state\.rain, state\.gu\);/);
  const clear = head.slice(head.indexOf('if (state.gu !== null && staleOnStart(drawn, state, !waiting)) {'));
  assert.ok(clear.length > 0 && head.includes('if (state.gu !== null && staleOnStart(drawn, state, !waiting)) {'));
  for (const call of ['renderNotices([])', 'renderForecastBoxes(null)', 'if (waiting) setTag(null)']) assert.ok(clear.includes(call), call);
  assert.match(render.slice(render.indexOf('drawCells(map, state, cells, applied);')), /^drawCells\(map, state, cells, applied\);\s*drawn = \{ gu: state\.gu, rain: state\.rain \};/);
  const sync = src.slice(src.indexOf('function syncControls('), src.indexOf('async function render('));
  assert.match(sync, /setTag\(picked && !waiting \? scenarioTag\(state\.rain\) : null\)/);
  assert.match(render.slice(render.indexOf('await ctx.loadCells('), render.indexOf('resolver.resolve(')), /if \(waiting\) setStatus\(FORECAST_LOADING\);/);
});

// ---- 12-13 사용자 결정: 다가오는 비(기상청 단기예보 앞으로 3일)를 담당자 화면의 메인으로 ----
// 기본 강우 시나리오 = 앞으로 3일(fcall). 입력 줄 아래·지도 격자 위 전폭 "다가오는 비" 띠에 머리 줄(구 · 예보 기간 · 구를 덮는 예보 격자 최대와 그 시각
// → 권고 단계), 근거 줄, 권고 상자(제목 없이: 단계 이름은 머리 줄), 4–7일 뒤 상자. 예보 밖 시나리오·예보 실패·받는 중에는 띠를 감춘다(지금까지와 같은 정보)
const MAX_AT = '2026-12-09T03:00+09:00';
test('다가오는 비 head: gu, forecast span, covering-grid maximum with the time it is forecast, then the action level', () => {
  assert.equal(UPCOMING_LABEL, '다가오는 비');
  // 때 = 4–7일 뒤 상자의 날짜 표기 + 시(KST 벽시계)
  assert.equal(atLabel('2026-12-15T15:00+09:00'), '12월 15일(화) 15시');
  assert.equal(atLabel('2026-12-14T00:00+09:00'), '12월 14일(월) 0시');
  for (const bad of [null, undefined, '', '2026-12-15', '2026-12-15T15:00Z', 15]) assert.equal(atLabel(bad), null, String(bad));
  const cells = realCells('11380');
  // 앞으로 3일 = all 값(h24 + 1)과 그 시각, 앞으로 24시간 = h24 값과 그 시각
  const fc = fakeForecast(33.4);
  const all = applyForecast({ kind: 'forecast', mode: 'all' }, cells, fc, MID);
  assert.deepEqual([all.mode, all.maxAt], ['all', '2026-12-08T15:00+09:00']);
  assert.equal(upcomingHead(all, '은평구'), '다가오는 비 · 은평구 · 기상청 단기예보 앞으로 3일: 최대 시간당 34.4mm(12월 8일(화) 15시) → 사전 연락 권고');
  const h24 = applyForecast({ kind: 'forecast', mode: 'h24' }, cells, fc, null);
  assert.deepEqual([h24.mode, h24.maxAt], ['h24', '2026-12-07T15:00+09:00']);
  assert.equal(upcomingHead(h24, '은평구'), '다가오는 비 · 은평구 · 기상청 단기예보 앞으로 24시간: 최대 시간당 33.4mm(12월 7일(월) 15시) → 사전 연락 권고');
  // 때 = 최대를 낸 덮는 격자의 시각(다른 격자의 시각이 아니다). 단계 = 원 예보값 최대(60 → 사전 점검·연락 권고)
  const p = nearestGrid(cells[0].ll, COORDS);
  const own = (c) => c.nx === p.nx && c.ny === p.ny;
  const field = fieldForecast((c) => (own(c) ? 60 : 40));
  field.grids = field.grids.map((g) => (own(g) ? { ...g, all: { ...g.all, at: MAX_AT } } : g));
  const top = applyForecast({ kind: 'forecast', mode: 'all' }, cells, field, MID);
  assert.equal(top.maxAt, MAX_AT);
  const inspect = upcomingHead(top, '은평구');
  assert.equal(inspect, '다가오는 비 · 은평구 · 기상청 단기예보 앞으로 3일: 최대 시간당 60mm(12월 9일(수) 3시) → 사전 점검·연락 권고');
  assert.equal(inspect.split('사전 점검·연락 권고').length - 1, 1); // 띠 안에서 단계 이름은 머리 줄 한 번(smoke가 센다)
  // 비가 없으면(0mm) 시각을 붙이지 않는다(같은 값이면 이른 시각이라 뜻이 없다). 시각을 읽지 못해도 뺀다
  const dry = applyForecast({ kind: 'forecast', mode: 'h24' }, cells, fakeForecast(0), null);
  assert.equal(upcomingHead(dry, '은평구'), '다가오는 비 · 은평구 · 기상청 단기예보 앞으로 24시간: 최대 시간당 0mm → 평상');
  assert.equal(upcomingHead({ ...all, maxAt: null }, '은평구'), '다가오는 비 · 은평구 · 기상청 단기예보 앞으로 3일: 최대 시간당 34.4mm → 사전 연락 권고');
  // 예보 가정: 지금 가정 안내 문구를 머리로(근거 줄 없음)
  const a40 = applyForecast({ kind: 'fxassume', mm: 40 }, cells, syntheticForecast(40, COORDS, kstOf(NOW)), null);
  assert.equal(a40.mode, 'assume');
  assert.equal(upcomingHead(a40, '은평구'), '다가오는 비 · 은평구 · 가정 값: 서울 전체 시간당 40mm(기상청 예보 구간 30.0~50.0mm에 해당) → 사전 연락 권고');
  assert.equal(upcomingSub(a40), null);
  assert.throws(() => upcomingHead({ ...all, mode: 'h48' }, '은평구'), RangeError);
  for (const t of [inspect, upcomingHead(all, '은평구'), upcomingHead(h24, '은평구'), upcomingHead(dry, '은평구'), upcomingHead(a40, '은평구')]) {
    screenClean(t);
    assert.doesNotMatch(t, /때문|일주일/, t);
  }
});

test('다가오는 비 sub line: what the maximum is and the KMA text; the tiny-forecast note when the order equals the default', () => {
  const cells = realCells('11380');
  const mid = applyForecast({ kind: 'forecast', mode: 'all' }, cells, fieldForecast(() => 40), MID);
  assert.equal(upcomingSub(mid), '구를 덮는 예보 격자 중 최대 · 원문 30.0~50.0mm');
  const tiny = applyForecast({ kind: 'forecast', mode: 'all' }, cells, fieldForecast(() => 5), MID);
  assert.deepEqual(tiny.rankRain, NONE); // 기존 규칙: 10mm 미만이면 순위는 강우 미적용, 권고 = 평상
  assert.equal(tiny.action.level, 'normal');
  assert.equal(upcomingSub(tiny), '구를 덮는 예보 격자 중 최대 · 원문 5.0mm · 예보 강우가 적어 기본 순위와 같음');
  assert.equal(upcomingHead(tiny, '은평구'), '다가오는 비 · 은평구 · 기상청 단기예보 앞으로 3일: 최대 시간당 5mm(12월 7일(월) 15시) → 평상');
  assert.equal(upcomingSub({ mode: 'h24', maxMm: 33, nearestRaw: null }), '구를 덮는 예보 격자 중 최대 · 원문 –');
  for (const t of [upcomingSub(mid), upcomingSub(tiny)]) screenClean(t);
});

// 권고 상자는 띠 안에서 제목 줄 없이 그린다(단계 이름은 머리 줄). 기본은 지금처럼 제목 포함(④ 등 다른 쓰임과 시험의 뜻을 지킨다)
test('actionBoxHtml in the band: same lines without the title, the level name lives in the band head', () => {
  for (const mm of [12, 40, 60]) {
    const a = actionLevel(mm);
    for (const budget of [0.05, 0.2]) {
      const plain = actionBoxHtml(a, null, budget, forecastBoxNotes('all'), { title: false });
      assert.doesNotMatch(plain, /action-title|권고 단계:/, `${mm} ${budget}`);
      assert.equal(plain, actionBoxHtml(a, null, budget, forecastBoxNotes('all')).replace(/^<p class="action-title">[^<]*<\/p>/, ''), `${mm} ${budget}`);
    }
  }
  assert.match(actionBoxHtml(actionLevel(60), null, 0.05, [], { title: false }), /^<p class="action-line">제안 점검 범위: 차순위까지\(반지하 주택 상위 20%\)<\/p><button type="button" data-apply-budget="20">/);
  assert.equal(actionBoxHtml(actionLevel(60), null, null, [], { title: false }).split('사전 점검·연락 권고').length - 1, 0);
});

// 12-13 후속(컨트롤러 판정): 띠를 낮게. 제안 점검 범위 줄과 적용 단추(와 단추 안내)는 그대로 보이고, 단계 기준·강도 안내·설명 줄은 띠 안 접힌 상자
// (<details>, 기본 접힘, 요약 "예보 기준·강도 안내")로 옮긴다. 줄 글자·순서는 그대로다(상자를 걷어 내면 접지 않은 판과 같다)
test('actionBoxHtml in the band: the range row stays visible, the criteria, intensity and notes go into a closed 예보 기준·강도 안내 box', () => {
  assert.equal(UPCOMING_MORE, '예보 기준·강도 안내');
  const years = [2020, 2022, 2023, 2024];
  const rate = { bin: '40–50mm', n: 20000, k: 500, rate: 0.025, share2022: 0.9, masked: false, years, rate_max: null, top: { bin: '80mm 이상', rate: 0.18 } };
  for (const [mm, budget] of [[12, 0.05], [40, 0.05], [40, 0.2], [60, 0.1]]) {
    const where = `${mm} ${budget}`;
    const flat = actionBoxHtml(actionLevel(mm), rate, budget, forecastBoxNotes('all'), { title: false });
    const folded = actionBoxHtml(actionLevel(mm), rate, budget, forecastBoxNotes('all'), { title: false, more: UPCOMING_MORE });
    const open = '<details class="action-more"><summary>예보 기준·강도 안내</summary>';
    assert.equal(folded.split('<details').length - 1, 1, where);
    assert.ok(folded.endsWith('</details>'), where);
    assert.equal(folded.replace(open, '').replace(/<\/details>$/, ''), flat, where);   // 줄 글자·순서 그대로
    const [shown, inside] = folded.split(open);
    assert.match(shown, /^<p class="action-line">/, where);                            // 범위 줄(과 단추)은 접힌 상자 밖
    assert.doesNotMatch(shown, /단계 기준|강도 안내|앞으로 3일 =|예보 격자 5km/, where);
    assert.match(inside, /^<p class="note">단계 기준: /, where);
    for (const t of ['강도 안내(시간당 40–50mm 구간)', '앞으로 3일 = ', '예보 격자 5km']) assert.ok(inside.includes(t), `${where}: ${t}`);
    if (mm >= 30 && budget < actionLevel(mm).budget) assert.match(shown, /<button type="button" data-apply-budget="\d+">제안 범위 적용<\/button><p class="note">점검 범위는 단추를 눌러야 바뀝니다\.<\/p>$/, where);
    screenClean(textOf(folded));
  }
  assert.doesNotMatch(actionBoxHtml(actionLevel(40), rate, 0.05, [], { title: false, more: UPCOMING_MORE }), /<details[^>]*\sopen/); // 기본 접힘
});

// 띠 자리(브리프 시험): 입력 줄(대상 구·점검 범위·강우 시나리오, 가상 강우 집중 입력) 다음, 지도 격자(.s3-grid) 바로 앞. 오른쪽 칸에는 고정 안내·사용 시점·
// 점검 순위 산정 방법만 남는다
test('index.html: the 다가오는 비 band follows the input rows, comes right before the map grid and holds the action and 4–7-day boxes', () => {
  const html = readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const s3 = html.slice(html.indexOf('<section id="s3"'), html.indexOf('<section id="s4"'));
  const at = (m) => s3.indexOf(m);
  const band = s3.match(/<section id="s3-upcoming" class="upcoming" aria-label="다가오는 비" hidden>([\s\S]*?)<\/section>/);
  assert.ok(band, 'band markup');
  assert.ok(at('<div class="s3-controls">') >= 0 && at('<div class="s3-controls">') < at('<div id="s3-storm-input"'));
  assert.ok(at('<div id="s3-storm-input"') < band.index, 'after the input rows');
  assert.match(s3.slice(band.index + band[0].length), /^\s*<div class="s3-grid">/, 'right before the map grid');
  assert.match(band[1], /^\s*<p id="s3-upcoming-head" class="upcoming-head"><\/p>\s*<p id="s3-upcoming-sub" class="upcoming-sub" hidden><\/p>\s*<div class="upcoming-body">\s*<div id="s3-action" class="action-box" hidden><\/div>\s*<div id="s3-midterm" class="midterm-box" hidden><\/div>\s*<\/div>\s*$/);
  const grid = s3.slice(at('<div class="s3-grid">'), at('<section id="s3-list"'));
  for (const id of ['s3-action', 's3-midterm', 's3-upcoming']) assert.ok(!grid.includes(`id="${id}"`), id);
  const panel = grid.slice(grid.indexOf('<div class="panel">'));
  assert.deepEqual([...panel.matchAll(/ id="([\w-]+)"/g)].map((m) => m[1]), ['s3-fixed', 's3-usage-title', 's3-usage', 's3-how', 's3-how-body']);
  assert.equal(html.split('id="s3-action"').length - 1, 1);
});

// 구역 카드 도킹(넓은 화면, #s3.zone-docked)이 감추는 것은 오른쪽 칸(.s3-grid > .panel)뿐이라 띠는 카드가 열려도 보인다. 구역 카드 모듈은 띠를 건드리지 않는다.
// 띠가 보이는 그리기에서는 넓은 화면 지도 높이를 띠 자리만큼 줄인다(#s3.upcoming-on, 가상 강우 집중 입력과 같은 방식).
// 12-13 후속(컨트롤러 판정): 띠 때문에 지도를 480px 밑으로 줄이지 않는다(1536×864에서 쪽이 스크롤되어도 된다)
test('the band stays visible while the zone card is docked; on wide screens the map gives up room for the band', () => {
  const css = readFileSync(new URL('../../web/css/main.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const docked = [...css.matchAll(/([^{}]*zone-docked[^{}]*)\{([^}]*)\}/g)].map((m) => [m[1].trim(), m[2].trim()]);
  assert.deepEqual(docked, [['#s3.zone-docked .s3-grid > .panel', 'visibility: hidden;']]);
  assert.doesNotMatch(css, /upcoming[^{}]*\{[^}]*(display:\s*none|visibility:\s*hidden)/);
  assert.match(css, /\.upcoming \{[^}]*border-left: 4px solid var\(--vw-primary\);/);
  const wide = css.slice(css.indexOf('#s3:has(#s3-storm-input:not([hidden])) .map'));
  const room = wide.match(/^#s3:has\(#s3-storm-input:not\(\[hidden\]\)\) \.map \{[^}]*\}\s*#s3\.upcoming-on \.map \{ height: calc\(100vh - (\d+)px\); min-height: (\d+)px; \}\s*\}/);
  assert.ok(room, 'upcoming-on map rule in the wide-screen block');
  assert.equal(Number(room[2]), 480); // 띠가 있어도 지도 최소 480px
  const base = css.match(/\n\.map \{ height: calc\(100vh - (\d+)px\); min-height: (\d+)px;/);
  assert.ok(base && Number(room[1]) - Number(base[1]) <= 20, 'the band costs at most 20px of map height on tall screens'); // 1920×1080: 띠 없는 지도와 거의 같다
  assert.ok(Number(room[2]) <= Number(base[2]));
  const panelSrc = readFileSync(new URL('../../web/js/view_panel.js', import.meta.url), 'utf8');
  assert.doesNotMatch(panelSrc, /s3-upcoming|upcoming|s3-action|s3-midterm/);
});

// 띠는 기상청 예보·예보 가정을 적용해 그렸을 때만(resolveRain의 action). 예보 밖 시나리오(과거 재현·가상·적용 안 함)·예보 실패(기존 실패 경로:
// 상태 줄 안내 + 강우 미적용 순위)·받는 중에는 감춘다. 예보 안내 줄은 띠로 옮겨 ③ 지도 위 알림 자리에는 시나리오 알림만 남는다(④는 그대로)
test('the screen draws the band only from an applied forecast or assumption; other scenarios, failures and loading hide it', async () => {
  const cells = realCells('11380');
  for (const rain of [NONE, P2025, STORM_IN]) assert.equal((await resolveRain(rain, cells, fakeSrc().src)).action, null, rain.kind);
  const failed = await resolveRain({ kind: 'forecast', mode: 'all' }, cells, fakeSrc({ forecast: async () => { throw new ForecastError('예보 서버에 연결되지 않음'); } }).src);
  assert.deepEqual([failed.action, failed.failed], [null, '예보 서버에 연결되지 않음']);
  assert.deepEqual([...tierModel(cells, failed.rankRain, REAL_META.levels).tiers], [...tierModel(cells, NONE, REAL_META.levels).tiers]); // 강우 미적용 순위
  const src = readFileSync(new URL('../../web/js/view_scenario.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
  const boxes = src.slice(src.indexOf('function renderForecastBoxes('), src.indexOf('function setTag('));
  assert.match(boxes, /^function renderForecastBoxes\(applied, budget, guName\) \{/);
  assert.match(boxes, /const shown = Boolean\(applied\?\.action\);/);
  assert.match(boxes, /band\.hidden = !shown;/);
  assert.match(boxes, /upcomingHead\(applied, guName\)/);
  assert.match(boxes, /actionBoxHtml\(applied\.action, rateFor\(applied\.maxMm, rainRate\), budget, applied\.boxNotes, \{ title: false, more: UPCOMING_MORE \}\)/);
  const draw = src.slice(src.indexOf('function drawCells('), src.indexOf('function renderForecastBoxes('));
  assert.doesNotMatch(draw, /applied\.notices/);
  assert.match(draw, /renderForecastBoxes\(applied, state\.budget, guName\);/);
  assert.ok(draw.indexOf('setUpcomingRoom(Boolean(applied.action));') > 0 && draw.indexOf('setUpcomingRoom(') < draw.indexOf('if (!map.cellsFitted)'), 'room before the first fit');
  const render = src.slice(src.indexOf('async function render(state)'));
  assert.match(render.slice(0, render.indexOf('await ctx.loadCells(')), /if \(state\.gu === null\) \{[\s\S]*setUpcomingRoom\(false\);[\s\S]*return;/);
  assert.match(render.slice(render.indexOf('} catch (e) {'), render.indexOf('if (token !== drawToken) return;')), /setUpcomingRoom\(false\);/);
  // 띠 단추(제안 범위 적용)는 지금처럼 setState로만 점검 범위를 바꾼다
  assert.match(src, /\$\('#s3-action'\)\.addEventListener\('click'/);
  // 기본 상태(해시에 rain 없음)는 앞으로 3일이고 메뉴 맨 앞이다
  assert.equal(scenarioKey(parseHash('#s3/gu=11380/budget=5/view=risk_gu', REAL_META).rain), 'fcall');
});