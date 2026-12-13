// 화면 상태 순수 모듈(state.js) 시험.
// URL 해시 읽기·쓰기(parseHash·toHash), 동 표시 상태(dongStatus), 자료 경로(resolveDataBase)를 본다.
// 오래되거나 깨진 해시, 없는 구·동 코드는 기본값으로 돌아가고 NaN이 남지 않아야 한다(Review Focus 4, D15).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  VIEWS, DEFAULT_STATE, SECTIONS, TABS, tabOf, parseHash, toHash, dongStatus, resolveDataBase, scrollOnRender, plainClick, sectionOfHref,
} from '../../web/js/state.js';

// 계획 Task 17 Step 1의 시험(F12: 보기 risk_seoul 폐지, 옛 구별 예보 u<mm>는 강우 미적용으로 연다, 기본 점검 범위 5%)
const META = { gu: [{ gu_cd: '11380' }, { gu_cd: '11410' }], presets: [{ id: 'p2022' }, { id: 'p2025' }] };
// 12-13 사용자 결정: 기본 강우 시나리오 = 기상청 예보 앞으로 3일(fcall). 해시에 rain이 없을 때만 쓰고, 읽지 못하는 rain 값은 전처럼 강우 미적용(none)
const FCALL = { kind: 'forecast', mode: 'all' };
const NONE = { kind: 'none' };
test('empty hash -> defaults', () => assert.deepEqual(parseHash('', META), DEFAULT_STATE));
test('canonical round trip', () => { const h = '#s3/gu=11380/rain=p2025/budget=10/view=risk_gu'; assert.equal(toHash(parseHash(h, META)), h); });
test('views', () => { assert.equal(parseHash('#s3/view=risk_seoul', META).view, 'risk_gu'); assert.equal(parseHash('#s3/view=rain', META).view, 'rain'); });
test('storm and legacy uniform parse', () => { assert.deepEqual(parseHash('#s3/rain=storm:37.64,126.915,90,3', META).rain, { kind: 'storm', center: [37.64, 126.915], peakMm: 90, radiusKm: 3 });
  assert.deepEqual(parseHash('#s3/rain=u60', META).rain, { kind: 'none' }); });
// F6: s9가 절이 되어 없는 절 예시를 #s10으로, 기본 절을 s3으로 바꿨다. 화면 v3 Task 7: s10·s11이 절이 되어 없는 절 예시를 #s12로
// 12-13: 깨진 rain 값은 기본(앞으로 3일)이 아니라 전처럼 강우 미적용으로 연다(링크에 있던 rain 값의 뜻을 바꾸지 않는다)
test('broken values fall back', () => { const s = parseHash('#s12/gu=99999/budget=7/rain=storm:abc/view=zz', META);
  assert.equal(s.section, 's3'); assert.equal(s.gu, null); assert.equal(s.budget, 0.05); assert.deepEqual(s.rain, NONE); assert.equal(s.view, 'risk_gu'); });

