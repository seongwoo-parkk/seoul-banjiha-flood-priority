// 로드뷰 미니 창(web/js/roadview.js, 로드뷰 Task 5b) 시험. 가짜 DOM·가짜 kakao 객체·가짜 시계(t.mock.timers)로 본다.
// - sync(cell): 넓은 화면(>900px)만. 부르면 바로 data-rv-state="loading"(창 보임), 실제 키 받기·카카오 호출은 뒤따름 지연 400ms
//   (그 안에 다른 구역이면 앞 구역 호출 없음). 구역 id → panoId를 세션 동안 기억(같은 구역 재호출 없음)
// - 첫 실제 호출에만 /api/kakao-key → <script src="https://dapi.kakao.com/v2/maps/sdk.js?appkey=…&autoload=false"> → kakao.maps.load(cb)
// - RoadviewClient.getNearestPanoId(위치, 50, cb): panoId 있으면 Roadview, 없으면 'none'. 카카오 준비 뒤 3초 안에 초기화 완료(init)가 없으면 'error'.
//   'none'·'error' → street.fallbackHtml(새 창 링크 2개)
// - ⤢(크게 보기) = 크기 클래스 rv-big, 크게 보기일 때는 카드 자리 계산의 장애물에서 빠진다. ✕(닫기) = 창·지도 표지만 닫는다(카드 그대로)
// - 지도 표지 = 촬영 위치 + 바라보는 방향 부채꼴(street.coneSvg). viewpoint_changed·position_changed로 갱신
// - 키 받기·SDK 실패가 잡히지 않은 Promise 거부로 새지 않는다
// 키 모양 글자는 이어 붙여 만든다(공개 검사 publish.py가 SDK 주소 꼴 키를 잡는다). 아래 값은 실제 키가 아니다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initRoadview, panOutOf, rvBottom, RV_DELAY_MS, RV_INIT_MS, RV_SDK_MS, RV_RADIUS_M, RV_FLOOR_GAP, RV_UI } from '../../web/js/roadview.js';
import { roadviewMarker } from '../../web/js/map.js';
import { placeCard } from '../../web/js/view_panel.js';
import { fallbackHtml, coneSvg } from '../../web/js/street.js';
import { isFormalLine } from '../../web/js/view_evidence.js';
import { INTERNAL_RE } from '../../web/js/labels.js';
import { fakeElement } from './fake_dom.js';

