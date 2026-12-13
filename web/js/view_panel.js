// 화면 ③ 구역 상세 패널(F14). view_scenario.js가 지도·목록을 그린 뒤 같은 단계로 부른다(state.cell이 있으면 연다).
// - 행(dl > div[data-panel-row]): 관할 · 점검 단계(크게) · 구 내 순위 · [색 근거] · 구역 조건(구 내 위치) · [구역 강우] · 거주 현황 · 현장 확인 ·
//   산정 근거. 구역 강우 줄은 강우 시나리오 적용 중에만 구역 조건 바로 다음에 들어간다
// - 색 근거(설명 Task 3, why.js): 전폭 행. 머리 줄(제목 · ×1 정의 · 막대|방사형 전환 단추 data-why-view) 아래 값 칸에 요약 → 조건 6개 몫 막대
//   (또는 방사형) → 강우 몫 → 곱 → 단서. cell_info 구역에 why(정수 6개)가 있고 단계가 있을 때만(구판 자료·받기 실패·F12 가드면 행 없음).
//   강우 몫은 render가 받은 rankValue(지도가 순위에 쓴 값)·baseValue(60mm 표 값)로 계산하고(Fable C1), 막대 축은 구·시나리오마다 같다.
//   전환 상태는 카드가 열려 있는 동안 이 모듈 변수로 남고(구역·강우가 바뀌어도), 카드를 닫으면 막대로 돌아간다
// - 구역 조건은 cell_info(ctx.loadCellInfo, 구별 캐시)에서 온다. 받지 못했거나(404·실패) 그 칸 항목이 없으면 실패 한 줄(INFO_FAIL)을 쓰고
//   제목은 "{행정동} 일원"이다(Review Focus 3). 거주 현황 첫 줄의 세대 수는 units가 있을 때만 쓴다
// - 점검 순위를 매기지 못한 그리기(view_scenario.tierModel의 tiers null, F12 가드)는 점검 단계·구 내 순위 대신 안내 한 줄을 보이고
//   구역 문안 복사를 끈다(던지지 않는다)
// - state.cell이 지금 구의 공개 구역(cells)에 없으면 조용히 닫는다(오류 없음)
// - 색 근거 머리 끝 "계산 방법"(설명 Task 6b): 용어 풀이 창(glossary.openTerm)의 구역 조건 몫을 연다. 카드 안 용어 단추는 이것 하나뿐이다
// - 단추: 구역 문안 복사(report.zoneReport, view_list.copyOut: 막히면 대체 글상자), 닫기(setState({cell: null})). Esc로도 닫는다
//   (열린 dialog = 용어 풀이 창이 있으면 Esc는 그 창만 닫고 카드는 그대로, 설명 Task 6b). 카드가 숨으면 로드뷰 미니 창도 함께 닫힌다(onHide, 로드뷰 Task 5b).
//   열면 패널 제목으로 초점을 옮기고, 닫기·Esc로 닫으면 연 요소(지도·목록 항목)로 초점을 돌린다(그 요소가 다시 그려졌으면 같은 표지의 새 요소)
// - 산정 근거 줄 끝 "산정 방법 보기"(설명 Task 4): 오른쪽 칸 사용 시점 아래 접힌 상자(#s3-how)를 열고 보이게 한 뒤 요약 줄로 초점을 옮긴다.
//   그 상자의 흐름도(flow.js)도 이 모듈이 한 번 채운다
// - 거리 사진 링크(로드뷰 Task 5a, Fable 4회차 N3): 모든 폭에서 단추 줄(#zone-street)에 카카오 로드뷰·구글 스트리트뷰 새 창 링크 2개(street.js,
//   구역 가운데 좌표, 표지 data-street-link)와 그 아래 안내 한 줄(#zone-street-note). 행·구역 문안 밖이다. 좌표를 모르면 링크를 비우고 숨긴다
// - 패널 내용이 바뀌면(다른 구역·강우·점검 범위) 앞선 복사 알림과 대체 글상자를 걷는다(F13 검토 이월)
// - 패널은 cell_info를 받은 뒤 그린다. 그 그리기 오류는 onError(main.js renderFailed → 오류 띠)로 보낸다(F16)
// - 제목 아래 소재지 요약 상자: 꼬리표(도로명·법정동) + 이름 줄(화면 v3 §6.1). 줄은 제목 규칙(report.zoneTitle)과 같은 자료에서 온다
// - 자리(화면 v3 Task 4, 브이월드식 팝업): 넓은 화면은 지도 틀(.map-wrap) 안의 지도 위 카드다. placeCard가 누른 구역 옆에 두고
//   (양옆에 자리가 없으면 구역 아래·위), 구역 자리는 view_scenario가 주는 anchorOf다. 지도를 옮기거나 확대·축소하면 view_scenario가 reposition을
//   부른다(이동 중 매 프레임 따라가고, 확대·축소 애니메이션 동안·구역이 지도 밖일 때는 감춘다). 최대 높이는 지도 높이의 85%(CARD_MAX_H).
//   지도 위에 뜬 범례 카드·띠(#s3-legend, position absolute)는 비킬 자리가 있을 때만 비킨다(설명 Task 3, 무른 장애물: 시나리오 표지·
//   강우 중심 표지·로드뷰 작은 창을 먼저 지킨다, Ruling 26). 크게 보기 로드뷰 창도 무른 장애물(범례보다 앞 순서, Ruling 24 개정).
//   카드를 그릴 때 비킬 자리가 없으면 지도를 가로로 옮긴다(panToFit, 최종 감사 12-13: 로드뷰 작은 창이 색 근거를 덮던 문제).
//   되돌림: draw의 place({ open: opening, fit: true })에서 fit: true를 빼면 지도를 옮기지 않는 이전 동작이다.
//   좁은 화면(900px 이하)은 화면 아래 시트(main.css)라 inline 자리를 비운다.
//   좁은 화면에서 열 때 보던 지도의 아래 끝(지도 출처란)이 시트에 가리면 지도를 시트 위로 올린다(F16). 누른 구역은 화면 안에 남긴다(수정 1회차)
// 담당자 탭 문구 규칙: 항목은 명사형 개조식, 알림은 합니다체 한 문장. 금지어를 쓰지 않는다(예외 "침수 확률 아님", "구역 평균").
import { zoneTitle, elevText, zoneReport, FIELD_CHECKS, TRACE_CAVEAT } from './report.js';
import { percentileInGu, rankChainText, tierLabel } from './tiers.js';
import { cellRainMm, rainScenarioName } from './scenario.js';
import { shownMm } from './forecast.js';
import { BADGES, copyOut, dongIndex, dongRow, throwLater } from './view_list.js';
import { flowHtml } from './flow.js';
import { streetLinks, STREET_KINDS, STREET_LABELS, STREET_NOTE } from './street.js';
import { openTerm } from './glossary.js';
import {
  WHY_TEXT, WHY_VIEWS, isWhy, whyTags, whyModel, whyLines, whyReportText, whyBodyHtml, whyScale, whyMaxAbs, rainApplied, rainLns,
} from './why.js';

