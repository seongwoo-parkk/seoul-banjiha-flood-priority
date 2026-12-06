// 발표용 분석 절 ③ 지표·④ 공간분석·⑤ 예측·검증·⑥ 강우 시나리오·⑦ 한계·시사점(view_evidence.js) 시험.
// 고정 문장(F8·F9 브리프 그대로), 판정 문장 찾기, 집계 범위 꼬리표, Moran's I 문장(화면에서는 '섬' 대신 '이웃 없는 동'),
// 포착률 피벗(pivotCapture), 절 HTML의 그리는 순서·표 수·접힌 표·곡선·링크·이스케이프, 첫 방문 한 번 적재와 404 대체를 본다.
// view_evidence.js는 모듈 최상위에서 DOM을 건드리지 않으므로 node에서 그대로 import한다(S5_TABLE_COUNT도 같은 방식).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  claimText, scopeLabel, moranNote, s7Html, s8Html, s5Html, s9Html, s6Html, initEvidence, EVIDENCE_SECTIONS,
  pivotCapture, rainRatioText, s9AggTable, S5_TABLE_COUNT, LIMITS, IMPLICATIONS, S9_LINKS,
  S7_LIMIT, S7_LQ, S7_ROLE, S8_LIMIT, S8_MAUP, S8_LISA, S8_TECH, TIER_CARD, CRS_TEXT,
  S5_LIMIT, S5_DATA, S5_Y, S5_DESIGN, S5_DEFAULT, S5_L1, S5_EVENT, S5_GRID, S5_H2024, S5_HIST,
  S9_LIMIT, S9_DONG, S9_MEANING,
} from '../../web/js/view_evidence.js';
import { esc } from '../../web/js/tablehtml.js';
import { parseHash, toHash } from '../../web/js/state.js';

const readData = (name) => JSON.parse(readFileSync(new URL(`../../web/data/${name}`, import.meta.url), 'utf8'));
const count = (s, needle) => s.split(needle).length - 1;
const PLACEHOLDER = '준비 중입니다.';

test('claimText returns the text by id, null for a missing id', () => {
  const doc = { claims: [{ id: 'a', text: '가' }, { id: 'b', text: '나' }] };
  assert.equal(claimText(doc, 'b'), '나');
  assert.equal(claimText(doc, 'zz'), null);
  assert.equal(claimText({}, 'a'), null);
  assert.equal(claimText(undefined, 'a'), null);
  const e1 = readData('evidence/e1.json');
  assert.match(claimText(e1, 'dong_a_random'), /^동·입력 \(a\) 60mm 균일·무작위 대비: /);
  assert.match(claimText(e1, 'dong_b_random'), /^동·입력 \(b\) 2025 실황 강우·무작위 대비: /);
});

