// 화면 ③ 비 오기 전 반지하 점검·연락 순서(담당자용 탭, F12에서 제자리 개편. 12-13 사용자 결정: 다가오는 비가 이 화면의 메인).
// 고른 구의 100m 구역을 점검 순위 단계(최우선·우선·차순위·그 외)로 칠하고, 고른 점검 범위 안 구역에 굵은 테두리를 두른다.
// - 순위: 구 안 모든 칸을 cellIdx(강우 시나리오 적용 안 함 = 구 전체 60mm 표 값)로 줄 세우고(tiers.rankCells),
//   반지하 주택 수 누적 비율로 단계를 정한다(tiers.assignTiers). 단계 색은 점검 범위와 무관하게 고정이다
// - 점검 범위(budget 5·10·20): 그 단계까지 굵은 테두리. 테두리는 map.tierCellLayer가 칸 위 겹층으로 따로 그린다
// - 강우 시나리오(선택 메뉴, 기본 = 기상청 예보 앞으로 3일, 12-13): 기상청 예보(앞으로 3일·24시간), 예보 가정(시연)(이틀 뒤 시간당 40·60mm),
//   과거 호우 재현 2022·2025(프리셋), 가상 강우 집중(구역 밖 지도 클릭·중심 표지 끌기로 중심, 강도·반경 입력), 적용 안 함. 적용 중에는 지도 위에 시나리오
//   표지를 보이고, 지도 색 보기(점검 순위·강우 분포)를 고를 수 있다
// - 기상청 예보·예보 가정(예보 Task 5): 칸을 받은 뒤 resolveRain으로 구역 강우를 붙여 그린다(받는 동안은 그리지 않고, 받지 못하면 강우 미적용으로
//   그리고 상태 줄에 이유). 입력 줄 아래·지도 격자 위 전폭 "다가오는 비" 띠(12-13)에 머리 줄(구·예보 기간·최대 시간당 강우와 그 시각 → 권고 단계),
//   근거 줄, 권고 상자(제안 범위 단추)와 앞으로 3일의 4–7일 뒤 상자. 띠는 구역 카드 도킹(오른쪽 칸 감춤)과 무관하게 보인다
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
// - 구역 상세 패널은 view_panel.js(F14)가 그린다. 목록 다음에 같은 단계로 부르고(state.cell이 있으면 연다), 목록을 비울 때 함께 닫는다.
//   넓은 화면에서는 카드가 오른쪽 칸 자리에 고정된다(도킹, 12-13). 지도 밖 구역을 열 때 가운데로 옮기도록 구역의 지도 안 화면 좌표(anchorOf)와
//   지도 옮기기(panMap)를 주고, 지도 이동·확대·축소가 끝나면 다시 잰다. 연 구역은 지도에 주황 테두리로 표시한다(map.selectedCellLayer, 맨 위)
// 이 화면에서 뺀 것(F12): 동 순위 표, 위험도·서울 전체 비교 보기, 구별 예보 입력과 그 세션 상태, 지도 읽는 법 상자.
// 담당자 탭 문구 규칙: 항목은 명사형 개조식, 알림은 합니다체 한 문장. 금지어(Global Constraints)를 쓰지 않는다(예외 "침수 확률 아님").
// ④ 동별 현황(view_dong.js, F15)은 같은 상태에서 같은 단계가 나오도록 이 모듈의 tierModel·tierStyle·범례(legendRows·LEGEND_*)·
// scenarioTag·inspectionNotices·noticeLines·doubleLineSwatch·BUDGET_OPTIONS를 그대로 쓴다. 목록의 동 링크(④로 가는 해시)는 이 모듈이 준다.
// 화면 상태는 setState(patch)로만 바꾼다. 그리기 오류는 render가 돌려주는 Promise의 거부로 main.js renderFailed에 간다.
// 목록·패널이 cell_info를 받은 뒤 그리다 난 오류는 initScenario의 onError(main.js renderFailed)로 간다(F16).
import { STORM, cellIdx, cellRainMm, rainScenarioName, forecastBaseLabel } from './scenario.js';
import { fetchForecast, fetchMidterm, idwMm, nearestGrid, syntheticForecast, actionLevel, rateFor, ratePct, ratePctMax, kstOf, ForecastError,
  shownMm, TINY_FORECAST_MM } from './forecast.js';
import { esc } from './tablehtml.js';
import { MASK_RANGE, MASKED, isContractRecord } from './format.js';
import { rankCells, assignTiers, inScope, TIERS, OTHER } from './tiers.js';
import { PRIORITY_NOTICE } from './report.js';
import { initList, throwLater } from './view_list.js';
import { initPanel } from './view_panel.js';
import { TIER_COLORS, TIER_OTHER_COLOR, NO_DATA_COLOR, RAIN_BREAKS, RAIN_COLORS, rainColor, DONG_LINE_COLOR, GU_LINE_COLOR } from './colors.js';
import { CENTER, createMap, dongOutline, guOutline, stormHandle, tierCellLayer, selectedCellLayer, roadviewMarker, DOUBLE_LINE, PARTIAL_DASH, SCOPE_LINE,
  CELL_OTHER_LINE } from './map.js';
import { initRoadview, rvBottom } from './roadview.js';
import { LL_DIGITS, toHash } from './state.js';
import { inFeatures, inPolygon, cellsBounds, cellBounds } from './geo.js';

// ---- 고정 문구(설계 v2 §5.3–5.4, 계획 F12) ----
export const HEADER = '비 오기 전 반지하 점검·연락 순서'; // 12-13 사용자 결정(다가오는 비가 메인). index.html #s3 h1·인쇄 제목과 같다
export const SUBHEADER = '참고자료 · 구 내 상대 순위 · 침수 확률 아님 · 자료 기준: 건축물대장 2026.10';
export const USAGE_TITLE = '사용 시점';
export const USAGE_LINES = Object.freeze([
  '우기 전: 침수방지시설 설치·작동 점검 대상 선정',
  '호우특보 발표 후 강우 시작 전: 상위 구역 전화·문자 안내 우선, 방문은 가능한 범위',
  '침수예보·경보 발령 후: 신규 방문보다 연락·대피 안내, 동행파트너 체계 우선',
]);
export const FIXED_NOTICES = Object.freeze([
  PRIORITY_NOTICE,
  '점검 순위는 지형·건축물 조건과 2010·2011년 침수흔적 거리로 결정(강우 시나리오 적용 시 구역별 강우도 반영)',
  '순위 밖 구역도 침수 가능',
]);
export const LEGEND_CAPTION = '점검 순위 (구 내, 100m 구역)';
// 점검 범위 줄은 그려진 모양을 말한다(화면 v3 Task 3 수정 1회차: 지도에서 가장 굵은 선은 구 경계라 "굵은 테두리"라고 하면 구 경계로 읽힌다)
export const LEGEND_LINES = Object.freeze(['검은 테두리(흰 바깥선) = 선택한 점검 범위', '순위 밖 구역도 침수 가능']);
// ③ 범례의 구 경계 선 줄(견본 = 고른 구 경계와 같은 색·굵기, legendModel guLine)
export const LEGEND_GU_LINE = '구 경계(고른 구는 굵은 선)';
// ③ 범례의 표시 기준 줄(최종 검토 B3): 빈 곳을 "반지하 없음"으로 읽지 않게. 기준 = meta.json thresholds(cell_min_p4 5, dong_min_p4 30.
// 공개 칸 = 반지하 주택 5곳 이상이고 다수 동이 공개 동, export.cell_rows). ④ 구역 지도 주석(view_dong CARD_TEXT.cellNote)과 같은 기준.
// '빈 곳 ='은 줄바꿈 없는 빈칸(U+00A0)으로 묶는다(후속 수정 M6: 떠 있는 카드에서 다음 줄이 "= …"로 시작하거나 "빈"만 앞 줄에 남지 않게)
export const LEGEND_SHOWN = '표시 = 반지하 주택 5곳 이상인 100m 구역(반지하 주택 30곳 이상인 동) · 빈\u00a0곳\u00a0= 표시 기준 미만 또는 반지하 주택 없음';
export const SCENARIO_LABEL = '강우 시나리오';
// 메뉴 이름 = scenario.rainScenarioName(표지·문안과 같은 이름). 12-13 사용자 결정 순서(맨 앞 = 기본 state.DEFAULT_STATE.rain): 기상청 예보
// 앞으로 3일 → 앞으로 24시간 → 예보 가정(시연) 둘 → 과거 호우 재현 둘 → 가상 강우 집중 → 적용 안 함(구 전체 60mm 같은 비). 메뉴 값은 해시 토큰과 같다(state.js)
export const SCENARIO_OPTIONS = Object.freeze([
  Object.freeze(['fcall', '기상청 예보 앞으로 3일(4–7일은 비 올 가능성)']), Object.freeze(['fc24', '기상청 예보 앞으로 24시간']),
  Object.freeze(['fx40', '예보 가정(시연): 이틀 뒤 시간당 40mm']), Object.freeze(['fx60', '예보 가정(시연): 이틀 뒤 시간당 60mm']),
  Object.freeze(['p2022', '과거 호우 재현 2022.8.8']), Object.freeze(['p2025', '과거 호우 재현 2025.8.13']),
  Object.freeze(['storm', '가상 강우 집중']), Object.freeze(['none', '적용 안 함'])]);
// 메뉴 값 ↔ 예보 강우 종류(state.js 토큰과 같다)
const FORECAST_CHOICES = Object.freeze({
  fc24: Object.freeze({ kind: 'forecast', mode: 'h24' }), fcall: Object.freeze({ kind: 'forecast', mode: 'all' }),
  fx40: Object.freeze({ kind: 'fxassume', mm: 40 }), fx60: Object.freeze({ kind: 'fxassume', mm: 60 }),
});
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