// ---- 고정 문구(계획 F14) ----
export const LABELS = Object.freeze({
  dong: '관할', tier: '점검 단계', rank: '구 내 순위', why: WHY_TEXT.title, cond: '구역 조건 (구 내 위치)', rain: '구역 강우', home: '거주 현황', checks: '현장 확인',
  basis: '산정 근거',
});
const WHY_DEFAULT_VIEW = Object.keys(WHY_VIEWS)[0]; // 막대
const NO_RAIN_SHARE = Object.freeze({ ln: 0, applied: false });
export const SUB_LABELS = Object.freeze({ elev: '상대고도', slope: '경사', bldg: '건축물', trace: '과거 침수흔적' });
export const PANEL_BASIS = '강우·지형·건축물 조건과 2010·2011년 침수흔적 거리를 2020–2024년 서울시 침수흔적도(대부분 2022년 8월 호우, 피해 신청 기록 포함)에 학습한 AI 모형의 구 내 상대 순위(침수 확률 아님). 강우 시나리오 미적용 시 강우를 뺀 조건으로 결정';
export const INFO_FAIL = '구역 조건 자료를 불러오지 못했습니다.';
export const NO_TIER_NOTICE = '일부 구역의 값을 계산하지 못해 이번 화면에는 점검 단계와 구 내 순위를 표시하지 않습니다.';
export const PANEL_BUTTONS = Object.freeze({ copy: '구역 문안 복사', close: '닫기' });
// 산정 근거 줄 끝 단추(설명 Task 4): 오른쪽 칸의 접힌 흐름도 상자(#s3-how, "점검 순위 산정 방법")를 연다
export const HOW_BUTTON = '산정 방법 보기';
const HOW_BOX_ID = 's3-how';
// 색 근거 머리 끝 단추(설명 Task 6b): 용어 풀이 창의 구역 조건 몫(glossary zone-share)을 연다. 카드 안 용어 단추는 이것 하나뿐이다
export const WHY_CALC_BUTTON = '계산 방법';
// 소재지 요약 상자의 꼬리표(화면 v3 §6.1, main.css .zp-tag-*: 도로명 = --vw-primary, 법정동 = --vw-gray 불투명 바탕에 흰 11px.
// 명세의 60% 바탕은 흰 글자 대비가 4.5:1에 못 미쳐 수정 1회차에서 바꿈)
export const PLACE_TAGS = Object.freeze({ road: '도로명', bjd: '법정동' });
const BADGE_TAIL = '(동 전체 기준)';
const NARROW = '(max-width: 900px)'; // main.css 하단 시트 분기점과 같다
const SHEET_GAP = 4; // 좁은 화면에서 지도 아래 끝과 시트 사이 여백(px)
const CARD_GAP = 12; // 넓은 화면에서 구역과 카드 사이(px, 구역 가운데에서 잰다. anchorOf가 칸 반 폭 r을 주면 더한다)
const CARD_EDGE = 8; // 카드와 지도 가장자리 사이(px)
// 카드 최대 높이 = 지도 높이의 85%(화면 v3 §6.1의 70%에서 설명 Task 3이 올림: 1536×864(지도 540px)에서 70%(376px)면 색 근거 행이
// 카드 첫 화면 아래로 89px 넘쳐 막대 6행·강우·곱·단서 줄을 카드 스크롤 없이 볼 수 없었다. 85% = 457px)
const CARD_MAX_H = 0.85;
const FIT_MAX = 1 / 3; // 카드가 단단한 장애물을 비키게 지도를 가로로 옮기는 한계(지도 폭 비율)
const FIT_ZONE = 8; // 옮긴 뒤 구역과 장애물 사이 여백(px, 칸 반 폭에 더한다. roadview ZONE_MARGIN과 같다)
const CARD_MIN_H = 120; // 구역 위·아래 대체 배치에서 줄일 수 있는 가장 낮은 카드 높이(px, 제목 줄 40 + 내용 80)
// 좁은 화면에서 누른 구역(가운데)과 화면 위 끝·시트 위 끝 사이 최소 여백(px). 8px이면 구역 위 끝이 화면 4px에 붙어(400×844 캡처)
// 주황 테두리와 둘레가 잘려 보여 24px로 둔다
const ZONE_MARGIN = 24;

// ---- 순수 도우미(node 테스트 대상) ----

const traceText = (d) => (d === 0 ? `2010·2011년 침수흔적도 안 (${TRACE_CAVEAT})` : `2010·2011년 침수흔적도에서 약 ${d}m (${TRACE_CAVEAT})`);

/**
 * 구역 상세 패널의 글자.
 * @param {{cell: {id: string, n_p4: number, ll: number[]}, tier: {tier: string, rank: number, total: number, cumPct?: number} | null,
 *   info: object | null, guValues: {elev: number[], slope: number[]}, dongRow: {hdong: string, top65: boolean, topBasic: boolean},
 *   gu: string, rain: object, whyCtx?: {rain: {ln: number, applied: boolean}, scale: number} | null}} p
 *   tier가 null이면 순위를 매기지 못한 그리기(F12 가드), info는 그 칸의 cell_info 항목(없으면 null), guValues는 고른 구에서
 *   cell_info 항목이 있는 모든 칸의 elev_m·slope_deg, gu는 구 이름(문안 머리), rain은 상태의 강우 시나리오(표시용),
 *   whyCtx는 색 근거의 강우 몫(순위에 쓴 값 기준)과 구 막대 축(initPanel이 계산). 없으면 강우 미적용·이 구역 몫으로 정한 축
 * @returns {{title: string, place: Array<['road' | 'bjd', string]>, rows: Array<[string, string | string[]]>, checks: string[], basis: string,
 *   report: string | null, notice: string | null, street: {kakao: string, google: string} | null, why: object | null}} place는 소재지 요약 상자의 꼬리표 줄(PLACE_TAGS 키, 이름). 도로명 줄은 제목처럼
 *   법정동이 있을 때만 "{도로명} 일원", 법정동이 없으면 빈 목록. report는 tier가 null이면 null(복사 없음), notice는 그때의 안내 한 줄,
 *   street는 구역 가운데 좌표(cell.ll)의 거리 사진 링크(street.streetLinks, 좌표를 모르면 null), why는 색 근거 행 모델(why.whyModel,
 *   행이 없으면 null). 색 근거 행의 값은 그 모델의 글자 줄(why.whyLines)이다
 */
