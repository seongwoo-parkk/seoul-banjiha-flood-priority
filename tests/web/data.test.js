// 자료 적재(data.js) 시험.
// checkMeta(계약 주판·levels·합성 표지)와 loadCore(첫 화면 파일 적재, 구별 칸 캐시)를 본다.
// loadCore는 fetch를 fixture 파일 읽기로 바꿔 실제 계약 fixture(tests/fixtures/web_data/)로 돌린다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { checkMeta, loadCore } from '../../web/js/data.js';

const FIXTURE = new URL('../fixtures/web_data/', import.meta.url);
const VALID_META = JSON.parse(readFileSync(new URL('meta.json', FIXTURE), 'utf8')); // Task 2 fixture(합성, 계약 1.1)

// 계획 Task 18 Step 1의 시험(그대로)
test('contract major mismatch is an error', () => assert.match(checkMeta({ contract: '2.0', levels: [] }).errors.join(), /contract/));
test('synthetic is a warning only', () => { const r = checkMeta({ ...VALID_META, synthetic: true }); assert.deepEqual(r.errors, []); assert.match(r.warnings.join(), /synthetic/); });
test('missing levels is an error', () => assert.match(checkMeta({ contract: '1.0' }).errors.join(), /levels/));

// 추가 시험: checkMeta 경계
test('real (non-synthetic) meta has no errors or warnings', () => {
  assert.deepEqual(checkMeta({ ...VALID_META, synthetic: false }), { errors: [], warnings: [] });
});
test('any 1.x contract passes, other or missing contracts fail', () => {
  for (const c of ['1.0', '1.1', '1.12']) assert.deepEqual(checkMeta({ ...VALID_META, contract: c }).errors, [], c);
  for (const c of ['2.0', '0.9', '10.1', '1', 1.1, undefined]) assert.match(checkMeta({ ...VALID_META, contract: c }).errors.join(), /contract/, String(c));
});
test('levels other than the 23 contract levels are an error', () => {
  assert.match(checkMeta({ ...VALID_META, levels: [10, 20, 30] }).errors.join(), /levels/);
  assert.match(checkMeta({ ...VALID_META, levels: VALID_META.levels.map((v) => v + 1) }).errors.join(), /levels/);
});
test('meta that is not an object is an error, not a throw', () => {
  for (const m of [null, undefined, 'x', []]) assert.ok(checkMeta(m).errors.length > 0);
});

// fetch를 fixture 읽기로 바꾼다. base '/fx/' 아래 경로를 fixture 폴더의 같은 파일로 읽는다.
// missing의 파일은 404, status[파일]은 그 상태 코드로 답하고, fail의 파일은 fetch 자체가 거부된다(네트워크 오류).
function stubFetch(t, { missing = [], status = {}, fail = [] } = {}) {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    const rel = String(url).replace(/^\/fx\//, '');
    calls.push(rel);
    if (fail.includes(rel)) throw new TypeError('fetch failed');
    if (missing.includes(rel)) return new Response('not found', { status: 404 });
    if (Object.hasOwn(status, rel)) return new Response('error', { status: status[rel] });
    return new Response(await readFile(new URL(rel, FIXTURE)));
  });
  return calls;
}

test('loadCore builds the context from the fixture', async (t) => {
  const calls = stubFetch(t);
  const ctx = await loadCore('/fx/');
  assert.equal(ctx.meta.contract, '1.1');
  assert.ok(ctx.dongs instanceof Map);
  assert.deepEqual([...ctx.dongs.keys()], ['1138000001', '1138000002', '1138000003', '1141000001', '1141000002', '1141000003']);
  assert.equal(ctx.dongs.get('1141000002').dong, '가상5동');
  assert.ok(ctx.geoCodes instanceof Set);
  assert.equal(ctx.geoCodes.size, 6);
  assert.equal(ctx.geo.features.length, 6);
  assert.equal(ctx.gu.features.length, 2);
  assert.equal(ctx.records.seoul['2025'], 40);
  assert.equal(ctx.story.facts.forecast9_n_dong, 3);
  assert.equal(ctx.indicators.cards.length, 2);
  assert.deepEqual(calls.sort(), ['dong.geojson', 'dong_table.json', 'gu.geojson', 'indicators.json', 'meta.json', 'records.json', 'story.json']);
});

