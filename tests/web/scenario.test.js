// 시나리오 계산 순수 모듈(geo.js·scenario.js) 시험.
// 표 보간, 거리·칸 경계, 가상 호우 강우, 입력 정리(범위 밖·빈칸·문자), 상대 위험(구·서울 기준),
// 구 안 순위, 점검량 배분, 알림, 우선 칸을 본다(Review Focus 4).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { distKm, cellBounds, cellsBounds, inBounds, inPolygon, inFeatures } from '../../web/js/geo.js';
import { SEOUL_BOUNDS } from '../../web/js/basemap.js';
import {
  interpIdx, stormRain, normalizeInput, relativeRisk, rankGu, allocateBudget, scenarioNotes, priorityCells,
  OFFICIAL_RAIN_MM, cellIdx, cellRainMm, rainScenarioName, forecastBaseLabel,
} from '../../web/js/scenario.js';

const LV = Array.from({ length: 23 }, (_, k) => 10 + 5 * k); const flat = (v) => LV.map(() => v);
const D = [
  { adm_cd2: '1138000001', gu_cd: '11380', n_p4: 100, ll: [37.60, 126.90], idx: flat(1), preset_idx: { p2022: 1, p2025: 4 }, rain: { p2022: 50, p2025: 90 } },
  { adm_cd2: '1138000002', gu_cd: '11380', n_p4: 300, ll: [37.62, 126.92], idx: flat(3), preset_idx: { p2022: 3, p2025: 2 }, rain: { p2022: 55, p2025: 70 } },
  { adm_cd2: '1141000001', gu_cd: '11410', n_p4: 200, ll: [37.57, 126.94], idx: flat(2), preset_idx: { p2022: 2, p2025: 2 }, rain: { p2022: 52, p2025: 60 } }];
test('interpIdx exact, log-linear, clamped', () => { const idx = LV.map((r) => 2 ** ((r - 10) / 5));
  assert.equal(interpIdx(idx, LV, 60), 2 ** 10); assert.ok(Math.abs(interpIdx(idx, LV, 62.5) - 2 ** 10.5) < 1e-9);
  assert.equal(interpIdx(idx, LV, 0), idx[0]); assert.equal(interpIdx(idx, LV, 300), idx[22]); });
test('distKm and cellBounds', () => { assert.ok(Math.abs(distKm([37.5, 127], [37.5, 127.01]) - 0.8822) < 1e-3);
  const [[s, w], [n, e]] = cellBounds([37.6, 126.9]); assert.ok(Math.abs((n - s) - 0.000899) < 1e-6); assert.ok(Math.abs((e - w) - 0.001135) < 2e-6); });
// ③ 지도 맞춤 범위(공개 칸 사각형 전체). 칸마다 위도에 맞는 경도 반폭을 쓴다. 숫자가 아닌 칸은 건너뛰고, 쓸 칸이 없으면 null
test('cellsBounds: union of the 100m cell squares [[south, west], [north, east]], null without finite cells', () => {
  const a = [37.6, 126.9]; const b = [37.65, 126.95]; const c = [37.62, 126.88];
  assert.deepEqual(cellsBounds([{ ll: a }]), cellBounds(a));
  const [ba, bb, bc] = [a, b, c].map(cellBounds);
  assert.deepEqual(cellsBounds([{ ll: b }, { ll: a }, { ll: c }]), [[ba[0][0], bc[0][1]], [bb[1][0], bb[1][1]]]);
  assert.equal(cellsBounds([]), null);
  assert.equal(cellsBounds([{ ll: [NaN, 126.9] }, { ll: null }, { ll: [37.6, Infinity] }]), null);
  assert.deepEqual(cellsBounds([{ ll: [NaN, 126.9] }, { ll: a }, { ll: null }, {}]), cellBounds(a));
});
test('inBounds: inside, on the edge, outside each side, non-numbers (SEOUL_BOUNDS)', () => {
  for (const ll of [[37.5665, 126.978], [37.64, 126.915], [37.38, 126.70], [37.75, 127.25]]) assert.equal(inBounds(ll, SEOUL_BOUNDS), true, String(ll));
  for (const ll of [[36.0, 127.0], [37.379, 127.0], [37.751, 127.0], [37.5, 126.699], [37.5, 127.251], [35.1, 129.0], [NaN, 127.0]])
    assert.equal(inBounds(ll, SEOUL_BOUNDS), false, String(ll)); });