export function panelModel({ cell, tier, info, guValues, dongRow: dong, gu, rain, whyCtx = null }) {
  const z = info ?? null;
  const road = z?.road ?? null;
  const bjd = z?.bjd ?? null;
  const units = Number.isFinite(z?.units) ? z.units : null;
  const elevPct = z ? percentileInGu(guValues.elev, z.elev_m, 'asc') : null;
  const cond = z
    ? [
      `${SUB_LABELS.elev}: ${elevText(z.elev_m)}(구 내 낮은 순 상위 ${elevPct}%)`,
      `${SUB_LABELS.slope}: ${z.slope_deg.toFixed(1)}° (구 내 완만한 순 상위 ${percentileInGu(guValues.slope, z.slope_deg, 'asc')}%)`,
      `${SUB_LABELS.bldg}: 사용승인 ${z.apr_year}년 · 지상 ${z.grnd}층 · ${z.units_mean}세대 (구역 평균)`,
      `${SUB_LABELS.trace}: ${traceText(z.d1011_m)}`,
    ]
    : INFO_FAIL;
  const homes = `반지하 주택 ${cell.n_p4}곳(필지 기준)`;
  const home = [
    units === null ? homes : `${homes} · 해당 건물 전체 ${units}세대(반지하 세대 수 자료 없음)`,
    ...(dong.top65 ? [`${BADGES.top65}${BADGE_TAIL}`] : []),
    ...(dong.topBasic ? [`${BADGES.topBasic}${BADGE_TAIL}`] : []),
  ];
  const mm = cellRainMm(cell, rain); // 적용 안 함이면 null
  const why = tier ? colorBasis(z, whyCtx) : null; // 색 근거(설명 Task 3). 단계가 없으면(F12 가드) 행도 없다
  const rows = [[LABELS.dong, `${dong.hdong} 주민센터`]];
  // 구 내 순위 값 뒤 계산 사슬(앞선 구역 누적 비율 → 단계, 설명 Task 2). 행은 늘지 않고 구역 문안(복사)은 그대로다
  if (tier) rows.push([LABELS.tier, tierLabel(tier.tier)], [LABELS.rank, rankChainText(tier)]);
  if (why) rows.push([LABELS.why, whyLines(why)]);
  rows.push([LABELS.cond, cond]);
  // 최종 수정 D3(Ruling 24): 보이는 값은 ③ 예보 알림과 같은 shownMm(소수 1자리, 단계·강도 구간 경계를 넘어 보이지 않음. 49.6 → 50 아님)
  if (Number.isFinite(mm)) rows.push([LABELS.rain, `시간당 ${shownMm(mm)}mm(시나리오)`]);
  rows.push([LABELS.home, home], [LABELS.checks, [...FIELD_CHECKS]], [LABELS.basis, PANEL_BASIS]);
  const report = tier
    ? zoneReport({ gu, road, bjd, hdong: dong.hdong, tierLabel: tierLabel(tier.tier), rank: tier.rank, total: tier.total, info: z, elevPct,
      n_p4: cell.n_p4, units, scenario: rainScenarioName(rain), why: why ? whyReportText(why) : null })
    : null;
  const place = bjd ? [...(road ? [['road', `${road} 일원`]] : []), ['bjd', bjd]] : [];
  return {
    title: zoneTitle({ road, bjd, hdong: dong.hdong }), place, rows, checks: [...FIELD_CHECKS], basis: PANEL_BASIS, report,
    notice: tier ? null : NO_TIER_NOTICE, street: streetLinks(cell.ll), why,
  };
}

// 색 근거 행 모델(why.whyModel). 구역 항목에 why(정수 6개)가 없거나 강우 몫·축이 숫자가 아니면 null(행 없음, 던지지 않는다).
// ctx가 없으면 강우 미적용이고 축은 이 구역 몫 최대로 정한다(구 축은 initPanel이 구 모든 구역에서 센다)
function colorBasis(z, ctx) {
  if (!isWhy(z?.why)) return null;
  const rain = ctx?.rain ?? NO_RAIN_SHARE;
  const scale = ctx?.scale ?? whyScale([{ id: 'zone' }], { zone: z }, null);
  if (!Number.isFinite(rain.ln) || !(Number.isFinite(scale) && scale > 0)) return null;
  return whyModel({ why: z.why, rain, scale, tags: whyTags(z) });
}

/**
 * 지도 위 구역 상세 카드의 자리(지도 요소 안쪽 px, 화면 v3 Task 4). 구역 오른쪽에 gap을 두고 놓고, 지도 오른쪽 끝(여백 8px)을 넘치면
 * 구역 왼쪽에 둔다. 세로는 구역 높이에 카드 가운데를 맞춘 뒤 [8, box.h − card.h − 8]로 맞춘다. 카드가 지도보다 크면(card.h > box.h − 16)
 * top 8이다(넘친 내용은 카드 안에서 스크롤). 가로도 같은 방식으로 지도 안에 맞춘다(구역이 지도 밖으로 옮겨졌을 때도 카드는 지도 안).
 * 양옆 어디에도 들어가지 않으면(좁은 지도, 수정 1회차 Important 2: 창 폭 901–약 1090px에서 카드가 구역을 덮었다) 구역 아래·위 중
 * 넓은 쪽(같으면 아래)에 구역 가로 가운데로 두고, 카드가 그 자리보다 높으면 그 높이(최소 CARD_MIN_H)로 줄이라고 h를 함께 돌려준다.
 * pt가 null이면(구역 자리를 모름) 오른쪽 위.
 * 장애물(obstacles: 오른쪽 위 시나리오 표지·가상 강우 집중 중심 표지, 최종 검토 B6, 오른쪽 아래 로드뷰 작은 창, 로드뷰 Task 5b)에 걸치면
 * 다른 자리를 이 순서로 찾는다: 걸친 장애물의 아래·위로 비키기 → 구역 오른쪽·왼쪽(세로 가운데) → 걸친 장애물의 왼쪽·오른쪽 → 구역 아래·위
 * (가로 가운데). 지도 안이고 장애물·구역(반 폭 gap − CARD_GAP)과 겹치지 않는 첫 자리를 쓰고, 없으면 원래 자리다(카드를 숨기지 않는다).
 * 무른 장애물(soft: 크게 보기 로드뷰 창(로드뷰 Task 5b, Ruling 24 개정), 지도 위에 뜬 범례 카드·띠(설명 Task 3))은 비킬 수 있을 때만 비킨다:
 * 모든 장애물을 비키는 자리가 있으면 그 자리, 없으면 무른 장애물을 뒤에서부터 하나씩 빼고(앞 순서가 우선) 다시 찾고, 끝내 단단한 장애물만으로
 * 찾는다(설명 Task 3 검토 Important 1: 큰 범례 때문에 자리를 못 찾으면 원래 자리로 돌아가 시나리오 표지를 덮었다). 자리 우선순위 =
 * 단단한 장애물(시나리오 표지·강우 중심 표지·로드뷰 작은 창) > 무른 장애물(Ruling 26): 작은 창이 열려 있고 범례와 함께 비킬 자리가 없으면
 * 범례는 덮고 창은 비킨다
 * @param {{x: number, y: number} | null} pt 구역의 지도 안 화면 좌표
 * @param {{w: number, h: number}} card 카드 크기
 * @param {{w: number, h: number}} box 지도 크기
 * @param {number} [gap] 구역과 카드 사이(px)
 * @param {Array<{x: number, y: number, w: number, h: number}>} [obstacles] 가리지 않을 사각형(지도 안 px)
 * @param {Array<{x: number, y: number, w: number, h: number}>} [soft] 비킬 수 있을 때만 비키는 사각형(지도 안 px, 앞이 우선: 크게 보기 로드뷰 창 → 범례)
 * @returns {{left: number, top: number, h?: number}} h는 위·아래 배치에서 카드를 줄일 높이(줄이지 않으면 없음)
 */