// F12 계획 Step 1의 시험. 12-13: 기본 강우가 적용 안 함 → 기상청 예보 앞으로 3일로 바뀌었다. 해시 쓰기 규칙은 그대로(rain은 기본값이어도 늘 쓴다)
const meta0 = META;
test('default rain is the 3-day forecast and is written as rain=fcall; rain=none links still open as none', () => {
  assert.deepEqual(parseHash('', meta0).rain, FCALL);
  assert.equal(toHash(DEFAULT_STATE), '#s3/rain=fcall/budget=5/view=risk_gu');
  assert.deepEqual(parseHash('#s3/rain=fcall/budget=5/view=risk_gu', meta0), DEFAULT_STATE);
  for (const h of ['#s3/gu=11380/rain=none/budget=10/view=risk_gu', '#s3/gu=11410/rain=none/budget=20/view=rain']) {
    assert.deepEqual(parseHash(h, meta0).rain, NONE, h);
    assert.equal(toHash(parseHash(h, meta0)), h);
  }
});
// 12-13: rain이 없는 해시만 새 기본(앞으로 3일)으로 열고, 해시에 쓰면 rain=fcall이 붙는다. 링크에 이미 있는 rain 값은 읽을 수 있든 없든 전과 같은 뜻이다
// (읽지 못하는 값·옛 구별 예보 u<mm> = 강우 미적용)
test('a hash without rain opens the 3-day forecast; a rain value already in a link keeps its old meaning', () => {
  for (const h of ['#s3', '#s3/gu=11380/budget=10/view=risk_gu', '#s4/gu=11410/budget=5/dong=1141055100/view=rain', '#s11']) assert.deepEqual(parseHash(h, META).rain, FCALL, h);
  assert.equal(toHash(parseHash('#s3/gu=11380/budget=10/view=risk_gu', META)), '#s3/gu=11380/rain=fcall/budget=10/view=risk_gu');
  const old = { none: NONE, p2025: { kind: 'preset', id: 'p2025' }, fc24: { kind: 'forecast', mode: 'h24' }, fx60: { kind: 'fxassume', mm: 60 },
    u60: NONE, zz: NONE, 'storm:abc': NONE, p2030: NONE, '': NONE };
  for (const [tok, rain] of Object.entries(old)) assert.deepEqual(parseHash(`#s3/gu=11380/rain=${tok}/budget=10/view=risk_gu`, META).rain, rain, tok);
});
test('legacy u<mm> opens as none', () => assert.deepEqual(parseHash('#s3/gu=11380/rain=u60/budget=10/view=risk_gu', meta0).rain, { kind: 'none' }));
test('risk_seoul opens as risk_gu', () => assert.equal(parseHash('#s3/gu=11380/rain=p2025/budget=10/view=risk_seoul', meta0).view, 'risk_gu'));
test('cell param parses, round-trips, and rejects bad ids', () => {
  const h = '#s3/gu=11380/rain=none/budget=5/cell=945900_1954300/view=risk_gu';
  assert.equal(parseHash(h, meta0).cell, '945900_1954300');
  assert.equal(toHash(parseHash(h, meta0)), h);
  const both = '#s4/gu=11380/rain=p2022/budget=10/dong=1138065000/cell=945900_1954300/view=risk_gu'; // dong 다음 cell, 마지막 view
  assert.equal(toHash(parseHash(both, meta0)), both);
  assert.equal(toHash(parseHash('#s3/cell=945900_1954300/dong=1138065000', meta0)), '#s3/rain=fcall/budget=5/dong=1138065000/cell=945900_1954300/view=risk_gu');
  for (const c of ['', 'abc', '945900_1954301', '945901_1954300', '945900-1954300', '945900_', '_1954300', '00_00x', ' 945900_1954300', '945900_1954300_1'])
    assert.equal(parseHash(`#s3/cell=${c}`, meta0).cell, null, c);
  assert.equal(parseHash('#s3', meta0).cell, null);
  assert.equal(toHash({ ...DEFAULT_STATE, cell: null }), '#s3/rain=fcall/budget=5/view=risk_gu');
});
// 대상 구는 처음에 고르지 않은 상태(null)다. 사용자가 고르기 전에는 어느 구의 순위도 그리지 않는다(2026-12-06 사용자 요청)
test('no gu is chosen until the user picks one; a null gu is left out of the hash', () => {
  assert.equal(DEFAULT_STATE.gu, null);
  for (const h of ['', '#s3', '#s3/gu=', '#s3/gu=99999', '#s3/gu=11380x', '#s4/dong=1138065000']) assert.equal(parseHash(h, meta0).gu, null, h);
  assert.equal(toHash({ ...DEFAULT_STATE, gu: null }), '#s3/rain=fcall/budget=5/view=risk_gu');
  assert.equal(toHash({ ...DEFAULT_STATE, gu: '11410' }), '#s3/gu=11410/rain=fcall/budget=5/view=risk_gu');
  for (const h of ['#s3/rain=p2025/budget=10/view=risk_gu', '#s4/rain=none/budget=5/dong=1138065000/view=risk_gu']) assert.equal(toHash(parseHash(h, meta0)), h);
});
test('unknown rain tokens open as none', () => {
  for (const r of ['zz', 'gu', 'u', 'u62.5', 'p2030', 'NONE', 'none ', 'storm', 'p2022x'])
    assert.deepEqual(parseHash(`#s3/rain=${r}`, meta0).rain, { kind: 'none' }, r);
});
test('toHash refuses the per-gu forecast input kind (not part of the hash any more)', () => {
  assert.throws(() => toHash({ ...DEFAULT_STATE, rain: { kind: 'gu', mmByGu: {}, defaultMm: 60 } }), RangeError);
});
// 예보 Task 4: 기상청 예보(fc24 = 앞으로 24시간, fcall = 앞으로 3일. 12-13 전 이름 "일주일 내")와 예보 가정(시연)(fx40·fx60) 토큰 왕복
test('forecast and assumed forecast tokens round trip', () => {
  const want = { fc24: { kind: 'forecast', mode: 'h24' }, fcall: { kind: 'forecast', mode: 'all' }, fx40: { kind: 'fxassume', mm: 40 }, fx60: { kind: 'fxassume', mm: 60 } };
  for (const [tok, rain] of Object.entries(want)) {
    const h = `#s3/gu=11380/rain=${tok}/budget=10/view=risk_gu`;
    assert.deepEqual(parseHash(h, META).rain, rain, tok);
    assert.equal(toHash(parseHash(h, META)), h, tok);
    assert.equal(toHash(parseHash(`#s4/rain=${tok}/budget=20/dong=1138065000/view=rain`, META)), `#s4/rain=${tok}/budget=20/dong=1138065000/view=rain`);
  }
  // 그리기 직전에 붙는 값(구역 강우·발표 표기)은 해시에 들어가지 않는다
  assert.equal(toHash({ ...DEFAULT_STATE, rain: { kind: 'forecast', mode: 'h24', mmById: new Map([['a', 1]]), baseLabel: '7일 5시 발표' } }),
    '#s3/rain=fc24/budget=5/view=risk_gu');
});
test('unknown forecast tokens open as none, unknown forecast kinds are refused', () => {
  for (const r of ['fc99', 'fc', 'fc48', 'FC24', 'fc24 ', 'fx50', 'fx', 'fx40.0', 'fxall'])
    assert.deepEqual(parseHash(`#s3/rain=${r}`, META).rain, { kind: 'none' }, r);
  assert.throws(() => toHash({ ...DEFAULT_STATE, rain: { kind: 'forecast', mode: 'h48' } }), RangeError);
  assert.throws(() => toHash({ ...DEFAULT_STATE, rain: { kind: 'fxassume', mm: 50 } }), RangeError);
});
test('dongStatus', () => { const t = new Map([['A', {}]]); const g = new Set(['A', 'B']);
  assert.deepEqual(['A', 'B', 'C'].map((c) => dongStatus(c, t, g)), ['shown', 'hidden', 'unknown']); });
