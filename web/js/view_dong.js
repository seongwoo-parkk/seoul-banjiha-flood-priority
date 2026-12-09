// 화면 ④ 동별 현황(담당자용 탭, F15에서 제자리 개편). ③ 동 주민센터별 목록의 동 링크나 해시 #s4/…/dong=<adm_cd2>로 연다.
// - 점검 단계: ③과 같은 상태(그 동의 구, 강우 시나리오 state.rain, 점검 범위 state.budget)로 ③과 같은 계산(view_scenario.tierModel:
//   구 안 모든 100m 구역을 줄 세워 반지하 주택 누적 비율로 단계)을 한다. 동의 단계별 구역 수·점검 범위 안 반지하 주택 수는
//   tiers.tierCountsByDong의 그 동 줄이고, 구역 목록은 ③ 목록과 같은 view_list.listModel 항목이다(범위 안, 구 내 순위순)
// - 블록: 점검 대상 · 주민 구성 (동 전체 기준) · 과거 침수 기록 · 구역 목록. 오른쪽은 동 안 100m 구역 지도
//   (③과 같은 단계 색·범위 안 굵은 테두리, map.tierCellLayer)와 그 아래 주의사항 상자(cautionHtml, ③ 지도 아래와 같은 마크업).
//   강우 시나리오 적용 중에만 ③과 같은 시나리오 표지를 보인다
// - 구역 목록 항목(링크)과 지도 구역은 ③ 구역 상세(#s3/…/cell=<id>, 패널은 ③에 있다)로 간다. 구·강우·점검 범위·보기는 이어 간다
// - 구역명은 cell_info(ctx.loadCellInfo)로 report.zoneTitle이 만든다. 받지 못하면 "{행정동} 일원"
// - 관측 기록 수는 format.fmtRecord로 표기한다("1–4건", 계약 값 "가림"과 계약 밖 값은 "비공개". 정수 1–4는 나오지 않는다)
// - 칸 값이 숫자가 아니면 ③처럼 순위를 매기지 않고 안내 한 줄(NO_RANK_NOTICE)을 보인다(목록 없음). 이때 단계별 구역 수·범위 안
//   주택 수 줄·지도 아래 범위 줄을 빼고 범례를 숨기며, 강우 시나리오 알림은 안내 뒤에 남긴다(③과 같은 규칙, F16)
// 이 화면에서 뺀 것(F15): 위험도·점검 순서(동 순위)·구 전체 위험 중 이 동의 몫·땅·건물 조건만 본 위험·먼저 볼 구역(동 안 상위 20%)·
// 구역 말풍선, 그리고 F12 호환 계산 입력(강우 미적용을 모든 구 60mm로 바꾸던 것).
// 담당자 탭 문구 규칙: 항목은 명사형 개조식, 알림은 합니다체 한 문장. 금지어(Global Constraints)를 쓰지 않는다.
// 동 상태(state.dongStatus): shown → 카드 전체, hidden → 문구 하나만, unknown → 카드를 DOM에서 뺀다(data-dong-card 없음).
// 오류: 동기 부분의 그리기 오류는 show가 그대로 던진다(main.js draw → renderFailed). 칸 파일 받기 실패는 카드 안에 적는다.
// 받은 뒤 그리기 오류는 show의 Promise를 거부한다(main.js가 renderFailed로 보낸다). 늦게 도착한 앞선 요청은 버린다(createLatest).
import { dongStatus, toHash } from './state.js';
import { fmtRecord } from './format.js';
import { inScope } from './tiers.js';
import { PRIORITY_NOTICE } from './report.js';
import { NO_DATA_COLOR, GU_LINE_COLOR } from './colors.js';
import { createMap, guOutline, tierCellLayer, SCOPE_LINE_DONG } from './map.js';
import { esc } from './tablehtml.js';
import { listModel, zoneItemText, BADGES } from './view_list.js';
import {
  tierModel, tierStyle, scenarioTag, inspectionNotices, noticeLines, legendRows, doubleLineSwatch, LEGEND_CAPTION, LEGEND_LINES,
  BUDGET_OPTIONS, CELLS_LOADING, cellsFailedText, rainResolver, forecastFailedText, FORECAST_LOADING,
} from './view_scenario.js';