export function placeCard(pt, card, box, gap = CARD_GAP, obstacles = [], soft = []) {
  const hard = rects(obstacles);
  const loose = rects(soft);
  for (let k = loose.length; k > 0; k -= 1) {
    const obs = [...hard, ...loose.slice(0, k)];
    const p = placeAmong(pt, card, box, gap, obs);
    if (!hitsAny(p, card, obs)) return p;
  }
  return placeAmong(pt, card, box, gap, hard);
}

/**
 * 카드가 단단한 장애물(로드뷰 작은 창 등)을 비킬 자리가 없을 때 지도를 가로로 옮길 양(px, panMap에 그대로 준다). 구역이 장애물 왼쪽에 카드가
 * 들어갈 자리 또는 지도 왼쪽 끝 카드의 오른쪽 자리로 가는 두 방향 중 짧은 쪽. 옮긴 구역이 지도 밖·장애물(무른 것 포함) 아래면 그 방향은 쓰지 않고,
 * 지도 폭의 FIT_MAX를 넘으면 옮기지 않는다. 이미 비키거나 방법이 없으면 null(카드는 지금 자리)
 */
export function panToFit(pt, card, box, gap = CARD_GAP, obstacles = [], soft = []) {
  const hard = rects(obstacles);
  if (!pt || hard.length === 0) return null;
  const clear = (q) => !hitsAny(placeCard(q, card, box, gap, hard, soft), card, hard);
  if (clear(pt)) return null;
  const r = Math.max(0, gap - CARD_GAP);
  const m = r + FIT_ZONE;
  const all = [...hard, ...rects(soft)];
  const shown = (q) => q.x >= m && q.x <= box.w - m && !all.some((o) => q.x > o.x - m && q.x < o.x + o.w + m && q.y > o.y - m && q.y < o.y + o.h + m);
  const dxs = [CARD_EDGE + card.w + gap, ...hard.map((o) => o.x - CARD_EDGE - card.w - gap)]
    .map((x) => pt.x - x)
    .map((dx) => (dx < 0 ? Math.floor(dx) : Math.ceil(dx)))
    .filter((dx) => dx !== 0 && Math.abs(dx) <= box.w * FIT_MAX)
    .filter((dx) => { const q = { x: pt.x - dx, y: pt.y }; return shown(q) && clear(q); })
    .sort((a, b) => Math.abs(a) - Math.abs(b));
  return dxs.length > 0 ? { dx: dxs[0], dy: 0 } : null;
}

const rects = (list) => (Array.isArray(list) ? list : []).filter((o) => [o?.x, o?.y, o?.w, o?.h].every(Number.isFinite) && o.w > 0 && o.h > 0);
const hitsAny = (q, card, obs) => obs.some((o) => q.left < o.x + o.w && o.x < q.left + card.w && q.top < o.y + o.h && o.y < q.top + (q.h ?? card.h));

// placeCard의 장애물 비키기(obs는 걸러 둔 사각형). 비키는 자리가 없으면 원래 자리
function placeAmong(pt, card, box, gap, obs) {
  const base = basePlace(pt, card, box, gap);
  const hOf = (q) => q.h ?? card.h;
  const hit = (q) => hitsAny(q, card, obs);
  if (!hit(base)) return base;
  const r = Math.max(0, gap - CARD_GAP);
  const coversZone = (q) => pt !== null && q.left < pt.x + r && pt.x - r < q.left + card.w && q.top < pt.y + r && pt.y - r < q.top + hOf(q);
  const inside = (q) => q.left >= CARD_EDGE && q.top >= CARD_EDGE && q.left + card.w <= box.w - CARD_EDGE && q.top + hOf(q) <= box.h - CARD_EDGE;
  const fitTop = (top) => Math.max(CARD_EDGE, Math.min(top, box.h - card.h - CARD_EDGE));
  const fitLeft = (left) => Math.max(CARD_EDGE, Math.min(left, box.w - card.w - CARD_EDGE));
  const tries = [
    ...obs.flatMap((o) => [{ ...base, top: o.y + o.h + CARD_EDGE }, { ...base, top: o.y - CARD_EDGE - hOf(base) }]),
    ...(pt ? [pt.x + gap, pt.x - gap - card.w].map((left) => ({ left, top: fitTop(pt.y - card.h / 2) })) : []),
    ...obs.flatMap((o) => [{ ...base, left: o.x - CARD_EDGE - card.w }, { ...base, left: o.x + o.w + CARD_EDGE }]),
    // 구역 아래·위(구역 가로 가운데, 로드뷰 Task 5b): 오른쪽 아래 로드뷰 창처럼 큰 장애물이 옆자리를 막을 때
    ...(pt ? [pt.y + gap, pt.y - gap - card.h].map((top) => ({ left: fitLeft(pt.x - card.w / 2), top })) : []),
  ];
  return tries.find((q) => inside(q) && !hit(q) && !coversZone(q)) ?? base;
}