test('loadCells fetches each gu once and caches it', async (t) => {
  const calls = stubFetch(t);
  const ctx = await loadCore('/fx/');
  const a = await ctx.loadCells('11380');
  const b = await ctx.loadCells('11380');
  assert.equal(a.length, 4);
  assert.equal(a, b);
  assert.equal((await ctx.loadCells('11410')).length, 4);
  assert.deepEqual(calls.filter((c) => c.startsWith('cells/')), ['cells/11380.json', 'cells/11410.json']);
});

test('a failed cell load is not cached and can be retried', async (t) => {
  const missing = ['cells/11380.json'];
  const calls = stubFetch(t, { missing });
  const ctx = await loadCore('/fx/');
  await assert.rejects(ctx.loadCells('11380'), /cells\/11380\.json.*404/);
  missing.length = 0;
  assert.equal((await ctx.loadCells('11380')).length, 4);
  assert.equal(calls.filter((c) => c === 'cells/11380.json').length, 2);
});

test('loadCells refuses a gu code that is not five digits without fetching', async (t) => {
  const calls = stubFetch(t);
  const ctx = await loadCore('/fx/');
  for (const g of ['../meta', '1138', '113800', 11380]) await assert.rejects(ctx.loadCells(g), RangeError);
  assert.equal(calls.filter((c) => c.startsWith('cells/')).length, 0);
});

// F12(Ruling 1): loadCellInfo(gu)는 cell_info 파일의 cells 맵(id → 구역 조건)을 돌려준다. 구마다 한 번만 받고, 404는 null(그것도 캐시),
// 그 밖의 실패는 거부(캐시에서 빼서 다시 시도 가능), 5자리가 아닌 코드는 받지 않고 거부한다
test('loadCellInfo caches, returns null on 404, rejects bad codes', async (t) => {
  const missing = ['cell_info/11410.json'];
  const status = {};
  const calls = stubFetch(t, { missing, status });
  const ctx = await loadCore('/fx/');
  const a = await ctx.loadCellInfo('11380');
  assert.deepEqual(Object.keys(a), ['900000_1900000', '900100_1900000', '900200_1900000', '900300_1900000']);
  assert.deepEqual(a['900200_1900000'], { road: null, bjd: '가상1가', units: 63, elev_m: 15, slope_deg: 12.7, apr_year: 1996, grnd: 4, units_mean: 7, d1011_m: 450,
    why: [-25, -40, 0, 2, 1, -18] }); // 계약 1.3 why(fixture 11380은 모든 구역에 있음)는 그대로 넘긴다
  assert.equal(await ctx.loadCellInfo('11380'), a); // 같은 객체(캐시)
  assert.equal(await ctx.loadCellInfo('11410'), null); // 404
  assert.equal(await ctx.loadCellInfo('11410'), null);
  assert.deepEqual(calls.filter((c) => c.startsWith('cell_info/')), ['cell_info/11380.json', 'cell_info/11410.json']);
  for (const g of ['../meta', '1138', '113800', 11380, null]) await assert.rejects(ctx.loadCellInfo(g), RangeError);
  assert.equal(calls.filter((c) => c.startsWith('cell_info/')).length, 2); // 나쁜 코드는 받지 않는다
});

test('loadCellInfo rejects server errors and does not cache the failure', async (t) => {
  const status = { 'cell_info/11380.json': 500 };
  const calls = stubFetch(t, { status });
  const ctx = await loadCore('/fx/');
  await assert.rejects(ctx.loadCellInfo('11380'), /cell_info\/11380\.json.*500/);
  delete status['cell_info/11380.json'];
  assert.equal(Object.keys(await ctx.loadCellInfo('11380')).length, 4);
  assert.equal(calls.filter((c) => c === 'cell_info/11380.json').length, 2);
});