test('resolveDataBase only on localhost', () => { assert.equal(resolveDataBase('?data=/tests/fixtures/web_data/', 'localhost'), '/tests/fixtures/web_data/');
  assert.equal(resolveDataBase('?data=https://evil.example/', 'localhost'), 'data/'); assert.equal(resolveDataBase('?data=/tests/fixtures/web_data/', 'x.pages.dev'), 'data/'); });

// 추가 시험: 인터페이스 값, 왕복, 경계 처리
test('views and default state follow the plan interface', () => {
  assert.deepEqual(VIEWS, ['risk_gu', 'rain']);
  assert.deepEqual(DEFAULT_STATE, { section: 's3', gu: null, rain: { kind: 'forecast', mode: 'all' }, budget: 0.05, dong: null, cell: null, view: 'risk_gu' });
});
test('full round trip with dong, storm, no rain and every budget', () => {
  for (const h of ['#s4/gu=11410/rain=storm:37.64,126.915,90,3/budget=20/dong=1141055100/view=risk_gu',
    '#s3/gu=11380/rain=none/budget=5/view=rain', '#s3/gu=11380/rain=p2022/budget=10/view=risk_gu',
    '#s6/gu=11380/rain=p2025/budget=10/view=risk_gu']) assert.equal(toHash(parseHash(h, META)), h);
});
test('budget percent maps to share', () => assert.deepEqual(['5', '10', '20'].map((b) => parseHash(`#s3/budget=${b}`, META).budget), [0.05, 0.1, 0.2]));
// 12-13: 읽지 못하는 rain 값은 기본(앞으로 3일)이 아니라 전처럼 강우 미적용으로 연다
test('unknown preset id falls back to no rain, as before the forecast default', () => {
  assert.deepEqual(parseHash('#s3/rain=p2030', META).rain, NONE);
  assert.notDeepEqual(NONE, DEFAULT_STATE.rain);
});
const HUGE = '1'.repeat(400); // 십진 표기지만 Number()가 Infinity가 되는 값
test('missing or garbled storm fields fall back to no rain', () => {
  for (const r of ['storm:', 'storm:37.64,126.915,90', 'storm:37.64,,90,3', 'storm:37.64,126.915,90,3,1', 'storm:NaN,126.9,90,3',
    'storm:Infinity,126.9,90,3', 'storm:37.6,126.9,abc,3', 'storm:1e3,126.9,90,3',
    `storm:${HUGE},126.9,90,3`, `storm:37.6,-${HUGE},90,3`, `storm:37.6,126.9,${HUGE},3`, `storm:37.6,126.9,90,${HUGE}`])
    assert.deepEqual(parseHash(`#s3/rain=${r}`, META).rain, NONE, r.slice(0, 40));
});
test('broken uniform rain falls back to no rain', () => {
  for (const r of ['u', 'uabc', 'u60mm', 'u 60', 'uNaN', `u${HUGE}`, `u-${HUGE}`])
    assert.deepEqual(parseHash(`#s3/rain=${r}`, META).rain, NONE, r.slice(0, 40));
});
// 범위로 잘라 값이 바뀌면 adjusted: true(판정 R56). 범위 안 값을 슬라이더 간격에만 맞춘 경우는 붙이지 않는다(R56 보완)
test('storm peak and radius are clamped to the scenario ranges', () => {
  assert.deepEqual(parseHash('#s3/rain=storm:37.64,126.915,500,0', META).rain, { kind: 'storm', center: [37.64, 126.915], peakMm: 120, radiusKm: 1, adjusted: true });
  assert.deepEqual(parseHash('#s3/rain=storm:37.64,126.915,5,30', META).rain, { kind: 'storm', center: [37.64, 126.915], peakMm: 20, radiusKm: 10, adjusted: true });
});
test('storm peak and radius snap to the slider steps (5 mm, 0.5 km) without the adjusted flag', () => {
  assert.deepEqual(parseHash('#s3/rain=storm:37.64,126.915,87,2.3', META).rain, { kind: 'storm', center: [37.64, 126.915], peakMm: 85, radiusKm: 2.5 });
  assert.deepEqual(parseHash('#s3/rain=storm:37.64,126.915,88,2.2', META).rain, { kind: 'storm', center: [37.64, 126.915], peakMm: 90, radiusKm: 2 });
  assert.deepEqual(parseHash('#s3/rain=storm:37.64,126.915,119,9.9', META).rain, { kind: 'storm', center: [37.64, 126.915], peakMm: 120, radiusKm: 10 });
  assert.equal(toHash(parseHash('#s3/rain=storm:37.64,126.915,87.4,3.24', META)), '#s3/rain=storm:37.64,126.915,85,3/budget=5/view=risk_gu');
});
test('clamping one value sets adjusted even when the other is only snapped', () => {
  assert.deepEqual(parseHash('#s3/rain=storm:37.64,126.915,87,0.4', META).rain, { kind: 'storm', center: [37.64, 126.915], peakMm: 85, radiusKm: 1, adjusted: true });
  assert.deepEqual(parseHash('#s3/rain=storm:37.64,126.915,122,10.2', META).rain, { kind: 'storm', center: [37.64, 126.915], peakMm: 120, radiusKm: 10, adjusted: true });
});
test('storm adjusted flag: true only when clamping changed peak or radius', () => {
  const one = (r) => parseHash(`#s3/rain=${r}`, META).rain;
  for (const r of ['storm:37.64,126.915,300,3', 'storm:37.64,126.915,90,0', 'storm:37.64,126.915,90,11', 'storm:37.64,126.915,-5,3',
    'storm:37.64,126.915,121,3', 'storm:37.64,126.915,90,0.9']) assert.equal(one(r).adjusted, true, r);
  for (const r of ['storm:37.64,126.915,90,3', 'storm:37.64,126.915,20,1', 'storm:37.64,126.915,120,10', 'storm:37.64,126.915,85,6.5',
    'storm:37.64,126.915,90.0,3.0', 'storm:36,127,90,3', 'storm:37.64,126.915,92,3', 'storm:37.64,126.915,90,3.2',
    'storm:37.64,126.915,87,3']) assert.equal(Object.hasOwn(one(r), 'adjusted'), false, r); // 간격 맞춤만(87 → 85 등)은 알림 대상이 아니다
  for (const r of ['p2025', 'none', 'u60', 'u300', 'u0']) assert.equal(Object.hasOwn(one(r), 'adjusted'), false, r); // 옛 u 값은 강우 미적용으로 연다
});
test('adjusted does not change the hash round trip', () => {
  assert.equal(toHash(parseHash('#s3/gu=11380/rain=storm:37.64,126.915,300,0/budget=10/view=risk_gu', META)),
    '#s3/gu=11380/rain=storm:37.64,126.915,120,1/budget=10/view=risk_gu');
  const s = parseHash('#s3/gu=11380/rain=storm:37.64,126.915,300,0/budget=10/view=risk_gu', META);
  assert.equal(toHash(s), toHash({ ...s, rain: { ...s.rain, adjusted: false } }));
  const again = parseHash(toHash(s), META); // 정규형 해시를 다시 읽으면 바뀐 값이 없으므로 adjusted가 없다
  assert.equal(Object.hasOwn(again.rain, 'adjusted'), false);
  assert.deepEqual(again.rain, { kind: 'storm', center: [37.64, 126.915], peakMm: 120, radiusKm: 1 });
});
test('storm centre outside Seoul is kept', () => assert.deepEqual(parseHash('#s3/rain=storm:35.1,129,90,3', META).rain.center, [35.1, 129]));
test('dong must be a 10-digit code', () => {
  assert.equal(parseHash('#s4/dong=1138055100', META).dong, '1138055100');
  for (const d of ['abc', '113805510', '11380551000', '']) assert.equal(parseHash(`#s4/dong=${d}`, META).dong, null, d);
});
test('percent-encoded hash is read, malformed encoding does not throw', () => {
  assert.deepEqual(parseHash('#s3/rain=storm%3A37.64%2C126.915%2C90%2C3', META).rain, { kind: 'storm', center: [37.64, 126.915], peakMm: 90, radiusKm: 3 });
  assert.deepEqual(parseHash('#s3/gu=%E0%A4%A/rain=%/view=rain', META), { ...DEFAULT_STATE, section: 's3', view: 'rain', rain: NONE }); // 깨진 rain 값 = 강우 미적용
  assert.equal(parseHash('#s3/cell=945900%5F1954300', META).cell, '945900_1954300');
});
test('stale or broken hashes always give a usable state without NaN', () => {
  const guSet = new Set(META.gu.map((g) => g.gu_cd));
  for (const h of ['#', '#/', '#s0', '#S3', '#s3/', '#s3//gu=', '#gu=11410', '#s3/budget=10.0/budget=x', '#s3/rain=storm:abc,def,1,2',
    '#s3/view=RISK_GU/dong=1138055100x', '#s7/zz=1/=/==', '#s12', '#s99/gu=11410', 'garbage', undefined, null]) {
    const s = parseHash(h, META);
    assert.ok(['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9'].includes(s.section), String(h));
    assert.ok(s.gu === null || guSet.has(s.gu), String(h)); assert.ok([0.05, 0.1, 0.2].includes(s.budget), String(h));
    assert.ok(VIEWS.includes(s.view), String(h)); assert.ok(s.dong === null || /^\d{10}$/.test(s.dong), String(h));
    assert.ok(s.cell === null || /^\d+00_\d+00$/.test(s.cell), String(h));
    assert.ok(Object.values(s.rain).flat().every((v) => typeof v !== 'number' || Number.isFinite(v)), String(h));
  }
});
// 프리셋 목록이 없으면 p2022는 읽지 못하는 rain 값이라 강우 미적용(12-13: 기본 앞으로 3일이 아니다)
test('parseHash works without gu or preset lists in meta', () => {
  assert.deepEqual(parseHash('#s3/gu=11410/rain=p2022', undefined), { ...DEFAULT_STATE, section: 's3', rain: NONE });
  assert.deepEqual(parseHash('#s3/gu=11410', undefined), { ...DEFAULT_STATE, section: 's3' });
});
test('parsed state is a fresh object', () => { const s = parseHash('', META); s.rain.kind = 'preset'; s.rain.mode = 'h24'; s.gu = '11410';
  assert.deepEqual(parseHash('', META), DEFAULT_STATE); assert.equal(DEFAULT_STATE.rain.kind, 'forecast'); assert.equal(DEFAULT_STATE.rain.mode, 'all');
  assert.ok(Object.isFrozen(DEFAULT_STATE.rain)); });
