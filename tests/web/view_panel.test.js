// 화면 ③ 구역 상세 패널 순수 도우미(view_panel.js) 시험(F14).
// 행 라벨·값의 정확한 글자(관할·점검 단계·구 내 순위·구역 조건·구역 강우·거주 현황·현장 확인·산정 근거), cell_info가 없을 때의
// 대체(실패 한 줄·"{행정동} 일원" 제목), 침수흔적도 안(거리 0), 강우 시나리오 줄, 구 내 위치 백분위, 순위를 매기지 못한 그리기(F12 가드),
// 구역 문안(report.zoneReport)을 본다. DOM·Leaflet은 쓰지 않는다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIELD_CHECKS, RANK_BASIS, zoneReport } from '../../web/js/report.js';
import { percentileInGu } from '../../web/js/tiers.js';
import {
  panelModel, PANEL_BASIS, INFO_FAIL, NO_TIER_NOTICE, LABELS, SUB_LABELS, PANEL_BUTTONS, initPanel,
} from '../../web/js/view_panel.js';
import { fakeDom, settle } from './fake_dom.js';

const NONE = { kind: 'none' };
const P2025 = { kind: 'preset', id: 'p2025' };
const CELL = {
  id: '945900_1954300', dong: '1138000001', n_p4: 12, ll: [37.6, 126.9],
  idx: Array.from({ length: 23 }, (_, k) => 1 + k), preset_idx: { p2022: 1, p2025: 2 }, rain: { p2022: 52.4, p2025: 87.6 },
};
const TIER = { tier: 't1', rank: 3, total: 412 };
const INFO = { road: '통일로85길', bjd: '갈현동', units: 48, elev_m: -3, slope_deg: 2, apr_year: 1989, grnd: 2, units_mean: 3, d1011_m: 120 };
// 구 안 cell_info 칸 10개의 값. elev -3: 앞선 값 1개(-10) → 2위 → 20%. slope 2: 앞선 값 2개(0.5, 1) → 3위 → 30%
const GU_VALUES = { elev: [-10, -3, 0, 5, 8, -3, 12, 20, 1, 2], slope: [0.5, 1, 2, 3, 4, 5, 6, 7, 8, 9] };
const DONG_ROW = { hdong: '갈현1동', top65: true, topBasic: true };
const BARE_DONG = { hdong: '갈현1동', top65: false, topBasic: false };
const BASE = { cell: CELL, tier: TIER, info: INFO, guValues: GU_VALUES, dongRow: DONG_ROW, gu: '은평구', rain: NONE };

const BASIS_TEXT = '강우·지형·건축물 조건과 2010·2011년 침수흔적 거리를 2020–2024년 서울시 침수흔적도(대부분 2022년 8월 호우, 피해 신청 기록 포함)에 학습한 AI 모형의 구 내 상대 순위(침수 확률 아님). 강우 시나리오 미적용 시 강우를 뺀 조건으로 결정';

// 담당자 탭 금지어(Global Constraints). 예외는 고정 문구 "침수 확률 아님"뿐이다("구역 평균"은 '구 평균'에 걸리지 않는다)
const BANNED = /점수|구 평균|서울 평균|배수|위험도|상대 위험|확률|모형값|조건 유사도|영향도|평균의 [\d.]+배/;
const banned = (t) => BANNED.test(t.replaceAll('침수 확률 아님', ''));
const allText = (m) => [m.title, ...m.rows.flatMap(([label, v]) => [label, ...[v].flat()]), ...m.checks, m.basis, m.report ?? '', m.notice ?? ''];

