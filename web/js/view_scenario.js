// 화면 ③ 반지하 침수 사전 점검 순위(담당자용 탭, F12에서 제자리 개편).
// 고른 구의 100m 구역을 점검 순위 단계(최우선·우선·차순위·그 외)로 칠하고, 고른 점검 범위 안 구역에 굵은 테두리를 두른다.
// - 순위: 구 안 모든 칸을 cellIdx(강우 시나리오 적용 안 함 = 구 전체 60mm 표 값)로 줄 세우고(tiers.rankCells),
//   반지하 주택 수 누적 비율로 단계를 정한다(tiers.assignTiers). 단계 색은 점검 범위와 무관하게 고정이다
// - 점검 범위(budget 5·10·20): 그 단계까지 굵은 테두리. 테두리는 map.tierCellLayer가 칸 위 겹층으로 따로 그린다
// - 강우 시나리오(선택 메뉴, 기본 적용 안 함): 과거 호우 재현 2022·2025(프리셋), 가상 강우 집중(구역 밖 지도 클릭·중심 표지 끌기로 중심,
//   강도·반경 입력). 적용 중에는 지도 위에 시나리오 표지를 보이고, 지도 색 보기(점검 순위·강우 분포)를 고를 수 있다
// - 칸 누르기: 어느 시나리오에서나 setState({cell: id})로 구역 상세 패널(view_panel.js, F14)을 연다. 칸 누르기는 지도 누르기로 번지지 않는다.
//   가상 강우 집중 중에는 칸이 아닌 곳을 누르거나 중심 표지를 끌면 강우 중심을 옮긴다(F12 판정 이월)
// - 지도 범위(최종 검토 Important 1·Minor 8): 구마다 칸을 받으면 공개 구역 범위에 0.25 단위 줌으로 한 번 맞추고(받기 전에는 구 경계),
//   지도 크기가 바뀌면(입력 칸 열고 닫기·창 크기 변경) 다시 맞춘다
// - 구 바꾸기(최종 검토 Important 3·Minor 5): 동·구역 선택을 비우고, 가상 강우 집중의 중심이 새 구 경계 밖이면 새 구 가운데로 옮긴다
//   (강도·반경은 둔다). 해시로 연 화면의 구 밖 중심은 옮기지 않고 알림 한 줄(outside_gu)로 알린다
// - 칸 값이 숫자가 아니면 순위를 조용히 매기지 않는다: 안내 한 줄을 보이고 그 그리기에서는 단계를 칠하지 않는다(tierModel).
//   이때 범례의 단계·테두리 줄을 숨기고(legendModel), 목록의 범위 줄을 비우고, 강우 시나리오 알림은 안내 뒤에 남긴다(noticeLines, F16)
// - 지도 아래 동 주민센터별 점검 대상 표·목록 복사·인쇄·구 점검 계획 문안 복사는 view_list.js(F13)가 그린다. 지도를 그린 뒤 같은 단계로
//   부르고, 칸 파일을 받는 중이거나 받지 못하면 비운다. 구역 조건 파일(cell_info)은 그 구의 지도를 처음 그린 뒤 view_list가 받는다
//   (F14 패널도 같은 구별 캐시로 받는다). 인쇄 전용 블록(.print-only)의 고정 글자(머리·머리 아래 줄·고정 안내·범례)는 이 모듈이 한 번 채운다
// - 구역 상세 패널은 view_panel.js(F14)가 그린다. 목록 다음에 같은 단계로 부르고(state.cell이 있으면 연다), 목록을 비울 때 함께 닫는다
// 이 화면에서 뺀 것(F12): 동 순위 표, 위험도·서울 전체 비교 보기, 구별 예보 입력과 그 세션 상태, 지도 읽는 법 상자.
// 담당자 탭 문구 규칙: 항목은 명사형 개조식, 알림은 합니다체 한 문장. 금지어(Global Constraints)를 쓰지 않는다(예외 "침수 확률 아님").
// ④ 동별 현황(view_dong.js, F15)은 같은 상태에서 같은 단계가 나오도록 이 모듈의 tierModel·tierStyle·범례(legendRows·LEGEND_*)·
// scenarioTag·inspectionNotices·noticeLines·doubleLineSwatch·BUDGET_OPTIONS를 그대로 쓴다. 목록의 동 링크(④로 가는 해시)는 이 모듈이 준다.
// 화면 상태는 setState(patch)로만 바꾼다. 그리기 오류는 render가 돌려주는 Promise의 거부로 main.js renderFailed에 간다.
// 목록·패널이 cell_info를 받은 뒤 그리다 난 오류는 initScenario의 onError(main.js renderFailed)로 간다(F16).
import { STORM, cellIdx, cellRainMm, rainScenarioName } from './scenario.js';
import { rankCells, assignTiers, inScope, TIERS, OTHER } from './tiers.js';
import { PRIORITY_NOTICE } from './report.js';
import { initList, throwLater } from './view_list.js';
import { initPanel } from './view_panel.js';
import { TIER_COLORS, TIER_OTHER_COLOR, NO_DATA_COLOR, RAIN_BREAKS, RAIN_COLORS, rainColor, RR_COLORS, DONG_LINE_COLOR, GU_LINE_COLOR } from './colors.js';
import { CENTER, createMap, dongOutline, guOutline, stormHandle, tierCellLayer, DOUBLE_LINE, PARTIAL_DASH, SCOPE_LINE } from './map.js';
import { LL_DIGITS, toHash } from './state.js';
import { inFeatures, inPolygon, cellsBounds } from './geo.js';

