// 화면 ①② 순수 도우미(view_story.js)와 기록 수 색 구간(colors.js recordClass·recordColor) 시험.
// 사실 문장(브리프 문장 그대로, 수치는 story.facts), 비율 표기 규칙, 기록 값의 계약 정리(정수 1–4는 "가림"),
// 구 지도 투영·표기 자리(실자료 25개 구 모두 경계 안), 범례를 본다. DOM은 쓰지 않는다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  fmtShare, toContractRecord, factText, factSentences, countGuDongs, recordLegendRows, inRing, labelPoint, projectGu,
  guMapValues, forecastGuNames, objParticle, FACT_TEMPLATES, STORY_WAVES, initStory, STORY_MISSING,
} from '../../web/js/view_story.js';
import { fakeDom, fakeElement } from './fake_dom.js';
import { isSlideLine } from '../../web/js/view_evidence.js';
import { recordClass, recordColor, RECORD_COLORS, RECORD_BREAKS, NO_DATA_COLOR } from '../../web/js/colors.js';

const readData = (name) => JSON.parse(readFileSync(new URL(`../../web/data/${name}`, import.meta.url), 'utf8'));

// web/data/story.json(2026-11-30)의 facts와 같은 값
const FACTS = {
  rec2025_total: 813, forecast9_share_2025: 1.0, top5_2022_rec2025: 0, history_list_capture_2025: 0.05904,
  eunpyeong_share_2025: 0.663, forecast9_n_dong: 143, forecast9_n_p4: 77782,
};
const join = (parts) => parts.map((p) => p.text).join('');

// 12-06 발표형 개편: 사실 줄은 명사형 개조식('항목: 값', '… 차지')이고 마침표가 없다
test('fact lines are noun-style lines with story.facts values; dong count comes from the data', () => {
  const s = factSentences(FACTS, { eunpyeong_n_dong: 16 }).map(join);
  assert.deepEqual(s, [
    '2025년 8월 13일 호우 반지하 주택 침수 기록: 813건',
    '2022년 피해가 가장 컸던 5개 구의 2025년 기록: 0건',
    '2025년 침수예보 9개 구(동 143개, 반지하 주택 77,782곳): 기록의 100% 차지',
    '은평구 16개 동: 기록의 66% 차지',
  ]);
  for (const t of s) assert.ok(isSlideLine(t), t);
  assert.equal(join(factSentences(FACTS, { eunpyeong_n_dong: 15 })[3]), '은평구 15개 동: 기록의 66% 차지');
  for (const k of [0, 1]) assert.match(s[k], /건$/);
  const masked = factSentences({ ...FACTS, rec2025_total: '가림', top5_2022_rec2025: 3 }, { eunpyeong_n_dong: 16 }).map(join);
  assert.equal(masked[0], '2025년 8월 13일 호우 반지하 주택 침수 기록: 비공개');
  assert.equal(masked[1], '2022년 피해가 가장 컸던 5개 구의 2025년 기록: 비공개');
});