// 최종 검토 A3(12-07): 핵심 파일(meta·dong.geojson·gu.geojson·dong_table)은 어느 실패든 거부한다(오류 띠만 남는다)
test('a missing or failing core file rejects with its name and status', async (t) => {
  for (const file of ['meta.json', 'dong.geojson', 'gu.geojson', 'dong_table.json']) {
    await t.test(`${file} 404`, async (t2) => {
      stubFetch(t2, { missing: [file] });
      await assert.rejects(loadCore('/fx/'), new RegExp(`${file.replace('.', '\\.')}.*404`));
    });
  }
  await t.test('dong_table.json server error', async (t2) => {
    stubFetch(t2, { status: { 'dong_table.json': 500 } });
    await assert.rejects(loadCore('/fx/'), /dong_table\.json.*500/);
  });
  await t.test('gu.geojson network error', async (t2) => {
    stubFetch(t2, { fail: ['gu.geojson'] });
    await assert.rejects(loadCore('/fx/'), /fetch failed/);
  });
});

// 최종 검토 A3(12-07): 소개 절·동별 현황 기록 칸만 쓰는 파일(indicators·records·story)은 어느 실패든(404·서버 오류·네트워크·깨진 JSON)
// null로 두고 화면 전체를 막지 않는다. 그 파일을 쓰는 자리가 제 안내를 보인다(③-2 카드 자리, ①② 사실·지도, ④ 과거 침수 기록)
test('optional files (indicators, records, story) resolve null on any failure and the core context still loads', async (t) => {
  for (const file of ['indicators.json', 'records.json', 'story.json']) {
    const key = file.replace('.json', '');
    for (const [kind, opts] of [['404', { missing: [file] }], ['server error', { status: { [file]: 500 } }], ['network error', { fail: [file] }]]) {
      await t.test(`${file} ${kind}`, async (t2) => {
        stubFetch(t2, opts);
        const ctx = await loadCore('/fx/');
        assert.equal(ctx[key], null);
        assert.equal(ctx.dongs.size, 6);
        assert.equal(ctx.meta.contract, '1.1');
        for (const other of ['indicators', 'records', 'story'].filter((k) => k !== key)) assert.notEqual(ctx[other], null, other);
      });
    }
  }
  await t.test('broken JSON', async (t2) => {
    t2.mock.method(globalThis, 'fetch', async (url) => {
      const rel = String(url).replace(/^\/fx\//, '');
      if (rel === 'story.json') return new Response('{ not json');
      return new Response(await readFile(new URL(rel, FIXTURE)));
    });
    const ctx = await loadCore('/fx/');
    assert.equal(ctx.story, null);
    assert.equal(ctx.dongs.size, 6);
  });
  await t.test('all three at once', async (t2) => {
    stubFetch(t2, { missing: ['indicators.json'], status: { 'records.json': 503 }, fail: ['story.json'] });
    const ctx = await loadCore('/fx/');
    assert.deepEqual([ctx.indicators, ctx.records, ctx.story], [null, null, null]);
    assert.equal(ctx.gu.features.length, 2);
  });
});

// 후속 수정 m9: 보조 파일 실패는 화면을 막지 않되 개발자 도구에서 원인을 볼 수 있게 console.warn(주소, 오류)을 남긴다(성공하면 남기지 않는다)
test('optional file failures leave a console warning with the file address and the error', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  stubFetch(t, { missing: ['indicators.json'], status: { 'records.json': 503 }, fail: ['story.json'] });
  await loadCore('/fx/');
  const calls = warn.mock.calls.map((c) => c.arguments);
  assert.deepEqual(calls.map((a) => a[0]).sort(), ['/fx/indicators.json', '/fx/records.json', '/fx/story.json']);
  for (const a of calls) assert.ok(a[1] instanceof Error, String(a[0]));
  assert.match(String(calls.find((a) => a[0] === '/fx/records.json')[1].message), /503/);
  warn.mock.resetCalls();
  stubFetch(t);
  await loadCore('/fx/');
  assert.equal(warn.mock.callCount(), 0);
});
// 예보 Task 5: 기상청 예보 격자 중심(kma_grids.json)과 강도 안내 자료(rain_rate.json, Task 6이 만든다)는 첫 화면에 받지 않고 처음 쓸 때 한 번 받는다.
// 격자 받기 실패는 다시 시도할 수 있고, 강도 안내 자료는 없거나(404) 받지 못하면 null이다(화면은 강도 안내 줄만 뺀다)
const WEB_DATA = new URL('../../web/data/', import.meta.url);
function stubForecastFetch(t, { gridsStatus = () => 200, rateStatus = 404 } = {}) {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    const rel = String(url).replace(/^\/fx\//, '');
    calls.push(rel);
    if (rel === 'kma_grids.json') {
      const s = gridsStatus();
      return s === 200 ? new Response(await readFile(new URL(rel, WEB_DATA))) : new Response('error', { status: s });
    }
    if (rel === 'rain_rate.json') {
      return rateStatus === 200 ? new Response(JSON.stringify({ contract: '1.2', bins: [], years: [2020, 2022, 2023, 2024], note: 'x' }))
        : new Response('not found', { status: rateStatus });
    }
    return new Response(await readFile(new URL(rel, FIXTURE)));
  });
  return calls;
}

