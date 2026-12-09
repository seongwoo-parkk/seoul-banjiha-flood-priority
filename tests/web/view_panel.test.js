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
  panelModel, PANEL_BASIS, INFO_FAIL, NO_TIER_NOTICE, LABELS, SUB_LABELS, PANEL_BUTTONS, PLACE_TAGS, initPanel, placeCard,
} from '../../web/js/view_panel.js';
import { fakeDom, fakeMedia, settle } from './fake_dom.js';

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
const allText = (m) => [m.title, ...m.place.map(([k, t]) => `${PLACE_TAGS[k]} ${t}`), ...m.rows.flatMap(([label, v]) => [label, ...[v].flat()]),
  ...m.checks, m.basis, m.report ?? '', m.notice ?? ''];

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

test('initPanel on a wide screen: the card sits next to the zone (inline left, top, max height 70% of the map) and follows map moves', async (t) => {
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
  assert.deepEqual(inline(card), ['413px', '121px', '378px']);
  // 지도를 옮기면(moveend·zoomend) reposition이 구역 자리를 다시 읽는다: 오른쪽 끝 → 구역 왼쪽, 아래 끝 → box.h − card.h − 8
  at = { x: 700, y: 530 };
  panel.reposition();
  assert.deepEqual(inline(card), ['329px', '233px', '378px']);
  // 구역 자리를 모르면 오른쪽 위
  at = null;
  panel.reposition();
  assert.deepEqual(inline(card), ['433px', '9px', '378px']);
  // 좁은 화면으로 바뀌면 inline 자리·높이를 비우고(main.css 아래 시트), 넓은 화면으로 돌아오면 다시 둔다
  media.matches = true;
  panel.reposition();
  assert.deepEqual(inline(card), ['', '', '']);
  media.matches = false;
  panel.reposition();
  assert.deepEqual(inline(card), ['433px', '9px', '378px']);
  // 닫힌 카드는 옮기지 않는다
  panel.clear();
  at = { x: 400, y: 270 };
  panel.reposition();
  assert.deepEqual(inline(card), ['433px', '9px', '378px']);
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
  assert.deepEqual(inline(card), ['413px', `${1 + 540 - 18 - 300 - 8}px`, '378px']);
  at = { x: 100, y: 530 }; // 112..472: 출처란 왼쪽이라 지도 아래 끝까지
  panel.reposition();
  assert.deepEqual(inline(card), ['113px', `${1 + 540 - 300 - 8}px`, '378px']);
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
  assert.deepEqual(inline(card), ['413px', '121px', '378px']);
  card.offsetHeight = 100; // 이동 중에는 재지 않는다: 앞서 잰 높이 300으로 둔다
  at = { x: 300, y: 300 };
  panel.reposition({ follow: true });
  assert.deepEqual(inline(card), ['313px', '151px', '378px']);
  // 구역이 지도 밖: 감추고 자리는 그대로
  at = { x: -40, y: 300 };
  panel.reposition({ follow: true });
  assert.equal(card.classList.contains('zp-away'), true);
  assert.equal(card.hidden, false);
  assert.deepEqual(inline(card), ['313px', '151px', '378px']);
  // 돌아오면 다시 보인다
  at = { x: 100, y: 300 };
  panel.reposition({ follow: true });
  assert.equal(card.classList.contains('zp-away'), false);
  assert.deepEqual(inline(card), ['113px', '151px', '378px']);
  // 확대·축소 애니메이션 동안 감추고, 다음 이동(follow)·이동 끝(reposition)에서 다시 보인다
  panel.reposition({ zooming: true });
  assert.equal(card.classList.contains('zp-zooming'), true);
  panel.reposition({ follow: true });
  assert.equal(card.classList.contains('zp-zooming'), false);
  // 이동 끝(reposition())은 다시 잰다: 높이 100 → top = 300 − 50 + 1
  panel.reposition();
  assert.deepEqual(inline(card), ['113px', '251px', '378px']);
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
  assert.deepEqual(inline(card), ['413px', '121px', '378px']);
  // 지도를 옮기지 못해도(panMap 없음) 감춘 채 열지 않는다: 가장자리에 둔다
  const still = cardDom(t);
  initPanel(still.root, panelCtx(async () => ({ [CELL.id]: INFO })), () => {}, (e) => { throw e; }, () => ({ x: 1200, y: -100 })).render(PANEL_ARGS);
  await settle();
  assert.equal(still.card.classList.contains('zp-away'), false);
  assert.deepEqual(inline(still.card), ['433px', '9px', '378px']);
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
  assert.deepEqual(inline(card), ['413px', '49px', '378px']);
  // 표지가 숨으면(강우 시나리오 적용 안 함) 비키지 않는다
  root.querySelector('#s3-map-tag').hidden = true;
  panel.reposition();
  assert.deepEqual(inline(card), ['413px', '9px', '378px']);
  // 강우 중심 표지는 그릴 때마다 묻는다(지도 이동 중 follow에서도)
  at = { x: 400, y: 270 };
  handles = [{ x: 500, y: 200, w: 33, h: 49 }];
  panel.reposition({ follow: true });
  assert.deepEqual(inline(card), ['29px', '121px', '378px']);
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