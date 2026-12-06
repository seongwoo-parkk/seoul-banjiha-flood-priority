// 화면 ③ 동 주민센터별 점검 대상 순수 도우미(view_list.js) 시험(F13).
// 동별 집계(tiers.tierCountsByDong 바탕)·범위 안 구역 항목(rank순, cell_info 구역명 또는 동 이름 대체)·복사 실패 대체·고정 문구,
// 목록 복사(TSV)·구 점검 계획 문안의 입력을 본다. DOM·Leaflet은 쓰지 않는다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rankCells, assignTiers, inScope, tierCountsByDong, TIERS } from '../../web/js/tiers.js';
import { dongListTsv, guPlanReport } from '../../web/js/report.js';
import {
  listModel, copyText, COPY_OK, COPY_FAIL, LIST_CAPTION, LIST_COLUMNS, BADGES, BUTTONS, zoneItemText, printItemText, scopeLine,
  listTsv, planText, dongIndex, dongRow, initList,
} from '../../web/js/view_list.js';
import { fakeDom, settle } from './fake_dom.js';

const A = '1138000001';
const B = '1138000002';
const C = '1138000003'; // 동 표(dongs)에 없는 동: 이름은 코드로 대체한다
const DONGS = new Map([
  [A, { adm_cd2: A, dong: '갈현1동', top_p65: true, top_pbasic: false }],
  [B, { adm_cd2: B, dong: '불광1동', top_p65: false, top_pbasic: true }],
]);

// 순위 순서의 [동, 반지하 주택 수]. 합 105. 단계(누적 기준): 1–3위 최우선, 4–5위 우선, 6–7위 차순위, 8–11위 그 외
const SPEC = [[A, 3], [B, 1], [A, 2], [B, 4], [A, 5], [B, 3], [B, 10], [A, 20], [B, 30], [A, 22], [C, 5]];
const RANKED = SPEC.map(([dong, n_p4], k) => ({ id: `${900000 + 100 * k}_1900000`, dong, n_p4, v: SPEC.length - k }));
const CELLS = [...RANKED].reverse(); // 입력 순서는 순위와 다르다
const TIER_MAP = assignTiers(rankCells(CELLS, (c) => c.v));
const id = (rank) => RANKED[rank - 1].id;
const INFO = {
  [id(1)]: { road: '통일로85길', bjd: '갈현동', units: 40 },
  [id(2)]: { road: null, bjd: '불광동', units: 12 },
  // 3위 칸은 cell_info에 항목이 없다
  [id(4)]: { road: '연서로', bjd: '불광동', units: 30 },
  [id(5)]: { road: '갈현로', bjd: '갈현동', units: 20 },
};

test('fixture tiers: ranks 1-3 top, 4-5 second, 6-7 third, the rest other', () => {
  assert.deepEqual(RANKED.map((c) => TIER_MAP.get(c.id).tier), ['t1', 't1', 't1', 't2', 't2', 't3', 't3', 't0', 't0', 't0', 't0']);
});

test('listModel: in-scope cells per dong sum to nCells and nP4', () => {
  const expect = { 5: [3, 6, [[A, 2, 5], [B, 1, 1], [C, 0, 0]]], 10: [5, 15, [[A, 3, 10], [B, 2, 5], [C, 0, 0]]],
    20: [7, 28, [[B, 4, 18], [A, 3, 10], [C, 0, 0]]] };
  for (const pct of [5, 10, 20]) {
    const m = listModel({ cells: CELLS, tierMap: TIER_MAP, budgetPct: pct, dongs: DONGS, info: INFO });
    const [nCells, nP4, rows] = expect[pct];
    assert.equal(m.nCells, nCells, String(pct));
    assert.equal(m.nP4, nP4, String(pct));
    assert.deepEqual(m.rows.map((r) => [r.adm_cd2, r.cells, r.p4]), rows, String(pct));
    assert.equal(m.rows.reduce((s, r) => s + r.cells, 0), m.nCells);
    assert.equal(m.rows.reduce((s, r) => s + r.p4, 0), m.nP4);
    // 따로 센 범위 안 칸과 같다
    const own = CELLS.filter((c) => inScope(TIER_MAP.get(c.id).tier, pct));
    assert.equal(m.nCells, own.length);
    assert.equal(m.nP4, own.reduce((s, c) => s + c.n_p4, 0));
    for (const r of m.rows) assert.equal(r.items.length, r.cells, `${pct} ${r.adm_cd2}`);
    // 동 행은 tierCountsByDong 그대로(순서·단계별 칸 수·범위 안 값)
    assert.deepEqual(m.rows.map(({ adm_cd2, t1, t2, t3, cells, p4 }) => ({ dong: adm_cd2, t1, t2, t3, cells, p4 })),
      tierCountsByDong(CELLS, TIER_MAP, pct));
  }
  const m = listModel({ cells: CELLS, tierMap: TIER_MAP, budgetPct: 10, dongs: DONGS, info: INFO });
  assert.deepEqual(m.rows.map(({ hdong, t1, t2, t3, top65, topBasic }) => [hdong, t1, t2, t3, top65, topBasic]), [
    ['갈현1동', 2, 1, 0, true, false], ['불광1동', 1, 1, 2, false, true], [C, 0, 0, 0, false, false]]);
});

