// 브라우저 예보 모듈(web/js/forecast.js) 시험. 서버(/api/forecast·/api/midterm)는 가짜 fetch로 대신한다.
// 묶음 16개 중 하나라도 실패하면 전체 실패(Review Focus 1), 좌표 없는 격자는 거부(Ruling 1), 보간(IDW p = 2), 권고 단계, 강도 안내.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GRIDS } from '../../functions/_lib/grids.js';
import {
  FORECAST_PARTS, ForecastError, fetchForecast, fetchMidterm, idwMm, nearestGrid, syntheticForecast, actionLevel, rateFor, kstOf,
  ratePct, ratePctMax, FORECAST_TIMEOUT_MS, MIDTERM_TIMEOUT_MS,
} from '../../web/js/forecast.js';

const COORDS = JSON.parse(readFileSync(new URL('../../web/data/kma_grids.json', import.meta.url), 'utf8')).grids;
const jsonRes = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });
const cell = (mm, raw = `${mm}.0mm`, at = '2026-12-07T15:00+09:00') => ({ mm, raw, at });

// 서버 응답 꼴(spec 6.1): { base, part, grids: [{ nx, ny, h24, all }], unparsed, source }
function serverPart(part, { base = '2026-12-07T05:00+09:00', mm = (g) => g.nx - 50 } = {}) {
  const grids = GRIDS.filter((g) => g.part === part).map((g) => ({
    nx: g.nx, ny: g.ny, h24: cell(mm(g)), all: { ...cell(mm(g) + 1), until: '2026-12-10T00:00+09:00' },
  }));
  return { base, part, grids, unparsed: part === 2 ? 1 : 0, source: '기상청 단기예보(공공데이터포털)' };
}
function fakeServer({ status = () => 200, body = (part) => serverPart(part) } = {}) {
  const calls = [];
  const fetchFn = async (u) => {
    calls.push(String(u));
    const part = +new URL(String(u), 'https://example.test').searchParams.get('part');
    const s = status(part);
    return s === 200 ? jsonRes(body(part)) : jsonRes({ error: '기상청 응답 오류', code: '22' }, s);
  };
  return { fetchFn, calls };
}

test('FORECAST_PARTS matches the server grid parts', () => {
  assert.equal(FORECAST_PARTS, 16);
  assert.equal(new Set(GRIDS.map((g) => g.part)).size, FORECAST_PARTS);
});

test('fetchForecast joins coordinates and returns all 32 grids', async () => {
  const { fetchFn, calls } = fakeServer();
  const fc = await fetchForecast(fetchFn, '/api/forecast', COORDS);
  // Ruling 34: 주소에 묶음 수 parts를 싣는다(8묶음 시절 브라우저 캐시 응답 ?part=k와 다른 주소)
  assert.deepEqual(calls.sort(), Array.from({ length: 16 }, (_, k) => `/api/forecast?parts=16&part=${k}`).sort());
  assert.equal(fc.base, '2026-12-07T05:00+09:00');
  assert.equal(fc.grids.length, 32);
  assert.equal(fc.unparsed, 1);
  const g = fc.grids.find((x) => x.nx === 60 && x.ny === 127);
  const c = COORDS.find((x) => x.nx === 60 && x.ny === 127);
  assert.deepEqual([g.lat, g.lng, g.h24.mm, g.all.mm], [c.lat, c.lng, 10, 11]);
  assert.deepEqual(fc.grids.map((x) => [x.nx, x.ny]), COORDS.map((x) => [x.nx, x.ny]));
});

