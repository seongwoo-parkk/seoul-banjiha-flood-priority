// 화면 ③ 구역 상세 패널 순수 도우미(view_panel.js) 시험(F14).
// 행 라벨·값의 정확한 글자(관할·점검 단계·구 내 순위·구역 조건·구역 강우·거주 현황·현장 확인·산정 근거), cell_info가 없을 때의
// 대체(실패 한 줄·"{행정동} 일원" 제목), 침수흔적도 안(거리 0), 강우 시나리오 줄, 구 내 위치 백분위, 순위를 매기지 못한 그리기(F12 가드),
// 구역 문안(report.zoneReport)을 본다. 화면 v3 Task 4: 소재지 꼬리표 줄(place)과 initPanel의 카드 inline 자리(넓은 화면: 오른쪽 칸 도킹,
// 12-13 사용자 결정)·시트(좁은 화면, 비움)를 본다. 실제 DOM·Leaflet은 쓰지 않는다(fake_dom).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIELD_CHECKS, RANK_BASIS, zoneReport } from '../../web/js/report.js';
import { percentileInGu } from '../../web/js/tiers.js';
import {
  panelModel, PANEL_BASIS, INFO_FAIL, NO_TIER_NOTICE, LABELS, SUB_LABELS, PANEL_BUTTONS, PLACE_TAGS, HOW_BUTTON, WHY_CALC_BUTTON, initPanel, DOCK_MAX_W,
} from '../../web/js/view_panel.js';
import { glossaryHtml } from '../../web/js/glossary.js';
import { isFormalLine } from '../../web/js/view_evidence.js';
import { INTERNAL_RE } from '../../web/js/labels.js';
import { flowHtml } from '../../web/js/flow.js';
import { streetLinks, STREET_LABELS, STREET_NOTE } from '../../web/js/street.js';
import { WHY_TEXT, whyLines, whyModel, whyTags, rainLn, timesText } from '../../web/js/why.js';
import { cellIdx } from '../../web/js/scenario.js';
import { initRoadview } from '../../web/js/roadview.js';
import { fakeDom, fakeElement, fakeMedia, settle } from './fake_dom.js';

const NONE = { kind: 'none' };
const P2025 = { kind: 'preset', id: 'p2025' };
const CELL = {
  id: '945900_1954300', dong: '1138000001', n_p4: 12, ll: [37.6, 126.9],
  idx: Array.from({ length: 23 }, (_, k) => 1 + k), preset_idx: { p2022: 1, p2025: 2 }, rain: { p2022: 52.4, p2025: 87.6 },
};
// cumPct = 그 구역 앞 누적 반지하 주택 비율(tiers.assignTiers). 구 내 순위 값 뒤에 계산 사슬로 보인다(설명 Task 2)
const TIER = { tier: 't1', rank: 3, total: 412, cumPct: 2.1 };
const RANK_T1 = '3 / 412 · 앞선 구역 반지하 주택 누적 2.1% → 5% 미만 = 최우선';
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
const allText = (m) => [m.title, ...m.place.map(([k, t]) => `${PLACE_TAGS[k]} ${t}`), ...m.rows.flatMap(([label, v]) => [label, ...[v].flat()]),
  ...m.checks, m.basis, m.report ?? '', m.notice ?? ''];