// 점-다각형 판정. 점은 ll = [lat, lng], 다각형 좌표는 GeoJSON 순서 [lng, lat]
const SQ = (w, s, e, n) => [[w, s], [e, s], [e, n], [w, n], [w, s]]; // 닫힌 사각형 고리
const HOLED = { type: 'Polygon', coordinates: [SQ(126.8, 37.4, 127.2, 37.7), SQ(126.95, 37.5, 127.05, 37.6)] };
const MULTI = { type: 'MultiPolygon', coordinates: [[SQ(126.0, 37.0, 126.1, 37.1)], [SQ(127.3, 37.8, 127.4, 37.9), SQ(127.34, 37.84, 127.36, 37.86)]] };
test('inPolygon: inside, outside, in a hole, on each MultiPolygon part, non-numbers and other geometry types', () => {
  assert.equal(inPolygon([37.45, 126.9], HOLED), true);
  assert.equal(inPolygon([37.55, 127.0], HOLED), false); // 구멍 안
  for (const ll of [[37.8, 127.0], [37.45, 126.7], [37.3, 127.0], [37.45, 127.3]]) assert.equal(inPolygon(ll, HOLED), false, String(ll));
  assert.equal(inPolygon([37.05, 126.05], MULTI), true); // 첫째 조각
  assert.equal(inPolygon([37.82, 127.32], MULTI), true); // 둘째 조각
  assert.equal(inPolygon([37.85, 127.35], MULTI), false); // 둘째 조각의 구멍
  assert.equal(inPolygon([37.5, 126.5], MULTI), false); // 조각 사이
  for (const ll of [[NaN, 126.9], [37.45, Infinity], ['37.45', '126.9'], null, undefined]) assert.equal(inPolygon(ll, HOLED), false, String(ll));
  for (const g of [null, undefined, { type: 'Point', coordinates: [126.9, 37.45] }, { type: 'Polygon' }]) assert.equal(inPolygon([37.45, 126.9], g), false, JSON.stringify(g));
});
test('inFeatures: any feature of a collection; real gu.geojson is Seoul, the old padded box is not', () => {
  const fc = { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: HOLED }, { type: 'Feature', properties: {}, geometry: MULTI }] };
  assert.equal(inFeatures([37.45, 126.9], fc), true);
  assert.equal(inFeatures([37.82, 127.32], fc), true);
  assert.equal(inFeatures([37.55, 127.0], fc), false);
  for (const bad of [undefined, null, {}, { features: [] }, { features: [{ geometry: null }] }]) assert.equal(inFeatures([37.45, 126.9], bad), false, JSON.stringify(bad));
  const gu = JSON.parse(readFileSync(new URL('../../web/data/gu.geojson', import.meta.url), 'utf8'));
  for (const ll of [[37.5665, 126.978], [37.64, 126.915], [37.62, 126.92], [37.57, 126.94]]) assert.equal(inFeatures(ll, gu), true, String(ll));
  // 고양(R56 리뷰 예시)·부천·과천·사각형 모서리: SEOUL_BOUNDS 안이지만 서울 밖
  for (const ll of [[37.7, 126.85], [37.5035, 126.766], [37.4292, 126.9876], [37.75, 127.25], [37.38, 126.7]]) {
    assert.equal(inBounds(ll, SEOUL_BOUNDS), true, String(ll));
    assert.equal(inFeatures(ll, gu), false, String(ll));
  }
});
test('stormRain peak, half at radius, base far', () => { const st = { center: [37.6, 126.9], peakMm: 80, radiusKm: 3 };
  assert.equal(stormRain([37.6, 126.9], st), 80); assert.ok(Math.abs(stormRain([37.6 + 3 / 111.19508, 126.9], st) - 45) < 1e-4);
  assert.ok(Math.abs(stormRain([38.6, 126.9], st) - 10) < 1e-9); });
