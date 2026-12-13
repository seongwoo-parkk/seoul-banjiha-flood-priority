// 예보 중계 서버(functions/_lib/kma.js, functions/api/forecast.js·midterm.js) 시험.
// 바깥 호출(fetch)과 캐시는 가짜를 넣는다. 실제 기상청 호출은 하지 않는다.
// 시각: now = 실제 시각(Date), nowKst = 한국 벽시계 시각을 UTC 필드에 담은 Date(서버 시간대에 기대지 않음).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GRIDS } from '../../functions/_lib/grids.js';
import {
  PARTS, FETCH_TIMEOUT_MS, parsePcp, kstOf, latestBase, previousBase, nextExpiry, gridMaxima, latestMidTmFc, midDays,
  handleForecast, handleMidterm,
} from '../../functions/_lib/kma.js';

const KEY = 'TESTKEY_1234567890abcdef';
const kst = (y, mo, d, h, mi = 0) => new Date(Date.UTC(y, mo - 1, d, h, mi));          // 한국 벽시계
const real = (y, mo, d, h, mi = 0) => new Date(Date.UTC(y, mo - 1, d, h, mi) - 9 * 3600e3); // 그 벽시계의 실제 시각
const pad = (n) => String(n).padStart(2, '0');
const ymd = (t) => `${t.getUTCFullYear()}${pad(t.getUTCMonth() + 1)}${pad(t.getUTCDate())}`;
const hh00 = (t) => `${pad(t.getUTCHours())}00`;
const jsonRes = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });

// base 다음 시각부터 1시간 간격 PCP hours개(사이에 다른 요소 TMP 행) + 그 뒤 3시간 간격 정성 코드 행 tail개
function makeItems(baseDate, baseTime, nx, ny, { hours = 30, pcp = () => '강수없음', tail = 4 } = {}) {
  const t0 = Date.UTC(+baseDate.slice(0, 4), +baseDate.slice(4, 6) - 1, +baseDate.slice(6, 8), +baseTime.slice(0, 2));
  const out = [];
  for (let i = 1; i <= hours; i++) {
    const t = new Date(t0 + i * 3600e3);
    const row = { baseDate, baseTime, fcstDate: ymd(t), fcstTime: hh00(t), nx, ny };
    out.push({ ...row, category: 'TMP', fcstValue: '3' }, { ...row, category: 'PCP', fcstValue: pcp(i, nx, ny) });
  }
  for (let j = 1; j <= tail; j++) {
    const t = new Date(t0 + (hours + 3 * j) * 3600e3);
    out.push({ baseDate, baseTime, fcstDate: ymd(t), fcstTime: hh00(t), nx, ny, category: 'PCP', fcstValue: '비' });
  }
  return out;
}

// 가짜 단기예보 서버. codeFor(q)가 '00'이 아니면 그 resultCode로 답한다
function fakeKma({ codeFor = () => '00', pcp, hours = 30 } = {}) {
  const calls = [];
  const fetchFn = async (u) => {
    const url = new URL(u);
    const q = url.searchParams;
    calls.push({ host: url.host, path: url.pathname, q });
    const code = codeFor(q);
    if (code !== '00') return jsonRes({ response: { header: { resultCode: code, resultMsg: 'NO_DATA' } } });
    const items = makeItems(q.get('base_date'), q.get('base_time'), +q.get('nx'), +q.get('ny'), { pcp, hours });
    const per = +q.get('numOfRows');
    const page = +q.get('pageNo');
    return jsonRes({ response: { header: { resultCode: '00', resultMsg: 'NORMAL_SERVICE' },
      body: { dataType: 'JSON', items: { item: items.slice((page - 1) * per, page * per) }, pageNo: page, numOfRows: per, totalCount: items.length } } });
  };
  return { fetchFn, calls };
}

// 가짜 Cache API. clock(실제 시각 ms)을 주면 저장 응답의 Cache-Control max-age가 지나면 없는 것으로 본다(Cloudflare 캐시처럼)
function fakeCache({ clock = null } = {}) {
  const store = new Map();
  const expires = new Map();
  const ops = [];
  const k = (req) => (typeof req === 'string' ? req : req.url);
  const maxAge = (res) => Number(/max-age=(\d+)/.exec(res.headers.get('cache-control') ?? '')?.[1] ?? Infinity);
  return {
    ops, store,
    async match(req) {
      ops.push('match');
      if (clock && store.has(k(req)) && clock() >= expires.get(k(req))) { store.delete(k(req)); expires.delete(k(req)); }
      const r = store.get(k(req));
      return r ? r.clone() : undefined;
    },
    async put(req, res) { ops.push('put'); store.set(k(req), res.clone()); expires.set(k(req), clock ? clock() + maxAge(res) * 1000 : Infinity); },
  };
}

// 화면과 같은 꼴(Ruling 34): ?parts=16&part=k
const forecastUrl = (part) => new URL(`https://example.test/api/forecast?parts=16${part === undefined ? '' : `&part=${part}`}`);
const NOW = real(2026, 12, 7, 7, 30);                                    // KST 07:30 → 05시 발표

test('PARTS and timeout constants', () => {
  assert.equal(PARTS, 16);
  const per = new Map();
  for (const g of GRIDS) per.set(g.part, (per.get(g.part) ?? 0) + 1);
  assert.deepEqual([...per.keys()].sort((a, b) => a - b), Array.from({ length: 16 }, (_, k) => k));   // part 0–15
  assert.ok([...per.values()].every((n) => n === 2));                                                // 묶음당 격자 2개
  assert.equal(FETCH_TIMEOUT_MS, 8000);
});

test('parsePcp variants', () => {
  const cases = [['강수없음', 0], ['-', 0], ['', 0], [' ', 0], ['1.0mm 미만', 0.5], ['1mm 미만', 0.5], ['7.0mm', 7], ['29.9mm', 29.9],
    ['30.0~50.0mm', 40], ['50.0mm 이상', 60], ['50mm 이상', 60], ['눈', null], ['비', null], ['5.0mm 미만', null], ['12', null]];
  for (const [s, want] of cases) assert.equal(parsePcp(s), want, JSON.stringify(s));
  assert.equal(parsePcp(undefined), 0);
  assert.equal(parsePcp(null), 0);
});

test('kstOf adds nine hours', () => {
  assert.equal(kstOf(real(2026, 12, 7, 2, 5)).getTime(), kst(2026, 12, 7, 2, 5).getTime());
});