test('S7/S8 fixed strings', () => {
  assert.equal(S7_LIMIT, '지표 값은 AI 모형이 학습한 가중치로 계산한 설명 지표입니다. 2022년 기록과의 상관은 학습에 쓴 사건이라 표본 안 값입니다.');
  assert.equal(S7_LQ, 'FLQ는 수업 지표 입지계수(LQ)의 변형입니다. 구역 반지하 주택의 AI 예측값 평균을 구 또는 서울 전체 평균으로 나눈 값으로, 기준은 1입니다.');
  assert.equal(S7_ROLE, 'FLQ_서울60은 지형·건축물·과거 침수흔적 조건의 입지 민감도를 보이는 설명 지표이고, FLQ_구(실제 강우)는 2025년 표본 밖 검증에서 무작위보다 나은 순위 지표입니다.');
  { // 감사 M-10: 문장 속 동 수(51개 중 24개가 ±2 밖)가 공개 잔차 등급 표와 맞는다
    const e6 = JSON.parse(readFileSync(new URL('../../web/data/evidence/e6.json', import.meta.url), 'utf8'));
    const rows = e6.tables.find((t) => t.id === 'resid_class').rows;
    assert.deepEqual([rows.length, rows.filter((r) => r.class !== '보통').length], [51, 24]);
  }
  assert.equal(S8_LIMIT, '잔차 등급과 LISA는 2025년 예보 9개 구의 동 단위 결과입니다(MAUP 표는 2022년과 100m 구역도 함께 비교합니다). 잔차 원값은 공개하지 않고 등급만 표시합니다. 보정 예측 1건 이상인 동만 대상이라 표본이 작습니다. 잔차는 포아송 가정의 표준화 값인데 51개 동 중 24개가 ±2 밖이라, 동별 기록이 그 가정보다 크게 흩어집니다.');
  assert.equal(S8_MAUP, '같은 AI 모형도 동 단위로는 상위 10%에 든 실제 기록이 적고, 100m 구역 단위에서 더 많이 찾습니다. 100m 구역 순위를 내는 근거입니다.');
  assert.equal(S8_LISA, '전역 검정에서 잔차 군집이 뚜렷하지 않아 국지 등급은 참고로만 봅니다.'); // F8 리뷰 이월
  assert.deepEqual(S8_TECH.columns.map((c) => c.label), ['기법', '쓰임']);
  assert.deepEqual(S8_TECH.rows.map((r) => S8_TECH.columns.map((c) => r[c.key])), [
    ['점-폴리곤 공간조인', '침수흔적 도형 안 반지하 주택 판정'],
    ['반경 500m 이웃 상대고도', '주변보다 낮은 정도'],
    ['침수흔적 거리', '2010·2011년 흔적까지 최단 거리'],
    ['100m 격자 집계', '구역 단위 순위'],
    ['투영좌표계 EPSG:5179', '거리·면적 계산'],
  ]);
  assert.equal(CRS_TEXT, '좌표계: 분석 EPSG:5179(UTM-K), 지도 표시 EPSG:3857(웹 메르카토르)');
  const { id, ...card } = TIER_CARD;
  assert.equal(typeof id, 'string');
  assert.deepEqual(card, {
    name: '점검 단계(100m 구역)',
    formula: '구 안 100m 구역을 AI 예측값 평균(구 전체 60mm 균일)으로 줄 세운 뒤, 반지하 주택 누적 비율 5·10·20%에서 최우선·우선·차순위로 나눔',
    unit: '단계(구 내 상대 순위)',
    time: '건축물대장 2026.10, 학습 2020–2024',
    source: '서울시 침수흔적도·건축물대장·FABDEM',
    interpretation: '담당자 탭 지도의 색. 침수 확률이 아님',
  });
});