test('partial failure fails whole', async () => {
  const { fetchFn } = fakeServer({ status: (p) => (p === 13 ? 502 : 200) });
  await assert.rejects(fetchForecast(fetchFn, '/api/forecast', COORDS), (e) => e instanceof ForecastError && e.reason === '기상청 응답 오류');
  const missing = fakeServer({ body: (p) => (p === 1 ? { ...serverPart(p), grids: serverPart(p).grids.slice(1) } : serverPart(p)) });
  await assert.rejects(fetchForecast(missing.fetchFn, '/api/forecast', COORDS), ForecastError);      // 격자 하나 빠짐
  const bad = fakeServer({ body: (p) => (p === 0 ? { ...serverPart(p), grids: [{ ...serverPart(p).grids[0], h24: { mm: 'x' } }, ...serverPart(p).grids.slice(1)] } : serverPart(p)) });
  await assert.rejects(fetchForecast(bad.fetchFn, '/api/forecast', COORDS), ForecastError);          // 값이 숫자가 아님
});

test('server grid without coordinates is refused', async () => {
  const { fetchFn } = fakeServer();
  await assert.rejects(fetchForecast(fetchFn, '/api/forecast', COORDS.slice(1)), (e) => e instanceof ForecastError && e.reason === '예보 격자 위치 없음');
  await assert.rejects(fetchForecast(fakeServer().fetchFn, '/api/forecast', null), ForecastError);
});

test('static server without functions and network errors give a plain reason', async () => {
  const notFound = async () => new Response('<html>404</html>', { status: 404, headers: { 'content-type': 'text/html' } });
  await assert.rejects(fetchForecast(notFound, '/api/forecast', COORDS), (e) => e.reason === '예보 서버에 연결되지 않음');
  const down = async () => { throw new TypeError('Failed to fetch'); };
  await assert.rejects(fetchForecast(down, '/api/forecast', COORDS), (e) => e.reason === '예보 서버에 연결되지 않음');
  const noKey = async () => jsonRes({ error: '예보 키가 설정되지 않음' }, 503);
  await assert.rejects(fetchForecast(noKey, '/api/forecast', COORDS), (e) => e.reason === '예보 키가 설정되지 않음');
  const html = async () => new Response('<html>ok</html>', { status: 200 });
  await assert.rejects(fetchForecast(html, '/api/forecast', COORDS), (e) => e.reason === '예보 서버 응답을 읽지 못함');
});

// 최종 수정 D2(Ruling 24): 실패도 페이지 안에서 60초 기억한다(서울 전체 하나라 구·모드를 바꿔도 다시 받지 않는다). 60초가 지나면 다시 받는다
test('fetchForecast reuses the result in the page; a failure is kept for 60 s, then fetched again', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
  const { fetchFn, calls } = fakeServer();
  const a = await fetchForecast(fetchFn, '/api/forecast', COORDS);
  const b = await fetchForecast(fetchFn, '/api/forecast', COORDS);
  assert.equal(calls.length, 16);
  assert.equal(a, b);
  let fail = true;
  const flaky = fakeServer({ status: () => (fail ? 502 : 200) });
  await assert.rejects(fetchForecast(flaky.fetchFn, '/api/forecast', COORDS));
  fail = false;
  t.mock.timers.tick(59_000);
  await assert.rejects(fetchForecast(flaky.fetchFn, '/api/forecast', COORDS), (e) => e instanceof ForecastError && e.reason === '기상청 응답 오류');
  assert.equal(flaky.calls.length, 16);                                                      // 60초 안: 같은 실패, 다시 받지 않음
  t.mock.timers.tick(2_000);
  const ok = await fetchForecast(flaky.fetchFn, '/api/forecast', COORDS);
  assert.equal(ok.grids.length, 32);
  assert.equal(flaky.calls.length, 32);
  // 중기예보도 같다
  const mid = { n: 0, fetchFn: async () => { mid.n += 1; return jsonRes({ error: '기상청 응답 오류', code: '22' }, 502); } };
  await assert.rejects(fetchMidterm(mid.fetchFn, '/api/midterm'));
  await assert.rejects(fetchMidterm(mid.fetchFn, '/api/midterm'));
  assert.equal(mid.n, 1);
});