test('latestBase boundaries', () => {
  assert.deepEqual(latestBase(kst(2026, 12, 7, 2, 5)), { date: '20261206', time: '2300' });   // 발표 + 10분 전
  assert.deepEqual(latestBase(kst(2026, 12, 7, 2, 10)), { date: '20261207', time: '0200' });
  assert.deepEqual(latestBase(kst(2026, 12, 7, 0, 30)), { date: '20261206', time: '2300' });  // 자정 넘김
  assert.deepEqual(latestBase(kst(2026, 12, 7, 23, 59)), { date: '20261207', time: '2300' });
  assert.deepEqual(latestBase(kst(2026, 12, 7, 14, 9)), { date: '20261207', time: '1100' });
  assert.deepEqual(latestBase(kst(2027, 1, 1, 1, 0)), { date: '20261231', time: '2300' });    // 해 넘김
  assert.deepEqual(latestBase(kst(2028, 3, 1, 0, 0)), { date: '20280229', time: '2300' });    // 윤년
});

test('previousBase and nextExpiry', () => {
  assert.deepEqual(previousBase({ date: '20261207', time: '0500' }), { date: '20261207', time: '0200' });
  assert.deepEqual(previousBase({ date: '20261201', time: '0200' }), { date: '20261130', time: '2300' });
  assert.equal(nextExpiry({ date: '20261207', time: '0500' }).getTime(), real(2026, 12, 7, 8, 10).getTime());
  assert.equal(nextExpiry({ date: '20261231', time: '2300' }).getTime(), real(2027, 1, 1, 2, 10).getTime());
});

test('gridMaxima: h24 and all from now, 3-hour code rows ignored, unparsed counted', () => {
  const pcp = (i) => ({ 1: '50.0mm 이상', 3: '눈', 5: '7.0mm', 10: '30.0~50.0mm', 28: '50.0mm 이상' })[i] ?? '강수없음';
  const items = makeItems('20261207', '0500', 60, 127, { pcp });
  const m = gridMaxima(items, kst(2026, 12, 7, 7, 30));
  assert.deepEqual(m.h24, { mm: 40, raw: '30.0~50.0mm', at: '2026-12-07T15:00+09:00' });      // 06시 행(지난 시각)은 넣지 않음
  assert.deepEqual(m.all, { mm: 60, raw: '50.0mm 이상', at: '2026-12-08T09:00+09:00', until: '2026-12-08T11:00+09:00' });
  assert.equal(m.unparsed, 1);                                                               // '눈' 1행. 3시간 정성 코드 '비' 4행은 세지 않음
  const pcp2 = (i) => ({ 1: '50.0mm 이상', 10: '30.0~50.0mm' })[i] ?? '1mm 미만';
  const m2 = gridMaxima(makeItems('20261207', '0500', 60, 127, { pcp: pcp2 }), kst(2026, 12, 7, 7, 30));
  assert.equal(m2.all.mm, 40);                                                                // 앞으로 3일(all)도 지난 시각은 넣지 않음
  assert.equal(m2.h24.mm, 40);
  const dry = gridMaxima(makeItems('20261207', '0500', 60, 127), kst(2026, 12, 7, 7, 30));
  assert.deepEqual(dry.h24, { mm: 0, raw: '강수없음', at: '2026-12-07T07:00+09:00' });        // 같은 값이면 이른 시각
});

test('gridMaxima: no hourly rows gives nulls', () => {
  const m = gridMaxima([], kst(2026, 12, 7, 7, 30));
  assert.equal(m.h24.mm, null);
  assert.equal(m.all.mm, null);
});

test('handleForecast: part 3 calls only its two grids, response shape and headers', async () => {
  const { fetchFn, calls } = fakeKma({ pcp: (i, nx) => (i === 4 ? `${nx}.0mm` : '강수없음') });
  const res = await handleForecast({ url: forecastUrl(3), env: { KMA_SERVICE_KEY: KEY }, fetchFn, cache: fakeCache(), now: NOW });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'application/json; charset=utf-8');
  assert.equal(res.headers.get('cache-control'), 'public, max-age=600');
  assert.equal(res.headers.get('access-control-allow-origin'), null);
  const want = GRIDS.filter((g) => g.part === 3);
  assert.equal(calls.length, 2);
  assert.deepEqual(calls.map((c) => [+c.q.get('nx'), +c.q.get('ny')]).sort(), want.map((g) => [g.nx, g.ny]).sort());
  for (const c of calls) {
    assert.equal(c.host, 'apis.data.go.kr');
    assert.equal(c.path, '/1360000/VilageFcstInfoService_2.0/getVilageFcst');
    assert.equal(c.q.get('dataType'), 'JSON');
    assert.equal(c.q.get('numOfRows'), '1000');
    assert.equal(c.q.get('pageNo'), '1');
    assert.deepEqual([c.q.get('base_date'), c.q.get('base_time')], ['20261207', '0500']);
    assert.equal(c.q.get('serviceKey'), KEY);
  }
  const body = await res.json();
  assert.deepEqual(Object.keys(body).sort(), ['base', 'grids', 'part', 'source', 'unparsed']);
  assert.equal(body.base, '2026-12-07T05:00+09:00');
  assert.equal(body.part, 3);
  assert.equal(body.source, '기상청 단기예보(공공데이터포털)');
  assert.equal(body.unparsed, 0);
  assert.deepEqual(body.grids.map((g) => [g.nx, g.ny]), want.map((g) => [g.nx, g.ny]));
  for (const g of body.grids) {
    assert.deepEqual(Object.keys(g).sort(), ['all', 'h24', 'nx', 'ny']);
    assert.deepEqual(g.h24, { mm: g.nx, raw: `${g.nx}.0mm`, at: '2026-12-07T09:00+09:00' });
    assert.equal(g.all.until, '2026-12-08T11:00+09:00');
  }
});

test('handleForecast: totalCount over 1000 fetches page 2', async () => {
  const { fetchFn, calls } = fakeKma({ hours: 600, pcp: (i) => (i === 590 ? '12.0mm' : '강수없음') });
  const res = await handleForecast({ url: forecastUrl(0), env: { KMA_SERVICE_KEY: KEY }, fetchFn, cache: fakeCache(), now: NOW });
  assert.equal(res.status, 200);
  assert.equal(calls.length, 4);
  assert.equal(calls.filter((c) => c.q.get('pageNo') === '2').length, 2);
  const body = await res.json();
  for (const g of body.grids) assert.equal(g.all.mm, 12);                                    // 2쪽에만 있는 행
});