test('TIER_CARD has the indicator card keys; fixed sentences use the 합니다 style; CRS_TEXT is the footer text', () => {
  const ind = readData('indicators.json');
  assert.deepEqual(Object.keys(TIER_CARD).sort(), Object.keys(ind.cards[0]).sort());
  // S5_DATA는 '학습 자료: …' 꼬리표 문장이라 종결 어미가 없다(브리프 그대로)
  for (const t of [S7_LIMIT, S7_LQ, S7_ROLE, S8_LIMIT, S8_MAUP, S8_LISA, S5_LIMIT, S5_Y, S5_DESIGN, S5_DEFAULT, S5_L1, S5_EVENT,
    S5_GRID, S5_H2024, S5_HIST, S9_LIMIT, S9_DONG, S9_MEANING]) {
    assert.deepEqual([...t.matchAll(/(.)다\./g)].filter((m) => m[1] !== '니').map((m) => m[0]), [], t);
    assert.doesNotMatch(t, /요\./, t);
  }
  assert.ok(readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8').includes(`<p id="crs">${CRS_TEXT}</p>`));
});

test('scopeLabel adds the gu count inside or after the parentheses', () => {
  assert.equal(scopeLabel('예보 9개 구 합계(기록 가중)', 8), '예보 9개 구 합계(기록 가중, 계산에 든 구 8개)'); // ')'로 끝나면 괄호 안
  assert.equal(scopeLabel('예보 9개 구 평균', 8), '예보 9개 구 평균(계산에 든 구 8개)'); // 아니면 뒤에 괄호
  assert.equal(scopeLabel('은평구 제외 합계(기록 가중)', 7), '은평구 제외 합계(기록 가중, 계산에 든 구 7개)');
});

test('scopeLabel shows the gu count actually used', () => {
  assert.equal(scopeLabel('예보 9개 구 합계(기록 가중)', 8), '예보 9개 구 합계(기록 가중, 계산에 든 구 8개)');
  assert.equal(scopeLabel('2022 기록 50건 이상 구 평균', 13), '2022 기록 50건 이상 구 평균(계산에 든 구 13개)');
  assert.equal(scopeLabel('은평구 단독', null), '은평구 단독'); // 구 수가 없으면 그대로
  assert.equal(scopeLabel('은평구 단독', undefined), '은평구 단독');
});

test("moranNote keeps the Moran's I sentences and says 이웃 없는 동 instead of 섬", () => {
  const e6 = readData('evidence/e6.json');
  const t = moranNote(e6.note);
  assert.equal(t, "잔차 전역 Moran's I 0.084(순열 999회 p 0.062)로 잔차의 공간 군집은 뚜렷하지 않다. "
    + '대상은 보정 예측 1건 이상인 동 49개(이웃 없는 동 2개 제외)다.');
  assert.equal(moranNote(undefined), null);
  assert.equal(moranNote('Moran 문장이 없는 주석이다.'), 'Moran 문장이 없는 주석이다.'); // 못 찾으면 주석 전체
  assert.equal(moranNote('대상 49개(섬 3개 제외)다.'), '대상 49개(이웃 없는 동 3개 제외)다.');
});

const realS7 = () => ({ e1: readData('evidence/e1.json'), e2: readData('evidence/e2.json'), e5: readData('evidence/e5.json') });

test('s7Html draws limits, LQ, 8 cards, the validity table, two claims, the FLQ_서울60 figure and the role sentence in order', () => {
  const docs = realS7();
  const ind = readData('indicators.json');
  const h = s7Html(docs, ind);
  assert.equal(count(h, 'data-ev="s7"'), 1);
  assert.equal(count(h, 'data-ev='), 1);
  assert.equal(count(h, 'data-card="'), 8);
  assert.ok(h.includes(`data-card="${TIER_CARD.id}"`));
  const at = [S7_LIMIT, S7_LQ, 'data-card="flq_gu"', `data-card="${TIER_CARD.id}"`, 'data-ev="s7"',
    claimText(docs.e1, 'dong_a_random'), claimText(docs.e1, 'dong_b_random'), 'assets/fig/e5_flq60.png', S7_ROLE].map((s) => h.indexOf(s));
  assert.ok(at.every((i) => i >= 0), JSON.stringify(at));
  assert.deepEqual([...at].sort((a, b) => a - b), at);
  assert.ok(h.indexOf('<p class="limits">') === h.indexOf(S7_LIMIT) - '<p class="limits">'.length); // 첫 문단이 한계
  assert.ok(!h.includes(PLACEHOLDER));
  assert.ok(!h.includes('순위 목록의 기준')); // indicators.py 개편 반영(재내보내기)
});

test('s8Html draws limits, CRS, the technique table, MAUP, residual and LISA parts in order with four evidence tables', () => {
  const e6 = readData('evidence/e6.json');
  const h = s8Html({ e6 });
  assert.equal(count(h, 'data-ev="s8"'), 4);
  assert.equal(count(h, 'data-ev='), 4);
  const at = [S8_LIMIT, CRS_TEXT, '점-폴리곤 공간조인', 'data-table="maup"', 'assets/fig/e6_maup.png', S8_MAUP,
    'assets/fig/e6_resid.png', 'data-table="resid_class"', 'Moran&#39;s I 0.084', '<h2>2025년 잔차 국지 지표(LISA)</h2>', S8_LISA,
    'assets/fig/e6_lisa.png', 'data-table="lisa_resid"']
    .map((s) => h.indexOf(s));
  // F8 리뷰 이월: LISA 소제목 바로 아래 한 줄
  assert.ok(h.includes(`<h2>2025년 잔차 국지 지표(LISA)</h2><p class="ev-lead">${S8_LISA}</p>`));
  assert.ok(!h.includes('LISA 군집</h2>'));
  assert.ok(at.every((i) => i >= 0), JSON.stringify(at));
  assert.deepEqual([...at].sort((a, b) => a - b), at);
  assert.ok(h.includes('예보 9개 구 합계(기록 가중, 계산에 든 구 8개)'));
  assert.ok(!h.includes('예보 9개 구 합계(기록 가중)<'));
  assert.ok(!/섬 \d+개/.test(h));
  assert.ok(!h.includes(PLACEHOLDER));
});

test('evidence tables flag integer columns (counts, years, gu counts) so the screen formats per column', () => {
  const col = (doc, tid, key) => readData(`evidence/${doc}.json`).tables.find((t) => t.id === tid).columns.find((c) => c.key === key);
  for (const [doc, tid, key] of [['e1', 'by_gu', 'n_rec'], ['e1', 'summary', 'n_gu'], ['e2', 'strata_auc_60', 'wave'],
    ['e4', 'e4_repeat', 'thr'], ['e5', 'indicator_validity', 'n_dong'], ['e6', 'maup', 'wave'], ['e7', 'rain_ratio', 'r']]) {
    assert.equal(col(doc, tid, key).int, true, `${doc} ${tid} ${key}`);
  }
  for (const [doc, tid, key] of [['e1', 'summary', 'cap10'], ['e1', 'by_gu', 'cap05'], ['e7', 'uniform_invariance', 'min']]) {
    assert.equal(col(doc, tid, key).int, undefined, `${doc} ${tid} ${key}`);
  }
});

test('S5/S9 fixed strings', () => {
  assert.equal(S5_LIMIT, '검증 값은 2020–2024년 기록으로 학습한 모형을 2022년(구 단위 교차검증)과 2025년 8월 13일 호우(시간 밖)에 적용한 결과입니다. 2025년 기록의 66%가 은평구에 몰려 있어 집계 방식에 따라 결론이 달라지므로 세 가지 집계를 함께 싣습니다.');
  assert.equal(S5_DATA, '학습 자료: 침수흔적 안 반지하 주택 9,094곳(2020–2024 연도별 합, 97.6%가 2022년).');
  assert.equal(S5_Y, '예측 대상(y)은 반지하 주택(필지)이 그해 서울시 침수흔적도 도형 안에 들었는지 여부입니다.');
  assert.equal(S5_DESIGN, '검증 구조: 2020–2024년 기록으로 학습하고, 자치구 단위 5겹 교차검증(공간 블록)으로 AI 모형 설정 24개 중 하나를 골랐으며, 학습에 쓰지 않은 2025년 8월 13일 호우로 시험했습니다. 기준 모형은 가법 로지스틱(L1)과 단순 지수(L0 경사, I1 경사·흔적, H2024 과거 이력)입니다.');
  assert.equal(S5_DEFAULT, '담당자 탭의 기본 순위(100m 구역, 구 전체 동일 강우)는 2025년 검증에서 경사 지수와 구별되지 않았습니다(판정 문장 참조).');
  assert.equal(S5_L1, '기준 모형 L1은 구별 평균 기준과 2022년 교차검증에서 AI 모형(G1)보다 많이 찾은 경우가 있습니다.');
  assert.equal(S5_EVENT, '2022년을 빼고 학습하면 기준 모형(L1)의 2022년 AUC가 0.144로 떨어집니다. 작은 사건에서 배운 강우 효과가 뒤집히기 때문이며, 구 안 AUC는 0.61–0.66입니다. 같은 시험에서 AI 모형(G1)의 AUC(0.662)도 경사·흔적 지수(I1, 0.717)보다 낮습니다.');
  assert.equal(S5_GRID, 'AI 모형 설정 24개가 모두 기준 모형보다 높아, 설정 선택의 낙관이 결론을 바꾸지 않습니다.');
  assert.equal(S5_H2024, 'H2024는 2022년 기록을 포함하므로 2022년 검증에서 제외합니다.');
  assert.equal(S5_HIST, '같은 규모에서 동 단위 기록 가중 합계로는 과거 이력 순서(H2024)가 AI 순서와 비슷하거나 낫고, 100m 구역 단위(기록 가중 합계)의 상위 10·20%와 곡선 면적에서는 AI 순서가 더 많이 찾았습니다.');
  assert.equal(S9_LIMIT, '강우 시나리오 분석은 2025년 결과를 본 뒤에 정리한 것이며, 은평구가 2025년 기록의 66%를 차지합니다. 시간당 80mm를 넘는 학습 기록은 2022년 한 사건뿐이라 그 이상의 강우 효과는 불확실합니다.');
  assert.equal(S9_DONG, '동 단위에서는 실제 강우를 넣은 순위가 2022·2025년 모두 균일 강우보다 많이 찾았습니다.');
  // 판정 F9-1(e7 순위상관 실측이 1이 아니라 0.997 이상)
  assert.equal(S9_MEANING, '구 전체에 같은 비가 오면 구 안 순서가 거의 바뀌지 않습니다(표의 두 비교에서 순위상관 0.997 이상). 그래서 담당자 탭의 기본 순위는 구 전체 60mm 균일 강우로 고정해 강우와 무관하게 둡니다. 강우 분포는 담당자 탭의 강우 시나리오 메뉴에서 가정으로만 넣습니다.');
  // 문장 속 하한(0.997)이 실제 표의 최솟값과 맞는다
  const inv = readData('evidence/e7.json').tables.find((t) => t.id === 'uniform_invariance');
  assert.ok(inv.rows.every((r) => r.min >= 0.997), JSON.stringify(inv.rows));
  assert.deepEqual(S9_LINKS.map((l) => [l.text, l.hash]), [
    ['2025.8.13 호우 재현 보기', '#s3/gu=11380/rain=p2025/budget=10/view=risk_gu'],
    ['2022.8.8 호우 재현 보기', '#s3/gu=11380/rain=p2022/budget=10/view=risk_gu'],
    ['가상 강우 집중 예시 보기', '#s3/gu=11380/rain=storm:37.6176,126.9227,90,3/budget=10/view=risk_gu'],
  ]);
  // 링크는 담당자 탭 해시의 정규형이다(열면 그 상태 그대로, 해시를 고쳐 쓰지 않는다)
  const meta = readData('meta.json');
  for (const { hash } of S9_LINKS) {
    const st = parseHash(hash, meta);
    assert.equal(st.section, 's3');
    assert.equal(st.rain.adjusted, undefined, hash);
    assert.equal(toHash(st), hash);
  }
});

test('pivotCapture: 15 rows (3 scopes × G1 L1 L0 I1 H2024), (a) and (b) cap05 cap10 cap20 aucc columns for the asked unit', () => {
  const summary = readData('evidence/e1.json').tables.find((t) => t.id === 'summary');
  const keys = ['scope', 'ranker', 'a_cap05', 'a_cap10', 'a_cap20', 'a_aucc', 'b_cap05', 'b_cap10', 'b_cap20', 'b_aucc'];
  const scopes = ['예보 9개 구 합계(기록 가중)', '예보 9개 구 평균', '은평구 제외 합계(기록 가중)'];
  const rankers = ['G1', 'L1', 'L0', 'I1', 'H2024'];
  for (const unit of ['100m 칸', '동']) {
    const p = pivotCapture(summary.rows, unit);
    assert.deepEqual(p.columns.map((c) => c.key), keys);
    assert.deepEqual(p.columns.map((c) => c.label), ['범위', '순위 방식', '(a) 상위 5%', '(a) 상위 10%', '(a) 상위 20%', '(a) 곡선 면적',
      '(b) 상위 5%', '(b) 상위 10%', '(b) 상위 20%', '(b) 곡선 면적']);
    assert.equal(p.rows.length, 15);
    assert.deepEqual(p.rows.map((r) => r.ranker), scopes.flatMap(() => rankers));
    assert.deepEqual([...new Set(p.rows.map((r) => r.scope))], ['예보 9개 구 합계(기록 가중, 계산에 든 구 8개)',
      '예보 9개 구 평균(계산에 든 구 8개)', '은평구 제외 합계(기록 가중, 계산에 든 구 7개)']);
    p.rows.forEach((row, i) => {
      for (const inp of ['a', 'b']) {
        const src = summary.rows.find((r) => r.unit === unit && r.scope === scopes[Math.floor(i / 5)] && r.ranker === row.ranker
          && r.input.startsWith(`(${inp})`));
        for (const m of ['cap05', 'cap10', 'cap20', 'aucc']) assert.equal(row[`${inp}_${m}`], src[m], `${unit} ${i} ${inp}_${m}`);
      }
    });
  }
  const cell = pivotCapture(summary.rows, '100m 칸');
  assert.deepEqual([cell.rows[0].a_cap10, cell.rows[0].b_cap10], [0.302, 0.2632]); // 기록 가중 합계 G1
  assert.ok(cell.rows.some((r) => r.ranker === 'L1')); // 기준 모형 L1을 반드시 넣는다
  assert.equal(pivotCapture(summary.rows, '동').rows[0].a_cap10, 0.05563);
  // 범위·순위를 고를 수 있고, 없는 조합은 빈 칸(null)이다. 범위 꼬리표는 그 범위의 구 수로 한 번 정한다
  const one = pivotCapture([{ scope: 'X', unit: '동', input: '(a) q', ranker: 'G1', n_gu: 3, aucc: 0.5, cap05: 0.1, cap10: 0.2, cap20: 0.3 },
    { scope: 'X', unit: '100m 칸', input: '(b) q', ranker: 'L1', n_gu: 9, aucc: 0.9, cap05: 0.9, cap10: 0.9, cap20: 0.9 }], '동', ['X'], ['G1', 'L1']);
  const empty = { b_cap05: null, b_cap10: null, b_cap20: null, b_aucc: null };
  assert.deepEqual(one.rows, [
    { scope: 'X(계산에 든 구 3개)', ranker: 'G1', a_cap05: 0.1, a_cap10: 0.2, a_cap20: 0.3, a_aucc: 0.5, ...empty },
    { scope: 'X(계산에 든 구 3개)', ranker: 'L1', a_cap05: null, a_cap10: null, a_cap20: null, a_aucc: null, ...empty },
  ]);
  assert.deepEqual(pivotCapture(undefined, '동').rows.length, 15); // 자료가 없으면 빈 칸만
});

test('rainRatioText builds the 75·80·85mm median sentence from the table values', () => {
  const t = { rows: [60, 75, 80, 85, 90].map((r, i) => ({ r, median: 1 + i * 0.111, q25: 1, q75: 2 })) };
  assert.equal(rainRatioText(t), '구 전체 강우를 60mm에서 75·80·85mm로 올리면 100m 구역 지수의 중앙값은 60mm 값의 1.11·1.22·1.33배입니다.');
  assert.equal(rainRatioText({ rows: [{ r: 75, median: 1.2 }] }), null); // 80·85mm 행이 없으면 문장을 만들지 않는다
  assert.equal(rainRatioText(undefined), null);
  const e7 = readData('evidence/e7.json');
  const rr = e7.tables.find((x) => x.id === 'rain_ratio');
  const m = (r) => rr.rows.find((x) => x.r === r).median.toFixed(2);
  assert.equal(rainRatioText(rr), `구 전체 강우를 60mm에서 75·80·85mm로 올리면 100m 구역 지수의 중앙값은 60mm 값의 ${m(75)}·${m(80)}·${m(85)}배입니다.`);
});

const realS5 = () => ({ e1: readData('evidence/e1.json'), e2: readData('evidence/e2.json'), e3: readData('evidence/e3.json'),
  e4: readData('evidence/e4.json') });
const unfolded = (h) => h.replace(/<details[\s\S]*?<\/details>/g, '');

test('s5Html draws limits, E2, E1, E3 and E4 blocks in order with S5_TABLE_COUNT tables, one open table per block', () => {
  const docs = realS5();
  const h = s5Html(docs);
  assert.equal(S5_TABLE_COUNT, 10);
  assert.equal(count(h, 'data-ev="s5"'), S5_TABLE_COUNT);
  assert.equal(count(h, 'data-ev='), S5_TABLE_COUNT);
  const at = [S5_LIMIT, S5_Y, S5_DESIGN, S5_DATA,
    claimText(docs.e2, 'selection'), 'data-table="strata_auc_60"', 'data-table="event_out"', S5_EVENT, S5_GRID,
    'data-table="capture_2022_summary"', S5_H2024,
    claimText(docs.e1, 'dong_a_random'), claimText(docs.e1, 'cell_b_I1'), 'data-table="by_gu"', 'data-table="capture_cell"',
    'data-table="capture_dong"', S5_DEFAULT, S5_L1, 'class="ev-curves"', 'data-table="parcel_2025"', S5_HIST,
    'assets/fig/e3_shap_main.png', 'data-table="shap_abs_mean"', 'data-table="perm_importance"', '정적 조건 사이 상호작용 몫은 34%',
    'data-table="e4_repeat"'].map((s) => h.indexOf(s));
  assert.ok(at.every((i) => i >= 0), JSON.stringify(at));
  assert.deepEqual([...at].sort((a, b) => a - b), at);
  assert.ok(h.startsWith(`<p class="limits">${S5_LIMIT}</p>`)); // 첫 문단이 한계
  for (const c of docs.e1.claims) assert.ok(h.includes(`<li>${c.text}</li>`), c.id); // 판정 문장 12개
  assert.equal(docs.e1.claims.length, 12);
  // 블록마다 핵심 표 하나만 펼치고 나머지는 접는다(접힌 표도 DOM에 있다)
  assert.equal(count(h, '<details class="ev-fold">'), 6);
  const open = unfolded(h);
  assert.deepEqual([...open.matchAll(/data-table="([^"]+)"/g)].map((m) => m[1]),
    ['strata_auc_60', 'capture_cell', 'shap_abs_mean', 'e4_repeat']);
  // 피벗 표: 범위 꼬리표에 계산에 든 구 수, 실수 값은 소수 3자리(1.0도 1.000)
  assert.ok(h.includes('예보 9개 구 합계(기록 가중, 계산에 든 구 8개)'));
  // 곡선: pooled9 동·칸 × (a)·(b) 4장, 각 장에 무작위 대각선과 순위 5개(21점), 범례 하나
  assert.equal(count(h, 'class="ev-curve"'), 4);
  assert.equal(count(h, 'class="ev-diag"'), 4);
  assert.equal(count(h, 'data-series='), 20);
  assert.equal(count(h, 'class="ev-legend"'), 1);
  for (const id of ['dong_a_pooled9', 'dong_b_pooled9', 'cell_a_pooled9', 'cell_b_pooled9']) assert.ok(h.includes(`data-curve="${id}"`), id);
  const g1 = h.match(/data-curve="cell_a_pooled9"[\s\S]*?<path class="ev-line s1"[^>]* d="([^"]+)"/)[1];
  assert.equal(count(g1, 'L'), 20); // 21점
  assert.ok(!h.includes(PLACEHOLDER));
});