// ---- 고정 문구(설계 v2 §5.3–5.4, 계획 F12) ----
export const HEADER = '반지하 침수 사전 점검 순위';
export const SUBHEADER = '참고자료 · 구 내 상대 순위 · 침수 확률 아님 · 자료 기준: 건축물대장 2026.10';
export const USAGE_TITLE = '사용 시점';
export const USAGE_LINES = Object.freeze([
  '우기 전: 침수방지시설 설치·작동 점검 대상 선정',
  '호우특보 발표 후 강우 시작 전: 상위 구역 전화·문자 안내 우선, 방문은 가능한 범위',
  '침수예보·경보 발령 후: 신규 방문보다 연락·대피 안내, 동행파트너 체계 우선',
]);
export const FIXED_NOTICES = Object.freeze([
  PRIORITY_NOTICE,
  '점검 순위는 지형·건축물 조건과 2010·2011년 침수흔적 거리로 결정(강우 시나리오 적용 시 제외)',
  '순위 밖 구역도 침수 가능',
]);
export const LEGEND_CAPTION = '점검 순위 (구 내, 100m 구역)';
export const LEGEND_LINES = Object.freeze(['굵은 테두리 = 선택한 점검 범위', '순위 밖 구역도 침수 가능']);
export const SCENARIO_LABEL = '강우 시나리오';
export const SCENARIO_OPTIONS = Object.freeze([
  Object.freeze(['none', '적용 안 함']), Object.freeze(['storm', '가상 강우 집중']),
  Object.freeze(['p2022', '과거 호우 재현 2022.8.8']), Object.freeze(['p2025', '과거 호우 재현 2025.8.13'])]);
export const BUDGET_LABEL = '점검 범위';
export const BUDGET_OPTIONS = Object.freeze([Object.freeze([5, '최우선까지']), Object.freeze([10, '우선까지']), Object.freeze([20, '차순위까지'])]);
// 강우 시나리오 적용 중에만 보이는 지도 색 보기(설계 §5.3: rain은 "강우 분포" 보조 보기)
export const VIEW_LABEL = '지도 색';
export const VIEW_OPTIONS = Object.freeze([Object.freeze(['risk_gu', '점검 순위']), Object.freeze(['rain', '강우 분포'])]);
export const RAIN_LEGEND_CAPTION = '강우 분포 (시간당 최대 강우, mm)';
// 안내 한 문장(합니다체)
export const NO_RANK_NOTICE = '일부 구역의 값을 계산하지 못해 이번 화면에는 점검 순위를 표시하지 않습니다.';
// 대상 구 선택(2026-12-06 사용자 요청): 처음에는 고르지 않은 상태로 열고, 고르면 그 구로 지도를 옮겨 순위를 그린다
export const GU_PLACEHOLDER = '선택';
export const GU_PROMPT = '대상 구를 선택하면 그 구의 점검 순위를 표시합니다.';
export const CELLS_LOADING = '100m 구역 자료를 불러오는 중입니다.';
export const cellsFailedText = (message) => `100m 구역 자료를 불러오지 못했습니다(${message}).`;

const SCENARIO_TAIL = '실제 예보 아님 · 강우 가정에 따라 순서가 크게 달라짐';
const ABOVE_MM = 80; // 이 값을 넘는 강우는 학습 자료가 드물다(scenario.js scenarioNotes와 같은 값)
const SELECTED_GU_WEIGHT = 5; // 고른 구 경계(다른 구 경계는 map.js 2.5)
const FIT_PAD = [12, 12]; // 칸을 받기 전 구 경계 맞춤(대체)
// 공개 칸 범위 맞춤(최종 검토 Important 1): 왼쪽 위 확대·축소 단추, 오른쪽 위 시나리오 표지, 오른쪽 아래 지도 출처란을 비켜 둔다.
// 줌은 map.createMap의 zoomSnap 0.25 단위다. 칸이 몇 개뿐인 구에서 지나치게 당기지 않게 최대 줌 15
const FIT_CELLS = Object.freeze({ paddingTopLeft: [48, 44], paddingBottomRight: [16, 24], maxZoom: 15 });
const MAP_LABEL = { risk_gu: '100m 구역 점검 순위 지도', rain: '100m 구역 강우 분포 지도' };

// 알림 문구(2026-11-30 쉬운 말 명세. above80의 근거는 판정 R55: 2020–24 학습 기록 중 rain60 > 80mm는 2022년 9개 구뿐이다.
// outside_seoul은 판정 R56(b)의 알림. outside_gu는 해시로 연 화면의 가상 강우 중심이 고른 구 경계 밖일 때의 알림이다:
// 구 칸이 모두 바탕 강우에 가까워 시나리오 표지만으로는 순위가 강우 없는 순위와 거의 같다는 것을 알 수 없다(최종 검토 Important 3).
// 화면에서 구를 바꾸거나 메뉴로 다시 고를 때는 stormForGu가 중심을 구 가운데로 옮겨 이 알림이 나오지 않는다).
// ③·④는 above80·clamped·outside_seoul·outside_gu만 쓴다(uniform_in_gu·invalid_input은 F15 이후 화면에 나오지 않는다.
// scenario.scenarioNotes 코드와 짝으로 남겨 둔다)
export const NOTICE_TEXT = Object.freeze({
  uniform_in_gu: '구 전체에 같은 비를 넣으면 구 안 순서는 땅 높낮이·경사·건물·과거 침수 위치로만 정해집니다.',
  above80: '시간당 80mm가 넘는 비는 학습 자료에 2022년 한 번(9개 구)뿐이라 이 범위의 결과는 덜 확실합니다.',
  clamped: '입력 범위를 벗어난 값은 가장 가까운 끝값으로 계산했습니다(강우 10–120mm, 중심 강우 20–120mm, 반경 1–10km).',
  invalid_input: '숫자가 아닌 값은 60mm로 계산했습니다.',
  outside_seoul: '호우 중심이 서울 밖이라 서울 안의 비는 중심에서 멀수록 약해집니다.',
  outside_gu: '강우 중심이 고른 구 밖에 있습니다.',
});