const ABOVE_MM = 80; // 이 값을 넘는 강우는 학습 자료가 드물다(scenario.js scenarioNotes와 같은 값)
export const SELECTED_GU_WEIGHT = 5; // 고른 구 경계(다른 구 경계는 map.js 2.5). ③ 범례 구 경계 견본도 이 굵기다
const FIT_PAD = [12, 12]; // 칸을 받기 전 구 경계 맞춤(대체)
// 공개 칸 범위 맞춤(최종 검토 Important 1, 화면 v3 Task 3에서 다시 정함): 오른쪽 위 시나리오 표지(위 44), 오른쪽 아래 확대·축소 단추
// 40px 묶음 + 여백(오른쪽 60, map.createMap)과 지도 출처란(아래 24)을 비켜 둔다. 왼쪽 위에는 조작 단추가 없어 왼쪽은 16이다.
// 줌은 map.createMap의 zoomSnap 0.25 단위다. 칸이 몇 개뿐인 구에서 지나치게 당기지 않게 최대 줌 15
export const FIT_CELLS = Object.freeze({ paddingTopLeft: [16, 44], paddingBottomRight: [60, 24], maxZoom: 15 });
// 넓은 화면(1200px 이상)에서 범례 카드가 지도 왼쪽 아래에 떠 있을 때(main.css .map-legend) 비켜 둘 자리 [너비, 높이] px.
// 카드 위치(왼쪽·아래 10px) + 카드 크기(2026-12-07 Chrome·맑은 고딕 측정. 후속 수정 M1·M6으로 표시 기준 줄이 두 목록 아래 전폭 줄이 되고
// '빈 곳 ='을 묶어 그 줄이 3줄 → 4줄: 점검 순위 범례 250×287, 강우 분포 범례 250×329, 둘 중 큰 값. 폭은 main.css에서 250px로 묶음.
// 1536×864·1920×1080 같은 값) + 칸과 띄울 12px(다른 글꼴로 카드가 조금 커져도 칸이 카드 밑에 들어가지 않게). 범례 글자·견본을 바꾸면 다시 잰다
export const LEGEND_ROOM = Object.freeze([272, 351]);
// 범례 카드를 지도 위에 띄워도 되는 줌 손실(수정 2회차 컨트롤러 판정): 0.25(줌 한 단계)면 100m 구역 약 6.6px → 5.6px로 단계 색이 구별된다.
// 0.5 이상(강남구 1200px 창 6px → 4px)이면 카드를 지도 아래에 둔다
export const LEGEND_MAX_ZOOM_LOSS = 0.25;
// 띠 범례(최종 수정 E, 화면 검토 I1): 카드를 띄우면 줌을 0.25보다 많이 잃는 구(1536×864의 관악·중구·구로·동작)에서 범례를 지도 아래 끝의
// 띠로 띄운다(main.css .legend-strip: 지도 출처란 위 bottom 26px, 오른쪽은 확대·축소 단추 자리 right 80px을 비움, 칸과 띄울 gap 8px).
// 띠가 잃는 줌이 0.25 이하이거나 맞춘 줌이 STRIP_MIN_ZOOM 이상(100m 구역 약 6.6px = 1536×864 은평구 기본 화면과 같은 크기)이면 띄우고,
// 그 밖(좁은 창의 넓은 구)은 전처럼 지도 아래 카드다
export const LEGEND_STRIP = Object.freeze({ bottom: 26, gap: 8, right: 80 });
export const STRIP_MIN_ZOOM = 13;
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

/**
 * 범례 카드를 지도 위에 띄울지와 공개 칸 범위 맞춤 여백. 카드를 띄울 수 있으면(넓은 화면, room) 칸이 카드 밑에 들어가지 않게 FIT_CELLS의
 * 왼쪽에 카드 너비를 더한 여백과 아래에 카드 높이를 더한 여백 중 줌이 높은 쪽을 고른다(같으면 왼쪽. Leaflet 여백은 변마다라 모서리 하나만
 * 비울 수 없다). 그 줌이 카드 없는 맞춤(FIT_CELLS, 카드가 지도 아래에 있을 때와 같은 지도 크기)보다 LEGEND_MAX_ZOOM_LOSS(0.25)를 넘게
 * 낮으면 띄우지 않는다: { float: false, options: FIT_CELLS }(화면 v3 Task 3 수정 1·2회차: 카드를 띄워서 100m 구역이 크게 작아지지 않게,
 * 그러면서 1536×864 시나리오 화면에서도 범례가 첫 화면에 들게).
 * 가로로 넓은 지도에 남북으로 긴 구는 왼쪽 여백이 줌을 깎지 않아 띄우고, 지도가 좁거나 구가 동서로 아주 넓으면 카드는 지도 아래로 간다.
 * room이 null이면(좁은 화면) 띄우지 않는다.
 * 최종 수정 E: 카드를 띄울 수 없으면 띠 범례를 본다. strip = 띠가 차지하는 지도 아래 끝 높이(px, 띠 자리 + 띠 높이 + 간격, 부르는 쪽이 잰다)면
 * 아래 여백을 그만큼(지도 출처란 24 이상) 둔 맞춤의 줌이 카드 없는 줌보다 LEGEND_MAX_ZOOM_LOSS 이하로 낮거나 STRIP_MIN_ZOOM 이상일 때
 * { float: true, strip: true, options }. strip이 null이면 띠를 보지 않는다.
 * @param {readonly number[] | null} room LEGEND_ROOM 또는 null
 * @param {(opts: object) => number} zoomFor 그 여백으로 맞출 때의 줌(부르는 쪽이 Leaflet getBoundsZoom과 maxZoom으로 계산. 0.25 단위)
 * @param {number | null} [strip]
 * @returns {{float: boolean, strip?: true, options: object}}
 */
export function cellFitPlan(room, zoomFor, strip = null) {
  const flat = { float: false, options: FIT_CELLS };
  if (!room) return flat;
  const [tl, br] = [FIT_CELLS.paddingTopLeft, FIT_CELLS.paddingBottomRight];
  const left = { ...FIT_CELLS, paddingTopLeft: [tl[0] + room[0], tl[1]] };
  const below = { ...FIT_CELLS, paddingBottomRight: [br[0], br[1] + room[1]] };
  const best = zoomFor(below) > zoomFor(left) ? below : left;
  const base = zoomFor(FIT_CELLS);
  if (zoomFor(best) >= base - LEGEND_MAX_ZOOM_LOSS) return { float: true, options: best };
  if (strip === null) return flat;
  const band = { ...FIT_CELLS, paddingBottomRight: [br[0], Math.max(br[1], strip)] };
  const z = zoomFor(band);
  return z >= base - LEGEND_MAX_ZOOM_LOSS || z >= STRIP_MIN_ZOOM ? { float: true, strip: true, options: band } : flat;
}

/**
 * 공개 칸 맞춤 줌(fitMap이 cellFitPlan에 넘기는 zoomFor의 한 여백). 여백 합(pad = [가로, 세로] px)이 지도 크기(size)보다 크거나 같으면 그 여백으로는
 * 맞출 자리가 없으므로 -Infinity(cellFitPlan이 고르지 않는다). Leaflet getBoundsZoom은 이때 음수 비율 → NaN → Infinity → 최대 줌을 돌려줘, 지도가
 * 낮을 때(12-13 다가오는 비 띠로 1536×864 지도 약 404px) 범례 카드 아래 여백(419px) 맞춤이 뽑혀 구 한 귀퉁이를 줌 15로 보였다(Chrome 실측).
 * 자리가 있으면 boundsZoom()(Leaflet getBoundsZoom)을 maxZoom 이하로 돌려준다
 * @param {number[]} size [가로, 세로] 지도 크기 px
 * @param {number[]} pad [가로, 세로] 여백 합 px
 * @param {() => number} boundsZoom
 * @param {number} maxZoom
 */
export function paddedZoom(size, pad, boundsZoom, maxZoom) {
  if (!(size[0] - pad[0] > 0 && size[1] - pad[1] > 0)) return -Infinity;
  return Math.min(maxZoom, boundsZoom());
}

/**
 * 범례 행 [{key, color, border, label}]: 최우선(가장 진함) → 우선 → 차순위 → 그 외. 라벨의 백분율은 tiers.TIERS의 누적 기준이다.
 * border = 견본 테두리 색 = 지도 칸 선 색: 단계 칸은 칸 기본 선(map.js CELL_BASE, 동 경계 색), 그 외 칸은 map.CELL_OTHER_LINE(tierStyle)
 */
export function legendRows() {
  const rows = TIERS.map((t, i) => ({
    key: t.key, color: TIER_COLORS[t.key], border: DONG_LINE_COLOR,
    label: i === 0 ? `${t.label} (반지하 주택 상위 ${t.pct}%)` : `${t.label} (${TIERS[i - 1].pct}–${t.pct}%)`,
  }));
  return [...rows, { key: OTHER.key, color: TIER_OTHER_COLOR, border: CELL_OTHER_LINE.color, label: OTHER.label }];
}

// 구간 k의 숫자 범위(각 구간은 아래 경계를 포함한다)
function rangeLabel(breaks, k) {
  if (k === 0) return `${breaks[0]} 미만`;
  if (k === breaks.length) return `${breaks[k - 1]} 이상`;
  return `${breaks[k - 1]}–${breaks[k]}`;
}

/**
 * 강우 분포 범례 행 [{color, border, label}]. 위에서부터 많은 순(colors.RAIN_BREAKS 구간).
 * border = 칸 기본 선 색(강우 분포 보기는 그 외 칸 선도 빼고 모든 칸이 칸 기본 선이다, rainStyle)
 */
export function rainLegendRows() {
  return RAIN_COLORS.map((color, k) => ({ color, border: DONG_LINE_COLOR, label: rangeLabel(RAIN_BREAKS, k) })).reverse();
}