test('panelModel with full info: exact rows, checks and basis', () => {
  const m = panelModel(BASE);
  assert.equal(m.title, '통일로85길 일원 (갈현동)');
  assert.deepEqual(m.rows, [
    ['관할', '갈현1동 주민센터'],
    ['점검 단계', '최우선'],
    ['구 내 순위', '3 / 412'],
    ['구역 조건 (구 내 위치)', [
      '상대고도: 주변 500m 대비 3m 낮음(구 내 낮은 순 상위 20%)',
      '경사: 2.0° (구 내 완만한 순 상위 30%)',
      '건축물: 사용승인 1989년 · 지상 2층 · 3세대 (구역 평균)',
      '과거 침수흔적: 2010·2011년 침수흔적도에서 약 120m (신뢰성 논란이 있는 자료)',
    ]],
    ['거주 현황', [
      '반지하 주택 12곳(필지 기준) · 해당 건물 전체 48세대(반지하 세대 수 자료 없음)',
      '고령 인구 비율 높음(동 전체 기준)',
      '기초수급 비율 높음(동 전체 기준)',
    ]],
    ['현장 확인', FIELD_CHECKS],
    ['산정 근거', BASIS_TEXT],
  ]);
  assert.deepEqual(m.rows.map(([label]) => label), ['관할', '점검 단계', '구 내 순위', '구역 조건 (구 내 위치)', '거주 현황', '현장 확인', '산정 근거']);
  assert.deepEqual(m.checks, FIELD_CHECKS);
  assert.equal(m.basis, BASIS_TEXT);
  assert.equal(PANEL_BASIS, BASIS_TEXT);
  assert.equal(m.notice, null);
  // 구역 문안은 report.zoneReport 그대로(강우 시나리오 미적용 → 시나리오 줄 없음)
  assert.equal(m.report, [
    '□ 은평구 통일로85길 일원(갈현동, 관할 갈현1동)',
    ' - 점검 단계: 최우선(구 내 412개 구역 중 3위)',
    ' - 구역 조건: 주변 500m 대비 3m 낮음(구 내 낮은 순 상위 20%), 경사 2.0°, 사용승인 1989년',
    ' - 거주 현황: 반지하 주택 12곳(필지 기준), 해당 건물 전체 48세대',
    ` - 순위 기준: ${RANK_BASIS}`,
  ].join('\n'));
  assert.equal(m.report, zoneReport({ gu: '은평구', road: '통일로85길', bjd: '갈현동', hdong: '갈현1동', tierLabel: '최우선', rank: 3, total: 412,
    info: INFO, elevPct: 20, n_p4: 12, units: 48, scenario: null }));
  // 동 배지가 없으면 거주 현황은 첫 줄뿐이다
  assert.deepEqual(panelModel({ ...BASE, dongRow: { hdong: '갈현1동', top65: false, topBasic: true } }).rows[4][1],
    ['반지하 주택 12곳(필지 기준) · 해당 건물 전체 48세대(반지하 세대 수 자료 없음)', '기초수급 비율 높음(동 전체 기준)']);
  // 세대 수가 없는 칸(계약상 늘 있지만 대비한다): 거주 현황·문안에서 세대 수를 뺀다
  const noUnits = panelModel({ ...BASE, info: { ...INFO, units: null }, dongRow: BARE_DONG });
  assert.deepEqual(noUnits.rows[4][1], ['반지하 주택 12곳(필지 기준)']);
  assert.ok(noUnits.report.includes(' - 거주 현황: 반지하 주택 12곳(필지 기준)\n'));
  // 도로명 없이 법정동만 있으면 제목은 "{법정동} 일원"
  assert.equal(panelModel({ ...BASE, info: { ...INFO, road: null } }).title, '갈현동 일원');
});

test('panelModel without info: tier, rank and n_p4 only, failure line, dong fallback title', () => {
  const m = panelModel({ ...BASE, tier: { tier: 't2', rank: 30, total: 412 }, info: null, guValues: { elev: [], slope: [] }, dongRow: BARE_DONG });
  assert.equal(INFO_FAIL, '구역 조건 자료를 불러오지 못했습니다.');
  assert.equal(m.title, '갈현1동 일원');
  assert.deepEqual(m.rows, [
    ['관할', '갈현1동 주민센터'],
    ['점검 단계', '우선'],
    ['구 내 순위', '30 / 412'],
    ['구역 조건 (구 내 위치)', INFO_FAIL],
    ['거주 현황', ['반지하 주택 12곳(필지 기준)']],
    ['현장 확인', FIELD_CHECKS],
    ['산정 근거', BASIS_TEXT],
  ]);
  assert.equal(m.report, [
    '□ 은평구 갈현1동 일원(관할 갈현1동)',
    ' - 점검 단계: 우선(구 내 412개 구역 중 30위)',
    ' - 거주 현황: 반지하 주택 12곳(필지 기준)',
    ` - 순위 기준: ${RANK_BASIS}`,
  ].join('\n'));
  // 동 배지는 동 표(dong_table)에서 오므로 cell_info가 없어도 남는다
  assert.deepEqual(panelModel({ ...BASE, info: null, guValues: { elev: [], slope: [] } }).rows[4][1],
    ['반지하 주택 12곳(필지 기준)', '고령 인구 비율 높음(동 전체 기준)', '기초수급 비율 높음(동 전체 기준)']);
});