test('toHash rounds the storm centre to 5 decimals and omits a null dong and cell', () => {
  const s = { ...DEFAULT_STATE, section: 's3', rain: { kind: 'storm', center: [37.6400012345, 126.91499999], peakMm: 85, radiusKm: 2.5 } };
  assert.equal(toHash(s), '#s3/rain=storm:37.64,126.915,85,2.5/budget=5/view=risk_gu');
});
// 옛 구별 예보 해시(u<mm>, 소수 포함·범위 밖 값)는 모두 강우 미적용으로 열리고 rain=none으로 다시 쓰인다
test('legacy uniform rain hashes of every form open as none and are rewritten as rain=none', () => {
  for (const r of ['u60', 'u62.46', 'u60.04', 'u300', 'u0', 'u-5']) {
    const s = parseHash(`#s3/gu=11410/rain=${r}/budget=10/view=risk_gu`, META);
    assert.deepEqual(s.rain, { kind: 'none' }, r);
    assert.equal(toHash(s), '#s3/gu=11410/rain=none/budget=10/view=risk_gu', r);
  }
});
// F6 탭 셸: 담당자용 탭(③④ → s3·s4)과 서비스 소개·검증 탭(수업 서사 순서). 계획 F6 Step 1의 시험(그대로)
const meta = META;
test('empty hash opens the official inspection screen', () => assert.equal(parseHash('', meta).section, 's3'));
test('tabOf: s3 and s4 are official, the rest intro', () => {
  assert.equal(tabOf('s3'), 'official'); assert.equal(tabOf('s4'), 'official');
  for (const s of ['s1','s2','s5','s6','s7','s8','s9','s10']) assert.equal(tabOf(s), 'intro'); });