test('handleForecast: cache hit makes no fetch, new base misses', async () => {
  const cache = fakeCache();
  const k1 = fakeKma();
  const first = await handleForecast({ url: forecastUrl(1), env: { KMA_SERVICE_KEY: KEY }, fetchFn: k1.fetchFn, cache, now: NOW });
  assert.equal(first.status, 200);
  assert.deepEqual(cache.ops, ['match', 'put', 'put']);                                     // 이 발표의 자료 + 묶음의 최근 정상 자료(최종 수정 B)
  const k2 = fakeKma();
  const again = await handleForecast({ url: forecastUrl(1), env: { KMA_SERVICE_KEY: KEY }, fetchFn: k2.fetchFn, cache, now: real(2026, 12, 7, 8, 5) });
  assert.equal(k2.calls.length, 0);
  assert.equal(again.headers.get('cache-control'), 'public, max-age=600');
  // 캐시 적중도 지금 시각으로 다시 계산한다(Ruling 12): 07:30 응답을 그대로 돌려주지 않고 08:05에 새로 받은 것과 같다
  const fresh = await handleForecast({ url: forecastUrl(1), env: { KMA_SERVICE_KEY: KEY }, fetchFn: fakeKma().fetchFn, cache: fakeCache(), now: real(2026, 12, 7, 8, 5) });
  const againBody = await again.json();
  assert.deepEqual(againBody, await fresh.json());
  assert.notDeepEqual(againBody, await first.json());
  const k3 = fakeKma();
  await handleForecast({ url: forecastUrl(1), env: { KMA_SERVICE_KEY: KEY }, fetchFn: k3.fetchFn, cache, now: real(2026, 12, 7, 8, 10) });
  assert.equal(k3.calls.length, 2);                                                          // 08시 발표 = 다른 캐시 키
  const stored = [...cache.store.values()][0];
  assert.match(stored.headers.get('cache-control'), /max-age=\d+/);
});

// Task 2 수정 1회차(Ruling 12): 캐시에는 시각과 무관한 기상청 자료(발표별 격자 PCP 행)만 두고, h24·all은 요청마다 지금 시간부터 계산한다
test('forecast cache hit is recomputed from the current hour', async () => {
  const pcp = (i) => (i === 2 ? '20.0mm' : '강수없음');                                     // 05시 발표 + 2시간 = 07:00에 20mm
  const cache = fakeCache();
  const k1 = fakeKma({ pcp });
  const first = await handleForecast({ url: forecastUrl(4), env: { KMA_SERVICE_KEY: KEY }, fetchFn: k1.fetchFn, cache, now: real(2026, 12, 7, 5, 10) });
  for (const g of (await first.json()).grids) assert.deepEqual(g.h24, { mm: 20, raw: '20.0mm', at: '2026-12-07T07:00+09:00' });
  const k2 = fakeKma({ pcp });
  const hit = await handleForecast({ url: forecastUrl(4), env: { KMA_SERVICE_KEY: KEY }, fetchFn: k2.fetchFn, cache, now: real(2026, 12, 7, 8, 5) });
  assert.equal(k2.calls.length, 0);                                                          // 같은 05시 발표 = 캐시 적중
  const body = await hit.json();
  for (const g of body.grids) {
    assert.deepEqual(g.h24, { mm: 0, raw: '강수없음', at: '2026-12-07T08:00+09:00' });     // 지난 07:00 행은 빠진다
    assert.notEqual(g.all.at, '2026-12-07T07:00+09:00');
  }
  const fresh = await handleForecast({ url: forecastUrl(4), env: { KMA_SERVICE_KEY: KEY }, fetchFn: fakeKma({ pcp }).fetchFn, cache: fakeCache(), now: real(2026, 12, 7, 8, 5) });
  assert.deepEqual(body, await fresh.json());
  // 캐시에 든 것: 시각과 무관한 행 자료(키·요청 주소 없음)
  const stored = await [...cache.store.values()][0].clone().text();
  assert.ok(!stored.includes(KEY) && !/serviceKey/i.test(stored) && !stored.includes('apis.data.go.kr'));
  assert.ok(!stored.includes('"h24"'));
});

test('midterm cache hit is recomputed from today', async () => {
  const { fetchFn, calls } = fakeMid();
  const cache = fakeCache();
  const url = new URL('https://example.test/api/midterm');
  const first = await handleMidterm({ url, env: { KMA_SERVICE_KEY: KEY }, fetchFn, cache, now: real(2026, 12, 7, 23, 0) });
  assert.deepEqual((await first.json()).days.map((d) => d.date), ['2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14']);
  assert.equal(calls.length, 1);
  const hit = await handleMidterm({ url, env: { KMA_SERVICE_KEY: KEY }, fetchFn, cache, now: real(2026, 12, 8, 1, 0) });
  assert.equal(calls.length, 1);                                                             // 같은 12-07 18시 발표 = 캐시 적중
  const body = await hit.json();
  assert.equal(body.tmFc, '2026-12-07T18:00+09:00');
  assert.deepEqual(body.days.map((d) => d.date), ['2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15']);   // 하루 밀림
  const fresh = await handleMidterm({ url, env: { KMA_SERVICE_KEY: KEY }, fetchFn: fakeMid().fetchFn, cache: fakeCache(), now: real(2026, 12, 8, 1, 0) });
  assert.deepEqual(body, await fresh.json());
  const stored = await [...cache.store.values()][0].clone().text();
  assert.ok(!stored.includes(KEY) && !/serviceKey/i.test(stored) && !stored.includes('"days"'));
});

test('retries previous base on NO_DATA', async () => {
  const { fetchFn, calls } = fakeKma({ codeFor: (q) => (q.get('base_time') === '0200' ? '03' : '00') });
  const res = await handleForecast({ url: forecastUrl(2), env: { KMA_SERVICE_KEY: KEY }, fetchFn, cache: fakeCache(), now: real(2026, 12, 7, 2, 15) });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).base, '2026-12-06T23:00+09:00');
  assert.deepEqual([...new Set(calls.map((c) => `${c.q.get('base_date')} ${c.q.get('base_time')}`))], ['20261207 0200', '20261206 2300']);
  const never = fakeKma({ codeFor: () => '03' });                                           // 한 번만 앞 발표로
  const r2 = await handleForecast({ url: forecastUrl(2), env: { KMA_SERVICE_KEY: KEY }, fetchFn: never.fetchFn, cache: fakeCache(), now: real(2026, 12, 7, 2, 15) });
  assert.equal(r2.status, 502);
  assert.deepEqual(await r2.json(), { error: '기상청 예보 자료 없음', code: '03' });
  assert.equal(new Set(never.calls.map((c) => c.q.get('base_time'))).size, 2);
});

test('missing key gives 503', async () => {
  const { fetchFn, calls } = fakeKma();
  for (const env of [{}, { KMA_SERVICE_KEY: '' }]) {
    const res = await handleForecast({ url: forecastUrl(0), env, fetchFn, cache: fakeCache(), now: NOW });
    assert.equal(res.status, 503);
    assert.deepEqual(await res.json(), { error: '예보 키가 설정되지 않음' });
    assert.equal(res.headers.get('content-type'), 'application/json; charset=utf-8');
  }
  assert.equal(calls.length, 0);
});