test('normalizeInput clamps and replaces invalid', () => { const r = normalizeInput({ kind: 'gu', mmByGu: { 11380: '', 11410: '300' }, defaultMm: 60 }, LV);
  assert.equal(r.input.mmByGu['11380'], 60); assert.equal(r.input.mmByGu['11410'], 120); assert.deepEqual([...r.notes].sort(), ['clamped', 'invalid_input']); });
test('normalizeInput clamps storm peak and radius', () => { const r = normalizeInput({ kind: 'storm', center: [37.6, 126.9], peakMm: 500, radiusKm: 0 }, LV);
  assert.equal(r.input.peakMm, 120); assert.equal(r.input.radiusKm, 1); assert.ok(r.notes.includes('clamped')); });
test('storm centre outside Seoul gives finite ranks', () => { const rr = relativeRisk(D, { kind: 'storm', center: [35.1, 129.0], peakMm: 120, radiusKm: 10 }, LV);
  assert.ok([...rr.values()].every((v) => Number.isFinite(v.rr))); });
test('relativeRisk weighted own-gu mean, presets exact', () => { const rr = relativeRisk(D, { kind: 'preset', id: 'p2025' }, LV);
  assert.equal(rr.get('1138000001').rr, 1.6); assert.equal(rr.get('1138000002').rr, 0.8); assert.equal(rr.get('1141000001').rr, 1); });
test('relativeRisk seoul base uses Seoul weighted mean', () => { const rr = relativeRisk(D, { kind: 'preset', id: 'p2025' }, LV, 'seoul');
  const m = (100 * 4 + 300 * 2 + 200 * 2) / 600; assert.ok(Math.abs(rr.get('1138000001').rr - 4 / m) < 1e-12);
  assert.ok(Math.abs(rr.get('1141000001').rr - 2 / m) < 1e-12); assert.ok(Math.abs(rr.get('1141000001').ref - m) < 1e-12); });
test('rankGu ties by code', () => { const rr = new Map([['1138000002', { rr: 1 }], ['1138000001', { rr: 1 }]]);
  assert.deepEqual(rankGu(rr, D, '11380').map((r) => r.adm_cd2), ['1138000001', '1138000002']); });
test('allocateBudget full then proportional', () => assert.deepEqual([...allocateBudget([{ adm_cd2: 'a', n_p4: 100 }, { adm_cd2: 'b', n_p4: 200 }, { adm_cd2: 'c', n_p4: 300 }], 0.2)], [['a', 1], ['b', 0.1]]));
test('scenarioNotes', () => { const u = { kind: 'gu', mmByGu: {}, defaultMm: 90 };
  assert.deepEqual(scenarioNotes(u, relativeRisk(D, u, LV), D, '11380').sort(), ['above80', 'uniform_in_gu']);
  const s = { kind: 'storm', center: [37.6, 126.9], peakMm: 60, radiusKm: 3 }; assert.ok(scenarioNotes(s, relativeRisk(D, s, LV), D, '11380').includes('virtual')); });
test('priorityCells top 20% at least one', () => { const cells = [1, 2, 3, 4, 5, 6].map((k) => ({ id: `c${k}`, dong: 'X' }));
  const cr = new Map(cells.map((c, k) => [c.id, { rr: k }])); assert.deepEqual([...priorityCells(cr, cells, 'X')].sort(), ['c5', 'c6']); });

