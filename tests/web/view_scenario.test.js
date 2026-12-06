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
import { relativeRisk, scenarioNotes, cellIdx, STORM } from '../../web/js/scenario.js';
import { rankCells, assignTiers, inScope, TIERS } from '../../web/js/tiers.js';
import { PRIORITY_NOTICE } from '../../web/js/report.js';
import {
  HEADER, SUBHEADER, USAGE_TITLE, USAGE_LINES, FIXED_NOTICES, LEGEND_CAPTION, legendRows, LEGEND_LINES,
  scenarioTag, tierStyle, SCENARIO_LABEL, SCENARIO_OPTIONS, BUDGET_LABEL, BUDGET_OPTIONS,
  VIEW_LABEL, VIEW_OPTIONS, RAIN_LEGEND_CAPTION, rainLegendRows, NO_RANK_NOTICE, CELLS_LOADING, cellsFailedText,
  tierModel, scenarioKey, rainForChoice, mapView, inspectionNotices, screenNotices, NOTICE_TEXT, guCenter, legendModel, noticeLines,
  stormForGu, GU_PLACEHOLDER, GU_PROMPT, guOptions,
} from '../../web/js/view_scenario.js';
import { parseHash } from '../../web/js/state.js';
import { inFeatures } from '../../web/js/geo.js';
import { TIER_COLORS, TIER_OTHER_COLOR, RAIN_COLORS } from '../../web/js/colors.js';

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
  assert.equal(HEADER, '반지하 침수 사전 점검 순위');
  assert.equal(SUBHEADER, '참고자료 · 구 내 상대 순위 · 침수 확률 아님 · 자료 기준: 건축물대장 2026.10');
  assert.equal(USAGE_TITLE, '사용 시점');
  assert.deepEqual(USAGE_LINES, [
    '우기 전: 침수방지시설 설치·작동 점검 대상 선정',
    '호우특보 발표 후 강우 시작 전: 상위 구역 전화·문자 안내 우선, 방문은 가능한 범위',
    '침수예보·경보 발령 후: 신규 방문보다 연락·대피 안내, 동행파트너 체계 우선',
  ]);
  assert.deepEqual(FIXED_NOTICES, [
    PRIORITY_NOTICE,
    '점검 순위는 지형·건축물 조건과 2010·2011년 침수흔적 거리로 결정(강우 시나리오 적용 시 제외)',
    '순위 밖 구역도 침수 가능',
  ]);
  assert.equal(FIXED_NOTICES[0], '재해약자·동행파트너 매칭 가구, 침수방지시설 미설치 가구, 주거안전망시스템 현장조사 상위 등급 주택은 이 순위와 무관하게 우선 대응');
  assert.equal(LEGEND_CAPTION, '점검 순위 (구 내, 100m 구역)');
  assert.deepEqual(legendRows().map((r) => r.label), ['최우선 (반지하 주택 상위 5%)', '우선 (5–10%)', '차순위 (10–20%)', '그 외']);
  assert.deepEqual(LEGEND_LINES, ['굵은 테두리 = 선택한 점검 범위', '순위 밖 구역도 침수 가능']);
  assert.equal(SCENARIO_LABEL, '강우 시나리오');
  assert.deepEqual(SCENARIO_OPTIONS, [['none', '적용 안 함'], ['storm', '가상 강우 집중'], ['p2022', '과거 호우 재현 2022.8.8'], ['p2025', '과거 호우 재현 2025.8.13']]);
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
  assert.equal(scenarioTag(P2025).includes(SCENARIO_OPTIONS[3][1]), true);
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

test('scenarioTag: null without a scenario, names for storm and presets', () => {
  assert.equal(scenarioTag(NONE), null);
  const tail = ' · 실제 예보 아님 · 강우 가정에 따라 순서가 크게 달라짐';
  assert.equal(scenarioTag(STORM_IN), `강우 시나리오 적용 중(가상 강우 집중)${tail}`);
  assert.equal(scenarioTag({ ...STORM_IN, adjusted: true }), `강우 시나리오 적용 중(가상 강우 집중)${tail}`);
  assert.equal(scenarioTag({ kind: 'preset', id: 'p2022' }), `강우 시나리오 적용 중(과거 호우 재현 2022.8.8)${tail}`);
  assert.equal(scenarioTag(P2025), `강우 시나리오 적용 중(과거 호우 재현 2025.8.13)${tail}`);
  assert.throws(() => scenarioTag({ kind: 'gu', mmByGu: {}, defaultMm: 60 }), RangeError); // 구별 예보는 담당자 탭 입력이 아니다
});