// 12-13 rf-review I1: 브라우저 쪽 시간 제한. 기본 화면이 예보를 기다리므로 느리거나 멈춘 응답에 지도가 비지 않게 한다.
// 단기예보 = 묶음 16개 전체 10초, 중기예보 = 3초. 넘으면 요청을 끊고(AbortController) "예보 서버 응답 시간 초과"로 실패한다(실패 60초 기억은 그대로).
// 늦게 온 응답은 결과를 바꾸지 않는다. 시간 안의 응답은 지금과 같다
const flush = () => new Promise((r) => { setImmediate(r); });
const TIMEOUT_REASON = '예보 서버 응답 시간 초과';
test('fetchForecast gives up after 10 s and aborts every part request; a late answer changes nothing', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  assert.equal(FORECAST_TIMEOUT_MS, 10_000);
  const signals = [];
  const late = [];
  const hang = (u, init) => { signals.push(init?.signal); return new Promise((res) => { late.push(() => res(jsonRes(serverPart(0)))); }); };
  let out = null;
  const p = fetchForecast(hang, '/api/forecast', COORDS).then(() => { out = 'ok'; }, (e) => { out = e; });
  await flush();
  assert.equal(signals.length, 16);
  assert.ok(signals.every((s) => s instanceof AbortSignal && !s.aborted));
  t.mock.timers.tick(FORECAST_TIMEOUT_MS - 1);
  await flush();
  assert.equal(out, null);                                                                     // 10초 전에는 기다린다
  t.mock.timers.tick(1);
  await p;
  assert.ok(out instanceof ForecastError && out.reason === TIMEOUT_REASON, String(out));
  assert.ok(signals.every((s) => s.aborted));                                                // 요청을 끊는다
  for (const f of late) f();                                                                  // 늦게 온 응답
  await flush();
  await assert.rejects(fetchForecast(hang, '/api/forecast', COORDS), (e) => e.reason === TIMEOUT_REASON); // 60초 동안 같은 실패
  assert.equal(signals.length, 16);                                                          // 다시 받지 않음
  // 본문이 멈춰도(머리만 옴) 같은 시간 제한
  const stuckBody = async () => ({ ok: true, status: 200, json: () => new Promise(() => {}) });
  const q = assert.rejects(fetchForecast(stuckBody, '/api/forecast', COORDS), (e) => e.reason === TIMEOUT_REASON);
  await flush();
  t.mock.timers.tick(FORECAST_TIMEOUT_MS);
  await q;
});

test('fetchMidterm gives up after 3 s; answers in time are unchanged and leave no timer behind', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  assert.equal(MIDTERM_TIMEOUT_MS, 3_000);
  let signal = null;
  const hang = (u, init) => { signal = init?.signal; return new Promise(() => {}); };
  let out = null;
  const p = fetchMidterm(hang, '/api/midterm').then(() => { out = 'ok'; }, (e) => { out = e; });
  await flush();
  t.mock.timers.tick(MIDTERM_TIMEOUT_MS - 1);
  await flush();
  assert.equal(out, null);
  t.mock.timers.tick(1);
  await p;
  assert.ok(out instanceof ForecastError && out.reason === TIMEOUT_REASON, String(out));
  assert.equal(signal.aborted, true);
  // 시간 안에 오면 지금과 같고(신호를 넘긴다), 시간 제한 타이머는 정리된다(늦게 터져도 결과가 바뀌지 않는다)
  const body = { tmFc: '2026-12-06T18:00+09:00', days: [{ date: '2026-12-11', am: { pop: 30, wf: '흐림' }, pm: { pop: 60, wf: '흐리고 비' } }] };
  const okFn = async (u, init) => { assert.ok(init?.signal instanceof AbortSignal); return jsonRes(body); };
  assert.deepEqual(await fetchMidterm(okFn, '/api/midterm'), body);
  const { fetchFn } = fakeServer();
  assert.equal((await fetchForecast(fetchFn, '/api/forecast', COORDS)).grids.length, 32);
  t.mock.timers.tick(FORECAST_TIMEOUT_MS * 2);
  await flush();
  assert.equal((await fetchForecast(fetchFn, '/api/forecast', COORDS)).grids.length, 32);    // 같은 결과를 다시 쓴다(실패로 바뀌지 않음)
});