// 12-06 발표형 개편: ①②(정적 HTML)도 상자 쌓기(첫 상자 한계)이고, 펼친 글자(li·p·h2, 주석 제외)는 명사형 개조식이다
test('screens 1 and 2 are slide boxes starting with the limits box; every visible line is slide style', () => {
  const html = readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const part = (a, b) => html.slice(html.indexOf(`<section id="${a}"`), html.indexOf(`<section id="${b}"`));
  for (const [id, sec] of [['s1', part('s1', 's2')], ['s2', part('s2', 's7')]]) {
    assert.match(sec, /<div class="slides">\s*<article class="slide slide-limit">/, id);
    const lines = [...sec.matchAll(/<(li|h2|p)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    assert.ok(lines.length >= 6, id);
    for (const t of lines) assert.ok(isSlideLine(t), `${id}: ${t}`);
  }
  // 최종 검토 Minor 3(재등급 Important): ②-1 의미 줄은 근거 문장(시설 설치 대상 19,700호 약 69%) 범위 안에서만 말한다
  assert.ok(part('s2', 's7').includes('<li>시설 설치 대상 선정 = 과거 침수 이력 중심(약 69%)</li>'));
  assert.ok(!part('s2', 's7').includes('육안조사 등급과'));
  assert.equal(part('s1', 's2').split('class="goal"').length - 1, 1); // smoke #s1 goal 1
  assert.equal(html.split('class="src"').length - 1, 6); // smoke #s2 src 6(① 출처 1 + ② 5)
});

test('screen 1 carries six data-fact values (smoke expects 7 with the one on screen 2); the dong count is not a fact', () => {
  const parts = factSentences(FACTS, { eunpyeong_n_dong: 16 }).flat();
  assert.deepEqual(parts.filter((p) => p.fact).map((p) => p.fact),
    ['rec2025_total', 'top5_2022_rec2025', 'forecast9_n_dong', 'forecast9_n_p4', 'forecast9_share_2025', 'eunpyeong_share_2025']);
  assert.deepEqual(parts.filter((p) => p.count).map((p) => p.count), ['eunpyeong_n_dong']);
  assert.equal(FACT_TEMPLATES.length, 4);
});

test('fmtShare: integer percent from 10%, one decimal below 10%, never rounds a partial share to 0% or 100%', () => {
  const cases = [[1, '100%'], [0.663, '66%'], [0.05904, '5.9%'], [0, '0%'], [0.1, '10%'], [0.0996, '10%'], [0.0994, '9.9%'],
    [0.875, '88%'], [0.001, '0.1%'], [0.0009, '0.1% 미만'], [0.995, '99% 초과'], [0.9949, '99%'], [0.99999, '99% 초과']];
  for (const [x, want] of cases) assert.equal(fmtShare(x), want, String(x));
  for (const x of [NaN, Infinity, -0.01, 1.01, null, undefined, '0.5']) assert.equal(fmtShare(x), '–', String(x));
});

test('factText: record facts follow the masking display, shares and counts must be valid numbers', () => {
  assert.equal(factText(FACTS, 'rec2025_total'), '813건');
  assert.equal(factText({ rec2025_total: 1813 }, 'rec2025_total'), '1,813건');
  assert.equal(factText({ top5_2022_rec2025: '1–4' }, 'top5_2022_rec2025'), '1–4건');
  for (const v of [3, '가림', undefined, -1, 2.5]) assert.equal(factText({ top5_2022_rec2025: v }, 'top5_2022_rec2025'), '비공개', String(v));
  assert.equal(factText(FACTS, 'history_list_capture_2025'), '5.9%');
  assert.equal(factText(FACTS, 'forecast9_n_p4'), '77,782');
  for (const v of [undefined, NaN, 1.2, -0.1, '0.5']) assert.throws(() => factText({ eunpyeong_share_2025: v }, 'eunpyeong_share_2025'), TypeError);
  for (const v of [undefined, 1.5, -2, '143']) assert.throws(() => factText({ forecast9_n_dong: v }, 'forecast9_n_dong'), TypeError);
  assert.throws(() => factText(FACTS, 'no_such_fact'), RangeError);
  assert.throws(() => factSentences(FACTS, { eunpyeong_n_dong: 0 }), TypeError);
  assert.throws(() => factSentences(FACTS, {}), TypeError);
});

test('real story.json facts all format; the Eunpyeong dong count in dong_table is 16', () => {
  const story = readData('story.json');
  const dongs = new Map(readData('dong_table.json').dongs.map((d) => [d.adm_cd2, d]));
  const n = countGuDongs(dongs, '11380');
  assert.equal(n, 16);
  const real = factSentences(story.facts, { eunpyeong_n_dong: n }).map(join);
  assert.equal(real[3], '은평구 16개 동: 기록의 66% 차지');
  for (const k of [0, 1]) assert.match(real[k], /건$/, real[k]); // 실제 기록 수 표기 끝이 "건"
  assert.equal(countGuDongs([{ gu_cd: '11380' }, { gu_cd: '11410' }, { gu_cd: '11380' }], '11380'), 2);
});

test('toContractRecord keeps contract values and turns everything else into "가림" (no integer 1–4)', () => {
  for (const v of [0, 5, 539, 2063, '1–4', '가림']) assert.equal(toContractRecord(v), v);
  for (const v of [1, 2, 3, 4, -1, 5.5, '1-4', '1—4', '12', '', null, undefined, NaN]) assert.equal(toContractRecord(v), '가림', String(v));
});

test('record classes 0 · 1–4 · 5–49 · 50–499 · 500+; "가림" and out-of-contract values are grey', () => {
  assert.deepEqual(RECORD_BREAKS, [50, 500]);
  assert.deepEqual([0, '1–4', 5, 49, 50, 499, 500, 2063].map(recordClass), [0, 1, 2, 2, 3, 3, 4, 4]);
  for (const v of ['가림', 1, 4, -5, 7.5, '1-4', undefined, null]) {
    assert.equal(recordClass(v), -1, String(v));
    assert.equal(recordColor(v), NO_DATA_COLOR, String(v));
  }
  assert.equal(RECORD_COLORS.length, 5);
  assert.equal(new Set([...RECORD_COLORS, NO_DATA_COLOR]).size, 6);
  assert.deepEqual([0, '1–4', 12, 120, 1200].map(recordColor), RECORD_COLORS);
});

test('legend rows: five classes then "비공개" (screen label of the contract value "가림")', () => {
  const rows = recordLegendRows();
  assert.deepEqual(rows.map((r) => r.label), ['0건', '1–4건', '5–49건', '50–499건', '500건 이상', '비공개']);
  assert.deepEqual(rows.map((r) => r.color), [...RECORD_COLORS, NO_DATA_COLOR]);
});

test('guMapValues: "가림" and present out-of-contract values keep the contract value "가림" but show "비공개" in grey', () => {
  const rec = { gu: { 11380: { 2022: 51, 2025: 539 }, 11290: { 2025: '가림' }, 11110: { 2025: '1–4' }, 11999: { 2025: 3 }, 11998: { 2025: null },
    11997: { 2025: '비공개' } } };
  assert.deepEqual(guMapValues(rec, '11380', '2025'), { value: 539, text: '539건', color: RECORD_COLORS[4] });
  assert.deepEqual(guMapValues(rec, '11380', '2022'), { value: 51, text: '51건', color: RECORD_COLORS[3] });
  assert.deepEqual(guMapValues(rec, '11110', '2025'), { value: '1–4', text: '1–4건', color: RECORD_COLORS[1] });
  // 화면 표기 "비공개"가 자료 값으로 오면 계약 밖 값이다: 같은 비공개 쪽으로 실패한다
  for (const g of ['11290', '11999', '11998', '11997']) {
    assert.deepEqual(guMapValues(rec, g, '2025'), { value: '가림', text: '비공개', color: NO_DATA_COLOR }, g);
  }
});

// 수정 1회차: records.json에 구나 사건 열이 아예 없으면 "가림"(함께 가린 값)으로 보이지 않고 던진다(main.js renderFailed로 간다)
test('guMapValues throws when records.json has no row for the gu or no key for the wave', () => {
  const rec = { gu: { 11380: { 2022: 51 }, 11999: null } };
  assert.throws(() => guMapValues(rec, '11380', '2025'), RangeError); // 사건 열 없음
  assert.throws(() => guMapValues(rec, '00000', '2025'), RangeError); // 구 없음
  assert.throws(() => guMapValues(rec, '11999', '2025'), RangeError); // 구 값이 객체가 아님
  assert.throws(() => guMapValues({}, '11380', '2022'), RangeError); // gu 없음
  assert.throws(() => guMapValues(undefined, '11380', '2022'), RangeError);
});

// 수정 1회차: 비율 뒤 목적격 조사는 표기 글자에 맞춘다("0.1% 미만를"이 되지 않게)
test('objParticle picks 을/를 from the formatted text', () => {
  for (const [t, want] of [['100%', '를'], ['66%', '를'], ['5.9%', '를'], ['0%', '를'], ['0.1% 미만', '을'], ['99% 초과', '를'],
    ['813건', '을'], ['가림', '을'], ['비공개', '를'], ['3', '을'], ['2', '를'], ['10', '을'], ['9', '를']]) {
    assert.equal(objParticle(t), want, t);
  }
  for (const t of ['', '–', 'abc']) assert.throws(() => objParticle(t), RangeError, t);
});

// 명사형 줄('기록의 66% 차지')에는 목적격 조사가 없다(objParticle은 다른 문안이 쓸 수 있게 남긴다)
test('share lines need no particle in the noun style', () => {
  const s = (share) => factSentences({ ...FACTS, eunpyeong_share_2025: share, forecast9_share_2025: share }, { eunpyeong_n_dong: 16 }).map(join);
  assert.equal(s(0.0005)[3], '은평구 16개 동: 기록의 0.1% 미만 차지');
  assert.equal(s(0.0005)[2], '2025년 침수예보 9개 구(동 143개, 반지하 주택 77,782곳): 기록의 0.1% 미만 차지');
  assert.equal(s(0.9999)[3], '은평구 16개 동: 기록의 99% 초과 차지');
  const parts = factSentences(FACTS, { eunpyeong_n_dong: 16 })[3];
  assert.deepEqual(parts.slice(-2), [{ text: '66%', fact: 'eunpyeong_share_2025' }, { text: ' 차지' }]);
});

test('labelPoint: centroid when inside, otherwise the middle of the widest inside span at the centroid height', () => {
  const square = [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]];
  assert.deepEqual(labelPoint(square), [5, 5]);
  // U 모양: 무게중심(가운데 아래쪽 빈 곳)이 고리 밖이다
  const u = [[0, 0], [30, 0], [30, 30], [20, 30], [20, 5], [10, 5], [10, 30], [0, 30], [0, 0]];
  const p = labelPoint(u);
  assert.ok(inRing(p, u), JSON.stringify(p));
  assert.ok(!inRing([15, 20], u));
});

test('projectGu: fits the width, keeps the aspect, picks the largest outer ring, rejects other geometries', () => {
  const sq = (x, y, d) => [[[x, y], [x + d, y], [x + d, y + d], [x, y + d], [x, y]]];
  const fc = [
    { properties: { gu_cd: '1', gu: '가구' }, geometry: { type: 'Polygon', coordinates: sq(127, 37.5, 0.1) } },
    { properties: { gu_cd: '2', gu: '나구' }, geometry: { type: 'MultiPolygon', coordinates: [sq(127.1, 37.5, 0.01), sq(127.15, 37.5, 0.05)] } },
  ];
  const p = projectGu(fc, 600, 6);
  assert.equal(p.width, 600);
  const k = Math.cos((37.55 * Math.PI) / 180);
  assert.ok(Math.abs(p.height - (12 + (0.1 * 588) / (0.2 * k))) < 0.2, String(p.height));
  assert.equal(p.shapes.length, 2);
  assert.match(p.shapes[0].d, /^M[\d.]+,[\d.]+(L[\d.]+,[\d.]+)+Z$/);
  assert.equal((p.shapes[1].d.match(/M/g) ?? []).length, 2);
  // 나구의 표기 자리는 큰 사각형(127.15–127.20) 가운데
  const xBig = 6 + ((127.175 - 127) / 0.2) * 588;
  assert.ok(Math.abs(p.shapes[1].label[0] - xBig) < 0.2, String(p.shapes[1].label));
  assert.throws(() => projectGu([{ properties: {}, geometry: { type: 'Point', coordinates: [127, 37.5] } }]), TypeError);
});

test('real gu.geojson: 25 gus, each label point inside its own boundary', () => {
  const gu = readData('gu.geojson');
  const p = projectGu(gu.features);
  assert.equal(p.shapes.length, 25);
  for (const s of p.shapes) {
    const ring = s.d.slice(1, -1).split('L').map((xy) => xy.split(',').map(Number)); // 구마다 고리 하나(Polygon)
    assert.ok(inRing(s.label, ring), `${s.gu} ${s.label}`);
  }
});

test('real records.json: every gu value on both maps is a contract value (no integer 1–4)', () => {
  const rec = readData('records.json');
  const gu = readData('gu.geojson');
  for (const wave of STORY_WAVES) {
    for (const f of gu.features) {
      const raw = rec.gu[f.properties.gu_cd][wave];
      assert.equal(toContractRecord(raw), raw, `${f.properties.gu} ${wave}`);
      assert.doesNotMatch(String(guMapValues(rec, f.properties.gu_cd, wave).value), /^[1-4]$/);
    }
  }
});

test('forecast gu names come from meta.gu forecast_2025 (9 gus in the real meta)', () => {
  assert.deepEqual(forecastGuNames([{ gu: '가구', forecast_2025: true }, { gu: '나구', forecast_2025: false }, { gu: '다구' }]), ['가구']);
  assert.equal(forecastGuNames(readData('meta.json').gu).length, 9);
  assert.deepEqual(forecastGuNames(undefined), []);
});

test('screen 1 forecast note: the 언론 보도 label comes before the gu list, so it qualifies all nine names', () => {
  const html = readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('<p class="note">2025년 침수예보 9개 구(언론 보도): <span id="s1-forecast-gu"></span> '
    + '<a class="src" href="https://www.dailian.co.kr/news/view/1535470" target="_blank" rel="noopener noreferrer">[데일리안 2025.08.13]</a></p>'));
  assert.doesNotMatch(html, /s1-forecast-gu"><\/span>\(언론 보도\)/);
});

// 최종 검토 A3(12-07): story.json·records.json은 받지 못해도(data.loadCore → null) 화면 전체를 막지 않는다. 그 자료를 쓰는 자리만
// 제 안내(STORY_MISSING, 합니다체 한 문장)를 보인다: story 없음 → ①-2 사실 목록 자리와 ② 패널 계산 수치(–), records 없음 → ①-3 지도 두 장 자리
function storyDom(t) {
  const dom = fakeDom(t);
  globalThis.document.createElementNS = (_ns, tag) => fakeElement(tag);
  const part = () => {
    const els = new Map();
    const e = fakeElement('section');
    e.querySelector = (sel) => {
      if (!els.has(sel)) els.set(sel, fakeElement(sel.startsWith('figure') ? 'figure' : 'div'));
      return els.get(sel);
    };
    return { e, els };
  };
  const s1 = part();
  const s2 = part();
  const root = { querySelector: (sel) => ({ '#s1': s1.e, '#s2': s2.e })[sel] ?? null };
  // 그림 안의 figcaption 자리(지도를 그릴 때 aria-labelledby 대상)
  for (const w of STORY_WAVES) {
    const fig = s1.e.querySelector(`figure[data-wave="${w}"]`);
    const cap = fakeElement('figcaption');
    fig.querySelector = (sel) => (sel === 'figcaption' ? cap : null);
  }
  return { root, s1: s1.els, s2: s2.els, dom };
}
const storyCtx = (over) => ({
  story: readData('story.json'), records: readData('records.json'), gu: readData('gu.geojson'), meta: readData('meta.json'),
  dongs: new Map(readData('dong_table.json').dongs.map((d) => [d.adm_cd2, d])), ...over,
});

test('initStory without story.json shows its own message in the fact list and a dash for the screen 2 figure; maps still draw', (t) => {
  const { root, s1, s2 } = storyDom(t);
  initStory(root, storyCtx({ story: null }));
  const facts = s1.get('#s1-facts');
  assert.equal(facts.children.length, 1);
  assert.equal(facts.children[0].className, 'placeholder');
  assert.equal(facts.children[0].textContent, STORY_MISSING.facts);
  assert.equal(s2.get('[data-fact="history_list_capture_2025"]').textContent, '–');
  for (const w of STORY_WAVES) assert.ok(s1.get(`figure[data-wave="${w}"]`).children.some((c) => c.tagName === 'SVG'), w);
  assert.ok(s1.get('#s1-legend').children.length > 0);
});

test('initStory without records.json shows its own message in each map figure and no legend; the fact lines still draw', (t) => {
  const { root, s1, s2 } = storyDom(t);
  initStory(root, storyCtx({ records: null }));
  assert.equal(s1.get('#s1-facts').children.length, 4);
  for (const w of STORY_WAVES) {
    const kids = s1.get(`figure[data-wave="${w}"]`).children;
    assert.deepEqual(kids.map((c) => [c.tagName, c.className, c.textContent]), [['P', 'placeholder', STORY_MISSING.maps]], w);
  }
  assert.equal(s1.get('#s1-legend').children.length, 0);
  assert.equal(s2.get('[data-fact="history_list_capture_2025"]').textContent, '5.9%');
  // 둘 다 없어도 던지지 않는다. 안내는 합니다체 한 문장
  const both = storyDom(t);
  initStory(both.root, storyCtx({ story: null, records: null }));
  for (const m of Object.values(STORY_MISSING)) assert.match(m, /^[^.]+니다\.$/, m);
  // 자료가 있는데 계약과 다르면(구 행 없음) 전처럼 던진다(오류를 안내로 숨기지 않는다)
  const bad = storyDom(t);
  assert.throws(() => initStory(bad.root, storyCtx({ records: { gu: {} } })), /records\.json gu에/);
});