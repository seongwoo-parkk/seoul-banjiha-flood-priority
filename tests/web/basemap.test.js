// 배경지도 설정(basemap.js)과 보안 헤더(_headers) 시험(Review Focus 5, OSM 이용 조건).
// OSM 표준 타일 주소(하위 도메인 없음), 줌, 출처 표기, 이동 범위, Referer가 실리는 Referrer-Policy, CSP를 본다.
// 지도 만들기(map.createMap)의 확대·축소 단추 위치(화면 v3 Task 3: 오른쪽 아래, 지도 출처란 위)도 본다(가짜 L).
// 타일 칸 색 필터(main.css .map .leaflet-tile-pane, 2026-12-12 흑백 완화)가 OSM 물·녹지 색을 점검 파랑과 떼어 두는지도 본다.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { BASEMAP, TILE_HOST, SEOUL_BOUNDS } from '../../web/js/basemap.js';
import { createMap } from '../../web/js/map.js';
import { TIER_COLORS } from '../../web/js/colors.js';

// 계획 Task 18 Step 1의 시험(그대로)
test('osm standard tile url without subdomains', () => {
  assert.equal(BASEMAP.url, 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'); assert.ok(!BASEMAP.url.includes('{s}')); assert.equal(TILE_HOST, 'https://tile.openstreetmap.org'); });
test('zoom within standard tiles', () => { assert.ok(BASEMAP.options.maxZoom <= 19); assert.equal(BASEMAP.options.minZoom, 10); });
test('attribution names contributors and links copyright page', () => {
  assert.match(BASEMAP.options.attribution, /OpenStreetMap<\/a> contributors/); assert.match(BASEMAP.options.attribution, /https:\/\/www\.openstreetmap\.org\/copyright/); });
test('bounds cover Seoul city hall', () => { const [[s, w], [n, e]] = SEOUL_BOUNDS; assert.ok(s < 37.5665 && 37.5665 < n && w < 126.978 && 126.978 < e); });
// 로드뷰 Task 5b(Ruling 29): 이미지는 OSM 타일 + 카카오 로드뷰 실측 최소 호스트(t1·map.kakaocdn.net)만, 스크립트는 자기 + 카카오 SDK(dapi·t1)만
test('_headers sends origin referer and allows only the tile host and the measured Kakao roadview hosts', () => {
  const h = readFileSync(new URL('../../web/_headers', import.meta.url), 'utf8');
  assert.match(h, /Referrer-Policy: strict-origin-when-cross-origin/); assert.doesNotMatch(h, /Referrer-Policy: (same-origin|no-referrer)\b/);
  assert.match(h, /img-src 'self' data: https:\/\/tile\.openstreetmap\.org https:\/\/t1\.kakaocdn\.net https:\/\/map\.kakaocdn\.net;/);
  assert.match(h, /script-src 'self' https:\/\/dapi\.kakao\.com https:\/\/t1\.kakaocdn\.net;/); });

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
    // 로드뷰 Task 5b Step 4 실측 최소(Ruling 29, 2026-12-12 https 로컬·세 구 'ready'·콘솔 CSP 위반 0): 카카오 SDK(dapi), 지도 API·로드뷰 코드·UI 그림
    // (t1.kakaocdn.net), 로드뷰 사진(map.kakaocdn.net), 로드뷰 노드 검색(rv.map.kakao.com). 'unsafe-eval'·blob:·와일드카드 없음
    "Content-Security-Policy: default-src 'self'; img-src 'self' data: https://tile.openstreetmap.org https://t1.kakaocdn.net https://map.kakaocdn.net; "
      + "style-src 'self' 'unsafe-inline'; script-src 'self' https://dapi.kakao.com https://t1.kakaocdn.net; "
      + "connect-src 'self' https://t1.kakaocdn.net https://rv.map.kakao.com; frame-ancestors 'none'",
  ]);
  assert.deepEqual(block('/data/*'), ['Cache-Control: public, max-age=300']);
});