/**
 * 지도 위 알림 줄. 순위를 매기지 못한 그리기의 안내(tierModel notice)를 앞에 두고, 강우 시나리오 알림(inspectionNotices 코드)은
 * 그대로 뒤에 둔다(가드 안내가 시나리오 알림을 지우지 않는다, F16). 모르는 코드는 RangeError.
 * @param {string | null} rankNotice
 * @param {string[]} codes NOTICE_TEXT의 키
 */
export function noticeLines(rankNotice, codes) {
  const lines = codes.map((c) => {
    if (!Object.hasOwn(NOTICE_TEXT, c)) throw new RangeError(`unknown notice code: ${c}`);
    return NOTICE_TEXT[c];
  });
  return rankNotice ? [rankNotice, ...lines] : lines;
}

const round5 = (x) => Number(x.toFixed(LL_DIGITS));

// ---- 순수 도우미(node 테스트 대상) ----

/** 범례 행 [{key, color, label}]: 최우선(가장 진함) → 우선 → 차순위 → 그 외. 라벨의 백분율은 tiers.TIERS의 누적 기준이다. */
export function legendRows() {
  const rows = TIERS.map((t, i) => ({
    key: t.key, color: TIER_COLORS[t.key], label: i === 0 ? `${t.label} (반지하 주택 상위 ${t.pct}%)` : `${t.label} (${TIERS[i - 1].pct}–${t.pct}%)`,
  }));
  return [...rows, { key: OTHER.key, color: TIER_OTHER_COLOR, label: OTHER.label }];
}

// 구간 k의 숫자 범위(각 구간은 아래 경계를 포함한다)
function rangeLabel(breaks, k) {
  if (k === 0) return `${breaks[0]} 미만`;
  if (k === breaks.length) return `${breaks[k - 1]} 이상`;
  return `${breaks[k - 1]}–${breaks[k]}`;
}

/** 강우 분포 범례 행 [{color, label}]. 위에서부터 많은 순(colors.RAIN_BREAKS 구간). */
export function rainLegendRows() {
  return RAIN_COLORS.map((color, k) => ({ color, label: rangeLabel(RAIN_BREAKS, k) })).reverse();
}

/**
 * ③ 범례 내용: 제목, 색 행(점검 순위 보기는 단계, 강우 분포 보기는 강우 구간), 선 줄(굵은 테두리 = 점검 범위, 순위 밖 구역 안내).
 * 순위를 매기지 못한 그리기(ranked false, tierModel 가드)는 null: 단계·테두리 줄을 숨긴다(지도는 모두 회색이고 안내 한 줄이 설명한다, F16).
 * @param {'risk_gu'|'rain'} view mapView 값
 * @param {boolean} ranked
 * @returns {{caption: string, rows: Array<{color: string, label: string}>, lines: readonly string[]} | null}
 */
export function legendModel(view, ranked) {
  if (!ranked) return null;
  return view === 'rain'
    ? { caption: RAIN_LEGEND_CAPTION, rows: rainLegendRows(), lines: LEGEND_LINES }
    : { caption: LEGEND_CAPTION, rows: legendRows(), lines: LEGEND_LINES };
}

/** 지도 위 시나리오 표지. 강우 시나리오를 적용하지 않으면 null. 모르는 강우 종류는 RangeError(scenario.rainScenarioName). */
export function scenarioTag(rain) {
  const name = rainScenarioName(rain);
  return name === null ? null : `강우 시나리오 적용 중(${name}) · ${SCENARIO_TAIL}`;
}

/**
 * 칸 하나의 지도 스타일. 색은 단계로 고정(최우선이 가장 진함, 그 외는 연한 회색)이고, 점검 범위 안이면 border: true
 * (map.tierCellLayer가 굵은 이중선 테두리를 칸 위 겹층으로 그린다). 모르는 단계는 RangeError.
 * @param {string} tier 't1' | 't2' | 't3' | 't0'
 * @param {boolean} isInScope tiers.inScope(tier, budgetPct)
 * @returns {{tier: string, fillColor: string, border: boolean}}
 */
export function tierStyle(tier, isInScope) {
  let fillColor;
  if (tier === OTHER.key) fillColor = TIER_OTHER_COLOR;
  else if (typeof tier === 'string' && Object.hasOwn(TIER_COLORS, tier)) fillColor = TIER_COLORS[tier];
  else throw new RangeError(`unknown tier: ${tier}`);
  return { tier, fillColor, border: isInScope === true };
}

/**
 * 구 칸의 단계. 칸 값(scenario.cellIdx)이 하나라도 유한한 수가 아니면 순위를 매기지 않고 { tiers: null, notice: NO_RANK_NOTICE }
 * (NaN이 섞이면 정렬이 조용히 틀어진다). 모르는 강우 종류는 cellIdx가 RangeError를 던진다(숨기지 않는다).
 * @returns {{tiers: Map<string, {tier: string, rank: number, total: number}> | null, notice: string | null}}
 */