test('listModel without tiers (values not computed): every dong listed, nothing in scope, no throw', () => {
  const m = listModel({ cells: CELLS, tierMap: null, budgetPct: 20, dongs: DONGS, info: INFO });
  assert.equal(m.nCells, 0);
  assert.equal(m.nP4, 0);
  assert.deepEqual(m.rows.map((r) => [r.adm_cd2, r.t1, r.t2, r.t3, r.cells, r.p4, r.items.length]),
    [[A, 0, 0, 0, 0, 0, 0], [B, 0, 0, 0, 0, 0, 0], [C, 0, 0, 0, 0, 0, 0]]);
  assert.deepEqual(listModel({ cells: [], tierMap: new Map(), budgetPct: 5, dongs: DONGS, info: null }), { rows: [], nCells: 0, nP4: 0 });
});

test('listModel items: in-scope only, by rank, title from cell_info or the dong fallback', () => {
  const m = listModel({ cells: CELLS, tierMap: TIER_MAP, budgetPct: 10, dongs: DONGS, info: INFO });
  const byDong = Object.fromEntries(m.rows.map((r) => [r.adm_cd2, r.items]));
  assert.deepEqual(byDong[A], [
    { id: id(1), title: '통일로85길 일원 (갈현동)', tierLabel: '최우선', rank: 1, n_p4: 3 },
    { id: id(3), title: '갈현1동 일원', tierLabel: '최우선', rank: 3, n_p4: 2 }, // cell_info 항목 없음 → 동 이름
    { id: id(5), title: '갈현로 일원 (갈현동)', tierLabel: '우선', rank: 5, n_p4: 5 }]);
  assert.deepEqual(byDong[B], [
    { id: id(2), title: '불광동 일원', tierLabel: '최우선', rank: 2, n_p4: 1 }, // 도로명 없음 → 법정동
    { id: id(4), title: '연서로 일원 (불광동)', tierLabel: '우선', rank: 4, n_p4: 4 }]);
  assert.deepEqual(byDong[C], []);
  // 범위 밖 칸(6위 이하)은 항목에 없다
  const ids = m.rows.flatMap((r) => r.items.map((it) => it.id));
  assert.deepEqual(ids.sort(), [1, 2, 3, 4, 5].map(id).sort());
  // cell_info를 아직 받지 못했거나 받지 못하면(null) 모든 제목이 "{행정동} 일원"
  const bare = listModel({ cells: CELLS, tierMap: TIER_MAP, budgetPct: 20, dongs: DONGS, info: null });
  assert.deepEqual(bare.rows.map((r) => [r.adm_cd2, r.items.map((it) => [it.rank, it.title])]), [
    [B, [[2, '불광1동 일원'], [4, '불광1동 일원'], [6, '불광1동 일원'], [7, '불광1동 일원']]],
    [A, [[1, '갈현1동 일원'], [3, '갈현1동 일원'], [5, '갈현1동 일원']]],
    [C, []]]);
  assert.deepEqual(bare.rows[0].items.map((it) => it.tierLabel), ['최우선', '우선', '차순위', '차순위']);
});

// 동 이름·배지 표(목록과 구역 상세 패널 공용, F14에서 내보냄): 경계 파일 props 위에 동 표를 덮는다
test('dongIndex and dongRow: dong table over boundary names, code fallback without badges', () => {
  const geo = { features: [{ properties: { adm_cd2: A, dong: '경계 이름' } }, { properties: { adm_cd2: C, dong: '경계만 있는 동' } }] };
  const idx = dongIndex({ geo, dongs: DONGS });
  assert.deepEqual(dongRow(idx, A), { hdong: '갈현1동', top65: true, topBasic: false }); // 동 표가 경계 이름을 덮는다
  assert.deepEqual(dongRow(idx, B), { hdong: '불광1동', top65: false, topBasic: true });
  assert.deepEqual(dongRow(idx, C), { hdong: '경계만 있는 동', top65: false, topBasic: false }); // 30필지 미만 동(경계에만 있음)
  assert.deepEqual(dongRow(idx, '1138099999'), { hdong: '1138099999', top65: false, topBasic: false }); // 어디에도 없는 코드
  assert.equal(dongIndex({ geo: {}, dongs: DONGS }).size, 2);
});