/**
 * ③ 범례 내용: 제목, 색 행(점검 순위 보기는 단계, 강우 분포 보기는 강우 구간), 선 줄(검은 테두리 = 점검 범위, 순위 밖 구역 안내),
 * 구 경계 선 줄 guLine(고른 구 경계와 같은 색·굵기. 지도에서 가장 굵은 선이 무엇인지 범례가 말한다, 화면 v3 Task 3 수정 1회차).
 * 점검 범위 견본 바탕은 보기와 무관하게 흰색이다(doubleLineSwatch).
 * 순위를 매기지 못한 그리기(ranked false, tierModel 가드)는 null: 단계·테두리 줄을 숨긴다(지도는 모두 회색이고 안내 한 줄이 설명한다, F16).
 * @param {'risk_gu'|'rain'} view mapView 값
 * @param {boolean} ranked
 * shown = 표시 기준 줄(LEGEND_SHOWN, 최종 검토 B3).
 * @returns {{caption: string, rows: Array<{color: string, border: string, label: string}>, lines: readonly string[],
 *   guLine: {label: string, color: string, weight: number}, shown: string} | null}
 */
export function legendModel(view, ranked) {
  if (!ranked) return null;
  const guLine = { label: LEGEND_GU_LINE, color: GU_LINE_COLOR, weight: SELECTED_GU_WEIGHT };
  return view === 'rain'
    ? { caption: RAIN_LEGEND_CAPTION, rows: rainLegendRows(), lines: LEGEND_LINES, guLine, shown: LEGEND_SHOWN }
    : { caption: LEGEND_CAPTION, rows: legendRows(), lines: LEGEND_LINES, guLine, shown: LEGEND_SHOWN };
}

/**
 * 지도 위 시나리오 표지(시나리오 이름만, 화면 v3 §6.3). 강우 시나리오를 적용하지 않으면 null.
 * 모르는 강우 종류는 RangeError(scenario.rainScenarioName).
 */
export function scenarioTag(rain) {
  const name = rainScenarioName(rain);
  return name === null ? null : `강우 시나리오 적용 중(${name})`;
}

/**
 * 칸 하나의 지도 스타일. 색은 단계로 고정(최우선이 가장 진함, 그 외는 연한 회색)이고, 점검 범위 안이면 border: true
 * (map.tierCellLayer가 굵은 이중선 테두리를 칸 위 겹층으로 그린다). 그 외 칸은 line: map.CELL_OTHER_LINE(1px 진회색 칸 선)을 더해
 * 옅은 배경지도 위에서도 칸이 보이게 한다(화면 v3 수정 1회차). 모르는 단계는 RangeError.
 * @param {string} tier 't1' | 't2' | 't3' | 't0'
 * @param {boolean} isInScope tiers.inScope(tier, budgetPct)
 * @returns {{tier: string, fillColor: string, border: boolean, line?: {color: string, weight: number}}}
 */
export function tierStyle(tier, isInScope) {
  if (tier === OTHER.key) return { tier, fillColor: TIER_OTHER_COLOR, border: isInScope === true, line: CELL_OTHER_LINE };
  if (typeof tier === 'string' && Object.hasOwn(TIER_COLORS, tier)) return { tier, fillColor: TIER_COLORS[tier], border: isInScope === true };
  throw new RangeError(`unknown tier: ${tier}`);
}

/**
 * 강우 분포 보기의 칸 스타일: 단계 스타일(tierStyle)에서 채움만 강우 구간 색으로 바꾸고, 그 외 칸 선(line)은 뺀다
 * (칸 선 모양으로 단계가 드러나지 않게). 점검 범위 테두리(border)는 그대로 둔다.
 * @param {{tier: string, border: boolean}} s tierStyle 결과
 * @param {number} mm 칸 강우(scenario.cellRainMm)
 * @returns {{tier: string, fillColor: string, border: boolean}}
 */