export function tierModel(cells, rain, levels) {
  const idx = new Map(cells.map((c) => [c.id, cellIdx(c, rain, levels)]));
  if (![...idx.values()].every(Number.isFinite)) return { tiers: null, notice: NO_RANK_NOTICE };
  return { tiers: assignTiers(rankCells(cells, (c) => idx.get(c.id))), notice: null };
}

/**
 * 대상 구 메뉴 [값, 글자]. 첫 항목은 고르지 않은 상태 [ '', GU_PLACEHOLDER ], 그 뒤는 meta.gu 순서.
 * 2025년 침수예보가 난 구(forecast_2025)는 이름 뒤에 표시만 붙인다(계산에는 쓰지 않는다).
 * @param {{gu_cd: string, gu: string, forecast_2025?: boolean}[]} guList
 */
export function guOptions(guList) {
  return [['', GU_PLACEHOLDER], ...guList.map((g) => [g.gu_cd, g.forecast_2025 ? `${g.gu}(2025년 침수예보)` : g.gu])];
}

/** 강우 시나리오 메뉴 값(SCENARIO_OPTIONS의 키): none | storm | 프리셋 id. */
export function scenarioKey(rain) {
  return rain.kind === 'preset' ? rain.id : rain.kind;
}

/**
 * 고른 구에 맞춘 가상 강우 집중. 중심이 그 구 경계(gu.geojson 피처) 밖이면 중심만 center(구 가운데, guCenter)로 옮기고
 * 강도·반경은 둔다(해시에서 자른 표시 adjusted는 남기지 않는다). 중심이 구 안이거나, 가상 강우 집중이 아니거나,
 * 구 경계가 없으면(판정할 수 없다) 받은 값을 그대로 돌려준다.
 * 화면에서 구를 바꿀 때와 메뉴로 가상 강우 집중을 다시 고를 때(rainForChoice) 쓴다(최종 검토 Important 3: 앞선 구의 중심이 남으면
 * 새 구의 칸이 모두 바탕 강우에 가까워 시나리오 표지 아래 순위가 강우 없는 순위와 거의 같아진다).
 * @param {object} rain 상태의 강우 시나리오
 * @param {object | null | undefined} guFeature 고른 구의 GeoJSON 피처
 * @param {number[]} center [lat, lng]
 */
export function stormForGu(rain, guFeature, center) {
  if (rain.kind !== 'storm' || !guFeature?.geometry || inPolygon(rain.center, guFeature.geometry)) return rain;
  return { kind: 'storm', center, peakMm: rain.peakMm, radiusKm: rain.radiusKm };
}

/**
 * 메뉴 값 → 강우 시나리오. 가상 강우 집중은 앞서 쓴 값(lastStorm)이 있으면 그 강도·반경, 없으면 center에 기본 강도·반경(scenario.STORM).
 * 앞서 쓴 값의 중심이 지금 구 경계(guFeature) 밖이면 center로 옮긴다(stormForGu).
 * @param {string} key SCENARIO_OPTIONS의 키
 * @param {{lastStorm?: object|null, center?: number[], guFeature?: object|null}} ctx center는 지금 구의 가운데(guCenter)
 */
export function rainForChoice(key, { lastStorm = null, center, guFeature = null } = {}) {
  if (key === 'none') return { kind: 'none' };
  if (key === 'storm') {
    return lastStorm ? stormForGu(lastStorm, guFeature, center) : { kind: 'storm', center, peakMm: STORM.peak.def, radiusKm: STORM.radius.def };
  }
  if (SCENARIO_OPTIONS.some(([k]) => k === key)) return { kind: 'preset', id: key };
  throw new RangeError(`unknown rain choice: ${key}`);
}

/** 그릴 지도 보기. 강우 분포(rain)는 강우 시나리오 적용 중에만이고, 그 밖에는 점검 순위(risk_gu)다. */
export function mapView(view, rain) {
  return view === 'rain' && rain.kind !== 'none' ? 'rain' : 'risk_gu';
}

/**
 * 화면 알림 코드. scenarioNotes의 코드(Task 16, 그대로)에 두 가지를 더한다(판정 R56. ④도 쓴다).
 * - rain.adjusted(해시의 가상 호우 강도·반경을 state.parseHash가 범위로 자름)면 'clamped'
 * - 가상 호우 중심이 서울 25개 구 경계(gu.geojson) 어디에도 들지 않으면 'outside_seoul'(중심은 자르지 않고 그대로 계산한다).
 *   지도 이동 범위 SEOUL_BOUNDS(여유를 둔 사각형)가 아니라 구 경계로 판정한다(R56 보완: 사각형 안 경기 지역도 서울 밖이다)
 * - 고른 구의 경계 피처(gu)를 넘기면, 가상 호우 중심이 서울 안이지만 그 구 경계 밖일 때 'outside_gu'(서울 밖이면 'outside_seoul'이
 *   구 밖을 겸하므로 더하지 않는다. 경계 피처가 없으면 판정하지 않는다)
 * @param {string[]} codes 앞선 알림 코드(넘긴 배열은 바꾸지 않는다)
 * @param {object} rain 상태의 비 입력(정리 전)
 * @param {{features: object[]}} seoul 구 경계 GeoJSON(ctx.gu). 피처가 없으면 가상 호우 중심은 모두 서울 밖으로 본다
 * @param {object | null} [gu] 고른 구의 GeoJSON 피처(ctx.gu의 한 피처)
 */