test('trace distance 0 reads as inside the trace map', () => {
  const m = panelModel({ ...BASE, info: { ...INFO, d1011_m: 0 } });
  assert.equal(m.rows[3][1][3], '과거 침수흔적: 2010·2011년 침수흔적도 안 (신뢰성 논란이 있는 자료)');
  assert.equal(panelModel({ ...BASE, info: { ...INFO, d1011_m: 10 } }).rows[3][1][3], '과거 침수흔적: 2010·2011년 침수흔적도에서 약 10m (신뢰성 논란이 있는 자료)');
});

test('scenario adds the zone rain row and the notice line in the report', () => {
  // 과거 호우 재현: 칸의 프리셋 강우(87.6mm → 반올림 88)
  const p = panelModel({ ...BASE, rain: P2025 });
  assert.equal(p.rows.length, 8);
  assert.deepEqual(p.rows[4], ['구역 강우', '시간당 88mm(시나리오)']); // 구역 조건 바로 다음 줄
  assert.deepEqual(p.rows.map(([label]) => label),
    ['관할', '점검 단계', '구 내 순위', '구역 조건 (구 내 위치)', '구역 강우', '거주 현황', '현장 확인', '산정 근거']);
  assert.equal(p.report.split('\n')[1], ' ※ 강우 시나리오 적용(과거 호우 재현 2025.8.13), 실제 예보 아님');
  // 가상 강우 집중: 중심이 칸 위면 중심 강우 그대로(90mm)
  const s = panelModel({ ...BASE, rain: { kind: 'storm', center: CELL.ll, peakMm: 90, radiusKm: 3 } });
  assert.deepEqual(s.rows[4], ['구역 강우', '시간당 90mm(시나리오)']);
  assert.equal(s.report.split('\n')[1], ' ※ 강우 시나리오 적용(가상 강우 집중), 실제 예보 아님');
  // cell_info가 없어도 강우 줄은 칸 자료로 남는다
  assert.deepEqual(panelModel({ ...BASE, info: null, rain: P2025 }).rows[4], ['구역 강우', '시간당 88mm(시나리오)']);
  // 적용 안 함: 강우 줄·시나리오 줄 없음
  const n = panelModel(BASE);
  assert.ok(!n.rows.some(([label]) => label === '구역 강우'));
  assert.ok(!n.report.includes('※'));
});

test('percentiles: lower relative elevation and gentler slope rank first', () => {
  const at = (elev_m, slope_deg) => panelModel({ ...BASE, info: { ...INFO, elev_m, slope_deg } }).rows[3][1];
  const low = at(-10, 0.5);
  const high = at(20, 9);
  assert.equal(low[0], '상대고도: 주변 500m 대비 10m 낮음(구 내 낮은 순 상위 10%)');
  assert.equal(low[1], '경사: 0.5° (구 내 완만한 순 상위 10%)');
  assert.equal(high[0], '상대고도: 주변 500m 대비 20m 높음(구 내 낮은 순 상위 100%)');
  assert.equal(high[1], '경사: 9.0° (구 내 완만한 순 상위 100%)');
  assert.equal(at(0, 2)[0], `상대고도: 주변 500m와 비슷함(구 내 낮은 순 상위 ${percentileInGu(GU_VALUES.elev, 0, 'asc')}%)`);
  // 동점은 같은 앞 순위(-3이 둘: 둘 다 2위 → 20%), 문안의 백분위도 같은 값
  assert.equal(at(-3, 2)[0], '상대고도: 주변 500m 대비 3m 낮음(구 내 낮은 순 상위 20%)');
  assert.ok(panelModel({ ...BASE, info: { ...INFO, elev_m: -10 } }).report.includes('(구 내 낮은 순 상위 10%)'));
  // 경사는 소수 1자리(구 값에 그 칸 값이 든다: 가장 가파른 칸 → 100%)
  const steep = panelModel({ ...BASE, info: { ...INFO, slope_deg: 12.34 }, guValues: { elev: GU_VALUES.elev, slope: [...GU_VALUES.slope.slice(0, 9), 12.34] } });
  assert.equal(steep.rows[3][1][1], '경사: 12.3° (구 내 완만한 순 상위 100%)');
});

