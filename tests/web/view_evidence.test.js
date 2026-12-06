// 발표용 분석 절 ③ 지표·④ 공간분석·⑤ 예측·검증·⑥ 강우 시나리오·⑦ 한계·시사점(view_evidence.js) 시험.
// 12-06 발표형 개편: 고정 문장은 명사형 개조식(마침표 없음, '다'·'요'로 끝나지 않음), 절은 상자(제목·본문·해설) 쌓기,
// 결과 파일 문장(표 주석·그림 설명·e3 주석·선택 판정)은 상자 안 "자료 주석" 접힘. 해설의 수치는 결과 파일에서 계산한다.
// 판정 문장 찾기, 집계 범위 꼬리표, Moran's I 문장('섬' 대신 '이웃 없는 동'), 포착률 피벗, 표 수·접힌 표·곡선·링크·이스케이프,
// 첫 방문 한 번 적재와 404 대체도 본다. view_evidence.js는 모듈 최상위에서 DOM을 건드리지 않으므로 node에서 그대로 import한다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  claimText, scopeLabel, moranNote, s7Html, s8Html, s5Html, s9Html, s6Html, initEvidence, EVIDENCE_SECTIONS,
  pivotCapture, rainRatioText, s9AggTable, S5_TABLE_COUNT, LIMITS, IMPLICATIONS, S9_LINKS,
  S7_LIMITS, S7_LQ, S7_KEYS, S8_LIMITS, S8_MAUP, S8_LISA, S8_KEYS, S8_TECH, TIER_CARD, CRS_TEXT,
  S5_LIMITS, S5_KEYS, S5_DESIGN_ITEMS, S5_EVENT_ITEMS, S5_L1, S5_GRID, S5_H2024, S5_HIST, claimMatrix, matrixCell,
  s7ClaimLine, S9_LIMITS, S9_DONG, S9_MEANING, PIVOT_READ, sentences,
  isSlideLine, slide, validityMean, maupMean, classCounts, matrixMean, captureMean, shapMean, repeatMean, ratioMean, invarianceMean,
} from '../../web/js/view_evidence.js';
import { esc } from '../../web/js/tablehtml.js';
import { parseHash, toHash } from '../../web/js/state.js';