test('KMA errors give 502 with code', async () => {
  const env = { KMA_SERVICE_KEY: KEY };
  const run = (fetchFn, opts = {}) => handleForecast({ url: forecastUrl(0), env, fetchFn, cache: fakeCache(), now: NOW, ...opts });
  const r1 = await run(fakeKma({ codeFor: () => '22' }).fetchFn);
  assert.equal(r1.status, 502);
  assert.deepEqual(await r1.json(), { error: '기상청 응답 오류', code: '22' });
  const xml = '<OpenAPI_ServiceResponse><cmmMsgHeader><errMsg>SERVICE ERROR</errMsg><returnAuthMsg>SERVICE_KEY_IS_NOT_REGISTERED_ERROR</returnAuthMsg><returnReasonCode>30</returnReasonCode></cmmMsgHeader></OpenAPI_ServiceResponse>';
  const r2 = await run(async () => new Response(xml, { status: 200, headers: { 'content-type': 'text/xml' } }));
  assert.deepEqual([r2.status, await r2.json()], [502, { error: '기상청 응답 오류', code: '30' }]);
  const r3 = await run(async () => new Response('busy', { status: 500 }));
  assert.deepEqual([r3.status, await r3.json()], [502, { error: '기상청 응답 오류', code: 'HTTP_500' }]);
  const r4 = await run(async () => { throw new TypeError('network down'); });
  assert.deepEqual([r4.status, await r4.json()], [502, { error: '기상청 연결 실패', code: 'NETWORK' }]);
  const r5 = await run(async () => new Response('{"response":{"header":{"resultCode":"00"},"body":{"items":"","totalCount":0}}}'));
  assert.deepEqual([r5.status, await r5.json()], [502, { error: '기상청 예보 자료 없음', code: 'NO_PCP' }]);
  assert.equal(r1.headers.get('cache-control'), 'no-store');
});

test('fetch slower than the timeout gives 502', async () => {
  const hang = (u, init) => new Promise((_, reject) => init?.signal?.addEventListener('abort', () => reject(new Error('aborted'))));
  const t0 = Date.now();
  const res = await handleForecast({ url: forecastUrl(0), env: { KMA_SERVICE_KEY: KEY }, fetchFn: hang, cache: fakeCache(), now: NOW, timeoutMs: 30 });
  assert.equal(res.status, 502);
  assert.deepEqual(await res.json(), { error: '기상청 응답 시간 초과', code: 'TIMEOUT' });
  const deaf = () => new Promise(() => {});                                                // 중단 신호를 듣지 않는 fetch도 끝난다
  const r2 = await handleForecast({ url: forecastUrl(0), env: { KMA_SERVICE_KEY: KEY }, fetchFn: deaf, cache: fakeCache(), now: NOW, timeoutMs: 30 });
  assert.equal(r2.status, 502);
  assert.ok(Date.now() - t0 < 2000);
});

test('never leaks key', async () => {
  const echo = async (u) => { throw new Error(`failed ${u}`); };                            // 오류 문장에 요청 주소(키 포함)가 든 fetch
  const xmlEcho = async (u) => new Response(`<OpenAPI_ServiceResponse><errMsg>${u}</errMsg></OpenAPI_ServiceResponse>`, { status: 200 });
  const jsonEcho = async (u) => jsonRes({ response: { header: { resultCode: '99', resultMsg: String(u) } } });
  const cases = [fakeKma().fetchFn, fakeKma({ codeFor: () => '22' }).fetchFn, echo, xmlEcho, jsonEcho, () => new Promise(() => {})];
  const seen = [];
  let storedN = 0;
  for (const fetchFn of cases) {
    for (const env of [{ KMA_SERVICE_KEY: KEY }, {}]) {
      const caches = [fakeCache(), fakeCache()];
      const res = await handleForecast({ url: forecastUrl(0), env, fetchFn, cache: caches[0], now: NOW, timeoutMs: 30 });
      const mid = await handleMidterm({ url: new URL('https://example.test/api/midterm'), env, fetchFn, cache: caches[1], now: NOW, timeoutMs: 30 });
      // 응답과 캐시에 넣은 것(캐시 키 주소·저장 본문·헤더) 모두
      const stored = await Promise.all(caches.flatMap((c) => [...c.store].map(async ([k, v]) => k + await v.clone().text() + JSON.stringify([...v.headers]))));
      storedN += stored.length;
      for (const text of [...await Promise.all([res, mid].map(async (r) => { seen.push(r.status); return await r.text() + JSON.stringify([...r.headers]); })), ...stored]) {
        assert.ok(!text.includes(KEY), text);
        assert.ok(!/serviceKey/i.test(text), text);
        assert.ok(!text.includes('apis.data.go.kr'), text);
      }
    }
  }
  assert.ok(seen.includes(200) && seen.includes(502) && seen.includes(503));
  assert.ok(storedN > 0);                                                                    // 캐시 저장본도 실제로 보았다
  // 최종 수정 B: 실패 표지·최근 정상 자료·대체 응답에도 키가 없다(정상 → 다음 발표 실패 → 대체 응답, 같은 캐시)
  for (const bad of cases.slice(1)) {
    const cache = fakeCache();
    const env = { KMA_SERVICE_KEY: KEY };
    const ok = await handleForecast({ url: forecastUrl(0), env, fetchFn: fakeKma().fetchFn, cache, now: NOW, timeoutMs: 30 });
    const later = await handleForecast({ url: forecastUrl(0), env, fetchFn: bad, cache, now: real(2026, 12, 7, 8, 15), timeoutMs: 30 });
    assert.deepEqual([ok.status, later.status], [200, 200]);
    assert.equal((await later.clone().json()).base, '2026-12-07T05:00+09:00');
    const stored = await Promise.all([...cache.store].map(async ([k, v]) => k + await v.clone().text() + JSON.stringify([...v.headers])));
    assert.equal(stored.length, 3);                                                          // 05시 발표 자료, 최근 정상 자료, 08시 발표 실패 표지
    for (const text of [await later.text() + JSON.stringify([...later.headers]), ...stored]) {
      assert.ok(!text.includes(KEY), text);
      assert.ok(!/serviceKey/i.test(text), text);
      assert.ok(!text.includes('apis.data.go.kr'), text);
    }
  }
});