export function rainStyle(s, mm) {
  return { tier: s.tier, fillColor: rainColor(mm), border: s.border };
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

/** 강우 시나리오 메뉴 값(SCENARIO_OPTIONS의 키): none | storm | 프리셋 id | fc24·fcall(기상청 예보) | fx40·fx60(예보 가정). */
export function scenarioKey(rain) {
  if (rain.kind === 'forecast' || rain.kind === 'fxassume') {
    const key = Object.keys(FORECAST_CHOICES).find((k) => FORECAST_CHOICES[k].kind === rain.kind
      && (rain.kind === 'forecast' ? FORECAST_CHOICES[k].mode === rain.mode : FORECAST_CHOICES[k].mm === rain.mm));
    if (key === undefined) throw new RangeError(`unknown ${rain.kind} rain: ${rain.mode ?? rain.mm}`);
    return key;
  }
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
  if (Object.hasOwn(FORECAST_CHOICES, key)) return { ...FORECAST_CHOICES[key] };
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

// ---- 기상청 예보·예보 가정(시연)(예보 Task 5) ----
// 구역 강우 = 격자 중심 32개 보간(forecast.idwMm). 보간값은 구 안 순위·강우 분포·구역 상세에 쓴다. 권고 단계(forecast.actionLevel)·강도 안내
// (forecast.rateFor)·알림의 최대 M은 구를 덮는 예보 격자(구 안 구역마다 가장 가까운 격자)의 원 예보값 최대다(최종 수정 A, Ruling 22: 보간 최대는
// 국지 최대를 깎아 기상청 "50.0mm 이상"·"30.0~50.0mm" 예보에서 한 단계 낮게 나왔다). 화면의 최대값은 shownMm(소수 1자리, 단계 경계를 넘어 보이지 않음)이다.
// M이 10mm 미만이면 기본 순위(강우 미적용)로 줄 세운다: 표 보간은 10mm 미만을 10mm 단계로 읽어 기본 순위와 단계가 다른 구역이 생길 수 있다
// (실자료 강남구 2곳, Review Focus 4. 판정 값을 알림에 보이는 M과 같게 둔다).
// 그리기 함수(tierModel·inspectionNotices·view_panel.panelModel)에는 resolveRain이 낸 강우만 넘긴다: 구 모든 구역 값이 붙은 예보 강우이거나,
// 받는 데 실패하면 강우 미적용(Task 4 검토: 구역 값 없는 예보 강우의 영문 RangeError가 오류 띠로 가지 않게)
// 지도 위 알림은 한 줄이다(수정 1회차 시각 검토 I2: 1536×864에서 지도·범례 아래 끝이 첫 화면 안). 설명 줄은 권고 상자 끝 안내(forecastBoxNotes)로 둔다.
// 12-13: ③은 예보 안내 줄(forecastNotices)을 지도 위 알림 자리 대신 "다가오는 비" 띠의 머리 줄·근거 줄(upcomingHead·upcomingSub)로 보인다(④는 그대로)
export const FORECAST_LOADING = '기상청 예보를 불러오는 중입니다.';
// 4–7일 뒤 상자에서 중기예보를 받는 동안(순위는 기다리지 않는다, 12-13 rf-review I1)
export const MIDTERM_LOADING = '기상청 중기예보를 불러오는 중입니다.';
// 실패 줄: 지도에 무엇을 보이는지 함께 말한다(시각 검토 M1)
export const forecastFailedText = (reason) => `기상청 예보를 불러오지 못했습니다(${reason}). 강우 미적용 순위를 표시합니다.`;
const GRIDS_FAILED = '예보 격자 위치 자료를 불러오지 못함';
const FORECAST_LINES = Object.freeze({
  grid: '예보 격자 5km → 구 안 강우 차이는 작고 구 사이 차이가 큽니다.',
  tiny: '예보 강우가 적어 기본 순위와 같음',
  week: '앞으로 3일 = 1시간 단위 단기예보가 있는 기간(약 3일) 안의 최대입니다.',
  assume: '서울 전체에 같은 비를 넣어 구 안 순서는 거의 그대로입니다.',
});
const NONE_RAIN = Object.freeze({ kind: 'none' });
// 화면에 보이는 강우 shownMm·10mm 기준 TINY_FORECAST_MM은 forecast.js에 있다(구역 상세 view_panel도 같은 규칙, 최종 수정 D3). 여기서 다시 내보낸다
export { shownMm, TINY_FORECAST_MM };

/**
 * 예보 안내 줄(지도 위 알림 자리, 한 줄). 실제 예보는 구를 덮는 예보 격자(구 안 구역마다 가장 가까운 격자)의 원 예보값 최대와 그 격자의 원문
 * (단계 근거와 같은 값. 10mm 미만이면 기본 순위와 같다는 말을 붙인다), 가정이면 가정 값과 그 원문 구간.
 * @param {{maxMm: number, nearestRaw: string | null, baseLabel?: string | null, mode: 'h24'|'all'|'assume'}} p
 *   발표 표기(baseLabel)는 지도 표지·문안이 보이므로 이 줄에는 쓰지 않는다
 */
export function forecastNotices({ maxMm, nearestRaw, mode }) {
  const mm = shownMm(maxMm);
  const raw = nearestRaw ?? '–';
  if (mode === 'assume') return [`가정 값: 서울 전체 시간당 ${mm}mm(기상청 예보 구간 ${raw}에 해당)`];
  const tiny = maxMm < TINY_FORECAST_MM ? ` · ${FORECAST_LINES.tiny}` : '';
  return [`구를 덮는 예보 격자 최대 시간당 ${mm}mm · 원문 ${raw}${tiny}`];
}

/** 권고 상자 끝 설명 줄(합니다체): 앞으로 24시간 = 5km 격자, 앞으로 3일 = 기간 + 5km 격자, 예보 가정 = 같은 비라 순서 거의 그대로. */
export function forecastBoxNotes(mode) {
  if (mode === 'assume') return [FORECAST_LINES.assume];
  return mode === 'all' ? [FORECAST_LINES.week, FORECAST_LINES.grid] : [FORECAST_LINES.grid];
}

const pctText = (x) => String(Math.round(x * 1000) / 10);

// 강도 안내 줄 끝 단서(수정 1회차 Ruling 19): 기록의 뜻과 비율의 뜻. "침수 확률 아님"은 담당자 탭 금지어의 허용 꼴이다
const RATE_CAVEAT = '피해 신청·조사 기록 기준, 침수 확률 아님';
const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);

/**
 * 강도 안내 줄의 본문(예보 Task 6, 수정 1회차 Ruling 19–21). 연도는 자료의 years(rate.years)를 기간 표기("2020–2024년", 사용자 지시 12-12)로 쓴다.
 * - 학습 호우에 그 구간 강우가 없으면(n 0) ⑥-4와 같은 "학습 호우에 이 강우를 겪은 반지하 주택 없음"
 * - 기록 수 "1–4" 칸은 "기록 수 1–4(비율 생략)"
 * - 공개 기록 수(format.isContractRecord의 0 | 5 이상 정수)이고 비율이 숫자인 칸만 비율을 말한다: "… 중 0.074% 침수 기록(80mm 이상 구간 12.6%)
 *   · 이 구간 기록의 10.7%가 2022년 · 피해 신청·조사 기록 기준, 침수 확률 아님". 괄호 = 비교점(rate.top, 이 구간이 그 구간이면 "구간 중 가장 높음")
 * - 그 밖(2차 가림 "가림"·계약 밖 값)은 "기록 수 비공개". 2차 가림 칸에 공개 값으로 구한 상한(rate.rate_max)이 있으면 "… 중 0.017% 이하 침수 기록"과
 *   비교점·단서를 붙인다(Ruling 20. 점 값은 없다). 계약 밖 기록 수는 비율·상한을 넣어 와도 내지 않는다(가림 쪽으로 실패, ⑥-4 표와 같다)
 * 기록 비율은 forecast.ratePct(1% 미만 유효숫자 2자리), 상한은 forecast.ratePctMax(같은 자릿수로 올림), 2022년 몫은 소수 1자리 %다
 */
function rateBody(rate) {
  const ys = Array.isArray(rate.years) ? rate.years : [];
  const years = !ys.length ? '' : ys.length === 1 ? `${ys[0]}년 ` : `${Math.min(...ys)}–${Math.max(...ys)}년 `;
  const who = `${years || '학습 자료에서 '}같은 강우를 겪은 반지하 주택 중`;
  const ref = (self) => {
    if (!rate.top || !isNumber(rate.top.rate)) return '';
    return self && rate.top.bin === rate.bin ? '(구간 중 가장 높음)' : `(${rate.top.bin} 구간 ${ratePct(rate.top.rate)}%)`;
  };
  if (rate.n === 0) return `${years}학습 호우에 이 강우를 겪은 반지하 주택 없음`;
  if (rate.k === MASK_RANGE) return `기록 수 ${MASK_RANGE}(비율 생략)`;
  if (isContractRecord(rate.k) && typeof rate.k === 'number' && isNumber(rate.rate)) {
    const share = isNumber(rate.share2022) ? ` · 이 구간 기록의 ${pctText(rate.share2022)}%가 2022년` : '';
    return `${who} ${ratePct(rate.rate)}% 침수 기록${ref(true)}${share} · ${RATE_CAVEAT}`;
  }
  if (rate.k === MASKED && isNumber(rate.rate_max)) return `기록 수 비공개 · ${who} ${ratePctMax(rate.rate_max)}% 이하 침수 기록${ref(false)} · ${RATE_CAVEAT}`;
  return '기록 수 비공개';
}

/**
 * 권고 단계 상자(설계 6.7). 단계 이름, 제안 점검 범위와 적용 단추(data-apply-budget = 범위 %, 평상은 단추 없음), 단계 기준 한 줄, 강도 안내 한 줄
 * (rate = forecast.rateFor 결과, 자료가 없으면 null → 줄 없음. 본문은 rateBody), 끝에 설명 줄(notes = forecastBoxNotes). 지금 점검 범위(budget, 0.05·0.1·0.2)가
 * 제안 범위 이상이면 단추 대신 "지금 범위가 제안 범위 이상입니다."(최종 수정 G1). 범위는 단추로만 바뀐다(자동으로 바꾸지 않는다).
 * "사전 점검·연락"은 한 덩어리로 줄을 바꾸지 않는다(시각 검토 M5).
 * title false(12-13 "다가오는 비" 띠): 제목 줄 "권고 단계: …"를 뺀다(단계 이름은 띠 머리 줄 upcomingHead에 한 번). 나머지 줄은 같다.
 * more(12-13 후속, 띠를 낮게): 요약 글자를 주면 단계 기준·강도 안내·설명 줄을 그 요약의 접힌 상자(<details class="action-more">, 기본 접힘)에 넣는다.
 * 범위 줄·적용 단추·단추 안내는 상자 밖에 그대로 보인다. 줄 글자·순서는 같다
 */
export function actionBoxHtml(action, rate, budget = null, notes = [], { title = true, more = null } = {}) {
  const out = title ? [`<p class="action-title">권고 단계: ${esc(action.label)}</p>`] : [];
  if (action.budget === null) {
    out.push('<p class="action-line">점검 범위는 지금 고른 범위 그대로입니다.</p>');
  } else {
    const pct = Math.round(action.budget * 100);
    const name = BUDGET_OPTIONS.find(([p]) => p === pct)?.[1] ?? `${pct}%`;
    out.push(`<p class="action-line">제안 점검 범위: ${esc(name)}(반지하 주택 상위 ${pct}%)</p>`);
    // 최종 수정 G1(코드 검토 M2): 지금 범위가 제안 범위 이상이면 단추 대신 한 줄(단추가 범위를 줄이지 않게)
    if (budget !== null && Math.round(budget * 100) >= pct) out.push('<p class="action-line">지금 범위가 제안 범위 이상입니다.</p>');
    else out.push(`<button type="button" data-apply-budget="${pct}">제안 범위 적용</button>`, '<p class="note">점검 범위는 단추를 눌러야 바뀝니다.</p>');
  }
  const detail = ['<p class="note">단계 기준: 구를 덮는 예보 격자 최대 시간당 30mm 이상 → 사전 연락, 50mm 이상 → <span class="nowrap">사전 점검·연락</span>'
    + '(기상청 예보 구간 경계와 같음)</p>'];
  if (rate) detail.push(`<p class="action-rate">강도 안내(시간당 ${esc(rate.bin)} 구간): ${esc(rateBody(rate))}</p>`);
  detail.push(...notes.map((t) => `<p class="note">${esc(t)}</p>`));
  if (more === null) return [...out, ...detail].join('');
  return [...out, `<details class="action-more"><summary>${esc(more)}</summary>`, ...detail, '</details>'].join('');
}

const WEEKDAYS = '일월화수목금토';
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
function dayLabel(date) {
  const m = typeof date === 'string' ? date.match(DATE_RE) : null;
  if (!m) return String(date ?? '');
  const [y, mo, d] = m.slice(1).map(Number);
  return `${mo}월 ${d}일(${WEEKDAYS[new Date(Date.UTC(y, mo - 1, d)).getUTCDay()]})`;
}
// 오전·오후 하나: "흐림 30%"(날씨·비 올 가능성 중 있는 것), 둘 다 없으면 "–"
function halfText(h) {
  const bits = [typeof h?.wf === 'string' && h.wf !== '' ? h.wf : null, Number.isFinite(h?.pop) ? `${h.pop}%` : null].filter(Boolean);
  return bits.length ? bits.join(' ') : '–';
}

/**
 * 4–7일 뒤 상자(기상청 예보 앞으로 3일): 날짜별 오전·오후 날씨와 비 올 가능성(중기예보, 정량 예보 없음).
 * 중기예보를 받지 못했으면(mid null) 다른 실패 줄과 같은 합니다체 한 줄(시각 검토 M4). 서버 글자는 이스케이프한다.
 * loading true(12-13 rf-review I1): 아직 받는 중 → "기상청 중기예보를 불러오는 중입니다." 한 줄(순위는 먼저 그린다)
 */
export function midtermHtml(mid, loading = false) {
  const title = '<p class="midterm-title">4–7일 뒤 비 올 가능성·날씨(기상청 중기예보)</p>';
  if (loading) return `${title}<p class="note">${esc(MIDTERM_LOADING)}</p>`;
  if (!mid || !Array.isArray(mid.days) || mid.days.length === 0) return `${title}<p class="note">기상청 중기예보를 불러오지 못했습니다.</p>`;
  const items = mid.days.map((d) => `<li data-mid-day="${esc(d?.date)}">${esc(`${dayLabel(d?.date)} 오전 ${halfText(d?.am)} · 오후 ${halfText(d?.pm)}`)}</li>`);
  return `${title}<ul class="midterm-days">${items.join('')}</ul><p class="note">정량 예보 없음 · 오전·오후 날씨와 비 올 가능성(%)만 표시</p>`;
}

// ---- 다가오는 비 띠(12-13 사용자 결정: "가까운 미래 비가 오니까 그전에 어디부터 점검해야 한다"가 이 화면의 메인) ----
// 입력 줄 아래·지도 격자(.s3-grid) 위 전폭 상자(index.html #s3-upcoming). 기상청 예보·예보 가정을 적용해 그렸을 때만 보인다(예보 밖 시나리오·
// 예보 실패·받는 중에는 감춘다: 지금까지와 같은 정보). 머리 줄(upcomingHead) · 근거 줄(upcomingSub, 기상청 예보만) · 권고 상자(제목 없이) · 4–7일 뒤 상자
export const UPCOMING_LABEL = '다가오는 비';
// 띠 안 접힌 상자 요약(12-13 후속): 단계 기준·강도 안내·설명 줄을 기본으로 접어 띠를 낮게 둔다(actionBoxHtml more)
export const UPCOMING_MORE = '예보 기준·강도 안내';
const FORECAST_SPAN = Object.freeze({ h24: '기상청 단기예보 앞으로 24시간', all: '기상청 단기예보 앞으로 3일' });
const AT_RE = /^(\d{4}-\d{2}-\d{2})T(\d{2}):\d{2}\+09:00$/;

/** 예보 시각(서버 at, 'YYYY-MM-DDTHH:MM+09:00' 한국 시각) → "12월 15일(화) 15시"(4–7일 뒤 상자의 날짜 표기 dayLabel + 시). 꼴이 다르면 null. */
export function atLabel(at) {
  const m = typeof at === 'string' ? at.match(AT_RE) : null;
  return m ? `${dayLabel(m[1])} ${Number(m[2])}시` : null;
}

/**
 * 띠 머리 줄. p = applyForecast 결과(mode·maxMm·maxAt·nearestRaw·action), guName = 고른 구 이름.
 * - 기상청 예보: "다가오는 비 · 은평구 · 기상청 단기예보 앞으로 3일: 최대 시간당 33.4mm(12월 15일(화) 15시) → 사전 연락 권고".
 *   최대 = 구를 덮는 예보 격자의 원 예보값 최대(단계 근거와 같은 값, 화면 글자는 shownMm), 때 = 그 격자에서 그 최대가 예보된 시각(서버 at:
 *   같은 값이면 이른 시각). 0mm면(비 없음) 때를 붙이지 않고, 시각을 읽지 못해도 뺀다
 * - 예보 가정: 지금 가정 안내 문구(forecastNotices 'assume')를 그대로 머리로: "다가오는 비 · 은평구 · 가정 값: 서울 전체 시간당 40mm(…에 해당) → 사전 연락 권고"
 * 모르는 예보 방식은 RangeError
 */
export function upcomingHead({ mode, maxMm, maxAt, nearestRaw, action }, guName) {
  const lead = `${UPCOMING_LABEL} · ${guName}`;
  if (mode === 'assume') return `${lead} · ${forecastNotices({ maxMm, nearestRaw, mode })[0]} → ${action.label}`;
  if (!Object.hasOwn(FORECAST_SPAN, mode)) throw new RangeError(`unknown forecast mode: ${mode}`);
  const mm = shownMm(maxMm);
  const when = mm > 0 ? atLabel(maxAt) : null;
  return `${lead} · ${FORECAST_SPAN[mode]}: 최대 시간당 ${mm}mm${when ? `(${when})` : ''} → ${action.label}`;
}

/**
 * 띠 근거 줄(기상청 예보만, 명사형): 머리 줄의 최대가 무엇인지와 그 격자의 기상청 원문. 10mm 미만이면 순위가 기본 순위와 같다는 말을 붙인다
 * (지도 위 알림 자리에 있던 forecastNotices 줄의 내용). 예보 가정은 null(머리 줄이 원문 구간을 말한다)
 */
export function upcomingSub({ mode, maxMm, nearestRaw }) {
  if (mode === 'assume') return null;
  const tiny = maxMm < TINY_FORECAST_MM ? ` · ${FORECAST_LINES.tiny}` : '';
  return `구를 덮는 예보 격자 중 최대 · 원문 ${nearestRaw ?? '–'}${tiny}`;
}

/**
 * 예보(또는 가정) fc를 구 칸에 붙인다(순수). fc = forecast.fetchForecast·syntheticForecast 결과({base, grids: 좌표 붙은 격자}).
 * @returns {{rain: object, rankRain: object, maxMm: number, maxAt: string|null, nearestRaw: string|null, mode: 'h24'|'all'|'assume',
 *   action: object, notices: string[], mid: object|null|undefined}}
 *   rain = 상태 강우 + mmById(구 모든 구역) + baseLabel(실제 예보 발표 표기), rankRain = 순위에 쓰는 강우(10mm 미만이면 강우 미적용),
 *   maxAt = 최대를 낸 덮는 격자에서 그 최대가 예보된 시각(서버 at, 다가오는 비 머리 줄의 때), mode = 안내 방식(예보 가정은 'assume'),
 *   mid = 앞으로 3일이면 중기예보(못 받았으면 null), 그 밖에는 undefined
 */
export function applyForecast(rain, cells, fc, mid) {
  const mode = rain.kind === 'forecast' ? rain.mode : 'h24';
  const mmById = new Map();
  const cover = new Set(); // 구를 덮는 예보 격자 = 구 안 구역마다 가장 가까운 격자
  for (const c of cells) {
    mmById.set(c.id, idwMm(c.ll, fc.grids, mode));
    cover.add(nearestGrid(c.ll, fc.grids));
  }
  // 최종 수정 A(Ruling 22): 단계·강도 안내·10mm 판정·알림의 최대 = 덮는 격자의 원 예보값 최대(같으면 격자 순서 앞). 보간값은 구 안 순위에만 쓴다
  let top = null;
  for (const g of fc.grids) if (cover.has(g) && (top === null || g[mode].mm > top[mode].mm)) top = g;
  const maxMm = top ? top[mode].mm : 0; // 반올림하지 않는다(화면 글자만 shownMm)
  const nearestRaw = top ? top[mode].raw : null;
  const baseLabel = rain.kind === 'forecast' ? forecastBaseLabel(fc.base) : null;
  const attached = { ...rain, mmById, baseLabel };
  const noteMode = rain.kind === 'fxassume' ? 'assume' : mode;
  return {
    rain: attached,
    rankRain: maxMm < TINY_FORECAST_MM ? { ...NONE_RAIN } : attached,
    maxMm,
    maxAt: top ? top[mode].at ?? null : null,
    nearestRaw,
    mode: noteMode,
    action: actionLevel(maxMm),
    notices: forecastNotices({ maxMm, nearestRaw, baseLabel, mode: noteMode }),
    boxNotes: forecastBoxNotes(noteMode),
    mid: rain.kind === 'forecast' && rain.mode === 'all' ? (mid ?? null) : undefined,
  };
}

/**
 * 그리기 직전 강우 해석(③·④ 공용). 기상청 예보·예보 가정이 아니면 그대로 돌려준다. 예보는 src.forecast(격자 좌표)로 받고(앞으로 3일은 중기예보도.
 * 중기예보 실패는 4–7일 뒤 상자에 실패 줄만), 가정은 격자 좌표와 지금 시각으로 만든다(서버 호출 없음).
 * 격자 좌표나 예보를 받지 못하면 강우 미적용으로 그리게 { rain: none, failed: 이유 }를 돌려준다(다른 시나리오에는 영향 없음).
 * 12-13 rf-review I1: 중기예보는 단기예보와 같이 요청하되 순위를 붙잡지 않는다. 단기예보(또는 그 실패)가 정해질 때 중기예보가 이미 와 있으면 mid에
 * 넣고, 아직이면 mid = null과 midPending(중기예보가 오거나 실패·3초 시간 제한으로 끝나면 이 결과의 mid를 채우고 midPending을 null로 바꾼 뒤
 * 끝나는 약속)을 돌려준다. 화면은 4–7일 뒤 상자에 "불러오는 중"을 보이고 midPending이 끝나면 그 상자만 다시 그린다. 그 밖에는 midPending null
 * @param {{coords: () => Promise<object[]>, forecast: (coords) => Promise<object>, midterm: () => Promise<object>, now: () => Date}} src
 */
export async function resolveRain(rain, cells, src) {
  if (!isForecastRain(rain)) {
    return { rain, rankRain: rain, failed: null, action: null, notices: [], boxNotes: [], maxMm: null, mid: undefined, midPending: null };
  }
  let fc;
  let midP = null;
  try {
    let coords;
    try {
      coords = await src.coords();
    } catch {
      throw new ForecastError(GRIDS_FAILED);
    }
    if (rain.kind === 'fxassume') {
      fc = syntheticForecast(rain.mm, coords, kstOf(src.now()));
    } else {
      if (rain.mode === 'all') midP = startMidterm(src);
      fc = await src.forecast(coords);
    }
  } catch (e) {
    if (!(e instanceof ForecastError)) throw e;
    return { rain: { ...NONE_RAIN }, rankRain: { ...NONE_RAIN }, failed: e.reason, action: null, notices: [], boxNotes: [], maxMm: null, mid: undefined,
      midPending: null };
  }
  const out = { ...applyForecast(rain, cells, fc, null), failed: null, midPending: null };
  if (midP) {
    const now = await Promise.race([midP, Promise.resolve(MID_PENDING)]); // 이미 와 있으면 그 값(먼저 정해진 약속이 이긴다)
    if (now === MID_PENDING) {
      out.midPending = midP.then((m) => {
        out.mid = m;
        out.midPending = null;
        return m;
      });
    } else {
      out.mid = now;
    }
  }
  return out;
}

const MID_PENDING = Symbol('midterm pending');
// 중기예보 요청(실패·시간 제한은 null = 못 받음. 거부되는 약속을 남기지 않는다)
function startMidterm(src) {
  try {
    return Promise.resolve(src.midterm()).then((m) => m ?? null, () => null);
  } catch {
    return Promise.resolve(null);
  }
}

const isForecastRain = (rain) => rain.kind === 'forecast' || rain.kind === 'fxassume';
export const FAIL_REUSE_MS = 60 * 1000;

/**
 * 그리기를 시작할 때 앞 그림의 알림·권고 상자·4–7일 뒤 상자를 바로 비울지(최종 수정 D1, Ruling 24·기능 검토 M1). 마지막으로 그린 구·강우 시나리오
 * (drawn, 없으면 null)와 지금 상태의 구나 시나리오(scenarioKey)가 다르거나, 기상청 예보·예보 가정을 새로 받아야 하면(ready false) true.
 * 같은 구·시나리오에서 점검 범위·구역·보기·가상 강우 집중 값만 바뀐 그리기는 false(상자를 그대로 둔다). 칸 파일을 받는 동안 앞 시나리오의
 * 제안 범위 단추가 남아 다른 시나리오에 범위를 적용하지 않게 한다
 * @param {{gu: string, rain: object} | null} drawn
 * @param {{gu: string, rain: object}} state
 * @param {boolean} ready resolver.ready(state.rain, state.gu)
 */
export function staleOnStart(drawn, state, ready) {
  return !ready || drawn === null || drawn.gu !== state.gu || scenarioKey(drawn.rain) !== scenarioKey(state.rain);
}

/**
 * 강우 해석기(수정 1회차, 코드 검토 Important 2): 같은 구·같은 강우 시나리오(scenarioKey)면 마지막 해석 결과를 다시 쓴다. 점검 범위·구역·지도 색·동만
 * 바뀐 그리기는 다시 받지 않고, 구나 시나리오가 바뀔 때만 다시 해석한다(시간이 지나도 같은 화면에서 발표가 몰래 바뀌지 않는다). 실패는 FAIL_REUSE_MS(60초)
 * 동안 다시 쓰고(누를 때마다 묶음 16개를 다시 받지 않는다) 그 뒤 다음 그리기에서 다시 받는다. 기상청 예보·예보 가정이 아니면 그대로 해석한다.
 * @param {object} src resolveRain의 src
 * @param {() => number} [clock] 지금 시각(ms, 시험용)
 * @returns {{resolve: (rain, gu, cells) => Promise<object>, ready: (rain, gu) => boolean}} ready = 기다리지 않고 바로 그릴 수 있는가
 */
export function createRainResolver(src, clock = () => Date.now()) {
  let last = null; // { key, promise, settled, failedAt }
  const keyOf = (rain, gu) => `${gu}|${scenarioKey(rain)}`;
  const usable = (rain, gu) => last !== null && last.key === keyOf(rain, gu) && (last.failedAt === null || clock() - last.failedAt < FAIL_REUSE_MS);
  return {
    ready: (rain, gu) => !isForecastRain(rain) || (usable(rain, gu) && last.settled),
    resolve(rain, gu, cells) {
      if (!isForecastRain(rain)) return resolveRain(rain, cells, src);
      if (usable(rain, gu)) return last.promise;
      const entry = { key: keyOf(rain, gu), promise: null, settled: false, failedAt: null };
      entry.promise = resolveRain(rain, cells, src).then((r) => {
        entry.settled = true;
        if (r.failed) entry.failedAt = clock();
        return r;
      }, (e) => {
        if (last === entry) last = null; // 코드 오류는 다시 쓰지 않는다(그대로 던져 오류 띠로)
        throw e;
      });
      last = entry;
      return entry.promise;
    },
  };
}

const RESOLVERS = new WeakMap();
/** ctx 하나에 해석기 하나(③·④ 공용: ④로 가도 같은 구·시나리오면 다시 받지 않는다). */
export function rainResolver(ctx) {
  if (!RESOLVERS.has(ctx)) RESOLVERS.set(ctx, createRainResolver(forecastSource(ctx)));
  return RESOLVERS.get(ctx);
}

/** 화면이 쓰는 예보 받기(③·④ 공용). 격자 좌표는 data.js가 한 번 받고, 예보·중기예보는 forecast.js가 페이지 안에서 다시 쓴다. */
export function forecastSource(ctx, fetchFn = globalThis.fetch) {
  return {
    coords: () => ctx.loadForecastGrids(),
    forecast: (coords) => fetchForecast(fetchFn, '/api/forecast', coords),
    midterm: () => fetchMidterm(fetchFn, '/api/midterm'),
    now: () => new Date(),
  };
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

// 이중선 견본 바탕(③·④ 모든 보기): 흰색. 범례 색 행 어느 것과도 같지 않아 견본에서는 선만 뜻을 지닌다(화면 v3 Task 3 수정 1회차:
// 강우 분포 범례에서 "110 이상" 보라 바탕이 "점검 범위 = 110mm 이상"으로 읽힐 수 있었다). 흰 바깥선은 흰 바탕에서 보이지 않고 문구가 말한다
const SWATCH_BG = '#fff';

/**
 * 이중선 테두리의 범례 표본(③·④ 공용). 지도와 같은 굵기의 흰 바깥선과 검은 선을 흰 바탕(SWATCH_BG) 위에 그린다.
 * @param {'line'|'box'} shape line = 선(dashed면 점선), box = 구역 사각형(③·④ 점검 범위 안 구역 테두리, map.SCOPE_LINE)
 * @param {number} weight 검은 선 굵기(px)
 * @param {number} [haloPad] 흰 바깥선이 검은 선 양쪽으로 보이는 폭(px). 기본 map.DOUBLE_LINE.haloPad
 */
export function doubleLineSwatch(shape, weight, dashed = false, haloPad = DOUBLE_LINE.haloPad) {
  const w = 34;
  const h = shape === 'box' ? 24 : 16;
  const halo = { stroke: DOUBLE_LINE.halo, 'stroke-width': weight + 2 * haloPad, fill: 'none' };
  const line = { stroke: DOUBLE_LINE.color, 'stroke-width': weight, fill: 'none', ...(dashed ? { 'stroke-dasharray': PARTIAL_DASH } : {}) };
  const s = svgEl('svg', { class: 'sw-svg', width: w, height: h, viewBox: `0 0 ${w} ${h}`, 'aria-hidden': 'true', focusable: 'false' });
  s.append(svgEl('rect', { x: 0, y: 0, width: w, height: h, fill: SWATCH_BG }));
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
  let drawn = null; // 마지막으로 끝까지 그린 구·강우 시나리오(staleOnStart). 칸·구가 없는 그리기면 null
  let lastStorm = null; // 다른 시나리오에서 가상 강우 집중으로 돌아올 때 쓸 값
  let mv = null; // 지도. 처음 그릴 때 만든다(숨은 절에서 만들면 크기가 0이다)
  let drawToken = 0; // 늦게 도착한 칸 파일의 그리기를 버린다
  let rainRate; // 강도 안내 자료(rain_rate.json). 권고 단계를 처음 그릴 때 한 번 받는다(없으면 null)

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
  // 로드뷰 미니 창(로드뷰 Task 5b, roadview.js): 구역 카드와 같은 구역(넓은 화면만)을 지도 오른쪽 아래 작은 창에 띄운다. 카드는 오른쪽 칸 자리라
  // (도킹, 12-13) 창과 겹치지 않는다. 고른 구역이 창 아래면 창 쪽이 지도를 옮기고(avoid), 창 배치가 바뀌면 카드를 다시 잰다(onLayout).
  // 카드가 숨으면(닫기·Esc·구 변경) 함께 닫힌다(panel onHide). 지도·목록에서 구역을 고르면 pick(✕로 닫은 같은 구역을 다시 연다).
  // 지도 표지(map.roadviewMarker)는 지도를 만든 뒤 처음 쓸 때 만든다. ✕로 닫으면 초점을 카드 제목으로 돌린다
  let rvMarker = null;
  const roadview = initRoadview($('#rv-mini'), {
    marker: {
      set: (ll, pan) => { if (mv) (rvMarker ??= roadviewMarker(mv.m)).set(ll, pan); },
      remove: () => rvMarker?.remove(),
    },
    anchorOf: (id) => anchorOf(id),
    panMap: (dx, dy) => panMap(dx, dy),
    onLayout: () => panel.reposition(),
    onClosed: () => { if (!$('#zone-panel').hidden) $('#zone-panel-title').focus(); },
    bottomOf: () => roadviewBottom(),
  });
  const list = initList(root, ctx, (patch) => {
    if (typeof patch?.cell === 'string') roadview.pick(patch.cell);
    setState(patch);
  }, onError);
  const panel = initPanel(root, ctx, setState, onError, anchorOf, panAndAvoid, () => roadview.sync(null));
  const resolver = rainResolver(ctx); // 기상청 예보·예보 가정의 강우 해석(④와 같은 해석기: 같은 구·시나리오면 다시 받지 않는다)
  // 권고 단계 상자(다가오는 비 띠 안)의 제안 범위 단추: 점검 범위는 이 단추로만 바뀐다
  $('#s3-action').addEventListener('click', (e) => {
    const b = e.target.closest('[data-apply-budget]');
    if (b && !b.disabled) setState({ budget: Number(b.dataset.applyBudget) / 100 });
  });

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
  // 지도가 숨어 크기가 0이면(다른 절·인쇄) 맞추지 않는다. 다시 보일 때 invalidateSize의 'resize'로 맞춘다.
  // 공개 칸 범위: 넓은 화면(main.css에서 범례 카드가 position absolute)에서는 카드를 띄워도 줌 손실이 0.25 이하일 때만 띄우고 카드 자리를 비킨다.
  // 그보다 많이 잃으면 지도 틀에 legend-below를 달아 카드를 지도 아래에 두고 FIT_CELLS로 맞춘다(cellFitPlan). 띄울 수 있는지는 legend-below를
  // 뗀 상태의 계산 스타일로 본다. 카드를 옮겨도 지도 크기는 그대로라 'resize'가 다시 나지 않는다.
  // 창 너비가 그 경계를 넘나들면 지도 크기가 바뀌어 'resize'로 다시 정한다
  // 최종 수정 E: 카드를 띄울 수 없으면 지도 아래 끝 띠 범례(legend-strip)를 본다. 띠 높이는 지도 폭에 따라 줄 수가 달라 그때 잰다(stripPad)
  function fitMap(map) {
    const size = map.m.getSize();
    if (!size.x || !size.y) return;
    if (map.cellFit) {
      const wrap = $('.map-wrap');
      wrap.classList.remove('legend-below', 'legend-strip');
      const room = getComputedStyle($('#s3-legend')).position === 'absolute' ? LEGEND_ROOM : null;
      // 맞출 자리가 없는 여백(지도가 낮아 카드 아래 여백이 지도보다 큼)은 고르지 않는다(paddedZoom: Leaflet은 이때 최대 줌을 돌려준다)
      const zoomFor = (o) => {
        const p = L.point(o.paddingTopLeft).add(o.paddingBottomRight);
        return paddedZoom([size.x, size.y], [p.x, p.y], () => map.m.getBoundsZoom(map.cellFit, false, p), o.maxZoom);
      };
      const plan = cellFitPlan(room, zoomFor, room ? stripPad() : null);
      wrap.classList.toggle('legend-below', room !== null && !plan.float);
      wrap.classList.toggle('legend-strip', plan.strip === true);
      map.m.fitBounds(map.cellFit, { ...plan.options, animate: false });
    } else if (map.selGu) map.m.fitBounds(map.selGu.getBounds(), { padding: FIT_PAD, animate: false });
    else if (map.selGuCode === null && map.outline.getBounds().isValid()) map.m.fitBounds(map.outline.getBounds(), { padding: FIT_PAD, animate: false });
  }

  // 띠 범례가 차지할 지도 아래 끝 높이(px): 두 보기(점검 순위·강우 분포)의 범례를 띠 꼴로 그려 잰 높이 중 큰 값 + 띠 자리 + 간격.
  // 보기를 바꿔도 맞춤을 다시 하지 않으므로 큰 쪽으로 비켜 둔다. 보이지 않는 재기용 요소에 그리고 바로 지운다(화면에 그려지지 않는다)
  function stripPad() {
    const wrap = $('.map-wrap');
    const probe = el('div', { class: 'legend map-legend', 'aria-hidden': 'true' });
    probe.style.visibility = 'hidden';
    wrap.classList.add('legend-strip');
    wrap.append(probe);
    let h = 0;
    for (const view of ['risk_gu', 'rain']) {
      probe.replaceChildren(...legendNodes(legendModel(view, true)));
      h = Math.max(h, probe.getBoundingClientRect().height);
    }
    probe.remove();
    wrap.classList.remove('legend-strip');
    return Math.ceil(h) + LEGEND_STRIP.bottom + LEGEND_STRIP.gap;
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
    // selGuCode: 지금 그린 구(undefined = 아직 그리지 않음, null = 대상 구를 고르기 전). cellById: 지금 그린 칸(구역 상세 카드 자리, anchorOf).
    // sel: 구역 상세를 연 구역 표시(map.selectedCellLayer)
    mv = { m, dongs, outline, selGu: null, selGuCode: undefined, cellFit: null, cellsFitted: false, layer: null, storm: null, cellById: null, sel: null };
    // 지도 크기가 바뀌면(창 크기 변경은 Leaflet trackResize, 입력 칸 열고 닫기는 위 invalidateSize) 공개 칸 범위에 다시 맞춘다.
    // 맞춤이 범례 배치(띠·지도 아래)를 정한 뒤 로드뷰 창 아래 위치와 사각형(구역 비키기)을 다시 잰다(바뀌었으면 카드를 다시 잰다)
    m.on('resize', () => {
      fitMap(mv);
      roadview.measure();
    });
    // 열린 구역 상세 카드를 다시 잰다(넓은 화면은 오른쪽 칸 자리 도킹, 12-13): 이동·확대·축소가 끝나면(지도 크기 변화 뒤 맞춤 포함) 다시 도킹한다.
    // 카드가 지도 밖이라 이동 중 따라가거나 확대·축소 동안 감추지 않는다
    m.on('moveend zoomend', () => panel.reposition());
    return mv;
  }

  // 구역 상세·로드뷰 창이 구역을 보이게 지도를 (dx, dy)px 옮긴다(지도 밖 구역을 열 때, 좁은 화면에서 구역이 시트에 가릴 때, 구역이 로드뷰 창 아래일 때).
  // 애니메이션 없이 바로 옮긴다(moveend가 이어서 난다)
  function panMap(dx, dy) {
    if (mv && (dx || dy)) mv.m.panBy([dx, dy], { animate: false });
  }

  // 로드뷰 창의 CSS bottom(roadview.rvBottom, Step 4 실측 결함 (c)): 지도 안쪽 아래 끝에서 확대·축소 단추 위 끝과 지도 위에 뜬 띠 범례
  // (legend-strip, position absolute, 내용 있음) 위 끝 중 높은 쪽까지 + 여백. 지도가 숨어 크기가 0이면 null(main.css 기본 120px)
  function roadviewBottom() {
    const map = $('#map');
    if (!(map?.clientHeight > 0)) return null;
    const mapBottom = map.getBoundingClientRect().top + (map.clientTop ?? 0) + map.clientHeight;
    const zoom = map.querySelector('.leaflet-control-zoom');
    const legend = $('#s3-legend');
    const strip = $('.map-wrap').classList.contains('legend-strip') && legend.children.length > 0 && getComputedStyle(legend).position === 'absolute';
    return rvBottom({ mapBottom, zoomTop: zoom ? zoom.getBoundingClientRect().top : null, stripTop: strip ? legend.getBoundingClientRect().top : null });
  }

  // 구역 상세가 지도를 옮긴 뒤(지도 밖 구역을 가운데로) 그 구역이 로드뷰 창(크게 보기면 지도 가운데를 덮는다) 아래면 한 번 더 비킨다
  function panAndAvoid(dx, dy) {
    panMap(dx, dy);
    roadview.avoid();
  }

  // 구역의 지도 안 화면 좌표(칸 가운데)와 칸 반 폭 r(px, 로드뷰 창이 구역을 비킬 여백에 더한다). 구역 상세가 지도 밖 구역을 열 때·좁은 화면 시트에
  // 가릴 때 지도를 옮기는 데 쓰고, 로드뷰 창이 구역을 덮을 때 비키는 데 쓴다. 지도나 그 칸이 없으면 null(옮기지 않는다)
  function anchorOf(id) {
    const c = mv?.cellById?.get(id);
    if (!c) return null;
    const p = mv.m.latLngToContainerPoint(c.ll);
    const east = mv.m.latLngToContainerPoint([c.ll[0], cellBounds(c.ll)[1][1]]);
    return { x: p.x, y: p.y, r: Math.max(0, east.x - p.x) };
  }

  // 칸 누르기: 어느 강우 시나리오에서나 구역 상세 패널을 연다(✕로 닫은 로드뷰 창도 같은 구역을 다시 누르면 다시 연다)
  function onCellClick(id) {
    roadview.pick(id);
    setState({ cell: id });
  }

  function clearCells(map) {
    map.layer?.cells.remove();
    map.layer?.scope.remove();
    map.layer = null;
    map.cellById = null;
    map.sel?.remove();
    map.sel = null;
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

  // 다가오는 비 띠 자리(12-13): 띠를 보이는 그리기(기상청 예보·예보 가정 적용)에서는 넓은 화면 지도 높이를 띠 자리만큼 줄인다(main.css #s3.upcoming-on .map,
  // 가상 강우 집중 입력과 같은 방식: 지도 아래 끝·범례가 첫 화면 안). 바뀌면 Leaflet에 크기 변화를 알린다('resize' → 공개 구역 범위에 다시 맞춤).
  // 받는 동안 띠를 잠시 감출 때는 그대로 둔다(지도 크기가 두 번 바뀌지 않게)
  function setUpcomingRoom(on) {
    if (root.classList.contains('upcoming-on') === on) return;
    root.classList.toggle('upcoming-on', on);
    mv?.m.invalidateSize();
  }

  // applied = resolveRain 결과. 그리기는 상태의 강우가 아니라 붙인 강우(applied.rain: 예보면 구 모든 구역 값, 예보를 못 받았으면 강우 미적용)와
  // 순위용 강우(applied.rankRain)만 쓴다
  function drawCells(map, state, cells, applied) {
    const rain = applied.rain;
    setUpcomingRoom(Boolean(applied.action)); // 첫 맞춤 전에 지도 크기를 정한다
    const { tiers, notice } = tierModel(cells, applied.rankRain, levels);
    const pct = Math.round(state.budget * 100);
    const view = mapView(state.view, rain);
    const byId = new Map(cells.map((c) => [c.id, c]));
    const style = (id) => {
      if (!tiers) return { fillColor: NO_DATA_COLOR, border: false }; // 순위를 매기지 못한 그리기: 단계 없이 회색
      const t = tiers.get(id).tier;
      const s = tierStyle(t, inScope(t, pct));
      return view === 'rain' ? rainStyle(s, cellRainMm(byId.get(id), rain)) : s;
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
    map.cellById = byId;
    // 칸 누르기가 지도 누르기(가상 강우 집중의 중심 옮기기)로 번지지 않게 한다. tierCellLayer의 onClick 다음에 불려 Leaflet이 지도 click을 건너뛴다
    map.layer.cells.eachLayer((r) => r.on('click', L.DomEvent.stopPropagation));
    map.layer.cells.addTo(map.m);
    // 칸 위로 동·구 경계, 그 위에 점검 범위 테두리, 맨 위에 가상 강우 집중 반경 원
    map.dongs.bringToFront();
    map.outline.bringToFront();
    map.selGu?.bringToFront();
    map.layer.scope.addTo(map.m);
    map.storm?.bringToFront();
    // 맨 위: 구역 상세를 연 구역의 주황 테두리(수정 1회차 Important 1). 지금 구의 공개 구역일 때만(패널도 그때만 연다).
    // 닫거나(cell 없음) 구를 바꾸면 다음 그리기의 clearCells가 걷는다
    const sel = state.cell ? byId.get(state.cell) : undefined;
    map.sel = sel ? selectedCellLayer(sel).addTo(map.m) : null;
    // 가드 안내가 있어도 시나리오 알림은 남긴다. 고른 구 경계를 넘겨 해시로 연 구 밖 강우 중심을 알린다(outside_gu). 예보 안내 줄은 12-13부터
    // 다가오는 비 띠의 머리 줄·근거 줄이다(renderForecastBoxes)
    renderNotices(noticeLines(notice, inspectionNotices(rain, cells, ctx.gu, guFeature.get(state.gu))));
    renderLegend(legendModel(view, tiers !== null));
    $('#map').setAttribute('aria-label', MAP_LABEL[view]);
    // 표지·지도 색 보기는 실제로 적용한 강우로 다시 맞춘다(발표 표기, 예보를 못 받으면 표지와 보기 선택을 숨긴다)
    setTag(scenarioTag(rain));
    $('#s3-view').hidden = rain.kind === 'none';
    const guName = guList.find((g) => g.gu_cd === state.gu)?.gu ?? state.gu;
    renderForecastBoxes(applied, state.budget, guName);
    list.render({
      gu: state.gu, guName, cells, tiers, budgetPct: pct,
      budgetLabel: BUDGET_OPTIONS.find(([p]) => p === pct)?.[1] ?? `${pct}%`, scenario: rainScenarioName(rain),
      tag: scenarioTag(rain), cell: state.cell,
      dongHref: (code) => toHash({ ...state, section: 's4', dong: code }), // ④ 동별 현황(구·강우·점검 범위·보기·구역을 이어 간다)
    });
    // 색 근거(설명 Task 3, Fable C1): 카드의 강우 몫은 순위에 쓴 바로 그 값(applied.rankRain: 예보 최대 10mm 미만이면 강우 미적용)과
    // 60mm 표 값으로 센다(표시 강우 rain이 아니다)
    panel.render({
      gu: state.gu, guName, cells, tiers, cell: state.cell, rain, budget: state.budget,
      rankValue: (c) => cellIdx(c, applied.rankRain, levels), baseValue: (c) => cellIdx(c, NONE_RAIN, levels),
    });
    // 로드뷰 미니 창(로드뷰 Task 5b): 카드와 같은 구역(지금 구의 공개 구역일 때만, 넓은 화면만). 구역이 없으면 위 panel.render가 카드를 숨기며 닫았다.
    // 열린 창은 먼저 다시 잰다(지도 색 보기가 바뀌면 띠 범례 높이가 바뀐다)
    roadview.measure();
    roadview.sync(sel ?? null);
  }

  // 다가오는 비 띠(index.html #s3-upcoming, 12-13: 입력 줄 아래·지도 격자 위 전폭): 머리 줄 · 근거 줄 · 권고 단계 상자(제목 없이) · 4–7일 뒤 상자.
  // 기상청 예보·예보 가정을 적용했을 때만 보이고, 그 밖(예보 밖 시나리오·예보 실패·받는 중·구를 고르기 전)에는 비우고 감춘다.
  // 강도 안내 자료(rain_rate.json)가 없으면 강도 안내 줄만 빠진다
  function renderForecastBoxes(applied, budget, guName) {
    const band = $('#s3-upcoming');
    const box = $('#s3-action');
    const sub = $('#s3-upcoming-sub');
    const shown = Boolean(applied?.action);
    $('#s3-upcoming-head').textContent = shown ? upcomingHead(applied, guName) : '';
    const subText = shown ? upcomingSub(applied) : null;
    sub.textContent = subText ?? '';
    sub.hidden = subText === null;
    if (shown) {
      // 접힌 상자(예보 기준·강도 안내)를 펼쳐 둔 채 같은 구·시나리오를 다시 그리면(제안 범위 적용 등) 펼친 채로 둔다. 구·시나리오가 바뀌면
      // 그리기 시작에서 상자를 비우므로(staleOnStart) 다시 접힌다
      const wasOpen = box.querySelector('details.action-more')?.open === true;
      box.innerHTML = actionBoxHtml(applied.action, rateFor(applied.maxMm, rainRate), budget, applied.boxNotes, { title: false, more: UPCOMING_MORE });
      if (wasOpen) box.querySelector('details.action-more').open = true;
      box.hidden = false;
    } else {
      box.replaceChildren();
      box.hidden = true;
    }
    renderMidterm(shown ? applied : null);
    band.hidden = !shown;
  }

  // 4–7일 뒤 상자(띠 안, 앞으로 3일을 적용했을 때만). 중기예보를 받는 중이면(applied.midPending) "불러오는 중", 못 받았으면 실패 줄.
  // 순위는 중기예보를 기다리지 않으므로(12-13 rf-review I1) 늦게 온 중기예보는 render가 이 함수로 상자만 다시 그린다
  function renderMidterm(applied) {
    const mid = $('#s3-midterm');
    if (applied && applied.mid !== undefined) {
      mid.innerHTML = midtermHtml(applied.mid, Boolean(applied.midPending));
      mid.hidden = false;
    } else {
      mid.replaceChildren();
      mid.hidden = true;
    }
  }

  function setTag(tag) {
    $('#s3-map-tag').textContent = tag ?? '';
    $('#s3-map-tag').hidden = tag === null;
  }

  // 범례(legendModel). null(가드)이면 비운다(빈 범례 카드는 main.css .legend:empty로 숨는다). 범례는 지도 틀(.map-wrap) 안에 있어
  // 넓은 화면에서는 지도 왼쪽 아래에 뜬 카드(줌이 0.25보다 많이 줄면 지도 아래, fitMap), 좁은 화면에서는 지도 바로 아래 카드다(main.css .map-legend).
  // 비우거나 채워도 지도 크기는 그대로다. 견본 테두리는 지도 칸 선 색(행의 border), 점검 범위 견본 바탕은 흰색(doubleLineSwatch),
  // 구 경계 견본은 고른 구 경계와 같은 색·굵기의 선(guLine)이다
  function renderLegend(model) {
    if (!model) {
      $('#s3-legend').replaceChildren();
      return;
    }
    $('#s3-legend').replaceChildren(...legendNodes(model));
  }

  // 범례 카드 내용(제목 · 색 행과 선 줄 두 목록 · 표시 기준 줄). renderLegend와 띠 높이 재기(stripPad)가 같이 쓴다
  function legendNodes(model) {
    const swatch = (r) => {
      const s = el('span', { class: 'sw', 'aria-hidden': 'true' });
      Object.assign(s.style, { background: r.color, borderColor: r.border });
      return s;
    };
    const guSwatch = el('span', { class: 'sw sw-line sw-gu', 'aria-hidden': 'true' });
    Object.assign(guSwatch.style, { borderTopWidth: `${model.guLine.weight}px`, borderTopColor: model.guLine.color });
    return [
      el('p', { class: 'legend-title', text: model.caption }),
      el('div', { class: 'legend-body' },
        el('ul', { class: 'legend-classes legend-col' }, ...model.rows.map((r) => el('li', {}, swatch(r), r.label))),
        el('ul', { class: 'legend-lines legend-col' },
          el('li', {}, doubleLineSwatch('box', SCOPE_LINE.weight, false, SCOPE_LINE.haloPad), model.lines[0]),
          el('li', {}, guSwatch, model.guLine.label),
          el('li', { class: 'legend-plain' }, model.lines[1]))),
      // 표시 기준 줄은 두 목록 밖 카드 전폭 한 줄(후속 수정 M1: 지도 아래 카드(legend-below)에서 둘째 목록을 넓혀 목록이 아래로 내려가지 않게)
      el('p', { class: 'legend-plain legend-shown' }, model.shown),
    ];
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
  // waiting = 기상청 예보·예보 가정을 아직 받지 않았다(표지는 받아 그린 뒤 drawCells가 발표 표기와 함께 쓴다)
  function syncControls(state, waiting) {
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
    setTag(picked && !waiting ? scenarioTag(state.rain) : null);
  }

  async function render(state) {
    const token = ++drawToken;
    cur = state;
    if (state.rain.kind === 'storm') lastStorm = state.rain;
    // 구나 강우 시나리오가 마지막 그림과 다르거나 새 예보를 받아야 하면 앞선 시나리오의 알림·권고 상자·4–7일 뒤 상자를 바로 지우고, 예보를 기다리면
    // 표지도 지운다(시각 검토 I1·최종 수정 D1: 칸 파일·예보를 받는 동안 남은 단추로 앞선 권고 범위를 적용하지 않게). 같은 구·시나리오에서 점검 범위·
    // 구역·보기만 바뀌면 받은 결과를 그대로 쓴다(resolver)
    const waiting = state.gu !== null && !resolver.ready(state.rain, state.gu);
    syncControls(state, waiting);
    if (state.gu !== null && staleOnStart(drawn, state, !waiting)) {
      renderNotices([]);
      renderForecastBoxes(null);
      if (waiting) setTag(null);
    }
    const map = openMap();
    showGu(map, state.gu);
    syncStorm(map, state.gu === null ? { kind: 'none' } : state.rain);
    if (state.gu === null) {
      // 대상 구를 고르기 전: 서울 전체 구·동 경계만 보이고 순위·목록·구역 상세·알림·범례를 그리지 않는다
      drawn = null;
      list.clear();
      panel.clear();
      renderNotices([]);
      renderLegend(null);
      renderForecastBoxes(null);
      setUpcomingRoom(false);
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
        drawn = null;
        clearCells(map);
        list.clear();
        panel.clear();
        renderNotices([]);
        renderForecastBoxes(null);
        setUpcomingRoom(false);
        // 앞선 구의 범례 카드·지도 이름·범례 아래 배치를 남기지 않는다(최종 검토 A4)
        renderLegend(null);
        $('#map').setAttribute('aria-label', MAP_LABEL.risk_gu);
        $('.map-wrap').classList.remove('legend-below', 'legend-strip');
        setStatus(cellsFailedText(e.message), true);
      }
      return;
    }
    if (token !== drawToken) return; // 그사이 다른 구·시나리오로 바뀌었다
    // 기상청 예보·예보 가정: 받는 동안에는 새로 그리지 않고(앞선 지도 색을 두되 알림·상자·표지는 위에서 지웠다), 받지 못하면 강우 미적용으로
    // 그린 뒤 이유 한 줄을 보인다. 다른 강우 시나리오는 해석기가 그대로 돌려준다
    if (waiting) setStatus(FORECAST_LOADING);
    const applied = await resolver.resolve(state.rain, state.gu, cells);
    if (applied.action && rainRate === undefined) rainRate = await ctx.loadRainRate();
    if (token !== drawToken) return;
    setStatus('');
    drawCells(map, state, cells, applied); // 끝에서 목록을 그리고, 목록이 구역 조건(cell_info)을 받는다
    drawn = { gu: state.gu, rain: state.rain };
    if (applied.failed) setStatus(forecastFailedText(applied.failed), true);
    // 중기예보가 단기예보보다 늦으면(받는 중·3초 시간 제한) 끝나는 대로 4–7일 뒤 상자만 채운다. 그사이 다른 그리기가 시작됐으면(drawToken) 버린다.
    // 같은 구·시나리오의 새 그리기는 같은 결과(applied)를 다시 쓰고 제 차례에 다시 채운다
    applied.midPending?.then(() => { if (token === drawToken) renderMidterm(applied); });
  }

  return { render };
}
