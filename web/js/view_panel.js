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
//   넓은 화면에서 카드가 오른쪽 칸 자리에 떠 있으면(도킹) 상자가 감춰진 칸 안이라 먼저 카드를 닫는다(로드뷰 창도 함께, 상태에서 구역을 뺀다).
//   그 상자의 흐름도(flow.js)도 이 모듈이 한 번 채운다
// - 거리 사진 링크(로드뷰 Task 5a, Fable 4회차 N3): 모든 폭에서 단추 줄(#zone-street)에 카카오 로드뷰·구글 스트리트뷰 새 창 링크 2개(street.js,
//   구역 가운데 좌표, 표지 data-street-link)와 그 아래 안내 한 줄(#zone-street-note). 행·구역 문안 밖이다. 좌표를 모르면 링크를 비우고 숨긴다
// - 패널 내용이 바뀌면(다른 구역·강우·점검 범위) 앞선 복사 알림과 대체 글상자를 걷는다(F13 검토 이월)
// - 패널은 cell_info를 받은 뒤 그린다. 그 그리기 오류는 onError(main.js renderFailed → 오류 띠)로 보낸다(F16)
// - 제목 아래 소재지 요약 상자: 꼬리표(도로명·법정동) + 이름 줄(화면 v3 §6.1). 줄은 제목 규칙(report.zoneTitle)과 같은 자료에서 온다
// - 자리(도킹, 사용자 결정 12-13 "가로 해봐": 지도 위 카드·로드뷰 창·범례 띠가 지도 대부분을 덮어 구역 위치가 안 보였다): 넓은 화면(901px 이상)은
//   카드를 지도 위가 아니라 오른쪽 칸(.s3-grid > .panel) 자리에 띄운다. 카드 DOM은 지도 틀(.map-wrap) 안 그대로(초점·Esc·닫기·키보드 순서 그대로)이고,
//   place가 오른쪽 칸·지도·지도 틀의 화면 사각형 차이로 inline left(오른쪽 칸 왼쪽)·top(지도 위 끝)·width(오른쪽 칸 폭, 최대 DOCK_MAX_W, 왼쪽 정렬)·
//   max-height(지도 아래 끝까지)를 준다. 넘친 내용은 카드 안에서 스크롤한다(제목 줄 고정). 카드가 떠 있는 동안 #s3에 zone-docked를 달아 main.css가
//   오른쪽 칸 원래 내용을 감춘다(닫기·Esc·구 변경·좁은 화면이면 뗀다). 지도에는 범례와 로드뷰 작은 창만 남는다.
//   카드가 지도 밖이라 지도 위 장애물(시나리오 표지·범례·로드뷰 창)을 비키거나 지도를 옮겨 자리를 만들지 않고(placeCard·panToFit 폐기),
//   구역이 지도 밖으로 끌려 나가도·확대·축소 중에도 감추지 않는다. 여는 순간 구역이 지도 밖이면 지도를 옮겨 구역을 가운데로 가져온다(기존 동작,
//   구역 자리는 view_scenario가 주는 anchorOf). 창 크기 변화(window resize)와 지도 이동·확대가 끝날 때(view_scenario moveend·zoomend → reposition)
//   다시 잰다. 되돌림: 이 변경 앞(c650e4a)의 view_panel.js·view_scenario.js·main.css가 구역 옆 지도 위 카드다.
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
export const DOCK_MAX_W = 560; // 넓은 화면 카드(오른쪽 칸 도킹) 최대 폭(px, main.css .zone-panel max-width와 같다)
const DOCK_COL = '.s3-grid > .panel'; // 넓은 화면 카드를 띄우는 오른쪽 칸
const DOCKED = 'zone-docked'; // #s3 표지: 카드가 오른쪽 칸 자리에 떠 있다(main.css가 오른쪽 칸 원래 내용을 감춘다)
const SHEET_GAP = 4; // 좁은 화면에서 지도 아래 끝과 시트 사이 여백(px)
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
 *   여는 순간 구역이 지도 밖인지(넓은 화면)·시트에 가리는지(좁은 화면) 본다. null이면 옮기지 않는다
 * @param {(dx: number, dy: number) => void} [panMap] 지도를 (dx, dy)px 옮긴다(지도 내용은 거꾸로 움직인다). 지도 밖 구역을 열 때·좁은 화면에서
 *   누른 구역이 시트에 가릴 때 구역을 보이게 한다(넓은 화면 카드 자리 때문에는 옮기지 않는다). 기본은 옮기지 않음
 * @param {() => void} [onHide] 카드가 숨을 때마다(닫기·Esc·구역 없는 그리기·clear·도킹 중 "산정 방법 보기") 부른다. view_scenario가 로드뷰 창·
 *   지도 표지를 같은 순간에 닫는다(Esc 차례: 풀이 창 → 카드와 로드뷰 창 함께, 로드뷰 Task 5b). 기본 없음
 * @returns {{render: (args: {gu: string, guName: string, cells: object[], tiers: Map | null, cell: string | null, rain: object,
 *   budget: number, rankValue?: (cell: object) => number, baseValue?: (cell: object) => number}) => void, clear: () => void,
 *   reposition: () => void}}
 *   render의 rankValue는 지도가 순위에 쓴 구역 값(view_scenario: cellIdx(cell, applied.rankRain, levels)), baseValue는 60mm 표 값이다
 *   (색 근거 강우 몫, 설명 Task 3. 없으면 강우 미적용으로 그린다)
 *   reposition()은 지도 이동·확대·축소가 끝난 뒤와 로드뷰 창 배치가 바뀐 뒤 부른다(다시 재어 도킹한다)
 */
