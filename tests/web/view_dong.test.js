// 화면 ④ 동별 현황 순수 도우미(view_dong.js) 시험(F15에서 제자리 개편).
// 동의 단계별 구역 수·점검 범위 안 반지하 주택 수(③과 같은 구 단위 단계 = tiers.tierCountsByDong의 그 동 줄), 구역 목록(범위 안,
// 구 내 순위순, cell_info 구역명 또는 "{행정동} 일원"), 주민 구성 배지, 기록 가림 표기, ③ 구역 상세로 가는 해시, 고정 문구·금지어,
// smoke 기대 수를 내는 count.mjs의 dongtop·dongitems를 본다. 옛 위험도·점유율·입지 민감도 도우미는 빠졌다(F15).
// DOM·Leaflet은 쓰지 않는다(모듈을 불러오기만 해도 L을 참조하지 않는다).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cellIdx } from '../../web/js/scenario.js';
import { rankCells, assignTiers, tierCountsByDong, inScope } from '../../web/js/tiers.js';
import { parseHash } from '../../web/js/state.js';
import { NO_RANK_NOTICE, resolveRain, tierModel, scenarioTag, inspectionNotices } from '../../web/js/view_scenario.js';
import { ForecastError } from '../../web/js/forecast.js';
import { zoneItemText } from '../../web/js/view_list.js';
import * as dongModule from '../../web/js/view_dong.js';
import {
  dongCardModel, recordRows, createLatest, CARD_TEXT, BLOCK_TITLES, tierCountText, scopeP4Text, scopeCaption, mapCountText, zoneHref,
} from '../../web/js/view_dong.js';

const LV = Array.from({ length: 23 }, (_, k) => 10 + 5 * k);
const ramp = (s) => LV.map((r) => s * (1 + r / 10)); // 강우가 오르면 커지는 idx
const A = '1138000001';
const B = '1138000002';
const C = '1138000003';
const OTHER_GU = '1141000001'; // 다른 구의 공개 동: 은평구 구역 파일에는 칸이 없다
const DONGS = new Map([
  [A, { adm_cd2: A, gu_cd: '11380', dong: '가동', n_p4: 100, top_p65: true, top_pbasic: false }],
  [B, { adm_cd2: B, gu_cd: '11380', dong: '나동', n_p4: 300, top_p65: false, top_pbasic: true }],
  [C, { adm_cd2: C, gu_cd: '11380', dong: '다동', n_p4: 200, top_p65: false, top_pbasic: false }],
  [OTHER_GU, { adm_cd2: OTHER_GU, gu_cd: '11410', dong: '라동', n_p4: 200, top_p65: true, top_pbasic: true }],
]);
const GU_NAME = { 11380: '은평구', 11410: '서대문구' };
const RECORDS = {
  waves: [2020, 2022, 2023, 2024, 2025],
  dong: {
    [A]: { 2020: 0, 2022: '1–4', 2023: 0, 2024: 0, 2025: 30 },
    [B]: { 2020: 0, 2022: '1–4', 2023: '가림', 2024: 0, 2025: 22 },
  },
};