// F11: 담당자 탭 강우 선택(강우 미적용 {kind:'none'}·과거 호우 재현·가상 강우 집중)과 칸 idx
const CELL = { id: '952500_1951000', dong: '1138000001', ll: [37.6, 126.9], idx: LV.map((r) => 2 ** ((r - 10) / 5)),
  preset_idx: { p2022: 0.7, p2025: 0.3 }, rain: { p2022: 56, p2025: 38.5 }, n_p4: 6 };
test('cellIdx: none reads the 60 mm level, preset reads preset_idx, storm interpolates', () => {
  assert.equal(OFFICIAL_RAIN_MM, 60);
  assert.equal(cellIdx(CELL, { kind: 'none' }, LV), 2 ** 10); // levels[10] = 60mm
  assert.equal(cellIdx({ idx: [1, 2, 3, 4] }, { kind: 'none' }, [50, 55, 60, 65]), 3); // 60mm 위치는 levels에서 찾는다
  assert.equal(cellIdx(CELL, { kind: 'preset', id: 'p2022' }, LV), 0.7);
  assert.equal(cellIdx(CELL, { kind: 'preset', id: 'p2025' }, LV), 0.3);
  const st = (peakMm, center = CELL.ll) => ({ kind: 'storm', center, peakMm, radiusKm: 3 });
  assert.equal(cellIdx(CELL, st(80), LV), 2 ** 14); // 중심 강우 80mm = levels[14]
  assert.ok(Math.abs(cellIdx(CELL, st(62.5), LV) - 2 ** 10.5) < 1e-9); // 표 단계 사이는 ln idx 선형 보간
  assert.ok(Math.abs(cellIdx(CELL, st(80, [38.6, 126.9]), LV) - 1) < 1e-9); // 멀면 바탕 10mm = levels[0]
  const far = st(100, [37.6 + 3 / 111.19508, 126.9]); // 반경 거리: 바탕과 중심의 중간 55mm
  assert.ok(Math.abs(cellIdx(CELL, far, LV) - interpIdx(CELL.idx, LV, stormRain(CELL.ll, far))) < 1e-12);
  assert.throws(() => cellIdx(CELL, { kind: 'gu', mmByGu: {}, defaultMm: 60 }, LV), RangeError);
  assert.throws(() => cellIdx({ idx: [1, 2] }, { kind: 'none' }, [10, 15]), RangeError); // 60mm 단계가 없는 표
});
test('cellRainMm: none has no rain, preset reads rain, storm uses stormRain', () => {
  assert.equal(cellRainMm(CELL, { kind: 'none' }), null);
  assert.equal(cellRainMm(CELL, { kind: 'preset', id: 'p2022' }), 56);
  assert.equal(cellRainMm(CELL, { kind: 'preset', id: 'p2025' }), 38.5);
  assert.equal(cellRainMm(CELL, { kind: 'storm', center: CELL.ll, peakMm: 80, radiusKm: 3 }), 80);
  assert.throws(() => cellRainMm(CELL, { kind: 'gu', mmByGu: {}, defaultMm: 60 }), RangeError);
});
test('rainScenarioName for each rain choice', () => {
  assert.equal(rainScenarioName({ kind: 'none' }), null);
  assert.equal(rainScenarioName({ kind: 'preset', id: 'p2022' }), '과거 호우 재현 2022.8.8');
  assert.equal(rainScenarioName({ kind: 'preset', id: 'p2025' }), '과거 호우 재현 2025.8.13');
  assert.equal(rainScenarioName({ kind: 'storm', center: [37.6, 126.9], peakMm: 80, radiusKm: 3 }), '가상 강우 집중');
  assert.throws(() => rainScenarioName({ kind: 'preset', id: 'p2030' }), RangeError);
  assert.throws(() => rainScenarioName({ kind: 'gu', mmByGu: {}, defaultMm: 60 }), RangeError);
});