test('panelModel with full info: exact rows, checks and basis', () => {
  const m = panelModel(BASE);
  assert.equal(m.title, '통일로85길 일원 (갈현동)');
  assert.deepEqual(m.rows, [
    ['관할', '갈현1동 주민센터'],
    ['점검 단계', '최우선'],
    ['구 내 순위', RANK_T1],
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
  const m = panelModel({ ...BASE, tier: { tier: 't2', rank: 30, total: 412, cumPct: 7.35 }, info: null, guValues: { elev: [], slope: [] }, dongRow: BARE_DONG });
  assert.equal(INFO_FAIL, '구역 조건 자료를 불러오지 못했습니다.');
  assert.equal(m.title, '갈현1동 일원');
  assert.deepEqual(m.rows, [
    ['관할', '갈현1동 주민센터'],
    ['점검 단계', '우선'],
    ['구 내 순위', '30 / 412 · 앞선 구역 반지하 주택 누적 7.3% → 5% 이상 10% 미만 = 우선'],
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

// 카드 제목 아래 소재지 요약 상자(화면 v3 §6.1): 꼬리표 "도로명"·"법정동" + 이름. 도로명 줄은 제목과 같이 법정동이 있을 때만이다
test('panelModel place lines: road and legal-dong tags follow the title rule', () => {
  assert.deepEqual(PLACE_TAGS, { road: '도로명', bjd: '법정동' });
  assert.deepEqual(panelModel(BASE).place, [['road', '통일로85길 일원'], ['bjd', '갈현동']]);
  assert.deepEqual(panelModel({ ...BASE, info: { ...INFO, road: null } }).place, [['bjd', '갈현동']]);
  assert.deepEqual(panelModel({ ...BASE, info: { ...INFO, bjd: null } }).place, []); // 제목도 "{행정동} 일원"
  assert.deepEqual(panelModel({ ...BASE, info: null }).place, []);
});

test('trace distance 0 reads as inside the trace map', () => {
  const m = panelModel({ ...BASE, info: { ...INFO, d1011_m: 0 } });
  assert.equal(m.rows[3][1][3], '과거 침수흔적: 2010·2011년 침수흔적도 안 (신뢰성 논란이 있는 자료)');
  assert.equal(panelModel({ ...BASE, info: { ...INFO, d1011_m: 10 } }).rows[3][1][3], '과거 침수흔적: 2010·2011년 침수흔적도에서 약 10m (신뢰성 논란이 있는 자료)');
});

test('scenario adds the zone rain row and the notice line in the report', () => {
  // 과거 호우 재현: 칸의 프리셋 강우(87.6mm). 최종 수정 D3: 보이는 값은 shownMm(소수 1자리, 경계를 넘어 보이지 않음)
  const p = panelModel({ ...BASE, rain: P2025 });
  assert.equal(p.rows.length, 8);
  assert.deepEqual(p.rows[4], ['구역 강우', '시간당 87.6mm(시나리오)']); // 구역 조건 바로 다음 줄
  assert.deepEqual(p.rows.map(([label]) => label),
    ['관할', '점검 단계', '구 내 순위', '구역 조건 (구 내 위치)', '구역 강우', '거주 현황', '현장 확인', '산정 근거']);
  assert.equal(p.report.split('\n')[1], ' ※ 강우 시나리오 적용(과거 호우 재현 2025.8.13)');
  // 가상 강우 집중: 중심이 칸 위면 중심 강우 그대로(90mm)
  const s = panelModel({ ...BASE, rain: { kind: 'storm', center: CELL.ll, peakMm: 90, radiusKm: 3 } });
  assert.deepEqual(s.rows[4], ['구역 강우', '시간당 90mm(시나리오)']);
  assert.equal(s.report.split('\n')[1], ' ※ 강우 시나리오 적용(가상 강우 집중)');
  // cell_info가 없어도 강우 줄은 칸 자료로 남는다
  assert.deepEqual(panelModel({ ...BASE, info: null, rain: P2025 }).rows[4], ['구역 강우', '시간당 87.6mm(시나리오)']);
  // 최종 수정 D3(Ruling 24, 화면 I3·기능 M3): 예보 구역 강우도 알림·권고 상자와 같은 규칙(shownMm). 49.6이 "50mm"로 보여
  // 같은 상자의 "50mm 이상 → 사전 점검·연락"과 어긋났다
  const fc = (mm) => ({ kind: 'forecast', mode: 'h24', mmById: new Map([[CELL.id, mm]]), baseLabel: '7일 5시 발표' });
  const zone = (mm) => panelModel({ ...BASE, rain: fc(mm) }).rows[4];
  assert.deepEqual([49.6, 29.6, 39.96, 49.96, 9.96, 50, 33.44].map((mm) => zone(mm)[1]),
    ['시간당 49.6mm(시나리오)', '시간당 29.6mm(시나리오)', '시간당 39.9mm(시나리오)', '시간당 49.9mm(시나리오)', '시간당 9.9mm(시나리오)',
      '시간당 50mm(시나리오)', '시간당 33.4mm(시나리오)']);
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

// 계산 사슬(설명 Task 2): 구 내 순위 행 값 뒤에 붙고 행은 늘지 않는다. 구역 문안(복사)은 바꾸지 않는다
test('rank row carries the rank chain (cumulative share before the zone → tier), same row count, formal style', () => {
  const chain = (tier, cumPct) => panelModel({ ...BASE, tier: { tier, rank: 3, total: 412, cumPct } });
  const rankOf = (m) => m.rows.find(([label]) => label === LABELS.rank)[1];
  assert.deepEqual(['t1', 't2', 't3', 't0'].map((t, i) => rankOf(chain(t, [4.96, 5, 19.99, 20][i]))), [
    '3 / 412 · 앞선 구역 반지하 주택 누적 4.9% → 5% 미만 = 최우선',
    '3 / 412 · 앞선 구역 반지하 주택 누적 5.0% → 5% 이상 10% 미만 = 우선',
    '3 / 412 · 앞선 구역 반지하 주택 누적 19.9% → 10% 이상 20% 미만 = 차순위',
    '3 / 412 · 앞선 구역 반지하 주택 누적 20.0% → 20% 이상 = 그 외',
  ]);
  for (const m of ['t1', 't2', 't3', 't0'].map((t) => chain(t, 12))) {
    assert.equal(m.rows.length, 7);
    assert.ok(isFormalLine(rankOf(m)) && !INTERNAL_RE.test(rankOf(m)) && !banned(rankOf(m)), rankOf(m));
    assert.ok(!m.report.includes('누적'), m.report); // 복사 문안은 그대로
  }
  // cumPct가 없는 단계 항목(사슬 자료 없음): 지금처럼 "순위 / 구역 수"만
  assert.equal(rankOf(panelModel({ ...BASE, tier: { tier: 't1', rank: 3, total: 412 } })), '3 / 412');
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
    dong: '관할', tier: '점검 단계', rank: '구 내 순위', why: '색 근거', cond: '구역 조건 (구 내 위치)', rain: '구역 강우', home: '거주 현황', checks: '현장 확인',
    basis: '산정 근거',
  });
  assert.deepEqual(SUB_LABELS, { elev: '상대고도', slope: '경사', bldg: '건축물', trace: '과거 침수흔적' });
  assert.deepEqual(PANEL_BUTTONS, { copy: '구역 문안 복사', close: '닫기' });
  assert.equal(NO_TIER_NOTICE, '일부 구역의 값을 계산하지 못해 이번 화면에는 점검 단계와 구 내 순위를 표시하지 않습니다.');
  for (const t of [INFO_FAIL, NO_TIER_NOTICE]) assert.match(t, /니다\.$/, t); // 알림은 합니다체 한 문장
  const models = [panelModel(BASE), panelModel({ ...BASE, info: null }), panelModel({ ...BASE, rain: P2025 }), panelModel({ ...BASE, tier: null })];
  for (const t of [...models.flatMap(allText), ...Object.values(LABELS), ...Object.values(SUB_LABELS), ...Object.values(PANEL_BUTTONS),
    ...Object.values(PLACE_TAGS)]) {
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
  // 소재지 요약 상자: 꼬리표 줄 둘(도로명·법정동). 받기 실패(cell_info 없음)면 줄이 없어 상자를 숨긴다
  const place = ok.els.get('#zone-panel-place');
  assert.equal(place.hidden, false);
  assert.deepEqual(place.children.map((p) => p.children[0].textContent), ['도로명', '법정동']);
  assert.deepEqual(place.children.map((p) => p.children[1]), [' 통일로85길 일원', ' 갈현동']);
  assert.equal(failed.els.get('#zone-panel-place').hidden, true);
});

// 넓은 화면(901px 이상) 구역 카드 도킹(사용자 결정 12-13 "가로 해봐"): 카드는 지도 위가 아니라 오른쪽 칸(.s3-grid > .panel) 자리에 뜬다.
// 카드 DOM은 지도 틀(.map-wrap) 안 그대로이고, inline left·top·width·max-height를 오른쪽 칸·지도·지도 틀의 화면 사각형 차이로 정한다.
// 가짜 기하(화면 px): 지도 틀 왼쪽 위 (24, 300). 지도 802×542(테두리 1px, 안쪽 800×540)가 틀 맨 위. 오른쪽 칸 왼쪽 842(= 24 + 802 + 칸 사이 16)·폭 520
// → 틀 안 자리 left 818, top 0, width 520, max-height 542(지도 높이). 사각형(rect)은 시험이 바꿀 수 있다(창 크기 변화)
const rectEl = (rect) => ({
  rect,
  getBoundingClientRect() { const r = this.rect; return { ...r, x: r.left, y: r.top, right: r.left + r.width, bottom: r.top + r.height }; },
});
function cardDom(t) {
  const dom = fakeDom(t);
  Object.assign(dom.root.querySelector('#map'), { clientWidth: 800, clientHeight: 540, clientLeft: 1, clientTop: 1, offsetLeft: 0, offsetTop: 0 },
    rectEl({ left: 24, top: 300, width: 802, height: 542 }));
  Object.assign(dom.root.querySelector('.map-wrap'), rectEl({ left: 24, top: 300, width: 802, height: 600 }));
  Object.assign(dom.root.querySelector('.s3-grid > .panel'), rectEl({ left: 842, top: 220, width: 520, height: 900 }));
  Object.assign(dom.root.querySelector('#zone-panel'), { offsetWidth: 360, offsetHeight: 300 });
  return { ...dom, card: dom.els.get('#zone-panel') };
}
const DOCK = ['818px', '0px', '520px', '542px'];
const inline = (card) => [card.style.left ?? '', card.style.top ?? '', card.style.maxHeight ?? ''];
const docked = (card) => [card.style.left ?? '', card.style.top ?? '', card.style.width ?? '', card.style.maxHeight ?? ''];
// 창 resize 처리를 부를 수 있게 globalThis.addEventListener를 흉내 낸다(node에는 없다). 시험이 끝나면 되돌린다
function windowListeners(t) {
  const on = {};
  const had = Object.hasOwn(globalThis, 'addEventListener');
  const orig = globalThis.addEventListener;
  globalThis.addEventListener = (type, fn) => { (on[type] ??= []).push(fn); };
  t.after(() => { if (had) globalThis.addEventListener = orig; else delete globalThis.addEventListener; });
  return on;
}

test('initPanel on a wide screen docks the card onto the right column (column left, map top, column width up to 560px, map height) and marks #s3 zone-docked', async (t) => {
  const media = fakeMedia(t, false);
  const changes = [];
  media.addEventListener = (type, fn) => { if (type === 'change') changes.push(fn); };
  const { root, card, els } = cardDom(t);
  const errors = [];
  const pans = [];
  const panel = initPanel(root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => errors.push(e), () => ({ x: 400, y: 270, r: 5 }),
    (dx, dy) => pans.push([dx, dy]));
  assert.equal(root.classList.contains('zone-docked'), false);
  panel.render(PANEL_ARGS);
  await settle();
  assert.deepEqual(errors, []);
  assert.equal(card.hidden, false);
  assert.deepEqual(docked(card), DOCK);
  assert.equal(root.classList.contains('zone-docked'), true); // main.css가 오른쪽 칸 원래 내용을 감춘다
  // 오른쪽 칸이 560px보다 넓으면 560px(왼쪽 정렬). 지도 위에 줄이 끼어 지도가 틀 안에서 30px 내려가면 top 30(지도 위 끝)
  assert.equal(DOCK_MAX_W, 560);
  els.get('.s3-grid > .panel').rect = { left: 1000, top: 220, width: 700, height: 900 };
  els.get('#map').rect = { left: 24, top: 330, width: 802, height: 542 };
  panel.reposition();
  assert.deepEqual(docked(card), ['976px', '30px', '560px', '542px']);
  // 소수 좌표: top은 반올림(0.6 → 1), 카드 아래 끝은 지도 아래 끝(틀 안 542.6)을 넘지 않게 내림 → max-height 542 − 1
  els.get('#map').rect = { left: 24, top: 300.6, width: 802, height: 542 };
  panel.reposition();
  assert.deepEqual(docked(card), ['976px', '1px', '560px', '541px']);
  // 900px 경계(matchMedia change): 좁아지면 시트(inline 자리·폭·높이 비움, 표지 뗌), 넓어지면 다시 도킹
  assert.equal(changes.length, 1);
  media.matches = true;
  changes[0]({ matches: true });
  assert.deepEqual(docked(card), ['', '', '', '']);
  assert.equal(root.classList.contains('zone-docked'), false);
  media.matches = false;
  changes[0]({ matches: false });
  assert.deepEqual(docked(card), ['976px', '1px', '560px', '541px']);
  assert.equal(root.classList.contains('zone-docked'), true);
  assert.deepEqual(pans, []); // 카드 자리 때문에 지도를 옮기지 않는다
  // 닫히면(구 변경 = clear) 표지를 떼어 오른쪽 칸이 다시 보이고, 닫힌 카드는 다시 두지 않는다
  panel.clear();
  assert.equal(root.classList.contains('zone-docked'), false);
  panel.reposition();
  changes[0]({ matches: false });
  assert.equal(root.classList.contains('zone-docked'), false);
});

// 창 크기 변화(넓은 화면 안에서 폭 변경): 오른쪽 칸 폭·지도 높이가 바뀌면 열린 카드를 다시 도킹한다(지도 resize → moveend를 기다리지 않는다)
test('initPanel re-docks the open card when the window is resized', async (t) => {
  fakeMedia(t, false);
  const on = windowListeners(t);
  const { root, card, els } = cardDom(t);
  const panel = initPanel(root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => { throw e; }, () => ({ x: 400, y: 270 }));
  panel.render(PANEL_ARGS);
  await settle();
  assert.deepEqual(docked(card), DOCK);
  els.get('.s3-grid > .panel').rect = { left: 700, top: 220, width: 400, height: 900 };
  els.get('#map').rect = { left: 24, top: 300, width: 660, height: 600 };
  assert.equal(on.resize?.length, 1);
  on.resize[0]({});
  assert.deepEqual(docked(card), ['676px', '0px', '400px', '600px']);
  // 닫힌 카드는 다시 두지 않는다
  panel.clear();
  els.get('.s3-grid > .panel').rect = { left: 842, top: 220, width: 520, height: 900 };
  on.resize[0]({});
  assert.deepEqual(docked(card), ['676px', '0px', '400px', '600px']);
});

// 닫기(✕·Esc)도 표지를 뗀다(오른쪽 칸이 다시 보인다)
test('closing the docked card with ✕ or Esc removes zone-docked so the right column shows again', async (t) => {
  fakeMedia(t, false);
  const { root, card } = cardDom(t);
  const handlers = {};
  globalThis.document.addEventListener = (type, fn) => { (handlers[type] ??= []).push(fn); };
  globalThis.document.querySelector = () => null;
  const closeBtn = root.querySelector('#zone-close');
  closeBtn.addEventListener = (type, fn) => { if (type === 'click') closeBtn.click = fn; };
  const patches = [];
  const panel = initPanel(root, panelCtx(async () => ({ [CELL.id]: INFO })), (p) => patches.push(p), (e) => { throw e; }, () => ({ x: 400, y: 270 }));
  panel.render(PANEL_ARGS);
  await settle();
  assert.equal(root.classList.contains('zone-docked'), true);
  closeBtn.click();
  assert.equal(card.hidden, true);
  assert.equal(root.classList.contains('zone-docked'), false);
  panel.render(PANEL_ARGS);
  await settle();
  assert.equal(root.classList.contains('zone-docked'), true);
  for (const h of handlers.keydown ?? []) h({ key: 'Escape', defaultPrevented: false, preventDefault() {} });
  assert.equal(card.hidden, true);
  assert.equal(root.classList.contains('zone-docked'), false);
  assert.deepEqual(patches, [{ cell: null }, { cell: null }]);
});

// 도킹한 카드는 지도 밖이라 지도 위 장애물(시나리오 표지·지도 위에 뜬 범례·로드뷰 작은 창)을 비킬 일도, 구역 옆으로 지도를 옮길 일(12-13 panToFit)도,
// 구역이 지도 밖으로 끌려 나갔을 때 감출 일(zp-away)도 없다. 지도 이동·확대 뒤 다시 두기(reposition)와 같은 구역 다시 그리기(점검 범위·강우 변경)도 같다
test('the docked card never pans the map or hides for its own place: zone under the roadview window, dragged off the map, unknown', async (t) => {
  fakeMedia(t, false);
  const { root, card } = cardDom(t);
  const had = Object.hasOwn(globalThis, 'getComputedStyle');
  const orig = globalThis.getComputedStyle;
  globalThis.getComputedStyle = () => ({ position: 'absolute' });
  t.after(() => { if (had) globalThis.getComputedStyle = orig; else delete globalThis.getComputedStyle; });
  // 보이는 시나리오 표지(오른쪽 위)와 지도 위에 뜬 범례(왼쪽 아래)
  Object.assign(root.querySelector('#s3-map-tag'), { hidden: false, offsetLeft: 591, offsetTop: 11, offsetWidth: 200, offsetHeight: 30 });
  Object.assign(root.querySelector('#s3-legend'), { offsetLeft: 11, offsetTop: 331, offsetWidth: 250, offsetHeight: 200, children: [fakeElement('p')] });
  let at = { x: 700, y: 320, r: 5 }; // 지도 오른쪽 아래 로드뷰 작은 창(470..790 × 220..420) 안
  const pans = [];
  const panel = initPanel(root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => { throw e; }, () => at, (dx, dy) => pans.push([dx, dy]));
  panel.render(PANEL_ARGS);
  await settle();
  assert.deepEqual(docked(card), DOCK);
  for (const p of [{ x: -40, y: 300 }, { x: 200, y: 270, r: 5 }, { x: 900, y: 600 }, null]) {
    at = p;
    panel.reposition();
    assert.deepEqual(docked(card), DOCK, JSON.stringify(p));
    panel.render(PANEL_ARGS);
    await settle();
    assert.deepEqual(docked(card), DOCK, JSON.stringify(p));
    assert.equal(card.classList.contains('zp-away'), false, JSON.stringify(p));
    assert.equal(card.hidden, false);
  }
  assert.deepEqual(pans, []);
});

// 여는 순간 구역이 지도 밖이면(목록에서 연 구역을 지도에서 옮겨 둔 경우) 지도를 옮겨 구역을 가운데로 가져온다(기존 동작). 카드는 어느 쪽이든 오른쪽 칸 자리
test('initPanel opening a zone outside the visible map pans the map to put it in the middle; the card is docked either way', async (t) => {
  fakeMedia(t, false);
  const { root, card } = cardDom(t);
  let at = { x: 1200, y: -100 }; // 목록에서 연 구역이 지도를 옮긴 뒤 보이지 않는 곳
  const pans = [];
  const panMap = (dx, dy) => { pans.push([dx, dy]); at = { x: at.x - dx, y: at.y - dy }; };
  initPanel(root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => { throw e; }, () => at, panMap).render(PANEL_ARGS);
  await settle();
  assert.deepEqual(pans, [[800, -370]]); // 구역을 지도 가운데(400, 270)로
  assert.deepEqual(docked(card), DOCK);
  assert.equal(card.classList.contains('zp-away'), false);
  // 지도를 옮기지 못해도(panMap 없음) 카드는 오른쪽 칸 자리에 연다
  const still = cardDom(t);
  initPanel(still.root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => { throw e; }, () => ({ x: 1200, y: -100 })).render(PANEL_ARGS);
  await settle();
  assert.deepEqual(docked(still.card), DOCK);
  assert.equal(still.card.classList.contains('zp-away'), false);
});

// 좁은 화면 시트(수정 1회차 Important 3): 열 때 지도 아래 끝을 시트 위로 올리되, 누른 구역이 화면 위로 나가지 않게(구역 가운데가 위에서 24px 이상) 덜 올린다.
// 그래도 구역이 시트에 가리거나 화면 밖이면 지도를 옮겨 구역을 시트 위 띠 가운데로 둔다
function sheetWindow(t, innerHeight) {
  const keys = ['innerHeight', 'scrollBy'];
  const had = keys.map((k) => [k, Object.hasOwn(globalThis, k), globalThis[k]]);
  const scrolls = [];
  globalThis.innerHeight = innerHeight;
  globalThis.scrollBy = (x, y) => scrolls.push([x, y]);
  t.after(() => { for (const [k, own, v] of had) { if (own) globalThis[k] = v; else delete globalThis[k]; } });
  return scrolls;
}
async function openSheet(t, mapRect, zoneY) {
  const dom = cardDom(t);
  const map = dom.root.querySelector('#map');
  map.getBoundingClientRect = () => mapRect;
  dom.card.offsetHeight = 506; // 시트 위 끝 = 844 − 506 = 338
  const pans = [];
  initPanel(dom.root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => { throw e; }, () => ({ x: 150, y: zoneY }),
    (dx, dy) => pans.push([dx, dy])).render(PANEL_ARGS);
  await settle();
  return pans;
}

test('initPanel on a narrow screen keeps the tapped zone on screen above the sheet (scroll less, pan the map if needed)', async (t) => {
  fakeMedia(t, true);
  const scrolls = sheetWindow(t, 844);
  // 지도 위쪽 구역(화면 y = 120 + 1 + 60 = 181): 지도 아래 끝을 올리려면 290px(624 − 338 + 4)이지만 구역이 24px에 닿는 157px만 올린다
  assert.deepEqual(await openSheet(t, { top: 120, bottom: 624 }, 60), []);
  assert.deepEqual(scrolls, [[0, 157]]);
  // 지도 아래쪽 구역(571): 예전처럼 지도 아래 끝을 시트 4px 위로(290). 구역은 281로 시트(338) 위
  scrolls.length = 0;
  assert.deepEqual(await openSheet(t, { top: 120, bottom: 624 }, 450), []);
  assert.deepEqual(scrolls, [[0, 290]]);
  // 구역이 화면 위로 나가 있는 경우(지도 아래쪽만 보임, 화면 y = −300 + 1 + 100 = −199): 쪽은 그대로, 지도를 옮겨 구역을 띠 가운데(169)로
  scrolls.length = 0;
  assert.deepEqual(await openSheet(t, { top: -300, bottom: 204 }, 100), [[0, -199 - 169]]);
  assert.deepEqual(scrolls, []);
});

// 좁은 화면 시트의 지도 출처 줄(수정 2회차): 위쪽 구역을 누르면 지도 아래 끝의 OSM 출처란이 시트 아래에 남으므로, 시트 맨 아래(스크롤하지 않는 줄)에
// 지도 출처란 내용을 그대로 옮긴다(basemap.js 표기와 어긋나지 않게 Leaflet 출처란에서 읽는다). 넓은 화면은 CSS로 숨기고 채우지 않는다
const OSM_ATTR = '<a href="https://leafletjs.com" title="A JavaScript library for interactive maps">Leaflet</a> <span aria-hidden="true">|</span> '
  + '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

test('initPanel on a narrow screen copies the map attribution into the sheet attribution line', async (t) => {
  const media = fakeMedia(t, true);
  sheetWindow(t, 844);
  const { root, els } = cardDom(t);
  const attribution = { innerHTML: OSM_ATTR, offsetWidth: 250, offsetHeight: 18 };
  root.querySelector('#map').querySelector = (sel) => (sel === '.leaflet-control-attribution' ? attribution : null);
  const panel = initPanel(root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => { throw e; }, () => ({ x: 150, y: 300 }));
  panel.render(PANEL_ARGS);
  await settle();
  const line = els.get('#zone-panel-attr');
  assert.equal(line.innerHTML, OSM_ATTR);
  // 출처란이 바뀌면(배경지도를 내려도 OSM 표기는 남는다) 다음 그리기·reposition에서 따라 바꾼다
  attribution.innerHTML = `${OSM_ATTR} (변경)`;
  panel.reposition();
  assert.equal(line.innerHTML, `${OSM_ATTR} (변경)`);
  // 출처란이 없으면(지도를 아직 만들지 않음) 비운 채로 두고 던지지 않는다
  const bare = cardDom(t);
  initPanel(bare.root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => { throw e; }, () => ({ x: 150, y: 300 })).render(PANEL_ARGS);
  await settle();
  assert.equal(bare.els.get('#zone-panel-attr').innerHTML ?? '', '');
  // 넓은 화면에서는 옮기지 않는다(줄은 CSS로 숨는다)
  media.matches = false;
  const wide = cardDom(t);
  wide.root.querySelector('#map').querySelector = (sel) => (sel === '.leaflet-control-attribution' ? attribution : null);
  initPanel(wide.root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => { throw e; }, () => ({ x: 150, y: 300 })).render(PANEL_ARGS);
  await settle();
  assert.equal(wide.els.get('#zone-panel-attr').innerHTML ?? '', '');
});

test('initPanel on a narrow screen: no zooming hide for the sheet', async (t) => {
  const media = fakeMedia(t, false);
  const { root, card } = cardDom(t);
  const panel = initPanel(root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => { throw e; }, () => ({ x: 400, y: 270 }));
  panel.render(PANEL_ARGS);
  await settle();
  media.matches = true;
  panel.reposition({ zooming: true });
  assert.equal(card.classList.contains('zp-zooming'), false);
  assert.deepEqual(inline(card), ['', '', '']);
});

test('initPanel on a narrow screen: the bottom sheet has no inline position', async (t) => {
  fakeMedia(t, true);
  const narrow = cardDom(t);
  initPanel(narrow.root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => { throw e; }, () => ({ x: 400, y: 270 })).render(PANEL_ARGS);
  await settle();
  assert.equal(narrow.card.hidden, false);
  assert.deepEqual(inline(narrow.card), ['', '', '']);
});

test('initPanel on a wide screen with a hidden map (size 0): opens without an inline position', async (t) => {
  fakeMedia(t, false);
  const { root, els } = fakeDom(t); // 지도 크기 없음(다른 절이 보이는 중)
  initPanel(root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => { throw e; }, () => ({ x: 400, y: 270 })).render(PANEL_ARGS);
  await settle();
  assert.equal(els.get('#zone-panel').hidden, false);
  assert.deepEqual(docked(els.get('#zone-panel')), ['', '', '', '']);
  assert.equal(root.classList.contains('zone-docked'), false); // 재지 못하면 오른쪽 칸을 감추지 않는다(지도 resize → moveend에서 다시 둔다)
});

// 최종 검토 B6(12-07): 마우스로 연 카드의 제목에는 초점 테두리를 그리지 않는다(입력 칸처럼 보였다). 키보드로 열었을 때만 zp-kbd를 달아
// main.css가 :focus-visible 테두리를 그린다(제목은 tabindex=-1, 열 때 초점을 받는다)
test('the title focus ring shows only when the card was opened from the keyboard', async (t) => {
  fakeMedia(t, false);
  const { root, els } = cardDom(t);
  const handlers = {};
  globalThis.document.addEventListener = (type, fn) => { (handlers[type] ??= []).push(fn); };
  const panel = initPanel(root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => { throw e; }, () => ({ x: 400, y: 270 }));
  const title = els.get('#zone-panel-title');
  for (const h of handlers.pointerdown ?? []) h({});
  panel.render(PANEL_ARGS);
  await settle();
  assert.equal(title.classList.contains('zp-kbd'), false);
  panel.clear();
  for (const h of handlers.keydown ?? []) h({ key: 'Enter', defaultPrevented: false, preventDefault() {} });
  panel.render(PANEL_ARGS);
  await settle();
  assert.equal(title.classList.contains('zp-kbd'), true);
});

// 최종 검토 A5(12-07): 강제 색 모드에서도 닫기 ✕가 보이고(배경 대신 테두리 선), ⓘ 원의 글자 "i"는 화면 읽기 프로그램이 읽지 않는다(대체 글자 빈 값).
// 도킹(12-13): 넓은 화면 카드는 지도 밖(오른쪽 칸 자리)이라 지도 이동·확대·축소 때 감추는 표지(zp-away·zp-zooming, A5의 Tab 순서 규칙 포함)가 없고,
// 카드가 떠 있는 동안(#s3.zone-docked) 오른쪽 칸 원래 내용을 감춘다(visibility: 화면·Tab 순서·읽기 모두에서 빠진다)
test('main.css: the docked card hides the right column content, close ✕ survives forced colors, the generated "i" is not read aloud', async () => {
  const { readFileSync } = await import('node:fs');
  const css = readFileSync(new URL('../../web/css/main.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /zp-away|zp-zooming/);
  assert.match(css, /@media \(min-width: 901px\) \{[^@]*#s3\.zone-docked \.s3-grid > \.panel \{ visibility: hidden; \}/);
  const forced = css.slice(css.indexOf('@media (forced-colors: active)'));
  assert.ok(css.includes('@media (forced-colors: active)'));
  assert.match(forced, /\.zp-close::before, \.zp-close::after \{[^}]*background: none;[^}]*border-top: 2px solid currentColor;/);
  assert.equal(css.split('content: "i"; content: "i" / "";').length - 1, 2);
  assert.doesNotMatch(css, /content: "i";(?! content: "i" \/ "";)/);
  // B6: 제목 초점 테두리는 키보드로 연 경우(zp-kbd)에만
  assert.match(css, /\.zp-title:focus \{ outline: none; \}/);
  assert.match(css, /\.zp-title\.zp-kbd:focus-visible \{ outline: 2px solid var\(--vw-primary\); outline-offset: 2px; \}/);
  assert.doesNotMatch(css, /\.zp-title:focus-visible/);
});

// 설명 Task 4: 산정 근거 줄의 "산정 방법 보기" 단추 → 오른쪽 칸의 접힌 흐름도 상자(#s3-how)를 열고(open) 화면에 보이게 한 뒤 요약 줄로 초점을 옮긴다
// (카드는 닫지 않는다). 흐름도 6단계는 initPanel이 한 번 채운다(flow.js, 표지 s3-). 행 수·구역 문안은 그대로다.
// 넓은 화면은 덜 움직이게 nearest, 좁은 화면(아래 시트가 화면 아래를 가림)은 상자 머리가 화면 위에 오게 start
test('basis row button "산정 방법 보기" opens the collapsed flow box, scrolls it into view and focuses its summary', async (t) => {
  const media = fakeMedia(t, false);
  for (const narrow of [false, true]) {
    media.matches = narrow;
    const { root, els } = fakeDom(t);
    // 만든 요소의 click 처리를 부를 수 있게 기억한다(fake_dom의 addEventListener는 아무것도 하지 않는다)
    globalThis.document.createElement = (tag) => {
      const e = fakeElement(tag);
      e.listeners = {};
      e.addEventListener = (type, fn) => { e.listeners[type] = fn; };
      return e;
    };
    const how = root.querySelector('#s3-how');
    const summary = fakeElement('summary');
    const calls = [];
    summary.focus = (o) => calls.push(['focus', o]);
    Object.assign(how, { open: false, querySelector: (sel) => (sel === 'summary' ? summary : null), scrollIntoView: (o) => calls.push(['scroll', o]) });
    initPanel(root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => { throw e; }).render(PANEL_ARGS);
    await settle();
    assert.equal(els.get('#s3-how-body').innerHTML, flowHtml('s3'));
    assert.equal(how.open, false); // 기본 접힘(여는 것은 단추)
    const rows = els.get('#zone-panel-rows').children;
    assert.equal(rows.length, 7);
    const basis = rows.find((r) => r.attrs['data-panel-row'] === LABELS.basis);
    const dd = basis.children[1];
    assert.equal(dd.textContent, PANEL_BASIS);
    const buttons = dd.children.filter((c) => c.tagName === 'BUTTON');
    assert.equal(buttons.length, 1);
    const [btn] = buttons;
    assert.equal(btn.textContent, HOW_BUTTON);
    assert.equal(HOW_BUTTON, '산정 방법 보기');
    assert.deepEqual([btn.attrs.type, btn.attrs['aria-controls'], btn.className], ['button', 's3-how', 'zp-how']);
    // 다른 줄에는 단추가 없다
    for (const r of rows.filter((x) => x !== basis)) assert.ok(!r.children[1].children.some((c) => c.tagName === 'BUTTON'), r.attrs['data-panel-row']);
    btn.listeners.click();
    assert.equal(how.open, true);
    assert.deepEqual(calls, [['scroll', { block: narrow ? 'start' : 'nearest' }], ['focus', { preventScroll: true }]]);
    assert.equal(els.get('#zone-panel').hidden, false);
  }
  assert.ok(isFormalLine(HOW_BUTTON) && !banned(HOW_BUTTON) && !INTERNAL_RE.test(HOW_BUTTON));
  // 상자가 없는 쪽(다른 화면에서 같은 모듈을 쓸 때)에서는 단추가 아무것도 하지 않는다(던지지 않는다)
  const bare = fakeDom(t);
  globalThis.document.createElement = (tag) => {
    const e = fakeElement(tag);
    e.addEventListener = (type, fn) => { e.click = fn; };
    return e;
  };
  bare.root.querySelector = (sel) => {
    if (sel === '#s3-how' || sel === '#s3-how-body') return null;
    if (!bare.els.has(sel)) bare.els.set(sel, fakeElement());
    return bare.els.get(sel);
  };
  initPanel(bare.root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => { throw e; }).render(PANEL_ARGS);
  await settle();
  const btn = bare.els.get('#zone-panel-rows').children.at(-1).children[1].children[0];
  assert.doesNotThrow(() => btn.click());
});

// 도킹(12-13): 흐름도 상자(#s3-how)는 오른쪽 칸 안이라 카드가 오른쪽 칸 자리에 떠 있는 동안 감춰져 있다(zone-docked). 그때 "산정 방법 보기"는
// 카드를 닫아(로드뷰 창도 함께, 상태에서 구역을 뺌) 오른쪽 칸을 다시 보이게 한 뒤 상자를 열고 요약 줄로 초점을 옮긴다(감춘 상자에 초점을 줄 수 없다)
test('"산정 방법 보기" on the docked card closes the card so the flow box in the right column shows, then opens it and focuses its summary', async (t) => {
  fakeMedia(t, false);
  const { root, els, card } = cardDom(t);
  globalThis.document.createElement = (tag) => {
    const e = fakeElement(tag);
    e.listeners = {};
    e.addEventListener = (type, fn) => { e.listeners[type] = fn; };
    return e;
  };
  const how = root.querySelector('#s3-how');
  const summary = fakeElement('summary');
  const calls = [];
  summary.focus = (o) => calls.push(['focus', o, root.classList.contains('zone-docked'), card.hidden]);
  Object.assign(how, { open: false, querySelector: (sel) => (sel === 'summary' ? summary : null), scrollIntoView: (o) => calls.push(['scroll', o]) });
  const patches = [];
  let hidden = 0;
  initPanel(root, panelCtx(async () => ({ [CELL.id]: INFO })), (p) => patches.push(p), (e) => { throw e; }, () => ({ x: 400, y: 270 }), () => {},
    () => { hidden += 1; }).render(PANEL_ARGS);
  await settle();
  assert.equal(root.classList.contains('zone-docked'), true);
  const basis = els.get('#zone-panel-rows').children.find((r) => r.attrs['data-panel-row'] === LABELS.basis);
  basis.children[1].children.find((c) => c.tagName === 'BUTTON').listeners.click();
  assert.equal(card.hidden, true);
  assert.equal(root.classList.contains('zone-docked'), false);
  assert.equal(hidden, 1); // 로드뷰 창도 함께 닫힌다(onHide)
  assert.deepEqual(patches, [{ cell: null }]);
  assert.equal(how.open, true);
  assert.deepEqual(calls, [['scroll', { block: 'nearest' }], ['focus', { preventScroll: true }, false, true]]); // 초점은 칸이 다시 보인 뒤
});

// 로드뷰 Task 5a(Fable 4회차 N3): 모든 폭(넓은 화면 카드·좁은 화면 시트)에서 카드 단추 줄(#zone-street)에 거리 사진 링크 2개(카카오 로드뷰·구글
// 스트리트뷰, 새 창, 표지 data-street-link)와 그 아래 안내 한 줄(#zone-street-note). 좌표 = 구역 가운데(cell.ll). 링크는 행(data-panel-row)·
// 구역 문안 밖이다(행 수 7·문안 그대로). 좌표를 모르는 구역이면 링크를 비우고 안내 줄을 숨긴다(던지지 않는다). 로드뷰 미니 창(5b)이 없어도 남는 길
test('zone card carries the two street photo links (new window) and the notice line at every width', async (t) => {
  const links = streetLinks(CELL.ll);
  assert.deepEqual(panelModel(BASE).street, links);
  assert.equal(panelModel({ ...BASE, cell: { ...CELL, ll: null } }).street, null);
  assert.equal(panelModel(BASE).report, panelModel({ ...BASE, cell: { ...CELL, ll: [37.5, 127] } }).report);   // 문안에는 링크가 없다
  const media = fakeMedia(t, false);
  for (const narrow of [false, true]) {
    media.matches = narrow;
    const { root, els } = fakeDom(t);
    initPanel(root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => { throw e; }, () => ({ x: 400, y: 270 })).render(PANEL_ARGS);
    await settle();
    const box = els.get('#zone-street');
    const note = els.get('#zone-street-note');
    assert.equal(box.hidden, false);
    assert.deepEqual([note.textContent, note.hidden], [STREET_NOTE, false]);
    assert.deepEqual(box.children.map((a) => [a.tagName, a.textContent, a.attrs.href, a.attrs.target, a.attrs.rel, a.attrs['data-street-link'], a.className]), [
      ['A', STREET_LABELS.kakao, links.kakao, '_blank', 'noopener noreferrer', 'kakao', 'zp-street'],
      ['A', STREET_LABELS.google, links.google, '_blank', 'noopener noreferrer', 'google', 'zp-street'],
    ], narrow ? 'narrow' : 'wide');
    for (const a of box.children) assert.equal(a.attrs['aria-describedby'], 'zone-street-note');
    assert.equal(els.get('#zone-panel-rows').children.length, 7);
    assert.equal(els.get('#zone-panel').hidden, false);
  }
  // 좌표를 모르는 구역: 링크 없음·안내 줄 숨김
  const noLl = { ...CELL, ll: null };
  const { root, els } = fakeDom(t);
  initPanel(root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => { throw e; }).render({ ...PANEL_ARGS, cells: [noLl] });
  await settle();
  assert.deepEqual([els.get('#zone-street').children.length, els.get('#zone-street').hidden, els.get('#zone-street-note').hidden], [0, true, true]);
  assert.equal(els.get('#zone-panel-rows').children.length, 7);
});

test('index.html: the card action row has the street link slot and the notice line, no link markup before a zone is drawn', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8');
  const actions = html.slice(html.indexOf('<div class="zp-actions">'), html.indexOf('</div>', html.indexOf('<div class="zp-actions">')));
  assert.ok(actions.includes('<button type="button" id="zone-copy"></button>'));
  assert.ok(actions.includes('<span id="zone-street" class="zp-street-links" hidden></span>'));
  assert.ok(html.includes('<p id="zone-street-note" class="zp-street-note" hidden></p>'));
  assert.ok(!html.includes('data-street-link'));                            // smoke가 세는 표지는 화면 모듈이 구역을 그릴 때만 생긴다(주석에도 없음)
});
// ---- 설명 Task 3: 구역 카드 "색 근거"(조건 6개 몫 막대·방사형, 강우 몫) ----
// 행 순서 = 관할 → 점검 단계 → 구 내 순위 → 색 근거 → 기존 행. why(cell_info 계약 1.3)가 없거나(구판 자료·받기 실패) 단계가 없으면(F12 가드) 행이 없다.
// 강우 몫은 카드가 받은 rankValue(순위에 쓴 값)·baseValue(60mm 표 값)로 계산한다(Fable C1: 예보 최대 10mm 미만이면 순위는 강우 미적용)
const WHY = [38, 83, 15, -1, 1, 62];
const INFO_WHY = { ...INFO, why: WHY };
const LN4 = Math.log(4);
const LEVELS = Array.from({ length: 23 }, (_, k) => 10 + 5 * k);
const WHY_ROW_LABELS = ['관할', '점검 단계', '구 내 순위', '색 근거', '구역 조건 (구 내 위치)', '거주 현황', '현장 확인', '산정 근거'];
// 담당자 탭 금지어 예외(copy.test OFFICIAL_EXCEPTIONS와 같은 목록: 고정 문구·건축물 꼬리표·계획이 정한 색 근거 구절 넷)
const WHY_EXCEPTIONS = ['침수 확률 아님', '구역 평균', '×1 = 조건 몫이 모두 구 평균인 경우', '조건 몫이 모두 구 평균인 경우 대비 이 구역 값',
  '조건·강우 몫이 모두 구 평균인 경우 대비 이 구역 값', '모든 조건이 구 평균 조건 이하'];
const whyBanned = (t) => BANNED.test(WHY_EXCEPTIONS.reduce((s, e) => s.replaceAll(e, ''), t));
const CELL_B = {
  id: '945900_1954400', dong: '1138000001', n_p4: 5, ll: [37.601, 126.9],
  idx: Array.from({ length: 23 }, (_, k) => 2 + k), preset_idx: { p2022: 3, p2025: 9 }, rain: { p2022: 50.1, p2025: 91.2 },
};
const INFO_B = { ...INFO, road: '통일로87길', why: [-10, -20, 5, 0, 0, -30] };
const TIER_B = { tier: 't2', rank: 4, total: 412, cumPct: 6 };
const WHY_ARGS = { ...PANEL_ARGS, cells: [CELL, CELL_B], tiers: new Map([[CELL.id, TIER], [CELL_B.id, TIER_B]]) };
const whyInfo = async () => ({ [CELL.id]: INFO_WHY, [CELL_B.id]: INFO_B });
const rowOf = (els, label) => els.get('#zone-panel-rows').children.find((r) => r.attrs['data-panel-row'] === label);

test('color basis row: right after the rank row, the why model and the report line; one more row than before', () => {
  const m = panelModel({ ...BASE, info: INFO_WHY });
  assert.deepEqual(m.rows.map(([label]) => label), WHY_ROW_LABELS);
  assert.deepEqual(m.rows[3], ['색 근거', whyLines(m.why)]);
  // whyCtx 없이(시험·다른 화면) 부르면 강우 미적용, 축은 이 구역 몫 최대(0.83)를 ln 2 단위로 올린 값(= ln 4)
  assert.deepEqual(m.why, whyModel({ why: WHY, rain: { ln: 0, applied: false }, scale: 2 * Math.log(2), tags: whyTags(INFO_WHY) }));
  assert.equal(m.why.summary, '가장 크게 올린 조건: 경사 ×2.3');
  assert.equal(m.why.rain.times, '×1');
  // 구역 문안: 점검 단계 줄 다음에 색 근거 한 줄(카드 순서와 같다)
  assert.deepEqual(m.report.split('\n').slice(1, 4), [
    ' - 점검 단계: 최우선(구 내 412개 구역 중 3위)',
    ' - 색 근거(×1 = 조건 몫이 모두 구 평균인 경우): 경사 ×2.3 · 2010·2011년 침수흔적 거리 ×1.9 · 상대 고도 ×1.5 · 사용승인 연도 ×1.2 · 지상 층수 비슷 · 세대 수 비슷 → 모두 곱하면 ×7.2',
    ' - 구역 조건: 주변 500m 대비 3m 낮음(구 내 낮은 순 상위 20%), 경사 2.0°, 사용승인 1989년',
  ]);
  // 강우 시나리오: initPanel이 주는 강우 몫·축(whyCtx). 구역 강우 줄은 구역 조건 다음 그대로
  const s = panelModel({ ...BASE, info: INFO_WHY, rain: P2025, whyCtx: { rain: { ln: 0.3, applied: true }, scale: LN4 } });
  assert.deepEqual(s.rows.map(([label]) => label), ['관할', '점검 단계', '구 내 순위', '색 근거', '구역 조건 (구 내 위치)', '구역 강우', '거주 현황', '현장 확인', '산정 근거']);
  assert.deepEqual([s.why.rain.times, s.why.productTimes, s.why.scale], ['×1.3', '×9.8', LN4]);
  // Ruling 18: 문안도 화면 행 이름 그대로, 강우가 반영된 곱은 기준(조건·강우 몫이 모두 구 평균인 경우)을 밝힌다
  assert.ok(s.report.includes(' · 강우 몫(구 전체 강우 변화 대비) ×1.3 → 모두 곱하면 ×9.8 = 조건·강우 몫이 모두 구 평균인 경우 대비 이 구역 값\n'), s.report);
  assert.ok(s.rows[3][1].includes('모두 곱하면 ×9.8 = 조건·강우 몫이 모두 구 평균인 경우 대비 이 구역 값'), s.rows[3][1]);
  assert.ok(s.rows[3][1].includes('강우 몫(구 전체 강우 변화 대비) ×1.3'), s.rows[3][1]);
  // 모든 글자: 문체·내부 용어·금지어(예외 구절 밖의 "구 평균" 없음)
  for (const t of [...m.rows[3][1], ...s.rows[3][1], ...m.report.split('\n'), ...s.report.split('\n')]) {
    assert.ok(isFormalLine(t) || t.startsWith('□') || t.startsWith(' -') || t.startsWith(' ※'), t);
    assert.ok(!INTERNAL_RE.test(t) && !whyBanned(t) && !/SHAP|때문/.test(t), t);
  }
});

test('no color basis row without why (old data or failed load), without info, without tiers or with a bad why: same rows as before, no throw', () => {
  const cases = [
    ['no why', { ...BASE }, 7],
    ['info null', { ...BASE, info: null }, 7],
    ['tier null', { ...BASE, tier: null, info: INFO_WHY }, 5],
    ['five values', { ...BASE, info: { ...INFO, why: [1, 2, 3, 4, 5] } }, 7],
    ['not integers', { ...BASE, info: { ...INFO, why: [0.5, 1, 2, 3, 4, 5] } }, 7],
    ['rain share not a number', { ...BASE, info: INFO_WHY, whyCtx: { rain: { ln: NaN, applied: true }, scale: LN4 } }, 7],
    ['scenario, no why', { ...BASE, rain: P2025 }, 8],
  ];
  for (const [name, args, n] of cases) {
    let m;
    assert.doesNotThrow(() => { m = panelModel(args); }, name);
    assert.ok(!m.rows.some(([label]) => label === LABELS.why), name);
    assert.equal(m.rows.length, n, name);
    assert.equal(m.why, null, name);
    if (m.report) assert.ok(!m.report.includes('색 근거'), name);
  }
});

test('rain share from the rank values the map used: forecast shown but not ranked (under 10mm) → ×1 row, share 0; preset → the share bar', async (t) => {
  fakeMedia(t, false);
  const base = (c) => cellIdx(c, NONE, LEVELS);
  // 예보 표시(mmById 있음) + 순위 강우 = 미적용(rankValue = 60mm 표 값)
  const fc = { kind: 'forecast', mode: 'h24', mmById: new Map([[CELL.id, 4], [CELL_B.id, 3]]), baseLabel: '7일 5시 발표' };
  const a = fakeDom(t);
  initPanel(a.root, panelCtx(whyInfo), () => {}, (e) => { throw e; }).render({ ...WHY_ARGS, rain: fc, rankValue: base, baseValue: base });
  await settle();
  const dd = rowOf(a.els, '색 근거').children[1];
  assert.ok(dd.innerHTML.includes('구 전체 같은 비 → ×1'), dd.innerHTML);
  assert.ok(dd.innerHTML.includes('모두 곱하면 ×7.2 ='), dd.innerHTML); // 강우 몫 0 → 조건 몫 곱 그대로
  assert.equal(a.els.get('#zone-panel-rows').children.length, 9); // 구역 강우 줄(표시 강우)은 그대로 있다
  // 과거 호우 재현: 순위 값 = 프리셋 값 → 강우 몫 = ln(순위 ÷ 60mm) − ln(구 전체 비)
  const rank = (c) => cellIdx(c, P2025, LEVELS);
  const want = rainLn(CELL, WHY_ARGS.cells, rank, base);
  assert.ok(Math.abs(want) > 0.05);
  const b = fakeDom(t);
  initPanel(b.root, panelCtx(whyInfo), () => {}, (e) => { throw e; }).render({ ...WHY_ARGS, rain: P2025, rankValue: rank, baseValue: base });
  await settle();
  const html = rowOf(b.els, '색 근거').children[1].innerHTML;
  assert.ok(!html.includes('구 전체 같은 비') && html.includes(`>${timesText(want)}<`), html);
  assert.ok(html.includes(`모두 곱하면 ×${Math.exp(1.98 + want).toFixed(1)} =`), html);
  // rankValue·baseValue를 주지 않은 호출(다른 화면): 강우 미적용으로 그린다(던지지 않는다)
  const c = fakeDom(t);
  initPanel(c.root, panelCtx(whyInfo), () => {}, (e) => { throw e; }).render({ ...WHY_ARGS, rain: P2025 });
  await settle();
  assert.ok(rowOf(c.els, '색 근거').children[1].innerHTML.includes('구 전체 같은 비 → ×1'));
});

test('bar | radar switch: two buttons in the row head (aria-pressed), the view stays while the card is open (zone or rain changes), resets to bars on close', async (t) => {
  fakeMedia(t, false);
  const { root, els } = fakeDom(t);
  globalThis.document.createElement = (tag) => {
    const e = fakeElement(tag);
    e.listeners = {};
    e.addEventListener = (type, fn) => { e.listeners[type] = fn; };
    return e;
  };
  const panel = initPanel(root, panelCtx(whyInfo), () => {}, (e) => { throw e; });
  const view = () => {
    const row = rowOf(els, '색 근거');
    const [dt, dd] = row.children;
    const buttons = dt.children.find((c) => c.className === 'zp-why-switch').children;
    return { dt, dd, buttons, pressed: buttons.map((b) => [b.attrs['data-why-view'], b.attrs['aria-pressed']]) };
  };
  panel.render(WHY_ARGS);
  await settle();
  let v = view();
  assert.equal(v.dt.children[0].textContent, '색 근거');
  assert.equal(v.dt.children[1].textContent, WHY_TEXT.base);
  assert.deepEqual(v.buttons.map((b) => [b.tagName, b.attrs.type, b.textContent]), [['BUTTON', 'button', '막대'], ['BUTTON', 'button', '방사형']]);
  assert.deepEqual(v.pressed, [['bar', 'true'], ['radar', 'false']]); // 기본 막대
  assert.equal(v.dt.children[2].attrs.role, 'group');
  assert.equal(v.dt.children[2].attrs['aria-label'], WHY_TEXT.switchLabel);
  assert.ok(v.dd.innerHTML.includes('data-why-row="6"') && !v.dd.innerHTML.includes('zp-why-spider'));
  // 방사형으로: 값 칸만 다시 그리고 단추 상태를 바꾼다
  v.buttons[1].listeners.click();
  v = view();
  assert.deepEqual(v.pressed, [['bar', 'false'], ['radar', 'true']]);
  assert.ok(v.dd.innerHTML.includes('zp-why-spider') && !v.dd.innerHTML.includes('data-why-row='));
  // 강우가 바뀌어도(다시 그림) 방사형 유지
  panel.render({ ...WHY_ARGS, rain: P2025 });
  await settle();
  v = view();
  assert.deepEqual(v.pressed, [['bar', 'false'], ['radar', 'true']]);
  assert.ok(v.dd.innerHTML.includes('zp-why-spider'));
  // 다른 구역을 열어도 유지
  panel.render({ ...WHY_ARGS, cell: CELL_B.id });
  await settle();
  v = view();
  assert.deepEqual(v.pressed, [['bar', 'false'], ['radar', 'true']]);
  // 카드를 닫으면(구역 없음·지우기) 막대로 초기화
  panel.render({ ...WHY_ARGS, cell: null });
  panel.render(WHY_ARGS);
  await settle();
  assert.deepEqual(view().pressed, [['bar', 'true'], ['radar', 'false']]);
  view().buttons[1].listeners.click();
  panel.clear();
  panel.render(WHY_ARGS);
  await settle();
  assert.deepEqual(view().pressed, [['bar', 'true'], ['radar', 'false']]);
  // 막대로 돌아오기
  view().buttons[1].listeners.click();
  view().buttons[0].listeners.click();
  assert.deepEqual(view().pressed, [['bar', 'true'], ['radar', 'false']]);
  assert.ok(view().dd.innerHTML.includes('data-why-row="1"'));
});

// 용어 풀이 창(설명 Task 6b): 색 근거 머리 끝 "계산 방법" 단추 하나가 풀이 창의 구역 조건 몫(zone-share)을 연다(카드 안 다른 곳에는 용어 단추 없음).
// 풀이 창을 닫으면 그 단추로 초점이 돌아온다. 행 수·구역 문안은 그대로다
test('color basis head ends with one "계산 방법" button that opens the zone-share glossary entry; focus returns to it on close', async (t) => {
  fakeMedia(t, false);
  const { root, els } = fakeDom(t);
  globalThis.document.createElement = (tag) => {
    const e = fakeElement(tag);
    e.listeners = {};
    e.addEventListener = (type, fn) => { e.listeners[type] = fn; };
    return e;
  };
  const dialog = {
    open: false, innerHTML: '', calls: [], listeners: {},
    addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); },
    showModal() { this.calls.push('showModal'); this.open = true; },
    close() { this.open = false; for (const fn of this.listeners.close ?? []) fn({}); },
  };
  globalThis.document.getElementById = (id) => (id === 'term-dialog' ? dialog : null);
  initPanel(root, panelCtx(whyInfo), () => {}, (e) => { throw e; }).render(WHY_ARGS);
  await settle();
  const rows = els.get('#zone-panel-rows').children;
  assert.equal(rows.length, 8);
  const [dt] = rowOf(els, '색 근거').children;
  const calc = dt.children.at(-1);
  assert.deepEqual([calc.tagName, calc.attrs.type, calc.className, calc.attrs['aria-haspopup'], calc.textContent],
    ['BUTTON', 'button', 'zp-why-calc', 'dialog', WHY_CALC_BUTTON]);
  assert.equal(WHY_CALC_BUTTON, '계산 방법');
  assert.ok(isFormalLine(WHY_CALC_BUTTON) && !banned(WHY_CALC_BUTTON) && !INTERNAL_RE.test(WHY_CALC_BUTTON));
  assert.equal(dt.children.filter((c) => c.tagName === 'BUTTON').length, 1); // 막대|방사형 단추는 묶음(span) 안
  const focused = [];
  calc.focus = () => focused.push('calc');
  calc.listeners.click();
  assert.equal(dialog.innerHTML, glossaryHtml('zone-share'));
  assert.deepEqual(dialog.calls, ['showModal']);
  dialog.close();
  assert.deepEqual(focused, ['calc']);
  assert.equal(els.get('#zone-panel').hidden, false); // 카드는 그대로
  // 색 근거 행이 없는 구역(why 없음)에는 단추도 없다
  const bare = fakeDom(t);
  initPanel(bare.root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => { throw e; }).render(PANEL_ARGS);
  await settle();
  assert.ok(!bare.els.get('#zone-panel-rows').children.some((r) => r.attrs['data-panel-row'] === '색 근거'));
});

// Esc 차례(설명 Task 6b, 로드뷰 미니 창 Task 5b가 이어 쓴다): 풀이 창(열린 dialog)이 있으면 Esc는 그 창만 닫고(브라우저 기본 동작) 카드는 그대로,
// 열린 dialog가 없을 때만 카드를 닫는다
test('Esc closes the zone card only when no dialog is open (an open glossary dialog takes Esc first)', async (t) => {
  fakeMedia(t, false);
  const { root, els } = fakeDom(t);
  const handlers = {};
  globalThis.document.addEventListener = (type, fn) => { (handlers[type] ??= []).push(fn); };
  let openDialog = {};
  globalThis.document.querySelector = (sel) => (sel === 'dialog[open]' ? openDialog : null);
  const patches = [];
  const panel = initPanel(root, panelCtx(async () => ({ [CELL.id]: INFO })), (p) => patches.push(p), (e) => { throw e; });
  panel.render(PANEL_ARGS);
  await settle();
  const esc = () => {
    const e = { key: 'Escape', defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
    for (const h of handlers.keydown ?? []) h(e);
    return e;
  };
  const card = els.get('#zone-panel');
  const e1 = esc();
  assert.equal(card.hidden, false);
  assert.equal(e1.defaultPrevented, false); // 브라우저가 dialog를 닫게 막지 않는다
  assert.deepEqual(patches, []);
  openDialog = null;
  const e2 = esc();
  assert.equal(card.hidden, true);
  assert.equal(e2.defaultPrevented, true);
  assert.deepEqual(patches, [{ cell: null }]);
});

// 로드뷰 미니 창(Task 5b): Esc 차례 = 풀이 창(열려 있으면) → 카드와 로드뷰 창 함께. 카드가 숨을 때(닫기·Esc·구역 없음) onHide가 불려
// view_scenario가 같은 순간에 로드뷰 창·지도 표지를 닫는다. 풀이 창이 열려 있으면 둘 다 그대로
test('Esc order: an open glossary dialog first, then the card and the roadview window together (onHide)', async (t) => {
  fakeMedia(t, false);
  const { root, els } = fakeDom(t);
  const handlers = {};
  globalThis.document.addEventListener = (type, fn) => { (handlers[type] ??= []).push(fn); };
  let openDialog = {};
  globalThis.document.querySelector = (sel) => (sel === 'dialog[open]' ? openDialog : null);
  const patches = [];
  let hidden = 0;
  const panel = initPanel(root, panelCtx(async () => ({ [CELL.id]: INFO })), (p) => patches.push(p), (e) => { throw e; },
    () => null, () => {}, () => { hidden += 1; });
  panel.render(PANEL_ARGS);
  await settle();
  assert.equal(hidden, 0); // 구역을 연 그리기는 숨기지 않는다
  const esc = () => {
    const e = { key: 'Escape', defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
    for (const h of handlers.keydown ?? []) h(e);
  };
  const card = els.get('#zone-panel');
  esc();
  assert.equal(card.hidden, false);
  assert.equal(hidden, 0); // 풀이 창이 먼저(로드뷰 창도 그대로)
  openDialog = null;
  esc();
  assert.equal(card.hidden, true);
  assert.equal(hidden, 1); // 카드와 로드뷰 창 함께
  assert.deepEqual(patches, [{ cell: null }]);
  // 구역이 없는 그리기·clear도 로드뷰 창을 닫는다
  panel.render({ ...PANEL_ARGS, cell: null });
  panel.clear();
  assert.equal(hidden, 3);
});

// 로드뷰 작은 창(Task 5b)은 지도 오른쪽 아래 그대로다(도킹 12-13). 도킹한 카드는 지도 밖이라 창과 겹치지 않아 창을 열고 닫아도(✕) 카드 자리가 그대로이고,
// 고른 구역이 창 아래면 지도를 옮기는 것은 로드뷰 쪽(avoid, 기존 동작)뿐이다. ✕는 창만 닫고 카드는 열린 채(초점 동작 그대로).
// 실제 initPanel + initRoadview를 잇는다(view_scenario와 같은 연결). 고치기 전(지도 위 카드): 카드 inline 폭이 없고 자리는 구역 옆이었다
test('roadview small window with the docked card: the window still pans a zone out from under it, the card keeps its right-column spot, ✕ closes only the window', async (t) => {
  fakeMedia(t, false);
  const { root, card } = cardDom(t);
  const button = () => {
    const b = fakeElement('button');
    b.listeners = {};
    b.addEventListener = (type, fn) => { (b.listeners[type] ??= []).push(fn); };
    b.click = () => { for (const fn of b.listeners.click ?? []) fn({ type: 'click' }); };
    return b;
  };
  const parts = { '.rv-view': fakeElement('div'), '.rv-msg': fakeElement('div'), '.rv-size': button(), '.rv-close': button() };
  const box = fakeElement('div');
  box.querySelector = (sel) => parts[sel] ?? null;
  box.hidden = true;
  Object.assign(box, { offsetLeft: 470, offsetTop: 220, offsetWidth: 320, offsetHeight: 200 }); // 작은 창 {470, 220, 320, 200}(오른쪽 10·아래 120)
  let at = { x: 600, y: 300, r: 3 }; // 창 안 구역
  const pans = [];
  const panMap = (dx, dy) => { pans.push([dx, dy]); at = { ...at, x: at.x - dx, y: at.y - dy }; };
  let focused = 0;
  let panel = null;
  const rv = initRoadview(box, { anchorOf: () => at, panMap, onLayout: () => panel?.reposition(), onClosed: () => { focused += 1; } });
  panel = initPanel(root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => { throw e; }, () => at, panMap, () => rv.sync(null));
  panel.render(PANEL_ARGS);
  await settle();
  rv.sync(CELL); // view_scenario: panel.render 바로 뒤
  assert.equal(box.hidden, false);
  assert.deepEqual(pans, [[0, 91]]); // 로드뷰 쪽 비키기만(여백 = 반 폭 3 + 8: 왼쪽 141 vs 위 91 → 위)
  assert.deepEqual(docked(card), DOCK);
  parts['.rv-close'].click();
  assert.equal(box.hidden, true);
  assert.equal(card.hidden, false); // 카드는 열린 채
  assert.equal(focused, 1); // 초점 동작 그대로(카드 제목으로)
  assert.deepEqual(docked(card), DOCK);
  assert.equal(root.classList.contains('zone-docked'), true);
  assert.deepEqual(pans, [[0, 91]]);
});

test('main.css: color basis colors (raise #2171b5, lower --vw-gray-60), radar size, vertex colours and text 12px or more, bar column width; index.html carries no why markers', async () => {
  const { readFileSync } = await import('node:fs');
  const css = readFileSync(new URL('../../web/css/main.css', import.meta.url), 'utf8');
  assert.match(css, /\.zp-why-bar\.zp-why-up \{ fill: #2171b5; \}/);
  assert.match(css, /\.zp-why-bar\.zp-why-down \{ fill: var\(--vw-gray-60\); \}/);
  assert.match(css, /\.zp-why-spider text \{[^}]*font-size: 12px;/);
  // 방사형(12-13 확대): viewBox 360×300을 카드 폭까지(좁은 화면 시트에서는 줄어든다). 꼭짓점 점·글자 색 = 올림 #2171b5, 내림 --vw-gray-60, 비슷 진한 회색
  assert.match(css, /\.zp-why-spider \{[^}]*width: min\(100%, 360px\); height: auto;/);
  assert.match(css, /\.zp-why-spider \.zp-why-up \{ fill: #2171b5; \}/);
  assert.match(css, /\.zp-why-spider \.zp-why-down \{ fill: var\(--vw-gray-60\); \}/);
  assert.match(css, /\.zp-why-spider \.zp-why-same \{ fill: var\(--vw-gray\); \}/);
  // 잘린 꼭짓점 = 속 빈 점(바탕 채움) + 같은 색 테두리(끝을 넘는 값은 올림, 가운데를 넘는 값은 내림뿐)
  assert.match(css, /\.zp-why-pt\.zp-why-clip \{[^}]*fill: var\(--surface\);/);
  assert.match(css, /\.zp-why-pt\.zp-why-clip\.zp-why-up \{ stroke: #2171b5; \}/);
  assert.match(css, /\.zp-why-pt\.zp-why-clip\.zp-why-down \{ stroke: var\(--vw-gray-60\); \}/);
  assert.doesNotMatch(css, /\.zp-why-axes|\.zp-why-num|\.zp-why-rings/); // 옛 옆 번호 목록·원 안내 줄 규칙 없음
  // 막대 칸 폭: 카드 폭에 맞춰(붙은 카드 1536×864 내용 폭 516px → 약 180px, 좁은 카드에서도 64px 이상), SVG는 칸을 채운다
  assert.match(css, /\.zp-why-r \{[^}]*grid-template-columns: minmax\(0, 1fr\) clamp\(64px, 35%, 200px\) 36px;/);
  assert.match(css, /\.zp-why-svg \{[^}]*width: 100%; height: 12px;/);
  assert.match(css, /\.zp-row\.zp-why \{ grid-template-columns: minmax\(0, 1fr\); \}/); // 전폭 행
  // 넓은 화면 카드의 계산 전 기본값(도킹 12-13) = 오른쪽 칸 자리: 지도 틀 오른쪽 + 칸 사이 16px, 틀 위 끝, 폭 = 지도 칸의 2/3(.s3-grid 3fr:2fr),
  // 최대 폭 DOCK_MAX_W. view_panel이 잰 값(inline left·top·width·max-height = 지도 높이)이 덮는다
  assert.match(css, /\.s3-grid \{ display: grid; grid-template-columns: minmax\(0, 3fr\) minmax\(320px, 2fr\); gap: 16px; \}/);
  assert.match(css, new RegExp(`\\.zone-panel \\{\\s*position: absolute; left: calc\\(100% \\+ 16px\\); top: 0; z-index: 1010;\\s*`
    + `width: calc\\(100% \\* 2 / 3\\); max-width: ${DOCK_MAX_W}px; max-height: 100%;\\s*\\}`));
  assert.doesNotMatch(css, /clamp\(280px, 24vw, 400px\)/); // 지도 위 카드 폭(구역 옆 팝업)은 없다
  const html = readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8');
  for (const m of ['data-why-row', 'data-why-view', 'data-why-rain']) assert.ok(!html.includes(m), m); // smoke가 세는 표지는 그릴 때만
});