// 강우 시나리오 적용 안 함(60mm 단계)·p2025 순서의 [동, 반지하 주택 수]. 합 105. 단계(누적 기준): 1–3위 최우선, 4–5위 우선,
// 6–7위 차순위, 8–11위 그 외(view_list.test.js와 같은 꼴). p2022 순서는 거꾸로다
const SPEC = [[A, 3], [B, 1], [A, 2], [B, 4], [A, 5], [B, 3], [B, 10], [A, 20], [B, 30], [A, 22], [C, 5]];
const RANKED = SPEC.map(([dong, n_p4], k) => ({
  id: `${900000 + 100 * k}_1900000`, dong, n_p4, ll: [37.6, 126.9 + 0.001 * k],
  idx: ramp(SPEC.length - k), preset_idx: { p2022: k + 1, p2025: SPEC.length - k }, rain: { p2022: 50, p2025: 60 + 3 * k },
}));
const CELLS = [...RANKED].reverse(); // 입력 순서는 순위와 다르다
const id = (rank) => RANKED[rank - 1].id;
const INFO = {
  [id(1)]: { road: '통일로85길', bjd: '갈현동', units: 40 },
  // 3위 칸은 cell_info에 항목이 없다
  [id(5)]: { road: null, bjd: '불광동', units: 20 },
};
const NONE = { kind: 'none' };
const P2025 = { kind: 'preset', id: 'p2025' };
const RAINS = [NONE, P2025, { kind: 'preset', id: 'p2022' }, { kind: 'storm', center: [37.6, 126.905], peakMm: 90, radiusKm: 3 }];
const DATA = { dongs: DONGS, records: RECORDS, guName: (cd) => GU_NAME[cd], cells: CELLS, info: INFO, levels: LV };

// 담당자 탭 금지어(Global Constraints). 예외는 고정 문구 "침수 확률 아님"뿐이다
const BANNED = /점수|구 평균|서울 평균|배수|위험도|상대 위험|확률|모형값|조건 유사도|영향도|평균의 [\d.]+배/;
const banned = (t) => BANNED.test(t.replaceAll('침수 확률 아님', ''));

test('dongCardModel tier counts equal the tierCountsByDong row', () => {
  for (const rain of RAINS) {
    // ③(F12)과 같은 계산: 구 안 모든 칸을 cellIdx로 줄 세워 누적 반지하 주택 비율로 단계를 매긴다
    const tiers = assignTiers(rankCells(CELLS, (c) => cellIdx(c, rain, LV)));
    for (const pct of [5, 10, 20]) {
      const rows = tierCountsByDong(CELLS, tiers, pct);
      for (const code of [A, B, C]) {
        const m = dongCardModel(DATA, code, rain, pct);
        const row = rows.find((r) => r.dong === code);
        const tag = `${rain.kind}${rain.id ?? ''} ${pct} ${code}`;
        assert.deepEqual(m.tierCounts, { t1: row.t1, t2: row.t2, t3: row.t3 }, tag);
        assert.equal(m.scopeP4, row.p4, tag);
        assert.equal(m.items.length, row.cells, tag);
        assert.deepEqual([...m.tiers], [...tiers], tag); // 단계는 그 동이 아니라 구 전체 칸으로 매긴다
        assert.equal(m.notice, null, tag);
      }
    }
  }
  // 직접 계산(적용 안 함, 우선까지): 가동은 1·3위 최우선, 5위 우선 → 2·1·0, 범위 안 3 + 2 + 5 = 10곳
  const a = dongCardModel(DATA, A, NONE, 10);
  assert.deepEqual(a.tierCounts, { t1: 2, t2: 1, t3: 0 });
  assert.equal(a.scopeP4, 10);
  // 나동: 2위 최우선, 4위 우선, 6·7위 차순위. 차순위까지면 범위 안 1 + 4 + 3 + 10 = 18곳
  const b = dongCardModel(DATA, B, NONE, 20);
  assert.deepEqual(b.tierCounts, { t1: 1, t2: 1, t3: 2 });
  assert.equal(b.scopeP4, 18);
  assert.deepEqual(dongCardModel(DATA, B, NONE, 5).tierCounts, { t1: 1, t2: 1, t3: 2 }); // 단계별 수는 점검 범위와 무관
  assert.equal(dongCardModel(DATA, B, NONE, 5).scopeP4, 1);
});