test('s9Html: limits, ratio table, 75·80·85mm sentence, invariance table, 3 aggregations, dong and meaning sentences, 3 links', () => {
  const e7 = readData('evidence/e7.json');
  const e1 = readData('evidence/e1.json');
  const h = s9Html({ e7, e1 });
  assert.equal(count(h, 'data-ev="s9"'), 3);
  assert.equal(count(h, 'data-ev='), 3);
  const sentence = rainRatioText(e7.tables.find((t) => t.id === 'rain_ratio'));
  const at = [S9_LIMIT, 'data-table="rain_ratio"', sentence, 'data-table="uniform_invariance"', 'data-table="agg3"', S9_DONG, S9_MEANING,
    ...S9_LINKS.map((l) => `<a href="${l.hash}">${l.text}</a>`)].map((s) => h.indexOf(s));
  assert.ok(at.every((i) => i >= 0), JSON.stringify(at));
  assert.deepEqual([...at].sort((a, b) => a - b), at);
  assert.ok(h.startsWith(`<p class="limits">${S9_LIMIT}</p>`));
  // 집계 3종(판정 F9-3): 100m 칸, 행 = 범위 3종 × 순위 5개(15행, 범위 순서가 먼저), 열 = 범위, 순위 방식, (a)·(b) 상위 10%·곡선 면적.
  // G1만 보이면 같은 점검량에서 L1·단순 지수가 앞서는 경우가 가려진다(검토 Important 1)
  const agg = h.slice(h.indexOf('data-table="agg3"'), h.indexOf('</figure>', h.indexOf('data-table="agg3"')));
  assert.equal(count(agg, '<tr>'), 16); // 머리 1 + 15행
  assert.deepEqual([...agg.matchAll(/<th scope="col"[^>]*>([^<]+)<\/th>/g)].map((m) => m[1]),
    ['범위', '순위 방식', '(a) 10%', '(a) 곡선 면적', '(b) 10%', '(b) 곡선 면적']);
  assert.equal(count(agg, '<td class="num">'), 60);
  const t = s9AggTable(readData('evidence/e1.json').tables.find((x) => x.id === 'summary'));
  assert.equal(t.rows.length, 15);
  assert.deepEqual(t.rows.map((r) => r.ranker), [0, 1, 2].flatMap(() => ['G1', 'L1', 'L0', 'I1', 'H2024']));
  assert.deepEqual([...new Set(t.rows.map((r) => r.scope))], ['예보 9개 구 합계(기록 가중, 계산에 든 구 8개)',
    '예보 9개 구 평균(계산에 든 구 8개)', '은평구 제외 합계(기록 가중, 계산에 든 구 7개)']);
  const l1 = t.rows.find((r) => r.scope === '예보 9개 구 평균(계산에 든 구 8개)' && r.ranker === 'L1');
  assert.deepEqual([l1.a_cap10, l1.b_cap10], [0.2627, 0.3315]); // 실자료 e1 summary
  const g1 = t.rows.find((r) => r.scope === '예보 9개 구 평균(계산에 든 구 8개)' && r.ranker === 'G1');
  assert.deepEqual([g1.a_cap10, g1.b_cap10], [0.205, 0.2793]);
  // 화면 행: 구별 평균 L1의 네 값(소수 3자리)
  const f = (v) => v.toFixed(3);
  assert.ok(agg.includes(`<td class="wrap">예보 9개 구 평균(계산에 든 구 8개)</td><td>L1</td><td class="num">${f(l1.a_cap10)}</td>`
    + `<td class="num">${f(l1.a_aucc)}</td><td class="num">${f(l1.b_cap10)}</td><td class="num">${f(l1.b_aucc)}</td>`));
  assert.ok(agg.includes('<td class="num">0.440</td>')); // 은평구 제외 합계 G1 (b) 0.44 → 0.440
  assert.equal(count(h, '<a href="#s3/'), 3);
  assert.ok(!h.includes('data-goto')); // 고정 해시(main.js가 지금 상태로 바꾸지 않는다)
  assert.ok(!h.includes(PLACEHOLDER));
});