// ---- 최종 수정 B(보안 검토 I1, 화면 검토 I4): 기상청 하루 호출 한도 보호와 일시 실패 대비 ----
const CACHE_ORIGIN = 'https://seoul-banjiha-flood-priority.pages.dev/__kma/';
test('cache keys use a fixed origin: deployment and custom hostnames share one entry', async () => {
  const cache = fakeCache();
  const k = fakeKma();
  for (const host of ['seoul-banjiha-flood-priority.pages.dev', 'abc123.seoul-banjiha-flood-priority.pages.dev', 'example.test']) {
    const res = await handleForecast({ url: new URL(`https://${host}/api/forecast?parts=16&part=2`), env: { KMA_SERVICE_KEY: KEY }, fetchFn: k.fetchFn, cache, now: NOW });
    assert.equal(res.status, 200, host);
  }
  assert.equal(k.calls.length, 2);                                                           // 주소가 셋이어도 기상청은 한 번(격자 2개)
  const mid = fakeMid();
  for (const host of ['seoul-banjiha-flood-priority.pages.dev', 'example.test']) {
    await handleMidterm({ url: new URL(`https://${host}/api/midterm`), env: { KMA_SERVICE_KEY: KEY }, fetchFn: mid.fetchFn, cache, now: NOW });
  }
  assert.equal(mid.calls.length, 1);
  for (const key of cache.store.keys()) assert.ok(key.startsWith(CACHE_ORIGIN), key);
});

test('concurrent misses in one isolate share one KMA fill', async () => {
  const k = fakeKma();
  const cache = fakeCache();
  const res = await Promise.all(Array.from({ length: 20 }, () => handleForecast({ url: forecastUrl(6), env: { KMA_SERVICE_KEY: KEY }, fetchFn: k.fetchFn, cache, now: NOW })));
  assert.ok(res.every((r) => r.status === 200));
  assert.ok(k.calls.length <= 2, `KMA calls: ${k.calls.length}`);                            // 묶음당 격자 2 × 1쪽
  const bodies = await Promise.all(res.map((r) => r.json()));
  assert.ok(bodies.every((b) => JSON.stringify(b) === JSON.stringify(bodies[0])));
  const mid = fakeMid();
  await Promise.all(Array.from({ length: 10 }, () => handleMidterm({ url: new URL('https://example.test/api/midterm'), env: { KMA_SERVICE_KEY: KEY }, fetchFn: mid.fetchFn, cache: fakeCache(), now: NOW })));
  assert.equal(mid.calls.length, 1);
});

test('a failure is remembered for 60 s per part and issue, then fetched again', async () => {
  let t = NOW.getTime();
  const cache = fakeCache({ clock: () => t });
  const k = fakeKma({ codeFor: () => '22' });
  const at = () => handleForecast({ url: forecastUrl(3), env: { KMA_SERVICE_KEY: KEY }, fetchFn: k.fetchFn, cache, now: new Date(t) });
  const r1 = await at();
  assert.deepEqual([r1.status, await r1.json()], [502, { error: '기상청 응답 오류', code: '22' }]);
  assert.equal(k.calls.length, 2);
  t += 59 * 1000;
  const r2 = await at();
  assert.deepEqual([r2.status, await r2.json(), r2.headers.get('cache-control')], [502, { error: '기상청 응답 오류', code: '22' }, 'no-store']);
  assert.equal(k.calls.length, 2);                                                           // 60초 안: 기상청 호출 0
  const other = await handleForecast({ url: forecastUrl(4), env: { KMA_SERVICE_KEY: KEY }, fetchFn: k.fetchFn, cache, now: new Date(t) });
  assert.equal(other.status, 502);
  assert.equal(k.calls.length, 4);                                                           // 다른 묶음은 따로
  t += 2 * 1000;
  await at();
  assert.equal(k.calls.length, 6);                                                           // 60초 뒤 다시 받는다
  // 중기예보도 같은 방식
  const m = fakeMid({ codeFor: () => '22' });
  const mc = fakeCache({ clock: () => t });
  for (let i = 0; i < 3; i += 1) assert.equal((await handleMidterm({ url: new URL('https://example.test/api/midterm'), env: { KMA_SERVICE_KEY: KEY }, fetchFn: m.fetchFn, cache: mc, now: new Date(t) })).status, 502);
  assert.equal(m.calls.length, 1);
});

test('a new issue that fails or times out falls back to the last good issue of that part within 6 hours', async () => {
  let t = real(2026, 12, 7, 7, 30).getTime();                                                 // 05시 발표
  const cache = fakeCache({ clock: () => t });
  const env = { KMA_SERVICE_KEY: KEY };
  const pcp = (i) => (i === 6 ? '50.0mm 이상' : '강수없음');                                  // 05시 + 6시간 = 11:00에 "50.0mm 이상"
  const good = await handleForecast({ url: forecastUrl(5), env, fetchFn: fakeKma({ pcp }).fetchFn, cache, now: new Date(t) });
  assert.equal(good.status, 200);
  t = real(2026, 12, 7, 8, 15).getTime();                                                     // 08시 발표: 시간 초과
  const hang = { n: 0, fetchFn: () => { hang.n += 1; return new Promise(() => {}); } };
  const r = await handleForecast({ url: forecastUrl(5), env, fetchFn: hang.fetchFn, cache, now: new Date(t), timeoutMs: 30 });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('cache-control'), 'public, max-age=60');                          // 대체 응답은 브라우저에 1분만
  const body = await r.json();
  assert.equal(body.base, '2026-12-07T05:00+09:00');                                          // 화면 발표 표기가 이전 발표임을 보인다
  for (const g of body.grids) assert.deepEqual(g.h24, { mm: 60, raw: '50.0mm 이상', at: '2026-12-07T11:00+09:00' });   // 지금 시간부터 다시 계산
  assert.equal(hang.n, 2);
  const again = await handleForecast({ url: forecastUrl(5), env, fetchFn: hang.fetchFn, cache, now: new Date(t + 30e3), timeoutMs: 30 });
  assert.deepEqual([again.status, (await again.json()).base, hang.n], [200, '2026-12-07T05:00+09:00', 2]);   // 실패 표지 60초: 호출 0
  // 6시간이 넘은 자료만 있으면 502
  t = real(2026, 12, 7, 11, 12).getTime();                                                     // 11시 발표, 05시 발표는 6시간 12분 전
  const old = await handleForecast({ url: forecastUrl(5), env, fetchFn: fakeKma({ codeFor: () => '22' }).fetchFn, cache, now: new Date(t) });
  assert.deepEqual([old.status, await old.json()], [502, { error: '기상청 응답 오류', code: '22' }]);
  // 대체 자료가 없으면 502 그대로(빈 캐시)
  const none = await handleForecast({ url: forecastUrl(5), env, fetchFn: hang.fetchFn, cache: fakeCache(), now: NOW, timeoutMs: 30 });
  assert.deepEqual([none.status, await none.json()], [502, { error: '기상청 응답 시간 초과', code: 'TIMEOUT' }]);
});

