// 배경지도 설정(basemap.js)과 보안 헤더(_headers) 시험(Review Focus 5, OSM 이용 조건).
// OSM 표준 타일 주소(하위 도메인 없음), 줌, 출처 표기, 이동 범위, Referer가 실리는 Referrer-Policy, CSP를 본다.
// 지도 만들기(map.createMap)의 확대·축소 단추 위치(화면 v3 Task 3: 오른쪽 아래, 지도 출처란 위)도 본다(가짜 L).
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { BASEMAP, TILE_HOST, SEOUL_BOUNDS } from '../../web/js/basemap.js';
import { createMap } from '../../web/js/map.js';

// 계획 Task 18 Step 1의 시험(그대로)
test('osm standard tile url without subdomains', () => {
  assert.equal(BASEMAP.url, 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'); assert.ok(!BASEMAP.url.includes('{s}')); assert.equal(TILE_HOST, 'https://tile.openstreetmap.org'); });
test('zoom within standard tiles', () => { assert.ok(BASEMAP.options.maxZoom <= 19); assert.equal(BASEMAP.options.minZoom, 10); });
test('attribution names contributors and links copyright page', () => {
  assert.match(BASEMAP.options.attribution, /OpenStreetMap<\/a> contributors/); assert.match(BASEMAP.options.attribution, /https:\/\/www\.openstreetmap\.org\/copyright/); });
test('bounds cover Seoul city hall', () => { const [[s, w], [n, e]] = SEOUL_BOUNDS; assert.ok(s < 37.5665 && 37.5665 < n && w < 126.978 && 126.978 < e); });
test('_headers sends origin referer and allows only the tile host', () => {
  const h = readFileSync(new URL('../../web/_headers', import.meta.url), 'utf8');
  assert.match(h, /Referrer-Policy: strict-origin-when-cross-origin/); assert.doesNotMatch(h, /Referrer-Policy: (same-origin|no-referrer)\b/);
  assert.match(h, /img-src 'self' data: https:\/\/tile\.openstreetmap\.org;/); assert.match(h, /script-src 'self';/); });

// 추가 시험: 인터페이스 값 그대로, 순수 모듈, 헤더 전체
test('basemap values follow the plan interface exactly', () => {
  assert.deepEqual(BASEMAP, { url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', options: { minZoom: 10, maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' } });
  assert.deepEqual(SEOUL_BOUNDS, [[37.38, 126.70], [37.75, 127.25]]);
  assert.ok(BASEMAP.url.startsWith(`${TILE_HOST}/`));
});
test('basemap.js is pure (no Leaflet reference) and spells the tile url out in full', () => {
  const src = readFileSync(new URL('../../web/js/basemap.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /\bL\./);
  assert.ok(src.includes("'https://tile.openstreetmap.org/{z}/{x}/{y}.png'"));
});
test('_headers carries the exact headers of the plan', () => {
  const lines = readFileSync(new URL('../../web/_headers', import.meta.url), 'utf8').split(/\r?\n/).map((l) => l.trim());
  const block = (path) => { const i = lines.indexOf(path); assert.ok(i >= 0, path); const out = [];
    for (let k = i + 1; k < lines.length && lines[k] !== '' && !lines[k].startsWith('/'); k += 1) out.push(lines[k]); return out; };
  assert.deepEqual(block('/*'), [
    'X-Content-Type-Options: nosniff',
    'Referrer-Policy: strict-origin-when-cross-origin',
    "Content-Security-Policy: default-src 'self'; img-src 'self' data: https://tile.openstreetmap.org; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'",
  ]);
  assert.deepEqual(block('/data/*'), ['Cache-Control: public, max-age=300']);
});

// 화면 v3 Task 3(브이월드식 지도 주변): 기본 확대·축소 단추(왼쪽 위)를 끄고 오른쪽 아래에 단추 묶음을 붙인다.
// Leaflet은 아래쪽 모서리의 조작 단추를 모서리 칸 맨 앞에 넣으므로 단추 묶음은 지도 출처란(오른쪽 아래, 기본 켬) 위에 쌓인다
test('createMap: default zoom control off, zoom buttons added at the bottom right, attribution kept', (t) => {
  const had = Object.hasOwn(globalThis, 'L');
  const orig = globalThis.L;
  const calls = [];
  const fakeMap = { controls: [] };
  globalThis.L = {
    map: (el, opts) => { calls.push(['map', el, opts]); return fakeMap; },
    svg: () => 'svg',
    control: { zoom: (o) => { calls.push(['zoom', o]); return { addTo(m) { m.controls.push(o); return this; } }; } },
  };
  t.after(() => { if (had) globalThis.L = orig; else delete globalThis.L; });
  assert.equal(createMap('el', { tiles: false }), fakeMap);
  const [kind, el, opts] = calls[0];
  assert.equal(kind, 'map');
  assert.equal(el, 'el');
  assert.equal(opts.zoomControl, false);
  assert.notEqual(opts.attributionControl, false); // OSM 출처란은 끄지 않는다
  assert.deepEqual(calls.slice(1), [['zoom', { position: 'bottomright' }]]);
  assert.deepEqual(fakeMap.controls, [{ position: 'bottomright' }]);
  // 줌 단위·이동 범위는 그대로(최종 검토 Important 1, D18)
  assert.equal(opts.zoomSnap, 0.25);
  assert.equal(opts.zoomDelta, 0.5);
  assert.deepEqual(opts.maxBounds, SEOUL_BOUNDS);
});