test('s6Html: 15 limits and 3 implications as ordered lists, one data-limit / data-implication per item', () => {
  assert.equal(LIMITS.length, 15);
  assert.equal(IMPLICATIONS.length, 3);
  const h = s6Html();
  assert.equal(count(h, 'data-limit='), 15);
  assert.equal(count(h, 'data-implication='), 3);
  assert.equal(count(h, '<ol'), 2);
  LIMITS.forEach((t, i) => assert.ok(h.includes(`<li data-limit="${i + 1}">${esc(t)}</li>`), t));
  IMPLICATIONS.forEach((t, i) => assert.ok(h.includes(`<li data-implication="${i + 1}">${esc(t)}</li>`), t));
  assert.ok(h.indexOf('data-limit=') < h.indexOf('data-implication=')); // 한계가 먼저
});

test('missing evidence files show 준비 중입니다. in their place; fixed parts still draw', () => {
  const h7 = s7Html({}, undefined);
  assert.equal(count(h7, 'data-ev='), 0);
  assert.ok(count(h7, PLACEHOLDER) >= 3); // 지표 카드 파일, e5 표, e1 판정, e2 그림
  for (const s of [S7_LIMIT, S7_LQ, TIER_CARD.name, S7_ROLE]) assert.ok(h7.includes(s), s);
  const h8 = s8Html({});
  assert.equal(count(h8, 'data-ev="s8"'), 1); // 기법 표만
  assert.ok(h8.includes(PLACEHOLDER));
  for (const s of [S8_LIMIT, CRS_TEXT, S8_MAUP]) assert.ok(h8.includes(s), s);
  const h5 = s5Html({});
  assert.equal(count(h5, 'data-ev='), 0);
  assert.equal(count(h5, 'class="ev-curve"'), 0);
  assert.ok(count(h5, PLACEHOLDER) >= 5);
  for (const s of [S5_LIMIT, S5_Y, S5_DESIGN, S5_DATA, S5_EVENT, S5_GRID, S5_H2024, S5_DEFAULT, S5_L1, S5_HIST]) assert.ok(h5.includes(s), s);
  const h9 = s9Html({});
  assert.equal(count(h9, 'data-ev='), 0);
  assert.ok(h9.includes(PLACEHOLDER));
  assert.ok(!h9.includes('배입니다')); // 표가 없으면 중앙값 문장도 없다
  for (const s of [S9_LIMIT, S9_DONG, S9_MEANING, ...S9_LINKS.map((l) => l.hash)]) assert.ok(h9.includes(s), s);
});