test('dongCardModel: title, centre, badges, records, zone items by rank with zone titles', () => {
  const m = dongCardModel(DATA, A, NONE, 10);
  assert.equal(m.title, '가동 (은평구)');
  assert.equal(m.centre, '가동 주민센터');
  assert.deepEqual(m.badges, ['고령 인구 비율 높음']);
  assert.deepEqual(dongCardModel(DATA, B, NONE, 10).badges, ['기초수급 비율 높음']);
  assert.deepEqual(dongCardModel(DATA, C, NONE, 10).badges, []);
  assert.deepEqual(m.records.map((r) => [r.wave, r.text]), [[2020, '0건'], [2022, '1–4건'], [2023, '0건'], [2024, '0건'], [2025, '30건']]);
  assert.deepEqual(m.items, [
    { id: id(1), title: '통일로85길 일원 (갈현동)', tierLabel: '최우선', rank: 1, n_p4: 3 },
    { id: id(3), title: '가동 일원', tierLabel: '최우선', rank: 3, n_p4: 2 }, // cell_info 항목 없음 → 행정동 이름
    { id: id(5), title: '불광동 일원', tierLabel: '우선', rank: 5, n_p4: 5 }]);
  // cell_info를 받지 못하면(null) 모든 구역명이 "{행정동} 일원"
  assert.deepEqual(dongCardModel({ ...DATA, info: null }, A, NONE, 10).items.map((it) => it.title), ['가동 일원', '가동 일원', '가동 일원']);
  // p2022는 순서가 거꾸로: 다동(11위 → 1위) 혼자 최우선 앞자리
  assert.deepEqual(dongCardModel(DATA, C, { kind: 'preset', id: 'p2022' }, 5).items.map((it) => [it.id, it.rank]), [[id(11), 1]]);
  assert.throws(() => dongCardModel(DATA, '1114052000', NONE, 10), RangeError);
});

test('dongCardModel: a dong without cells and a render whose values are not computed show zero and no items', () => {
  const o = dongCardModel(DATA, OTHER_GU, NONE, 20);
  assert.deepEqual([o.tierCounts, o.scopeP4, o.items], [{ t1: 0, t2: 0, t3: 0 }, 0, []]);
  assert.equal(o.title, '라동 (서대문구)');
  const empty = dongCardModel({ ...DATA, cells: [] }, A, NONE, 10); // 칸 파일을 받기 전 머리·배지·기록만 그릴 때
  assert.deepEqual([empty.tierCounts, empty.scopeP4, empty.items, empty.notice], [{ t1: 0, t2: 0, t3: 0 }, 0, [], null]);
  const idxNaN = [...RANKED[3].idx];
  idxNaN[10] = NaN; // 60mm 단계
  const bad = CELLS.map((c) => (c.id === id(4) ? { ...c, idx: idxNaN } : c));
  const n = dongCardModel({ ...DATA, cells: bad }, A, NONE, 20);
  assert.equal(n.tiers, null);
  assert.equal(n.notice, NO_RANK_NOTICE); // ③과 같은 안내 한 줄
  assert.deepEqual([n.tierCounts, n.scopeP4, n.items], [{ t1: 0, t2: 0, t3: 0 }, 0, []]);
});

test('dong text lines: tier counts and in-scope 반지하 주택', () => {
  assert.equal(tierCountText({ t1: 2, t2: 1, t3: 0 }), '최우선 2 · 우선 1 · 차순위 0개 구역');
  assert.equal(scopeP4Text(10), '선택한 점검 범위의 반지하 주택 10곳(필지 기준)');
  assert.equal(scopeP4Text(1234), '선택한 점검 범위의 반지하 주택 1,234곳(필지 기준)');
  assert.deepEqual([5, 10, 20].map(scopeCaption), ['점검 범위: 최우선까지', '점검 범위: 우선까지', '점검 범위: 차순위까지']);
  assert.equal(mapCountText(3, 42), '점검 범위 안 3개 구역 · 표시한 구역 42개');
  assert.deepEqual(BLOCK_TITLES, { target: '점검 대상', residents: '주민 구성 (동 전체 기준)', records: '과거 침수 기록', zones: '구역 목록' });
});