test('mixed issue times use the oldest', async () => {
  const { fetchFn } = fakeServer({ body: (p) => serverPart(p, { base: p === 4 ? '2026-12-07T02:00+09:00' : '2026-12-07T05:00+09:00' }) });
  assert.equal((await fetchForecast(fetchFn, '/api/forecast', COORDS)).base, '2026-12-07T02:00+09:00');
});

test('idwMm: on a grid gives its value, midway between two grids gives the mean', () => {
  const grids = [
    { nx: 1, ny: 1, lat: 37.5, lng: 127.0, h24: cell(10), all: cell(30) },
    { nx: 2, ny: 1, lat: 37.5, lng: 127.1, h24: cell(40), all: cell(50) },
  ];
  assert.equal(idwMm([37.5, 127.0], grids, 'h24'), 10);
  assert.equal(idwMm([37.5, 127.1], grids, 'all'), 50);
  assert.ok(Math.abs(idwMm([37.5, 127.05], grids, 'h24') - 25) < 1e-9);
  assert.ok(Math.abs(idwMm([37.5, 127.05], grids, 'all') - 40) < 1e-9);
  const near = idwMm([37.5, 127.02], grids, 'h24');                                         // 가까운 격자 쪽으로 기운다(p = 2)
  const d1 = 0.02;
  const d2 = 0.08;
  assert.ok(Math.abs(near - (10 / d1 ** 2 + 40 / d2 ** 2) / (1 / d1 ** 2 + 1 / d2 ** 2)) < 1e-6);
  assert.throws(() => idwMm([37.5, 127.0], grids, 'h48'), RangeError);
  assert.throws(() => idwMm([37.5, 127.0], [], 'h24'), RangeError);
});

// Ruling 11(Task 3 검토): 보간값은 쓴 격자 값의 [최소, 최대] 안이다. 서울 전체 40mm면 어느 구역이든 정확히 40(구간 경계 바로 아래로 떨어지지 않음)
test('idwMm stays within the grid values used: a uniform field gives exactly that value everywhere', () => {
  const cells = JSON.parse(readFileSync(new URL('../../web/data/cells/11740.json', import.meta.url), 'utf8')).cells;
  for (const v of [40, 60, 0.5, 29.9]) {
    const grids = COORDS.map((c) => ({ ...c, h24: cell(v), all: cell(v) }));
    for (const c of cells) assert.equal(idwMm(c.ll, grids, 'h24'), v, `${v} ${c.id}`);
  }
  const two = [
    { nx: 1, ny: 1, lat: 37.5, lng: 127.0, h24: cell(30), all: cell(30) },
    { nx: 2, ny: 1, lat: 37.5, lng: 127.1, h24: cell(50), all: cell(50) },
  ];
  for (const lng of [126.5, 127.0, 127.03, 127.07, 127.1, 127.6]) {
    const v = idwMm([37.5, lng], two, 'h24');
    assert.ok(v >= 30 && v <= 50, String(v));
  }
});

test('nearestGrid', () => {
  const grids = COORDS.map((c) => ({ ...c, h24: cell(1), all: cell(1) }));
  assert.deepEqual([nearestGrid([37.5663, 126.9779], grids).nx, nearestGrid([37.5663, 126.9779], grids).ny], [60, 127]);  // 서울시청
  for (const c of COORDS.slice(0, 5)) assert.equal(nearestGrid([c.lat, c.lng], grids).nx, c.nx);
});