test('copyText falls back when the clipboard rejects or is missing', async () => {
  assert.equal(await copyText('x', { writeText: () => Promise.reject(new Error('no')) }), 'fallback');
  assert.equal(await copyText('x', undefined), 'fallback');
  assert.equal(await copyText('x', { writeText: () => Promise.resolve() }), 'ok');
  // writeText가 함수가 아니거나 바로 던져도 대체한다. 넘긴 글자를 그대로 쓴다
  assert.equal(await copyText('x', {}), 'fallback');
  assert.equal(await copyText('x', { writeText: () => { throw new Error('insecure'); } }), 'fallback');
  const got = [];
  assert.equal(await copyText('문안', { writeText: async (t) => { got.push(t); } }), 'ok');
  assert.deepEqual(got, ['문안']);
});

// 담당자 탭 금지어(Global Constraints). 예외는 고정 문구 "침수 확률 아님"뿐이다
const BANNED = /점수|구 평균|서울 평균|배수|위험도|상대 위험|확률|모형값|조건 유사도|영향도|평균의 [\d.]+배/;
const banned = (t) => BANNED.test(t.replaceAll('침수 확률 아님', ''));

test('fixed list strings', () => {
  assert.equal(COPY_OK, '복사했습니다.');
  assert.equal(COPY_FAIL, '복사하지 못해 문안을 선택 상태로 두었으니 직접 복사하십시오.'); // 알림 한 문장(F16)
  assert.equal(LIST_CAPTION, '동 주민센터별 점검 대상');
  assert.deepEqual(LIST_COLUMNS, ['관할 주민센터', '최우선', '우선', '차순위', '대상 반지하 주택(필지 기준)', '동 특성(동 전체)']);
  assert.deepEqual(LIST_COLUMNS.slice(1, 4), TIERS.map((t) => t.label)); // 단계 열 이름은 단계 이름과 같다
  assert.deepEqual(BADGES, { top65: '고령 인구 비율 높음', topBasic: '기초수급 비율 높음' });
  assert.deepEqual(BUTTONS, { copyList: '목록 복사', print: '인쇄', copyPlan: '구 점검 계획 문안 복사' });
  const item = { id: id(1), title: '통일로85길 일원 (갈현동)', tierLabel: '최우선', rank: 1, n_p4: 3 };
  assert.equal(zoneItemText(item), '통일로85길 일원 (갈현동) · 최우선 · 반지하 주택 3곳');
  assert.equal(printItemText(item), '통일로85길 일원 (갈현동) · 최우선 · 구 내 1위 · 반지하 주택 3곳');
  assert.equal(scopeLine({ guName: '은평구', budgetLabel: '최우선까지', nCells: 43, nP4: 1234 }),
    '은평구 점검 범위 최우선까지: 43개 구역 · 반지하 주택 1,234곳(필지 기준)');
  // 점검 순위를 매기지 못한 그리기(가드)는 범위 줄을 비운다("0개 구역"이 대상 없음처럼 읽히지 않게, F16)
  assert.equal(scopeLine({ guName: '은평구', budgetLabel: '최우선까지', nCells: 0, nP4: 0, ranked: false }), '');
  assert.equal(scopeLine({ guName: '은평구', budgetLabel: '최우선까지', nCells: 0, nP4: 0, ranked: true }),
    '은평구 점검 범위 최우선까지: 0개 구역 · 반지하 주택 0곳(필지 기준)');
  for (const t of [COPY_OK, COPY_FAIL, LIST_CAPTION, ...LIST_COLUMNS, ...Object.values(BADGES), ...Object.values(BUTTONS), zoneItemText(item),
    printItemText(item), scopeLine({ guName: '은평구', budgetLabel: '차순위까지', nCells: 1, nP4: 5 })]) assert.ok(!banned(t), t);
});