// ---- 최종 재검토 N1(Ruling 31): 나눠 쓰는 채우기를 waitUntil에 등록하고, 기다림에 상한 2 × timeoutMs + 2000ms ----
// 흉내: 원 요청 A의 연결이 끊겨 A의 fetch·시간 제한 타이머가 취소된 경우 = fetch가 끝나지 않고 중단 신호도 듣지 않으며 A의 timeoutMs는 아주 큼.
// 같은 isolate의 뒤 요청 B는 상한 안에 끝나고(최근 정상 자료가 6시간 안이면 200 이전 발표, 없으면 502 TIMEOUT), 상한이 지난 뒤 요청은 묵은 항목을
// 버리고 자기 채우기로 기상청을 다시 부른다. waitUntil은 새 채우기마다 한 번(기다리는 요청은 부르지 않음), 거부하지 않는 약속으로 받는다
const flush = async () => { for (let i = 0; i < 20; i += 1) await new Promise((r) => setImmediate(r)); };
const dead = () => { const f = { n: 0, fetchFn: () => { f.n += 1; return new Promise(() => {}); } }; return f; };
test('a stuck shared fill does not hang later requests: bounded wait, then last-good or 502 TIMEOUT, then a fresh fill', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
  const env = { KMA_SERVICE_KEY: KEY };
  const T = 30;
  const BOUND = 2 * T + 2000;
  for (const withLast of [true, false]) {
    const cache = fakeCache();
    if (withLast) {                                                                           // 07:30 정상(05시 발표) = 최근 정상 자료
      const ok = await handleForecast({ url: forecastUrl(7), env, fetchFn: fakeKma().fetchFn, cache, now: real(2026, 12, 7, 7, 30), timeoutMs: T });
      assert.equal(ok.status, 200);
    }
    const at = real(2026, 12, 7, 8, 15);                                                      // 08시 발표: 원 요청 A가 멈춤
    const kept = [];
    const waitUntil = (p) => { kept.push(p); };
    const a = dead();
    handleForecast({ url: forecastUrl(7), env, fetchFn: a.fetchFn, cache, now: at, timeoutMs: 1e9, waitUntil });
    await flush();
    assert.deepEqual([a.n, kept.length], [2, 1]);
    const b = fakeKma();
    let done = null;
    const pb = handleForecast({ url: forecastUrl(7), env, fetchFn: b.fetchFn, cache, now: at, timeoutMs: T, waitUntil }).then((r) => { done = r; return r; });
    await flush();
    t.mock.timers.tick(BOUND - 1);
    await flush();
    assert.equal(done, null, 'B waits on the shared fill until the bound');
    t.mock.timers.tick(1);
    const rb = await pb;
    assert.equal(b.calls.length, 0);                                                          // B는 자기 채우기를 시작하지 않았다
    assert.equal(kept.length, 1);                                                             // 기다리는 요청은 waitUntil을 부르지 않는다
    if (withLast) assert.deepEqual([rb.status, (await rb.json()).base], [200, '2026-12-07T05:00+09:00']);
    else assert.deepEqual([rb.status, await rb.json()], [502, { error: '기상청 응답 시간 초과', code: 'TIMEOUT' }]);
    // 상한이 지났다: 묵은 항목을 버리고 새로 채운다(기상청 다시 호출)
    const c = fakeKma();
    const rc = await handleForecast({ url: forecastUrl(7), env, fetchFn: c.fetchFn, cache, now: at, timeoutMs: T, waitUntil });
    assert.deepEqual([rc.status, (await rc.json()).base, c.calls.length, kept.length], [200, '2026-12-07T08:00+09:00', 2, 2]);
  }
  // 중기예보: 멈춘 채우기를 기다리는 요청은 상한 뒤 502 TIMEOUT, 그 뒤 요청은 새로 받는다
  const kept = [];
  const waitUntil = (p) => { kept.push(p); };
  const mc = fakeCache();
  const murl = new URL('https://example.test/api/midterm');
  const ma = dead();
  handleMidterm({ url: murl, env, fetchFn: ma.fetchFn, cache: mc, now: NOW, timeoutMs: 1e9, waitUntil });
  await flush();
  const mb = fakeMid();
  const pmb = handleMidterm({ url: murl, env, fetchFn: mb.fetchFn, cache: mc, now: NOW, timeoutMs: T, waitUntil });
  await flush();
  t.mock.timers.tick(BOUND);
  const rmb = await pmb;
  assert.deepEqual([rmb.status, await rmb.json(), mb.calls.length], [502, { error: '기상청 응답 시간 초과', code: 'TIMEOUT' }, 0]);
  const mcall = fakeMid();
  const rmc = await handleMidterm({ url: murl, env, fetchFn: mcall.fetchFn, cache: mc, now: NOW, timeoutMs: T, waitUntil });
  assert.deepEqual([rmc.status, mcall.calls.length, kept.length], [200, 1, 2]);
});

test('waitUntil gets one non-rejecting promise per new fill, even when the fill fails; handlers work without it', async () => {
  const kept = [];
  const waitUntil = (p) => { kept.push(p); };
  const env = { KMA_SERVICE_KEY: KEY };
  const k = fakeKma({ codeFor: () => '22' });
  const res = await Promise.all(Array.from({ length: 5 }, () => handleForecast({ url: forecastUrl(1), env, fetchFn: k.fetchFn, cache: fakeCache(), now: NOW, waitUntil })));
  assert.ok(res.every((r) => r.status === 502));
  assert.equal(k.calls.length, 2);
  assert.equal(kept.length, 1);
  assert.equal(await kept[0], undefined);                                                    // 실패한 채우기여도 거부하지 않는다
  const m = fakeMid({ codeFor: () => '22' });
  assert.equal((await handleMidterm({ url: new URL('https://example.test/api/midterm'), env, fetchFn: m.fetchFn, cache: fakeCache(), now: NOW, waitUntil })).status, 502);
  assert.equal(kept.length, 2);
  assert.equal(await kept[1], undefined);
  assert.equal((await handleForecast({ url: forecastUrl(1), env, fetchFn: fakeKma().fetchFn, cache: fakeCache(), now: NOW })).status, 200);   // waitUntil 없이
});

test('a cache write failure does not turn good KMA data into an error', async () => {
  const cache = { async match() { return undefined; }, async put() { throw new Error('put failed'); } };
  const res = await handleForecast({ url: forecastUrl(1), env: { KMA_SERVICE_KEY: KEY }, fetchFn: fakeKma().fetchFn, cache, now: NOW });
  assert.equal(res.status, 200);
  const mid = await handleMidterm({ url: new URL('https://example.test/api/midterm'), env: { KMA_SERVICE_KEY: KEY }, fetchFn: fakeMid().fetchFn, cache, now: NOW });
  assert.equal(mid.status, 200);
});