// 칸을 받기 전 카드 머리(제목·주민 구성·기록)를 만들 때 쓰는 강우(구역이 없으니 단계와 무관). 기상청 예보 강우는 구역 값을 붙인 뒤에만 쓴다(예보 Task 5)
const NO_RAIN = Object.freeze({ kind: 'none' });

// ---- 고정 문구(계획 F15) ----
export const BLOCK_TITLES = Object.freeze({ target: '점검 대상', residents: '주민 구성 (동 전체 기준)', records: '과거 침수 기록', zones: '구역 목록' });
export const CARD_TEXT = Object.freeze({
  empty: '점검 순위 화면의 동 주민센터별 목록에서 동을 고르면 동별 현황이 열립니다.', // index.html #s4-empty와 같다
  hidden: '반지하 주택이 30곳 미만인 동은 표시하지 않습니다.',
  badgeNote: '비율 높음: 반지하 주택이 있는 서울 동 가운데 상위 25%이며, 반지하 거주자만이 아닌 동 전체 주민 기준입니다.',
  noBadges: '해당 없음',
  recordCaption: '호우별 침수 기록 안 반지하 주택 수',
  recordSource: '2020–2024년: 서울시 침수흔적도, 2025년: 재난지원금·풍수해보험금 접수 기록(위치)',
  recordNote: "작은 수가 드러나지 않도록 1–4건은 범위로 표시하고, 합계로 거꾸로 계산될 수 있는 값은 '비공개'로 표시합니다.",
  // records.json을 받지 못했을 때(data.loadCore null, 최종 검토 A3) 과거 침수 기록 칸의 안내
  noRecords: '과거 침수 기록 자료를 불러오지 못했습니다.',
  noZones: '선택한 점검 범위 안 구역이 없습니다.',
  zonesNote: '구역을 누르면 점검 순위 화면의 구역 상세가 열립니다.',
  mapTitle: '동 안 100m 구역 점검 순위',
  mapLabel: '동 안 100m 구역 점검 순위 지도',
  noCells: '반지하 주택이 5곳 이상인 100m 구역이 없습니다.',
  cellNote: '반지하 주택이 5곳 이상인 100m 구역만 표시하며, 구역별 실제 기록은 공개하지 않습니다.',
  dongLine: '동 경계',
});

// 주의사항 상자(화면 v3 §6.4): 반지하 주택 정의와 2010·2011년 침수흔적 거리 안내. ③ index.html #s3 지도 아래 상자와
// 같은 마크업이다(copy.test가 대조한다). 담당자 탭 안내 가운데 이 두 줄만 명사 어미다(합니다체 아님).
// 최종 검토 C11(컨트롤러 판정): 변수 이름만 화면 전체 표기 "2010·2011년 침수흔적 거리"로 통일(같은 뜻, 나머지는 사용자 문구 그대로)
const CAUTION_HOMES = '반지하 주택 수 = 지하층에 사람이 사는 건물이 있는 필지(땅) 수 · 가구 수 아님';
const CAUTION_TRACE = '2010·2011년 침수흔적 거리 = 순서 계산에만 사용 · 침수 위험 명단 아님';
export const CAUTION = Object.freeze({ title: '주의사항', items: Object.freeze([CAUTION_HOMES, CAUTION_TRACE]) });

/** 주의사항 상자 HTML(글자는 이스케이프한다). ④는 동 안 구역 지도 아래에 붙인다. */
export function cautionHtml(c = CAUTION) {
  const title = esc(c.title);
  return `<aside class="caution" aria-label="${title}"><p class="caution-title">${title}</p>`
    + `<ul>${c.items.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></aside>`;
}