test('list copy: TSV grouped by centre in row order, zones by rank', () => {
  const m = listModel({ cells: CELLS, tierMap: TIER_MAP, budgetPct: 10, dongs: DONGS, info: INFO });
  const tsv = listTsv(m);
  assert.equal(tsv, dongListTsv([
    { hdong: '갈현1동', title: '통일로85길 일원 (갈현동)', tierLabel: '최우선', rank: 1, n_p4: 3 },
    { hdong: '갈현1동', title: '갈현1동 일원', tierLabel: '최우선', rank: 3, n_p4: 2 },
    { hdong: '갈현1동', title: '갈현로 일원 (갈현동)', tierLabel: '우선', rank: 5, n_p4: 5 },
    { hdong: '불광1동', title: '불광동 일원', tierLabel: '최우선', rank: 2, n_p4: 1 },
    { hdong: '불광1동', title: '연서로 일원 (불광동)', tierLabel: '우선', rank: 4, n_p4: 4 }]));
  assert.equal(tsv.split('\n')[1], '갈현1동 주민센터\t통일로85길 일원 (갈현동)\t최우선\t1\t3');
  assert.equal(tsv.split('\n').length, 1 + m.nCells);
});

test('district plan text: budget label, in-scope totals and dongs, scenario line', () => {
  const m = listModel({ cells: CELLS, tierMap: TIER_MAP, budgetPct: 10, dongs: DONGS, info: INFO });
  const text = planText({ guName: '은평구', budgetLabel: '우선까지', scenario: null, model: m });
  assert.equal(text, guPlanReport({ gu: '은평구', budgetLabel: '우선까지', nCells: 5, nP4: 15, byDong: m.rows, scenario: null }));
  assert.ok(text.includes(' ○ 점검 범위: 점검 순위 우선까지 5개 구역(반지하 주택 15곳, 필지 기준)'));
  assert.ok(text.includes(' ○ 동별 대상: 갈현1동 3개 구역, 불광1동 2개 구역\n')); // 범위 안 구역이 없는 동(C)은 뺀다
  const withRain = planText({ guName: '은평구', budgetLabel: '우선까지', scenario: '과거 호우 재현 2025.8.13', model: m });
  assert.equal(withRain.split('\n')[1], ' ※ 강우 시나리오 적용(과거 호우 재현 2025.8.13), 실제 예보 아님');
});

// 받은 뒤 그리기의 오류(F14 검토 이월 → F16): cell_info를 받은 뒤 다시 그리다 던지면 onError(main.js renderFailed = 오류 띠)로 간다.
// 받기 실패(거부)는 오류가 아니다(동 이름 제목을 그대로 둔다). 가짜 DOM으로 initList를 부른다
const LIST_ARGS = {
  gu: '11380', guName: '은평구', cells: CELLS, tiers: TIER_MAP, budgetPct: 10, budgetLabel: '우선까지', scenario: null, tag: null, cell: null,
  dongHref: (code) => `#s4/dong=${code}`,
};
const listCtx = (loadCellInfo) => ({ geo: { features: [] }, dongs: DONGS, loadCellInfo });

test('initList: an error while redrawing after cell_info arrives goes to onError; a load failure does not', async (t) => {
  const { root, els } = fakeDom(t);
  const errors = [];
  const badInfo = { get [id(1)]() { throw new TypeError('bad cell_info entry'); } }; // 받은 자료를 읽다 던지는 결함
  initList(root, listCtx(async () => badInfo), () => {}, (e) => errors.push(e)).render(LIST_ARGS);
  assert.equal(els.get('#s3-list').hidden, false); // 첫 그리기(동 이름 제목)는 바로 됐다
  await settle();
  assert.equal(errors.length, 1);
  assert.ok(errors[0] instanceof TypeError && errors[0].message === 'bad cell_info entry');
  // 받기 실패는 onError로 가지 않는다
  const quiet = [];
  initList(fakeDom(t).root, listCtx(async () => { throw new Error('HTTP 500'); }), () => {}, (e) => quiet.push(e)).render(LIST_ARGS);
  await settle();
  assert.deepEqual(quiet, []);
});

test('initList: guard draw (tiers null) empties the scope line and disables copy and print', async (t) => {
  const { root, els } = fakeDom(t);
  const errors = [];
  initList(root, listCtx(async () => INFO), () => {}, (e) => errors.push(e)).render({ ...LIST_ARGS, tiers: null });
  await settle();
  assert.deepEqual(errors, []);
  assert.equal(els.get('#s3-list-scope').textContent, '');
  assert.equal(els.get('#s3-print-scope').textContent, '');
  for (const b of ['#s3-copy-list', '#s3-print', '#s3-copy-plan']) assert.equal(els.get(b).disabled, true, b);
  // 순위가 있으면 범위 줄이 있다
  const ok = fakeDom(t);
  initList(ok.root, listCtx(async () => INFO), () => {}, (e) => errors.push(e)).render(LIST_ARGS);
  await settle();
  assert.equal(ok.els.get('#s3-list-scope').textContent, '은평구 점검 범위 우선까지: 5개 구역 · 반지하 주택 15곳(필지 기준)');
  assert.deepEqual(errors, []);
});