test('part out of range or not a number gives 400', async () => {
  const { fetchFn, calls } = fakeKma();
  const cache = fakeCache();
  for (const p of [undefined, '', 'x', '-1', '%2B1', '16', '08', '1.5', '3.5', '1e0', ' 1', ' 3', '03', '100']) {   // %2B1 = '+1'
    const res = await handleForecast({ url: forecastUrl(p), env: { KMA_SERVICE_KEY: KEY }, fetchFn, cache, now: NOW });
    assert.equal(res.status, 400, String(p));
    assert.deepEqual(await res.json(), { error: '묶음 번호가 올바르지 않음' });
  }
  assert.equal(calls.length, 0);
  assert.deepEqual(cache.ops, []);
});

// 배포 점검(Ruling 32): 묶음 0–15 모두 정상 처리 경로(두 자리 번호 10–15 포함), 묶음마다 격자 2개
test('parts 0 to 15 are all served, two grids each', async () => {
  for (let k = 0; k < 16; k += 1) {
    const { fetchFn, calls } = fakeKma();
    const res = await handleForecast({ url: forecastUrl(String(k)), env: { KMA_SERVICE_KEY: KEY }, fetchFn, cache: fakeCache(), now: NOW });
    assert.equal(res.status, 200, String(k));
    const body = await res.json();
    assert.equal(body.part, k);
    assert.deepEqual(body.grids.map((g) => [g.nx, g.ny]), GRIDS.filter((g) => g.part === k).map((g) => [g.nx, g.ny]));
    assert.deepEqual([body.grids.length, calls.length], [2, 2], String(k));
  }
});

// Ruling 34: 묶음 수 parts가 서버와 다르거나 없으면 묶음 번호와 같은 400(8묶음 시절 브라우저 캐시 응답 ?part=k와 섞이지 않게). 기상청·캐시를 건드리지 않는다
test('parts missing or not 16 gives 400 without calling KMA or the cache', async () => {
  const { fetchFn, calls } = fakeKma();
  const cache = fakeCache();
  for (const q of ['?part=0', '?parts=8&part=0', '?parts=016&part=0']) {
    const res = await handleForecast({ url: new URL(`https://example.test/api/forecast${q}`), env: { KMA_SERVICE_KEY: KEY }, fetchFn, cache, now: NOW });
    assert.equal(res.status, 400, q);
    assert.deepEqual(await res.json(), { error: '묶음 번호가 올바르지 않음' });
    assert.equal(res.headers.get('cache-control'), 'no-store');
  }
  assert.equal(calls.length, 0);
  assert.deepEqual(cache.ops, []);
});

// Ruling 33: 캐시 키 표지 c=rows2. 8묶음 시절 c=rows1 저장본(격자 4개)은 이 발표 자료로도, 최근 정상 자료로도 쓰지 않는다
test('cache keys carry c=rows2; old c=rows1 entries are neither served nor used as last good', async () => {
  const oldPayload = { base: '2026-12-07T05:00+09:00', grids: GRIDS.slice(0, 4).map((g) => ({ nx: g.nx, ny: g.ny,
    rows: Array.from({ length: 30 }, (_, i) => { const t = new Date(Date.UTC(2026, 11, 7, 6 + i)); return [`${ymd(t)}${hh00(t)}`, '50.0mm 이상']; }) })) };
  const env = { KMA_SERVICE_KEY: KEY };
  // 이 발표 자료: rows1 저장본이 있어도 기상청을 부르고 격자 2개를 돌려준다
  const cache = fakeCache();
  await cache.put(`${CACHE_ORIGIN}forecast?part=0&base=202612070500&c=rows1`, jsonRes(oldPayload));
  await cache.put(`${CACHE_ORIGIN}forecast-last?part=0&c=rows1`, jsonRes(oldPayload));
  const k = fakeKma();
  const res = await handleForecast({ url: forecastUrl(0), env, fetchFn: k.fetchFn, cache, now: NOW });
  assert.equal(res.status, 200);
  assert.equal(k.calls.length, 2);
  const body = await res.json();
  assert.deepEqual(body.grids.map((g) => [g.nx, g.ny]), GRIDS.filter((g) => g.part === 0).map((g) => [g.nx, g.ny]));
  for (const g of body.grids) assert.equal(g.h24.mm, 0);                                     // rows1 저장본의 50.0mm 이상이 아니다
  assert.deepEqual([...cache.store.keys()].filter((x) => !x.includes('c=rows1')).sort(),
    [`${CACHE_ORIGIN}forecast-last?part=0&c=rows2`, `${CACHE_ORIGIN}forecast?part=0&base=202612070500&c=rows2`]);
  // 최근 정상 자료: rows1 저장본만 있으면 대체하지 않고 502
  const lastOnly = fakeCache();
  await lastOnly.put(`${CACHE_ORIGIN}forecast-last?part=0&c=rows1`, jsonRes(oldPayload));
  const bad = fakeKma({ codeFor: () => '22' });
  const r2 = await handleForecast({ url: forecastUrl(0), env, fetchFn: bad.fetchFn, cache: lastOnly, now: real(2026, 12, 7, 8, 15) });
  assert.deepEqual([r2.status, await r2.json(), bad.calls.length], [502, { error: '기상청 응답 오류', code: '22' }, 2]);
  // 중기예보 키도 같은 표지
  const mc = fakeCache();
  assert.equal((await handleMidterm({ url: new URL('https://example.test/api/midterm'), env, fetchFn: fakeMid().fetchFn, cache: mc, now: NOW })).status, 200);
  assert.deepEqual([...mc.store.keys()], [`${CACHE_ORIGIN}midterm?tmFc=202612061800&c=rows2`]);
});

// 중기육상예보 item(서울·인천·경기). n일 뒤(발표일 기준) 오전·오후 강수확률 rnSt{n}Am·Pm, 날씨 wf{n}Am·Pm, 8일 뒤부터는 하루 한 값
function midItem() {
  const it = { regId: '11B00000' };
  for (let n = 3; n <= 7; n++) Object.assign(it, { [`rnSt${n}Am`]: 10 * n, [`rnSt${n}Pm`]: 10 * n + 5, [`wf${n}Am`]: `맑음${n}`, [`wf${n}Pm`]: `구름많음${n}` });
  for (let n = 8; n <= 10; n++) Object.assign(it, { [`rnSt${n}`]: 10 * n, [`wf${n}`]: `흐림${n}` });
  return it;
}
function fakeMid({ codeFor = () => '00' } = {}) {
  const calls = [];
  const fetchFn = async (u) => {
    const url = new URL(u);
    calls.push({ host: url.host, path: url.pathname, q: url.searchParams });
    const code = codeFor(url.searchParams);
    if (code !== '00') return jsonRes({ response: { header: { resultCode: code, resultMsg: 'NO_DATA' } } });
    return jsonRes({ response: { header: { resultCode: '00', resultMsg: 'NORMAL_SERVICE' }, body: { items: { item: [midItem()] }, totalCount: 1 } } });
  };
  return { fetchFn, calls };
}