test('evidence strings are escaped (claims, captions, alt, notes, card text, table cells)', () => {
  const evil = '<img src=x onerror=alert(1)>';
  const card = { id: 'x', name: evil, formula: evil, unit: evil, time: evil, source: evil, interpretation: evil };
  const h7 = s7Html({
    e1: { claims: [{ id: 'dong_a_random', text: evil }, { id: 'dong_b_random', text: evil }] },
    e2: { figures: [{ src: 'assets/fig/e5_flq60.png', alt: evil, caption: evil }] },
    e5: { tables: [{ id: 'indicator_validity', title: evil, columns: [{ key: 'label', label: evil }], rows: [{ label: evil }], note: evil }] },
  }, { cards: [card] });
  const h8 = s8Html({ e6: { note: evil, tables: [], figures: [{ src: 'assets/fig/e6_maup.png" onload="x', alt: evil, caption: evil }] } });
  const tab = (id) => ({ id, title: evil, columns: [{ key: 'v', label: evil }], rows: [{ v: evil }], note: evil });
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
  // 피벗 2개는 요약 표가 있으면 기본 범위의 값이 없어도(빈 칸) 그린다. 표 10개가 모두 있다
  assert.equal(count(h5, 'data-ev="s5"'), S5_TABLE_COUNT);
  assert.equal(count(h5, 'class="ev-curve"'), 2); // 있는 곡선만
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
  assert.ok(root.body.innerHTML.includes(S8_LIMIT));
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
  await assert.rejects(initEvidence(fakeSection('s3'), { base: 'data/' }), RangeError); // 이 모듈이 그리지 않는 절
});