// 화면 v3 Task 7: 소개·검증 탭 끝(⑦ 한계·시사점 s6 다음)에 ⑧ 참고문헌 s10
test('intro order is the course narrative order', () => assert.deepEqual(TABS.intro, ['s1','s2','s7','s8','s5','s9','s6','s10']));
test('old section hashes s1–s6 still parse', () => { for (const s of ['s1','s2','s3','s4','s5','s6']) assert.equal(parseHash('#' + s, meta).section, s); });
// 추가 시험: 절 목록·탭 구성 인터페이스, 새 절 해시
// 화면 v3 Task 6: 셋째 탭 수업 대응(course, 절 s11 하나). Task 7: 소개·검증 탭 끝에 s10(⑧ 참고문헌)
test('sections and tabs follow the F6 interface plus the references section and the course tab', () => {
  assert.deepEqual(SECTIONS, ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 's10', 's11']);
  assert.deepEqual(TABS, { official: ['s3', 's4'], intro: ['s1', 's2', 's7', 's8', 's5', 's9', 's6', 's10'], course: ['s11'] });
  assert.deepEqual(Object.values(TABS).flat().sort(), [...SECTIONS].sort()); // 모든 절이 한 탭에 한 번씩
});
// 화면 v3 Review Focus 4: 새 해시 #s10은 소개·검증 탭의 ⑧ 참고문헌 절로, 비슷한 모르는 절은 기본 화면(s3)으로 연다
test('#s10 opens the references section in the intro tab; look-alike sections open the default screen', () => {
  const s = parseHash('#s10', meta);
  assert.equal(s.section, 's10');
  assert.equal(tabOf(s.section), 'intro');
  assert.deepEqual(s, { ...DEFAULT_STATE, section: 's10' });
  for (const h of ['#S10', '#s10x', '#s010', '#s1 0']) assert.equal(parseHash(h, meta).section, 's3', h);
  for (const h of ['#s10/rain=none/budget=5/view=risk_gu', '#s10/gu=11380/rain=p2025/budget=10/view=risk_gu']) assert.equal(toHash(parseHash(h, meta)), h);
});
// 화면 v3 Review Focus 4: 새 해시 #s11은 수업 대응 탭·절로, 모르는 절은 기본 화면(s3)으로 연다
test('#s11 opens the course tab; unknown sections open the default screen', () => {
  const s = parseHash('#s11', meta);
  assert.equal(s.section, 's11');
  assert.equal(tabOf(s.section), 'course');
  assert.deepEqual(s, { ...DEFAULT_STATE, section: 's11' });
  for (const h of ['#s99', '#s99/gu=11380', '#s12', '#S11', '#s11x', '#s011']) assert.equal(parseHash(h, meta).section, 's3', h);
  assert.equal(tabOf('s99'), 'intro'); // tabOf는 절 목록 밖 값을 받지 않는다(parseHash가 먼저 기본 절로 바꾼다)
});
test('#s11 hashes round trip with gu, rain and budget kept', () => {
  for (const h of ['#s11/rain=none/budget=5/view=risk_gu', '#s11/gu=11380/rain=p2025/budget=10/view=risk_gu',
    '#s11/gu=11410/rain=storm:37.64,126.915,90,3/budget=20/view=rain']) assert.equal(toHash(parseHash(h, meta)), h);
  assert.equal(toHash({ ...DEFAULT_STATE, section: 's11' }), '#s11/rain=fcall/budget=5/view=risk_gu');
});
test('tabOf: s11 is the course tab, official and intro sections unchanged', () => {
  assert.equal(tabOf('s11'), 'course');
  for (const s of TABS.official) assert.equal(tabOf(s), 'official', s);
  for (const s of TABS.intro) assert.equal(tabOf(s), 'intro', s);
});
test('new section hashes s7–s9 parse and round trip', () => {
  for (const s of ['s7', 's8', 's9']) {
    assert.equal(parseHash(`#${s}`, meta).section, s);
    const h = `#${s}/gu=11380/rain=p2025/budget=10/view=risk_gu`;
    assert.equal(toHash(parseHash(h, meta)), h);
  }
});
// F12: 옛 북마크는 새 문법으로 연다(보기 risk_seoul → risk_gu, 구별 예보 u60 → 강우 미적용). 구·프리셋·점검 범위는 그대로다
test('old bookmark hash of the inspection screen keeps its values under the new grammar', () => {
  assert.deepEqual(parseHash('#s3/gu=11410/rain=p2022/budget=20/view=risk_seoul', meta),
    { ...DEFAULT_STATE, section: 's3', gu: '11410', rain: { kind: 'preset', id: 'p2022' }, budget: 0.2, view: 'risk_gu' });
  assert.deepEqual(parseHash('#s3/gu=11380/rain=u60/budget=10/view=risk_seoul', meta),
    { ...DEFAULT_STATE, section: 's3', gu: '11380', rain: { kind: 'none' }, budget: 0.1, view: 'risk_gu' });
});