export function initPanel(root, ctx, setState, onError = throwLater, anchorOf = () => null, panMap = () => {}, onHide = () => {}) {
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
  // 색 근거 보기(막대|방사형, 설명 Task 3). 카드가 열려 있는 동안 남고(구역·강우가 바뀌어 다시 그려도) 카드를 닫으면(hide) 막대로 돌아간다
  let whyView = WHY_DEFAULT_VIEW;

  // ---- 고정 문구·단추(한 번) ----
  copyBtn.textContent = PANEL_BUTTONS.copy;
  closeBtn.textContent = PANEL_BUTTONS.close;
  if (streetNote) streetNote.textContent = STREET_NOTE;
  // 오른쪽 칸 사용 시점 아래 접힌 상자(#s3-how)의 흐름도 6단계(flow.js, 소개 탭 ③-7과 같은 단계, 표지 s3-). 상자가 없는 쪽이면 건너뛴다
  const howBody = $('#s3-how-body');
  if (howBody) howBody.innerHTML = flowHtml('s3');
  copyBtn.addEventListener('click', () => { if (shown?.report) copyOut(shown.report, status, fallback); });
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

  // 숨긴다(초점은 옮기지 않는다). 구가 바뀌어 닫힐 때 앞선 여는 요소를 다음 열기에 물려주지 않는다. 오른쪽 칸 원래 내용을 다시 보이고(zone-docked 뗌)
  // 로드뷰 창도 함께 닫는다(onHide)
  function hide() {
    token += 1;
    shown = null;
    trigger = null;
    panel.hidden = true;
    whyView = WHY_DEFAULT_VIEW;
    root.classList.remove('zone-open', DOCKED);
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
    // 그릴 때마다 다시 둔다(넓은 화면 도킹·좁은 화면 시트). 초점을 옮기기 전에 두어 초점 이동의 화면 맞춤이 카드의 실제 자리를 본다
    place({ open: opening });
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
  // 값 칸(dd) = why.whyBodyHtml(지금 보기). 전환 단추를 누르면 값 칸만 다시 그린다(단추와 초점은 그대로).
  // 계산 방법 단추는 용어 풀이 창의 구역 조건 몫(glossary zone-share)을 연다(닫으면 이 단추로 초점이 돌아온다, 카드는 그대로)
  function whyRowEl(why) {
    const dd = el('dd', { class: 'zp-why-body' });
    const buttons = Object.entries(WHY_VIEWS).map(([view, text]) => {
      const b = el('button', { type: 'button', 'data-why-view': view, 'aria-pressed': String(view === whyView), text });
      b.addEventListener('click', () => {
        if (view === whyView) return;
        whyView = view;
        sync();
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
  // 넓은 화면은 덜 움직이게 nearest, 좁은 화면은 아래 시트가 화면 아래를 가리므로 상자 머리를 화면 위에 둔다(start). 초점 이동은 스크롤하지 않는다.
  // 넓은 화면에서 카드가 오른쪽 칸 자리에 떠 있으면(zone-docked) 상자가 감춰진 칸 안이라(감춘 요소에는 초점을 줄 수 없다) 먼저 카드를 닫는다:
  // 로드뷰 창도 함께 닫고(onHide) 상태에서 구역을 뺀다(닫기 단추와 같고, 초점만 연 요소 대신 상자 요약 줄로 간다)
  function openHow() {
    const box = $(`#${HOW_BOX_ID}`);
    if (!box) return;
    if (root.classList.contains(DOCKED)) {
      hide();
      setState({ cell: null });
    }
    box.open = true;
    box.scrollIntoView?.({ block: narrow() ? 'start' : 'nearest' });
    box.querySelector('summary')?.focus({ preventScroll: true });
  }

  // 넓은 화면 카드 자리(도킹)를 잰다. 지도 틀(.map-wrap, 카드의 기준 상자) 안 px로 왼쪽 = 오른쪽 칸 왼쪽, 위 = 지도 위 끝(지도 위에 배경지도 안내 줄이
  // 끼면 그만큼 아래), 폭 = 오른쪽 칸 폭(최대 DOCK_MAX_W), 최대 높이 = 지도 아래 끝까지(위 끝은 반올림, 아래 끝은 내림이라 카드가 지도 아래 끝을
  // 넘지 않는다). box는 지도 안쪽 크기(Leaflet 화면 좌표의 범위, 지도 밖 구역 판정). 지도·오른쪽 칸이 숨어 크기가 0이면(다른 절) null
  // (다시 보일 때 지도 'resize' → 맞춤 → moveend → reposition)
  function measure() {
    const map = $('#map');
    const box = { w: map?.clientWidth, h: map?.clientHeight };
    if (!(box.w > 0 && box.h > 0)) return null;
    const wrap = $('.map-wrap');
    const [m, c, w] = [map, $(DOCK_COL), wrap].map((e) => e?.getBoundingClientRect?.());
    if (!m || !c || !w || !(c.width > 0)) return null;
    const x0 = w.left + (wrap.clientLeft ?? 0);
    const y0 = w.top + (wrap.clientTop ?? 0);
    const top = Math.round(m.top - y0);
    return { box, left: Math.round(c.left - x0), top, width: Math.floor(Math.min(c.width, DOCK_MAX_W)), maxH: Math.floor(m.bottom - y0) - top };
  }

  const offMap = (pt, box) => pt !== null && (pt.x < 0 || pt.y < 0 || pt.x > box.w || pt.y > box.h);

  // 넓은 화면: 카드를 오른쪽 칸 자리에 두고(measure, inline left·top·width·max-height) #s3에 zone-docked를 단다. 카드 자리 때문에 지도를 옮기거나
  // 카드를 감추지 않는다. 여는 순간(open)에 구역이 지도 밖이면(목록에서 연 구역을 지도에서 옮겨 둔 경우) 지도를 옮겨 구역을 가운데로 가져온다.
  // 좁은 화면(아래 시트)에서는 inline 자리·폭·높이를 비우고 표지를 떼어 main.css 시트 규칙을 따르고, 지도 출처 줄을 옮긴다
  function place({ open = false } = {}) {
    if (panel.hidden || !shown) return;
    const s = panel.style;
    if (narrow()) {
      s.left = '';
      s.top = '';
      s.width = '';
      s.maxHeight = '';
      root.classList.remove(DOCKED);
      copyAttribution();
      return;
    }
    const d = measure();
    if (!d) return;
    if (open) {
      const pt = anchorOf(shown.id);
      if (offMap(pt, d.box)) panMap(pt.x - d.box.w / 2, pt.y - d.box.h / 2);
    }
    s.left = `${d.left}px`;
    s.top = `${d.top}px`;
    s.width = `${d.width}px`;
    s.maxHeight = `${d.maxH}px`;
    root.classList.add(DOCKED);
  }
  // 좁은 화면 시트 맨 아래 지도 출처 줄(#zone-panel-attr, 수정 2회차): 지도 위쪽 구역을 누르면 구역을 보이게 덜 올리므로 지도 아래 끝의 OSM 출처란이
  // 시트 아래에 남는다. 출처란을 화면에서 없애지 않는다는 OSM 표기 조건을 지키려고 시트가 열려 있는 동안 시트 맨 아래(스크롤하지 않는 줄)에 같은 표기를 둔다.
  // 내용은 Leaflet 출처란(basemap.js 표기 + Leaflet 링크)을 그대로 옮긴다(표기가 어긋나지 않게. 이 코드가 정한 고정 표기라 HTML로 옮겨도 된다).
  // 그릴 때·reposition()마다 바뀐 경우에만 옮긴다
  function copyAttribution() {
    const src = $('#map')?.querySelector?.('.leaflet-control-attribution');
    if (src && attrLine && attrLine.innerHTML !== src.innerHTML) attrLine.innerHTML = src.innerHTML;
  }

  // 창 폭이 시트 분기점을 넘나들면 카드 ↔ 시트로 바꾼다(지도 크기 변화의 moveend보다 먼저 올 수 있다).
  // 넓은 화면 안에서 창 크기가 바뀌면(오른쪽 칸 폭·지도 높이 변화) 열린 카드를 다시 도킹한다(닫혀 있으면 place가 아무것도 하지 않는다)
  globalThis.matchMedia?.(NARROW)?.addEventListener?.('change', () => place());
  globalThis.addEventListener?.('resize', () => place());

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
   * 열린 카드를 다시 재어 오른쪽 칸 자리에 둔다(좁은 화면이면 시트, 닫혀 있으면 아무것도 하지 않는다). view_scenario가 지도 이동·확대·축소가
   * 끝날 때(moveend·zoomend: 지도 크기 변화 뒤 맞춤 포함)와 로드뷰 창 배치가 바뀔 때(onLayout) 부른다
   */
  function reposition() {
    place();
  }

  return { render, clear, reposition };
}