export function screenNotices(codes, rain, seoul, gu = null) {
  const out = [...codes];
  if (rain.adjusted === true && !out.includes('clamped')) out.push('clamped');
  if (rain.kind === 'storm') {
    if (!inFeatures(rain.center, seoul)) out.push('outside_seoul');
    else if (gu?.geometry && !inPolygon(rain.center, gu.geometry)) out.push('outside_gu');
  }
  return out;
}

/**
 * ③·④ 알림 코드: 강우 시나리오 적용 중 구 칸 강우가 80mm를 넘으면 'above80', 그 뒤 screenNotices('clamped'·'outside_seoul'·'outside_gu').
 * 적용 안 함이면 없다.
 * @param {object | null} [gu] 칸이 속한 구의 GeoJSON 피처(넘기지 않으면 'outside_gu'를 판정하지 않는다)
 */
export function inspectionNotices(rain, cells, seoul, gu = null) {
  if (rain.kind === 'none') return [];
  const codes = cells.some((c) => cellRainMm(c, rain) > ABOVE_MM) ? ['above80'] : [];
  return screenNotices(codes, rain, seoul, gu);
}

/**
 * 구의 가운데 = 그 구 공개 동 ll의 P4 필지 수 가중 평균(소수 5자리). 동이 없으면 서울시청. 가상 강우 집중의 첫 중심이다.
 * 구 경계 피처(guFeature)를 넘기고 평균이 그 경계 밖이면(오목한 구. 실자료 양천구) ll이 구 안인 동 가운데 n_p4가 가장 큰 동의 ll을 쓴다
 * (같으면 표의 앞 동). 그런 동이 없으면 평균을 그대로 돌려준다.
 * @param {object | null} [guFeature] 고른 구의 GeoJSON 피처
 */
export function guCenter(dongs, gu_cd, guFeature = null) {
  const own = dongs.filter((d) => d.gu_cd === gu_cd);
  const w = own.reduce((s, d) => s + d.n_p4, 0);
  if (!(w > 0)) return [...CENTER];
  const mean = [0, 1].map((k) => round5(own.reduce((s, d) => s + d.n_p4 * d.ll[k], 0) / w));
  if (!guFeature?.geometry || inPolygon(mean, guFeature.geometry)) return mean;
  const top = own.filter((d) => inPolygon(d.ll, guFeature.geometry)).reduce((a, d) => (a && a.n_p4 >= d.n_p4 ? a : d), null);
  return top ? top.ll.map(round5) : mean;
}

// ---- 화면 ----

function el(tag, attrs = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else e.setAttribute(k, v);
  }
  e.append(...children);
  return e;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl(tag, attrs) {
  const e = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}

/**
 * 이중선 테두리의 범례 표본(③·④ 공용). 지도와 같은 굵기의 흰 바깥선과 검은 선을 가장 진한 채움 색 위에 그린다.
 * @param {'line'|'box'} shape line = 선(dashed면 점선), box = 구역 사각형(③·④ 점검 범위 안 구역의 굵은 테두리, map.SCOPE_LINE)
 * @param {number} weight 검은 선 굵기(px)
 * @param {number} [haloPad] 흰 바깥선이 검은 선 양쪽으로 보이는 폭(px). 기본 map.DOUBLE_LINE.haloPad
 */
export function doubleLineSwatch(shape, weight, dashed = false, haloPad = DOUBLE_LINE.haloPad) {
  const w = 34;
  const h = shape === 'box' ? 24 : 16;
  const halo = { stroke: DOUBLE_LINE.halo, 'stroke-width': weight + 2 * haloPad, fill: 'none' };
  const line = { stroke: DOUBLE_LINE.color, 'stroke-width': weight, fill: 'none', ...(dashed ? { 'stroke-dasharray': PARTIAL_DASH } : {}) };
  const s = svgEl('svg', { class: 'sw-svg', width: w, height: h, viewBox: `0 0 ${w} ${h}`, 'aria-hidden': 'true', focusable: 'false' });
  s.append(svgEl('rect', { x: 0, y: 0, width: w, height: h, fill: RR_COLORS[RR_COLORS.length - 1] }));
  if (shape === 'box') {
    const r = { x: 8, y: 5, width: 18, height: 14 };
    s.append(svgEl('rect', { ...r, ...halo }), svgEl('rect', { ...r, ...line }));
  } else {
    const l = { x1: 0, y1: h / 2, x2: w, y2: h / 2 };
    s.append(svgEl('line', { ...l, ...halo }), svgEl('line', { ...l, ...line }));
  }
  return s;
}

/**
 * @param {HTMLElement} root 절 #s3
 * @param {object} ctx data.loadCore의 Ctx(loadCells·loadCellInfo)
 * @param {(patch: object) => void} setState
 * @param {(e: Error) => void} [onError] 목록·구역 상세 패널이 cell_info를 받은 뒤 그리다 난 오류(render가 끝난 뒤라 render의 거부로
 *   보낼 수 없다). main.js는 renderFailed(오류 띠)를 넘긴다. 기본 view_list.throwLater
 * @returns {{render: (state: object) => Promise<void>}} 늦게 끝난 앞선 그리기는 버린다. 칸 파일 받기 실패는 절 안에 적고 거부하지 않는다
 */
