// 표기·색 순수 모듈(format.js·colors.js) 시험.
// 상대 위험·기록 수·강우·일부 점검 표기와 상대 위험·강우 색 구간(임시값)을 본다.
// 기록 값은 데이터 계약대로 0 | 5 이상 정수 | "1–4"(en dash U+2013) | "가림"이고, 그 밖의 값은 "가림"으로 표기한다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fmtRR, fmtRecord, fmtMm, fmtPartial, isContractRecord, sourceName, newAttributions, MASKED, MASKED_LABEL } from '../../web/js/format.js';
import { RR_BREAKS, RR_COLORS, rrColor, RAIN_BREAKS, RAIN_COLORS, rainColor, NO_DATA_COLOR,
  DONG_LINE_COLOR, GU_LINE_COLOR, STORM_LINE_COLOR, PRIO_LINE_COLOR, HALO_LINE_COLOR, TIER_COLORS, TIER_OTHER_COLOR } from '../../web/js/colors.js';

// 상대 휘도(WCAG). 색이 진할수록 작다
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((k) => lin(parseInt(hex.slice(k, k + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

// 계획 Task 17 Step 1의 시험(2026-11-30 쉬운 말 명세로 기대 표기만 바꿈: 가림 → 비공개, 일부(37%) → 일부 37%)
test('formats', () => { assert.equal(fmtRR(1.83), '1.8배'); assert.equal(fmtRR(0.04), '0.1배 미만');
  assert.deepEqual([0, 12, '1–4', '가림', 3].map(fmtRecord), ['0건', '12건', '1–4건', '비공개', '비공개']); assert.equal(fmtPartial(0.3666), '일부 37%'); });
test('rr colours by class', () => assert.notEqual(rrColor(0.4), rrColor(3.5)));

// 추가 시험: 표기
test('fmtMm shows one decimal', () => { assert.equal(fmtMm(62.4), '62.4mm'); assert.equal(fmtMm(62.44), '62.4mm'); assert.equal(fmtMm(60), '60.0mm'); });
test('fmtRR boundary at 0.1', () => { assert.equal(fmtRR(0.1), '0.1배'); assert.equal(fmtRR(0.0999), '0.1배 미만'); assert.equal(fmtRR(12.34), '12.3배'); });
test('fmtRecord fails toward masking for values outside the contract', () => {
  for (const v of [1, 2, 4, -3, 5.5, '1-4', '1—4', '12', '', null, undefined, NaN, Infinity, {}, []]) assert.equal(fmtRecord(v), '비공개', String(v));
  assert.equal(fmtRecord(5), '5건');
});
// 2026-11-30 쉬운 말 명세: 계약 값 "가림"은 그대로 읽고 화면에는 "비공개"로 표기한다. 화면 표기가 자료 값으로 와도 계약 밖이다
test('contract value "가림" is still read as a contract value and shown as "비공개"', () => {
  assert.equal(MASKED, '가림');
  assert.equal(MASKED_LABEL, '비공개');
  assert.equal(isContractRecord('가림'), true);
  assert.equal(fmtRecord('가림'), '비공개');
  assert.equal(isContractRecord('비공개'), false); // 계약 값을 바꾸지 않았다
  assert.equal(fmtRecord('비공개'), '비공개'); // 계약 밖 값과 같은 비공개 쪽으로 실패
  for (const v of [0, 5, 12, 8876, '1–4', '가림', 3, -1, '', null]) assert.doesNotMatch(fmtRecord(v), /가림/, String(v));
});
test('fmtRecord groups thousands', () => assert.equal(fmtRecord(8876), '8,876건'));
// Task 22 수정 1회차: 기록 계약 판정은 isContractRecord 하나다(fmtRecord·colors.recordClass·view_story.toContractRecord가 쓴다)
test('isContractRecord accepts exactly 0, integers >= 5, "1–4" and "가림"', () => {
  for (const v of [0, 5, 6, 539, 8876, '1–4', '가림']) assert.equal(isContractRecord(v), true, String(v));
  for (const v of [1, 2, 3, 4, -1, -5, 5.5, '1-4', '1—4', '12', '0', '', null, undefined, NaN, Infinity, {}, []]) {
    assert.equal(isContractRecord(v), false, String(v));
  }
  for (const v of [0, 5, '1–4', '가림', 3, '12']) assert.equal(fmtRecord(v) === '비공개', !isContractRecord(v) || v === '가림', String(v));
});
// Task 22 수정 1회차: 바닥글 출처는 출처 이름으로 한 번만 보인다(정적 FABDEM 문장이 있으면 meta의 FABDEM 문구를 덧붙이지 않는다)
test('newAttributions skips items whose source name is already in the footer', () => {
  assert.equal(sourceName('FABDEM(CC BY-NC-SA 4.0, Hawker et al. 2022)'), 'FABDEM');
  assert.equal(sourceName('배경지도: © OpenStreetMap contributors'), '배경지도');
  assert.equal(sourceName('서울 열린데이터광장'), '서울 열린데이터광장');
  const foot = '지형 값(주변보다 낮은 정도·경사)은 FABDEM V1-2에서 계산했으며 CC BY-NC-SA 4.0을 따릅니다(Hawker et al. 2022).'
    + '행정동 경계(vuski/admdongkor ver20220701)서울 열린데이터광장배경지도: © OpenStreetMap contributors';
  const meta = ['FABDEM(CC BY-NC-SA 4.0, Hawker et al. 2022)', '행정동 경계(vuski/admdongkor ver20220701)', '서울 열린데이터광장',
    '배경지도: © OpenStreetMap contributors'];
  assert.deepEqual(newAttributions(foot, meta), []);
  assert.deepEqual(newAttributions(foot, [...meta, '합성 fixture: 실제 자료가 아니다.', 7, '', '합성 fixture: 다시']), ['합성 fixture: 실제 자료가 아니다.']);
  assert.deepEqual(newAttributions('', ['가(1)', '가(2)', '나']), ['가(1)', '나']);
  assert.deepEqual(newAttributions(foot, undefined), []);
});
test('static footer names each source once: FABDEM in the sentence, not again in the list', () => {
  const html = readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8');
  const footer = html.slice(html.indexOf('<footer'), html.indexOf('</footer>'));
  const text = footer.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, '');
  assert.equal(text.match(/FABDEM/g)?.length, 1);
  for (const s of ['CC BY-NC-SA 4.0', 'OpenStreetMap', '행정동 경계', '서울 열린데이터광장']) assert.ok(text.includes(s), s);
  // 바뀐 FABDEM 문장에서도 출처 중복 제거가 작동한다: 실제 meta.attribution을 덧붙이면 FABDEM 문구는 빠진다
  const meta = JSON.parse(readFileSync(new URL('../../web/data/meta.json', import.meta.url), 'utf8'));
  assert.ok(meta.attribution.some((t) => sourceName(t) === 'FABDEM'));
  assert.deepEqual(newAttributions(text, meta.attribution), []);
});
test('fmtPartial never shows 0% or 100% for a partial dong', () => {
  assert.equal(fmtPartial(0.003), '일부 1%'); assert.equal(fmtPartial(0.998), '일부 99%'); assert.equal(fmtPartial(0.5), '일부 50%');
});
test('non-finite numbers are shown as a dash, never NaN', () => {
  for (const v of [NaN, Infinity, undefined, null, '1.8']) {
    assert.equal(fmtRR(v), '–', String(v)); assert.equal(fmtMm(v), '–', String(v)); assert.equal(fmtPartial(v), '–', String(v));
  }
});

// 추가 시험: 색 구간
test('breaks are the provisional values', () => { assert.deepEqual(RR_BREAKS, [0.5, 0.8, 1.25, 2, 3]); assert.deepEqual(RAIN_BREAKS, [30, 50, 70, 90, 110]); });
test('six distinct colours per scale, none equal to the no-data colour', () => {
  for (const cs of [RR_COLORS, RAIN_COLORS]) { assert.equal(cs.length, 6); assert.equal(new Set(cs).size, 6); assert.ok(!cs.includes(NO_DATA_COLOR)); }
});
// 2026-11-30 지도 색 개편: 위험도는 ColorBrewer Oranges-7의 2–7단계(한 색상 순차형). 진할수록 위험이 높다
test('risk colours are Oranges-7 steps 2–7, getting darker as the risk class rises', () => {
  assert.deepEqual(RR_COLORS, ['#fdd0a2', '#fdae6b', '#fd8d3c', '#f16913', '#d94801', '#8c2d04']);
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const lum = (hex) => {
    const [r, g, b] = [1, 3, 5].map((k) => lin(parseInt(hex.slice(k, k + 2), 16) / 255));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  for (let k = 1; k < RR_COLORS.length; k += 1) assert.ok(lum(RR_COLORS[k]) < lum(RR_COLORS[k - 1]), RR_COLORS[k]);
});
test('rr classes: lower bound inclusive, 1 in the middle (평균 수준) class', () => {
  assert.deepEqual([0.1, 0.5, 0.8, 1, 1.25, 2, 3, 50].map(rrColor), [0, 1, 2, 2, 3, 4, 5, 5].map((k) => RR_COLORS[k]));
  assert.deepEqual([0.449, 0.749, 1.249, 1.949, 2.949].map(rrColor), [0, 1, 2, 3, 4].map((k) => RR_COLORS[k]));
});
test('rr colour follows the displayed value at each break', () => {
  // [값, 표기, 구간]: 표기가 경계값이 되면 위 구간 색이다
  for (const [v, label, k] of [[0.799, '0.8배', 2], [1.96, '2.0배', 4], [0.449, '0.4배', 0], [0.45, '0.5배', 1], [0.49, '0.5배', 1],
    [0.5, '0.5배', 1], [2.949, '2.9배', 4], [2.95, '3.0배', 5], [2.99, '3.0배', 5], [3, '3.0배', 5], [1.249, '1.2배', 2], [1.25, '1.3배', 3],
    [0.04, '0.1배 미만', 0], [0.096, '0.1배 미만', 0]]) {
    assert.equal(fmtRR(v), label, String(v)); assert.equal(rrColor(v), RR_COLORS[k], String(v));
  }
});
test('rr label and colour agree everywhere from 0 to 4', () => {
  for (let i = 0; i <= 4000; i += 1) {
    const v = i / 1000; const label = fmtRR(v);
    const shown = label === '0.1배 미만' ? 0 : Number(label.slice(0, -1));
    assert.equal(rrColor(v), rrColor(shown), `${v} ${label}`);
  }
});
test('rain classes: lower bound inclusive, colour follows the displayed value', () => {
  assert.deepEqual([10, 30, 50, 70, 90, 110, 120].map(rainColor), [0, 1, 2, 3, 4, 5, 5].map((k) => RAIN_COLORS[k]));
  assert.deepEqual([29.9, 49.9, 69.9, 89.9, 109.9].map(rainColor), [0, 1, 2, 3, 4].map((k) => RAIN_COLORS[k]));
  assert.equal(fmtMm(29.96), '30.0mm'); assert.equal(rainColor(29.96), RAIN_COLORS[1]);
  for (let i = 0; i <= 13000; i += 1) {
    const mm = i / 100;
    assert.equal(rainColor(mm), rainColor(Number(fmtMm(mm).slice(0, -2))), `${mm}`);
  }
});
test('non-finite values get the no-data colour', () => {
  for (const v of [NaN, Infinity, undefined, null]) { assert.equal(rrColor(v), NO_DATA_COLOR, String(v)); assert.equal(rainColor(v), NO_DATA_COLOR, String(v)); }
});
// F12: 점검 단계 색. 기존 Oranges(RR_COLORS)에서 고른 3단계로 최우선이 가장 진하고, 그 외는 자료 없음 회색과 다른 연한 회색이다
test('tier colours: three Oranges steps darker toward 최우선, other is light grey', () => {
  assert.deepEqual(Object.keys(TIER_COLORS), ['t1', 't2', 't3']);
  for (const k of ['t1', 't2', 't3']) assert.ok(RR_COLORS.includes(TIER_COLORS[k]), k);
  assert.equal(TIER_COLORS.t1, RR_COLORS[RR_COLORS.length - 1]); // 최우선 = 가장 진한 단계
  assert.equal(new Set(Object.values(TIER_COLORS)).size, 3);
  assert.ok(lum(TIER_COLORS.t1) < lum(TIER_COLORS.t2) && lum(TIER_COLORS.t2) < lum(TIER_COLORS.t3));
  const [r, g, b] = [1, 3, 5].map((k) => parseInt(TIER_OTHER_COLOR.slice(k, k + 2), 16));
  assert.ok(r === g && g === b, TIER_OTHER_COLOR); // 무채색
  assert.ok(lum(TIER_OTHER_COLOR) > lum(NO_DATA_COLOR) && lum(TIER_OTHER_COLOR) > lum(TIER_COLORS.t3)); // 자료 없음 회색·차순위보다 밝다
  assert.notEqual(TIER_OTHER_COLOR, NO_DATA_COLOR);
  assert.ok(!RR_COLORS.includes(TIER_OTHER_COLOR) && !RAIN_COLORS.includes(TIER_OTHER_COLOR));
  assert.ok(Object.isFrozen(TIER_COLORS));
});

// 지도 색 상수는 colors.js에만 둔다(Task 18 수정 1회차): map.js는 선 색을 colors.js에서 가져오고 색 글자값을 쓰지 않는다.
test('map line colours live in colors.js only', () => {
  assert.equal(DONG_LINE_COLOR, '#666'); // Task 18 브리프 값
  for (const c of [DONG_LINE_COLOR, GU_LINE_COLOR, STORM_LINE_COLOR, PRIO_LINE_COLOR, HALO_LINE_COLOR]) assert.match(c, /^#[0-9a-f]{3}$|^#[0-9a-f]{6}$/);
  const src = readFileSync(new URL('../../web/js/map.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /['"]#[0-9a-fA-F]{3,8}['"]/);
});