test('syntheticForecast: same value and range text on every grid, two days later at 15:00', () => {
  const now = kstOf(new Date(Date.UTC(2026, 11, 30, 14, 0)));                              // KST 12-30 23:00
  const f40 = syntheticForecast(40, COORDS, now);
  assert.equal(f40.base, null);
  assert.equal(f40.grids.length, 32);
  for (const g of f40.grids) {
    assert.deepEqual(g.h24, { mm: 40, raw: '30.0~50.0mm', at: '2027-01-01T15:00+09:00' });
    assert.deepEqual(g.all, { mm: 40, raw: '30.0~50.0mm', at: '2027-01-01T15:00+09:00', until: '2027-01-01T15:00+09:00' });
  }
  const f60 = syntheticForecast(60, COORDS, now);
  assert.equal(f60.grids[0].h24.raw, '50.0mm 이상');
  assert.deepEqual([f60.grids[0].lat, f60.grids[0].lng], [COORDS[0].lat, COORDS[0].lng]);
  assert.throws(() => syntheticForecast(50, COORDS, now), RangeError);
  assert.throws(() => syntheticForecast(40, null, now), RangeError);
  // Ruling 11: 숫자 40·60만 받는다(문자열 '40'도 거부)
  for (const v of ['40', '60', 40.5, null, undefined, NaN, 0]) assert.throws(() => syntheticForecast(v, COORDS, now), RangeError, String(v));
});

test('actionLevel boundaries', () => {
  const normal = { level: 'normal', label: '평상', budget: null };
  const contact = { level: 'contact', label: '사전 연락 권고', budget: 0.1 };
  const inspect = { level: 'inspect', label: '사전 점검·연락 권고', budget: 0.2 };
  assert.deepEqual(actionLevel(0), normal);
  assert.deepEqual(actionLevel(29.9), normal);
  assert.deepEqual(actionLevel(30), contact);
  assert.deepEqual(actionLevel(49.9), contact);
  assert.deepEqual(actionLevel(50), inspect);
  assert.deepEqual(actionLevel(60), inspect);
  assert.throws(() => actionLevel(NaN), RangeError);
  actionLevel(60).budget = 0.5;                                                              // 돌려준 값을 바꿔도 다음 결과는 그대로
  assert.equal(actionLevel(60).budget, 0.2);
});

// Task 6 rain_rate.json 꼴: { bins: [{ lo, hi, n, k, rate, share2022 }], years, note }. k 1–4는 "1–4"·rate null
const RATE = {
  years: [2020, 2022, 2023, 2024],
  bins: [
    { lo: null, hi: 20, n: 90000, k: 120, rate: 0.0013, share2022: 0.4 },
    { lo: 20, hi: 30, n: 50000, k: 300, rate: 0.006, share2022: 0.7 },
    { lo: 30, hi: 40, n: 30000, k: '1–4', rate: null, share2022: null },
    { lo: 40, hi: 50, n: 20000, k: 500, rate: 0.025, share2022: 0.9 },
    { lo: 50, hi: 60, n: 10000, k: 400, rate: 0.04, share2022: 0.95 },
    { lo: 60, hi: 80, n: 8000, k: 600, rate: 0.075, share2022: 0.97 },
    { lo: 80, hi: null, n: 5000, k: 900, rate: 0.18, share2022: 1 },
  ],
};

// Task 6(Ruling 18): 강도 안내 줄의 연도는 자료의 years로 쓴다 → 결과에 years(사본)를 싣는다. 없으면 null
// 수정 1회차(Ruling 19·20): 비교점 top = 공개 비율이 가장 높은 구간 {bin, rate}, rate_max = 2차 가림 칸의 비율 상한(없으면 null)도 싣는다
test('rateFor: lower bound belongs to the bin, masked bins', () => {
  const years = [2020, 2022, 2023, 2024];
  const top = { bin: '80mm 이상', rate: 0.18 };
  assert.deepEqual(rateFor(40, RATE), { bin: '40–50mm', n: 20000, k: 500, rate: 0.025, share2022: 0.9, masked: false, years, rate_max: null, top });
  assert.equal(rateFor(39.99, RATE).bin, '30–40mm');
  assert.deepEqual(rateFor(35, RATE), { bin: '30–40mm', n: 30000, k: '1–4', rate: null, share2022: null, masked: true, years, rate_max: null, top });
  const r = rateFor(40, RATE);
  r.years.push(2025);                                                                        // 돌려준 값을 바꿔도 자료는 그대로
  assert.deepEqual(RATE.years, years);
  assert.equal(rateFor(40, { bins: RATE.bins }).years, null);
  // 2차 가림 칸(계약 값 "가림")의 상한을 그대로 넘긴다. 비교점은 가린 칸·글자 k·비율 없는 칸에서 고르지 않는다
  const sec = { ...RATE, bins: RATE.bins.map((b) => (b.lo === 50 ? { ...b, k: '가림', rate: null, share2022: null, rate_max: 0.052 } : b)) };
  assert.deepEqual(rateFor(55, sec), { bin: '50–60mm', n: 10000, k: '가림', rate: null, share2022: null, masked: true, years, rate_max: 0.052, top });
  const noTop = { bins: [{ lo: null, hi: null, n: 5, k: '1–4', rate: null, share2022: null }] };
  assert.equal(rateFor(10, noTop).top, null);
  assert.deepEqual(rateFor(10, { bins: [{ lo: null, hi: null, n: 5, k: 3, rate: 0.6, share2022: null }] }).top, null); // 계약 밖 정수 1–4는 비교점이 아니다
  assert.equal(rateFor(5, RATE).bin, '20mm 미만');
  assert.equal(rateFor(80, RATE).bin, '80mm 이상');
  assert.equal(rateFor(120, RATE).rate, 0.18);
  assert.equal(rateFor(40, null), null);
  assert.equal(rateFor(40, { bins: [] }), null);
  assert.equal(rateFor(NaN, RATE), null);
});