const OUTLINE = { color: GU_LINE_COLOR, weight: 3 }; // 동 경계(채움 없음)
const FIT_PAD = [16, 16];
const fmtN = (n) => n.toLocaleString('ko-KR');

// ---- 순수 도우미(node 테스트 대상) ----

/** "최우선 2 · 우선 1 · 차순위 0개 구역"(단계별 구역 수, 점검 범위와 무관). */
export const tierCountText = ({ t1, t2, t3 }) => `최우선 ${fmtN(t1)} · 우선 ${fmtN(t2)} · 차순위 ${fmtN(t3)}개 구역`;

/** "선택한 점검 범위의 반지하 주택 10곳(필지 기준)". */
export const scopeP4Text = (p4) => `선택한 점검 범위의 반지하 주택 ${fmtN(p4)}곳(필지 기준)`;

/** "점검 범위: 우선까지"(③ 점검 범위 메뉴 이름). */
export const scopeCaption = (pct) => `점검 범위: ${BUDGET_OPTIONS.find(([p]) => p === pct)?.[1] ?? `${pct}%`}`;

/** 구역 지도 아래 글 대체 한 줄: "점검 범위 안 3개 구역 · 표시한 구역 42개". */
export const mapCountText = (k, n) => `점검 범위 안 ${fmtN(k)}개 구역 · 표시한 구역 ${fmtN(n)}개`;

/**
 * 구역 항목·지도 구역이 가는 ③ 구역 상세 해시. 구는 그 동의 구로 맞추고(구역 상세는 고른 구의 구역에서만 열린다),
 * 강우 시나리오·점검 범위·보기·동은 지금 상태를 이어 간다.
 */
export const zoneHref = (state, gu, id) => toHash({ ...state, section: 's3', gu, cell: id });

/**
 * 동 단위 관측 기록 5개 사건 [{wave, text}]. 계약 값 "가림"과 값이 없거나 계약 밖인 경우는 fmtRecord가 "비공개"로 표기한다.
 * records.json을 받지 못했으면(records null·undefined) null(카드는 CARD_TEXT.noRecords를 보인다).
 */
export function recordRows(records, code) {
  if (records === null || records === undefined) return null;
  const byWave = records.dong?.[code] ?? {};
  return (records.waves ?? []).map((wave) => ({ wave, text: fmtRecord(byWave[String(wave)]) }));
}

/** 늦게 도착한 비동기 결과 버리기: next()가 새 표지를 내면 앞선 표지는 더 이상 현재가 아니다. */
export function createLatest() {
  let cur = 0;
  return { next: () => ++cur, isCurrent: (t) => t === cur };
}

/**
 * 공개 동 하나의 카드 값. 단계는 그 동의 구 전체 칸(cells)으로 ③과 같은 tierModel(cells, rain, levels)로 매긴다.
 * @param {{dongs: Map<string, object>, records: object, guName: (gu_cd: string) => string, cells: object[], info: object | null,
 *   levels: number[]}} data dongs는 동 표(ctx.dongs), cells는 그 동의 구 칸 파일(받기 전이면 []), info는 그 구 cell_info 맵 또는 null
 * @param {string} code 동 코드(공개 동이 아니면 RangeError)
 * @param {object} rain 상태의 강우 시나리오(none | preset | storm)
 * @param {number} budgetPct 점검 범위 5·10·20
 * @returns {{title: string, centre: string, tierCounts: {t1: number, t2: number, t3: number}, scopeP4: number, badges: string[],
 *   records: Array<{wave: number, text: string}>, items: Array<{id, title, tierLabel, rank, n_p4}>, tiers: Map | null, notice: string | null}}
 *   tiers·notice는 지도 색과 안내 한 줄용(③ tierModel 그대로)
 */