export function initScenario(root, ctx, setState, onError = throwLater) {
  const $ = (sel) => root.querySelector(sel);
  const table = [...ctx.dongs.values()]; // 공개 동(가상 강우 집중의 첫 중심 = 구 가운데 계산용)
  const levels = ctx.meta.levels;
  const guList = ctx.meta.gu ?? [];
  const guFeature = new Map((ctx.gu.features ?? []).map((f) => [f.properties.gu_cd, f]));

  let cur = null; // 마지막으로 그린 상태
  let lastStorm = null; // 다른 시나리오에서 가상 강우 집중으로 돌아올 때 쓸 값
  let mv = null; // 지도. 처음 그릴 때 만든다(숨은 절에서 만들면 크기가 0이다)
  let drawToken = 0; // 늦게 도착한 칸 파일의 그리기를 버린다

  // ---- 고정 문구(한 번) ----
  $('#s3-subheader').textContent = SUBHEADER;
  $('#s3-usage-title').textContent = USAGE_TITLE;
  $('#s3-usage').replaceChildren(...USAGE_LINES.map((t) => el('li', { text: t })));
  $('#s3-fixed').replaceChildren(...FIXED_NOTICES.map((t) => el('li', { text: t })));
  // 인쇄 전용 블록의 고정 글자(지도는 인쇄하지 않으므로 범례는 단계 글자만, 굵은 테두리 줄은 뺀다)
  $('#s3-print-title').textContent = HEADER;
  $('#s3-print-sub').textContent = SUBHEADER;
  $('#s3-print-notices').replaceChildren(...FIXED_NOTICES.map((t) => el('li', { text: t })));
  $('#s3-print-legend').textContent = `${LEGEND_CAPTION}: ${legendRows().map((r) => r.label).join(' · ')}`;
  const list = initList(root, ctx, setState, onError);
  const panel = initPanel(root, ctx, setState, onError);

  // ---- 입력(한 번) ----
  const guSel = $('#s3-gu');
  // 첫 항목 '선택'은 고르지 않은 상태라 다시 고를 수 없게 막는다(값 ''은 상태 gu null)
  guSel.replaceChildren(...guOptions(guList).map(([value, text]) => (value === ''
    ? el('option', { value, text, disabled: '', selected: '' })
    : el('option', { value, text }))));
  // 구역·동은 구마다 다르다. 가상 강우 집중의 중심이 새 구 경계 밖이면 새 구 가운데로 옮긴다(강도·반경은 둔다, stormForGu)
  guSel.addEventListener('change', () => {
    const gu = guSel.value || null;
    setState({ gu, cell: null, dong: null, rain: stormForGu(cur.rain, guFeature.get(gu), guCenter(table, gu, guFeature.get(gu))) });
  });

  const radios = (box, name, options, onPick) => box.append(...options.map(([value, label]) => {
    const input = el('input', { type: 'radio', name, value: String(value) });
    input.addEventListener('change', () => onPick(value));
    return el('label', {}, input, ` ${label}`);
  }));
  $('#s3-budget-label').textContent = BUDGET_LABEL;
  radios($('#s3-budget'), 's3-budget', BUDGET_OPTIONS, (pct) => setState({ budget: pct / 100 }));
  $('#s3-view-label').textContent = VIEW_LABEL;
  radios($('#s3-view'), 's3-view', VIEW_OPTIONS, (view) => setState({ view }));

  const rainSel = $('#s3-rain');
  $('#s3-rain-label').textContent = SCENARIO_LABEL;
  rainSel.replaceChildren(...SCENARIO_OPTIONS.map(([value, label]) => el('option', { value, text: label })));
  rainSel.addEventListener('change', () => setState({
    rain: rainForChoice(rainSel.value, { lastStorm, center: guCenter(table, cur.gu, guFeature.get(cur.gu)), guFeature: guFeature.get(cur.gu) }),
  }));

  const peak = $('#s3-peak');
  const radius = $('#s3-radius');
  for (const [input, spec, key] of [[peak, STORM.peak, 'peakMm'], [radius, STORM.radius, 'radiusKm']]) {
    Object.assign(input, { min: String(spec.min), max: String(spec.max), step: String(spec.step) });
    input.addEventListener('input', () => { $(`#${input.id}-out`).textContent = input.value; });
    input.addEventListener('change', () => setState({ rain: { ...cur.rain, [key]: Number(input.value) } }));
  }
  $('#s3-storm-gu').addEventListener('click', () => setState({ rain: { ...cur.rain, center: guCenter(table, cur.gu, guFeature.get(cur.gu)) } }));

  // ---- 지도 ----
  // 지도 범위 맞추기: 공개 칸 범위(cellFit, 칸을 받은 뒤)가 있으면 그 범위, 없으면(칸을 받기 전·받지 못함) 고른 구 경계,
  // 대상 구를 고르기 전에는 서울 전체 구 경계.
  // 지도가 숨어 크기가 0이면(다른 절·인쇄) 맞추지 않는다. 다시 보일 때 invalidateSize의 'resize'로 맞춘다
  function fitMap(map) {
    const size = map.m.getSize();
    if (!size.x || !size.y) return;
    if (map.cellFit) map.m.fitBounds(map.cellFit, { ...FIT_CELLS, animate: false });
    else if (map.selGu) map.m.fitBounds(map.selGu.getBounds(), { padding: FIT_PAD, animate: false });
    else if (map.selGuCode === null && map.outline.getBounds().isValid()) map.m.fitBounds(map.outline.getBounds(), { padding: FIT_PAD, animate: false });
  }

  function openMap() {
    if (mv) {
      // 지도 칸 크기가 바뀌었으면(가상 강우 집중 입력이 열리고 닫히며 main.css가 지도 높이를 바꿈) Leaflet이 'resize'를 내고 아래에서 다시 맞춘다
      mv.m.invalidateSize();
      return mv;
    }
    const m = createMap($('#map'), { tiles: true });
    const dongs = dongOutline(ctx.geo).addTo(m);
    const outline = guOutline(ctx.gu).addTo(m);
    // 가상 강우 집중에서는 칸이 아닌 곳의 지도 누르기가 강우 중심을 옮긴다. 칸 누르기는 drawCells가 지도로 번지지 않게 막는다(구역 상세를 연다)
    m.on('click', (e) => {
      if (cur?.gu && cur.rain.kind === 'storm') setState({ rain: { ...cur.rain, center: [round5(e.latlng.lat), round5(e.latlng.lng)] } });
    });
    // selGuCode: 지금 그린 구(undefined = 아직 그리지 않음, null = 대상 구를 고르기 전)
    mv = { m, dongs, outline, selGu: null, selGuCode: undefined, cellFit: null, cellsFitted: false, layer: null, storm: null };
    // 지도 크기가 바뀌면(창 크기 변경은 Leaflet trackResize, 입력 칸 열고 닫기는 위 invalidateSize) 공개 칸 범위에 다시 맞춘다
    m.on('resize', () => fitMap(mv));
    return mv;
  }

  // 칸 누르기: 어느 강우 시나리오에서나 구역 상세 패널을 연다
  function onCellClick(id) {
    setState({ cell: id });
  }

  function clearCells(map) {
    map.layer?.cells.remove();
    map.layer?.scope.remove();
    map.layer = null;
  }

  // 고른 구 경계(굵게)와 지도 범위. 구가 바뀔 때만 다시 맞추고 앞선 구의 칸을 바로 지운다.
  // 칸을 받기 전에는 구 경계에 맞추고(대체), 칸을 받으면 drawCells가 공개 칸 범위로 한 번 다시 맞춘다.
  // gu가 null(대상 구를 고르기 전)이면 굵은 경계 없이 서울 전체에 맞춘다
  function showGu(map, gu) {
    if (map.selGuCode === gu) return;
    clearCells(map);
    map.selGu?.remove();
    const f = gu ? guFeature.get(gu) : null;
    map.selGu = f ? guOutline(f).setStyle({ color: GU_LINE_COLOR, weight: SELECTED_GU_WEIGHT }).addTo(map.m) : null;
    map.cellFit = null;
    map.cellsFitted = false;
    map.selGuCode = gu;
    fitMap(map);
  }

  function syncStorm(map, rain) {
    if (rain.kind === 'storm') {
      const s = { center: rain.center, radiusKm: rain.radiusKm };
      if (map.storm) map.storm.set(s);
      else map.storm = stormHandle(map.m, s, (ll) => setState({ rain: { ...cur.rain, center: ll.map(round5) } }));
    } else if (map.storm) {
      map.storm.remove();
      map.storm = null;
    }
  }

  function drawCells(map, state, cells) {
    const { tiers, notice } = tierModel(cells, state.rain, levels);
    const pct = Math.round(state.budget * 100);
    const view = mapView(state.view, state.rain);
    const byId = new Map(cells.map((c) => [c.id, c]));
    const style = (id) => {
      if (!tiers) return { fillColor: NO_DATA_COLOR, border: false }; // 순위를 매기지 못한 그리기: 단계 없이 회색
      const t = tiers.get(id).tier;
      const s = tierStyle(t, inScope(t, pct));
      return view === 'rain' ? { ...s, fillColor: rainColor(cellRainMm(byId.get(id), state.rain)) } : s;
    };
    clearCells(map);
    // 구마다 칸을 처음 받았을 때 한 번 공개 칸 범위에 맞춘다(구 경계보다 좁아 100m 구역이 크게 보인다. 같은 구에서 범위·시나리오·
    // 구역만 바뀌면 보던 범위를 둔다)
    if (!map.cellsFitted) {
      map.cellsFitted = true;
      map.cellFit = cellsBounds(cells); // 칸이 없는 구는 null(구 경계 맞춤을 그대로 둔다)
      if (map.cellFit) fitMap(map);
    }
    map.layer = tierCellLayer(cells, style, onCellClick);
    // 칸 누르기가 지도 누르기(가상 강우 집중의 중심 옮기기)로 번지지 않게 한다. tierCellLayer의 onClick 다음에 불려 Leaflet이 지도 click을 건너뛴다
    map.layer.cells.eachLayer((r) => r.on('click', L.DomEvent.stopPropagation));
    map.layer.cells.addTo(map.m);
    // 칸 위로 동·구 경계, 그 위에 점검 범위 테두리, 맨 위에 가상 강우 집중 반경 원
    map.dongs.bringToFront();
    map.outline.bringToFront();
    map.selGu?.bringToFront();
    map.layer.scope.addTo(map.m);
    map.storm?.bringToFront();
    // 가드 안내가 있어도 시나리오 알림은 남긴다. 고른 구 경계를 넘겨 해시로 연 구 밖 강우 중심을 알린다(outside_gu)
    renderNotices(noticeLines(notice, inspectionNotices(state.rain, cells, ctx.gu, guFeature.get(state.gu))));
    renderLegend(legendModel(view, tiers !== null));
    $('#map').setAttribute('aria-label', MAP_LABEL[view]);
    const guName = guList.find((g) => g.gu_cd === state.gu)?.gu ?? state.gu;
    list.render({
      gu: state.gu, guName, cells, tiers, budgetPct: pct,
      budgetLabel: BUDGET_OPTIONS.find(([p]) => p === pct)?.[1] ?? `${pct}%`, scenario: rainScenarioName(state.rain),
      tag: scenarioTag(state.rain), cell: state.cell,
      dongHref: (code) => toHash({ ...state, section: 's4', dong: code }), // ④ 동별 현황(구·강우·점검 범위·보기·구역을 이어 간다)
    });
    panel.render({ gu: state.gu, guName, cells, tiers, cell: state.cell, rain: state.rain, budget: state.budget });
  }

  // 범례(legendModel). null(가드)이면 비운다. 범례 칸은 비워도 자리를 지켜 지도 폭이 바뀌지 않는다(main.css .map-row)
  function renderLegend(model) {
    const swatch = (color) => {
      const s = el('span', { class: 'sw', 'aria-hidden': 'true' });
      Object.assign(s.style, { background: color, borderColor: DONG_LINE_COLOR });
      return s;
    };
    if (!model) {
      $('#s3-legend').replaceChildren();
      return;
    }
    $('#s3-legend').replaceChildren(
      el('p', { class: 'legend-title', text: model.caption }),
      el('div', { class: 'legend-body' },
        el('ul', { class: 'legend-classes legend-col' }, ...model.rows.map((r) => el('li', {}, swatch(r.color), r.label))),
        el('ul', { class: 'legend-lines legend-col' },
          el('li', {}, doubleLineSwatch('box', SCOPE_LINE.weight, false, SCOPE_LINE.haloPad), model.lines[0]),
          el('li', { class: 'legend-plain' }, model.lines[1]))),
    );
  }

  function renderNotices(lines) {
    const box = $('#s3-notices');
    box.replaceChildren(...lines.map((t) => el('p', { text: t })));
    box.hidden = lines.length === 0;
  }

  // 상태 줄. 대상 구 선택 안내일 때만 data-prompt="gu"를 단다(smoke가 센다)
  function setStatus(text, isError = false, isGuPrompt = false) {
    const p = $('#s3-status');
    p.textContent = text;
    p.hidden = text === '';
    p.classList.toggle('is-error', isError);
    if (isGuPrompt) p.dataset.prompt = 'gu';
    else delete p.dataset.prompt;
  }

  // 대상 구를 고르기 전에는 점검 범위·강우 시나리오 입력을 막고, 강우 시나리오 부속 입력(지도 색 보기·가상 강우 집중)과 표지를 숨긴다
  function syncControls(state) {
    const picked = state.gu !== null;
    guSel.value = state.gu ?? '';
    rainSel.value = scenarioKey(state.rain);
    rainSel.disabled = !picked;
    $('#s3-budget').disabled = !picked;
    const pct = String(Math.round(state.budget * 100));
    for (const r of root.querySelectorAll('input[name="s3-budget"]')) r.checked = r.value === pct;
    const view = mapView(state.view, state.rain);
    for (const r of root.querySelectorAll('input[name="s3-view"]')) r.checked = r.value === view;
    $('#s3-view').hidden = !picked || state.rain.kind === 'none';
    $('#s3-storm-input').hidden = !picked || state.rain.kind !== 'storm';
    if (state.rain.kind === 'storm') {
      peak.value = String(state.rain.peakMm);
      radius.value = String(state.rain.radiusKm);
      $('#s3-peak-out').textContent = String(state.rain.peakMm);
      $('#s3-radius-out').textContent = String(state.rain.radiusKm);
    }
    const tag = picked ? scenarioTag(state.rain) : null;
    $('#s3-map-tag').textContent = tag ?? '';
    $('#s3-map-tag').hidden = tag === null;
  }

  async function render(state) {
    const token = ++drawToken;
    cur = state;
    if (state.rain.kind === 'storm') lastStorm = state.rain;
    syncControls(state);
    const map = openMap();
    showGu(map, state.gu);
    syncStorm(map, state.gu === null ? { kind: 'none' } : state.rain);
    if (state.gu === null) {
      // 대상 구를 고르기 전: 서울 전체 구·동 경계만 보이고 순위·목록·구역 상세·알림·범례를 그리지 않는다
      list.clear();
      panel.clear();
      renderNotices([]);
      renderLegend(null);
      setStatus(GU_PROMPT, false, true);
      return;
    }
    if (!map.layer) {
      // 지도 칸이 없다(첫 그리기·구 바뀜·앞선 받기 실패): 앞선 구의 목록·구역 상세를 남기지 않는다
      list.clear();
      panel.clear();
    }
    setStatus(map.layer ? '' : CELLS_LOADING);
    let cells;
    try {
      cells = await ctx.loadCells(state.gu);
      if (!Array.isArray(cells)) throw new TypeError(`cells/${state.gu}.json에 cells 배열이 없습니다`);
    } catch (e) {
      if (token === drawToken) {
        clearCells(map);
        list.clear();
        panel.clear();
        renderNotices([]);
        setStatus(cellsFailedText(e.message), true);
      }
      return;
    }
    if (token !== drawToken) return; // 그사이 다른 구·시나리오로 바뀌었다
    setStatus('');
    drawCells(map, state, cells); // 끝에서 목록을 그리고, 목록이 구역 조건(cell_info)을 받는다
  }

  return { render };
}