test('loadForecastGrids: not on the first screen, fetched once, a failure can be retried', async (t) => {
  let status = 500;
  const calls = stubForecastFetch(t, { gridsStatus: () => status });
  const ctx = await loadCore('/fx/');
  assert.ok(!calls.includes('kma_grids.json'));
  await assert.rejects(ctx.loadForecastGrids(), /kma_grids\.json.*500/);
  status = 200;
  const a = await ctx.loadForecastGrids();
  const b = await ctx.loadForecastGrids();
  assert.equal(a, b);
  assert.equal(a.length, 32);
  assert.deepEqual(Object.keys(a[0]).sort(), ['lat', 'lng', 'nx', 'ny']);
  assert.equal(calls.filter((c) => c === 'kma_grids.json').length, 2);
});

test('loadRainRate: optional, null when missing or failing, fetched once', async (t) => {
  t.mock.method(console, 'warn', () => {});
  for (const rateStatus of [404, 500]) {
    const calls = stubForecastFetch(t, { rateStatus });
    const ctx = await loadCore('/fx/');
    assert.ok(!calls.includes('rain_rate.json'));
    assert.equal(await ctx.loadRainRate(), null);
    assert.equal(await ctx.loadRainRate(), null);
    assert.equal(calls.filter((c) => c === 'rain_rate.json').length, 1);
  }
  stubForecastFetch(t, { rateStatus: 200 });
  const ctx = await loadCore('/fx/');
  assert.deepEqual((await ctx.loadRainRate()).years, [2020, 2022, 2023, 2024]);
});

// 예보 Task 6: 생성 파일(web/data/rain_rate.json, c14)이 생겼으므로 실제 파일을 그대로 받는다(선택 파일 규칙은 그대로)
test('loadRainRate loads the generated web/data/rain_rate.json', async (t) => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    const rel = String(url).replace(/^\/fx\//, '');
    calls.push(rel);
    return new Response(await readFile(new URL(rel, rel === 'rain_rate.json' ? WEB_DATA : FIXTURE)));
  });
  const ctx = await loadCore('/fx/');
  const doc = await ctx.loadRainRate();
  assert.deepEqual(doc.years, [2020, 2022, 2023, 2024]);
  assert.equal(doc.bins.length, 7);
  assert.deepEqual(doc.bins.map((b) => [b.lo, b.hi]), [[null, 20], [20, 30], [30, 40], [40, 50], [50, 60], [60, 80], [80, null]]);
  assert.equal(calls.filter((c) => c === 'rain_rate.json').length, 1);
});