// 예보 Task 4: 기상청 예보 {kind:'forecast', mode}·예보 가정(시연) {kind:'fxassume', mm}. 구역 강우는 그리기 직전에 붙는 rain.mmById(구역 id → mm),
// 발표 표기는 rain.baseLabel(실제 예보만). idx = 표 보간(10mm 미만은 10mm 단계)
test('cellIdx and cellRainMm read rain.mmById for forecast and assumed forecast', () => {
  for (const base of [{ kind: 'forecast', mode: 'h24' }, { kind: 'forecast', mode: 'all' }, { kind: 'fxassume', mm: 60 }]) {
    const rain = (mm) => ({ ...base, mmById: new Map([[CELL.id, mm]]), baseLabel: null });
    assert.equal(cellIdx(CELL, rain(60), LV), 2 ** 10);
    assert.ok(Math.abs(cellIdx(CELL, rain(62.5), LV) - 2 ** 10.5) < 1e-9);
    assert.equal(cellIdx(CELL, rain(5), LV), CELL.idx[0]);                                  // 10mm 미만 = 10mm 단계
    assert.equal(cellIdx(CELL, rain(0), LV), CELL.idx[0]);
    assert.equal(cellRainMm(CELL, rain(33)), 33);
    assert.throws(() => cellIdx(CELL, { ...base }, LV), RangeError);                         // mmById 없음
    assert.throws(() => cellIdx(CELL, { ...base, mmById: new Map() }, LV), RangeError);      // 이 구역 값 없음
    assert.throws(() => cellIdx(CELL, rain(NaN), LV), RangeError);
    assert.throws(() => cellRainMm(CELL, { ...base }), RangeError);
    assert.throws(() => cellRainMm(CELL, { ...base, mmById: new Map([[CELL.id, Infinity]]) }), RangeError);
  }
});
// 12-13 사용자 결정: 일주일 내(mode all) → "기상청 예보 앞으로 3일(4–7일은 비 올 가능성)". 브리프의 "강수확률"은 담당자 탭 금지어 "확률"에 걸려
// 4–7일 뒤 상자와 같은 "비 올 가능성"으로 쓴다
test('rainScenarioName for forecast and assumed forecast, with the issue label on real forecasts only', () => {
  assert.equal(rainScenarioName({ kind: 'forecast', mode: 'h24', baseLabel: '7일 5시 발표' }), '기상청 예보 앞으로 24시간 · 7일 5시 발표');
  assert.equal(rainScenarioName({ kind: 'forecast', mode: 'all', baseLabel: '7일 23시 발표' }), '기상청 예보 앞으로 3일(4–7일은 비 올 가능성) · 7일 23시 발표');
  assert.equal(rainScenarioName({ kind: 'forecast', mode: 'h24' }), '기상청 예보 앞으로 24시간');
  assert.equal(rainScenarioName({ kind: 'forecast', mode: 'all', baseLabel: null }), '기상청 예보 앞으로 3일(4–7일은 비 올 가능성)');
  assert.equal(rainScenarioName({ kind: 'fxassume', mm: 40 }), '예보 가정(시연): 이틀 뒤 시간당 40mm');
  assert.equal(rainScenarioName({ kind: 'fxassume', mm: 60, baseLabel: '7일 5시 발표' }), '예보 가정(시연): 이틀 뒤 시간당 60mm');
  assert.throws(() => rainScenarioName({ kind: 'forecast', mode: 'h48' }), RangeError);
  assert.throws(() => rainScenarioName({ kind: 'fxassume', mm: 50 }), RangeError);
});
test('forecastBaseLabel: issue time → "D일 H시 발표"', () => {
  assert.equal(forecastBaseLabel('2026-12-07T05:00+09:00'), '7일 5시 발표');
  assert.equal(forecastBaseLabel('2026-12-31T23:00+09:00'), '31일 23시 발표');
  assert.equal(forecastBaseLabel(null), null);
  assert.equal(forecastBaseLabel('yesterday'), null);
});
