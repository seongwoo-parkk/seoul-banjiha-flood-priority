// 화면 ③ 구역 상세 패널 순수 도우미(view_panel.js) 시험(F14).
// 행 라벨·값의 정확한 글자(관할·점검 단계·구 내 순위·구역 조건·구역 강우·거주 현황·현장 확인·산정 근거), cell_info가 없을 때의
// 대체(실패 한 줄·"{행정동} 일원" 제목), 침수흔적도 안(거리 0), 강우 시나리오 줄, 구 내 위치 백분위, 순위를 매기지 못한 그리기(F12 가드),
// 구역 문안(report.zoneReport)을 본다. 화면 v3 Task 4: 소재지 꼬리표 줄(place), 지도 위 카드 자리(placeCard)와
// initPanel의 카드 inline 자리(넓은 화면)·시트(좁은 화면, 비움)를 본다. 실제 DOM·Leaflet은 쓰지 않는다(fake_dom).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIELD_CHECKS, RANK_BASIS, zoneReport } from '../../web/js/report.js';
import { percentileInGu } from '../../web/js/tiers.js';
import {
  panelModel, PANEL_BASIS, INFO_FAIL, NO_TIER_NOTICE, LABELS, SUB_LABELS, PANEL_BUTTONS, PLACE_TAGS, HOW_BUTTON, WHY_CALC_BUTTON, initPanel, placeCard,
  panToFit,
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

// 지도 위 구역 상세 카드 자리(화면 v3 Task 4, 지도 요소 안 px). 지도 800×540, 카드 360×300, 간격 12, 가장자리 여백 8
const BOX = { w: 800, h: 540 };
const CARD = { w: 360, h: 300 };

test('placeCard: right of the zone, left at the right edge, clamped at the top and bottom, inside when the card is larger than the map', () => {
  // 가운데: 구역 오른쪽에 간격 12, 세로는 구역 높이에 카드 가운데(270 − 150)
  assert.deepEqual(placeCard({ x: 400, y: 270 }, CARD, BOX), { left: 412, top: 120 });
  // 오른쪽 끝: 오른쪽에 두면 지도 밖(712 + 360 > 800 − 8)이라 구역 왼쪽(700 − 12 − 360)
  assert.deepEqual(placeCard({ x: 700, y: 270 }, CARD, BOX), { left: 328, top: 120 });
  // 위 끝: top 8
  assert.deepEqual(placeCard({ x: 400, y: 20 }, CARD, BOX), { left: 412, top: 8 });
  // 아래 끝: top = box.h − card.h − 8
  assert.deepEqual(placeCard({ x: 400, y: 530 }, CARD, BOX), { left: 412, top: BOX.h - CARD.h - 8 });
  // 카드가 지도보다 큼(card.h > box.h − 16): top 8, left는 지도 안
  assert.deepEqual(placeCard({ x: 400, y: 270 }, { w: 360, h: 600 }, BOX), { left: 412, top: 8 });
  // 카드가 지도보다 넓기까지 하면(양옆 모두 자리 없음) 아래 대체 배치: 최소 높이 120으로 줄이고 지도 안(구역을 피할 자리가 없는 작은 지도)
  assert.deepEqual(placeCard({ x: 150, y: 100 }, { w: 360, h: 600 }, { w: 300, h: 200 }), { left: 8, top: 72, h: 120 });
  // 구역이 지도 밖으로 옮겨졌어도 카드는 지도 안
  assert.deepEqual(placeCard({ x: -50, y: 270 }, CARD, BOX), { left: 8, top: 120 });
  // 구역 자리를 모르면(null) 오른쪽 위. 간격은 넷째 인자
  assert.deepEqual(placeCard(null, CARD, BOX), { left: BOX.w - CARD.w - 8, top: 8 });
  assert.deepEqual(placeCard({ x: 100, y: 270 }, CARD, BOX, 20), { left: 120, top: 120 });
});

// 좁은 지도(창 폭 901–약 1090px: 지도 538px, 카드 280px)에서 구역 양옆 어디에도 카드가 들어가지 않으면(수정 1회차 Important 2)
// 구역 아래·위 중 넓은 쪽에 구역 가로 가운데로 둔다. 카드가 그 자리보다 높으면 h(줄일 높이)를 함께 돌려준다. 카드가 구역을 덮지 않는다
const NARROW_BOX = { w: 538, h: 538 };
const NARROW_CARD = { w: 280, h: 376 };
const covers = (p, card, pt, half = 0) => p.left < pt.x + half && pt.x - half < p.left + card.w && p.top < pt.y + half && pt.y - half < p.top + (p.h ?? card.h);

test('placeCard fallback: neither side fits, so the card goes below or above the zone, shortened to the room, never over the zone', () => {
  // 가운데: 오른쪽(281 + 280 > 530)·왼쪽(269 − 12 − 280 < 8) 모두 모자람 → 아래(자리 249 = 538 − 8 − 281, 위와 같으면 아래), 높이 249로 줄임
  const mid = placeCard({ x: 269, y: 269 }, NARROW_CARD, NARROW_BOX);
  assert.deepEqual(mid, { left: 129, top: 281, h: 249 });
  // 위쪽 구역: 아래 자리(458)가 카드보다 넓어 줄이지 않는다
  assert.deepEqual(placeCard({ x: 269, y: 60 }, NARROW_CARD, NARROW_BOX), { left: 129, top: 72 });
  // 아래쪽 구역: 위(460)가 넓어 구역 위에 둔다(480 − 12 − 376)
  assert.deepEqual(placeCard({ x: 269, y: 480 }, NARROW_CARD, NARROW_BOX), { left: 129, top: 92 });
  // 가로는 지도 안으로 맞춘다(왼쪽 가장자리 쪽 구역)
  assert.deepEqual(placeCard({ x: 250, y: 100 }, NARROW_CARD, NARROW_BOX), { left: 110, top: 112 });
  // 왼쪽이 딱 맞으면(300 − 12 − 280 = 8) 옆 배치 그대로
  assert.deepEqual(placeCard({ x: 300, y: 269 }, NARROW_CARD, NARROW_BOX), { left: 8, top: 81 });
  // 이 지도의 모든 자리(10px 간격)에서 카드가 구역(반 폭 3px)을 덮지 않는다
  for (let x = 0; x <= NARROW_BOX.w; x += 10) {
    for (let y = 0; y <= NARROW_BOX.h; y += 10) {
      const p = placeCard({ x, y }, NARROW_CARD, NARROW_BOX, 12 + 3);
      assert.ok(!covers(p, NARROW_CARD, { x, y }, 3), JSON.stringify({ x, y, p }));
    }
  }
});

// 지도 800×540(테두리 1px, 지도 틀 안 왼쪽 위), 카드 360×300. 카드 inline left·top = 지도 테두리 1 + placeCard
function cardDom(t) {
  const dom = fakeDom(t);
  Object.assign(dom.root.querySelector('#map'), { clientWidth: 800, clientHeight: 540, clientLeft: 1, clientTop: 1, offsetLeft: 0, offsetTop: 0 });
  Object.assign(dom.root.querySelector('#zone-panel'), { offsetWidth: 360, offsetHeight: 300 });
  return { ...dom, card: dom.els.get('#zone-panel') };
}
const inline = (card) => [card.style.left ?? '', card.style.top ?? '', card.style.maxHeight ?? ''];

test('initPanel on a wide screen: the card sits next to the zone (inline left, top, max height 85% of the map) and follows map moves', async (t) => {
  const media = fakeMedia(t, false);
  const { root, card } = cardDom(t);
  const errors = [];
  const asked = [];
  let at = { x: 400, y: 270 };
  const panel = initPanel(root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => errors.push(e), (id) => { asked.push(id); return at; });
  panel.render(PANEL_ARGS);
  await settle();
  assert.deepEqual(errors, []);
  assert.equal(card.hidden, false);
  assert.ok(asked.length > 0 && asked.every((id) => id === CELL.id), String(asked));
  assert.deepEqual(inline(card), ['413px', '121px', '459px']);
  // 지도를 옮기면(moveend·zoomend) reposition이 구역 자리를 다시 읽는다: 오른쪽 끝 → 구역 왼쪽, 아래 끝 → box.h − card.h − 8
  at = { x: 700, y: 530 };
  panel.reposition();
  assert.deepEqual(inline(card), ['329px', '233px', '459px']);
  // 구역 자리를 모르면 오른쪽 위
  at = null;
  panel.reposition();
  assert.deepEqual(inline(card), ['433px', '9px', '459px']);
  // 좁은 화면으로 바뀌면 inline 자리·높이를 비우고(main.css 아래 시트), 넓은 화면으로 돌아오면 다시 둔다
  media.matches = true;
  panel.reposition();
  assert.deepEqual(inline(card), ['', '', '']);
  media.matches = false;
  panel.reposition();
  assert.deepEqual(inline(card), ['433px', '9px', '459px']);
  // 닫힌 카드는 옮기지 않는다
  panel.clear();
  at = { x: 400, y: 270 };
  panel.reposition();
  assert.deepEqual(inline(card), ['433px', '9px', '459px']);
});

// 지도 출처란(오른쪽 아래, 250×18)을 가리지 않는다: 카드가 출처란 폭에 걸치면 아래 한계를 출처란 높이만큼 올리고, 걸치지 않으면 그대로다
test('initPanel keeps the map attribution visible: the card bottom stops above it only where they overlap', async (t) => {
  fakeMedia(t, false);
  const { root, card } = cardDom(t);
  const attribution = { offsetWidth: 250, offsetHeight: 18 };
  root.querySelector('#map').querySelector = (sel) => (sel === '.leaflet-control-attribution' ? attribution : null);
  let at = { x: 400, y: 530 }; // 구역 오른쪽 412..772가 출처란 폭(550..800)에 걸친다
  const panel = initPanel(root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => { throw e; }, () => at);
  panel.render(PANEL_ARGS);
  await settle();
  assert.deepEqual(inline(card), ['413px', `${1 + 540 - 18 - 300 - 8}px`, '459px']);
  at = { x: 100, y: 530 }; // 112..472: 출처란 왼쪽이라 지도 아래 끝까지
  panel.reposition();
  assert.deepEqual(inline(card), ['113px', `${1 + 540 - 300 - 8}px`, '459px']);
});

test('initPanel on a narrow map: the fallback card below the zone gets the shortened inline max height', async (t) => {
  fakeMedia(t, false);
  const { root, card } = cardDom(t);
  Object.assign(root.querySelector('#map'), { clientWidth: 538, clientHeight: 538 });
  Object.assign(card, { offsetWidth: 280, offsetHeight: 376 });
  initPanel(root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => { throw e; }, () => ({ x: 269, y: 269 })).render(PANEL_ARGS);
  await settle();
  assert.deepEqual(inline(card), ['130px', '282px', '249px']); // placeCard { left: 129, top: 281, h: 249 } + 테두리 1
});

// 지도 이동 중(수정 1회차 Important 4): move·zoom마다 follow로 다시 두되 크기는 다시 재지 않는다(이동 끝 reposition()에서 잰다).
// 구역이 지도 밖으로 나가면 카드를 감추고(zp-away, 열린 상태·초점 그대로) 돌아오면 다시 보인다. 확대·축소 애니메이션 동안은 감춘다(zp-zooming)
test('initPanel follows map moves without re-measuring, hides while the zone is off the map or the map is zooming', async (t) => {
  fakeMedia(t, false);
  const { root, card } = cardDom(t);
  let at = { x: 400, y: 270 };
  const panel = initPanel(root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => { throw e; }, () => at);
  panel.render(PANEL_ARGS);
  await settle();
  assert.deepEqual(inline(card), ['413px', '121px', '459px']);
  card.offsetHeight = 100; // 이동 중에는 재지 않는다: 앞서 잰 높이 300으로 둔다
  at = { x: 300, y: 300 };
  panel.reposition({ follow: true });
  assert.deepEqual(inline(card), ['313px', '151px', '459px']);
  // 구역이 지도 밖: 감추고 자리는 그대로
  at = { x: -40, y: 300 };
  panel.reposition({ follow: true });
  assert.equal(card.classList.contains('zp-away'), true);
  assert.equal(card.hidden, false);
  assert.deepEqual(inline(card), ['313px', '151px', '459px']);
  // 돌아오면 다시 보인다
  at = { x: 100, y: 300 };
  panel.reposition({ follow: true });
  assert.equal(card.classList.contains('zp-away'), false);
  assert.deepEqual(inline(card), ['113px', '151px', '459px']);
  // 확대·축소 애니메이션 동안 감추고, 다음 이동(follow)·이동 끝(reposition)에서 다시 보인다
  panel.reposition({ zooming: true });
  assert.equal(card.classList.contains('zp-zooming'), true);
  panel.reposition({ follow: true });
  assert.equal(card.classList.contains('zp-zooming'), false);
  // 이동 끝(reposition())은 다시 잰다: 높이 100 → top = 300 − 50 + 1
  panel.reposition();
  assert.deepEqual(inline(card), ['113px', '251px', '459px']);
  // 닫으면 표지를 걷는다
  at = { x: -40, y: 300 };
  panel.reposition({ follow: true });
  panel.clear();
  assert.equal(card.classList.contains('zp-away'), false);
});

test('initPanel opening a zone outside the visible map pans the map to it instead of opening a hidden card', async (t) => {
  fakeMedia(t, false);
  const { root, card } = cardDom(t);
  let at = { x: 1200, y: -100 }; // 목록에서 연 구역이 지도를 옮긴 뒤 보이지 않는 곳
  const pans = [];
  const panMap = (dx, dy) => { pans.push([dx, dy]); at = { x: at.x - dx, y: at.y - dy }; };
  initPanel(root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => { throw e; }, () => at, panMap).render(PANEL_ARGS);
  await settle();
  assert.deepEqual(pans, [[800, -370]]); // 구역을 지도 가운데(400, 270)로
  assert.equal(card.classList.contains('zp-away'), false);
  assert.deepEqual(inline(card), ['413px', '121px', '459px']);
  // 지도를 옮기지 못해도(panMap 없음) 감춘 채 열지 않는다: 가장자리에 둔다
  const still = cardDom(t);
  initPanel(still.root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => { throw e; }, () => ({ x: 1200, y: -100 })).render(PANEL_ARGS);
  await settle();
  assert.equal(still.card.classList.contains('zp-away'), false);
  assert.deepEqual(inline(still.card), ['433px', '9px', '459px']);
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
  assert.deepEqual(inline(els.get('#zone-panel')), ['', '', '']);
});

// 최종 검토 B6(12-07): 지도 위 카드는 오른쪽 위 시나리오 표지(#s3-map-tag)와 가상 강우 집중 중심 표지를 가리지 않는다(출처란처럼 비킨다).
// 겹치면 같은 쪽에서 위아래로 비키고, 안 되면 구역 반대쪽, 그래도 안 되면 장애물 옆으로 옮긴다. 어느 자리도 지도 안·장애물 밖·구역 밖이 아니면
// 원래 자리(가리는 편이 카드를 숨기는 것보다 낫다)
test('placeCard steps around obstacles (scenario tag, storm handle) without covering the zone', () => {
  const TAG = { x: 590, y: 10, w: 200, h: 30 }; // 지도 800×540 오른쪽 위 표지(오른쪽·위 10px)
  // 위쪽 구역: 오른쪽 카드(412..772 × 8..308)가 표지에 걸친다 → 표지 아래(10 + 30 + 8)로 내린다
  assert.deepEqual(placeCard({ x: 400, y: 20 }, CARD, BOX, 12, [TAG]), { left: 412, top: 48 });
  // 걸치지 않으면 그대로
  assert.deepEqual(placeCard({ x: 100, y: 270 }, CARD, BOX, 12, [TAG]), placeCard({ x: 100, y: 270 }, CARD, BOX));
  assert.deepEqual(placeCard({ x: 400, y: 270 }, CARD, BOX, 12, []), { left: 412, top: 120 });
  // 강우 중심 표지(구역 오른쪽 카드 안): 아래(257 + 300 > 532)·위(−108) 모두 자리가 없어 구역 왼쪽(400 − 12 − 360)에 둔다
  const HANDLE = { x: 500, y: 200, w: 33, h: 49 };
  assert.deepEqual(placeCard({ x: 400, y: 270 }, CARD, BOX, 12, [HANDLE]), { left: 28, top: 120 });
  // 어느 자리도 안 되면 원래 자리
  const WALL = { x: 0, y: 0, w: 800, h: 540 };
  assert.deepEqual(placeCard({ x: 400, y: 270 }, CARD, BOX, 12, [WALL]), { left: 412, top: 120 });
  // 이 지도의 모든 구역 자리(20px 간격)에서 표지를 피한 카드는 구역(반 폭 3px)을 덮지 않고 지도 안이다
  for (let x = 0; x <= BOX.w; x += 20) {
    for (let y = 0; y <= BOX.h; y += 20) {
      const p = placeCard({ x, y }, CARD, BOX, 12 + 3, [TAG]);
      assert.ok(!covers(p, CARD, { x, y }, 3), JSON.stringify({ x, y, p }));
      assert.ok(p.left >= 8 && p.top >= 8 && p.left + CARD.w <= BOX.w - 8, JSON.stringify({ x, y, p }));
    }
  }
});

test('initPanel avoids the visible scenario tag (measured in the map frame) and the storm handle rects it is given', async (t) => {
  fakeMedia(t, false);
  const { root, card } = cardDom(t);
  // 표지: 지도 틀 안 offset(지도 테두리 1px 포함) → 지도 안쪽 좌표 {590, 10, 200, 30}
  Object.assign(root.querySelector('#s3-map-tag'), { hidden: false, offsetLeft: 591, offsetTop: 11, offsetWidth: 200, offsetHeight: 30 });
  let at = { x: 400, y: 20 };
  let handles = [];
  const panel = initPanel(root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => { throw e; }, () => at, () => {}, () => handles);
  panel.render(PANEL_ARGS);
  await settle();
  assert.deepEqual(inline(card), ['413px', '49px', '459px']);
  // 표지가 숨으면(강우 시나리오 적용 안 함) 비키지 않는다
  root.querySelector('#s3-map-tag').hidden = true;
  panel.reposition();
  assert.deepEqual(inline(card), ['413px', '9px', '459px']);
  // 강우 중심 표지는 그릴 때마다 묻는다(지도 이동 중 follow에서도)
  at = { x: 400, y: 270 };
  handles = [{ x: 500, y: 200, w: 33, h: 49 }];
  panel.reposition({ follow: true });
  assert.deepEqual(inline(card), ['29px', '121px', '459px']);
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

// 최종 검토 A5(12-07): 감춘 카드(zp-away, 투명)는 Tab 순서에서 빠지고(초점이 카드 안에 있을 때만 보이게 남긴다), 강제 색 모드에서도 닫기 ✕가
// 보이고(배경 대신 테두리 선), ⓘ 원의 글자 "i"는 화면 읽기 프로그램이 읽지 않는다(대체 글자 빈 값)
test('main.css: hidden card leaves the tab order, close ✕ survives forced colors, the generated "i" is not read aloud', async () => {
  const { readFileSync } = await import('node:fs');
  const css = readFileSync(new URL('../../web/css/main.css', import.meta.url), 'utf8');
  assert.match(css, /\.zone-panel\.zp-away:not\(:focus-within\) \{ visibility: hidden; \}/);
  assert.match(css, /\.zone-panel\.zp-away, \.zone-panel\.zp-zooming \{ opacity: 0; pointer-events: none; \}/);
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

test('placeCard steps around the floating legend card (bottom left) as a soft obstacle, or keeps the original spot when nothing fits', () => {
  const LEGEND = { x: 10, y: 330, w: 250, h: 200 }; // 지도 800×540 왼쪽 아래 범례 카드
  // 구역 오른쪽 카드(112..472 × 232..532)가 범례에 걸친다 → 범례 위(330 − 8 − 300)로 올린다
  const p = placeCard({ x: 100, y: 400 }, CARD, BOX, 12, [], [LEGEND]);
  assert.deepEqual(p, { left: 112, top: 22 });
  assert.ok(p.top + CARD.h <= LEGEND.y || p.left >= LEGEND.x + LEGEND.w, JSON.stringify(p));
  assert.deepEqual(p, placeCard({ x: 100, y: 400 }, CARD, BOX, 12, [LEGEND])); // 비킬 수 있으면 단단한 장애물과 같은 자리
  // 걸치지 않으면 그대로
  assert.deepEqual(placeCard({ x: 400, y: 120 }, CARD, BOX, 12, [], [LEGEND]), placeCard({ x: 400, y: 120 }, CARD, BOX));
  // 띠 범례(아래 끝 전폭): 카드를 띠 위로
  const STRIP = { x: 10, y: 470, w: 710, h: 44 };
  const q = placeCard({ x: 400, y: 450 }, CARD, BOX, 12, [], [STRIP]);
  assert.ok(q.top + CARD.h <= STRIP.y, JSON.stringify(q));
  // 자리가 없으면 원래 자리(view_panel.js 기존 동작)
  assert.deepEqual(placeCard({ x: 100, y: 400 }, CARD, BOX, 12, [], [{ x: 0, y: 0, w: 800, h: 540 }]), placeCard({ x: 100, y: 400 }, CARD, BOX));
});

// 검토 Important 1: 큰 범례를 비킬 수 없을 때 원래 자리로 돌아가 시나리오 표지를 덮으면 안 된다. 범례는 무른 장애물이라 모든 장애물을 비키는 자리가
// 없으면 범례를 빼고(단단한 장애물 = 표지·강우 중심 표지·로드뷰 작은 창만) 다시 찾는다(Review Focus 3 규칙: 기하가 허락하면 범례를 비킨다).
// 기하는 1536×864 실측(지도 872×538, 카드 369×457, 표지 310×30, 범례 카드 250×287·띠 782×48)
test('placeCard keeps clear of the scenario tag when the legend cannot be avoided (the legend is a soft obstacle)', () => {
  const box = { w: 872, h: 538 };
  const card = { w: 369, h: 457 };
  const TAG = { x: 553, y: 10, w: 310, h: 30 };
  const LEGEND = { x: 10, y: 241, w: 250, h: 287 };
  const STRIP = { x: 10, y: 464, w: 782, h: 48 };
  const hitOf = (q, o) => q.left < o.x + o.w && o.x < q.left + card.w && q.top < o.y + o.h && o.y < q.top + (q.h ?? card.h);
  for (const [pt, legend] of [[{ x: 600, y: 150 }, LEGEND], [{ x: 300, y: 100 }, STRIP], [{ x: 650, y: 300 }, STRIP]]) {
    const tagOnly = placeCard(pt, card, box, 12, [TAG]);
    const soft = placeCard(pt, card, box, 12, [TAG], [legend]);
    assert.deepEqual(soft, tagOnly, JSON.stringify(pt));
    assert.ok(!hitOf(soft, TAG), JSON.stringify({ pt, soft }));
  }
  // 같은 자리에서 범례를 단단한 장애물로 주면(고치기 전) 원래 자리로 돌아가 표지를 덮는다(이 시험이 잡는 경우)
  const hard = placeCard({ x: 600, y: 150 }, card, box, 12, [TAG, LEGEND]);
  assert.deepEqual(hard, { left: 219, top: 8 });
  assert.ok(hitOf(hard, TAG));
  assert.deepEqual(placeCard({ x: 600, y: 150 }, card, box, 12, [TAG], [LEGEND]), { left: 219, top: 48 });
  // 둘 다 비킬 수 있으면 둘 다 비킨다(범례 오른쪽)
  const both = placeCard({ x: 100, y: 400 }, card, box, 12, [TAG], [LEGEND]);
  assert.deepEqual(both, { left: 268, top: 73 });
  assert.ok(!hitOf(both, TAG) && !hitOf(both, LEGEND));
  // 이 지도의 모든 구역 자리(20px 간격)에서 표지를 덮지 않고, 범례를 덮는 것은 표지만 비키는 자리도 범례를 피할 수 없을 때뿐이다
  for (let x = 0; x <= box.w; x += 20) {
    for (let y = 0; y <= box.h; y += 20) {
      const q = placeCard({ x, y }, card, box, 12 + 3, [TAG], [LEGEND]);
      assert.ok(!hitOf(q, TAG) || hitOf(placeCard({ x, y }, card, box, 12 + 3, [TAG]), TAG), JSON.stringify({ x, y, q }));
    }
  }
});

test('initPanel adds the legend card to the obstacles only while it floats over the map (position absolute, not empty)', async (t) => {
  fakeMedia(t, false);
  const { root, card } = cardDom(t);
  let position = 'absolute';
  const had = Object.hasOwn(globalThis, 'getComputedStyle');
  const orig = globalThis.getComputedStyle;
  globalThis.getComputedStyle = (e) => ({ position: e === root.querySelector('#s3-legend') ? position : 'static' });
  t.after(() => { if (had) globalThis.getComputedStyle = orig; else delete globalThis.getComputedStyle; });
  // 범례: 지도 틀 안 offset(지도 테두리 1px 포함) → 지도 안쪽 좌표 {10, 330, 250, 200}
  Object.assign(root.querySelector('#s3-legend'), { offsetLeft: 11, offsetTop: 331, offsetWidth: 250, offsetHeight: 200, children: [fakeElement('p')] });
  const panel = initPanel(root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => { throw e; }, () => ({ x: 100, y: 400 }));
  panel.render(PANEL_ARGS);
  await settle();
  assert.deepEqual(inline(card), ['113px', '23px', '459px']);
  // 지도 아래 카드(legend-below, position static)면 비키지 않는다
  position = 'static';
  panel.reposition();
  assert.deepEqual(inline(card), ['113px', '233px', '459px']);
  // 비어 있는 범례(구를 고르기 전·받기 실패)도 비키지 않는다
  position = 'absolute';
  root.querySelector('#s3-legend').children = [];
  panel.reposition();
  assert.deepEqual(inline(card), ['113px', '233px', '459px']);
});

// 검토 Important 1: 시나리오 표지가 보이고 범례를 비킬 수 없으면 범례는 덮어도 표지는 비킨다(고치기 전에는 원래 자리 top 8로 돌아가 표지를 덮었다)
test('initPanel: with the scenario tag shown and a floating legend that cannot be avoided, the card still clears the tag', async (t) => {
  fakeMedia(t, false);
  const { root, card } = cardDom(t);
  const had = Object.hasOwn(globalThis, 'getComputedStyle');
  const orig = globalThis.getComputedStyle;
  globalThis.getComputedStyle = () => ({ position: 'absolute' });
  t.after(() => { if (had) globalThis.getComputedStyle = orig; else delete globalThis.getComputedStyle; });
  // 표지 {590, 10, 200, 30}, 범례 {10, 200, 780, 330}(지도 안쪽 좌표, 지도 테두리 1px)
  Object.assign(root.querySelector('#s3-map-tag'), { hidden: false, offsetLeft: 591, offsetTop: 11, offsetWidth: 200, offsetHeight: 30 });
  Object.assign(root.querySelector('#s3-legend'), { offsetLeft: 11, offsetTop: 201, offsetWidth: 780, offsetHeight: 330, children: [fakeElement('p')] });
  const panel = initPanel(root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => { throw e; }, () => ({ x: 400, y: 20 }));
  panel.render(PANEL_ARGS);
  await settle();
  // 표지 아래(10 + 30 + 8): 범례와는 겹치지만 표지는 덮지 않는다. 범례를 단단한 장애물로 쓰면 원래 자리 {412, 8}(표지 덮음)
  assert.deepEqual(inline(card), ['413px', '49px', '459px']);
  assert.deepEqual(placeCard({ x: 400, y: 20 }, CARD, BOX, 12, [{ x: 590, y: 10, w: 200, h: 30 }, { x: 10, y: 200, w: 780, h: 330 }]), { left: 412, top: 8 });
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
    () => null, () => {}, () => [], () => { hidden += 1; });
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

// Review Focus 3 규칙(Ruling 26, 검토 Important 1): 자리 우선순위 = 단단한 장애물(시나리오 표지·강우 중심 표지·로드뷰 작은 창) > 범례(무른 장애물).
// 카드는 기하가 허락하면 늘 범례를 비킨다. 작은 창이 열려 있고 범례와 창을 함께 비킬 자리가 없으면 범례는 덮어도 되고 창은 덮지 않는다
// (창까지 피할 수 없으면 원래 자리이고, 그때는 창이 카드 위다: main.css z-index). 이 규칙 때문에 지도를 따로 옮기지 않는다.
// (최종 감사 12-13: placeCard는 그대로다. 그리기 때 단단한 장애물을 비킬 자리가 없을 때만 initPanel이 지도를 가로로 옮긴다 — 맨 아래 panToFit 시험.
// 범례 때문에는 여전히 옮기지 않는다)
// 기하 = 1536×864 실측(지도 872×538, 카드 369×457, 표지 310×30, 범례 카드 250×287) + 작은 창(오른쪽 10·아래 120, 320×200)
test('Review Focus 3 with the roadview window open: hard obstacles (tag, small window) first, the legend whenever geometry allows, legend coverage only when both cannot be avoided', () => {
  const box = { w: 872, h: 538 };
  const card = { w: 369, h: 457 };
  const TAG = { x: 553, y: 10, w: 310, h: 30 };
  const RV = { x: 542, y: 218, w: 320, h: 200 };
  const LEGEND = { x: 10, y: 241, w: 250, h: 287 };
  const hitOf = (q, o) => q.left < o.x + o.w && o.x < q.left + card.w && q.top < o.y + o.h && o.y < q.top + (q.h ?? card.h);
  // 창 왼쪽 가운데 구역: 표지·창·범례를 모두 비킬 자리가 없다 → 범례는 덮고(구역 왼쪽) 창·표지는 비킨다
  const q = placeCard({ x: 450, y: 300 }, card, box, 12, [TAG, RV], [LEGEND]);
  assert.deepEqual(q, { left: 69, top: 71.5 });
  assert.ok(hitOf(q, LEGEND) && !hitOf(q, RV) && !hitOf(q, TAG), JSON.stringify(q));
  // 모든 구역 자리(20px 간격): 창은 단단한 장애물만으로도 피할 수 없을 때만 덮이고, 범례는 셋 다 비킬 자리가 없을 때만 덮인다
  for (let x = 0; x <= box.w; x += 20) {
    for (let y = 0; y <= box.h; y += 20) {
      const pt = { x, y };
      const got = placeCard(pt, card, box, 12 + 3, [TAG, RV], [LEGEND]);
      assert.ok(!hitOf(got, RV) || hitOf(placeCard(pt, card, box, 12 + 3, [TAG, RV]), RV), JSON.stringify({ pt, got }));
      assert.ok(!hitOf(got, TAG) || hitOf(placeCard(pt, card, box, 12 + 3, [TAG, RV]), TAG), JSON.stringify({ pt, got }));
      const all = placeCard(pt, card, box, 12 + 3, [TAG, RV, LEGEND]);
      if (![TAG, RV, LEGEND].some((o) => hitOf(all, o))) assert.ok(!hitOf(got, LEGEND), JSON.stringify({ pt, got }));
    }
  }
});

// Ruling 24 개정: 크게 보기 로드뷰 창은 무른 장애물이다. 무른 장애물은 앞 순서가 우선이라(크게 보기 창 → 범례) 둘을 함께 비킬 수 없으면 범례를 먼저
// 놓고 창을 비킨다. 그래도 안 되면 단단한 장애물만 비키고, 창과 겹치면 창이 카드 위다(main.css)
test('placeCard soft obstacles in order: the enlarged roadview window is kept before the legend', () => {
  const BIG = { x: 390, y: 150, w: 400, h: 270 }; // 지도 800×540의 50%(오른쪽 10, 아래 120)
  const LEGEND = { x: 10, y: 330, w: 250, h: 200 };
  const hit = (p, o) => p.left < o.x + o.w && o.x < p.left + CARD.w && p.top < o.y + o.h && o.y < p.top + (p.h ?? CARD.h);
  // 창 바로 왼쪽 아래 구역: 오른쪽은 창, 왼쪽은 범례. 둘 다 비킬 자리는 없고 창만 비키는 자리(구역 왼쪽)는 있다 → 범례를 덮고 창을 비킨다
  const p = placeCard({ x: 380, y: 400 }, CARD, BOX, 12, [], [BIG, LEGEND]);
  assert.deepEqual(p, { left: 8, top: 232 });
  assert.ok(!hit(p, BIG) && hit(p, LEGEND));
  // 둘 다 비킬 수 있으면 둘 다 비킨다
  const q = placeCard({ x: 380, y: 100 }, CARD, BOX, 12, [], [BIG, LEGEND]);
  assert.ok(!hit(q, BIG) && !hit(q, LEGEND), JSON.stringify(q));
  // 무른 장애물이 하나면 고치기 전과 같다(범례만)
  assert.deepEqual(placeCard({ x: 100, y: 400 }, CARD, BOX, 12, [], [LEGEND]), { left: 112, top: 22 });
});

// obstaclesOf가 주는 사각형 중 soft: true(크게 보기 로드뷰 창)는 무른 장애물로, 나머지(강우 중심 표지·작은 로드뷰 창)는 단단한 장애물로 쓴다
test('initPanel: obstaclesOf rects flagged soft are soft obstacles (the enlarged roadview window), the rest stay hard', async (t) => {
  fakeMedia(t, false);
  const { root, card } = cardDom(t);
  const HANDLE = { x: 500, y: 200, w: 33, h: 49 };
  let extra = [HANDLE, { x: 0, y: 0, w: 800, h: 540, soft: true }];
  const panel = initPanel(root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => { throw e; }, () => ({ x: 400, y: 270 }), () => {}, () => extra);
  panel.render(PANEL_ARGS);
  await settle();
  // 지도 전체를 덮는 무른 장애물은 비킬 수 없어 빼고, 단단한 강우 중심 표지는 비킨다(구역 왼쪽 {28, 120}, 지도 테두리 1px)
  assert.deepEqual(inline(card), ['29px', '121px', '459px']);
  // 같은 사각형이 단단하면 비킬 자리가 없어 원래 자리
  extra = [HANDLE, { x: 0, y: 0, w: 800, h: 540 }];
  panel.reposition();
  assert.deepEqual(inline(card), ['413px', '121px', '459px']);
});

// Task 7 발견(Ruling 33, Review Focus 3 우선): 작은 로드뷰 창(단단한 장애물) 때문에 카드가 범례(무른 장애물)를 덮던 자리에서 ✕로 창을 닫으면
// 카드를 다시 두어 범례를 비킨다(카드는 열린 채, 초점 동작 그대로). 실제 initPanel + initRoadview를 잇는다(view_scenario와 같은 연결)
test('Task 7: the small roadview window forces the card onto the legend; ✕ closes the window and re-places the open card off the legend', async (t) => {
  fakeMedia(t, false);
  const { root, card } = cardDom(t);
  const had = Object.hasOwn(globalThis, 'getComputedStyle');
  const orig = globalThis.getComputedStyle;
  globalThis.getComputedStyle = (e) => ({ position: e === root.querySelector('#s3-legend') ? 'absolute' : 'static' });
  t.after(() => { if (had) globalThis.getComputedStyle = orig; else delete globalThis.getComputedStyle; });
  // 범례 {10, 330, 250, 200}(지도 안쪽 좌표, 지도 테두리 1px), 로드뷰 작은 창 {470, 220, 320, 200}(오른쪽 10·아래 120)
  Object.assign(root.querySelector('#s3-legend'), { offsetLeft: 11, offsetTop: 331, offsetWidth: 250, offsetHeight: 200, children: [fakeElement('p')] });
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
  Object.assign(box, { offsetLeft: 470, offsetTop: 220, offsetWidth: 320, offsetHeight: 200 });
  const at = { x: 400, y: 400 }; // 창 왼쪽 아래 구역
  let focused = 0;
  let panel = null;
  const rv = initRoadview(box, { anchorOf: () => at, onLayout: () => panel?.reposition(), onClosed: () => { focused += 1; } });
  panel = initPanel(root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => { throw e; }, () => at, () => {}, () => rv.obstacles(),
    () => rv.sync(null));
  rv.sync(CELL);
  panel.render(PANEL_ARGS);
  await settle();
  // 창이 열려 있으면 구역 오른쪽은 창, 범례와 창을 함께 비킬 자리가 없어 범례를 덮는다(구역 왼쪽 {28, 232}, Ruling 26)
  assert.deepEqual(inline(card), ['29px', '233px', '459px']);
  parts['.rv-close'].click();
  assert.equal(box.hidden, true);
  assert.equal(card.hidden, false); // 카드는 열린 채
  assert.equal(focused, 1); // 초점 동작 그대로(카드 제목으로)
  // 창이 빠졌으니 다시 두어 범례를 비킨다(구역 오른쪽 {412, 232}: 범례 x 10–260과 겹치지 않음). 고치기 전: ['29px', '233px', …] 그대로
  assert.deepEqual(inline(card), ['413px', '233px', '459px']);
});

// 로드뷰 미니 창(Task 5b): 지도 오른쪽 아래 작은 창(320×200, 확대·축소 단추 위)은 단단한 장애물이다. 구역 옆·장애물 옆 자리가 모두
// 막히면 구역 아래·위(구역 가로 가운데)도 찾는다. 고치기 전에는 원래 자리로 돌아가 창을 덮었다
test('placeCard with the small roadview window as an obstacle: below or above the zone when the sides are blocked', () => {
  const RV = { x: 470, y: 220, w: 320, h: 200 };
  const hit = (p) => p.left < RV.x + RV.w && RV.x < p.left + CARD.w && p.top < RV.y + RV.h && RV.y < p.top + (p.h ?? CARD.h);
  // 왼쪽 위 구역(반 폭 3): 오른쪽 카드(115..475)가 창에 5px 걸치고, 창 왼쪽 자리는 구역을 덮는다 → 구역 아래
  assert.ok(hit(placeCard({ x: 100, y: 100 }, CARD, BOX, 15)));
  assert.deepEqual(placeCard({ x: 100, y: 100 }, CARD, BOX, 15, [RV]), { left: 8, top: 115 });
  // 왼쪽 아래 구역: 아래 자리가 없어 구역 위
  assert.deepEqual(placeCard({ x: 200, y: 450 }, CARD, BOX, 15, [RV]), { left: 20, top: 135 });
  // 구역 왼쪽이 비면 그 자리(기존 차례 그대로)
  assert.deepEqual(placeCard({ x: 400, y: 270 }, CARD, BOX, 15, [RV]), { left: 25, top: 120 });
  // 새 자리도 지도 안·구역 밖이다
  for (let x = 0; x <= BOX.w; x += 20) {
    for (let y = 0; y <= BOX.h; y += 20) {
      const p = placeCard({ x, y }, CARD, BOX, 15, [RV]);
      assert.ok(!covers(p, CARD, { x, y }, 3), JSON.stringify({ x, y, p }));
    }
  }
});

test('main.css: color basis colors (raise #2171b5, lower --vw-gray-60), radar text 12px or more; index.html carries no why markers', async () => {
  const { readFileSync } = await import('node:fs');
  const css = readFileSync(new URL('../../web/css/main.css', import.meta.url), 'utf8');
  assert.match(css, /\.zp-why-bar\.zp-why-up \{ fill: #2171b5; \}/);
  assert.match(css, /\.zp-why-bar\.zp-why-down \{ fill: var\(--vw-gray-60\); \}/);
  assert.match(css, /\.zp-why-spider text \{[^}]*font-size: 12px;/);
  assert.match(css, /\.zp-row\.zp-why \{ grid-template-columns: minmax\(0, 1fr\); \}/); // 전폭 행
  // 카드 계산 전 기본 최대 높이 = view_panel CARD_MAX_H(지도 높이의 85%, 1536×864에서 색 근거 행이 카드 첫 화면에 들게)
  assert.match(css, /width: clamp\(280px, 24vw, 400px\); max-width: calc\(100% - 16px\); max-height: 85%;/);
  const html = readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8');
  for (const m of ['data-why-row', 'data-why-view', 'data-why-rain']) assert.ok(!html.includes(m), m); // smoke가 세는 표지는 그릴 때만
});

// 최종 감사(12-13) layout-1: 카드가 로드뷰 작은 창(단단한 장애물)을 비킬 자리가 없으면 그리기 때 지도를 가로로 옮긴다(panToFit).
// placeCard는 그대로다(위 Review Focus 3·Task 5b 시험). 비킬 자리가 있으면 옮기지 않고, 범례(무른 장애물) 아래로는 구역을 옮기지 않는다
// 1536×864 실측: 지도 883×540, 카드 369×457, 로드뷰 작은 창 (552, 220, 320, 200), 칸 반 폭 5 → gap 17
const FIT_BOX = { w: 883, h: 540 };
const FIT_CARD = { w: 369, h: 457 };
const FIT_RV = { x: 552, y: 220, w: 320, h: 200 };
const FIT_GAP = 17;
const fitHits = (p, o) => p.left < o.x + o.w && o.x < p.left + FIT_CARD.w && p.top < o.y + o.h && o.y < p.top + (p.h ?? FIT_CARD.h);

test('panToFit: null when the card already clears the hard obstacles, without a zone point or without hard obstacles', () => {
  assert.equal(panToFit({ x: 100, y: 270 }, FIT_CARD, FIT_BOX, FIT_GAP, [FIT_RV]), null);
  assert.equal(panToFit({ x: 450, y: 270 }, FIT_CARD, FIT_BOX, FIT_GAP, [FIT_RV]), null); // 카드가 구역 왼쪽
  assert.equal(panToFit(null, FIT_CARD, FIT_BOX, FIT_GAP, [FIT_RV]), null);
  assert.equal(panToFit({ x: 300, y: 270 }, FIT_CARD, FIT_BOX, FIT_GAP, []), null);
});

test('panToFit: a zone in the blocked band moves the shorter way, and the card then clears the window', () => {
  for (const x of [180, 200, 250, 276, 300, 350, 388]) {
    const pt = { x, y: 270 };
    assert.ok(fitHits(placeCard(pt, FIT_CARD, FIT_BOX, FIT_GAP, [FIT_RV]), FIT_RV), `blocked at ${x}`);
    const d = panToFit(pt, FIT_CARD, FIT_BOX, FIT_GAP, [FIT_RV]);
    assert.ok(d && d.dy === 0 && Number.isInteger(d.dx) && d.dx !== 0, `pan at ${x}`);
    assert.ok(Math.abs(d.dx) <= 119, `short pan at ${x}: ${d.dx}`);
    assert.ok(!fitHits(placeCard({ x: x - d.dx, y: 270 }, FIT_CARD, FIT_BOX, FIT_GAP, [FIT_RV]), FIT_RV), `clear after pan at ${x}`);
  }
  assert.deepEqual(panToFit({ x: 200, y: 270 }, FIT_CARD, FIT_BOX, FIT_GAP, [FIT_RV]), { dx: 42, dy: 0 }); // 왼쪽으로: 구역 158
  assert.deepEqual(panToFit({ x: 350, y: 270 }, FIT_CARD, FIT_BOX, FIT_GAP, [FIT_RV]), { dx: -44, dy: 0 }); // 오른쪽으로: 구역 394
});

test('panToFit: never moves the zone under the floating legend, and gives up beyond a third of the map width', () => {
  const legend = { x: 10, y: 243, w: 250, h: 287 };
  const d = panToFit({ x: 200, y: 400 }, FIT_CARD, FIT_BOX, FIT_GAP, [FIT_RV], [legend]);
  assert.deepEqual(d, { dx: -194, dy: 0 }); // 왼쪽 자리(158)는 범례 아래라 오른쪽 자리(394)로
  assert.equal(panToFit({ x: 200, y: 400 }, FIT_CARD, { w: 500, h: 540 }, FIT_GAP, [{ x: 170, y: 220, w: 320, h: 200 }], []), null); // 좁은 지도: 자리 없음
});

// 연결(initPanel): 그리기(render)에서만, 비킬 자리가 없을 때만 지도를 옮긴다. 비킬 수 있으면 옮기지 않고, 지도 이동 끝·이동 중 다시 두기
// (reposition)에서는 겹친 채라도 옮기지 않는다(그때는 창이 카드 위, main.css z-index). 카드 inline 자리 = 지도 테두리 1 + placeCard
test('initPanel pans the map sideways only on a draw where the card cannot clear the small roadview window', async (t) => {
  fakeMedia(t, false);
  const open = (at0) => {
    const dom = cardDom(t);
    Object.assign(dom.root.querySelector('#map'), { clientWidth: FIT_BOX.w, clientHeight: FIT_BOX.h });
    Object.assign(dom.card, { offsetWidth: FIT_CARD.w, offsetHeight: FIT_CARD.h });
    const s = { at: at0, pans: [] };
    const panMap = (dx, dy) => { s.pans.push([dx, dy]); s.at = { ...s.at, x: s.at.x - dx, y: s.at.y - dy }; };
    s.panel = initPanel(dom.root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => { throw e; }, () => s.at, panMap, () => [FIT_RV]);
    s.card = dom.card;
    return s;
  };
  // 막힌 띠의 구역(x 200, 반 폭 5): 구역을 왼쪽으로 42px 옮겨(구역 158) 카드 = 구역 오른쪽·창 왼쪽(175..544)
  const blocked = open({ x: 200, y: 270, r: 5 });
  blocked.panel.render(PANEL_ARGS);
  await settle();
  assert.deepEqual(blocked.pans, [[42, 0]]);
  assert.deepEqual(inline(blocked.card), ['176px', '43px', '459px']);
  assert.ok(!fitHits(placeCard(blocked.at, FIT_CARD, FIT_BOX, FIT_GAP, [FIT_RV]), FIT_RV));
  // 다시 두기(reposition)는 옮기지 않는다: 지도를 끌어 구역이 막힌 띠로 돌아오면 원래 자리(창과 겹침)에 둔다
  blocked.at = { x: 200, y: 270, r: 5 };
  blocked.panel.reposition();
  blocked.panel.reposition({ follow: true });
  assert.deepEqual(blocked.pans, [[42, 0]]);
  assert.deepEqual(inline(blocked.card), ['218px', '43px', '459px']);
  assert.ok(fitHits(placeCard(blocked.at, FIT_CARD, FIT_BOX, FIT_GAP, [FIT_RV]), FIT_RV));
  // 비킬 자리가 있는 구역(x 100): 옮기지 않는다
  const clear = open({ x: 100, y: 270, r: 5 });
  clear.panel.render(PANEL_ARGS);
  await settle();
  assert.deepEqual(clear.pans, []);
  assert.deepEqual(inline(clear.card), ['118px', '43px', '459px']);
});