test('resolveDataBase accepts 127.0.0.1 and refuses anything but a same-origin folder path', () => {
  assert.equal(resolveDataBase('?data=/tests/fixtures/web_data/', '127.0.0.1'), '/tests/fixtures/web_data/');
  for (const q of ['', '?x=1', '?data=', '?data=//evil.example/', '?data=/\\evil.example/', '?data=/tests/fixtures/web_data',
    '?data=tests/fixtures/web_data/', '?data=javascript:alert(1)/', '?data=/a b/', '?data=%2F%2Fevil.example%2F'])
    assert.equal(resolveDataBase(q, 'localhost'), 'data/', q);
  for (const host of ['localhost.evil.example', '127.0.0.2', '', 'LOCALHOST.pages.dev'])
    assert.equal(resolveDataBase('?data=/tests/fixtures/web_data/', host), 'data/', host);
});

// 후속 수정 G1(12-07 재검토 I1): 절이 바뀌어도 맨 위로 올리는 것은 앱 안 이동(화면 안 링크·탭·하위 내비를 누름, 화면이 setState로 절을 바꿈)뿐이다.
// 기록 이동(뒤로·앞으로)·주소 직접 입력·첫 그리기·같은 절 안 상태 변화에서는 스크롤을 건드리지 않는다(브라우저가 되살린 위치를 덮지 않는다)
test('scrollOnRender: top only when an in-app move changes the visible section, keep otherwise', () => {
  assert.equal(scrollOnRender('s11', 's5', 's5'), 'top'); // 화면 안 링크·탭으로 다른 절
  assert.equal(scrollOnRender('s11', 's5', null), 'keep'); // 뒤로·앞으로(누른 링크 없음)
  assert.equal(scrollOnRender('s5', 's11', 's5'), 'keep'); // 앞서 누른 링크와 다른 절로 기록 이동
  assert.equal(scrollOnRender('s3', 's3', 's3'), 'keep'); // 같은 절 안 상태 변화(구·강우·점검 범위)
  assert.equal(scrollOnRender('s3', 's3', null), 'keep');
  assert.equal(scrollOnRender(null, 's3', null), 'keep'); // 첫 그리기(새로 고침이면 브라우저가 위치를 되살린다)
  assert.equal(scrollOnRender(null, 's3', 's3'), 'keep');
});

// m5: 수정키·가운데 단추 누르기는 새 탭·새 창으로 열리므로 이 창의 이동이 아니다(상자 링크도 기억하지 않는다)
test('plainClick: only an unmodified primary-button click that nobody prevented', () => {
  const base = { button: 0, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, defaultPrevented: false };
  assert.equal(plainClick(base), true);
  for (const k of ['ctrlKey', 'metaKey', 'shiftKey', 'altKey', 'defaultPrevented']) assert.equal(plainClick({ ...base, [k]: true }), false, k);
  for (const button of [1, 2]) assert.equal(plainClick({ ...base, button }), false, String(button));
  assert.equal(plainClick(null), false);
});

test('sectionOfHref: the section of an in-page hash link, null for anything else', () => {
  assert.equal(sectionOfHref('#s5/rain=none/budget=5/view=risk_gu'), 's5');
  assert.equal(sectionOfHref('#s10'), 's10');
  assert.equal(sectionOfHref('#s3/gu=11380/rain=p2025/budget=10/view=risk_gu'), 's3');
  for (const h of ['#', '#s12', '#zz/x', 'https://example.com/#s3', 's3', '', null, undefined]) assert.equal(sectionOfHref(h), null, String(h));
});