export function dongCardModel({ dongs, records, guName, cells, info, levels }, code, rain, budgetPct) {
  const d = dongs.get(code);
  if (!d) throw new RangeError(`not a public dong: ${code}`);
  const { tiers, notice } = tierModel(cells, rain, levels);
  const own = cells.filter((c) => c.dong === code);
  const row = listModel({ cells: own, tierMap: tiers, budgetPct, dongs, info }).rows[0]; // 칸이 없는 동은 줄이 없다
  return {
    title: `${d.dong} (${guName(d.gu_cd)})`,
    centre: `${d.dong} 주민센터`,
    tierCounts: { t1: row?.t1 ?? 0, t2: row?.t2 ?? 0, t3: row?.t3 ?? 0 },
    scopeP4: row?.p4 ?? 0,
    badges: [d.top_p65 === true && BADGES.top65, d.top_pbasic === true && BADGES.topBasic].filter(Boolean),
    records: recordRows(records, code),
    items: row?.items ?? [],
    tiers,
    notice,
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

// 고정 마크업 문자열(cautionHtml)의 첫 요소
function htmlEl(html) {
  const t = document.createElement('template');
  t.innerHTML = html;
  return t.content.firstElementChild;
}

function block(title, ...children) {
  return el('section', { class: 'card-block' }, el('h3', { text: title }), ...children);
}

// ③과 같은 단계 범례(최우선 → 그 외)와 선 표본(범위 안 굵은 테두리, 동 경계). 테두리 표본은 이 지도의 굵기(map.SCOPE_LINE_DONG)다.
// 견본 테두리는 지도 칸 선 색(legendRows의 border: 그 외 = map.CELL_OTHER_LINE)이다. 모양은 ③과 같은 흰 범례 카드(main.css .legend)
function cardLegend() {
  const swatch = (r) => {
    const s = el('span', { class: 'sw', 'aria-hidden': 'true' });
    Object.assign(s.style, { background: r.color, borderColor: r.border });
    return s;
  };
  const line = el('span', { class: 'sw sw-line', 'aria-hidden': 'true' });
  Object.assign(line.style, { borderTopWidth: `${OUTLINE.weight}px`, borderTopColor: OUTLINE.color });
  return el('div', { class: 'legend' },
    el('p', { class: 'legend-title', text: LEGEND_CAPTION }),
    el('div', { class: 'legend-body' },
      el('ul', { class: 'legend-classes legend-col' }, ...legendRows().map((r) => el('li', {}, swatch(r), r.label))),
      el('ul', { class: 'legend-lines legend-col' },
        el('li', {}, doubleLineSwatch('box', SCOPE_LINE_DONG.weight, false, SCOPE_LINE_DONG.haloPad), LEGEND_LINES[0]),
        el('li', {}, line, CARD_TEXT.dongLine),
        el('li', { class: 'legend-plain' }, LEGEND_LINES[1]))));
}

/**
 * @param {HTMLElement} root 절 #s4(#s4-empty 안내문이 있다)
 * @param {object} ctx data.loadCore의 Ctx(dongs·geo·gu·records·meta·loadCells·loadCellInfo)
 * @param {(patch: object) => void} setState 지도 구역을 누르면 ③ 구역 상세로 간다
 * @returns {{show: (adm_cd2: string|null, state: object) => Promise<void>, hide: () => void}}
 */
export function initDongCard(root, ctx, setState) {
  const levels = ctx.meta.levels;
  const guList = ctx.meta.gu ?? [];
  const geoFeature = new Map((ctx.geo.features ?? []).map((f) => [f.properties.adm_cd2, f]));
  const guFeature = new Map((ctx.gu.features ?? []).map((f) => [f.properties.gu_cd, f])); // 강우 중심이 구 밖인지(outside_gu)
  const guName = (cd) => guList.find((g) => g.gu_cd === cd)?.gu ?? cd;
  const empty = root.querySelector('#s4-empty');
  const latest = createLatest();
  const resolver = rainResolver(ctx); // ③과 같은 강우 해석기(같은 구·시나리오면 ③에서 받은 결과를 다시 쓴다)

  // 카드 골격(한 번). 숨김 동 문구와 본문 중 하나만 카드에 붙는다
  const card = el('article', { class: 'dong-card', 'data-dong-card': '' });
  const hiddenNote = el('p', { class: 'card-hidden', text: CARD_TEXT.hidden });
  const title = el('h2', { class: 'card-title' });
  const centre = el('p', { class: 'caption card-centre' });
  const tag = el('p', { class: 'tag card-tag', hidden: '' });
  const notices = el('div', { class: 'notices', role: 'status', hidden: '' });
  const status = el('p', { class: 'card-status', role: 'status', hidden: '' });
  const target = el('div');
  const residents = el('div');
  const recordsBox = el('div');
  const zones = el('div');
  const mapEl = el('div', { class: 'map card-map', role: 'region', 'aria-label': CARD_TEXT.mapLabel });
  // 구역 지도 바로 아래 글 대체 한 줄(구역을 그렸을 때만 보인다). class에 "cell" 낱말을 쓰지 않는다(smoke가 칸 수를 class "cell"로 센다)
  const countLine = el('p', { class: 'note map-count', hidden: '' });
  // 범례(단계 색·범위 안 굵은 테두리·동 경계). 순위를 매기지 못한 그리기에서는 숨긴다(③ legendModel과 같은 규칙, F16)
  const legend = cardLegend();
  const body = el('div', { class: 'card-body' },
    title,
    centre,
    tag,
    notices,
    status,
    el('div', { class: 'card-grid' },
      el('div', { class: 'card-info' },
        block(BLOCK_TITLES.target, target),
        block(BLOCK_TITLES.residents, residents),
        block(BLOCK_TITLES.records, recordsBox),
        block(BLOCK_TITLES.zones, zones)),
      el('div', { class: 'card-mapcol' },
        el('h3', { text: CARD_TEXT.mapTitle }),
        el('div', { class: 'map-row' }, el('div', { class: 'card-mapbox' }, mapEl, countLine), legend),
        el('p', { class: 'note', text: CARD_TEXT.cellNote }),
        htmlEl(cautionHtml()))));

  let mv = null; // {m, outline, code, layer}. 카드가 처음 보일 때 만든다(숨은 요소에서 만들면 크기가 0이다)

  function setStatus(text, isError = false) {
    status.textContent = text;
    status.hidden = text === '';
    status.classList.toggle('is-error', isError);
  }

  function setCount(text) {
    countLine.textContent = text;
    countLine.hidden = text === '';
  }

  function clearCells() {
    mv?.layer?.cells.remove();
    mv?.layer?.scope.remove();
    if (mv) mv.layer = null;
    setCount('');
  }

  function closeCard() {
    card.remove();
    empty.hidden = false;
  }

  function openCard(content) {
    if (!card.isConnected) root.append(card);
    empty.hidden = true;
    if (card.firstChild !== content || card.childNodes.length !== 1) card.replaceChildren(content);
  }

  function renderNotices(lines) {
    notices.replaceChildren(...lines.map((t) => el('p', { text: t })));
    notices.hidden = lines.length === 0;
  }

  // 시나리오 표지. 칸을 받기 전에는 상태의 강우 이름, 받은 뒤에는 실제로 적용한 강우(예보 발표 표기, 예보를 못 받으면 표지 없음)
  function setTag(rain) {
    const t = scenarioTag(rain);
    tag.textContent = t ?? '';
    tag.hidden = t === null;
  }

  // 칸과 무관한 부분: 제목·관할·시나리오 표지·주민 구성·과거 침수 기록. 표지는 예보를 아직 받지 않았으면 숨긴다(③과 같은 규칙)
  function renderHead(m, state, gu) {
    title.textContent = m.title;
    centre.textContent = `관할 ${m.centre}`;
    setTag(resolver.ready(state.rain, gu) ? state.rain : NO_RAIN);
    residents.replaceChildren(
      m.badges.length
        ? el('p', { class: 'badges' }, ...m.badges.map((b) => el('span', { class: 'badge', text: b })))
        : el('p', { class: 'muted', text: CARD_TEXT.noBadges }),
      el('p', { class: 'note', text: CARD_TEXT.badgeNote }));
    if (m.records === null) {
      // records.json을 받지 못함: 빈 표 대신 안내 한 줄(최종 검토 A3)
      recordsBox.replaceChildren(el('p', { class: 'muted', text: CARD_TEXT.noRecords }));
      return;
    }
    recordsBox.replaceChildren(
      el('div', { class: 'table-scroll' },
        el('table', { class: 'rec' },
          el('caption', { text: CARD_TEXT.recordCaption }),
          el('thead', {}, el('tr', {}, ...m.records.map((r) => el('th', { scope: 'col', text: String(r.wave) })))),
          el('tbody', {}, el('tr', {}, ...m.records.map((r) => el('td', { 'data-wave': String(r.wave), text: r.text })))))),
      el('p', { class: 'note', text: CARD_TEXT.recordSource }),
      el('p', { class: 'note', text: CARD_TEXT.recordNote }));
  }

  // 칸을 받은 뒤: 점검 대상·구역 목록. 순위를 매기지 못한 그리기(m.tiers null)는 단계별 구역 수·범위 안 주택 수 줄을 빼고
  // 범례를 숨긴다("0개 구역"이 대상 없음처럼 읽히지 않게. ③ 범위 줄·범례와 같은 규칙, F16)
  function renderTiers(m, state, gu, pct) {
    const ranked = m.tiers !== null;
    legend.hidden = !ranked;
    target.replaceChildren(
      el('p', { class: 'caption', text: scopeCaption(pct) }),
      ...(ranked ? [el('ul', { class: 'target-lines' }, el('li', { text: tierCountText(m.tierCounts) }), el('li', { text: scopeP4Text(m.scopeP4) }))] : []),
      el('p', { class: 'note', text: PRIORITY_NOTICE }));
    if (m.items.length === 0) {
      // 가드에서는 "범위 안 구역이 없습니다"를 쓰지 않는다(위 안내 한 줄이 순위를 표시하지 않는다고 알린다)
      zones.replaceChildren(...(ranked ? [el('p', { class: 'muted', text: CARD_TEXT.noZones })] : []));
      return;
    }
    zones.replaceChildren(
      el('ul', { class: 'zone-list' }, ...m.items.map((it) => el('li', { 'data-zone-item': it.id },
        el('a', { href: zoneHref(state, gu, it.id), text: zoneItemText(it) })))),
      el('p', { class: 'note', text: CARD_TEXT.zonesNote }));
  }

  // 지도를 보이게 하고 동 경계에 맞춘다(동이 바뀔 때만 맞춘다. 같은 동에서 시나리오·범위만 바뀌면 보던 범위를 둔다)
  function prepareMap(code) {
    if (mv) mv.m.invalidateSize();
    else mv = { m: createMap(mapEl, { tiles: true }), outline: null, code: null, layer: null };
    if (mv.code === code) return;
    mv.outline?.remove();
    const f = geoFeature.get(code);
    mv.outline = f ? guOutline(f).setStyle(OUTLINE).addTo(mv.m) : null;
    if (mv.outline) mv.m.fitBounds(mv.outline.getBounds(), { padding: FIT_PAD });
    mv.code = code;
  }

  // ③과 같은 단계 색·범위 안 굵은 테두리(구역이 커서 ③보다 굵게, map.SCOPE_LINE_DONG). 테두리 겹층은 동 경계 위에 둔다.
  // 구역을 누르면 ③ 구역 상세로 간다
  function drawCells(own, tiers, pct, gu) {
    const style = (id) => {
      if (!tiers) return { fillColor: NO_DATA_COLOR, border: false }; // 순위를 매기지 못한 그리기: 단계 없이 회색
      const t = tiers.get(id).tier;
      return tierStyle(t, inScope(t, pct));
    };
    mv.layer = tierCellLayer(own, style, (id) => setState({ section: 's3', gu, cell: id }), SCOPE_LINE_DONG);
    mv.layer.cells.addTo(mv.m);
    mv.outline?.bringToFront();
    mv.layer.scope.addTo(mv.m);
    setCount(tiers ? mapCountText(own.filter((c) => inScope(tiers.get(c.id).tier, pct)).length, own.length) : ''); // 가드: 범위 줄 없음
  }

  async function paint(token, code, gu, state, data, pct) {
    setStatus(CELLS_LOADING);
    let cells;
    let info;
    try {
      // 구역명(cell_info)은 받지 못해도(404 null·거부) 행정동 이름으로 그린다
      [cells, info] = await Promise.all([ctx.loadCells(gu), ctx.loadCellInfo(gu).then((x) => x ?? null, () => null)]);
      if (!Array.isArray(cells)) throw new TypeError(`cells/${gu}.json에 cells 배열이 없습니다`);
    } catch (e) {
      if (latest.isCurrent(token)) {
        legend.hidden = true; // 앞선 동의 범례 카드를 남기지 않는다(최종 검토 A4)
        setStatus(cellsFailedText(e.message), true);
      }
      return;
    }
    if (!latest.isCurrent(token)) return; // 그사이 다른 동·상태로 바뀌었거나 카드를 떠났다
    // ③과 같은 강우 해석(예보 Task 5): 기상청 예보·예보 가정은 구 모든 구역 값을 붙인 강우로, 받지 못하면 강우 미적용으로 그린다
    if (!resolver.ready(state.rain, gu)) setStatus(FORECAST_LOADING);
    const applied = await resolver.resolve(state.rain, gu, cells);
    if (!latest.isCurrent(token)) return;
    const m = dongCardModel({ ...data, cells, info }, code, applied.rankRain, pct);
    setStatus('');
    setTag(applied.rain);
    // 가드 안내가 있어도 시나리오 알림은 남긴다(F16). 강우 중심이 이 동의 구 경계 밖이면 ③과 같이 알린다(outside_gu). 예보 안내 줄은 그 뒤
    renderNotices([...noticeLines(m.notice, inspectionNotices(applied.rain, cells, ctx.gu, guFeature.get(gu))), ...applied.notices]);
    renderTiers(m, state, gu, pct);
    const own = cells.filter((c) => c.dong === code);
    if (own.length === 0) setStatus(CARD_TEXT.noCells);
    else drawCells(own, m.tiers, pct, gu);
    if (applied.failed) setStatus(forecastFailedText(applied.failed), true);
  }

  function show(code, state) {
    const token = latest.next();
    clearCells(); // 앞선 동의 구역은 바로 지운다(새 구역이 오기 전에 다른 동 구역이 보이지 않게)
    const st = typeof code === 'string' ? dongStatus(code, ctx.dongs, ctx.geoCodes) : 'unknown';
    if (st === 'unknown') {
      closeCard();
      return Promise.resolve();
    }
    if (st === 'hidden') {
      openCard(hiddenNote);
      return Promise.resolve();
    }
    const gu = ctx.dongs.get(code).gu_cd;
    const pct = Math.round(state.budget * 100);
    const data = { dongs: ctx.dongs, records: ctx.records, guName, levels };
    openCard(body);
    // 칸을 받기 전: 머리·주민 구성·기록만 그리고, 앞선 동의 점검 대상·목록·알림은 지운다
    renderHead(dongCardModel({ ...data, cells: [], info: null }, code, NO_RAIN, pct), state, gu);
    target.replaceChildren();
    zones.replaceChildren();
    renderNotices([]);
    prepareMap(code);
    return paint(token, code, gu, state, data, pct);
  }

  function hide() {
    latest.next(); // 받는 중인 칸 요청의 결과를 버린다
  }

  return { show, hide };
}