test('without tiers (values not computed): no tier and rank rows, a notice line, no zone text, no throw', () => {
  const m = panelModel({ ...BASE, tier: null });
  assert.deepEqual(m.rows.map(([label]) => label), ['관할', '구역 조건 (구 내 위치)', '거주 현황', '현장 확인', '산정 근거']);
  assert.equal(m.notice, NO_TIER_NOTICE);
  assert.equal(m.report, null);
  assert.equal(m.title, '통일로85길 일원 (갈현동)');
  // 강우 값이 숫자가 아니면(가드의 원인) 강우 줄을 넣지 않는다
  const s = panelModel({ ...BASE, tier: null, cell: { ...CELL, ll: [NaN, 126.9] }, rain: { kind: 'storm', center: [37.6, 126.9], peakMm: 90, radiusKm: 3 } });
  assert.ok(!s.rows.some(([label]) => label === '구역 강우'));
});

test('fixed panel strings, sentence style and no official-tab banned words', () => {
  assert.deepEqual(LABELS, {
    dong: '관할', tier: '점검 단계', rank: '구 내 순위', cond: '구역 조건 (구 내 위치)', rain: '구역 강우', home: '거주 현황', checks: '현장 확인', basis: '산정 근거',
  });
  assert.deepEqual(SUB_LABELS, { elev: '상대고도', slope: '경사', bldg: '건축물', trace: '과거 침수흔적' });
  assert.deepEqual(PANEL_BUTTONS, { copy: '구역 문안 복사', close: '닫기' });
  assert.equal(NO_TIER_NOTICE, '일부 구역의 값을 계산하지 못해 이번 화면에는 점검 단계와 구 내 순위를 표시하지 않습니다.');
  for (const t of [INFO_FAIL, NO_TIER_NOTICE]) assert.match(t, /니다\.$/, t); // 알림은 합니다체 한 문장
  const models = [panelModel(BASE), panelModel({ ...BASE, info: null }), panelModel({ ...BASE, rain: P2025 }), panelModel({ ...BASE, tier: null })];
  for (const t of [...models.flatMap(allText), ...Object.values(LABELS), ...Object.values(SUB_LABELS), ...Object.values(PANEL_BUTTONS)]) {
    assert.ok(!banned(t), t);
  }
  assert.ok(PANEL_BASIS.includes('침수 확률 아님'));
  assert.ok(banned('구 평균의 1.9배') && banned('침수 확률') && !banned('3세대 (구역 평균)')); // 검사 자체
});

// 받은 뒤 그리기의 오류(F14 검토 이월 → F16): 패널은 cell_info를 받은 뒤 그리므로 그리기 오류는 모두 비동기다.
// 그 오류는 onError(main.js renderFailed = 오류 띠)로 간다. 받기 실패(거부·404)는 오류가 아니고 구역 조건 실패 한 줄로 그린다
const PANEL_ARGS = { gu: '11380', guName: '은평구', cells: [CELL], tiers: new Map([[CELL.id, TIER]]), cell: CELL.id, rain: NONE, budget: 0.05 };
const panelCtx = (loadCellInfo) => ({ geo: { features: [] }, dongs: new Map([['1138000001', { dong: '갈현1동' }]]), loadCellInfo });

test('initPanel: a draw error after cell_info arrives goes to onError; a load failure draws the INFO_FAIL line', async (t) => {
  const { root, els } = fakeDom(t);
  const errors = [];
  const bad = { [CELL.id]: { ...INFO, slope_deg: null } }; // 경사 값이 숫자가 아닌 결함 자료: 그리다 던진다
  initPanel(root, panelCtx(async () => bad), () => {}, (e) => errors.push(e)).render(PANEL_ARGS);
  await settle();
  assert.equal(errors.length, 1);
  assert.ok(errors[0] instanceof TypeError, String(errors[0]));
  // 받기 실패: 오류 없이 패널을 열고 제목은 "{행정동} 일원"
  const failed = fakeDom(t);
  initPanel(failed.root, panelCtx(async () => { throw new Error('HTTP 500'); }), () => {}, (e) => errors.push(e)).render(PANEL_ARGS);
  await settle();
  assert.equal(errors.length, 1);
  assert.equal(failed.els.get('#zone-panel').hidden, false);
  assert.equal(failed.els.get('#zone-panel-title').textContent, '갈현1동 일원');
  // 정상 자료: 오류 없이 제목·행 7개
  const ok = fakeDom(t);
  initPanel(ok.root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => errors.push(e)).render(PANEL_ARGS);
  await settle();
  assert.equal(errors.length, 1);
  assert.equal(ok.els.get('#zone-panel-title').textContent, '통일로85길 일원 (갈현동)');
  assert.equal(ok.els.get('#zone-panel-rows').children.length, 7);
});