test('zoneHref: a zone item opens the zone detail on the inspection screen, keeping rain, budget, view and dong', () => {
  const state = { section: 's4', gu: '11380', rain: P2025, budget: 0.1, dong: A, cell: null, view: 'rain' };
  assert.equal(zoneHref(state, '11380', '945900_1954300'), '#s3/gu=11380/rain=p2025/budget=10/dong=1138000001/cell=945900_1954300/view=rain');
  // 구는 그 동의 구로 맞춘다(구역 상세는 고른 구의 구역에서만 열린다)
  assert.equal(zoneHref({ ...state, gu: '11410', rain: NONE, budget: 0.05, view: 'risk_gu' }, '11380', '945900_1954300'),
    '#s3/gu=11380/rain=none/budget=5/dong=1138000001/cell=945900_1954300/view=risk_gu');
  const meta = { gu: [{ gu_cd: '11380' }], presets: [{ id: 'p2025' }], levels: LV };
  const back = parseHash(zoneHref(state, '11380', '945900_1954300'), meta);
  assert.deepEqual(back, { ...state, section: 's3', cell: '945900_1954300' });
});

test('no forbidden words in dong strings', () => {
  const strings = [...Object.values(CARD_TEXT), ...Object.values(BLOCK_TITLES), mapCountText(3, 42), ...[5, 10, 20].map(scopeCaption)];
  for (const rain of RAINS) {
    for (const pct of [5, 10, 20]) {
      for (const code of [A, B, C, OTHER_GU]) {
        const m = dongCardModel(DATA, code, rain, pct);
        strings.push(m.title, m.centre, ...m.badges, ...m.records.map((r) => r.text), tierCountText(m.tierCounts), scopeP4Text(m.scopeP4),
          ...m.items.flatMap((it) => [it.title, it.tierLabel, zoneItemText(it)]));
      }
    }
  }
  for (const t of strings) {
    assert.equal(typeof t, 'string');
    assert.ok(!banned(t), t);
    assert.doesNotMatch(t, /예상|p̂|P_ref|NaN|undefined|Infinity|null/, t);
  }
  assert.ok(banned('구 평균의 1.9배') && banned('위험도') && !banned('참고자료 · 침수 확률 아님')); // 검사 자체
});