// 실제 생성 파일 끝까지(Ruling 20): 30–40mm는 2차 가림 → 비율 없음, 상한 0.000168, 비교점 = 80mm 이상 0.126481
test('rateFor on the generated rain_rate.json: the 30–40 mm bin carries only its upper bound', () => {
  const real = JSON.parse(readFileSync(new URL('../../web/data/rain_rate.json', import.meta.url), 'utf8'));
  const r = rateFor(33.4, real);
  assert.deepEqual(r, { bin: '30–40mm', n: 251150, k: '가림', rate: null, share2022: null, masked: true, years: [2020, 2022, 2023, 2024],
    rate_max: 0.000168, top: { bin: '80mm 이상', rate: 0.126481 } });
  assert.equal(rateFor(39.9, real).rate_max, 0.000168);
  assert.equal(rateFor(45, real).rate_max, null);
});

// 상한 표기는 올림(보이는 값이 참 상한보다 작아지지 않게): 1% 미만 유효숫자 2자리, 1% 이상 소수 1자리
test('ratePct rounds a point value; ratePctMax rounds an upper bound up', () => {
  assert.deepEqual([0.000737, 0.004714, 0.126481, 0.025, 0].map(ratePct), ['0.074', '0.47', '12.6', '2.5', '0']);
  assert.deepEqual([0.000168, 0.000163, 0.00017, 0.12641, 0.126, 0.05, 0].map(ratePctMax), ['0.017', '0.017', '0.017', '12.7', '12.6', '5', '0']);
  for (const x of [0.000168, 0.0001601, 0.0123456, 0.4, 0.9999]) assert.ok(Number(ratePctMax(x)) >= x * 100 - 1e-12, String(x));
});

test('fetchMidterm returns days and fails with a reason', async () => {
  const body = { tmFc: '2026-12-06T18:00+09:00', days: [{ date: '2026-12-11', am: { pop: 30, wf: '흐림' }, pm: { pop: 60, wf: '비' } }], source: '기상청 중기예보(공공데이터포털)' };
  const calls = [];
  const ok = async (u) => { calls.push(String(u)); return jsonRes(body); };
  const mid = await fetchMidterm(ok);
  assert.deepEqual(calls, ['/api/midterm']);
  assert.deepEqual([mid.tmFc, mid.days], [body.tmFc, body.days]);
  await fetchMidterm(ok);
  assert.equal(calls.length, 1);
  await assert.rejects(fetchMidterm(async () => jsonRes({ error: '기상청 응답 시간 초과', code: 'TIMEOUT' }, 502)), (e) => e.reason === '기상청 응답 시간 초과');
  await assert.rejects(fetchMidterm(async () => jsonRes({ tmFc: 'x' })), ForecastError);
});