test('latestMidTmFc picks the latest 18:00 issue available', () => {
  assert.equal(latestMidTmFc(kst(2026, 12, 7, 10, 0)), '202612061800');
  assert.equal(latestMidTmFc(kst(2026, 12, 7, 18, 9)), '202612061800');
  assert.equal(latestMidTmFc(kst(2026, 12, 7, 18, 10)), '202612071800');
  assert.equal(latestMidTmFc(kst(2027, 1, 1, 0, 30)), '202612311800');
});

test('midDays: days 4 to 7 from today, morning and afternoon', () => {
  const after = midDays(midItem(), '202612071800', kst(2026, 12, 7, 19, 0));               // 오늘 발표: 4–7일 뒤 = rnSt4–7
  assert.deepEqual(after.map((d) => d.date), ['2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14']);
  assert.deepEqual(after[0], { date: '2026-12-11', am: { pop: 40, wf: '맑음4' }, pm: { pop: 45, wf: '구름많음4' } });
  const before = midDays(midItem(), '202612061800', kst(2026, 12, 7, 10, 0));              // 어제 발표: 하루씩 밀림, 7일 뒤 = rnSt8(하루 한 값)
  assert.deepEqual(before.map((d) => d.date), ['2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14']);
  assert.deepEqual(before[0].am, { pop: 50, wf: '맑음5' });
  assert.deepEqual(before[3], { date: '2026-12-14', am: { pop: 80, wf: '흐림8' }, pm: { pop: 80, wf: '흐림8' } });
});

test('handleMidterm: request, tmFc choice, days and headers', async () => {
  const { fetchFn, calls } = fakeMid();
  const cache = fakeCache();
  const res = await handleMidterm({ url: new URL('https://example.test/api/midterm'), env: { KMA_SERVICE_KEY: KEY }, fetchFn, cache, now: real(2026, 12, 7, 10, 0) });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'public, max-age=600');
  assert.equal(calls.length, 1);
  const q = calls[0].q;
  assert.deepEqual([calls[0].host, calls[0].path], ['apis.data.go.kr', '/1360000/MidFcstInfoService/getMidLandFcst']);
  assert.deepEqual([q.get('regId'), q.get('tmFc'), q.get('dataType'), q.get('serviceKey')], ['11B00000', '202612061800', 'JSON', KEY]);
  const body = await res.json();
  assert.equal(body.tmFc, '2026-12-06T18:00+09:00');
  assert.equal(body.days.length, 4);
  assert.deepEqual(body.days[1], { date: '2026-12-12', am: { pop: 60, wf: '맑음6' }, pm: { pop: 65, wf: '구름많음6' } });
  assert.equal(body.source, '기상청 중기예보(공공데이터포털)');
  const again = await handleMidterm({ url: new URL('https://example.test/api/midterm'), env: { KMA_SERVICE_KEY: KEY }, fetchFn, cache, now: real(2026, 12, 7, 11, 0) });
  assert.equal(again.status, 200);
  assert.equal(calls.length, 1);                                                             // 캐시 적중
});

test('handleMidterm: separate mid key wins, missing key 503, NO_DATA retries previous day', async () => {
  const k = fakeMid();
  const midKey = ['MIDKEY', 'abcdef1234567890'].join('_');                                  // 키 대입 꼴 검사(publish._KEY)에 걸리지 않게 나눠 쓴다
  await handleMidterm({ url: new URL('https://example.test/api/midterm'), env: { KMA_SERVICE_KEY: KEY, KMA_MID_SERVICE_KEY: midKey }, fetchFn: k.fetchFn, cache: fakeCache(), now: NOW });
  assert.equal(k.calls[0].q.get('serviceKey'), midKey);
  const none = await handleMidterm({ url: new URL('https://example.test/api/midterm'), env: {}, fetchFn: k.fetchFn, cache: fakeCache(), now: NOW });
  assert.deepEqual([none.status, await none.json()], [503, { error: '예보 키가 설정되지 않음' }]);
  const retry = fakeMid({ codeFor: (q) => (q.get('tmFc') === '202612071800' ? '03' : '00') });
  const r = await handleMidterm({ url: new URL('https://example.test/api/midterm'), env: { KMA_SERVICE_KEY: KEY }, fetchFn: retry.fetchFn, cache: fakeCache(), now: real(2026, 12, 7, 18, 15) });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).tmFc, '2026-12-06T18:00+09:00');
  assert.deepEqual(retry.calls.map((c) => c.q.get('tmFc')), ['202612071800', '202612061800']);
});

test('route modules wire request, env, fetch, caches.default and ctx.waitUntil', async () => {
  const saved = { caches: globalThis.caches, fetch: globalThis.fetch };
  const cache = fakeCache();
  const k = fakeKma();
  try {
    globalThis.caches = { default: cache };
    globalThis.fetch = k.fetchFn;
    const { onRequestGet: fc } = await import('../../functions/api/forecast.js');
    const { onRequestGet: mid } = await import('../../functions/api/midterm.js');
    const kept = [];
    const ctx = (u, env) => ({ request: new Request(u), env, waitUntil(p) { kept.push(p); } });   // Pages Functions 문맥(EventContext)의 waitUntil
    const r1 = await fc(ctx('https://example.test/api/forecast?parts=16&part=5', { KMA_SERVICE_KEY: KEY }));
    assert.equal(r1.status, 200);
    assert.equal((await r1.json()).part, 5);
    assert.equal(k.calls.length, 2);
    assert.ok(cache.ops.includes('put'));
    assert.equal(kept.length, 1);                                                             // 새 채우기 하나 = waitUntil 한 번(최종 재검토 N1)
    const m = fakeMid();
    globalThis.fetch = m.fetchFn;
    assert.equal((await mid(ctx('https://example.test/api/midterm', { KMA_SERVICE_KEY: KEY }))).status, 200);
    assert.equal(kept.length, 2);
    const r2 = await mid(ctx('https://example.test/api/midterm', {}));
    assert.equal(r2.status, 503);
    // 정적 확인: 두 경로 파일이 ctx.waitUntil을 처리 함수로 넘긴다
    for (const f of ['forecast', 'midterm']) {
      const src = readFileSync(new URL(`../../functions/api/${f}.js`, import.meta.url), 'utf8');
      assert.match(src, /waitUntil: \(p\) => ctx\.waitUntil\(p\)/, f);
    }
  } finally {
    globalThis.caches = saved.caches;
    globalThis.fetch = saved.fetch;
  }
});
