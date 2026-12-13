// 카카오 지도 키 서버 함수(functions/_lib/kakao.js, functions/api/kakao-key.js) 시험(로드뷰 Task 5a).
// - GET /api/kakao-key → 200 {"key": env.KAKAO_JS_KEY}(Cache-Control private, max-age=3600). 키 없음·빈 글자·공백·형식 밖(영숫자 16자 이상 아님)
//   → 503 {"error":"로드뷰 키가 설정되지 않음"}(no-store). CORS 헤더 없음(같은 출처 전용), X-Content-Type-Options nosniff
// - 오류 본문·로그에 키 값이 없다. 예보 경로(/api/forecast·/api/midterm)는 그대로다
// 키 꼴 글자는 실행 중에 이어 붙여 만든다(tests/**는 공개 반출 대상이고 publish.py 키 검사가 훑는다). 아래 값은 실제 키가 아니다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { handleKakaoKey, KAKAO_MSG } from '../../functions/_lib/kakao.js';
import { handleForecast, handleMidterm } from '../../functions/_lib/kma.js';

const KEY = ['0123456789', 'abcdef', '0123456789', 'ABCDEF'].join('');   // 32자 영숫자(가짜)
const KEY16 = KEY.slice(0, 16);
const NO_KEY = { error: '로드뷰 키가 설정되지 않음' };

// 응답 머리에 CORS 헤더(access-control-*)가 하나도 없다
const corsHeaders = (res) => [...res.headers.keys()].filter((k) => k.toLowerCase().startsWith('access-control-'));

// console 출력을 잡는다(키가 로그로 새지 않는지)
function spyConsole(t) {
  const calls = [];
  for (const m of ['log', 'info', 'warn', 'error', 'debug']) {
    const orig = console[m];
    console[m] = (...a) => calls.push([m, a]);
    t.after(() => { console[m] = orig; });
  }
  return calls;
}

test('handleKakaoKey: a well-formed key → 200 {key}, private 1 h cache, nosniff, no CORS headers', async (t) => {
  const logs = spyConsole(t);
  for (const key of [KEY, KEY16]) {
    const res = handleKakaoKey({ env: { KAKAO_JS_KEY: key } });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'application/json; charset=utf-8');
    assert.equal(res.headers.get('cache-control'), 'private, max-age=3600');
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.deepEqual(corsHeaders(res), []);
    assert.deepEqual(await res.json(), { key });
  }
  assert.deepEqual(logs, []);
});

test('handleKakaoKey: missing, empty, blank or malformed key → 503 fixed message, no-store, key never echoed or logged', async (t) => {
  const logs = spyConsole(t);
  assert.equal(KAKAO_MSG.noKey, '로드뷰 키가 설정되지 않음');
  const bad = [
    ['env 없음', undefined],
    ['키 없음', {}],
    ['null', { KAKAO_JS_KEY: null }],
    ['빈 글자', { KAKAO_JS_KEY: '' }],
    ['공백', { KAKAO_JS_KEY: '   ' }],
    ['앞 공백', { KAKAO_JS_KEY: ` ${KEY}` }],
    ['끝 줄바꿈', { KAKAO_JS_KEY: `${KEY}\n` }],
    ['15자', { KAKAO_JS_KEY: KEY.slice(0, 15) }],
    ['붙임표', { KAKAO_JS_KEY: `${KEY.slice(0, 16)}-${KEY.slice(16)}` }],
    ['밑줄', { KAKAO_JS_KEY: `${KEY}_x` }],
    ['한글', { KAKAO_JS_KEY: `${KEY}키` }],
    ['숫자 값', { KAKAO_JS_KEY: Number('1'.repeat(20)) }],
    ['다른 이름만', { KMA_SERVICE_KEY: KEY, KAKAO_KEY: KEY }],
  ];
  for (const [name, env] of bad) {
    const res = handleKakaoKey({ env });
    assert.equal(res.status, 503, name);
    assert.equal(res.headers.get('cache-control'), 'no-store', name);
    assert.equal(res.headers.get('content-type'), 'application/json; charset=utf-8', name);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff', name);
    assert.deepEqual(corsHeaders(res), [], name);
    const text = await res.text();
    assert.deepEqual(JSON.parse(text), NO_KEY, name);
    assert.ok(!text.includes(KEY.slice(0, 12)), name);                       // 형식 밖 키 값도 본문에 옮기지 않는다
  }
  assert.deepEqual(logs, []);
});

test('route module /api/kakao-key wires ctx.env to handleKakaoKey and answers GET only', async () => {
  const mod = await import('../../functions/api/kakao-key.js');
  assert.deepEqual(Object.keys(mod), ['onRequestGet']);                      // GET만(다른 방법은 Pages가 405)
  const ctx = (env) => ({ request: new Request('https://example.test/api/kakao-key'), env, waitUntil() {} });
  const ok = await mod.onRequestGet(ctx({ KAKAO_JS_KEY: KEY }));
  assert.deepEqual([ok.status, await ok.json()], [200, { key: KEY }]);
  const none = await mod.onRequestGet(ctx({}));
  assert.deepEqual([none.status, await none.json()], [503, NO_KEY]);
});

test('other function routes are unaffected: same route files, no middleware, KMA routes ignore the Kakao key', async () => {
  const api = new URL('../../functions/api/', import.meta.url);
  assert.deepEqual(readdirSync(api).sort(), ['forecast.js', 'kakao-key.js', 'midterm.js']);
  const fn = new URL('../../functions/', import.meta.url);
  assert.deepEqual(readdirSync(fn).sort(), ['_lib', 'api']);                 // 모든 경로에 끼는 _middleware.js 없음
  assert.deepEqual(readdirSync(new URL('_lib/', fn)).sort(), ['grids.js', 'kakao.js', 'kma.js']);
  // 예보 경로는 카카오 키만 있으면 예보 키 없음 503(카카오 키를 예보 키로 쓰지 않는다). 기상청을 부르지 않는다
  const never = async () => { throw new Error('fetch must not be called'); };
  const env = { KAKAO_JS_KEY: KEY };
  const now = new Date(Date.UTC(2026, 11, 12, 3, 0));
  const fc = await handleForecast({ url: new URL('https://example.test/api/forecast?parts=16&part=0'), env, fetchFn: never, cache: null, now });
  const mid = await handleMidterm({ url: new URL('https://example.test/api/midterm'), env, fetchFn: never, cache: null, now });
  for (const r of [fc, mid]) assert.deepEqual([r.status, await r.json()], [503, { error: '예보 키가 설정되지 않음' }]);
  // 두 처리 모듈은 서로의 키 이름을 읽지 않는다
  const kma = readFileSync(new URL('_lib/kma.js', fn), 'utf8');
  const kakao = readFileSync(new URL('_lib/kakao.js', fn), 'utf8');
  assert.ok(!kma.includes('KAKAO'));
  assert.ok(!kakao.includes('KMA_'));
});