const A = { id: '945900_1954300', ll: [37.6, 126.9] };
const B = { id: '946000_1954300', ll: [37.61, 126.91] };
const C = { id: '946100_1954300', ll: [37.62, 126.92] };
const FAKE_KEY = ['test', 'only', 'fake', 'abcd', 'wxyz'].join(''); // 영숫자 20자, 실제 키 아님
const SDK_SRC = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(FAKE_KEY)}&autoload=false`;
// 지도 800×540 안 작은 창(오른쪽 10px, 아래 120px, 320×200)
const RECT = { x: 470, y: 220, w: 320, h: 200 };
const flush = async () => { for (let i = 0; i < 6; i += 1) await new Promise((r) => setImmediate(r)); };

// 단추: click 처리기를 기억하는 가짜 요소
function fakeButton() {
  const b = fakeElement('button');
  b.listeners = {};
  b.addEventListener = (type, fn) => { (b.listeners[type] ??= []).push(fn); };
  b.click = () => { for (const fn of b.listeners.click ?? []) fn({ type: 'click', stopPropagation() {}, preventDefault() {} }); };
  return b;
}

// 가짜 kakao(SDK). 대기 중인 getNearestPanoId 응답은 nearest[i].cb(panoId)로 보낸다. 이벤트는 fire(대상, 이름)
function fakeKakao({ loadCalls = true } = {}) {
  const k = { nearest: [], roadviews: [], loads: 0 };
  k.fire = (target, type) => { for (const fn of target.on?.[type] ?? []) fn(); };
  k.maps = {
    load(cb) { k.loads += 1; if (loadCalls) cb(); },
    LatLng: class { constructor(lat, lng) { this.lat = lat; this.lng = lng; } getLat() { return this.lat; } getLng() { return this.lng; } },
    RoadviewClient: class { getNearestPanoId(pos, radius, cb) { k.nearest.push({ pos, radius, cb }); } },
    Roadview: class {
      constructor(el) { Object.assign(this, { el, panos: [], vp: { pan: 0, tilt: 0, zoom: 0 }, pos: null, relayouts: 0 }); k.roadviews.push(this); }
      setPanoId(id, pos) { this.panos.push(id); this.pano = id; this.pos = pos; }
      getPanoId() { return this.pano; }
      getPosition() { return this.pos; }
      getViewpoint() { return this.vp; }
      relayout() { this.relayouts += 1; }
    },
    event: { addListener(target, type, fn) { ((target.on ??= {})[type] ??= []).push(fn); }, removeListener() {} },
  };
  return k;
}

// 시험이 바꾸는 전역(document·fetch·matchMedia·kakao)을 시험 t가 끝날 때 원래대로 돌린다(시험 하나에 한 번)
function keepGlobals(t) {
  const saved = Object.fromEntries(['document', 'fetch', 'matchMedia', 'kakao'].map((k) => [k, [Object.hasOwn(globalThis, k), globalThis[k]]]));
  t.after(() => {
    for (const [k, [had, v]] of Object.entries(saved)) {
      if (had) globalThis[k] = v;
      else delete globalThis[k];
    }
  });
}

/**
 * 시험 환경: 가짜 시계(setTimeout), 넓은 화면, document(head·createElement), fetch(/api/kakao-key), 창 요소, 지도 표지, 부르는 쪽 함수.
 * key: 'ok' | 503 | 'reject' | 'badjson' | 'nokey'
 */
function rvEnv(t, { key = 'ok', narrow = false, kakao = fakeKakao(), timers = true, snap = true } = {}) {
  if (timers) t.mock.timers.enable({ apis: ['setTimeout'] });
  if (snap) keepGlobals(t);
  const media = { matches: narrow, listeners: [], addEventListener(type, fn) { if (type === 'change') this.listeners.push(fn); }, removeEventListener() {} };
  const head = { children: [], append(...c) { this.children.push(...c); }, appendChild(c) { this.children.push(c); return c; } };
  // 요소 remove()는 head에서 뺀다(실패한 SDK script를 지우는지 본다)
  const createElement = (tag) => {
    const e = fakeElement(tag);
    e.remove = () => {
      const i = head.children.indexOf(e);
      if (i >= 0) head.children.splice(i, 1);
    };
    return e;
  };
  globalThis.document = { head, body: fakeElement('body'), createElement, addEventListener() {}, activeElement: null };
  globalThis.matchMedia = () => media;
  delete globalThis.kakao;
  const fetches = [];
  globalThis.fetch = (url) => {
    fetches.push(String(url));
    key = env.key;
    if (key === 'reject') return Promise.reject(new TypeError('network down'));
    if (key === 503) return Promise.resolve({ ok: false, status: 503, json: async () => ({ error: 'no key' }) });
    if (key === 'badjson') return Promise.resolve({ ok: true, status: 200, json: async () => { throw new SyntaxError('bad json'); } });
    if (key === 'nokey') return Promise.resolve({ ok: true, status: 200, json: async () => ({}) });
    return Promise.resolve({ ok: true, status: 200, json: async () => ({ key: FAKE_KEY }) });
  };
  const parts = { '.rv-view': fakeElement('div'), '.rv-msg': fakeElement('div'), '.rv-size': fakeButton(), '.rv-close': fakeButton() };
  const box = fakeElement('div');
  box.querySelector = (sel) => parts[sel] ?? null;
  box.listeners = {};
  box.addEventListener = (type, fn) => { (box.listeners[type] ??= []).push(fn); };
  box.hidden = true;
  box.attrs['data-rv-state'] = 'idle';
  Object.assign(box, { offsetLeft: RECT.x, offsetTop: RECT.y, offsetWidth: RECT.w, offsetHeight: RECT.h });
  const marks = [];
  const pans = [];
  const calls = { layout: 0, closed: 0 };
  let at = null;
  const deps = {
    marker: { set: (ll, pan) => marks.push(['set', ll, pan]), remove: () => marks.push(['remove']) },
    anchorOf: () => at,
    panMap: (dx, dy) => pans.push([dx, dy]),
    onLayout: () => { calls.layout += 1; },
    onClosed: () => { calls.closed += 1; },
  };
  const scripts = () => head.children.filter((c) => c.tagName === 'SCRIPT');
  const env = {
    key, // 키 받기 응답 꼴. 시험 중에 바꾸면 다음 요청부터 따른다(일시 실패 뒤 성공)
    box, view: parts['.rv-view'], msg: parts['.rv-msg'], size: parts['.rv-size'], close: parts['.rv-close'], deps, marks, pans, calls, fetches, kakao, media,
    scripts,
    setAnchor(p) { at = p; },
    state: () => box.attrs['data-rv-state'],
    // SDK 주소의 script가 다 받아졌다(전역 kakao를 두고 onload)
    sdkLoaded(i = 0) { globalThis.kakao = kakao; scripts()[i].onload?.(); },
    tick(ms) { t.mock.timers.tick(ms); },
  };
  return env;
}

// 첫 구역을 'ready'까지: sync → 400ms → 키·SDK → 가장 가까운 panoId 응답 → init
async function readyAt(env, rv, cell, pano = 'P1') {
  rv.sync(cell);
  env.tick(RV_DELAY_MS);
  await flush();
  if (!globalThis.kakao) env.sdkLoaded();
  await flush();
  env.kakao.nearest.at(-1).cb(pano);
  const v = env.kakao.roadviews[0];
  if (v.on?.init && !v.initFired) {
    v.initFired = true;
    env.kakao.fire(v, 'init');
  } else env.kakao.fire(v, 'panoid_changed');
  await flush();
  return v;
}

const links = (html) => [...html.matchAll(/<a\b[^>]*data-rv-link="(\w+)"/g)].map((m) => m[1]);

test('first sync: loading at once; after 400 ms one key request, one SDK script (guide form), kakao.maps.load, one nearest-pano call within 50 m', async (t) => {
  const env = rvEnv(t);
  const rv = initRoadview(env.box, env.deps);
  assert.equal(env.state(), 'idle');
  rv.sync(A);
  // 첫 요청도 바로 loading(창 보임)
  assert.equal(env.state(), 'loading');
  assert.equal(env.box.hidden, false);
  assert.ok(env.msg.innerHTML.includes(RV_UI.loading), env.msg.innerHTML);
  assert.equal(env.fetches.length, 0);
  env.tick(RV_DELAY_MS - 1);
  await flush();
  assert.equal(env.fetches.length, 0); // 400ms 전에는 키도 SDK도 없다
  assert.equal(env.scripts().length, 0);
  env.tick(1);
  await flush();
  assert.deepEqual(env.fetches, ['/api/kakao-key']);
  assert.equal(env.scripts().length, 1);
  assert.equal(env.scripts()[0].src, SDK_SRC);
  env.sdkLoaded();
  await flush();
  assert.equal(env.kakao.loads, 1);
  assert.equal(env.kakao.nearest.length, 1);
  const [{ pos, radius }] = env.kakao.nearest;
  assert.deepEqual([pos.getLat(), pos.getLng(), radius], [37.6, 126.9, 50]);
  assert.equal(RV_RADIUS_M, 50);
  // 다음 구역: 키·script를 다시 받지 않는다
  rv.sync(B);
  env.tick(RV_DELAY_MS);
  await flush();
  assert.equal(env.fetches.length, 1);
  assert.equal(env.scripts().length, 1);
  assert.equal(env.kakao.loads, 1);
  assert.equal(env.kakao.nearest.length, 2);
});

test('three zones within 400 ms: one nearest-pano call, for the last zone only', async (t) => {
  const env = rvEnv(t);
  const rv = initRoadview(env.box, env.deps);
  rv.sync(A);
  env.tick(150);
  rv.sync(B);
  assert.equal(env.state(), 'loading');
  env.tick(150);
  rv.sync(C);
  env.tick(RV_DELAY_MS - 1);
  await flush();
  assert.equal(env.fetches.length, 0);
  env.tick(1);
  await flush();
  env.sdkLoaded();
  await flush();
  assert.equal(env.fetches.length, 1);
  assert.equal(env.kakao.nearest.length, 1);
  assert.deepEqual([env.kakao.nearest[0].pos.getLat(), env.kakao.nearest[0].pos.getLng()], C.ll);
});

test('ready: the Roadview shows the nearest pano, the map marker gets the photo position and view direction; closing and picking the same zone again reopens from memory (0 calls)', async (t) => {
  const env = rvEnv(t);
  const rv = initRoadview(env.box, env.deps);
  const v = await readyAt(env, rv, A, 'P1');
  assert.equal(env.kakao.roadviews.length, 1);
  assert.equal(v.el, env.view); // 창 안 .rv-view에 그린다
  assert.deepEqual(v.panos, ['P1']);
  assert.equal(env.state(), 'ready');
  assert.equal(env.msg.innerHTML, '');
  assert.deepEqual(env.marks.at(-1), ['set', [37.6, 126.9], 0]);
  // 같은 구역을 다시 그려도(점검 범위·강우가 바뀐 그리기) 새로 받지 않는다
  rv.sync(A);
  assert.equal(env.state(), 'ready');
  env.tick(RV_DELAY_MS * 3);
  await flush();
  assert.equal(env.kakao.nearest.length, 1);
  assert.deepEqual(v.panos, ['P1']);
  // 카드를 닫으면(cell null) 창·표지가 닫힌다
  rv.sync(null);
  assert.equal(env.box.hidden, true);
  assert.equal(env.state(), 'idle');
  assert.deepEqual(env.marks.at(-1), ['remove']);
  // 같은 구역을 다시 고르면 기억한 panoId로 다시 연다(getNearestPanoId 0회)
  rv.sync(A);
  assert.equal(env.box.hidden, false);
  assert.equal(env.state(), 'loading');
  env.tick(RV_DELAY_MS);
  await flush();
  assert.equal(env.kakao.nearest.length, 1);
  assert.equal(env.fetches.length, 1);
  assert.equal(env.state(), 'ready'); // 같은 panoId면 바로 보임
  assert.equal(v.relayouts > 0, true); // 숨었다 다시 보인 창의 크기를 다시 잰다
});

test('a second zone reuses the one Roadview: loading, then ready on panoid_changed; the marker follows the new position', async (t) => {
  const env = rvEnv(t);
  const rv = initRoadview(env.box, env.deps);
  const v = await readyAt(env, rv, A, 'P1');
  rv.sync(B);
  assert.equal(env.state(), 'loading');
  assert.deepEqual(env.marks.at(-1), ['remove']); // 앞 구역 표지를 남기지 않는다
  env.tick(RV_DELAY_MS);
  await flush();
  env.kakao.nearest.at(-1).cb('P2');
  assert.deepEqual(v.panos, ['P1', 'P2']);
  assert.equal(env.kakao.roadviews.length, 1);
  assert.equal(env.state(), 'loading');
  env.kakao.fire(v, 'panoid_changed');
  assert.equal(env.state(), 'ready');
  assert.deepEqual(env.marks.at(-1), ['set', [37.61, 126.91], 0]);
});

test('viewpoint_changed turns the cone, position_changed moves the marker', async (t) => {
  const env = rvEnv(t);
  const rv = initRoadview(env.box, env.deps);
  const v = await readyAt(env, rv, A);
  v.vp = { pan: 90, tilt: 0, zoom: 0 };
  env.kakao.fire(v, 'viewpoint_changed');
  assert.deepEqual(env.marks.at(-1), ['set', [37.6, 126.9], 90]);
  v.pos = new env.kakao.maps.LatLng(37.6003, 126.9004);
  env.kakao.fire(v, 'position_changed');
  assert.deepEqual(env.marks.at(-1), ['set', [37.6003, 126.9004], 90]);
  // 창을 닫은 뒤의 늦은 이벤트는 표지를 다시 만들지 않는다
  rv.sync(null);
  const n = env.marks.length;
  env.kakao.fire(v, 'viewpoint_changed');
  assert.equal(env.marks.length, n);
});

test('no pano within 50 m → "none" with the two new-window links; remembered for the session', async (t) => {
  const env = rvEnv(t);
  const rv = initRoadview(env.box, env.deps);
  rv.sync(A);
  env.tick(RV_DELAY_MS);
  await flush();
  env.sdkLoaded();
  await flush();
  env.kakao.nearest[0].cb(null);
  assert.equal(env.state(), 'none');
  assert.equal(env.msg.innerHTML, fallbackHtml(A.ll, 'none'));
  assert.deepEqual(links(env.msg.innerHTML), ['kakao', 'google']);
  assert.equal(env.kakao.roadviews.length, 0); // 사진이 없으면 Roadview를 만들지 않는다
  // 3초 문을 지나도 'none' 그대로
  env.tick(RV_INIT_MS);
  assert.equal(env.state(), 'none');
  rv.sync(null);
  rv.sync(A);
  env.tick(RV_DELAY_MS);
  await flush();
  assert.equal(env.kakao.nearest.length, 1);
  assert.equal(env.state(), 'none');
});

test('key 503 → "error" with the two links, no SDK script; the next zone tries again (one key request per attempt, no timer retry)', async (t) => {
  const env = rvEnv(t, { key: 503 });
  const rv = initRoadview(env.box, env.deps);
  rv.sync(A);
  assert.equal(env.state(), 'loading');
  env.tick(RV_DELAY_MS);
  await flush();
  assert.equal(env.state(), 'error');
  assert.equal(env.msg.innerHTML, fallbackHtml(A.ll, 'error'));
  assert.deepEqual(links(env.msg.innerHTML), ['kakao', 'google']);
  assert.equal(env.scripts().length, 0);
  // 시계로는 다시 시도하지 않는다
  env.tick(RV_SDK_MS * 3);
  await flush();
  assert.equal(env.fetches.length, 1);
  // 같은 구역 다시 그리기(점검 범위·강우 변경)로도 다시 시도하지 않는다
  rv.sync(A);
  env.tick(RV_DELAY_MS);
  await flush();
  assert.equal(env.fetches.length, 1);
  // 다음 구역 선택이 다시 시도한다(여전히 503이면 error, script 없음)
  rv.sync(B);
  env.tick(RV_DELAY_MS);
  await flush();
  assert.equal(env.state(), 'error');
  assert.equal(env.msg.innerHTML, fallbackHtml(B.ll, 'error'));
  assert.equal(env.fetches.length, 2);
  assert.equal(env.scripts().length, 0);
});

// 검토 Minor 3(Ruling 27): 키 받기 일시 실패(503) 뒤 다음 선택에서 키가 오면 SDK script 하나로 정상 진행
test('key 503 then success on the next pick: one key request per attempt, exactly one SDK script, roadview goes ahead', async (t) => {
  const env = rvEnv(t, { key: 503 });
  const rv = initRoadview(env.box, env.deps);
  rv.sync(A);
  env.tick(RV_DELAY_MS);
  await flush();
  assert.equal(env.state(), 'error');
  env.key = 'ok';
  rv.sync(B);
  assert.equal(env.state(), 'loading');
  env.tick(RV_DELAY_MS);
  await flush();
  assert.deepEqual(env.fetches, ['/api/kakao-key', '/api/kakao-key']);
  assert.equal(env.scripts().length, 1);
  assert.equal(env.scripts()[0].src, SDK_SRC);
  env.sdkLoaded();
  await flush();
  assert.equal(env.kakao.nearest.length, 1);
  assert.deepEqual([env.kakao.nearest[0].pos.getLat(), env.kakao.nearest[0].pos.getLng()], B.ll);
  // 성공한 SDK는 다시 받지 않는다
  rv.sync(C);
  env.tick(RV_DELAY_MS);
  await flush();
  assert.equal(env.fetches.length, 2);
  assert.equal(env.scripts().length, 1);
});

// 검토 Minor 3(Ruling 27): SDK script 오류(카카오 도메인 불일치 등) → 실패한 script를 지운 뒤 다음 선택에서 다시 시도(문서에 script는 늘 하나 이하)
test('a failed SDK script is removed; the next pick fetches the key once more and adds one new script', async (t) => {
  const env = rvEnv(t);
  const rv = initRoadview(env.box, env.deps);
  rv.sync(A);
  env.tick(RV_DELAY_MS);
  await flush();
  assert.equal(env.scripts().length, 1);
  const failed = env.scripts()[0];
  failed.onerror?.(new Event('error'));
  await flush();
  assert.equal(env.state(), 'error');
  assert.equal(env.scripts().length, 0); // 실패한 script를 지웠다
  // 같은 구역 다시 고르기(pick)도 사용자 행동이라 다시 시도한다
  rv.pick(A.id);
  rv.sync(A);
  assert.equal(env.state(), 'loading');
  env.tick(RV_DELAY_MS);
  await flush();
  assert.equal(env.fetches.length, 2);
  assert.equal(env.scripts().length, 1);
  assert.notEqual(env.scripts()[0], failed);
  env.sdkLoaded();
  await flush();
  assert.equal(env.kakao.nearest.length, 1);
});

test('no init event within 3 s after the SDK is ready → "error" (no blank window); a late init for the same pick switches to "ready"', async (t) => {
  const env = rvEnv(t);
  const rv = initRoadview(env.box, env.deps);
  rv.sync(A);
  env.tick(RV_DELAY_MS);
  await flush();
  env.sdkLoaded();
  await flush();
  env.kakao.nearest[0].cb('P1');
  env.tick(RV_INIT_MS - 1);
  assert.equal(env.state(), 'loading');
  env.tick(1);
  assert.equal(env.state(), 'error');
  assert.equal(env.msg.innerHTML, fallbackHtml(A.ll, 'error'));
  assert.ok(!env.marks.some(([k]) => k === 'set'));
  // 검토 Minor 2(Ruling 27): 늦게 온 init(지금 고른 구역) → 사진을 보이고 되돌림 링크를 걷는다
  env.kakao.fire(env.kakao.roadviews[0], 'init');
  assert.equal(env.state(), 'ready');
  assert.equal(env.msg.innerHTML, '');
  assert.deepEqual(env.marks.at(-1), ['set', [37.6, 126.9], 0]);
});

test('a late init for an earlier pick does not revive it: the window stays on the zone now picked', async (t) => {
  const env = rvEnv(t);
  const rv = initRoadview(env.box, env.deps);
  rv.sync(A);
  env.tick(RV_DELAY_MS);
  await flush();
  env.sdkLoaded();
  await flush();
  env.kakao.nearest[0].cb('P1');
  env.tick(RV_INIT_MS);
  assert.equal(env.state(), 'error');
  rv.sync(B); // 다른 구역
  env.kakao.fire(env.kakao.roadviews[0], 'init'); // A의 늦은 init
  assert.equal(env.state(), 'loading');
  assert.ok(!env.marks.some(([k]) => k === 'set'));
});

// Step 4 실측 결함 (a): 카카오 getPanoId()는 사진을 다 불러오기 전에도 요청한 panoId를 돌려준다(가짜 kakao도 setPanoId 즉시 바꿈).
// 불러오기가 끝나지 않은 뒤 B를 다시 고르면 고치기 전에는 그 값만 보고 바로 'ready'(창에는 A의 사진)였다. 이제는 이 코드가 실제로 불러옴을 본
// panoId(init·panoid_changed)만 믿고, 끝나지 않은 불러오기 뒤에는 Roadview를 새로 만들어 새 init을 기다린다
test('after a load that never finished, re-picking the zone rebuilds the Roadview and waits for its init (Kakao\'s reported panoId alone is not "ready")', async (t) => {
  const env = rvEnv(t);
  const rv = initRoadview(env.box, env.deps);
  const v1 = await readyAt(env, rv, A, 'P1');
  rv.sync(B);
  env.tick(RV_DELAY_MS);
  await flush();
  env.kakao.nearest.at(-1).cb('P2');
  assert.equal(v1.getPanoId(), 'P2'); // 불러오기 전인데 이미 새 값
  env.tick(RV_INIT_MS); // panoid_changed가 오지 않음 = 끝나지 않은 불러오기
  assert.equal(env.state(), 'error');
  rv.pick(B.id);
  rv.sync(B);
  env.tick(RV_DELAY_MS);
  await flush();
  assert.equal(env.state(), 'loading'); // 고치기 전: 'ready'(A의 사진)
  assert.equal(env.kakao.nearest.length, 2); // 기억한 panoId(B)
  assert.equal(env.kakao.roadviews.length, 2);
  const v2 = env.kakao.roadviews[1];
  assert.deepEqual(v2.panos, ['P2']);
  env.kakao.fire(v1, 'panoid_changed'); // 버린 로드뷰의 늦은 이벤트는 무시
  assert.equal(env.state(), 'loading');
  env.kakao.fire(v2, 'init');
  assert.equal(env.state(), 'ready');
  assert.deepEqual(env.marks.at(-1), ['set', [37.61, 126.91], 0]);
});

test('after a load that never finished, the next zone (not a retry) also gets a fresh Roadview instead of the stuck one', async (t) => {
  const env = rvEnv(t);
  const rv = initRoadview(env.box, env.deps);
  const v1 = await readyAt(env, rv, A, 'P1');
  rv.sync(B);
  env.tick(RV_DELAY_MS);
  await flush();
  env.kakao.nearest.at(-1).cb('P2');
  env.tick(RV_INIT_MS);
  assert.equal(env.state(), 'error');
  rv.sync(A); // 다른 구역(기억한 P1)
  env.tick(RV_DELAY_MS);
  await flush();
  assert.equal(env.state(), 'loading');
  assert.deepEqual(v1.panos, ['P1', 'P2']); // 멈춘 로드뷰에는 더 요청하지 않는다(고치기 전: P1을 다시 요청)
  assert.equal(env.kakao.roadviews.length, 2);
  env.kakao.fire(env.kakao.roadviews[1], 'init');
  assert.equal(env.state(), 'ready');
  // 정상으로 불러온 사진끼리는 그대로 재사용(B 대신 C를 정상으로 불러온 뒤 A로 돌아가면 setPanoId + panoid_changed)
  rv.sync(C);
  env.tick(RV_DELAY_MS);
  await flush();
  env.kakao.nearest.at(-1).cb('P3');
  const v2 = env.kakao.roadviews[1];
  env.kakao.fire(v2, 'panoid_changed');
  assert.equal(env.state(), 'ready');
  rv.sync(A);
  env.tick(RV_DELAY_MS);
  await flush();
  assert.deepEqual(v2.panos, ['P1', 'P3', 'P1']);
  assert.equal(env.state(), 'loading');
  env.kakao.fire(v2, 'panoid_changed');
  assert.equal(env.state(), 'ready');
  assert.equal(env.kakao.roadviews.length, 2);
});

// 수정 3회차(재검토 Important, 2회차 퇴행): A 'ready' → B 고름(setPanoId(B) 불러오는 중) → 3초 안에 A를 다시 고름. 고치기 전에는 shownPano가
// 아직 A라 지름길이 setPanoId(A) 없이 'ready'였고, 뒤이어 B 불러오기가 끝나 창에 B의 사진·지도 표지가 B로 갔다(요청 ['P1','P2']로 끝).
// 이제 지름길은 "불러온 panoId = 마지막 요청 = 이 열기"일 때만이고, 요청이 진행 중인 Roadview는 새로 만들어(실측: 카카오는 진행 중인 요청 뒤의
// setPanoId를 무시하기도 하고 앞 요청을 취소하기도 함) B의 늦은 이벤트가 상태·표지를 바꾸지 못한다
test('re-picking A while B is still loading: no stale shortcut, B\'s late load events neither flip the state nor move the marker, A loads on a fresh Roadview', async (t) => {
  const env = rvEnv(t);
  const rv = initRoadview(env.box, env.deps);
  const v1 = await readyAt(env, rv, A, 'P1');
  rv.sync(B);
  env.tick(RV_DELAY_MS);
  await flush();
  env.kakao.nearest.at(-1).cb('P2');
  assert.deepEqual(v1.panos, ['P1', 'P2']); // B 요청, 불러오기 이벤트 아직 없음
  const sets = () => env.marks.filter(([k]) => k === 'set').length;
  const setsBefore = sets();
  rv.sync(A); // 3초 안에 A를 다시 고름(다른 구역이라 pick 없이도 연다)
  env.tick(RV_DELAY_MS);
  await flush();
  assert.equal(env.state(), 'loading'); // 고치기 전: 'ready'(지름길)
  assert.equal(env.kakao.nearest.length, 2); // A는 기억한 panoId
  // B의 늦은 불러오기 이벤트: 상태도 표지도 그대로
  env.kakao.fire(v1, 'panoid_changed');
  env.kakao.fire(v1, 'position_changed');
  env.kakao.fire(v1, 'viewpoint_changed');
  assert.equal(env.state(), 'loading');
  assert.equal(sets(), setsBefore);
  // A는 새 Roadview에서 불러온다
  assert.equal(env.kakao.roadviews.length, 2);
  const v2 = env.kakao.roadviews[1];
  assert.deepEqual(v2.panos, ['P1']);
  env.kakao.fire(v2, 'init');
  assert.equal(env.state(), 'ready');
  assert.deepEqual(env.marks.at(-1), ['set', [37.6, 126.9], 0]);
  // 버린 Roadview의 이벤트는 그 뒤에도 표지를 옮기지 않는다
  const n = env.marks.length;
  env.kakao.fire(v1, 'position_changed');
  assert.equal(env.marks.length, n);
  // 진행 중인 요청이 없으면 지름길·재사용은 그대로: 닫고 같은 구역 다시 열기 → setPanoId 없이 'ready'
  rv.sync(null);
  rv.sync(A);
  env.tick(RV_DELAY_MS);
  await flush();
  assert.equal(env.state(), 'ready');
  assert.deepEqual(v2.panos, ['P1']);
  assert.equal(env.kakao.roadviews.length, 2);
});

// 검토 Minor 2(Ruling 27): 'error'인 구역을 다시 고르면(사용자 행동) 기억한 panoId로 다시 연다. 다시 그리기만으로는 다시 시도하지 않는다
test('re-picking the same zone in "error" retries with the remembered panoId (no new nearest call); a plain redraw does not', async (t) => {
  const env = rvEnv(t);
  const rv = initRoadview(env.box, env.deps);
  rv.sync(A);
  env.tick(RV_DELAY_MS);
  await flush();
  env.sdkLoaded();
  await flush();
  env.kakao.nearest[0].cb('P1');
  env.tick(RV_INIT_MS);
  assert.equal(env.state(), 'error');
  // 다시 그리기(같은 구역, pick 없음): 그대로 error, 호출 없음
  rv.sync(A);
  assert.equal(env.state(), 'error');
  env.tick(RV_DELAY_MS + RV_INIT_MS);
  await flush();
  assert.equal(env.state(), 'error');
  assert.equal(env.kakao.roadviews.length, 1);
  // 같은 구역을 다시 고른다
  rv.pick(A.id);
  rv.sync(A);
  assert.equal(env.state(), 'loading');
  env.tick(RV_DELAY_MS);
  await flush();
  assert.equal(env.kakao.nearest.length, 1); // 기억한 panoId
  assert.equal(env.kakao.roadviews.length, 2); // 초기화되지 않은 로드뷰는 새로 만든다
  const v2 = env.kakao.roadviews[1];
  assert.deepEqual(v2.panos, ['P1']);
  env.kakao.fire(env.kakao.roadviews[0], 'init'); // 버린 로드뷰의 늦은 init은 무시
  assert.equal(env.state(), 'loading');
  env.kakao.fire(v2, 'init');
  assert.equal(env.state(), 'ready');
  // 'ready'인 구역을 다시 골라도 다시 열지 않는다
  rv.pick(A.id);
  rv.sync(A);
  assert.equal(env.state(), 'ready');
  // 'none'은 다시 시도하지 않는다(결과가 확정)
  rv.sync(B);
  env.tick(RV_DELAY_MS);
  await flush();
  env.kakao.nearest.at(-1).cb(null);
  assert.equal(env.state(), 'none');
  rv.pick(B.id);
  rv.sync(B);
  assert.equal(env.state(), 'none');
});

test('an SDK that never calls back (kakao.maps.load) → "error" after the SDK time limit', async (t) => {
  const env = rvEnv(t, { kakao: fakeKakao({ loadCalls: false }) });
  const rv = initRoadview(env.box, env.deps);
  rv.sync(A);
  env.tick(RV_DELAY_MS);
  await flush();
  env.sdkLoaded();
  await flush();
  env.tick(RV_SDK_MS - 1);
  await flush();
  assert.equal(env.state(), 'loading');
  env.tick(1);
  await flush();
  assert.equal(env.state(), 'error');
});

// Task 7 발견(Ruling 33): ✕는 창·지도 표지만 닫고 카드는 열린 채 둔다. 다만 창이 장애물에서 빠지므로 카드를 다시 둔다(onLayout = panel.reposition:
// 창 때문에 범례를 덮던 카드가 이제 비킬 수 있으면 비킨다, Review Focus 3). 고치기 전에는 onLayout을 부르지 않아 카드가 범례를 계속 덮었다
test('✕ closes only the window and the map marker (the card stays open and is re-placed); later redraws of the same zone keep it closed until the zone is picked again', async (t) => {
  const env = rvEnv(t);
  const rv = initRoadview(env.box, env.deps);
  await readyAt(env, rv, A);
  const layout = env.calls.layout;
  env.close.click();
  assert.equal(env.box.hidden, true);
  assert.equal(env.state(), 'idle');
  assert.deepEqual(env.marks.at(-1), ['remove']);
  assert.equal(env.calls.closed, 1); // 초점을 카드로 돌리는 쪽에 알린다(그대로)
  assert.equal(env.calls.layout, layout + 1); // 창이 장애물에서 빠졌으니 카드를 다시 둔다
  assert.deepEqual(rv.obstacles(), []);
  // 점검 범위·강우가 바뀐 다시 그리기(같은 구역)로는 다시 열리지 않는다
  rv.sync(A);
  assert.equal(env.box.hidden, true);
  // 같은 구역을 다시 고르면(지도·목록) 기억값으로 다시 연다
  rv.pick(A.id);
  rv.sync(A);
  assert.equal(env.box.hidden, false);
  env.tick(RV_DELAY_MS);
  await flush();
  assert.equal(env.kakao.nearest.length, 1);
  assert.equal(env.state(), 'ready');
  // 다른 구역을 고르면 ✕ 기억은 지워진다
  env.close.click();
  rv.sync(B);
  assert.equal(env.box.hidden, false);
});

// Ruling 24 개정: 작은 창 = 단단한 장애물, 크게 보기 창 = 무른 장애물(soft: 카드가 비킬 수 있을 때만 비킴). 겹치면 두 크기 모두 창이 카드 위(main.css)
test('⤢ toggles the size class and aria-pressed; small = hard obstacle, enlarged = soft obstacle; the card is re-placed both ways', async (t) => {
  const env = rvEnv(t);
  const rv = initRoadview(env.box, env.deps);
  assert.deepEqual(rv.obstacles(), []); // 닫힌 창은 장애물이 아니다
  const v = await readyAt(env, rv, A);
  assert.deepEqual(rv.obstacles(), [RECT]);
  assert.equal(env.size.attrs['aria-label'], RV_UI.enlarge);
  assert.equal(env.size.attrs['aria-pressed'], 'false');
  const relayouts = v.relayouts;
  const big = { x: 390, y: 150, w: 400, h: 270 }; // 지도 800×540의 50%(오른쪽 10, 아래 120)
  Object.assign(env.box, { offsetLeft: big.x, offsetTop: big.y, offsetWidth: big.w, offsetHeight: big.h });
  const layout0 = env.calls.layout;
  env.size.click();
  assert.equal(env.box.classList.contains('rv-big'), true);
  assert.equal(env.size.attrs['aria-pressed'], 'true');
  assert.deepEqual(rv.obstacles(), [{ ...big, soft: true }]);
  assert.equal(v.relayouts, relayouts + 1); // 로드뷰가 새 크기에 맞춘다
  assert.equal(env.calls.layout, layout0 + 1); // 카드가 큰 창을 비킬 수 있으면 비키게 다시 둔다
  Object.assign(env.box, { offsetLeft: RECT.x, offsetTop: RECT.y, offsetWidth: RECT.w, offsetHeight: RECT.h });
  const layout = env.calls.layout;
  env.size.click();
  assert.equal(env.box.classList.contains('rv-big'), false);
  assert.equal(env.size.attrs['aria-pressed'], 'false');
  assert.deepEqual(rv.obstacles(), [RECT]);
  assert.equal(env.calls.layout, layout + 1); // 작은 창이 다시 단단한 장애물 → 카드 다시 두기
  // 닫으면 작은 창으로 돌아간다
  env.size.click();
  rv.sync(null);
  assert.equal(env.box.classList.contains('rv-big'), false);
});

test('opening the window asks the card to re-place, and pans the map when the picked zone sits under the window', async (t) => {
  const env = rvEnv(t);
  const rv = initRoadview(env.box, env.deps);
  env.setAnchor({ x: 600, y: 300, r: 3 });
  rv.sync(A);
  assert.equal(env.calls.layout, 1);
  // 여백 = 칸 반 폭 3 + 8. 왼쪽으로 141(600 − 459) vs 위로 91(300 − 209) → 위로
  assert.deepEqual(env.pans, [[0, 91]]);
  // 창 밖 구역은 옮기지 않는다
  env.setAnchor({ x: 100, y: 300, r: 3 });
  rv.sync(B);
  assert.deepEqual(env.pans, [[0, 91]]);
  // avoid(): 구역 상세가 지도를 옮긴 뒤 다시 본다(여백 8: 왼쪽으로 18 vs 위로 188 → 왼쪽)
  env.setAnchor({ x: 480, y: 400, r: 0 });
  rv.avoid();
  assert.deepEqual(env.pans.at(-1), [18, 0]);
});

// Step 4 실측 결함 (c): 고정 아래 120px은 1200×800·1280×800에서 띠 범례(높이 134px) 위 39px를 덮었다. 창 아래 끝을 잰 확대·축소 단추 위 끝과
// 지도 위에 뜬 띠 범례 위 끝 중 높은 쪽보다 RV_FLOOR_GAP 위에 둔다. 값은 실측 페이지 좌표(지도 안쪽 아래 끝 · 확대·축소 단추 위 · 띠 위)
test('rvBottom: the window bottom stays above the zoom buttons and the floating strip legend (measured 1200–1920 geometry)', () => {
  assert.equal(RV_FLOOR_GAP, 12);
  // 1200×800: 지도 아래 787, 단추 680, 띠 628 → 787 − 628 + 12 = 171(고치기 전 120 → 띠 위 39px 덮음)
  assert.equal(rvBottom({ mapBottom: 787, zoomTop: 680, stripTop: 628 }), 171);
  // 1280×800: 지도 아래 754, 단추 647, 띠 595 → 171
  assert.equal(rvBottom({ mapBottom: 754, zoomTop: 647, stripTop: 595 }), 171);
  // 1366×768: 띠(653)가 단추(647)보다 아래 → 단추 기준 754 − 647 + 12 = 119
  assert.equal(rvBottom({ mapBottom: 754, zoomTop: 647, stripTop: 653 }), 119);
  // 1920×1080: 띠 없음 → 단추 기준 904 − 797 + 12 = 119
  assert.equal(rvBottom({ mapBottom: 904, zoomTop: 797, stripTop: null }), 119);
  // 잰 값이 없으면 null(main.css 기본 120px)
  assert.equal(rvBottom({ mapBottom: 904, zoomTop: null, stripTop: null }), null);
  assert.equal(rvBottom({ mapBottom: NaN, zoomTop: 797, stripTop: null }), null);
  // 소수 좌표는 올림(겹치지 않는 쪽)
  assert.equal(rvBottom({ mapBottom: 787.4, zoomTop: 680, stripTop: 627.6 }), 172);
  for (const [w, mapBottom, stripTop, zoomTop] of [[1200, 787, 628, 680], [1280, 754, 595, 647]]) {
    const b = rvBottom({ mapBottom, zoomTop, stripTop });
    assert.ok(mapBottom - b <= stripTop - RV_FLOOR_GAP, `${w}: window bottom ${mapBottom - b} above strip ${stripTop}`);
    assert.ok(mapBottom - b <= zoomTop - RV_FLOOR_GAP, `${w}: above the zoom buttons`);
  }
});

test('the window takes its bottom from bottomOf when it opens, resizes or the layout is re-measured (card re-placed only when the rect changes)', async (t) => {
  const env = rvEnv(t);
  let bottom = 171;
  const rv = initRoadview(env.box, { ...env.deps, bottomOf: () => bottom });
  rv.sync(A);
  assert.equal(env.box.style.bottom, '171px');
  assert.equal(env.box.style.maxHeight, 'calc(100% - 181px)');
  assert.deepEqual(rv.obstacles(), [RECT]);
  // 지도 크기·범례가 바뀐 뒤 measure(): 아래 위치를 다시 정하고, 사각형이 바뀌었으면 카드를 다시 둔다
  const layout = env.calls.layout;
  bottom = 119;
  Object.assign(env.box, { offsetTop: RECT.y + 52 });
  rv.measure();
  assert.equal(env.box.style.bottom, '119px');
  assert.deepEqual(rv.obstacles(), [{ ...RECT, y: RECT.y + 52 }]);
  assert.equal(env.calls.layout, layout + 1);
  rv.measure(); // 그대로면 카드를 옮기지 않는다
  assert.equal(env.calls.layout, layout + 1);
  // 잰 값이 없으면 inline 값을 비워 main.css 기본(120px)
  bottom = null;
  rv.measure();
  assert.equal(env.box.style.bottom, '');
  assert.equal(env.box.style.maxHeight, '');
});

test('panOutOf: the smaller move (left or up) that clears the window rect, nothing when outside or unknown', () => {
  assert.equal(panOutOf(null, RECT, 8), null);
  assert.equal(panOutOf({ x: 600, y: 300 }, null, 8), null);
  assert.equal(panOutOf({ x: 100, y: 300 }, RECT, 8), null);
  assert.equal(panOutOf({ x: 600, y: 100 }, RECT, 8), null);
  assert.deepEqual(panOutOf({ x: 600, y: 300 }, RECT, 8), { dx: 0, dy: 88 });
  assert.deepEqual(panOutOf({ x: 480, y: 400 }, RECT, 8), { dx: 18, dy: 0 });
  // 여백 안(창 가장자리 8px 밖)도 비킨다
  assert.deepEqual(panOutOf({ x: 465, y: 400 }, RECT, 8), { dx: 3, dy: 0 });
});

test('the small window as a card obstacle: placeCard keeps the card off it next to the zone', async (t) => {
  const env = rvEnv(t);
  const rv = initRoadview(env.box, env.deps);
  rv.sync(A);
  const BOX = { w: 800, h: 540 };
  const CARD = { w: 360, h: 300 };
  const hit = (p, o) => p.left < o.x + o.w && o.x < p.left + CARD.w && p.top < o.y + o.h && o.y < p.top + (p.h ?? CARD.h);
  // 가운데 구역: 오른쪽 자리는 창에 걸쳐 구역 왼쪽으로
  assert.ok(hit(placeCard({ x: 400, y: 270 }, CARD, BOX, 15), RECT));
  const p = placeCard({ x: 400, y: 270 }, CARD, BOX, 15, rv.obstacles());
  assert.ok(!hit(p, RECT), JSON.stringify(p));
  // 여러 구역 자리: 카드가 창을 덮지 않는다(구역 옆 → 장애물 옆 → 구역 아래·위)
  for (const [x, y] of [[500, 60], [650, 150], [420, 380], [100, 100], [200, 450]]) {
    const q = placeCard({ x, y }, CARD, BOX, 15, rv.obstacles());
    assert.ok(!hit(q, RECT), JSON.stringify({ x, y, q }));
  }
});

test('narrow screens (900 px or less): sync does nothing (no window, no key, no SDK); turning narrow closes an open window', async (t) => {
  const env = rvEnv(t, { narrow: true });
  const rv = initRoadview(env.box, env.deps);
  rv.sync(A);
  assert.equal(env.box.hidden, true);
  assert.equal(env.state(), 'idle');
  env.tick(RV_DELAY_MS * 5);
  await flush();
  assert.equal(env.fetches.length, 0);
  assert.equal(env.scripts().length, 0);
  // 넓은 화면에서 연 창은 좁아지면 닫힌다(표지도)
  env.media.matches = false;
  await readyAt(env, rv, A);
  env.media.matches = true;
  for (const fn of env.media.listeners) fn({ matches: true });
  assert.equal(env.box.hidden, true);
  assert.deepEqual(env.marks.at(-1), ['remove']);
});

test('key or SDK failures never leak as unhandled promise rejections, and each ends in "error"', async (t) => {
  const leaks = [];
  const onLeak = (e) => leaks.push(e);
  process.on('unhandledRejection', onLeak);
  t.after(() => process.off('unhandledRejection', onLeak));
  t.mock.timers.enable({ apis: ['setTimeout'] });
  keepGlobals(t);
  const cases = [['reject', null], ['badjson', null], ['nokey', null], ['ok', 'scripterror'], ['ok', 'nokakao'], ['ok', 'loadthrows']];
  for (const [key, sdk] of cases) {
    const kakao = fakeKakao();
    if (sdk === 'loadthrows') kakao.maps.load = () => { throw new Error('load failed'); };
    const env = rvEnv(t, { key, kakao, timers: false, snap: false });
    const rv = initRoadview(env.box, env.deps);
    rv.sync(A);
    env.tick(RV_DELAY_MS);
    await flush();
    if (sdk === 'scripterror') env.scripts()[0].onerror?.(new Event('error'));
    else if (sdk === 'nokakao') env.scripts()[0].onload?.();
    else if (sdk) env.sdkLoaded();
    await flush();
    assert.equal(env.state(), 'error', `${key} ${sdk}`);
    assert.deepEqual(links(env.msg.innerHTML), ['kakao', 'google'], `${key} ${sdk}`);
    // 시간 제한이 나중에 와도 새지 않는다
    env.tick(RV_SDK_MS + RV_INIT_MS);
    await flush();
  }
  assert.deepEqual(leaks, []);
});

test('pointer, wheel and click events inside the window do not reach the map (no drag, zoom or storm-centre click)', (t) => {
  const env = rvEnv(t);
  initRoadview(env.box, env.deps);
  for (const type of ['mousedown', 'pointerdown', 'touchstart', 'click', 'dblclick', 'wheel', 'contextmenu']) {
    let stopped = 0;
    for (const fn of env.box.listeners[type] ?? []) fn({ type, stopPropagation() { stopped += 1; } });
    assert.ok(stopped > 0, type);
  }
});

test('roadview wording: labels and the loading line are formal, free of internal codes; the buttons carry their labels', (t) => {
  assert.deepEqual({ ...RV_UI }, { label: '구역 가운데 로드뷰', loading: '로드뷰 불러오는 중', enlarge: '크게 보기', close: '닫기' });
  // 담당자 탭 금지어(street.test·view_panel.test와 같은 목록)
  const BANNED = /점수|구 평균|서울 평균|배수|위험도|상대 위험|확률|모형값|조건 유사도|영향도|평균의 [\d.]+배|때문/;
  for (const s of Object.values(RV_UI)) {
    assert.ok(isFormalLine(s), s);
    assert.ok(!INTERNAL_RE.test(s), s);
    assert.ok(!BANNED.test(s), s);
  }
  const env = rvEnv(t);
  initRoadview(env.box, env.deps);
  assert.equal(env.box.attrs['aria-label'], RV_UI.label);
  assert.equal(env.size.attrs['aria-label'], RV_UI.enlarge);
  assert.equal(env.close.attrs['aria-label'], RV_UI.close);
});

test('map marker (Leaflet): a non-interactive div icon = position dot + cone (street.coneSvg) centred on the photo position; set() turns it, remove() drops it', (t) => {
  const had = Object.hasOwn(globalThis, 'L');
  const orig = globalThis.L;
  const log = [];
  const el = { innerHTML: '' };
  globalThis.L = {
    divIcon: (o) => ({ divIcon: o }),
    marker: (ll, o) => {
      const mk = {
        ll, o, added: null,
        addTo(m) { this.added = m; log.push(['add', ll]); el.innerHTML = o.icon.divIcon.html; return this; },
        setLatLng(x) { this.ll = x; log.push(['move', x]); return this; },
        getElement: () => el,
        remove() { log.push(['remove']); return this; },
      };
      log.push(['marker', mk]);
      return mk;
    },
  };
  t.after(() => { if (had) globalThis.L = orig; else delete globalThis.L; });
  const map = { id: 'map' };
  const m = roadviewMarker(map);
  m.remove(); // 없을 때 지우기는 아무것도 하지 않는다
  assert.deepEqual(log, []);
  m.set([37.6, 126.9], 30);
  const mk = log[0][1];
  assert.equal(mk.added, map);
  assert.deepEqual(mk.ll, [37.6, 126.9]);
  assert.equal(mk.o.interactive, false);
  assert.equal(mk.o.keyboard, false);
  const icon = mk.o.icon.divIcon;
  assert.equal(icon.className, 'rv-marker');
  assert.deepEqual([icon.iconSize, icon.iconAnchor], [[40, 40], [20, 20]]);
  assert.ok(icon.html.includes('class="rv-pos"'), icon.html);
  assert.ok(icon.html.endsWith(coneSvg(30)), icon.html);
  m.set([37.6001, 126.9001], 120);
  assert.deepEqual(log.at(-1), ['move', [37.6001, 126.9001]]);
  assert.ok(el.innerHTML.endsWith(coneSvg(120)));
  assert.equal(log.filter(([k]) => k === 'marker').length, 1); // 표지는 하나
  m.remove();
  assert.deepEqual(log.at(-1), ['remove']);
  m.set([37.6, 126.9], 0);
  assert.equal(log.filter(([k]) => k === 'marker').length, 2);
});

test('index.html: the window sits inside the map (idle, hidden) with the roadview slot, the message line and the two round buttons', () => {
  const html = readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8');
  const map = html.indexOf('<div id="map"');
  const box = html.indexOf('<div id="rv-mini"');
  const mapEnd = html.indexOf('</div>', html.indexOf('class="rv-btns"'));
  assert.ok(map >= 0 && box > map && !html.slice(map, box).includes('</div>'), 'rv-mini inside #map');
  assert.match(html, /<div id="rv-mini" class="rv-mini" data-rv-state="idle" role="region" hidden>/);
  for (const part of ['<div class="rv-view"></div>', '<div class="rv-msg" role="status"></div>', 'class="rv-btn rv-size"', 'class="rv-btn rv-close"']) {
    assert.ok(html.slice(box, mapEnd).includes(part), part);
  }
  // smoke가 세는 값(loading·error, 링크 주소)은 그릴 때만 생긴다
  assert.ok(!/data-rv-state="(loading|error)"/.test(html));
  assert.ok(!html.includes('map.kakao.com/link/roadview/'));
});

test('main.css: small 320×200 window at the bottom right above the zoom buttons, enlarged to half the map, round dark buttons, above the card at both sizes, hidden on narrow screens', () => {
  const css = readFileSync(new URL('../../web/css/main.css', import.meta.url), 'utf8');
  const rule = (sel) => {
    const i = css.indexOf(`${sel} {`);
    assert.ok(i >= 0, sel);
    return css.slice(i, css.indexOf('}', i));
  };
  const mini = rule('.rv-mini');
  for (const d of ['position: absolute;', 'right: 10px;', 'bottom: 120px;', 'width: 320px;', 'height: 200px;']) assert.ok(mini.includes(d), d);
  const big = rule('.rv-mini.rv-big');
  for (const d of ['width: 50%;', 'height: 50%;']) assert.ok(big.includes(d), d);
  const btn = rule('.rv-btn');
  assert.ok(btn.includes('border-radius: 50%;'), btn);
  assert.match(btn, /background: rgba\(0, ?0, ?0, ?0?\.\d+\);/);
  // 쌓는 순서(Ruling 24 개정): 지도 조작 단추·시나리오 표지(1000) < 구역 카드(1010) < 로드뷰 창(작게·크게 모두). 카드가 창을 비키지 못하면
  // 창이 카드 위라 창 안 카카오 로고·저작권 표시가 가리지 않는다
  assert.match(css, /\.zone-panel \{\s*position: absolute; left: 8px; top: 8px; z-index: 1010;/);
  const z = Number(mini.match(/z-index: (\d+);/)?.[1]);
  assert.ok(z > 1010 && z < 1100, `rv-mini z-index ${z}`); // 카드 위, 좁은 화면 시트(1100) 아래
  assert.ok(!/z-index/.test(big), big); // 크게 보기도 같은 층
  assert.match(css, /@media \(max-width: 900px\) \{[^@]*\.rv-mini \{ display: none; \}/);
  assert.match(css, /\.rv-mini\[data-rv-state="ready"\] \.rv-msg \{ display: none; \}/);
});

test('view_scenario wiring: roadview.sync at the panel.render spot, the window in the card obstacles, the card hiding closes the window, picks clear ✕', () => {
  const src = readFileSync(new URL('../../web/js/view_scenario.js', import.meta.url), 'utf8');
  const render = src.indexOf('panel.render({');
  const sync = src.indexOf('roadview.sync(', render);
  assert.ok(render > 0 && sync > render && sync - render < 600, 'roadview.sync right after panel.render');
  assert.match(src, /initPanel\(root, ctx, setState, onError, anchorOf, [^,]+, \(\) => \[\.\.\.stormObstacles\(\), \.\.\.roadview\.obstacles\(\)\], \(\) => roadview\.sync\(null\)\)/);
  assert.match(src, /roadview\.pick\(id\)/);
});