// placeCard의 장애물 없는 자리(구역 옆 → 아래·위 대체 배치)
function basePlace(pt, card, box, gap) {
  const fit = (v, size, room) => Math.max(CARD_EDGE, Math.min(v, room - size - CARD_EDGE));
  if (!pt) return { left: fit(box.w, card.w, box.w), top: CARD_EDGE };
  const beside = (left) => ({ left: fit(left, card.w, box.w), top: fit(pt.y - card.h / 2, card.h, box.h) });
  if (pt.x + gap + card.w <= box.w - CARD_EDGE) return beside(pt.x + gap);
  if (pt.x - gap - card.w >= CARD_EDGE) return beside(pt.x - gap - card.w);
  const below = box.h - CARD_EDGE - (pt.y + gap);
  const above = pt.y - gap - CARD_EDGE;
  const h = Math.min(card.h, Math.max(below, above, CARD_MIN_H));
  const top = below >= above ? pt.y + gap : pt.y - gap - h;
  const p = { left: fit(pt.x - card.w / 2, card.w, box.w), top: fit(top, h, box.h) };
  return h < card.h ? { ...p, h } : p;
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

// 값 칸 꾸밈: 점검 단계는 크게, 산정 근거는 작게, 구역 조건 실패 한 줄은 흐리게
function valueClass(label, value) {
  if (label === LABELS.tier) return 'zp-tier';
  if (label === LABELS.basis) return 'zp-basis';
  if (label === LABELS.cond && value === INFO_FAIL) return 'zp-fail';
  return '';
}

// 행 하나. 산정 근거 줄 끝에는 "산정 방법 보기" 단추(onHow: 흐름도 상자 열기, 설명 Task 4)를 단다. 단추는 행 값(panelModel rows)·구역 문안 밖이다
function rowEl([label, value], onHow) {
  const dd = el('dd', { class: valueClass(label, value) });
  if (Array.isArray(value)) dd.append(el('ul', {}, ...value.map((t) => el('li', { text: t }))));
  else dd.textContent = value;
  if (label === LABELS.basis) {
    const how = el('button', { type: 'button', class: 'zp-how', 'aria-controls': HOW_BOX_ID, text: HOW_BUTTON });
    how.addEventListener('click', onHow);
    dd.append(how);
  }
  return el('div', { class: 'zp-row', 'data-panel-row': label }, el('dt', { text: label }), dd);
}

// 소재지 줄: 꼬리표 + 이름. 이름 앞 빈칸은 화면에서는 꼬리표 간격(main.css gap)에 묻히고 읽기 글자에서 꼬리표와 이름을 띄운다
const placeEl = ([key, name]) => el('p', { class: 'zp-adr' }, el('span', { class: `zp-tag zp-tag-${key}`, text: PLACE_TAGS[key] }), ` ${name}`);

// 거리 사진 링크 하나(새 창). 안내 줄(#zone-street-note, "외부 지도(새 창) · …")을 설명으로 잇는다
const STREET_NOTE_ID = 'zone-street-note';
const streetEl = (links, kind) => el('a', {
  class: 'zp-street', href: links[kind], target: '_blank', rel: 'noopener noreferrer', 'data-street-link': kind, 'aria-describedby': STREET_NOTE_ID,
  text: STREET_LABELS[kind],
});

/**
 * @param {HTMLElement} root 절 #s3
 * @param {object} ctx data.loadCore의 Ctx(dongs·geo·loadCellInfo)
 * @param {(patch: object) => void} setState
 * @param {(e: Error) => void} [onError] cell_info를 받은 뒤 그리다 난 오류(받기 실패가 아니라 그리기 결함). 기본 view_list.throwLater
 * @param {(cellId: string) => ({x: number, y: number, r?: number} | null)} [anchorOf] 구역의 지도 안 화면 좌표(칸 가운데)와 칸 반 폭 r(px).
 *   null이면 카드는 지도 오른쪽 위
 * @param {(dx: number, dy: number) => void} [panMap] 지도를 (dx, dy)px 옮긴다(지도 내용은 거꾸로 움직인다). 지도 밖 구역을 열 때·좁은 화면에서
 *   누른 구역이 시트에 가릴 때 구역을 보이게 한다. 기본은 옮기지 않음
 * @param {() => Array<{x: number, y: number, w: number, h: number, soft?: boolean}>} [obstaclesOf] 카드가 가리지 않을 지도 위 사각형(지도 안 px,
 *   둘 때마다 묻는다: 가상 강우 집중 중심 표지(최종 검토 B6), 로드뷰 창(로드뷰 Task 5b: 작은 창 = 단단한 장애물, 크게 보기 창 = soft: true 무른
 *   장애물로 범례보다 앞 순서, Ruling 24 개정)). 오른쪽 위 시나리오 표지(#s3-map-tag)와 지도 위에 뜬 범례(#s3-legend)는 이 모듈이 잰다. 기본 없음
 * @param {() => void} [onHide] 카드가 숨을 때마다(닫기·Esc·구역 없는 그리기·clear) 부른다. view_scenario가 로드뷰 창·지도 표지를 같은 순간에
 *   닫는다(Esc 차례: 풀이 창 → 카드와 로드뷰 창 함께, 로드뷰 Task 5b). 기본 없음
 * @returns {{render: (args: {gu: string, guName: string, cells: object[], tiers: Map | null, cell: string | null, rain: object,
 *   budget: number, rankValue?: (cell: object) => number, baseValue?: (cell: object) => number}) => void, clear: () => void,
 *   reposition: (opts?: {follow?: boolean, zooming?: boolean}) => void}}
 *   render의 rankValue는 지도가 순위에 쓴 구역 값(view_scenario: cellIdx(cell, applied.rankRain, levels)), baseValue는 60mm 표 값이다
 *   (색 근거 강우 몫, 설명 Task 3. 없으면 강우 미적용으로 그린다)
 *   reposition()은 지도 이동·확대·축소가 끝난 뒤(다시 잰다), reposition({follow: true})는 이동 중 매 프레임(재지 않는다),
 *   reposition({zooming: true})는 확대·축소 애니메이션이 시작될 때(끝날 때까지 감춘다) 부른다
 */
export function initPanel(root, ctx, setState, onError = throwLater, anchorOf = () => null, panMap = () => {}, obstaclesOf = () => [],
  onHide = () => {}) {
  const $ = (sel) => root.querySelector(sel);
  const panel = $('#zone-panel');
  const title = $('#zone-panel-title');
  const placeBox = $('#zone-panel-place');
  const notice = $('#zone-panel-notice');
  const rowsBox = $('#zone-panel-rows');
  const copyBtn = $('#zone-copy');
  const closeBtn = $('#zone-close');
  const status = $('#zone-copy-status');
  const fallback = $('#zone-copy-fallback');
  const attrLine = $('#zone-panel-attr');
  const streetBox = $('#zone-street');
  const streetNote = $(`#${STREET_NOTE_ID}`);
  const dongs = dongIndex(ctx);
  const valuesOf = new WeakMap(); // cell_info 맵 → 구 값(guValues). 구별 캐시 맵이라 같은 구는 한 번만 센다
  let token = 0; // 늦게 도착한 cell_info로 앞선 구역을 그리지 않는다
  let shown = null; // 지금 보이는 구역 {id, sig, report}
  let trigger = null; // 패널을 연 요소 {el, key}(닫을 때 초점을 돌린다)
  let size = null; // 넓은 화면 카드 자리 계산에 쓰는 잰 값(measure). 이동 중(follow)에는 다시 재지 않는다
  // 색 근거 보기(막대|방사형, 설명 Task 3). 카드가 열려 있는 동안 남고(구역·강우가 바뀌어 다시 그려도) 카드를 닫으면(hide) 막대로 돌아간다
  let whyView = WHY_DEFAULT_VIEW;

  // ---- 고정 문구·단추(한 번) ----
  copyBtn.textContent = PANEL_BUTTONS.copy;
  closeBtn.textContent = PANEL_BUTTONS.close;
  if (streetNote) streetNote.textContent = STREET_NOTE;
  // 오른쪽 칸 사용 시점 아래 접힌 상자(#s3-how)의 흐름도 6단계(flow.js, 소개 탭 ③-7과 같은 단계, 표지 s3-). 상자가 없는 쪽이면 건너뛴다
  const howBody = $('#s3-how-body');
  if (howBody) howBody.innerHTML = flowHtml('s3');
  // 복사 알림 줄·대체 글상자가 나타나 카드가 높아지면(최대 높이보다 낮은 카드) 지도 안에 다시 맞춘다
  copyBtn.addEventListener('click', () => { if (shown?.report) copyOut(shown.report, status, fallback).then(() => place()); });
  closeBtn.addEventListener('click', close);
  // Esc 차례(설명 Task 6b, 로드뷰 Task 5b): 열린 dialog(용어 풀이 창)가 있으면 Esc는 그 창만 닫는다(브라우저 기본 동작, 막지 않는다). 카드·로드뷰
  // 창은 그대로. 그다음 Esc가 카드를 닫고, 카드가 숨으며 onHide로 로드뷰 창도 함께 닫힌다
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented || panel.hidden || root.hidden || document.querySelector?.('dialog[open]')) return;
    e.preventDefault();
    close();
  });
  // 마지막 입력이 키보드였는가(최종 검토 B6): 열 때 제목에 초점을 옮기는데, 마우스로 연 카드의 제목에 초점 테두리가 그려지면 입력 칸처럼 보인다.
  // 키보드로 열었을 때만 제목에 zp-kbd를 달고 main.css가 그때만 :focus-visible 테두리를 그린다
  let viaKeyboard = false;
  document.addEventListener('keydown', () => { viaKeyboard = true; }, true);
  document.addEventListener('pointerdown', () => { viaKeyboard = false; }, true);

  // 숨긴다(초점은 옮기지 않는다). 구가 바뀌어 닫힐 때 앞선 여는 요소를 다음 열기에 물려주지 않는다. 로드뷰 창도 함께 닫는다(onHide)
  function hide() {
    token += 1;
    shown = null;
    trigger = null;
    panel.hidden = true;
    panel.classList.remove('zp-away', 'zp-zooming');
    size = null;
    whyView = WHY_DEFAULT_VIEW;
    root.classList.remove('zone-open');
    status.textContent = '';
    fallback.hidden = true;
    onHide();
  }

  // 닫기 단추·Esc: 바로 숨기고 연 요소로 초점을 돌린 뒤 상태에서 구역을 뺀다
  function close() {
    const back = trigger;
    hide();
    const target = back?.el.isConnected ? back.el : back?.key && root.querySelector(`[data-focus-key="${CSS.escape(back.key)}"]`);
    target?.focus();
    setState({ cell: null });
  }

  // 구 값: 구역 조건 백분위용 elev·slope와 색 근거 막대 축의 구 안 |조건 몫| 최대(whyMax). 구마다 한 번 센다
  function guValuesOf(info, cells) {
    if (!info) return { elev: [], slope: [], whyMax: 0 };
    if (!valuesOf.has(info)) {
      const own = cells.map((c) => info[c.id]).filter(Boolean);
      valuesOf.set(info, { elev: own.map((v) => v.elev_m), slope: own.map((v) => v.slope_deg), whyMax: whyMaxAbs(cells, info) });
    }
    return valuesOf.get(info);
  }

  // 색 근거의 강우 몫과 막대 축(구·시나리오마다 같은 축). 강우 몫은 지도가 순위에 쓴 값(rankValue)과 60mm 표 값(baseValue)으로 센다
  // (예보 최대 10mm 미만이면 순위는 강우 미적용이라 표시 강우가 예보여도 0). 두 함수를 받지 못한 그리기는 강우 미적용으로 본다
  function whyContext(cells, cell, guValues, info, rankValue, baseValue) {
    const applied = typeof rankValue === 'function' && typeof baseValue === 'function' && rainApplied(cells, rankValue, baseValue);
    const lns = applied ? rainLns(cells, rankValue, baseValue) : null;
    return { rain: { ln: applied ? lns.get(cell.id) : 0, applied }, scale: whyScale(cells, info, lns, guValues.whyMax) };
  }

  function draw({ guName, cells, tiers, cell, rain, budget, rankValue, baseValue }, info) {
    const z = info?.[cell.id] ?? null;
    const guValues = guValuesOf(info, cells);
    const model = panelModel({
      cell, tier: tiers?.get(cell.id) ?? null, info: z, guValues, dongRow: dongRow(dongs, cell.dong), gu: guName, rain,
      whyCtx: tiers && isWhy(z?.why) ? whyContext(cells, cell, guValues, info, rankValue, baseValue) : null,
    });
    const sig = JSON.stringify([cell.id, rain, budget, model]);
    const opening = shown?.id !== cell.id;
    if (sig !== shown?.sig) {
      title.textContent = model.title;
      placeBox.replaceChildren(...model.place.map(placeEl));
      placeBox.hidden = model.place.length === 0;
      notice.textContent = model.notice ?? '';
      notice.hidden = model.notice === null;
      rowsBox.replaceChildren(...model.rows.map((r) => (r[0] === LABELS.why ? whyRowEl(model.why) : rowEl(r, openHow))));
      // 거리 사진 링크 2개(모든 폭). 좌표를 모르면 비우고 안내 줄과 함께 숨긴다
      if (streetBox) {
        streetBox.replaceChildren(...(model.street ? STREET_KINDS.map((k) => streetEl(model.street, k)) : []));
        streetBox.hidden = model.street === null;
      }
      if (streetNote) streetNote.hidden = model.street === null;
      copyBtn.disabled = model.report === null;
      // 내용이 바뀌었으니 앞선 구역의 복사 알림·대체 글상자를 걷는다
      status.textContent = '';
      fallback.hidden = true;
    }
    shown = { id: cell.id, sig, report: model.report };
    panel.hidden = false;
    root.classList.add('zone-open');
    // 내용이 바뀌면 높이도 바뀌므로 그릴 때마다 다시 둔다. 초점을 옮기기 전에 두어 초점 이동의 화면 맞춤이 카드의 실제 자리를 본다
    place({ open: opening, fit: true });
    if (opening) {
      const a = document.activeElement;
      if (a && a !== document.body && !panel.contains(a)) trigger = { el: a, key: a.dataset?.focusKey ?? null };
      title.classList.toggle('zp-kbd', viaKeyboard);
      title.focus();
      keepMapAboveSheet();
    }
  }

  const narrow = () => globalThis.matchMedia?.(NARROW).matches;

  // 색 근거 행(설명 Task 3, 전폭): 머리 줄(dt) = 제목 · ×1 정의 · 막대|방사형 전환 단추(aria-pressed) · 계산 방법 단추(설명 Task 6b),
  // 값 칸(dd) = why.whyBodyHtml(지금 보기). 전환 단추를 누르면 값 칸만 다시 그린다(단추와 초점은 그대로). 카드 높이가 바뀔 수 있어 다시 둔다.
  // 계산 방법 단추는 용어 풀이 창의 구역 조건 몫(glossary zone-share)을 연다(닫으면 이 단추로 초점이 돌아온다, 카드는 그대로)
  function whyRowEl(why) {
    const dd = el('dd', { class: 'zp-why-body' });
    const buttons = Object.entries(WHY_VIEWS).map(([view, text]) => {
      const b = el('button', { type: 'button', 'data-why-view': view, 'aria-pressed': String(view === whyView), text });
      b.addEventListener('click', () => {
        if (view === whyView) return;
        whyView = view;
        sync();
        place();
      });
      return [view, b];
    });
    const sync = () => {
      for (const [view, b] of buttons) b.setAttribute('aria-pressed', String(view === whyView));
      dd.innerHTML = whyBodyHtml(why, whyView);
    };
    sync();
    const calc = el('button', { type: 'button', class: 'zp-why-calc', 'aria-haspopup': 'dialog', text: WHY_CALC_BUTTON });
    calc.addEventListener('click', () => openTerm('zone-share', { trigger: calc }));
    const dt = el('dt', {}, el('span', { class: 'zp-why-h', text: WHY_TEXT.title }), el('span', { class: 'zp-why-base', text: WHY_TEXT.base }),
      el('span', { class: 'zp-why-switch', role: 'group', 'aria-label': WHY_TEXT.switchLabel }, ...buttons.map(([, b]) => b)), calc);
    return el('div', { class: 'zp-row zp-why', 'data-panel-row': LABELS.why }, dt, dd);
  }

  // 산정 근거 줄의 "산정 방법 보기"(설명 Task 4): 접힌 흐름도 상자를 열고 화면에 보이게 한 뒤 요약 줄로 초점을 옮긴다(카드는 그대로 둔다).
  // 넓은 화면은 덜 움직이게 nearest, 좁은 화면은 아래 시트가 화면 아래를 가리므로 상자 머리를 화면 위에 둔다(start). 초점 이동은 스크롤하지 않는다
  function openHow() {
    const box = $(`#${HOW_BOX_ID}`);
    if (!box) return;
    box.open = true;
    box.scrollIntoView?.({ block: narrow() ? 'start' : 'nearest' });
    box.querySelector('summary')?.focus({ preventScroll: true });
  }

  // 카드 자리 계산에 쓰는 값을 잰다: 지도 상자(지도 요소 안쪽, 테두리 안. Leaflet 화면 좌표도 그 안쪽 왼쪽 위가 원점), 최대 높이(지도 높이의 85%)를
  // 준 뒤의 카드 크기, 지도 출처란 크기, 지도 틀(.map-wrap, 카드의 기준) 안에서 지도 안쪽 왼쪽 위의 자리(offset + 테두리. 지도 위에 배경지도 안내 줄이
  // 끼면 그만큼). 지도가 숨어 크기가 0이면(다른 절) null(다시 보일 때 지도 'resize' → 맞춤 → moveend)
  function measure() {
    const map = $('#map');
    const box = { w: map?.clientWidth, h: map?.clientHeight };
    if (!(box.w > 0 && box.h > 0)) return null;
    const maxH = Math.floor(box.h * CARD_MAX_H);
    panel.style.maxHeight = `${maxH}px`;
    const attr = map.querySelector?.('.leaflet-control-attribution');
    const x0 = (map.offsetLeft ?? 0) + (map.clientLeft ?? 0);
    const y0 = (map.offsetTop ?? 0) + (map.clientTop ?? 0);
    // 오른쪽 위 시나리오 표지(지도 틀 안 자리 → 지도 안쪽 좌표). 보일 때만 장애물(최종 검토 B6)
    const tag = $('#s3-map-tag');
    const tagRect = tag && !tag.hidden && tag.offsetWidth > 0
      ? { x: tag.offsetLeft - x0, y: tag.offsetTop - y0, w: tag.offsetWidth, h: tag.offsetHeight } : null;
    // 범례(설명 Task 3): 지도 위에 뜬 카드(왼쪽 아래)·띠(아래 끝)일 때만(main.css position absolute). 지도 아래 카드(legend-below·좁은 화면)와
    // 빈 범례(구를 고르기 전·받기 실패)는 장애물이 아니다
    const legend = $('#s3-legend');
    // 범례는 무른 장애물(placeCard soft): 비킬 자리가 없으면 범례는 덮어도 시나리오 표지·강우 중심 표지·로드뷰 작은 창은 계속 비킨다
    // (검토 Important 1, Ruling 26: Review Focus 3의 "범례를 비킴"은 기하가 허락할 때. 이 때문에 지도를 옮기지는 않는다)
    const legendRect = legend && legend.children?.length > 0 && legend.offsetWidth > 0 && globalThis.getComputedStyle?.(legend)?.position === 'absolute'
      ? { x: legend.offsetLeft - x0, y: legend.offsetTop - y0, w: legend.offsetWidth, h: legend.offsetHeight } : null;
    return {
      box, maxH, card: { w: panel.offsetWidth, h: panel.offsetHeight },
      attr: attr?.offsetHeight > 0 ? { w: attr.offsetWidth, h: attr.offsetHeight } : null,
      x0, y0, obstacles: tagRect ? [tagRect] : [], soft: legendRect ? [legendRect] : [],
    };
  }

  const offMap = (pt, box) => pt !== null && (pt.x < 0 || pt.y < 0 || pt.x > box.w || pt.y > box.h);

  // 넓은 화면: 지도 위 카드를 누른 구역 옆에 둔다(placeCard). 좁은 화면(아래 시트)에서는 inline 자리·높이를 비워 main.css 시트 규칙을 따른다.
  // - follow(지도 이동 중 매 프레임, 수정 1회차 Important 4): 앞서 잰 값(size)으로 자리만 바꾼다(레이아웃을 읽지 않는다)
  // - 구역이 지도 밖으로 나가면 카드를 감춘다(zp-away: 투명·클릭 통과. 열린 상태·초점은 그대로). 돌아오면 다시 보인다.
  //   여는 순간(open)에 구역이 지도 밖이면(목록에서 연 구역을 지도에서 옮겨 둔 경우) 지도를 옮겨 구역을 가운데로 가져온다. 옮기지 못하면 가장자리에 둔다
  // - zooming(확대·축소 애니메이션 시작): 끝날 때까지 감춘다(zp-zooming). 그동안 Leaflet 좌표는 이미 끝 값이라 자리를 맞출 수 없다
  // - 지도 출처란(오른쪽 아래 OSM 표기)은 가리지 않는다: 카드가 출처란 폭에 걸치면 아래 한계를 출처란 높이만큼 올려 다시 둔다.
  //   확대·축소 단추는 가려도 된다(카드가 위, 닫으면 다시 보인다)
  function place({ open = false, follow = false, zooming = false, fit = false } = {}) {
    if (panel.hidden || !shown) return;
    const s = panel.style;
    if (narrow()) {
      s.left = '';
      s.top = '';
      s.maxHeight = '';
      panel.classList.remove('zp-away', 'zp-zooming');
      size = null;
      if (!follow) copyAttribution();
      return;
    }
    if (zooming) {
      panel.classList.add('zp-zooming');
      return;
    }
    panel.classList.remove('zp-zooming');
    if (!follow || !size) size = measure();
    if (!size) return;
    const { box, card, attr, maxH, x0, y0 } = size;
    let pt = anchorOf(shown.id);
    if (open && offMap(pt, box)) {
      panMap(pt.x - box.w / 2, pt.y - box.h / 2);
      pt = anchorOf(shown.id);
    }
    const away = !open && offMap(pt, box);
    panel.classList.toggle('zp-away', away);
    if (away) return;
    const gap = CARD_GAP + (pt?.r ?? 0);
    // 장애물 = 시나리오 표지(잰 값) + 강우 중심 표지·로드뷰 작은 창(둘 때마다 묻는다). 무른 장애물(비킬 수 있을 때만) = 크게 보기 로드뷰 창(soft 표지)
    // → 지도 위에 뜬 범례 순서(앞이 우선, Ruling 24 개정·26)
    const around = () => {
      const extra = obstaclesOf() ?? [];
      return { obstacles: [...size.obstacles, ...extra.filter((o) => !o?.soft)], soft: [...extra.filter((o) => o?.soft), ...size.soft] };
    };
    let { obstacles, soft } = around();
    // 그리기(fit)에서 카드가 단단한 장애물을 비킬 자리가 없으면 지도를 가로로 옮겨 자리를 만든다(panToFit. 지도 이동·확대 뒤 다시 두기에서는 옮기지 않는다)
    if (fit) {
      const d = panToFit(pt, card, box, gap, obstacles, soft);
      if (d) {
        panMap(d.dx, d.dy);
        pt = anchorOf(shown.id);
        ({ obstacles, soft } = around());
      }
    }
    let p = placeCard(pt, card, box, gap, obstacles, soft);
    if (attr && p.left + card.w > box.w - attr.w) p = placeCard(pt, card, { w: box.w, h: box.h - attr.h }, gap, obstacles, soft);
    s.maxHeight = `${Math.floor(p.h ?? maxH)}px`;
    s.left = `${Math.round(x0 + p.left)}px`;
    s.top = `${Math.round(y0 + p.top)}px`;
  }
  // 좁은 화면 시트 맨 아래 지도 출처 줄(#zone-panel-attr, 수정 2회차): 지도 위쪽 구역을 누르면 구역을 보이게 덜 올리므로 지도 아래 끝의 OSM 출처란이
  // 시트 아래에 남는다. 출처란을 화면에서 없애지 않는다는 OSM 표기 조건을 지키려고 시트가 열려 있는 동안 시트 맨 아래(스크롤하지 않는 줄)에 같은 표기를 둔다.
  // 내용은 Leaflet 출처란(basemap.js 표기 + Leaflet 링크)을 그대로 옮긴다(표기가 어긋나지 않게. 이 코드가 정한 고정 표기라 HTML로 옮겨도 된다).
  // 그릴 때·reposition()마다 바뀐 경우에만 옮기고, 이동 중(follow)에는 옮기지 않는다
  function copyAttribution() {
    const src = $('#map')?.querySelector?.('.leaflet-control-attribution');
    if (src && attrLine && attrLine.innerHTML !== src.innerHTML) attrLine.innerHTML = src.innerHTML;
  }

  // 창 폭이 시트 분기점을 넘나들면 카드 ↔ 시트로 바꾼다(지도 크기 변화의 moveend보다 먼저 올 수 있다)
  globalThis.matchMedia?.(NARROW)?.addEventListener?.('change', () => place());

  // 좁은 화면(하단 시트)에서 패널을 열 때 보던 지도의 아래 끝(지도 출처란)이 시트에 가리면 지도 아래 끝을 시트 바로 위로 올린다
  // (F16 390×844 캡처: 해시로 연 첫 화면에서 시트가 지도 전부를 가렸다. 출처란을 화면 밖으로 밀지 않는다는 OSM 표기 조건도 지킨다).
  // 단 누른 구역이 화면 위 끝에서 ZONE_MARGIN보다 위로 나가지 않을 만큼만 올린다(수정 1회차 Important 3: 지도 60vh + 시트 60vh > 화면이라
  // 지도 위쪽 구역을 누르면 구역이 화면 밖으로 밀려났다). 그래도 구역이 시트에 가리거나 화면 위로 나가 있으면 지도를 옮겨 구역을
  // 시트 위 띠의 가운데로 둔다. 지도가 화면 밖이면(아래 목록에서 연 경우) 움직이지 않는다.
  // 시트 위 끝은 화면 높이 − 시트 높이로 잰다(시트는 화면 아래에 붙어 있다. 열 때 0.3초 올라오는 동안 getBoundingClientRect는 아직 아래쪽이다)
  function keepMapAboveSheet() {
    if (!narrow()) return;
    const map = $('#map');
    if (typeof map?.getBoundingClientRect !== 'function') return;
    const r = map.getBoundingClientRect();
    const vh = globalThis.innerHeight;
    if (r.bottom <= 0 || r.top >= vh) return;
    const sheetTop = vh - panel.offsetHeight;
    let scroll = r.bottom > sheetTop ? r.bottom - sheetTop + SHEET_GAP : 0;
    const pt = anchorOf(shown.id);
    if (pt) {
      const y = r.top + (map.clientTop ?? 0) + pt.y; // 누른 구역의 화면 y
      scroll = Math.min(scroll, Math.max(0, y - ZONE_MARGIN));
      const after = y - scroll;
      if (after < ZONE_MARGIN || after > sheetTop - ZONE_MARGIN) panMap(0, after - sheetTop / 2);
    }
    if (scroll > 0) globalThis.scrollBy(0, scroll);
  }

  /** 지도·목록을 그린 뒤 부른다. 구역이 없거나 지금 구의 공개 구역이 아니면 조용히 닫는다. */
  function render(args) {
    const t = ++token;
    const cell = args.cell ? args.cells.find((c) => c.id === args.cell) : undefined;
    if (!cell) {
      hide();
      return;
    }
    // 받지 못하면(404 null·거부) 구역 조건 실패 한 줄로 그린다. 거부는 data.js가 캐시하지 않아 다음 그리기에서 다시 받는다.
    // 그리기 오류는 onError로 보낸다(F16: 이 그리기는 render가 끝난 뒤라 main.js의 render 거부 경로를 타지 않는다)
    ctx.loadCellInfo(args.gu).then((info) => info ?? null, () => null).then((info) => {
      if (t === token) draw({ ...args, cell }, info);
    }).catch(onError);
  }

  /** 칸 파일을 받는 중이거나 받지 못했을 때·구가 바뀔 때: 앞선 구역 패널을 남기지 않는다. */
  function clear() {
    hide();
  }

  /**
   * 열린 카드를 구역 옆에 다시 둔다(닫혀 있으면 아무것도 하지 않는다). view_scenario가 지도 이벤트마다 부른다:
   * moveend·zoomend → reposition()(다시 잰다), move·zoom → reposition({follow: true})(매 프레임, 재지 않는다),
   * zoomanim → reposition({zooming: true})(애니메이션이 끝날 때까지 감춘다)
   */
  function reposition({ follow = false, zooming = false } = {}) {
    place({ follow, zooming });
  }

  return { render, clear, reposition };
}