// Ruling 29: 카카오 출처는 정확한 호스트로 세 지시어에만. 실측에서 필요 없었던 'unsafe-eval'·blob:·와일드카드는 넣지 않는다
test('_headers CSP: Kakao hosts are exact and only where measured; no unsafe-eval, blob: or wildcard', () => {
  const h = readFileSync(new URL('../../web/_headers', import.meta.url), 'utf8');
  const csp = h.split(/\r?\n/).map((l) => l.trim()).find((l) => l.startsWith('Content-Security-Policy:')).slice('Content-Security-Policy:'.length);
  const dirs = Object.fromEntries(csp.split(';').map((d) => d.trim().split(/\s+/)).map(([k, ...v]) => [k, v]));
  const kakao = (list) => list.filter((s) => /kakao/.test(s));
  assert.deepEqual(kakao(dirs['script-src']), ['https://dapi.kakao.com', 'https://t1.kakaocdn.net']);
  assert.deepEqual(kakao(dirs['img-src']), ['https://t1.kakaocdn.net', 'https://map.kakaocdn.net']);
  assert.deepEqual(kakao(dirs['connect-src']), ['https://t1.kakaocdn.net', 'https://rv.map.kakao.com']);
  for (const k of ['default-src', 'style-src', 'frame-ancestors']) assert.deepEqual(kakao(dirs[k]), [], k);
  assert.doesNotMatch(csp, /unsafe-eval|blob:|\*/);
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

// 배경지도 흑백 완화(사용자 의견 2026-12-12: 흑백이 너무 무거움 → 채도 0.35·밝기 1.03). 흑백(grayscale(1) contrast(1.05))을 쓴 까닭은
// OSM 타일의 파란 강·하천이 파랑 점검 단계 칸과 섞이지 않게 하려는 것이었다(화면 v3 명세 §6.1). 색을 조금 되살려도 그 조건이 지켜지는지
// 필터 계산으로 본다. 계산은 W3C Filter Effects의 saturate 행렬(feColorMatrix type=saturate) 다음 brightness(기울기 k, 0–1로 자름)이고,
// CSS 필터 함수처럼 sRGB 감마 값 위에서 한다. 색 비교는 OKLab·OKLCH(Ottosson)다. colors.js 주석의 L·C·ΔE 값과 같은 공간이다.
const TILE_FILTER = 'saturate(0.35) brightness(1.03)';
const MAIN_CSS = readFileSync(new URL('../../web/css/main.css', import.meta.url), 'utf8');
function tilePaneFilter() {
  const m = MAIN_CSS.match(/\.map \.leaflet-tile-pane\s*\{\s*filter:\s*([^;}]+?)\s*;?\s*\}/);
  assert.ok(m, 'main.css에 .map .leaflet-tile-pane { filter: … } 규칙이 있어야 한다');
  return m[1];
}
// main.css의 필터 문자열을 그대로 읽어 계산에 쓴다(아래 색 시험이 파일 값과 어긋나지 않게). none은 필터 없음 = saturate(1) brightness(1)
function parseTileFilter(s) {
  if (s === 'none') return { s: 1, k: 1 };
  const m =/^saturate\(([\d.]+)\) brightness\(([\d.]+)\)$/.exec(s);
  assert.ok(m, `타일 필터가 "saturate(s) brightness(k)" 꼴이 아니다: ${s}`);
  return { s: Number(m[1]), k: Number(m[2]) };
}
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const clamp01 = (v) => Math.min(1, Math.max(0, v));
function applyFilter([r, g, b], { s, k }) {
  const sat = [
    (0.213 + 0.787 * s) * r + (0.715 - 0.715 * s) * g + (0.072 - 0.072 * s) * b,
    (0.213 - 0.213 * s) * r + (0.715 + 0.285 * s) * g + (0.072 - 0.072 * s) * b,
    (0.213 - 0.213 * s) * r + (0.715 - 0.715 * s) * g + (0.072 + 0.928 * s) * b,
  ].map(clamp01);
  return sat.map((v) => clamp01(v * k));
}
const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
function oklch(rgb) {
  const [r, g, b] = rgb.map(toLinear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const b2 = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { L, a, b: b2, C: Math.hypot(a, b2) };
}
// OKLab 색차(ΔE_OK, 유클리드 거리). colors.js 주석의 "ΔE×100"은 이 값의 100배다
const deltaEOK = (p, q) => Math.hypot(p.L - q.L, p.a - q.a, p.b - q.b);
// OSM-Carto(openstreetmap-carto) 배경 색: 물 @water-color(style/water.mss), 공원 @park·숲 @forest(style/landcover.mss)
const OSM_WATER = '#aad3df';
const OSM_GREENS = { park: '#c8facc', forest: '#add19e' };

test('tile pane filter is the softened basemap (saturate 0.35, brightness 1.03), not grayscale', () => {
  assert.equal(tilePaneFilter(), TILE_FILTER);
});

test('filter math and OKLCH conversion reproduce known values', () => {
  // colors.js:46 주석 값(dataviz 검사기 출력): #084594 L 0.406, #6baed6 C 0.09
  assert.equal(Number(oklch(hexRgb('#084594')).L.toFixed(3)), 0.406);
  assert.equal(Number(oklch(hexRgb(TIER_COLORS.t3)).C.toFixed(2)), 0.09);
  // saturate(1) brightness(1)은 그대로, saturate(0)은 무채색
  const w = hexRgb(OSM_WATER);
  applyFilter(w, { s: 1, k: 1 }).forEach((v, i) => assert.ok(Math.abs(v - w[i]) < 1e-12));
  assert.ok(oklch(applyFilter(w, { s: 0, k: 1 })).C < 1e-6);
});

// 판정 규칙. 비교 대상은 가장 옅은 점검 단계 #6baed6(차순위, TIER_COLORS.t3)이다:
// 1) 채도(물·공원·숲): 걸러진 색의 OKLCH 채도 C가 #6baed6 C의 절반 이하. "절반"은 colors.js에서 온 수치가 아니라 이 시험에서 고른 여유값이다.
//    배경의 물·녹지가 색을 띤 단계 칸보다 확연히 덜 진하게(무채색 쪽으로) 남게 하려는 것이다. 필터 없는 물(C 0.046)은 이 한계(0.045)에 거의
//    걸치므로 물에는 이 규칙만으로 부족하고, 아래 2)를 따로 둔다.
// 2) 물 색차: 걸러진 물과 #6baed6의 OKLab 색차 ΔE_OK가 0.15 이상. colors.js:44가 쓰는 dataviz 검사기의 정상 시각 범주 구별 기준
//    "ΔE×100 15"와 같은 값이다. 대조로 필터 없는 물(saturate(1) brightness(1))은 같은 규칙에서 0.15 미만임을 함께 확인해, 이 규칙이
//    필터를 실제로 가려내는지 본다. 밝기 차 ΔL ≥ 0.10(colors.js:10·40 순서형 검사의 이웃 단계 최소 ΔL 0.06보다 넉넉히)도 함께 본다.
test('softened OSM water, park and forest have OKLCH chroma at most half of the lightest tier blue #6baed6', () => {
  const f = parseTileFilter(tilePaneFilter());
  const half = oklch(hexRgb(TIER_COLORS.t3)).C / 2;
  for (const [name, hex] of [['water', OSM_WATER], ...Object.entries(OSM_GREENS)]) {
    const c = oklch(applyFilter(hexRgb(hex), f));
    assert.ok(c.C <= half, `${name} ${hex}: 걸러진 C ${c.C.toFixed(4)} > #6baed6 C의 절반 ${half.toFixed(4)}`);
  }
});

test('softened OSM water is ΔE_OK >= 0.15 and ΔL >= 0.10 from #6baed6, while unfiltered water is ΔE_OK < 0.15', () => {
  const tier = oklch(hexRgb(TIER_COLORS.t3));
  // 대조: 필터 없는 물은 같은 규칙에서 떨어진다(규칙이 헐겁지 않다는 확인)
  const raw = oklch(applyFilter(hexRgb(OSM_WATER), { s: 1, k: 1 }));
  assert.ok(deltaEOK(raw, tier) < 0.15, `필터 없는 물 ΔE_OK ${deltaEOK(raw, tier).toFixed(4)}: 0.15 미만이어야 대조가 된다`);
  const water = oklch(applyFilter(hexRgb(OSM_WATER), parseTileFilter(tilePaneFilter())));
  assert.ok(deltaEOK(water, tier) >= 0.15, `걸러진 물 ΔE_OK ${deltaEOK(water, tier).toFixed(4)} < 0.15`);
  assert.ok(Math.abs(water.L - tier.L) >= 0.10, `물 L ${water.L.toFixed(3)}, #6baed6 L ${tier.L.toFixed(3)}: 차가 0.10 미만`);
});