const readData = (name) => JSON.parse(readFileSync(new URL(`../../web/data/${name}`, import.meta.url), 'utf8'));
const tableOf = (doc, id) => readData(`evidence/${doc}.json`).tables.find((t) => t.id === id);
const count = (s, needle) => s.split(needle).length - 1;
const PLACEHOLDER = '준비 중입니다.';
const LIMIT_START = '<div class="slides"><article class="slide slide-limit"';
// 화면에 펼쳐 보이는 고정 글자(자료 주석 접힘·표·SVG 밖의 li·h2·p). 발표형 문체 검사 대상
const visibleLines = (h) => {
  const s = h.replace(/<details[\s\S]*?<\/details>/g, '').replace(/<table[\s\S]*?<\/table>/g, '').replace(/<svg[\s\S]*?<\/svg>/g, '');
  return [...s.matchAll(/<(li|h2|p)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => m[2].replace(/<[^>]+>/g, '').trim()).filter(Boolean);
};
const unfolded = (h) => h.replace(/<details[\s\S]*?<\/details>/g, '');
// 순서 확인용 위치: HTML 표지는 그대로, 글자는 이스케이프한 꼴로 찾는다
const pos = (h, s) => (h.includes(s) ? h.indexOf(s) : h.indexOf(esc(s)));

test('isSlideLine: no final period, not ending in 다 or 요', () => {
  for (const t of ['높음', '구별 안 됨 (Z 0.37, p 0.3568)', '근거 없는 임시값(목록은 README)', '15곳']) assert.ok(isSlideLine(t), t);
  for (const t of ['높습니다.', '높습니다', '낫다', '낫다)', '보세요', '값이다.', '끝.', '', '   ']) assert.ok(!isSlideLine(t), t);
});

test('every fixed line of the presentation tab is slide style', () => {
  const fixed = [...S7_LIMITS, ...S7_KEYS, ...S7_LQ, ...S8_LIMITS, ...S8_KEYS, ...S5_LIMITS, ...S5_KEYS, ...S5_EVENT_ITEMS, S5_GRID,
    S5_H2024, ...S5_HIST, ...S9_LIMITS, ...S9_MEANING, S9_DONG, ...LIMITS, ...IMPLICATIONS, ...PIVOT_READ,
    ...S5_DESIGN_ITEMS.flat(), ...S9_LINKS.map((l) => l.text)];
  for (const t of fixed) assert.ok(isSlideLine(t), t);
  assert.equal(LIMITS.length, 15);
  assert.equal(IMPLICATIONS.length, 3);
});

test('fixed lines keep the checked facts', () => {
  // 핵심 첫 줄은 점검 단계 카드 공식과 같은 표현이다
  const tierPhrase = 'AI 예측값 평균(구 전체 60mm 균일)으로 줄 세운 뒤, 반지하 주택 누적 비율 5·10·20%에서 최우선·우선·차순위로 나';
  assert.ok(S7_KEYS[0].includes(tierPhrase) && TIER_CARD.formula.includes(tierPhrase));
  // 감사 M-10: 동 수(51개 중 24개가 ±2 밖)가 공개 잔차 등급 표와 맞는다
  const rows = tableOf('e6', 'resid_class').rows;
  assert.deepEqual([rows.length, rows.filter((r) => r.class !== '보통').length], [51, 24]);
  assert.ok(S8_LIMITS.some((t) => t.includes('51개 동 중 24개가 ±2 밖')));
  // 판정 F9-1·감사 M-1: 0.997은 표의 두 비교에서만 성립
  assert.ok(S9_MEANING[0].includes('표의 두 비교에서 순위상관 0.997 이상'));
  assert.ok(tableOf('e7', 'uniform_invariance').rows.every((r) => r.min >= 0.997));
  assert.deepEqual(S8_KEYS, [S8_MAUP, S8_LISA]);
  assert.equal(S5_KEYS[4], S5_L1);
  // 최종 검토 Minor 1·2(재등급 Important): 문체 개편에서 빠진 비교 대상·한정어·주어를 되살린다
  assert.ok(S5_HIST.every((t) => t.includes('같은 점검 규모')));
  assert.ok(S5_HIST[1].includes('AI 순서가 H2024보다 많이 찾음'));
  assert.ok(IMPLICATIONS[2].startsWith('이 순위: 기존 관리 대상('));
  assert.deepEqual(S5_DESIGN_ITEMS.map(([k]) => k), ['예측 대상', '학습 자료', '모형 선택', '시험', '비교 기준']);
  assert.equal(S5_DESIGN_ITEMS[1][1], '침수흔적 안 반지하 주택 9,094곳(2020–2024 연도별 합, 97.6%가 2022년)');
  assert.deepEqual(S8_TECH.rows.map((r) => [r.tech, r.use]), [
    ['점-폴리곤 공간조인', '침수흔적 도형 안 반지하 주택 판정'], ['반경 500m 이웃 상대고도', '주변보다 낮은 정도'],
    ['침수흔적 거리', '2010·2011년 흔적까지 최단 거리'], ['100m 격자 집계', '구역 단위 순위'], ['투영좌표계 EPSG:5179', '거리·면적 계산']]);
  assert.equal(CRS_TEXT, '좌표계: 분석 EPSG:5179(UTM-K), 지도 표시 EPSG:3857(웹 메르카토르)');
  assert.ok(readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8').includes(`<p id="crs">${CRS_TEXT}</p>`));
  const ind = readData('indicators.json');
  assert.deepEqual(Object.keys(TIER_CARD).sort(), Object.keys(ind.cards[0]).sort());
});

test('S5 key results agree with the 2025 judgements (e1) and the model selection sentence (e2)', () => {
  const e1 = readData('evidence/e1.json');
  const e2 = readData('evidence/e2.json');
  const v = (id) => matrixCell(claimText(e1, id)).split(' (')[0];
  assert.deepEqual(['cell_b_random', 'cell_b_L0', 'cell_b_I1'].map(v), ['더 많이 찾음', '더 많이 찾음', '더 많이 찾음']);
  assert.match(claimText(e1, 'cell_b_random'), /판정 구 5개 중 \+ 부호 [45]개/);
  for (const id of ['cell_b_L0', 'cell_b_I1']) assert.match(claimText(e1, id), /판정 구 5개 중 G1이 높은 구 [45]개/, id);
  assert.ok(S5_KEYS[1].includes('판정 구 5개 중 4–5개에서 높음'));
  assert.deepEqual(['cell_a_random', 'cell_a_L0', 'cell_a_I1'].map(v), ['더 많이 찾음', '구별되지 않음', '더 많이 찾음']);
  assert.ok(S5_KEYS[2].includes('경사 지수(L0)와는 구별 안 됨'));
  assert.equal(v('dong_a_random'), '구별되지 않음');
  assert.ok(S5_KEYS[3].includes('무작위와도 구별 안 됨'));
  assert.match(claimText(e2, 'selection'), /14개 층 중 13개에서 높음/);
  assert.ok(S5_KEYS[0].includes('14개 층 중 13개'));
});

test('slide(): head with number and title, body, guide rows only when given, kind and wide classes', () => {
  const h = slide({ no: '⑤-2', title: '제목 <b>', body: '<p>본문</p>', read: ['행 = 단위'], mean: ['값 높음'], wide: true });
  assert.equal(h, '<article class="slide slide-wide" data-slide="⑤-2"><header class="slide-head"><span class="slide-no">⑤-2</span>'
    + '<h2>제목 &lt;b&gt;</h2></header><div class="slide-body"><p>본문</p></div><div class="slide-guide">'
    + '<div class="guide-row"><p class="guide-label">보는 법</p><ul><li>행 = 단위</li></ul></div>'
    + '<div class="guide-row"><p class="guide-label">의미</p><ul><li>값 높음</li></ul></div></div></article>');
  assert.equal(slide({ title: '한계', body: 'x', kind: 'limit' }),
    '<article class="slide slide-limit"><header class="slide-head"><h2>한계</h2></header><div class="slide-body">x</div></article>');
  assert.ok(!slide({ title: 't', body: '', read: [], mean: [] }).includes('slide-guide'));
});

test('guide helpers compute their lines from the real evidence values', () => {
  assert.deepEqual(validityMean(tableOf('e5', 'indicator_validity')), ['가장 강한 상관: 동 평균 경사(slope_c, 99백분위 절단) · ρ -0.672 (음의 상관)']);
  assert.deepEqual(maupMean(tableOf('e6', 'maup')), ['4개 비교 모두 100m 구역 포착률이 동보다 높음', '예: 2025년 실제 강우 · 동 0.157 → 100m 구역 0.263']);
  assert.deepEqual(classCounts(tableOf('e6', 'resid_class'), ['과소 예측', '과대 예측', '보통']), ['51개 동: 과소 예측 15 · 과대 예측 9 · 보통 27']);
  assert.deepEqual(classCounts(tableOf('e6', 'lisa_resid'), ['높음-높음', '낮음-낮음', '높음-낮음', '낮음-높음', '유의하지 않음']),
    ['49개 동: 높음-높음 6 · 낮음-낮음 1 · 높음-낮음 1 · 유의하지 않음 41']);
  assert.deepEqual(matrixMean(claimMatrix(readData('evidence/e1.json').claims)), [
    '동 · 구 전체 60mm 균일: 더 많이 찾음 0/3', '동 · 2025.8.13 실제 강우: 더 많이 찾음 3/3',
    '100m 구역 · 구 전체 60mm 균일: 더 많이 찾음 2/3', '100m 구역 · 2025.8.13 실제 강우: 더 많이 찾음 3/3']);
  const cell = pivotCapture(tableOf('e1', 'summary').rows, '100m 칸').rows;
  // 최종 검토 Minor 6(재등급 Important): 같은 상자에 동 단위 표가 접혀 있으므로 단위를 줄마다 밝힌다
  assert.deepEqual(captureMean(cell), [
    '100m 구역 · 상위 10% 최고 · (a) 균일: 합계 G1 · 평균 L1 · 은평구 제외 L0',
    '100m 구역 · 곡선 면적 최고 · (a) 균일: 합계 G1 · 평균 G1 · 은평구 제외 L0',
    '100m 구역 · 상위 10% 최고 · (b) 실제 강우: 합계 G1 · 평균 L1 · 은평구 제외 G1',
    '100m 구역 · 곡선 면적 최고 · (b) 실제 강우: 합계 L0 · 평균 G1 · 은평구 제외 G1',
    '집계 방식·지표마다 최고 순위 방식이 다름']);
  assert.deepEqual(shapMean(tableOf('e3', 'shap_abs_mean'), tableOf('e3', 'perm_importance')),
    ['예측을 가장 크게 움직인 묶음(평균 |SHAP|): 강우 1.970', '섞었을 때 층 안 AUC가 가장 많이 줄어든 묶음: 2010–11 흔적 거리 0.0534']);
  assert.deepEqual(repeatMean(tableOf('e4', 'e4_repeat')), ['40mm 이상: 2022년 기록 있음 12.7% · 없음 1.1%',
    '50mm 이상: 2022년 기록 있음 15.3% · 없음 1.6%', '60mm 이상: 2022년 기록 있음 27.5% · 없음 3.0%']);
  // 최종 검토 Minor 5(재등급 Important): 80mm 초과 최댓값은 불확실 단서와 함께만 보인다
  assert.deepEqual(ratioMean(tableOf('e7', 'rain_ratio')), ['강우가 늘어도 지수 중앙값이 줄지 않음',
    '80mm 초과 값(최대 129배, 110mm부터)은 학습 기록이 드물어 불확실']);
  assert.deepEqual(ratioMean({ rows: [{ r: 60, median: 1 }, { r: 75, median: 1.5 }] }), ['강우가 늘어도 지수 중앙값이 줄지 않음', '최대: 75mm에서 60mm 값의 1.5배']);
  // 최종 검토 Minor 4(재등급 Important): 감사 M-1 한정어 — 0.997 이상은 표의 두 비교에서만 성립
  assert.deepEqual(invarianceMean(tableOf('e7', 'uniform_invariance')), ['표의 두 비교 최솟값 0.9976 → 구 전체에 같은 비면 구 안 순서 거의 그대로']);
  // 자료가 모자라면 빈 배열(줄을 빼고 던지지 않는다)
  for (const f of [validityMean, maupMean, matrixMean, captureMean, repeatMean, ratioMean, invarianceMean]) {
    assert.deepEqual(f(undefined), [], f.name);
    assert.deepEqual(f({ rows: [] }), [], f.name);
  }
  assert.deepEqual(classCounts(undefined, []), []);
  assert.deepEqual(shapMean(undefined, undefined), []);
  assert.deepEqual(shapMean({ rows: [{ group: '강우', mean_abs: 'x' }] }, null), []);
  assert.deepEqual(captureMean([{ scope: 'X', ranker: 'G1', a_cap10: null }]), []);
});

test('rainRatioText builds the 75·80·85mm median line from the table values', () => {
  const t = { rows: [60, 75, 80, 85, 90].map((r, i) => ({ r, median: 1 + i * 0.111, q25: 1, q75: 2 })) };
  assert.equal(rainRatioText(t), '구 전체 강우 60mm → 75·80·85mm: 100m 구역 지수 중앙값 60mm 값의 1.11·1.22·1.33배');
  assert.equal(rainRatioText({ rows: [{ r: 75, median: 1.2 }] }), null);
  assert.equal(rainRatioText(undefined), null);
  const rr = tableOf('e7', 'rain_ratio');
  const m = (r) => rr.rows.find((x) => x.r === r).median.toFixed(2);
  assert.equal(rainRatioText(rr), `구 전체 강우 60mm → 75·80·85mm: 100m 구역 지수 중앙값 60mm 값의 ${m(75)}·${m(80)}·${m(85)}배`);
});

test('claimText returns the text by id, null for a missing id', () => {
  const doc = { claims: [{ id: 'a', text: '가' }, { id: 'b', text: '나' }] };
  assert.equal(claimText(doc, 'b'), '나');
  assert.equal(claimText(doc, 'zz'), null);
  assert.equal(claimText({}, 'a'), null);
  assert.equal(claimText(undefined, 'a'), null);
  const e1 = readData('evidence/e1.json');
  assert.match(claimText(e1, 'dong_a_random'), /^동·입력 \(a\) 60mm 균일·무작위 대비: /);
});

test('scopeLabel adds the gu count inside or after the parentheses', () => {
  assert.equal(scopeLabel('예보 9개 구 합계(기록 가중)', 8), '예보 9개 구 합계(기록 가중, 계산에 든 구 8개)');
  assert.equal(scopeLabel('예보 9개 구 평균', 8), '예보 9개 구 평균(계산에 든 구 8개)');
  assert.equal(scopeLabel('2022 기록 50건 이상 구 평균', 13), '2022 기록 50건 이상 구 평균(계산에 든 구 13개)');
  assert.equal(scopeLabel('은평구 단독', null), '은평구 단독');
  assert.equal(scopeLabel('은평구 단독', undefined), '은평구 단독');
});

test("moranNote keeps the Moran's I sentences and says 이웃 없는 동 instead of 섬", () => {
  const t = moranNote(readData('evidence/e6.json').note);
  assert.equal(t, "잔차 전역 Moran's I 0.084(순열 999회 p 0.062)로 잔차의 공간 군집은 뚜렷하지 않다. "
    + '대상은 보정 예측 1건 이상인 동 49개(이웃 없는 동 2개 제외)다.');
  assert.equal(moranNote(undefined), null);
  assert.equal(moranNote('Moran 문장이 없는 주석이다.'), 'Moran 문장이 없는 주석이다.');
  assert.equal(moranNote('대상 49개(섬 3개 제외)다.'), '대상 49개(이웃 없는 동 3개 제외)다.');
});

const realS7 = () => ({ e1: readData('evidence/e1.json'), e2: readData('evidence/e2.json'), e5: readData('evidence/e5.json') });
const realS5 = () => ({ e1: readData('evidence/e1.json'), e2: readData('evidence/e2.json'), e3: readData('evidence/e3.json'),
  e4: readData('evidence/e4.json') });
const realS9 = () => ({ e7: readData('evidence/e7.json'), e1: readData('evidence/e1.json') });

test('every visible line of ③–⑦ is slide style (evidence notes stay in the folded 자료 주석)', () => {
  const ind = readData('indicators.json');
  const e6 = readData('evidence/e6.json');
  for (const [name, h] of [['s7', s7Html(realS7(), ind)], ['s8', s8Html({ e6 })], ['s5', s5Html(realS5())], ['s9', s9Html(realS9())],
    ['s6', s6Html()]]) {
    const lines = visibleLines(h);
    assert.ok(lines.length > 5, name);
    for (const t of lines) assert.ok(isSlideLine(t), `${name}: ${t}`);
  }
});

test('s7Html: limit box first, then key, FLQ, cards, validity, dong claims and the FLQ_서울60 map as boxes', () => {
  const docs = realS7();
  const h = s7Html(docs, readData('indicators.json'));
  assert.ok(h.startsWith(LIMIT_START));
  assert.equal(count(h, '<article class="slide'), 7);
  assert.equal(count(h, 'data-ev="s7"'), 1);
  assert.equal(count(h, 'data-ev='), 1);
  assert.equal(count(h, 'data-card="'), 8);
  const at = [S7_LIMITS[0], 'class="slide slide-key"', S7_KEYS[2], S7_LQ[0], 'data-card="flq_gu"', `data-card="${TIER_CARD.id}"`,
    'data-ev="s7"', validityMean(tableOf('e5', 'indicator_validity'))[0], s7ClaimLine(docs.e1, 'dong_a_random'),
    s7ClaimLine(docs.e1, 'dong_b_random'), '동 단위: 실제 강우를 넣을 때만 무작위보다 많이 찾음', 'assets/fig/e5_flq60.png']
    .map((s) => pos(h, s));
  assert.ok(at.every((i) => i >= 0), JSON.stringify(at));
  assert.deepEqual([...at].sort((a, b) => a - b), at);
  assert.equal(s7ClaimLine(docs.e1, 'dong_a_random'), '동 · 구 전체 60mm 균일 · 무작위 대비: 구별되지 않음 (Z 0.37, p 0.3568)');
  assert.equal(s7ClaimLine(docs.e1, 'dong_b_random'), '동 · 2025.8.13 실제 강우 · 무작위 대비: 더 많이 찾음 (Z 2.73, p 0.0037)');
  assert.ok(h.includes('<summary>자료 주석</summary>')); // 표 주석·그림 설명은 접힘
  // 지표 카드: 식·단위·해석은 펼치고, 긴 시점·출처는 카드마다 접는다(접힌 글자도 DOM에 있다)
  assert.equal(count(h, '<summary>시점·출처</summary>'), 8);
  const tier = h.slice(h.indexOf(`data-card="${TIER_CARD.id}"`));
  assert.ok(tier.indexOf(esc(TIER_CARD.interpretation)) < tier.indexOf('<summary>시점·출처</summary>'));
  assert.ok(tier.indexOf('<summary>시점·출처</summary>') < tier.indexOf(esc(TIER_CARD.time)));
  assert.ok(!h.includes(PLACEHOLDER));
});

test('s8Html: limit, key, technique, MAUP, residual and LISA boxes with four evidence tables and computed guides', () => {
  const e6 = readData('evidence/e6.json');
  const h = s8Html({ e6 });
  assert.ok(h.startsWith(LIMIT_START));
  assert.equal(count(h, '<article class="slide'), 6);
  assert.equal(count(h, 'data-ev="s8"'), 4);
  assert.equal(count(h, 'data-ev='), 4);
  const at = [S8_LIMITS[0], S8_MAUP, S8_LISA, CRS_TEXT, '점-폴리곤 공간조인', 'data-table="maup"', 'assets/fig/e6_maup.png',
    '4개 비교 모두 100m 구역 포착률이 동보다 높음', 'assets/fig/e6_resid.png', 'data-table="resid_class"', 'Moran&#39;s I 0.084',
    '51개 동: 과소 예측 15', 'assets/fig/e6_lisa.png', 'data-table="lisa_resid"', '49개 동: 높음-높음 6'].map((s) => h.indexOf(s));
  assert.ok(at.every((i) => i >= 0), JSON.stringify(at));
  assert.deepEqual([...at].sort((a, b) => a - b), at);
  assert.ok(h.includes('예보 9개 구 합계(기록 가중, 계산에 든 구 8개)'));
  assert.ok(!/섬 \d+개/.test(h));
  assert.ok(!h.includes(PLACEHOLDER));
});

test('s5Html: limit, key, design, CV, 2025 matrix, capture, curves, history, SHAP and repeat boxes; tables and folds kept', () => {
  const docs = realS5();
  const h = s5Html(docs);
  assert.ok(h.startsWith(LIMIT_START));
  assert.equal(count(h, '<article class="slide'), 10);
  assert.equal(S5_TABLE_COUNT, 10);
  assert.equal(count(h, 'data-ev="s5"'), S5_TABLE_COUNT);
  assert.equal(count(h, 'data-ev='), S5_TABLE_COUNT);
  const at = [S5_LIMITS[0], S5_KEYS[0], S5_KEYS[4], S5_DESIGN_ITEMS[0][1], 'data-table="strata_auc_60"', 'data-table="event_out"',
    S5_EVENT_ITEMS[0], 'data-table="capture_2022_summary"', S5_H2024, S5_GRID, 'class="ev-matrix"', claimText(docs.e1, 'dong_a_random'),
    '100m 구역 · 2025.8.13 실제 강우: 더 많이 찾음 3/3', 'data-table="capture_cell"', 'data-table="capture_dong"', 'data-table="by_gu"',
    '곡선 면적 최고 · (b) 실제 강우: 합계 L0', 'class="ev-curves"', S5_HIST[0], 'data-table="parcel_2025"', 'assets/fig/e3_shap_main.png',
    'data-table="shap_abs_mean"', 'data-table="perm_importance"', '정적 조건 사이 상호작용 몫은 34%', '예측을 가장 크게 움직인 묶음',
    'data-table="e4_repeat"', '60mm 이상: 2022년 기록 있음 27.5%'].map((s) => pos(h, s));
  assert.ok(at.every((i) => i >= 0), JSON.stringify(at));
  assert.deepEqual([...at].sort((a, b) => a - b), at);
  for (const s of sentences(claimText(docs.e2, 'selection'))) assert.ok(h.includes(`<li>${esc(s)}</li>`), s); // 선택 판정(자료 주석, 문장마다 한 줄)
  for (const c of docs.e1.claims) assert.ok(h.includes(`<li>${esc(c.text)}</li>`), c.id); // 판정 문장 원문 12개(접힘)
  assert.equal(count(h, 'class="ev-matrix"'), 1);
  assert.equal(count(h, '<details class="ev-claims-raw">'), 1);
  assert.equal(count(h, '<details class="ev-fold">'), 6);
  assert.deepEqual([...unfolded(h).matchAll(/data-table="([^"]+)"/g)].map((m) => m[1]), ['strata_auc_60', 'capture_cell', 'shap_abs_mean', 'e4_repeat']);
  for (const t of PIVOT_READ) assert.ok(h.includes(esc(t)), t);
  // 개편 전 펼쳐 보이던 e3 주석의 단서(강우 곡선만 정확한 주효과)는 접힘 밖 해설에도 남는다(최종 검토 판단 보류 → 판정)
  assert.ok(unfolded(h).includes('강우 곡선만 정확한 주효과'));
  assert.equal(count(h, 'class="ev-curve"'), 4);
  assert.equal(count(h, 'class="ev-diag"'), 4);
  assert.equal(count(h, 'data-series='), 20);
  assert.equal(count(h, 'class="ev-legend"'), 1);
  const g1 = h.match(/data-curve="cell_a_pooled9"[\s\S]*?<path class="ev-line s1"[^>]* d="([^"]+)"/)[1];
  assert.equal(count(g1, 'L'), 20);
  assert.ok(!h.includes(PLACEHOLDER));
});

test('s9Html: limit, key, ratio, invariance, aggregation and link boxes', () => {
  const docs = realS9();
  const h = s9Html(docs);
  assert.ok(h.startsWith(LIMIT_START));
  assert.equal(count(h, '<article class="slide'), 6);
  assert.equal(count(h, 'data-ev="s9"'), 3);
  assert.equal(count(h, 'data-ev='), 3);
  const sentence = rainRatioText(tableOf('e7', 'rain_ratio'));
  const at = [S9_LIMITS[0], sentence, S9_MEANING[0], S9_DONG, 'data-table="rain_ratio"', '강우가 늘어도 지수 중앙값이 줄지 않음',
    'data-table="uniform_invariance"', '최솟값 0.9976', 'data-table="agg3"', '집계 방식·지표마다 최고 순위 방식이 다름',
    ...S9_LINKS.map((l) => `<a href="${l.hash}">${l.text}</a>`)].map((s) => h.indexOf(s));
  assert.ok(at.every((i) => i >= 0), JSON.stringify(at));
  assert.deepEqual([...at].sort((a, b) => a - b), at);
  assert.equal(count(h, '<ul class="ev-keys">'), 1);
  const agg = h.slice(h.indexOf('data-table="agg3"'), h.indexOf('</table>', h.indexOf('data-table="agg3"')));
  assert.equal(count(agg, '<tr>'), 16);
  assert.deepEqual([...agg.matchAll(/<th scope="col"[^>]*>([^<]+)<\/th>/g)].map((m) => m[1]),
    ['범위', '순위 방식', '(a) 10%', '(a) 곡선 면적', '(b) 10%', '(b) 곡선 면적']);
  assert.equal(count(agg, '<td class="num">'), 60);
  const t = s9AggTable(tableOf('e1', 'summary'));
  const l1 = t.rows.find((r) => r.scope === '예보 9개 구 평균(계산에 든 구 8개)' && r.ranker === 'L1');
  assert.deepEqual([l1.a_cap10, l1.b_cap10], [0.2627, 0.3315]);
  assert.ok(agg.includes('<td class="num">0.440</td>'));
  assert.equal(count(h, '<a href="#s3/'), 3);
  assert.ok(!h.includes('data-goto'));
  assert.ok(!h.includes(PLACEHOLDER));
  assert.deepEqual(S9_LINKS.map((l) => l.hash), ['#s3/gu=11380/rain=p2025/budget=10/view=risk_gu',
    '#s3/gu=11380/rain=p2022/budget=10/view=risk_gu', '#s3/gu=11380/rain=storm:37.6176,126.9227,90,3/budget=10/view=risk_gu']);
  const meta = readData('meta.json');
  for (const { hash } of S9_LINKS) assert.equal(toHash(parseHash(hash, meta)), hash);
});

test('s6Html: limits box (15) and implications box (3), one data-limit / data-implication per item', () => {
  const h = s6Html();
  assert.equal(count(h, '<article class="slide'), 2);
  assert.equal(count(h, 'data-limit='), 15);
  assert.equal(count(h, 'data-implication='), 3);
  assert.equal(count(h, '<ol'), 2);
  LIMITS.forEach((t, i) => assert.ok(h.includes(`<li data-limit="${i + 1}">${esc(t)}</li>`), t));
  IMPLICATIONS.forEach((t, i) => assert.ok(h.includes(`<li data-implication="${i + 1}">${esc(t)}</li>`), t));
  assert.ok(h.indexOf('data-limit=') < h.indexOf('data-implication='));
});

test('pivotCapture: 15 rows (3 scopes × G1 L1 L0 I1 H2024), (a) and (b) cap05 cap10 cap20 aucc columns for the asked unit', () => {
  const summary = tableOf('e1', 'summary');
  const scopes = ['예보 9개 구 합계(기록 가중)', '예보 9개 구 평균', '은평구 제외 합계(기록 가중)'];
  for (const unit of ['100m 칸', '동']) {
    const p = pivotCapture(summary.rows, unit);
    assert.deepEqual(p.columns.map((c) => c.label), ['범위', '순위 방식', '(a) 상위 5%', '(a) 상위 10%', '(a) 상위 20%', '(a) 곡선 면적',
      '(b) 상위 5%', '(b) 상위 10%', '(b) 상위 20%', '(b) 곡선 면적']);
    assert.equal(p.rows.length, 15);
    p.rows.forEach((row, i) => {
      for (const inp of ['a', 'b']) {
        const src = summary.rows.find((r) => r.unit === unit && r.scope === scopes[Math.floor(i / 5)] && r.ranker === row.ranker
          && r.input.startsWith(`(${inp})`));
        for (const m of ['cap05', 'cap10', 'cap20', 'aucc']) assert.equal(row[`${inp}_${m}`], src[m], `${unit} ${i} ${inp}_${m}`);
      }
    });
  }
  const one = pivotCapture([{ scope: 'X', unit: '동', input: '(a) q', ranker: 'G1', n_gu: 3, aucc: 0.5, cap05: 0.1, cap10: 0.2, cap20: 0.3 }], '동', ['X'], ['G1', 'L1']);
  assert.equal(one.rows[0].scope, 'X(계산에 든 구 3개)');
  assert.equal(one.rows[1].a_cap10, null);
  assert.deepEqual(pivotCapture(undefined, '동').rows.length, 15);
});

test('claimMatrix: 12 judgements become 4 unit-input rows × 3 comparisons; a missing id gives null', () => {
  const e1 = readData('evidence/e1.json');
  const m = claimMatrix(e1.claims);
  assert.deepEqual(m.columns.map((c) => c.key), ['row', 'random', 'L0', 'I1']);
  assert.equal(m.rows[0].random, '구별되지 않음 (Z 0.37, p 0.3568)');
  assert.equal(m.rows[2].L0, '구별되지 않음 (높은 구 2 · 낮은 구 3)');
  assert.equal(m.rows[3].I1, '더 많이 찾음 (높은 구 4 · 낮은 구 1)');
  assert.equal(claimMatrix(e1.claims.slice(1)), null);
  assert.equal(claimMatrix(undefined), null);
  assert.equal(matrixCell('형식 밖 문장'), '형식 밖 문장');
});

test('evidence tables flag integer columns (counts, years, gu counts) so the screen formats per column', () => {
  const col = (doc, tid, key) => tableOf(doc, tid).columns.find((c) => c.key === key);
  for (const [doc, tid, key] of [['e1', 'by_gu', 'n_rec'], ['e1', 'summary', 'n_gu'], ['e2', 'strata_auc_60', 'wave'],
    ['e4', 'e4_repeat', 'thr'], ['e5', 'indicator_validity', 'n_dong'], ['e6', 'maup', 'wave'], ['e7', 'rain_ratio', 'r']]) {
    assert.equal(col(doc, tid, key).int, true, `${doc} ${tid} ${key}`);
  }
});

test('missing evidence files show 준비 중입니다. in their place; fixed boxes still draw', () => {
  const h7 = s7Html({}, undefined);
  assert.equal(count(h7, 'data-ev='), 0);
  assert.ok(count(h7, PLACEHOLDER) >= 3);
  for (const s of [...S7_LIMITS, ...S7_LQ, TIER_CARD.name, ...S7_KEYS]) assert.ok(h7.includes(esc(s)), s);
  const h8 = s8Html({});
  assert.equal(count(h8, 'data-ev="s8"'), 1);
  assert.ok(h8.includes(PLACEHOLDER));
  for (const s of [...S8_LIMITS, CRS_TEXT, S8_MAUP]) assert.ok(h8.includes(esc(s)), s);
  const h5 = s5Html({});
  assert.equal(count(h5, 'data-ev='), 0);
  assert.equal(count(h5, 'class="ev-curve"'), 0);
  assert.ok(count(h5, PLACEHOLDER) >= 5);
  for (const s of [...S5_LIMITS, ...S5_KEYS, ...S5_DESIGN_ITEMS.map(([, d]) => d), ...S5_EVENT_ITEMS, S5_GRID, S5_H2024, ...S5_HIST]) {
    assert.ok(h5.includes(esc(s)), s);
  }
  const h9 = s9Html({});
  assert.equal(count(h9, 'data-ev='), 0);
  assert.ok(h9.includes(PLACEHOLDER));
  assert.ok(!h9.includes('60mm 값의')); // 표가 없으면 중앙값 줄도 없다
  for (const s of [...S9_LIMITS, S9_DONG, ...S9_MEANING, ...S9_LINKS.map((l) => l.hash)]) assert.ok(h9.includes(esc(s)), s);
});

test('evidence strings are escaped (claims, captions, alt, notes, card text, table cells)', () => {
  const evil = '<img src=x onerror=alert(1)>';
  const card = { id: 'x', name: evil, formula: evil, unit: evil, time: evil, source: evil, interpretation: evil };
  const h7 = s7Html({
    e1: { claims: [{ id: 'dong_a_random', text: evil }, { id: 'dong_b_random', text: evil }] },
    e2: { figures: [{ src: 'assets/fig/e5_flq60.png', alt: evil, caption: evil }] },
    e5: { tables: [{ id: 'indicator_validity', title: evil, columns: [{ key: 'label', label: evil }], rows: [{ label: evil, rho: 0.5 }], note: evil }] },
  }, { cards: [card] });
  const h8 = s8Html({ e6: { note: evil, tables: [{ id: 'resid_class', columns: [], rows: [{ class: evil }] }],
    figures: [{ src: 'assets/fig/e6_maup.png" onload="x', alt: evil, caption: evil }] } });
  const tab = (id) => ({ id, title: evil, columns: [{ key: 'v', label: evil }], rows: [{ v: evil, group: evil, mean_abs: 1, drop_mean: 1 }], note: evil });
  const curve = (id) => ({ id, title: evil, series: [{ label: 'G1', points: Array.from({ length: 21 }, (_, i) => [i / 20, i / 20]) }] });
  const h5 = s5Html({
    e1: { claims: [{ id: 'x', text: evil }], tables: [tab('by_gu'), tab('parcel_2025'),
      { id: 'summary', columns: [], rows: [{ scope: evil, unit: '100m 칸', input: '(a) x', ranker: 'G1', n_gu: 1, cap10: 0.1 }] }],
    curves: ['dong_a_pooled9', 'cell_b_pooled9'].map(curve) },
    e2: { claims: [{ id: 'selection', text: evil }], tables: ['strata_auc_60', 'event_out', 'capture_2022_summary'].map(tab) },
    e3: { note: evil, tables: ['shap_abs_mean', 'perm_importance'].map(tab), figures: [{ src: 'assets/fig/e3_shap_main.png', alt: evil, caption: evil }] },
    e4: { tables: [tab('e4_repeat')] },
  });
  const h9 = s9Html({ e7: { tables: [tab('rain_ratio'), tab('uniform_invariance')] },
    e1: { tables: [{ id: 'summary', rows: [{ scope: evil, unit: '100m 칸', input: '(b) x', ranker: 'G1', cap10: 0.1 }] }] } });
  for (const h of [h7, h8, h5, h9]) {
    assert.ok(!h.includes('<img src=x'), h);
    assert.ok(h.includes('&lt;img src=x onerror=alert(1)&gt;'));
  }
  assert.ok(!h8.includes('" onload="'));
  assert.equal(count(h5, 'data-ev="s5"'), S5_TABLE_COUNT);
  assert.equal(count(h5, 'class="ev-curve"'), 2);
});

// 가짜 절 요소: querySelector('[data-ev-body]')가 innerHTML만 가진 몸체를 돌려준다
function fakeSection(id) {
  const body = { innerHTML: `<p class="placeholder">${PLACEHOLDER}</p>` };
  return { id, body, querySelector: (sel) => (sel === '[data-ev-body]' ? body : null) };
}

function stubFetch(t, respond) {
  const calls = [];
  const orig = globalThis.fetch;
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    return respond(String(url));
  };
  t.after(() => { globalThis.fetch = orig; });
  return calls;
}

const json = (doc) => ({ ok: true, status: 200, json: async () => doc });
const status = (code) => ({ ok: false, status: code, json: async () => ({}) });

test('EVIDENCE_SECTIONS lists the sections this module draws', () => assert.deepEqual(EVIDENCE_SECTIONS, ['s7', 's8', 's5', 's9', 's6']));

test('index.html gives every evidence section a [data-ev-body] slot', () => {
  const html = readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8');
  for (const id of EVIDENCE_SECTIONS) {
    const sec = html.match(new RegExp(`<section id="${id}"[\\s\\S]*?</section>`))[0];
    assert.equal(count(sec, 'data-ev-body'), 1, id);
  }
});

test('initEvidence ⑤ loads e1–e4, ⑥ loads e7 and e1, ⑦ loads nothing', async (t) => {
  const docs = { ...realS5(), e7: readData('evidence/e7.json') };
  const calls = stubFetch(t, (url) => json(docs[url.match(/(e\d)\.json$/)[1]]));
  const s5 = fakeSection('s5');
  await initEvidence(s5, { base: 'data/' });
  assert.deepEqual(calls.splice(0).sort(), ['data/evidence/e1.json', 'data/evidence/e2.json', 'data/evidence/e3.json', 'data/evidence/e4.json']);
  assert.equal(count(s5.body.innerHTML, 'data-ev="s5"'), S5_TABLE_COUNT);
  const s9 = fakeSection('s9');
  await initEvidence(s9, { base: 'data/' });
  assert.deepEqual(calls.splice(0).sort(), ['data/evidence/e1.json', 'data/evidence/e7.json']);
  assert.equal(count(s9.body.innerHTML, 'data-ev="s9"'), 3);
  const s6 = fakeSection('s6');
  await initEvidence(s6, { base: 'data/' });
  assert.deepEqual(calls, []);
  assert.equal(count(s6.body.innerHTML, 'data-limit='), 15);
});

test('initEvidence loads a section on the first visit only; 404 shows 준비 중입니다.', async (t) => {
  const calls = stubFetch(t, () => status(404));
  const root = fakeSection('s8');
  await initEvidence(root, { base: 'data/' });
  await initEvidence(root, { base: 'data/' });
  assert.deepEqual(calls, ['data/evidence/e6.json']);
  assert.ok(root.body.innerHTML.includes(PLACEHOLDER));
  assert.equal(count(root.body.innerHTML, 'data-ev="s8"'), 1);
  assert.ok(root.body.innerHTML.includes(esc(S8_LIMITS[0])));
});

test('initEvidence ③ loads e1, e2, e5 and uses ctx.indicators', async (t) => {
  const docs = realS7();
  const calls = stubFetch(t, (url) => json(docs[url.match(/(e\d)\.json$/)[1]]));
  const root = fakeSection('s7');
  await initEvidence(root, { base: '/fx/', indicators: readData('indicators.json') });
  assert.deepEqual(calls.sort(), ['/fx/evidence/e1.json', '/fx/evidence/e2.json', '/fx/evidence/e5.json']);
  assert.equal(count(root.body.innerHTML, 'data-ev="s7"'), 1);
  assert.equal(count(root.body.innerHTML, 'data-card="'), 8);
});

test('initEvidence: a load failure other than 404 is shown in the section and retried on the next visit', async (t) => {
  const calls = stubFetch(t, () => status(500));
  const root = fakeSection('s8');
  await initEvidence(root, { base: 'data/' });
  assert.match(root.body.innerHTML, /근거 자료를 불러오지 못했습니다/);
  await initEvidence(root, { base: 'data/' });
  assert.equal(calls.length, 2);
  await assert.rejects(initEvidence(fakeSection('s3'), { base: 'data/' }), RangeError);
});