test('tierStyle: in-scope cells get the bold border, colours by tier', () => {
  assert.deepEqual(tierStyle('t1', true), { tier: 't1', fillColor: TIER_COLORS.t1, border: true });
  assert.deepEqual(tierStyle('t2', true), { tier: 't2', fillColor: TIER_COLORS.t2, border: true });
  assert.deepEqual(tierStyle('t3', false), { tier: 't3', fillColor: TIER_COLORS.t3, border: false });
  assert.deepEqual(tierStyle('t0', false), { tier: 't0', fillColor: TIER_OTHER_COLOR, border: false });
  // 점검 범위(5·10·20)와 함께: 색은 범위와 무관하게 고정, 굵은 테두리는 고른 단계까지
  for (const [pct, bordered] of [[5, ['t1']], [10, ['t1', 't2']], [20, ['t1', 't2', 't3']]]) {
    const styles = ['t1', 't2', 't3', 't0'].map((t) => tierStyle(t, inScope(t, pct)));
    assert.deepEqual(styles.filter((s) => s.border).map((s) => s.tier), bordered, String(pct));
    assert.deepEqual(styles.map((s) => s.fillColor), [TIER_COLORS.t1, TIER_COLORS.t2, TIER_COLORS.t3, TIER_OTHER_COLOR]);
  }
  for (const t of ['t4', '', undefined, 'constructor']) assert.throws(() => tierStyle(t, false), RangeError, String(t));
});

test('legend rows: 최우선 first with the darkest colour, 그 외 last in light grey', () => {
  assert.deepEqual(legendRows(), [
    { key: 't1', color: TIER_COLORS.t1, label: '최우선 (반지하 주택 상위 5%)' },
    { key: 't2', color: TIER_COLORS.t2, label: '우선 (5–10%)' },
    { key: 't3', color: TIER_COLORS.t3, label: '차순위 (10–20%)' },
    { key: 't0', color: TIER_OTHER_COLOR, label: '그 외' }]);
  assert.deepEqual(legendRows().slice(0, 3).map((r) => r.key), TIERS.map((t) => t.key));
  assert.deepEqual(rainLegendRows().map((r) => r.label), ['110 이상', '90–110', '70–90', '50–70', '30–50', '30 미만']);
  assert.deepEqual(rainLegendRows().map((r) => r.color), [...RAIN_COLORS].reverse());
});

test('tierModel: ranks the gu cells by cellIdx and assigns tiers by cumulative 반지하 주택', () => {
  for (const rain of [NONE, P2025, { kind: 'preset', id: 'p2022' }, STORM_IN]) {
    const m = tierModel(C, rain, LV);
    assert.equal(m.notice, null);
    assert.deepEqual([...m.tiers], [...assignTiers(rankCells(C, (c) => cellIdx(c, rain, LV)))], rain.kind);
  }
  // rain none: 60mm 순서 c9(20) > c8(10) > c7 … 누적 0 → 최우선, 20 → 그 외(5%·10%·20%를 모두 넘음). 큰 칸 혼자 최우선
  const none = tierModel(C, NONE, LV).tiers;
  assert.deepEqual(none.get(C[9].id), { tier: 't1', rank: 1, total: 10 });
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
  assert.deepEqual(SCENARIO_OPTIONS.map((o) => o[0]), ['none', 'storm', 'p2022', 'p2025']);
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
test('legendModel: tier or rain rows with the scope line when ranked, nothing in the guard state', () => {
  assert.deepEqual(legendModel('risk_gu', true), { caption: LEGEND_CAPTION, rows: legendRows(), lines: LEGEND_LINES });
  assert.deepEqual(legendModel('rain', true), { caption: RAIN_LEGEND_CAPTION, rows: rainLegendRows(), lines: LEGEND_LINES });
  assert.equal(legendModel('risk_gu', false), null);
  assert.equal(legendModel('rain', false), null);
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