test('removed: risk share, Seoul FLQ, rain names and the rain-none shim are no longer exported', () => {
  for (const name of ['riskShare', 'seoulRelative60', 'cardRain', 'rainName', 'PRESET_NAMES', 'legendRowsRisk', 'cellTipText', 'cellCountText',
    'scenarioLabel', 'rankText', 'fmtPct']) assert.ok(!(name in dongModule), name);
  const src = readFileSync(new URL('../../web/js/view_dong.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /강우 미적용\(모든 구 시간당/);
  const main = readFileSync(new URL('../../web/js/main.js', import.meta.url), 'utf8');
  assert.doesNotMatch(main, /session|cardRain/);
});

test('recordRows: the contract value "가림" shows as "비공개"; masked values never show an integer 1–4', () => {
  assert.deepEqual(recordRows(RECORDS, B).map((r) => [r.wave, r.text]),
    [[2020, '0건'], [2022, '1–4건'], [2023, '비공개'], [2024, '0건'], [2025, '22건']]);
  const bad = { waves: [2020, 2022, 2023, 2024, 2025], dong: { 1: { 2020: 1, 2022: 4, 2023: '3', 2024: '1-4', 2025: 5 } } };
  assert.deepEqual(recordRows(bad, '1').map((r) => r.text), ['비공개', '비공개', '비공개', '비공개', '5건']); // 계약 밖 값도 비공개 쪽으로
  assert.deepEqual(recordRows(RECORDS, C).map((r) => r.text), ['비공개', '비공개', '비공개', '비공개', '비공개']); // 기록이 없으면 비공개 쪽으로
  for (const r of [...recordRows(RECORDS, A), ...recordRows(RECORDS, B), ...recordRows(bad, '1')]) {
    assert.doesNotMatch(r.text, /^[1-4]건$/);
    assert.doesNotMatch(r.text, /가림/); // 계약 값은 화면에 그대로 나오지 않는다
  }
});

// 최종 검토 A3(12-07): records.json을 받지 못하면(data.loadCore → null) 기록 줄 대신 null을 돌려주고, 카드는 과거 침수 기록 칸에
// 안내 한 문장(CARD_TEXT.noRecords, 합니다체)만 보인다(빈 표나 '비공개' 다섯 칸으로 보이지 않게). 나머지 카드 내용은 그대로다
test('recordRows and dongCardModel give null records when records.json is missing; the card text says so', () => {
  for (const r of [null, undefined]) assert.equal(recordRows(r, A), null);
  const m = dongCardModel({ ...DATA, records: null }, A, NONE, 10);
  assert.equal(m.records, null);
  assert.deepEqual(m.tierCounts, dongCardModel(DATA, A, NONE, 10).tierCounts);
  assert.equal(CARD_TEXT.noRecords, '과거 침수 기록 자료를 불러오지 못했습니다.');
  // 있는 자료는 전과 같다(기록이 없는 동은 비공개 쪽)
  assert.equal(recordRows(RECORDS, C).length, 5);
  // 카드는 records가 null일 때 안내 줄을 그린다(주석을 뺀 소스)
  const src = readFileSync(new URL('../../web/js/view_dong.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
  assert.match(src, /m\.records === null[\s\S]{0,200}CARD_TEXT\.noRecords/);
});

// 최종 검토 A4(12-07): 구역 파일 받기 실패 때 앞선 동의 범례 카드를 남기지 않는다(주석을 뺀 소스: catch 안에서 범례를 숨긴다)
test('a failed cell load hides the legend card of the previous dong', () => {
  const src = readFileSync(new URL('../../web/js/view_dong.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
  const katch = src.slice(src.indexOf('} catch (e) {', src.indexOf('async function paint')));
  assert.match(katch.slice(0, katch.indexOf('return;')), /legend\.hidden = true/);
});

// 예보 Task 5: ④도 ③과 같은 강우 해석(view_scenario.resolveRain)을 쓴다. fx60 해시로 연 동별 현황의 단계 = ③ 단계(실자료 은평구)
test('s4 with the assumed forecast fx60 opens and ranks the gu like s3', async () => {
  const meta = JSON.parse(readFileSync(new URL('../../web/data/meta.json', import.meta.url), 'utf8'));
  const table = JSON.parse(readFileSync(new URL('../../web/data/dong_table.json', import.meta.url), 'utf8')).dongs;
  const cells = JSON.parse(readFileSync(new URL('../../web/data/cells/11380.json', import.meta.url), 'utf8')).cells;
  const coords = JSON.parse(readFileSync(new URL('../../web/data/kma_grids.json', import.meta.url), 'utf8')).grids;
  const src = { coords: async () => coords, forecast: async () => { throw new Error('no server call'); }, midterm: async () => null, now: () => new Date() };
  const fx60 = await resolveRain({ kind: 'fxassume', mm: 60 }, cells, src);
  const s3 = tierModel(cells, fx60.rankRain, meta.levels).tiers;
  const dong = cells.find((c) => s3.get(c.id).rank === 1).dong; // ③ 1위 구역이 있는 동(범위 안 구역이 있다)
  const state = parseHash(`#s4/gu=11380/rain=fx60/budget=10/dong=${dong}/view=risk_gu`, meta);
  assert.deepEqual([state.section, state.rain, state.dong], ['s4', { kind: 'fxassume', mm: 60 }, dong]);
  const r = await resolveRain(state.rain, cells, src);
  assert.equal(r.failed, null);
  assert.equal(r.action.level, 'inspect');
  const data = { dongs: new Map(table.map((d) => [d.adm_cd2, d])), records: null, guName: () => '은평구', cells, info: null, levels: meta.levels };
  const m = dongCardModel(data, dong, r.rankRain, 10);
  assert.deepEqual([...m.tiers], [...s3]);
  assert.ok(m.items.length > 0);
  assert.equal(scenarioTag(r.rain), '강우 시나리오 적용 중(예보 가정(시연): 이틀 뒤 시간당 60mm)');
  // 화면 연결: 칸을 받은 뒤 resolveRain으로 강우를 붙이고, 단계·표지·알림은 붙인 강우(rankRain·rain)로 그린다
  const code = readFileSync(new URL('../../web/js/view_dong.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
  const paint = code.slice(code.indexOf('async function paint'), code.indexOf('function show('));
  assert.ok(paint.indexOf('loadCells') < paint.indexOf('resolver.resolve(') && paint.indexOf('resolver.resolve(') < paint.indexOf('dongCardModel('));
  assert.match(code, /const resolver = rainResolver\(ctx\)/); // ③과 같은 해석기(같은 구·시나리오면 다시 받지 않음, 수정 1회차)
  assert.match(paint, /dongCardModel\(\{ \.\.\.data, cells, info \}, code, applied\.rankRain, pct\)/);
  assert.match(paint, /forecastFailedText\(applied\.failed\)/);
});

// Task 4 검토: ④도 받는 중·받지 못함 상태에서 구역 값 없는 예보 강우를 tierModel·inspectionNotices에 넘기지 않는다(영문 RangeError가 오류 띠로 가지 않게).
// 칸을 받기 전 머리는 강우 미적용 모형으로 그리고, 칸을 받은 뒤에는 resolveRain이 낸 강우(모든 구역 값 또는 실패면 강우 미적용)만 쓴다
test('s4 never hands tierModel or inspectionNotices a forecast rain without zone values', async () => {
  const meta = JSON.parse(readFileSync(new URL('../../web/data/meta.json', import.meta.url), 'utf8'));
  const table = JSON.parse(readFileSync(new URL('../../web/data/dong_table.json', import.meta.url), 'utf8')).dongs;
  const cells = JSON.parse(readFileSync(new URL('../../web/data/cells/11380.json', import.meta.url), 'utf8')).cells;
  const data = { dongs: new Map(table.map((d) => [d.adm_cd2, d])), records: null, guName: () => '은평구', cells, info: null, levels: meta.levels };
  const bare = { kind: 'forecast', mode: 'h24' };
  assert.throws(() => dongCardModel(data, cells[0].dong, bare, 10), RangeError);
  const failing = { coords: async () => [], forecast: async () => { throw new ForecastError('예보 서버에 연결되지 않음'); }, midterm: async () => null, now: () => new Date() };
  const r = await resolveRain(bare, cells, failing);
  assert.deepEqual([r.rain, r.rankRain, r.failed], [{ kind: 'none' }, { kind: 'none' }, '예보 서버에 연결되지 않음']);
  assert.doesNotThrow(() => dongCardModel(data, cells[0].dong, r.rankRain, 10));
  assert.deepEqual(inspectionNotices(r.rain, cells, { features: [] }), []);
  const code = readFileSync(new URL('../../web/js/view_dong.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
  assert.match(code, /renderHead\(dongCardModel\(\{ \.\.\.data, cells: \[\], info: null \}, code, NO_RAIN, pct\), state, gu\)/);
  const paint = code.slice(code.indexOf('async function paint'), code.indexOf('function show('));
  assert.match(paint, /resolver\.resolve\(state\.rain, gu, cells\)/);
  assert.doesNotMatch(paint.replace(/resolver\.(ready|resolve)\(state\.rain, gu(, cells)?\)/g, ''), /state\.rain/); // 상태의 강우는 해석기에만 넘긴다
  assert.match(paint, /inspectionNotices\(applied\.rain, cells/);
  assert.match(paint.slice(paint.indexOf('resolver.resolve('), paint.indexOf('dongCardModel(')), /if \(!latest\.isCurrent\(token\)\) return;/);
  // 받기 전 표지: 예보를 아직 받지 않았으면 숨긴다(③과 같은 규칙, 수정 1회차)
  assert.match(code, /setTag\(resolver\.ready\(state\.rain, gu\) \? state\.rain : NO_RAIN\)/);
});

test('createLatest: only the latest token is current (stale async results are dropped)', () => {
  const latest = createLatest();
  const a = latest.next();
  assert.ok(latest.isCurrent(a));
  const b = latest.next();
  assert.ok(!latest.isCurrent(a));
  assert.ok(latest.isCurrent(b));
  latest.next(); // hide()
  assert.ok(!latest.isCurrent(b));
});

test('fixed screen strings; the #s4 empty-state sentence points to the per-centre list', () => {
  assert.equal(CARD_TEXT.empty, '점검 순위 화면의 동 주민센터별 목록에서 동을 고르면 동별 현황이 열립니다.');
  assert.equal(CARD_TEXT.hidden, '반지하 주택이 30곳 미만인 동은 표시하지 않습니다.');
  assert.equal(CARD_TEXT.recordNote, "작은 수가 드러나지 않도록 1–4건은 범위로 표시하고, 합계로 거꾸로 계산될 수 있는 값은 '비공개'로 표시합니다.");
  assert.equal(CARD_TEXT.noCells, '반지하 주택이 5곳 이상인 100m 구역이 없습니다.');
  assert.equal(CARD_TEXT.noZones, '선택한 점검 범위 안 구역이 없습니다.');
  assert.equal(CARD_TEXT.noBadges, '해당 없음');
  // 2025 기록 이름(Global Constraints): "재난지원금·풍수해보험금 접수 기록(위치)"
  assert.ok(CARD_TEXT.recordSource.includes('2025년: 재난지원금·풍수해보험금 접수 기록(위치)'));
  const html = readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8');
  assert.equal(html.match(/<p id="s4-empty"[^>]*>([^<]+)<\/p>/)?.[1], CARD_TEXT.empty);
  for (const t of Object.values(CARD_TEXT)) assert.doesNotMatch(t, /확률|예상|p̂|P_ref/);
});

// smoke 기대 수를 내는 count.mjs(tiers.js·scenario.js로 따로 계산)의 dongtop·dongitems가 화면 모형과 같은 값을 낸다(실자료 은평구)
test('count.mjs dongtop and dongitems agree with the dong model on real data', () => {
  const root = fileURLToPath(new URL('../../', import.meta.url));
  const count = (...args) => execFileSync(process.execPath, ['tests/web/count.mjs', ...args], { cwd: root, encoding: 'utf8' }).trim();
  const readData = (rel) => JSON.parse(readFileSync(new URL(`../../web/data/${rel}`, import.meta.url), 'utf8'));
  const cells = readData('cells/11380.json').cells;
  const meta = readData('meta.json');
  const dongs = new Map(readData('dong_table.json').dongs.map((d) => [d.adm_cd2, d]));
  const n = new Map();
  for (const c of cells) n.set(c.dong, (n.get(c.dong) ?? 0) + 1);
  const top = [...n].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1))[0][0];
  assert.equal(count('dongtop', '11380'), top);
  const data = { dongs, records: readData('records.json'), guName: () => '은평구', cells, info: null, levels: meta.levels };
  for (const [token, pct] of [['none', 10], ['none', 20], ['p2025', 5]]) {
    const rain = parseHash(`#s3/rain=${token}`, meta).rain;
    const m = dongCardModel(data, top, rain, pct);
    const own = cells.filter((c) => c.dong === top && inScope(m.tiers.get(c.id).tier, pct)).length;
    assert.equal(m.items.length, own, `${token} ${pct}`);
    assert.equal(count('dongitems', '11380', token, String(pct), top), String(own), `${token} ${pct}`);
  }
});
